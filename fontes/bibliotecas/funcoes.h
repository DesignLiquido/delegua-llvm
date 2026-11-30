#pragma once
#include <stdint.h>

/*
 * Valores de função (funções anônimas, fechamentos e funções nomeadas usadas como valor).
 *
 * Um valor de função é uma alocação ARC com etiqueta `função` (ver qualquer.h). Toda chamada
 * usa a mesma convenção: argumentos `qualquer` emprestados, resultado `qualquer` +1. O
 * compilador gera, para cada função usada como valor, um trampolim `invocar` que converte os
 * argumentos para a assinatura real e chama a função.
 *
 * Fechamentos guardam referências a células (delegua_celula_criar) com as variáveis
 * capturadas, compartilhadas com a função que as declarou.
 *
 * Layout esperado pelo compilador (fontes/funcoes-valor.ts): invocar no deslocamento 0,
 * quantidade de capturas no 8, capturas a partir do 16.
 */

typedef void* (*DeleguaInvocar)(void* funcao, int32_t quantidade, void** argumentos);

typedef struct {
    DeleguaInvocar invocar;
    int32_t quantidade_capturas;
    void* capturas[];
} DeleguaFuncao;

// Novo valor de função (+1) com `quantidade_capturas` capturas nulas.
void* delegua_funcao_criar(DeleguaInvocar invocar, int32_t quantidade_capturas);

// Guarda a célula `celula` na captura `indice` (retém a célula).
void delegua_funcao_definir_captura(void* funcao, int32_t indice, void* celula);

// Chama um valor de função (+1). Lança exceção se `funcao` não for um valor de função.
void* delegua_funcao_chamar(void* funcao, int32_t quantidade, void** argumentos);

// Célula para uma variável capturada (+1, `tamanho` bytes zerados). Se `gerenciada`, o conteúdo
// é um ponteiro gerenciado, liberado quando a célula morre.
void* delegua_celula_criar(int64_t tamanho, int32_t gerenciada);
