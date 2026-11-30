#include "./numeros.h"
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// ─── Formatação de números ───────────────────────────────────────────────────
//
// Números (`número`, double) são escritos como no interpretador (JavaScript,
// Number.prototype.toString): os menos dígitos que relidos dão o mesmo valor, em notação
// decimal para expoentes entre -7 e 21 e científica fora disso. Assim `1704067200000` não
// vira `1.70407e+12` (o `%g` do C usa 6 dígitos significativos) e `0.1 + 0.2` dá
// `0.30000000000000004`.

int delegua_numero_formatar(char* destino, size_t tamanho, double valor) {
    char texto[48];
    int comprimento = 0;
    if (isnan(valor)) {
        comprimento = snprintf(texto, sizeof texto, "NaN");
    } else if (isinf(valor)) {
        comprimento = snprintf(texto, sizeof texto, valor < 0 ? "-Infinity" : "Infinity");
    } else if (valor == 0) {
        comprimento = snprintf(texto, sizeof texto, "0");  // -0 também: "0", como em JavaScript.
    } else {
        double absoluto = fabs(valor);
        // Menor quantidade de dígitos significativos que relida dá o mesmo double.
        char cientifico[40];
        for (int precisao = 1; precisao <= 17; precisao++) {
            snprintf(cientifico, sizeof cientifico, "%.*e", precisao - 1, absoluto);
            if (strtod(cientifico, NULL) == absoluto) break;
        }
        // `cientifico` = d[.ddd]e±XX: separa os dígitos e o expoente.
        char digitos[24];
        int k = 0;
        const char* p = cientifico;
        for (; *p && *p != 'e'; p++) {
            if (*p >= '0' && *p <= '9') digitos[k++] = *p;
        }
        while (k > 1 && digitos[k - 1] == '0') k--;
        digitos[k] = '\0';
        int expoente = *p == 'e' ? atoi(p + 1) : 0;
        int n = expoente + 1;  // Posição do ponto decimal, como na especificação do ECMAScript.

        char* saida = texto;
        if (valor < 0) *saida++ = '-';
        if (k <= n && n <= 21) {
            // Inteiro: dígitos seguidos de zeros.
            memcpy(saida, digitos, (size_t)k);
            saida += k;
            for (int i = k; i < n; i++) *saida++ = '0';
        } else if (0 < n && n <= 21) {
            // Ponto no meio dos dígitos.
            memcpy(saida, digitos, (size_t)n);
            saida += n;
            *saida++ = '.';
            memcpy(saida, digitos + n, (size_t)(k - n));
            saida += k - n;
        } else if (-6 < n && n <= 0) {
            // 0.000ddd
            *saida++ = '0';
            *saida++ = '.';
            for (int i = 0; i < -n; i++) *saida++ = '0';
            memcpy(saida, digitos, (size_t)k);
            saida += k;
        } else {
            // Notação científica: d[.ddd]e±X
            *saida++ = digitos[0];
            if (k > 1) {
                *saida++ = '.';
                memcpy(saida, digitos + 1, (size_t)(k - 1));
                saida += k - 1;
            }
            saida += sprintf(saida, "e%c%d", n - 1 < 0 ? '-' : '+', abs(n - 1));
        }
        *saida = '\0';
        comprimento = (int)(saida - texto);
    }
    if (tamanho > 0) {
        size_t copiar = (size_t)comprimento < tamanho ? (size_t)comprimento : tamanho - 1;
        memcpy(destino, texto, copiar);
        destino[copiar] = '\0';
    }
    return comprimento;
}

// Acrescenta `quantidade` bytes de `trecho` ao destino (truncando no fim do espaço).
static void acrescentar_trecho(char* destino, size_t tamanho, size_t* posicao, const char* trecho, size_t quantidade) {
    if (destino && *posicao < tamanho) {
        size_t cabe = tamanho - *posicao;
        size_t copiar = quantidade < cabe ? quantidade : cabe;
        memcpy(destino + *posicao, trecho, copiar);
    }
    *posicao += quantidade;
}

// Como vsnprintf, mas `%g` sem modificadores escreve o número como o interpretador
// (delegua_numero_formatar). As demais especificações vão para o snprintf do C.
int delegua_vsnprintf(char* destino, size_t tamanho, const char* fmt, va_list argumentos) {
    size_t posicao = 0;
    const char* p = fmt;
    while (*p) {
        if (*p != '%') {
            const char* inicio = p;
            while (*p && *p != '%') p++;
            acrescentar_trecho(destino, tamanho, &posicao, inicio, (size_t)(p - inicio));
            continue;
        }
        if (p[1] == '%') {
            acrescentar_trecho(destino, tamanho, &posicao, "%", 1);
            p += 2;
            continue;
        }
        // Copia a especificação, trocando `*` (largura/precisão em argumento) pelo valor.
        char especificacao[64];
        size_t e = 0;
        int modificada = 0;  // Tem sinalizadores, largura ou precisão.
        especificacao[e++] = *p++;
        while (*p && strchr("-+ #0", *p)) { especificacao[e++] = *p++; modificada = 1; }
        if (*p == '*') {
            e += (size_t)snprintf(especificacao + e, sizeof especificacao - e, "%d", va_arg(argumentos, int));
            p++;
            modificada = 1;
        }
        while (*p >= '0' && *p <= '9' && e < 40) { especificacao[e++] = *p++; modificada = 1; }
        if (*p == '.') {
            especificacao[e++] = *p++;
            modificada = 1;
            if (*p == '*') {
                e += (size_t)snprintf(especificacao + e, sizeof especificacao - e, "%d", va_arg(argumentos, int));
                p++;
            }
            while (*p >= '0' && *p <= '9' && e < 50) especificacao[e++] = *p++;
        }
        // Modificador de comprimento.
        char comprimento = 0;  // 'H' = hh, 'h', 'l', 'L' = ll, 'z', 'j', 't', 'D' = long double
        if (*p == 'h') { especificacao[e++] = *p++; comprimento = 'h'; if (*p == 'h') { especificacao[e++] = *p++; comprimento = 'H'; } }
        else if (*p == 'l') { especificacao[e++] = *p++; comprimento = 'l'; if (*p == 'l') { especificacao[e++] = *p++; comprimento = 'L'; } }
        else if (*p == 'z' || *p == 'j' || *p == 't') { comprimento = *p; especificacao[e++] = *p++; }
        else if (*p == 'L') { especificacao[e++] = *p++; comprimento = 'D'; }
        char conversao = *p;
        if (!conversao) break;
        especificacao[e++] = *p++;
        especificacao[e] = '\0';

        char* alvo = destino && posicao < tamanho ? destino + posicao : NULL;
        size_t espaco = destino && posicao < tamanho ? tamanho - posicao : 0;
        int escrito = 0;
        switch (conversao) {
            case 'd': case 'i':
                if (comprimento == 'L') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, long long));
                else if (comprimento == 'l') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, long));
                else if (comprimento == 'z') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, size_t));
                else if (comprimento == 'j') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, intmax_t));
                else if (comprimento == 't') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, ptrdiff_t));
                else escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, int));
                break;
            case 'u': case 'o': case 'x': case 'X':
                if (comprimento == 'L') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, unsigned long long));
                else if (comprimento == 'l') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, unsigned long));
                else if (comprimento == 'z') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, size_t));
                else if (comprimento == 'j') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, uintmax_t));
                else if (comprimento == 't') escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, ptrdiff_t));
                else escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, unsigned int));
                break;
            case 'c':
                escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, int));
                break;
            case 'f': case 'F': case 'e': case 'E': case 'g': case 'G': case 'a': case 'A':
                if (comprimento == 'D') {
                    escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, long double));
                } else if (conversao == 'g' && !modificada && !comprimento) {
                    escrito = delegua_numero_formatar(alvo, espaco, va_arg(argumentos, double));
                } else {
                    escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, double));
                }
                break;
            case 's': case 'p':
                escrito = snprintf(alvo, espaco, especificacao, va_arg(argumentos, void*));
                break;
            case 'n':
                (void)va_arg(argumentos, void*);  // Não suportado: ignora.
                break;
            default:
                // Especificação desconhecida: escreve como está.
                acrescentar_trecho(destino, tamanho, &posicao, especificacao, e);
                continue;
        }
        if (escrito > 0) posicao += (size_t)escrito;
    }
    if (destino && tamanho > 0) destino[posicao < tamanho ? posicao : tamanho - 1] = '\0';
    return (int)posicao;
}

int delegua_snprintf(char* destino, size_t tamanho, const char* fmt, ...) {
    va_list argumentos;
    va_start(argumentos, fmt);
    int r = delegua_vsnprintf(destino, tamanho, fmt, argumentos);
    va_end(argumentos);
    return r;
}
