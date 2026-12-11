#include "qualquer.h"

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "arc.h"
#include "dicionario.h"
#include "padrao.h"
#include "texto.h"
#include "vetor.h"

extern const ArcDescritor delegua_descritor_vetor;
extern const ArcDescritor delegua_descritor_tupla;
extern const ArcDescritor delegua_descritor_dicionario;
extern const ArcDescritor delegua_descritor_funcao;

int32_t delegua_qualquer_tipo(const void* valor) {
    if (!valor) return DELEGUA_TIPO_NULO;
    int gerenciado = 0;
    const ArcDescritor* descritor = delegua_arc_descritor(valor, &gerenciado);
    if (!gerenciado) return DELEGUA_TIPO_DESCONHECIDO;
    if (!descritor || descritor == &delegua_descritor_texto || descritor == &delegua_descritor_caractere) {
        return DELEGUA_TIPO_TEXTO;
    }
    if (descritor == &delegua_descritor_numero) return DELEGUA_TIPO_NUMERO;
    if (descritor == &delegua_descritor_inteiro) return DELEGUA_TIPO_INTEIRO;
    if (descritor == &delegua_descritor_longo) return DELEGUA_TIPO_LONGO;
    if (descritor == &delegua_descritor_logico) return DELEGUA_TIPO_LOGICO;
    // Tuplas são vetores para leitura, `para cada` e tamanho (delegua_eh_tupla as distingue).
    if (descritor == &delegua_descritor_vetor || descritor == &delegua_descritor_tupla) return DELEGUA_TIPO_VETOR;
    if (descritor == &delegua_descritor_dicionario) return DELEGUA_TIPO_DICIONARIO;
    if (descritor == &delegua_descritor_funcao) return DELEGUA_TIPO_FUNCAO;
    return DELEGUA_TIPO_OBJETO;
}

// ─── Embalagem ───────────────────────────────────────────────────────────────

void* delegua_qualquer_de_numero(double valor) {
    double* caixa = (double*)delegua_arc_alocar(sizeof(double), &delegua_descritor_numero);
    *caixa = valor;
    return caixa;
}

void* delegua_qualquer_de_inteiro(int32_t valor) {
    int32_t* caixa = (int32_t*)delegua_arc_alocar(sizeof(int32_t), &delegua_descritor_inteiro);
    *caixa = valor;
    return caixa;
}

void* delegua_qualquer_de_longo(int64_t valor) {
    int64_t* caixa = (int64_t*)delegua_arc_alocar(sizeof(int64_t), &delegua_descritor_longo);
    *caixa = valor;
    return caixa;
}

void* delegua_qualquer_de_logico(int32_t valor) {
    // Um byte, como o `i1` guardado pelo código gerado.
    uint8_t* caixa = (uint8_t*)delegua_arc_alocar(sizeof(uint8_t), &delegua_descritor_logico);
    *caixa = valor ? 1 : 0;
    return caixa;
}

// ─── Conversões ──────────────────────────────────────────────────────────────

static int eh_numerico(int32_t tipo) {
    return tipo == DELEGUA_TIPO_NUMERO || tipo == DELEGUA_TIPO_INTEIRO || tipo == DELEGUA_TIPO_LONGO;
}

static int eh_textual(int32_t tipo) {
    return tipo == DELEGUA_TIPO_TEXTO || tipo == DELEGUA_TIPO_DESCONHECIDO;
}

double delegua_qualquer_para_numero(const void* valor) {
    switch (delegua_qualquer_tipo(valor)) {
        case DELEGUA_TIPO_NUMERO: return *(const double*)valor;
        case DELEGUA_TIPO_INTEIRO: return (double)*(const int32_t*)valor;
        case DELEGUA_TIPO_LONGO: return (double)*(const int64_t*)valor;
        case DELEGUA_TIPO_LOGICO: return *(const uint8_t*)valor ? 1.0 : 0.0;
        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO: return strtod((const char*)valor, NULL);
        default: return 0.0;
    }
}

int64_t delegua_qualquer_para_longo(const void* valor) {
    switch (delegua_qualquer_tipo(valor)) {
        case DELEGUA_TIPO_NUMERO: return (int64_t)*(const double*)valor;
        case DELEGUA_TIPO_INTEIRO: return (int64_t)*(const int32_t*)valor;
        case DELEGUA_TIPO_LONGO: return *(const int64_t*)valor;
        case DELEGUA_TIPO_LOGICO: return *(const uint8_t*)valor ? 1 : 0;
        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO: return strtoll((const char*)valor, NULL, 10);
        default: return 0;
    }
}

int32_t delegua_qualquer_para_inteiro(const void* valor) {
    return (int32_t)delegua_qualquer_para_longo(valor);
}

int32_t delegua_qualquer_para_logico(const void* valor) {
    switch (delegua_qualquer_tipo(valor)) {
        case DELEGUA_TIPO_NULO: return 0;
        case DELEGUA_TIPO_NUMERO: return *(const double*)valor != 0.0;
        case DELEGUA_TIPO_INTEIRO: return *(const int32_t*)valor != 0;
        case DELEGUA_TIPO_LONGO: return *(const int64_t*)valor != 0;
        case DELEGUA_TIPO_LOGICO: return *(const uint8_t*)valor != 0;
        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO: return ((const char*)valor)[0] != '\0';
        default: return 1;
    }
}

// Texto em construção (buffer comum; copiado para um texto gerenciado no fim).
typedef struct {
    char* dados;
    size_t tamanho;
    size_t capacidade;
} Construtor;

static void acrescentar(Construtor* c, const char* s) {
    size_t n = strlen(s);
    if (c->tamanho + n + 1 > c->capacidade) {
        size_t nova = c->capacidade ? c->capacidade * 2 : 64;
        while (nova < c->tamanho + n + 1) nova *= 2;
        char* dados = (char*)realloc(c->dados, nova);
        if (!dados) abort();
        c->dados = dados;
        c->capacidade = nova;
    }
    memcpy(c->dados + c->tamanho, s, n);
    c->tamanho += n;
    c->dados[c->tamanho] = '\0';
}

static void formatar(Construtor* c, const void* valor, int profundidade);

static void formatar_vetor(Construtor* c, const Vetor* v, int profundidade) {
    int tupla = delegua_eh_tupla(v);
    acrescentar(c, tupla ? "(" : "[");
    char numero[64];
    for (int i = 0; i < v->tamanho; i++) {
        if (i > 0) acrescentar(c, ", ");
        const char* elemento = (const char*)v->ptr + (size_t)i * (size_t)v->tam_elem;
        if (v->gerenciado) {
            const void* valor = *(void* const*)elemento;
            // Textos dentro de vetores são escritos entre aspas duplas, e caracteres entre
            // aspas simples, como no interpretador (Delégua 1.30): [1, "dois", 't'].
            int32_t tipo = delegua_qualquer_tipo(valor);
            if (tipo == DELEGUA_TIPO_TEXTO || tipo == DELEGUA_TIPO_DESCONHECIDO) {
                const char* aspas = delegua_eh_caractere(valor) ? "'" : "\"";
                acrescentar(c, aspas);
                acrescentar(c, (const char*)valor);
                acrescentar(c, aspas);
            } else {
                formatar(c, valor, profundidade + 1);
            }
        } else if (v->tam_elem == 4) {
            snprintf(numero, sizeof numero, "%d", *(const int32_t*)elemento);
            acrescentar(c, numero);
        } else if (v->tam_elem == 1) {
            acrescentar(c, *(const uint8_t*)elemento ? "verdadeiro" : "falso");
        } else if (v->longo) {
            snprintf(numero, sizeof numero, "%lld", (long long)*(const int64_t*)elemento);
            acrescentar(c, numero);
        } else {
            delegua_numero_formatar(numero, sizeof numero, *(const double*)elemento);
            acrescentar(c, numero);
        }
    }
    acrescentar(c, tupla ? ")" : "]");
}

static void formatar_dicionario(Construtor* c, Dicionario* d, int profundidade) {
    Vetor* chaves = delegua_dicionario_chaves(d);
    acrescentar(c, "{");
    for (int i = 0; i < chaves->tamanho; i++) {
        if (i > 0) acrescentar(c, ", ");
        const char* chave = ((char**)chaves->ptr)[i];
        acrescentar(c, chave);
        acrescentar(c, ": ");
        formatar(c, delegua_dicionario_obter(d, chave), profundidade + 1);
    }
    acrescentar(c, "}");
    delegua_arc_liberar(chaves);
}

static void formatar(Construtor* c, const void* valor, int profundidade) {
    char numero[64];
    if (profundidade > 32) {
        acrescentar(c, "...");
        return;
    }
    switch (delegua_qualquer_tipo(valor)) {
        case DELEGUA_TIPO_NULO: acrescentar(c, "nulo"); return;
        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO: acrescentar(c, (const char*)valor); return;
        case DELEGUA_TIPO_NUMERO: delegua_numero_formatar(numero, sizeof numero, *(const double*)valor); break;
        case DELEGUA_TIPO_INTEIRO: snprintf(numero, sizeof numero, "%d", *(const int32_t*)valor); break;
        case DELEGUA_TIPO_LONGO: snprintf(numero, sizeof numero, "%lld", (long long)*(const int64_t*)valor); break;
        case DELEGUA_TIPO_LOGICO: acrescentar(c, *(const uint8_t*)valor ? "verdadeiro" : "falso"); return;
        case DELEGUA_TIPO_VETOR: formatar_vetor(c, (const Vetor*)valor, profundidade); return;
        case DELEGUA_TIPO_DICIONARIO: formatar_dicionario(c, (Dicionario*)valor, profundidade); return;
        case DELEGUA_TIPO_FUNCAO: acrescentar(c, "<função>"); return;
        default: {
            const ArcDescritor* descritor = delegua_arc_descritor(valor, NULL);
            if (descritor && descritor->para_texto) {
                char* texto = descritor->para_texto((void*)valor);
                acrescentar(c, texto ? texto : "");
                delegua_arc_liberar(texto);
                return;
            }
            acrescentar(c, "<objeto ");
            acrescentar(c, descritor && descritor->nome ? descritor->nome : "?");
            acrescentar(c, ">");
            return;
        }
    }
    acrescentar(c, numero);
}

char* delegua_qualquer_para_texto(const void* valor) {
    int32_t tipo = delegua_qualquer_tipo(valor);
    if (tipo == DELEGUA_TIPO_TEXTO) {
        // Já é texto gerenciado: devolve o mesmo, retido (+1).
        delegua_arc_reter((void*)valor);
        return (char*)valor;
    }
    Construtor c = {NULL, 0, 0};
    formatar(&c, valor, 0);
    char* resultado = delegua_arc_texto_copiar(c.dados ? c.dados : "");
    free(c.dados);
    return resultado;
}

// ─── Operações ───────────────────────────────────────────────────────────────

// Largura numérica: inteiro < longo < número.
static int32_t tipo_prevalente(int32_t a, int32_t b) {
    if (a == DELEGUA_TIPO_NUMERO || b == DELEGUA_TIPO_NUMERO) return DELEGUA_TIPO_NUMERO;
    if (a == DELEGUA_TIPO_LONGO || b == DELEGUA_TIPO_LONGO) return DELEGUA_TIPO_LONGO;
    return DELEGUA_TIPO_INTEIRO;
}

static void* embalar_inteiro_ou_longo(int32_t tipo, int64_t valor) {
    if (tipo == DELEGUA_TIPO_LONGO) return delegua_qualquer_de_longo(valor);
    // Fora da faixa de `inteiro` (32 bits): número, como no interpretador, em vez de transbordar.
    if (valor < INT32_MIN || valor > INT32_MAX) return delegua_qualquer_de_numero((double)valor);
    return delegua_qualquer_de_inteiro((int32_t)valor);
}

static void* concatenar(const void* esquerdo, const void* direito) {
    char* a = delegua_qualquer_para_texto(esquerdo);
    char* b = delegua_qualquer_para_texto(direito);
    size_t na = strlen(a), nb = strlen(b);
    char* resultado = delegua_arc_texto_criar(na + nb);
    memcpy(resultado, a, na);
    memcpy(resultado + na, b, nb);
    delegua_arc_liberar(a);
    delegua_arc_liberar(b);
    return resultado;
}

static int concatena_na_adicao(int32_t tipo) {
    return eh_textual(tipo) || tipo == DELEGUA_TIPO_NULO || tipo == DELEGUA_TIPO_VETOR ||
           tipo == DELEGUA_TIPO_DICIONARIO;
}

// Vetor novo (+1) com os elementos dos dois: na mesma disposição, se for a dos dois, ou de
// `qualquer`.
static void* juntar_vetores(const Vetor* a, const Vetor* b) {
    if (delegua_vetor_elementos(a) != delegua_vetor_elementos(b) || a->tam_elem != b->tam_elem) {
        void* qa = delegua_qualquer_para_vetor((void*)a, 0);
        void* qb = delegua_qualquer_para_vetor((void*)b, 0);
        void* resultado = juntar_vetores((const Vetor*)qa, (const Vetor*)qb);
        delegua_arc_liberar(qa);
        delegua_arc_liberar(qb);
        return resultado;
    }
    Vetor* resultado = delegua_vetor_criar(a->tamanho + b->tamanho, a->tam_elem, delegua_vetor_elementos(a));
    size_t bytes_a = (size_t)a->tamanho * (size_t)a->tam_elem;
    size_t bytes_b = (size_t)b->tamanho * (size_t)b->tam_elem;
    if (bytes_a > 0) memcpy(resultado->ptr, a->ptr, bytes_a);
    if (bytes_b > 0) memcpy((char*)resultado->ptr + bytes_a, b->ptr, bytes_b);
    if (resultado->gerenciado) {
        for (int i = 0; i < resultado->tamanho; i++) delegua_arc_reter(((void**)resultado->ptr)[i]);
    }
    return resultado;
}

void* delegua_vetor_concatenar(const void* a, const void* b) {
    return juntar_vetores((const Vetor*)a, (const Vetor*)b);
}

static void copiar_entradas(Dicionario* destino, Dicionario* origem) {
    Vetor* chaves = delegua_dicionario_chaves(origem);
    for (int i = 0; i < chaves->tamanho; i++) {
        const char* chave = ((char**)chaves->ptr)[i];
        delegua_dicionario_definir(destino, chave, delegua_dicionario_obter(origem, chave));
    }
    delegua_arc_liberar(chaves);
}

// Dicionário novo (+1); nas chaves repetidas vale o valor da direita.
static void* mesclar_dicionarios(Dicionario* a, Dicionario* b) {
    Dicionario* resultado = delegua_dicionario_criar();
    copiar_entradas(resultado, a);
    copiar_entradas(resultado, b);
    return resultado;
}

static const char* lexema_operador(int32_t operador) {
    switch (operador) {
        case DELEGUA_OP_ADICAO: return "+";
        case DELEGUA_OP_SUBTRACAO: return "-";
        case DELEGUA_OP_MULTIPLICACAO: return "*";
        case DELEGUA_OP_DIVISAO: return "/";
        case DELEGUA_OP_MODULO: return "%";
        case DELEGUA_OP_EXPONENCIACAO: return "**";
        case DELEGUA_OP_DIVISAO_INTEIRA: return "\\";
        default: return "?";
    }
}

void delegua_qualquer_verificar_operando_aritmetico(const void* valor, const char* lexema) {
    if (delegua_qualquer_tipo(valor) != DELEGUA_TIPO_NULO) return;
    char mensagem[96];
    snprintf(mensagem, sizeof mensagem, "Operando nulo em operação aritmética '%s'.", lexema);
    falhar(mensagem);
}

void* delegua_qualquer_operar(int32_t operador, const void* esquerdo, const void* direito) {
    int32_t te = delegua_qualquer_tipo(esquerdo);
    int32_t td = delegua_qualquer_tipo(direito);

    // Operações aritméticas com nulo são erros, salvo a concatenação com texto
    // (`"valor: " + nulo`), como no interpretador (Delégua 1.30).
    if ((te == DELEGUA_TIPO_NULO || td == DELEGUA_TIPO_NULO) &&
        !(operador == DELEGUA_OP_ADICAO && (eh_textual(te) || eh_textual(td)))) {
        char mensagem[96];
        snprintf(mensagem, sizeof mensagem, "Operando nulo em operação aritmética '%s'.", lexema_operador(operador));
        falhar(mensagem);
        return NULL;
    }

    if (operador == DELEGUA_OP_ADICAO) {
        if (te == DELEGUA_TIPO_VETOR && td == DELEGUA_TIPO_VETOR) {
            return juntar_vetores((const Vetor*)esquerdo, (const Vetor*)direito);
        }
        if (te == DELEGUA_TIPO_DICIONARIO && td == DELEGUA_TIPO_DICIONARIO) {
            return mesclar_dicionarios((Dicionario*)esquerdo, (Dicionario*)direito);
        }
        // Com texto, nulo ou coleções, concatena as representações, como o interpretador.
        if (concatena_na_adicao(te) || concatena_na_adicao(td)) return concatenar(esquerdo, direito);
    }

    // Lógicos entram como 0/1, nulo como 0 (como o interpretador).
    int32_t prevalente = tipo_prevalente(te, td);
    if (prevalente != DELEGUA_TIPO_NUMERO && !(eh_numerico(te) || te == DELEGUA_TIPO_LOGICO || te == DELEGUA_TIPO_NULO))
        prevalente = DELEGUA_TIPO_NUMERO;
    if (prevalente != DELEGUA_TIPO_NUMERO && !(eh_numerico(td) || td == DELEGUA_TIPO_LOGICO || td == DELEGUA_TIPO_NULO))
        prevalente = DELEGUA_TIPO_NUMERO;

    if (prevalente != DELEGUA_TIPO_NUMERO) {
        int64_t a = delegua_qualquer_para_longo(esquerdo);
        int64_t b = delegua_qualquer_para_longo(direito);
        switch (operador) {
            case DELEGUA_OP_ADICAO: return embalar_inteiro_ou_longo(prevalente, a + b);
            case DELEGUA_OP_SUBTRACAO: return embalar_inteiro_ou_longo(prevalente, a - b);
            case DELEGUA_OP_MULTIPLICACAO: return embalar_inteiro_ou_longo(prevalente, a * b);
            case DELEGUA_OP_MODULO:
                if (b != 0) {
                    // Como no interpretador: o resto tem o sinal do divisor.
                    int64_t r = a % b;
                    if (r != 0 && (r < 0) != (b < 0)) r += b;
                    return embalar_inteiro_ou_longo(prevalente, r);
                }
                return delegua_qualquer_de_numero(NAN);
            case DELEGUA_OP_DIVISAO_INTEIRA:
                if (b != 0) {
                    // Como no interpretador: arredonda para baixo.
                    int64_t q = a / b;
                    if (a % b != 0 && (a < 0) != (b < 0)) q--;
                    return embalar_inteiro_ou_longo(prevalente, q);
                }
                return delegua_qualquer_de_numero(a == 0 ? NAN : (a > 0 ? INFINITY : -INFINITY));
            default: break; // divisão e exponenciação: resultado real
        }
    }

    double a = delegua_qualquer_para_numero(esquerdo);
    double b = delegua_qualquer_para_numero(direito);
    switch (operador) {
        case DELEGUA_OP_ADICAO: return delegua_qualquer_de_numero(a + b);
        case DELEGUA_OP_SUBTRACAO: return delegua_qualquer_de_numero(a - b);
        case DELEGUA_OP_MULTIPLICACAO: return delegua_qualquer_de_numero(a * b);
        case DELEGUA_OP_DIVISAO: return delegua_qualquer_de_numero(a / b);
        case DELEGUA_OP_MODULO: {
            double r = fmod(a, b);
            if (r != 0 && !isnan(r) && (r < 0) != (b < 0)) r += b;
            return delegua_qualquer_de_numero(r);
        }
        case DELEGUA_OP_EXPONENCIACAO: return delegua_qualquer_de_numero(pow(a, b));
        case DELEGUA_OP_DIVISAO_INTEIRA: return delegua_qualquer_de_numero(floor(a / b));
        default: return NULL;
    }
}

static int32_t resultado_comparacao(int32_t operador, int diferenca) {
    switch (operador) {
        case DELEGUA_CMP_IGUAL: return diferenca == 0;
        case DELEGUA_CMP_DIFERENTE: return diferenca != 0;
        case DELEGUA_CMP_MENOR: return diferenca < 0;
        case DELEGUA_CMP_MENOR_IGUAL: return diferenca <= 0;
        case DELEGUA_CMP_MAIOR: return diferenca > 0;
        case DELEGUA_CMP_MAIOR_IGUAL: return diferenca >= 0;
        default: return 0;
    }
}

int32_t delegua_qualquer_comparar(int32_t operador, const void* esquerdo, const void* direito) {
    int32_t te = delegua_qualquer_tipo(esquerdo);
    int32_t td = delegua_qualquer_tipo(direito);
    int igualdade = operador == DELEGUA_CMP_IGUAL || operador == DELEGUA_CMP_DIFERENTE;

    // Comparações de ordem com nulo são erros, como no interpretador (Delégua 1.30).
    if (!igualdade && (te == DELEGUA_TIPO_NULO || td == DELEGUA_TIPO_NULO)) {
        const char* lexema = operador == DELEGUA_CMP_MENOR         ? "<"
                             : operador == DELEGUA_CMP_MENOR_IGUAL ? "<="
                             : operador == DELEGUA_CMP_MAIOR       ? ">"
                                                                   : ">=";
        char mensagem[96];
        snprintf(mensagem, sizeof mensagem, "Operando nulo em comparação '%s'.", lexema);
        falhar(mensagem);
        return 0;
    }

    if ((eh_numerico(te) || te == DELEGUA_TIPO_LOGICO) && (eh_numerico(td) || td == DELEGUA_TIPO_LOGICO)) {
        if (te == DELEGUA_TIPO_LOGICO && td == DELEGUA_TIPO_LOGICO) {
            int diferenca = delegua_qualquer_para_logico(esquerdo) - delegua_qualquer_para_logico(direito);
            return resultado_comparacao(operador, diferenca);
        }
        // Lógico só é igual a lógico.
        if (igualdade && (te == DELEGUA_TIPO_LOGICO || td == DELEGUA_TIPO_LOGICO))
            return operador == DELEGUA_CMP_DIFERENTE;
        if (te != DELEGUA_TIPO_NUMERO && td != DELEGUA_TIPO_NUMERO) {
            int64_t a = delegua_qualquer_para_longo(esquerdo), b = delegua_qualquer_para_longo(direito);
            return resultado_comparacao(operador, (a > b) - (a < b));
        }
        double a = delegua_qualquer_para_numero(esquerdo), b = delegua_qualquer_para_numero(direito);
        // NaN: diferente de tudo, inclusive de si mesmo.
        if (a != a || b != b) return operador == DELEGUA_CMP_DIFERENTE;
        return resultado_comparacao(operador, (a > b) - (a < b));
    }

    if (eh_textual(te) && eh_textual(td)) {
        int diferenca = strcmp((const char*)esquerdo, (const char*)direito);
        return resultado_comparacao(operador, (diferenca > 0) - (diferenca < 0));
    }

    if (igualdade) {
        // Tipos diferentes (ou nulo, vetores, objetos): identidade.
        return resultado_comparacao(operador, esquerdo == direito ? 0 : 1);
    }
    // Ordem entre tipos incomparáveis: sempre falso (como o interpretador com NaN).
    return 0;
}

void* delegua_qualquer_truncar(const void* valor) {
    int32_t tipo = delegua_qualquer_tipo(valor);
    if (tipo == DELEGUA_TIPO_INTEIRO || tipo == DELEGUA_TIPO_LONGO) {
        delegua_arc_reter((void*)valor);
        return (void*)valor;
    }
    double truncado = trunc(delegua_qualquer_para_numero(valor));
    if (truncado != truncado) return delegua_qualquer_de_numero(truncado); // NaN
    if (truncado >= (double)INT32_MIN && truncado <= (double)INT32_MAX) {
        return delegua_qualquer_de_inteiro((int32_t)truncado);
    }
    return delegua_qualquer_de_numero(truncado);
}

void* delegua_qualquer_negar(const void* valor) {
    switch (delegua_qualquer_tipo(valor)) {
        case DELEGUA_TIPO_INTEIRO: return delegua_qualquer_de_inteiro(-*(const int32_t*)valor);
        case DELEGUA_TIPO_LONGO: return delegua_qualquer_de_longo(-*(const int64_t*)valor);
        default: return delegua_qualquer_de_numero(-delegua_qualquer_para_numero(valor));
    }
}

DELEGUA_TEXTO_ESTATICO(nome_nulo, "nulo");
DELEGUA_TEXTO_ESTATICO(nome_texto, "texto");
DELEGUA_TEXTO_ESTATICO(nome_numero, "número");
DELEGUA_TEXTO_ESTATICO(nome_inteiro, "inteiro");
DELEGUA_TEXTO_ESTATICO(nome_longo, "longo");
DELEGUA_TEXTO_ESTATICO(nome_logico, "lógico");
DELEGUA_TEXTO_ESTATICO(nome_vetor, "vetor");
DELEGUA_TEXTO_ESTATICO(nome_tupla, "tupla");
DELEGUA_TEXTO_ESTATICO(nome_caractere, "caractere");
DELEGUA_TEXTO_ESTATICO(nome_dicionario, "dicionário");
DELEGUA_TEXTO_ESTATICO(nome_funcao, "função");
DELEGUA_TEXTO_ESTATICO(nome_objeto, "objeto");

char* delegua_qualquer_nome_tipo(const void* valor) {
    switch (delegua_qualquer_tipo(valor)) {
        case DELEGUA_TIPO_NULO: return DELEGUA_TEXTO(nome_nulo);
        case DELEGUA_TIPO_TEXTO:
        case DELEGUA_TIPO_DESCONHECIDO:
            return delegua_eh_caractere(valor) ? DELEGUA_TEXTO(nome_caractere) : DELEGUA_TEXTO(nome_texto);
        case DELEGUA_TIPO_NUMERO: return DELEGUA_TEXTO(nome_numero);
        case DELEGUA_TIPO_INTEIRO: return DELEGUA_TEXTO(nome_inteiro);
        case DELEGUA_TIPO_LONGO: return DELEGUA_TEXTO(nome_longo);
        case DELEGUA_TIPO_LOGICO: return DELEGUA_TEXTO(nome_logico);
        case DELEGUA_TIPO_VETOR: return delegua_eh_tupla(valor) ? DELEGUA_TEXTO(nome_tupla) : DELEGUA_TEXTO(nome_vetor);
        case DELEGUA_TIPO_DICIONARIO: return DELEGUA_TEXTO(nome_dicionario);
        case DELEGUA_TIPO_FUNCAO: return DELEGUA_TEXTO(nome_funcao);
        default: {
            const ArcDescritor* descritor = delegua_arc_descritor(valor, NULL);
            if (descritor && descritor->nome) return delegua_arc_texto_copiar(descritor->nome);
            return DELEGUA_TEXTO(nome_objeto);
        }
    }
}
