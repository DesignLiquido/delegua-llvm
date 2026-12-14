#include "biblioteca_abi.h"
#include "arc.h"
#include "qualquer.h"
#include "vetor.h"
#include "dicionario.h"

#include <stdlib.h>
#include <string.h>

static char* duplicar_cstr(const char* s) {
    if (!s) s = "";
    size_t n = strlen(s);
    char* copia = (char*)malloc(n + 1);
    if (!copia) return NULL;
    memcpy(copia, s, n + 1);
    return copia;
}

static char* duplicar_texto_arc(const char* s) {
    if (!s) s = "";
    size_t n = strlen(s);
    char* copia = (char*)delegua_arc_alocar(n + 1, &delegua_descritor_texto);
    memcpy(copia, s, n + 1);
    return copia;
}

void delegua_abi_definir_erro(DeleguaAbiValor* destino, const char* mensagem) {
    memset(destino, 0, sizeof(*destino));
    destino->tipo = DELEGUA_ABI_ERRO;
    destino->texto = duplicar_cstr(mensagem ? mensagem : "Erro desconhecido na biblioteca dinâmica.");
}

void delegua_abi_liberar_valor(DeleguaAbiValor* valor) {
    if (!valor) return;
    if (valor->texto) {
        free(valor->texto);
        valor->texto = NULL;
    }
    if (valor->elementos) {
        for (int32_t i = 0; i < valor->tamanho; i++) {
            delegua_abi_liberar_valor(&valor->elementos[i]);
        }
        free(valor->elementos);
        valor->elementos = NULL;
    }
    if (valor->chaves) {
        for (int32_t i = 0; i < valor->tamanho; i++) {
            free(valor->chaves[i]);
        }
        free(valor->chaves);
        valor->chaves = NULL;
    }
    valor->tamanho = 0;
    valor->tipo = DELEGUA_ABI_NULO;
}

void delegua_abi_de_qualquer(const void* origem, DeleguaAbiValor* destino) {
    memset(destino, 0, sizeof(*destino));
    if (!origem) {
        destino->tipo = DELEGUA_ABI_NULO;
        return;
    }

    int32_t tipo = delegua_qualquer_tipo(origem);
    switch (tipo) {
        case DELEGUA_TIPO_NULO:
            destino->tipo = DELEGUA_ABI_NULO;
            return;

        case DELEGUA_TIPO_INTEIRO:
            destino->tipo = DELEGUA_ABI_INTEIRO;
            destino->inteiro = delegua_qualquer_para_inteiro(origem);
            return;

        case DELEGUA_TIPO_LONGO:
            destino->tipo = DELEGUA_ABI_LONGO;
            destino->longo = delegua_qualquer_para_longo(origem);
            return;

        case DELEGUA_TIPO_NUMERO:
            destino->tipo = DELEGUA_ABI_NUMERO;
            destino->numero = delegua_qualquer_para_numero(origem);
            return;

        case DELEGUA_TIPO_LOGICO:
            destino->tipo = DELEGUA_ABI_LOGICO;
            destino->inteiro = delegua_qualquer_para_logico(origem) ? 1 : 0;
            return;

        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO:
            destino->tipo = DELEGUA_ABI_TEXTO;
            destino->texto = duplicar_cstr((const char*)origem);
            return;

        case DELEGUA_TIPO_VETOR: {
            const Vetor* v = (const Vetor*)origem;
            int32_t n = v->tamanho;
            destino->tipo = DELEGUA_ABI_VETOR;
            destino->tamanho = n;
            if (n <= 0) return;
            destino->elementos = (DeleguaAbiValor*)calloc((size_t)n, sizeof(DeleguaAbiValor));
            if (!destino->elementos) {
                destino->tamanho = 0;
                return;
            }
            if (v->gerenciado) {
                void** dados = (void**)v->ptr;
                for (int32_t i = 0; i < n; i++) {
                    delegua_abi_de_qualquer(dados[i], &destino->elementos[i]);
                }
            } else if (v->longo) {
                int64_t* dados = (int64_t*)v->ptr;
                for (int32_t i = 0; i < n; i++) {
                    destino->elementos[i].tipo = DELEGUA_ABI_LONGO;
                    destino->elementos[i].longo = dados[i];
                }
            } else if (v->tam_elem == (int)sizeof(double)) {
                double* dados = (double*)v->ptr;
                for (int32_t i = 0; i < n; i++) {
                    destino->elementos[i].tipo = DELEGUA_ABI_NUMERO;
                    destino->elementos[i].numero = dados[i];
                }
            } else if (v->tam_elem == (int)sizeof(int32_t)) {
                int32_t* dados = (int32_t*)v->ptr;
                for (int32_t i = 0; i < n; i++) {
                    destino->elementos[i].tipo = DELEGUA_ABI_INTEIRO;
                    destino->elementos[i].inteiro = dados[i];
                }
            } else if (v->tam_elem == 1) {
                uint8_t* dados = (uint8_t*)v->ptr;
                for (int32_t i = 0; i < n; i++) {
                    destino->elementos[i].tipo = DELEGUA_ABI_LOGICO;
                    destino->elementos[i].inteiro = dados[i] ? 1 : 0;
                }
            }
            return;
        }

        case DELEGUA_TIPO_DICIONARIO: {
            Dicionario* d = (Dicionario*)origem;
            Vetor* chaves = delegua_dicionario_chaves(d);
            Vetor* valores = delegua_dicionario_valores(d);
            int32_t n = chaves ? chaves->tamanho : 0;
            destino->tipo = DELEGUA_ABI_DICIONARIO;
            destino->tamanho = n;
            if (n > 0) {
                destino->chaves = (char**)calloc((size_t)n, sizeof(char*));
                destino->elementos = (DeleguaAbiValor*)calloc((size_t)n, sizeof(DeleguaAbiValor));
                if (destino->chaves && destino->elementos) {
                    char** dadosChaves = (char**)chaves->ptr;
                    void** dadosValores = (void**)valores->ptr;
                    for (int32_t i = 0; i < n; i++) {
                        destino->chaves[i] = duplicar_cstr(dadosChaves[i]);
                        delegua_abi_de_qualquer(dadosValores[i], &destino->elementos[i]);
                    }
                } else {
                    destino->tamanho = 0;
                }
            }
            delegua_arc_liberar(chaves);
            delegua_arc_liberar(valores);
            return;
        }

        default: {
            char* texto = delegua_qualquer_para_texto(origem);
            destino->tipo = DELEGUA_ABI_TEXTO;
            destino->texto = duplicar_cstr(texto);
            delegua_arc_liberar(texto);
            return;
        }
    }
}

void* delegua_abi_para_qualquer(const DeleguaAbiValor* origem) {
    if (!origem) return NULL;
    switch (origem->tipo) {
        case DELEGUA_ABI_NULO:
            return NULL;

        case DELEGUA_ABI_INTEIRO:
            return delegua_qualquer_de_inteiro(origem->inteiro);

        case DELEGUA_ABI_LONGO:
            return delegua_qualquer_de_longo(origem->longo);

        case DELEGUA_ABI_NUMERO:
            return delegua_qualquer_de_numero(origem->numero);

        case DELEGUA_ABI_LOGICO:
            return delegua_qualquer_de_logico(origem->inteiro ? 1 : 0);

        case DELEGUA_ABI_TEXTO:
            return duplicar_texto_arc(origem->texto);

        case DELEGUA_ABI_VETOR: {
            int32_t n = origem->tamanho;
            Vetor* v = delegua_vetor_criar(0, (int)sizeof(void*), DELEGUA_ELEMENTOS_GERENCIADOS);
            for (int32_t i = 0; i < n; i++) {
                void* elem = delegua_abi_para_qualquer(&origem->elementos[i]);
                delegua_vetor_adicionar(v, &elem, (int)sizeof(void*));
                delegua_arc_liberar(elem);
            }
            return v;
        }

        case DELEGUA_ABI_DICIONARIO: {
            int32_t n = origem->tamanho;
            Dicionario* d = delegua_dicionario_criar();
            for (int32_t i = 0; i < n; i++) {
                const char* chave = (origem->chaves && origem->chaves[i]) ? origem->chaves[i] : "";
                void* val = delegua_abi_para_qualquer(&origem->elementos[i]);
                delegua_dicionario_definir(d, chave, val);
                delegua_arc_liberar(val);
            }
            return d;
        }

        default:
            return NULL;
    }
}
