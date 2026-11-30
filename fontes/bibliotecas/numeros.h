#pragma once
#include <stdarg.h>
#include <stddef.h>

// Escreve `valor` como o interpretador (Number.prototype.toString do JavaScript).
// Devolve o comprimento completo, como snprintf; 32 bytes sempre bastam.
int delegua_numero_formatar(char* destino, size_t tamanho, double valor);
// vsnprintf/snprintf em que `%g` sem modificadores usa delegua_numero_formatar.
int delegua_vsnprintf(char* destino, size_t tamanho, const char* fmt, va_list argumentos);
int delegua_snprintf(char* destino, size_t tamanho, const char* fmt, ...);
