#pragma once
#include <stdint.h>

/*
 * ABI estável para troca de valores entre um executável Delégua (ex.: deldel)
 * e uma biblioteca dinâmica compilada com `delegua-llvm --biblioteca`.
 *
 * Cada binário liga sua própria cópia do tempo de execução (arc.c, qualquer.c)
 * e pode usar seu próprio alocador C (especialmente no Windows). Por isso,
 * nenhum ponteiro gerenciado (ARC) atravessa a fronteira da biblioteca: tudo é
 * serializado em `DeleguaAbiValor` e liberado pelo mesmo lado que o alocou.
 */

#ifdef _WIN32
#define DELEGUA_ABI_EXPORT __declspec(dllexport)
#else
#define DELEGUA_ABI_EXPORT __attribute__((visibility("default")))
#endif

#define DELEGUA_ABI_VERSAO_ATUAL 1

typedef enum {
    DELEGUA_ABI_NULO = 0,
    DELEGUA_ABI_INTEIRO = 1,
    DELEGUA_ABI_LONGO = 2,
    DELEGUA_ABI_NUMERO = 3,
    DELEGUA_ABI_LOGICO = 4,
    DELEGUA_ABI_TEXTO = 5,
    DELEGUA_ABI_VETOR = 6,
    DELEGUA_ABI_DICIONARIO = 7,
    DELEGUA_ABI_ERRO = 8
} DeleguaAbiTipo;

typedef struct DeleguaAbiValor DeleguaAbiValor;

struct DeleguaAbiValor {
    int32_t tipo;
    int32_t inteiro;
    int64_t longo;
    double numero;
    char* texto;
    int32_t tamanho;
    DeleguaAbiValor* elementos;
    char** chaves;
};

typedef void* (*DeleguaAbiTrampolim)(void* ambiente, int32_t argc, void** argv);

// Converte um `qualquer` local (emprestado) para `DeleguaAbiValor` alocado com malloc local.
void delegua_abi_de_qualquer(const void* origem, DeleguaAbiValor* destino);

// Converte um `DeleguaAbiValor` (de qualquer lado) para um `qualquer` local (+1).
void* delegua_abi_para_qualquer(const DeleguaAbiValor* origem);

// Libera recursivamente os buffers internos de `valor` (alocados com malloc local).
void delegua_abi_liberar_valor(DeleguaAbiValor* valor);

// Preenche `destino` com um valor de erro contendo `mensagem`.
void delegua_abi_definir_erro(DeleguaAbiValor* destino, const char* mensagem);
