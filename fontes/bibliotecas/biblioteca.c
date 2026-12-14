#include "biblioteca.h"
#include "biblioteca_abi.h"
#include "arc.h"
#include "excecoes.h"
#include "qualquer.h"

#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
typedef HMODULE DeleguaLibHandle;
#else
#include <dlfcn.h>
typedef void* DeleguaLibHandle;
#endif

typedef int32_t (*FnAbiVersao)(void);
typedef void (*FnAbiInicializar)(void);
typedef void (*FnAbiListar)(DeleguaAbiValor* saida);
typedef void (*FnAbiChamar)(const char* nome, int32_t argc, const DeleguaAbiValor* argv, DeleguaAbiValor* saida);
typedef void (*FnAbiLiberar)(DeleguaAbiValor* valor);

typedef struct {
    int32_t ativa;
    DeleguaLibHandle handle;
    FnAbiVersao versao;
    FnAbiInicializar inicializar;
    FnAbiListar listar;
    FnAbiChamar chamar;
    FnAbiLiberar liberar;
} BibliotecaAberta;

static BibliotecaAberta* bibliotecas = NULL;
static int32_t capacidade_bibliotecas = 0;

static DeleguaLibHandle abrir_so(const char* caminho) {
    if (!caminho || !caminho[0]) return NULL;
#ifdef _WIN32
    int wlen = MultiByteToWideChar(CP_UTF8, 0, caminho, -1, NULL, 0);
    if (wlen <= 0) return NULL;
    wchar_t* wcaminho = (wchar_t*)malloc((size_t)wlen * sizeof(wchar_t));
    if (!wcaminho) return NULL;
    MultiByteToWideChar(CP_UTF8, 0, caminho, -1, wcaminho, wlen);
    HMODULE h = LoadLibraryW(wcaminho);
    free(wcaminho);
    return h;
#else
    return dlopen(caminho, RTLD_NOW | RTLD_LOCAL);
#endif
}

static void* simbolo_so(DeleguaLibHandle h, const char* nome) {
#ifdef _WIN32
    return (void*)GetProcAddress(h, nome);
#else
    return dlsym(h, nome);
#endif
}

static void fechar_so(DeleguaLibHandle h) {
    if (!h) return;
#ifdef _WIN32
    FreeLibrary(h);
#else
    dlclose(h);
#endif
}

static BibliotecaAberta* obter_biblioteca(int32_t id) {
    if (id <= 0 || id > capacidade_bibliotecas) return NULL;
    BibliotecaAberta* b = &bibliotecas[id - 1];
    return b->ativa ? b : NULL;
}

int32_t delegua_biblioteca_abrir(const char* caminho) {
    DeleguaLibHandle h = abrir_so(caminho);
    if (!h) return 0;

    FnAbiVersao fn_versao = (FnAbiVersao)simbolo_so(h, "delegua_abi_versao");
    FnAbiInicializar fn_init = (FnAbiInicializar)simbolo_so(h, "delegua_abi_inicializar");
    FnAbiListar fn_listar = (FnAbiListar)simbolo_so(h, "delegua_abi_listar");
    FnAbiChamar fn_chamar = (FnAbiChamar)simbolo_so(h, "delegua_abi_chamar");
    FnAbiLiberar fn_liberar = (FnAbiLiberar)simbolo_so(h, "delegua_abi_liberar");

    if (!fn_versao || !fn_init || !fn_listar || !fn_chamar || !fn_liberar) {
        fechar_so(h);
        return 0;
    }
    if (fn_versao() != DELEGUA_ABI_VERSAO_ATUAL) {
        fechar_so(h);
        return 0;
    }

    fn_init();

    int32_t indice = -1;
    for (int32_t i = 0; i < capacidade_bibliotecas; i++) {
        if (!bibliotecas[i].ativa) {
            indice = i;
            break;
        }
    }
    if (indice < 0) {
        int32_t nova_cap = capacidade_bibliotecas == 0 ? 8 : capacidade_bibliotecas * 2;
        BibliotecaAberta* novo = (BibliotecaAberta*)realloc(
            bibliotecas,
            (size_t)nova_cap * sizeof(BibliotecaAberta)
        );
        if (!novo) {
            fechar_so(h);
            return 0;
        }
        memset(novo + capacidade_bibliotecas, 0, (size_t)(nova_cap - capacidade_bibliotecas) * sizeof(BibliotecaAberta));
        bibliotecas = novo;
        indice = capacidade_bibliotecas;
        capacidade_bibliotecas = nova_cap;
    }

    bibliotecas[indice].ativa = 1;
    bibliotecas[indice].handle = h;
    bibliotecas[indice].versao = fn_versao;
    bibliotecas[indice].inicializar = fn_init;
    bibliotecas[indice].listar = fn_listar;
    bibliotecas[indice].chamar = fn_chamar;
    bibliotecas[indice].liberar = fn_liberar;

    return indice + 1;
}

Vetor* delegua_biblioteca_simbolos(int32_t id) {
    Vetor* resultado = delegua_vetor_criar(0, (int)sizeof(void*), DELEGUA_ELEMENTOS_GERENCIADOS);
    BibliotecaAberta* b = obter_biblioteca(id);
    if (!b) return resultado;

    DeleguaAbiValor lista;
    memset(&lista, 0, sizeof(lista));
    b->listar(&lista);

    if (lista.tipo == DELEGUA_ABI_VETOR && lista.elementos) {
        for (int32_t i = 0; i < lista.tamanho; i++) {
            if (lista.elementos[i].tipo == DELEGUA_ABI_TEXTO && lista.elementos[i].texto) {
                const char* s = lista.elementos[i].texto;
                size_t len = strlen(s);
                char* copia = (char*)delegua_arc_alocar(len + 1, &delegua_descritor_texto);
                memcpy(copia, s, len + 1);
                delegua_vetor_adicionar(resultado, &copia, (int)sizeof(void*));
                delegua_arc_liberar(copia);
            }
        }
    }

    b->liberar(&lista);
    return resultado;
}

void* delegua_biblioteca_chamar(int32_t id, const char* nome, Vetor* argumentos) {
    BibliotecaAberta* b = obter_biblioteca(id);
    if (!b) {
        delegua_excecao_lancar(NULL, "Biblioteca dinâmica inválida ou já fechada.");
        return NULL;
    }

    int32_t argc = argumentos ? argumentos->tamanho : 0;
    DeleguaAbiValor* argv = NULL;
    if (argc > 0) {
        argv = (DeleguaAbiValor*)calloc((size_t)argc, sizeof(DeleguaAbiValor));
        if (!argv) {
            delegua_excecao_lancar(NULL, "Sem memória ao chamar biblioteca dinâmica.");
            return NULL;
        }
        if (argumentos->gerenciado) {
            void** dados = (void**)argumentos->ptr;
            for (int32_t i = 0; i < argc; i++) {
                delegua_abi_de_qualquer(dados[i], &argv[i]);
            }
        } else if (argumentos->longo) {
            int64_t* dados = (int64_t*)argumentos->ptr;
            for (int32_t i = 0; i < argc; i++) {
                argv[i].tipo = DELEGUA_ABI_LONGO;
                argv[i].longo = dados[i];
            }
        } else if (argumentos->tam_elem == (int)sizeof(double)) {
            double* dados = (double*)argumentos->ptr;
            for (int32_t i = 0; i < argc; i++) {
                argv[i].tipo = DELEGUA_ABI_NUMERO;
                argv[i].numero = dados[i];
            }
        } else if (argumentos->tam_elem == (int)sizeof(int32_t)) {
            int32_t* dados = (int32_t*)argumentos->ptr;
            for (int32_t i = 0; i < argc; i++) {
                argv[i].tipo = DELEGUA_ABI_INTEIRO;
                argv[i].inteiro = dados[i];
            }
        } else if (argumentos->tam_elem == 1) {
            uint8_t* dados = (uint8_t*)argumentos->ptr;
            for (int32_t i = 0; i < argc; i++) {
                argv[i].tipo = DELEGUA_ABI_LOGICO;
                argv[i].inteiro = dados[i] ? 1 : 0;
            }
        }
    }

    DeleguaAbiValor saida;
    memset(&saida, 0, sizeof(saida));
    b->chamar(nome, argc, argv, &saida);

    if (argv) {
        for (int32_t i = 0; i < argc; i++) {
            delegua_abi_liberar_valor(&argv[i]);
        }
        free(argv);
    }

    if (saida.tipo == DELEGUA_ABI_ERRO) {
        const char* erro_origem = saida.texto ? saida.texto : "Erro ao chamar biblioteca dinâmica.";
        size_t len = strlen(erro_origem);
        char* copia_erro = (char*)malloc(len + 1);
        if (copia_erro) memcpy(copia_erro, erro_origem, len + 1);
        b->liberar(&saida);
        delegua_excecao_lancar(NULL, copia_erro ? copia_erro : "Erro ao chamar biblioteca dinâmica.");
        free(copia_erro);
        return NULL;
    }

    void* resultado = delegua_abi_para_qualquer(&saida);
    b->liberar(&saida);
    return resultado;
}

int32_t delegua_biblioteca_fechar(int32_t id) {
    BibliotecaAberta* b = obter_biblioteca(id);
    if (!b) return 0;
    fechar_so(b->handle);
    memset(b, 0, sizeof(*b));
    return 1;
}
