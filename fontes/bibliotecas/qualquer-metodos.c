// Métodos e índices sobre valores `qualquer`.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "arc.h"
#include "dicionario.h"
#include "funcoes.h"
#include "padrao.h"
#include "qualquer.h"
#include "texto.h"
#include "vetor.h"

static int eh_textual(int32_t tipo) {
    return tipo == DELEGUA_TIPO_TEXTO || tipo == DELEGUA_TIPO_DESCONHECIDO;
}

static const char* nome_do_tipo(int32_t tipo) {
    switch (tipo) {
        case DELEGUA_TIPO_NULO: return "nulo";
        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO: return "texto";
        case DELEGUA_TIPO_NUMERO: return "número";
        case DELEGUA_TIPO_INTEIRO: return "inteiro";
        case DELEGUA_TIPO_LONGO: return "longo";
        case DELEGUA_TIPO_LOGICO: return "lógico";
        case DELEGUA_TIPO_VETOR: return "vetor";
        case DELEGUA_TIPO_DICIONARIO: return "dicionário";
        case DELEGUA_TIPO_FUNCAO: return "função";
        default: return "objeto";
    }
}

static void falhar_metodo(const char* nome, int32_t tipo) {
    char mensagem[256];
    snprintf(mensagem, sizeof mensagem, "Método '%s' não existe para valores do tipo %s.", nome, nome_do_tipo(tipo));
    falhar(mensagem);
}

static int nome_eh(const char* nome, const char* a, const char* b) {
    return strcmp(nome, a) == 0 || (b && strcmp(nome, b) == 0);
}

static void* argumento(int32_t quantidade, void** argumentos, int32_t i) {
    return i < quantidade ? argumentos[i] : NULL;
}

// Texto de um argumento: o próprio texto (emprestado) ou a representação textual (+1, `*proprio`
// = 1), que o chamador solta com liberar_texto_argumento.
static char* texto_argumento(const void* valor, int* proprio) {
    int32_t tipo = delegua_qualquer_tipo(valor);
    *proprio = 0;
    if (eh_textual(tipo)) return (char*)valor;
    if (tipo == DELEGUA_TIPO_NULO) return (char*)"";
    *proprio = 1;
    return delegua_qualquer_para_texto(valor);
}

static void liberar_texto_argumento(char* texto, int proprio) {
    if (proprio) delegua_arc_liberar(texto);
}

// Elemento `i` de um vetor como `qualquer` (+1).
static void* elemento_vetor(const Vetor* v, int i) {
    const char* elemento = (const char*)v->ptr + (size_t)i * (size_t)v->tam_elem;
    if (v->gerenciado) {
        void* valor = *(void* const*)elemento;
        delegua_arc_reter(valor);
        return valor;
    }
    if (v->tam_elem == 4) return delegua_qualquer_de_inteiro(*(const int32_t*)elemento);
    if (v->tam_elem == 1) return delegua_qualquer_de_logico(*(const uint8_t*)elemento);
    if (v->longo) return delegua_qualquer_de_longo(*(const int64_t*)elemento);
    return delegua_qualquer_de_numero(*(const double*)elemento);
}

// Grava `valor` em `destino` no formato dos elementos de `v`. Em vetores gerenciados só copia
// o ponteiro: reter e liberar ficam com quem chama.
static void gravar_elemento(const Vetor* v, char* destino, void* valor) {
    if (v->gerenciado) *(void**)destino = valor;
    else if (v->tam_elem == 4) *(int32_t*)destino = delegua_qualquer_para_inteiro(valor);
    else if (v->tam_elem == 1) *(uint8_t*)destino = (uint8_t)delegua_qualquer_para_logico(valor);
    else if (v->longo) *(int64_t*)destino = delegua_qualquer_para_longo(valor);
    else *(double*)destino = delegua_qualquer_para_numero(valor);
}

static void* metodo_texto(const char* nome, const char* s, int32_t quantidade, void** argumentos) {
    if (strcmp(nome, "tamanho") == 0) return delegua_qualquer_de_inteiro(delegua_texto_tamanho(s));
    if (nome_eh(nome, "aparar", NULL)) return delegua_texto_aparar(s);
    if (nome_eh(nome, "apararInicio", "apararInício")) return delegua_texto_aparar_inicio(s);
    if (nome_eh(nome, "apararFim", NULL)) return delegua_texto_aparar_fim(s);
    if (nome_eh(nome, "minusculo", "minúsculo")) return delegua_texto_minusculo(s);
    if (nome_eh(nome, "maiusculo", "maiúsculo")) return delegua_texto_maiusculo(s);
    if (nome_eh(nome, "inverter", NULL)) return delegua_texto_inverter(s);
    if (nome_eh(nome, "subtexto", NULL)) {
        int32_t inicio = delegua_qualquer_para_inteiro(argumento(quantidade, argumentos, 0));
        int32_t fim = quantidade > 1 ? delegua_qualquer_para_inteiro(argumentos[1]) : delegua_texto_tamanho(s);
        return delegua_texto_subtexto(s, inicio, fim);
    }

    int proprio = 0;
    char* a = texto_argumento(argumento(quantidade, argumentos, 0), &proprio);
    void* resultado;
    if (nome_eh(nome, "contem", "contém") || nome_eh(nome, "inclui", NULL)) {
        resultado = delegua_qualquer_de_logico(delegua_texto_inclui(s, a));
    } else if (nome_eh(nome, "comecaCom", "começaCom")) {
        resultado = delegua_qualquer_de_logico(delegua_texto_comeca_com(s, a));
    } else if (nome_eh(nome, "terminaCom", NULL)) {
        resultado = delegua_qualquer_de_logico(delegua_texto_termina_com(s, a));
    } else if (nome_eh(nome, "dividir", NULL)) {
        int32_t limite = quantidade > 1 ? delegua_qualquer_para_inteiro(argumentos[1]) : 0;
        resultado = delegua_texto_dividir(s, a, limite);
    } else if (nome_eh(nome, "encontrar", "indiceDe")) {
        int32_t inicio = quantidade > 1 ? delegua_qualquer_para_inteiro(argumentos[1]) : 0;
        resultado = delegua_qualquer_de_inteiro(delegua_texto_encontrar(s, a, inicio));
    } else if (nome_eh(nome, "substituir", NULL)) {
        int proprio_b = 0;
        char* b = texto_argumento(argumento(quantidade, argumentos, 1), &proprio_b);
        resultado = delegua_texto_substituir(s, a, b);
        liberar_texto_argumento(b, proprio_b);
    } else {
        liberar_texto_argumento(a, proprio);
        falhar_metodo(nome, DELEGUA_TIPO_TEXTO);
        return NULL;
    }
    liberar_texto_argumento(a, proprio);
    return resultado;
}

static void* juntar_vetor(Vetor* v, int32_t quantidade, void** argumentos) {
    int proprio = 0;
    char* separador = quantidade > 0 ? texto_argumento(argumentos[0], &proprio) : (char*)",";
    size_t tamanho_separador = strlen(separador);
    // Representações textuais primeiro, para dimensionar o resultado de uma vez.
    char** partes = (char**)calloc((size_t)(v->tamanho > 0 ? v->tamanho : 1), sizeof(char*));
    if (!partes) abort();
    size_t total = 0;
    for (int i = 0; i < v->tamanho; i++) {
        void* elemento = elemento_vetor(v, i);
        partes[i] = delegua_qualquer_para_texto(elemento);
        delegua_arc_liberar(elemento);
        total += strlen(partes[i]) + (i > 0 ? tamanho_separador : 0);
    }
    char* resultado = delegua_arc_texto_criar(total);
    char* cursor = resultado;
    for (int i = 0; i < v->tamanho; i++) {
        if (i > 0) {
            memcpy(cursor, separador, tamanho_separador);
            cursor += tamanho_separador;
        }
        size_t n = strlen(partes[i]);
        memcpy(cursor, partes[i], n);
        cursor += n;
        delegua_arc_liberar(partes[i]);
    }
    *cursor = '\0';
    free(partes);
    liberar_texto_argumento(separador, proprio);
    return resultado;
}

// ─── ordenar, fatiar, filtrarPor, mapear ─────────────────────────────────────

// Chama a função `funcao` (valor de função) com os argumentos dados; resultado +1.
static void* chamar(void* funcao, int32_t quantidade, void** argumentos) {
    return delegua_funcao_chamar(funcao, quantidade, argumentos);
}

typedef struct {
    void** valores;  // elementos como `qualquer` (+1 cada)
    void* funcao;    // comparador opcional (valor de função)
} ContextoOrdenacao;

// 1 se o elemento `a` deve vir depois de `b`: resultado do comparador maior que zero (ou
// verdadeiro), como na ordenação tipada; sem comparador, `a > b` pela etiqueta.
static int deve_vir_depois(ContextoOrdenacao* contexto, int a, int b) {
    void* va = contexto->valores[a];
    void* vb = contexto->valores[b];
    if (!contexto->funcao) return delegua_qualquer_comparar(DELEGUA_CMP_MAIOR, va, vb);
    void* argumentos[2] = {va, vb};
    void* resultado = chamar(contexto->funcao, 2, argumentos);
    int depois = delegua_qualquer_tipo(resultado) == DELEGUA_TIPO_LOGICO
                     ? delegua_qualquer_para_logico(resultado)
                     : delegua_qualquer_para_numero(resultado) > 0.0;
    delegua_arc_liberar(resultado);
    return depois;
}

// Ordenação por mescla (estável) de índices.
static void ordenar_indices(ContextoOrdenacao* contexto, int* indices, int* auxiliar, int quantidade) {
    if (quantidade < 2) return;
    int meio = quantidade / 2;
    ordenar_indices(contexto, indices, auxiliar, meio);
    ordenar_indices(contexto, indices + meio, auxiliar, quantidade - meio);
    int i = 0, j = meio, k = 0;
    while (i < meio && j < quantidade) {
        if (deve_vir_depois(contexto, indices[i], indices[j])) auxiliar[k++] = indices[j++];
        else auxiliar[k++] = indices[i++];
    }
    while (i < meio) auxiliar[k++] = indices[i++];
    while (j < quantidade) auxiliar[k++] = indices[j++];
    memcpy(indices, auxiliar, (size_t)quantidade * sizeof(int));
}

static void* ordenar_vetor(Vetor* v, void* funcao) {
    int n = v->tamanho;
    if (n > 1) {
        // Memória de trabalho em alocações ARC, num quadro de limpeza: o comparador pode lançar.
        Vetor* valores = delegua_vetor_criar(n, (int)sizeof(void*), 1);
        int* indices = (int*)delegua_arc_alocar((size_t)n * sizeof(int), NULL);
        int* auxiliar = (int*)delegua_arc_alocar((size_t)n * sizeof(int), NULL);
        char* copia = (char*)delegua_arc_alocar((size_t)n * (size_t)v->tam_elem, NULL);
        DELEGUA_ARC_QUADRO(limpeza, 4);
        limpeza.quadro.slots[0] = (void**)&valores;
        limpeza.quadro.slots[1] = (void**)&indices;
        limpeza.quadro.slots[2] = (void**)&auxiliar;
        limpeza.quadro.slots[3] = (void**)&copia;
        delegua_arc_quadro_empilhar(&limpeza.quadro);
        ContextoOrdenacao contexto = {(void**)valores->ptr, funcao};
        for (int i = 0; i < n; i++) {
            contexto.valores[i] = elemento_vetor(v, i);
            indices[i] = i;
        }
        ordenar_indices(&contexto, indices, auxiliar, n);
        delegua_arc_quadro_desempilhar(&limpeza.quadro);
        // Reordena os bytes dos elementos (ponteiros de vetores gerenciados mudam só de lugar).
        memcpy(copia, v->ptr, (size_t)n * (size_t)v->tam_elem);
        for (int i = 0; i < n; i++) {
            memcpy((char*)v->ptr + (size_t)i * (size_t)v->tam_elem,
                   copia + (size_t)indices[i] * (size_t)v->tam_elem,
                   (size_t)v->tam_elem);
        }
        delegua_arc_liberar(copia);
        delegua_arc_liberar(auxiliar);
        delegua_arc_liberar(indices);
        delegua_arc_liberar(valores);
    }
    // Ordena no próprio vetor e o devolve (+1), como a ordenação tipada.
    delegua_arc_reter(v);
    return v;
}

static void* filtrar_vetor(Vetor* v, void* funcao) {
    Vetor* saida = delegua_vetor_criar(0, v->tam_elem, delegua_vetor_elementos(v));
    void* elemento = NULL;
    DELEGUA_ARC_QUADRO(limpeza, 2);
    limpeza.quadro.slots[0] = (void**)&saida;
    limpeza.quadro.slots[1] = &elemento;
    delegua_arc_quadro_empilhar(&limpeza.quadro);
    for (int i = 0; i < v->tamanho; i++) {
        elemento = elemento_vetor(v, i);
        void* resultado = chamar(funcao, 1, &elemento);
        if (delegua_qualquer_para_logico(resultado)) {
            // Copia o elemento no formato do vetor (adicionar retém em vetores gerenciados).
            delegua_vetor_adicionar(saida, (char*)v->ptr + (size_t)i * (size_t)v->tam_elem, v->tam_elem);
        }
        delegua_arc_liberar(resultado);
        delegua_arc_liberar(elemento);
        elemento = NULL;
    }
    delegua_arc_quadro_desempilhar(&limpeza.quadro);
    return saida;
}

static void* mapear_vetor(Vetor* v, void* funcao) {
    // Os resultados podem ter qualquer tipo: vetor de `qualquer`.
    Vetor* saida = delegua_vetor_criar(0, (int)sizeof(void*), 1);
    void* elemento = NULL;
    DELEGUA_ARC_QUADRO(limpeza, 2);
    limpeza.quadro.slots[0] = (void**)&saida;
    limpeza.quadro.slots[1] = &elemento;
    delegua_arc_quadro_empilhar(&limpeza.quadro);
    for (int i = 0; i < v->tamanho; i++) {
        elemento = elemento_vetor(v, i);
        void* resultado = chamar(funcao, 1, &elemento);
        delegua_vetor_adicionar(saida, &resultado, (int)sizeof(void*));
        delegua_arc_liberar(resultado);
        delegua_arc_liberar(elemento);
        elemento = NULL;
    }
    delegua_arc_quadro_desempilhar(&limpeza.quadro);
    return saida;
}

static void* metodo_vetor(const char* nome, Vetor* v, int32_t quantidade, void** argumentos) {
    if (nome_eh(nome, "ordenar", NULL)) return ordenar_vetor(v, argumento(quantidade, argumentos, 0));
    if (nome_eh(nome, "fatiar", NULL)) {
        int32_t inicio = delegua_qualquer_para_inteiro(argumento(quantidade, argumentos, 0));
        int32_t fim = quantidade > 1 ? delegua_qualquer_para_inteiro(argumentos[1]) : 0x7fffffff;
        return delegua_vetor_fatiar(v, inicio, fim, v->tam_elem);
    }
    if (nome_eh(nome, "filtrarPor", NULL) || nome_eh(nome, "mapear", NULL)) {
        void* funcao = argumento(quantidade, argumentos, 0);
        if (delegua_qualquer_tipo(funcao) != DELEGUA_TIPO_FUNCAO) {
            char mensagem[160];
            snprintf(mensagem, sizeof mensagem, "Método '%s' espera uma função como argumento.", nome);
            falhar(mensagem);
            return NULL;
        }
        return nome[0] == 'f' ? filtrar_vetor(v, funcao) : mapear_vetor(v, funcao);
    }
    if (strcmp(nome, "tamanho") == 0) return delegua_qualquer_de_inteiro(v->tamanho);
    if (nome_eh(nome, "adicionar", "empilhar")) {
        char elemento[8] = {0};
        gravar_elemento(v, elemento, argumento(quantidade, argumentos, 0));
        // delegua_vetor_adicionar retém o elemento de vetores gerenciados.
        return delegua_qualquer_de_inteiro(delegua_vetor_adicionar(v, elemento, v->tam_elem));
    }
    if (nome_eh(nome, "contem", "contém") || nome_eh(nome, "inclui", NULL)) {
        void* procurado = argumento(quantidade, argumentos, 0);
        for (int i = 0; i < v->tamanho; i++) {
            void* elemento = elemento_vetor(v, i);
            int igual = delegua_qualquer_comparar(DELEGUA_CMP_IGUAL, elemento, procurado);
            delegua_arc_liberar(elemento);
            if (igual) return delegua_qualquer_de_logico(1);
        }
        return delegua_qualquer_de_logico(0);
    }
    if (nome_eh(nome, "encontrar", "indiceDe")) {
        // Posição do primeiro elemento igual ao argumento, ou -1.
        void* procurado = argumento(quantidade, argumentos, 0);
        for (int i = 0; i < v->tamanho; i++) {
            void* elemento = elemento_vetor(v, i);
            int igual = delegua_qualquer_comparar(DELEGUA_CMP_IGUAL, elemento, procurado);
            delegua_arc_liberar(elemento);
            if (igual) return delegua_qualquer_de_inteiro(i);
        }
        return delegua_qualquer_de_inteiro(-1);
    }
    if (nome_eh(nome, "juntar", NULL)) return juntar_vetor(v, quantidade, argumentos);
    if (nome_eh(nome, "removerUltimo", "desempilhar")) {
        if (v->tamanho <= 0) return NULL;
        void* ultimo = elemento_vetor(v, v->tamanho - 1);
        delegua_vetor_remover_ultimo(v);
        return ultimo;
    }
    if (nome_eh(nome, "removerPrimeiro", NULL)) {
        if (v->tamanho <= 0) return NULL;
        void* primeiro = elemento_vetor(v, 0);
        delegua_vetor_remover_primeiro(v, v->tam_elem);
        return primeiro;
    }
    if (nome_eh(nome, "inverter", NULL)) {
        delegua_vetor_inverter(v, v->tam_elem);
        delegua_arc_reter(v);
        return v;
    }
    falhar_metodo(nome, DELEGUA_TIPO_VETOR);
    return NULL;
}

static void* metodo_dicionario(const char* nome, Dicionario* d, int32_t quantidade, void** argumentos) {
    if (strcmp(nome, "tamanho") == 0) return delegua_qualquer_de_inteiro(delegua_dicionario_tamanho(d));
    if (nome_eh(nome, "chaves", NULL)) return delegua_dicionario_chaves(d);
    if (nome_eh(nome, "valores", NULL)) return delegua_dicionario_valores(d);
    int proprio = 0;
    char* chave = texto_argumento(argumento(quantidade, argumentos, 0), &proprio);
    void* resultado;
    if (nome_eh(nome, "contem", "contém")) {
        resultado = delegua_qualquer_de_logico(delegua_dicionario_contem(d, chave));
    } else if (nome_eh(nome, "remover", NULL)) {
        resultado = delegua_qualquer_de_logico(delegua_dicionario_remover(d, chave));
    } else {
        liberar_texto_argumento(chave, proprio);
        falhar_metodo(nome, DELEGUA_TIPO_DICIONARIO);
        return NULL;
    }
    liberar_texto_argumento(chave, proprio);
    return resultado;
}

void* delegua_qualquer_metodo(const char* nome, void* alvo, int32_t quantidade, void** argumentos) {
    int32_t tipo = delegua_qualquer_tipo(alvo);
    switch (tipo) {
        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO: return metodo_texto(nome, (const char*)alvo, quantidade, argumentos);
        case DELEGUA_TIPO_VETOR: return metodo_vetor(nome, (Vetor*)alvo, quantidade, argumentos);
        case DELEGUA_TIPO_DICIONARIO: return metodo_dicionario(nome, (Dicionario*)alvo, quantidade, argumentos);
        default: falhar_metodo(nome, tipo); return NULL;
    }
}

void* delegua_qualquer_para_vetor(void* valor, int32_t disposicao) {
    int32_t tipo = delegua_qualquer_tipo(valor);
    if (tipo == DELEGUA_TIPO_NULO) return NULL;
    if (tipo != DELEGUA_TIPO_VETOR) {
        char mensagem[160];
        snprintf(mensagem, sizeof mensagem, "Valor do tipo %s não é um vetor.", nome_do_tipo(tipo));
        falhar(mensagem);
        return NULL;
    }
    Vetor* v = (Vetor*)valor;
    int gerenciado = disposicao == 0;
    int tam_elem = gerenciado ? (int)sizeof(void*) : disposicao == 1 ? 4 : disposicao == 3 ? 1 : 8;
    int elementos = gerenciado         ? DELEGUA_ELEMENTOS_GERENCIADOS
                    : disposicao == 4 ? DELEGUA_ELEMENTOS_LONGO
                                      : DELEGUA_ELEMENTOS_VALORES;
    if (delegua_vetor_elementos(v) == elementos && v->tam_elem == tam_elem) {
        delegua_arc_reter(v);
        return v;
    }
    Vetor* convertido = delegua_vetor_criar(v->tamanho, tam_elem, elementos);
    for (int i = 0; i < v->tamanho; i++) {
        void* elemento = elemento_vetor(v, i);
        char* destino = (char*)convertido->ptr + (size_t)i * (size_t)tam_elem;
        if (gerenciado) {
            *(void**)destino = elemento;
            continue;
        }
        gravar_elemento(convertido, destino, elemento);
        delegua_arc_liberar(elemento);
    }
    return convertido;
}

void* delegua_qualquer_vetor_de_argumentos(void** argumentos, int32_t inicio, int32_t quantidade) {
    int32_t total = quantidade > inicio ? quantidade - inicio : 0;
    Vetor* vetor = delegua_vetor_criar(total, (int)sizeof(void*), 1);
    for (int32_t i = 0; i < total; i++) {
        delegua_arc_reter(argumentos[inicio + i]);
        ((void**)vetor->ptr)[i] = argumentos[inicio + i];
    }
    return vetor;
}

void* delegua_qualquer_iteravel(void* valor) {
    int32_t tipo = delegua_qualquer_tipo(valor);
    if (tipo == DELEGUA_TIPO_VETOR) {
        Vetor* v = (Vetor*)valor;
        if (v->gerenciado) {
            delegua_arc_reter(v);
            return v;
        }
        Vetor* elementos = delegua_vetor_criar(v->tamanho, (int)sizeof(void*), 1);
        for (int i = 0; i < v->tamanho; i++) ((void**)elementos->ptr)[i] = elemento_vetor(v, i);
        return elementos;
    }
    if (tipo == DELEGUA_TIPO_DICIONARIO) return delegua_dicionario_chaves((Dicionario*)valor);
    if (eh_textual(tipo)) {
        int32_t tamanho = delegua_texto_tamanho((const char*)valor);
        Vetor* caracteres = delegua_vetor_criar(tamanho, (int)sizeof(void*), 1);
        for (int32_t i = 0; i < tamanho; i++) {
            ((char**)caracteres->ptr)[i] = delegua_texto_caractere_em((const char*)valor, i);
        }
        return caracteres;
    }
    char mensagem[160];
    snprintf(mensagem, sizeof mensagem, "Valor do tipo %s não pode ser percorrido com `para cada`.", nome_do_tipo(tipo));
    falhar(mensagem);
    return NULL;
}

void* delegua_qualquer_indice_obter(void* alvo, const void* indice) {
    int32_t tipo = delegua_qualquer_tipo(alvo);
    if (tipo == DELEGUA_TIPO_VETOR) {
        Vetor* v = (Vetor*)alvo;
        int32_t i = delegua_qualquer_para_inteiro(indice);
        if (i < 0) i += v->tamanho;
        if (i < 0 || i >= v->tamanho) return NULL;
        return elemento_vetor(v, i);
    }
    if (tipo == DELEGUA_TIPO_DICIONARIO) {
        int proprio = 0;
        char* chave = texto_argumento(indice, &proprio);
        void* valor = delegua_dicionario_obter((Dicionario*)alvo, chave);
        liberar_texto_argumento(chave, proprio);
        delegua_arc_reter(valor);
        return valor;
    }
    if (eh_textual(tipo)) {
        return delegua_texto_caractere_em((const char*)alvo, delegua_qualquer_para_inteiro(indice));
    }
    falhar_metodo("[]", tipo);
    return NULL;
}

void delegua_qualquer_indice_definir(void* alvo, const void* indice, void* valor) {
    int32_t tipo = delegua_qualquer_tipo(alvo);
    if (tipo == DELEGUA_TIPO_VETOR) {
        Vetor* v = (Vetor*)alvo;
        int32_t i = delegua_qualquer_para_inteiro(indice);
        if (i < 0) i += v->tamanho;
        if (i < 0) return;
        void* anterior = v->gerenciado && i < v->tamanho ? ((void**)v->ptr)[i] : NULL;
        char* destino = (char*)delegua_vetor_definir_indice(v, i, v->tam_elem);
        if (!destino) return;
        if (v->gerenciado) {
            delegua_arc_reter(valor);
            *(void**)destino = valor;
            delegua_arc_liberar(anterior);
        } else {
            gravar_elemento(v, destino, valor);
        }
        return;
    }
    if (tipo == DELEGUA_TIPO_DICIONARIO) {
        int proprio = 0;
        char* chave = texto_argumento(indice, &proprio);
        // O dicionário retém o valor e libera o substituído.
        delegua_dicionario_definir((Dicionario*)alvo, chave, valor);
        liberar_texto_argumento(chave, proprio);
        return;
    }
    falhar_metodo("[]=", tipo);
}

static void falhar_propriedade(const char* nome, int32_t tipo) {
    char mensagem[256];
    snprintf(mensagem, sizeof mensagem, "Propriedade '%s' não existe em valores do tipo %s.", nome, nome_do_tipo(tipo));
    falhar(mensagem);
}

void* delegua_qualquer_propriedade_obter(void* alvo, const char* nome) {
    int32_t tipo = delegua_qualquer_tipo(alvo);
    if (tipo == DELEGUA_TIPO_DICIONARIO) {
        void* valor = delegua_dicionario_obter((Dicionario*)alvo, nome);
        delegua_arc_reter(valor);
        return valor;
    }
    falhar_propriedade(nome, tipo);
    return NULL;
}

void delegua_qualquer_propriedade_definir(void* alvo, const char* nome, void* valor) {
    int32_t tipo = delegua_qualquer_tipo(alvo);
    if (tipo == DELEGUA_TIPO_DICIONARIO) {
        delegua_dicionario_definir((Dicionario*)alvo, nome, valor);
        return;
    }
    falhar_propriedade(nome, tipo);
}
