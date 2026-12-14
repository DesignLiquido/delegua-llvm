#include "biblioteca_abi.h"
#include "arc.h"
#include "excecoes.h"

#include <setjmp.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    const char* nome;
    DeleguaAbiTrampolim trampolim;
} ExportacaoBiblioteca;

static ExportacaoBiblioteca* exportacoes = NULL;
static int32_t quantidade_exportacoes = 0;
static int32_t capacidade_exportacoes = 0;
static int32_t inicializado = 0;

// Emitida pelo compilador em toda compilação `--biblioteca`.
extern void delegua_registrar_biblioteca(void);

void delegua_abi_registrar_exportacao(const char* nome, DeleguaAbiTrampolim trampolim) {
    if (!nome || !trampolim) return;
    if (quantidade_exportacoes >= capacidade_exportacoes) {
        int32_t nova_cap = capacidade_exportacoes == 0 ? 16 : capacidade_exportacoes * 2;
        ExportacaoBiblioteca* novo = (ExportacaoBiblioteca*)realloc(
            exportacoes,
            (size_t)nova_cap * sizeof(ExportacaoBiblioteca)
        );
        if (!novo) return;
        exportacoes = novo;
        capacidade_exportacoes = nova_cap;
    }
    exportacoes[quantidade_exportacoes].nome = nome;
    exportacoes[quantidade_exportacoes].trampolim = trampolim;
    quantidade_exportacoes++;
}

DELEGUA_ABI_EXPORT int32_t delegua_abi_versao(void) {
    return DELEGUA_ABI_VERSAO_ATUAL;
}

DELEGUA_ABI_EXPORT void delegua_abi_inicializar(void) {
    if (inicializado) return;
    inicializado = 1;
    delegua_registrar_biblioteca();
}

DELEGUA_ABI_EXPORT void delegua_abi_listar(DeleguaAbiValor* saida) {
    if (!saida) return;
    delegua_abi_inicializar();
    memset(saida, 0, sizeof(*saida));
    saida->tipo = DELEGUA_ABI_VETOR;
    saida->tamanho = quantidade_exportacoes;
    if (quantidade_exportacoes <= 0) return;

    saida->elementos = (DeleguaAbiValor*)calloc((size_t)quantidade_exportacoes, sizeof(DeleguaAbiValor));
    if (!saida->elementos) {
        saida->tamanho = 0;
        return;
    }
    for (int32_t i = 0; i < quantidade_exportacoes; i++) {
        const char* nome = exportacoes[i].nome ? exportacoes[i].nome : "";
        size_t len = strlen(nome);
        char* copia = (char*)malloc(len + 1);
        if (copia) memcpy(copia, nome, len + 1);
        saida->elementos[i].tipo = DELEGUA_ABI_TEXTO;
        saida->elementos[i].texto = copia;
    }
}

DELEGUA_ABI_EXPORT void delegua_abi_chamar(
    const char* nome,
    int32_t argc,
    const DeleguaAbiValor* argv,
    DeleguaAbiValor* saida
) {
    if (!saida) return;
    delegua_abi_inicializar();

    if (!nome) {
        delegua_abi_definir_erro(saida, "Nome de símbolo nulo ao chamar biblioteca dinâmica.");
        return;
    }

    DeleguaAbiTrampolim fn = NULL;
    for (int32_t i = 0; i < quantidade_exportacoes; i++) {
        if (strcmp(exportacoes[i].nome, nome) == 0) {
            fn = exportacoes[i].trampolim;
            break;
        }
    }
    if (!fn) {
        delegua_abi_definir_erro(saida, "Símbolo não encontrado na biblioteca dinâmica.");
        return;
    }

    int32_t n = argc > 0 ? argc : 0;
    void** args_locais = NULL;
    if (n > 0) {
        args_locais = (void**)calloc((size_t)n, sizeof(void*));
        if (!args_locais) {
            delegua_abi_definir_erro(saida, "Sem memória ao converter argumentos para biblioteca dinâmica.");
            return;
        }
        for (int32_t i = 0; i < n; i++) {
            args_locais[i] = delegua_abi_para_qualquer(&argv[i]);
        }
    }

    unsigned char quadro[DELEGUA_TAMANHO_QUADRO_EXCECAO];
    delegua_excecao_empilhar(quadro);
    if (setjmp(*(jmp_buf*)quadro) == 0) {
        void* resultado = fn(NULL, n, args_locais);
        delegua_excecao_desempilhar();
        delegua_abi_de_qualquer(resultado, saida);
        delegua_arc_liberar(resultado);
    } else {
        const char* msg = delegua_excecao_mensagem_atual();
        delegua_abi_definir_erro(saida, msg ? msg : "Exceção lançada na biblioteca dinâmica.");
        delegua_excecao_concluir();
    }

    if (args_locais) {
        for (int32_t i = 0; i < n; i++) {
            delegua_arc_liberar(args_locais[i]);
        }
        free(args_locais);
    }
}

DELEGUA_ABI_EXPORT void delegua_abi_liberar(DeleguaAbiValor* valor) {
    delegua_abi_liberar_valor(valor);
}
