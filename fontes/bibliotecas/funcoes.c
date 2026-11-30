#include "funcoes.h"

#include <stdio.h>
#include <string.h>

#include "arc.h"
#include "padrao.h"
#include "qualquer.h"

static void funcao_destruir(void* payload) {
    DeleguaFuncao* funcao = (DeleguaFuncao*)payload;
    for (int32_t i = 0; i < funcao->quantidade_capturas; i++) {
        delegua_arc_liberar(funcao->capturas[i]);
        funcao->capturas[i] = NULL;
    }
}

static void funcao_visitar_filhos(void* payload, void (*visitante)(void* filho, void* contexto), void* contexto) {
    DeleguaFuncao* funcao = (DeleguaFuncao*)payload;
    for (int32_t i = 0; i < funcao->quantidade_capturas; i++) {
        if (funcao->capturas[i]) visitante(funcao->capturas[i], contexto);
    }
}

// Exportado para identificar valores de função em `qualquer` (qualquer.c).
const ArcDescritor delegua_descritor_funcao = {"função", funcao_destruir, funcao_visitar_filhos};

void* delegua_funcao_criar(DeleguaInvocar invocar, int32_t quantidade_capturas) {
    if (quantidade_capturas < 0) quantidade_capturas = 0;
    DeleguaFuncao* funcao = (DeleguaFuncao*)delegua_arc_alocar(
        sizeof(DeleguaFuncao) + (size_t)quantidade_capturas * sizeof(void*), &delegua_descritor_funcao);
    funcao->invocar = invocar;
    funcao->quantidade_capturas = quantidade_capturas;
    return funcao;
}

void delegua_funcao_definir_captura(void* valor, int32_t indice, void* celula) {
    DeleguaFuncao* funcao = (DeleguaFuncao*)valor;
    if (!funcao || indice < 0 || indice >= funcao->quantidade_capturas) return;
    delegua_arc_reter(celula);
    delegua_arc_liberar(funcao->capturas[indice]);
    funcao->capturas[indice] = celula;
}

void* delegua_funcao_chamar(void* valor, int32_t quantidade, void** argumentos) {
    if (delegua_qualquer_tipo(valor) != DELEGUA_TIPO_FUNCAO) {
        char* tipo = delegua_qualquer_nome_tipo(valor);
        char mensagem[256];
        snprintf(mensagem, sizeof mensagem, "Valor do tipo %s não pode ser chamado como função.", tipo);
        delegua_arc_liberar(tipo);
        falhar(mensagem);
        return NULL;
    }
    DeleguaFuncao* funcao = (DeleguaFuncao*)valor;
    // Mantém o fechamento vivo durante a chamada, mesmo que ele se substitua (ex.: f = nulo).
    // A referência fica num quadro de limpeza: se a chamada lançar uma exceção, o
    // desenrolar (delegua_excecao_lancar) a libera antes do longjmp.
    void* retido = funcao;
    DELEGUA_ARC_QUADRO(limpeza, 1);
    limpeza.quadro.slots[0] = &retido;
    delegua_arc_reter(funcao);
    delegua_arc_quadro_empilhar(&limpeza.quadro);
    void* resultado = funcao->invocar(funcao, quantidade, argumentos);
    delegua_arc_quadro_desempilhar(&limpeza.quadro);
    delegua_arc_liberar(retido);
    return resultado;
}

// ─── Células ─────────────────────────────────────────────────────────────────

static void celula_destruir(void* payload) {
    void** conteudo = (void**)payload;
    delegua_arc_liberar(*conteudo);
    *conteudo = NULL;
}

static void celula_visitar_filhos(void* payload, void (*visitante)(void* filho, void* contexto), void* contexto) {
    void* conteudo = *(void**)payload;
    if (conteudo && delegua_arc_eh_gerenciado(conteudo)) visitante(conteudo, contexto);
}

static const ArcDescritor DESCRITOR_CELULA = {"célula", NULL, NULL};
static const ArcDescritor DESCRITOR_CELULA_GERENCIADA = {"célula", celula_destruir, celula_visitar_filhos};

void* delegua_celula_criar(int64_t tamanho, int32_t gerenciada) {
    if (tamanho < (int64_t)sizeof(void*)) tamanho = (int64_t)sizeof(void*);
    return delegua_arc_alocar((size_t)tamanho, gerenciada ? &DESCRITOR_CELULA_GERENCIADA : &DESCRITOR_CELULA);
}
