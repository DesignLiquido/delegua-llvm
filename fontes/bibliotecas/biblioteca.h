#pragma once
#include <stdint.h>
#include "vetor.h"

// Abre uma biblioteca dinâmica compilada com `delegua-llvm --biblioteca`.
// Retorna um identificador >= 1 em caso de sucesso, ou 0 se o arquivo não puder ser
// carregado ou não expuser a ABI esperada (`delegua_abi_versao`).
int32_t delegua_biblioteca_abrir(const char* caminho);

// Retorna um Vetor* de texto (char*) com os nomes das funções exportadas pela biblioteca.
Vetor* delegua_biblioteca_simbolos(int32_t id);

// Invoca `nome` na biblioteca `id` passando `argumentos` (Vetor* de qualquer, pode ser NULL).
// Retorna o resultado como `qualquer` (+1) ou lança exceção Delégua em caso de erro.
void* delegua_biblioteca_chamar(int32_t id, const char* nome, Vetor* argumentos);

// Fecha a biblioteca `id`. Retorna 1 se estava aberta, 0 caso contrário.
int32_t delegua_biblioteca_fechar(int32_t id);
