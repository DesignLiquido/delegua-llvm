#pragma once
#include "dicionario.h"
#include "vetor.h"

// Retorna a quantidade de argumentos de linha de comando informados ao
// executável, sem contar o caminho do próprio executável (argv[0]).
int delegua_arg_quantidade_argumentos(void);

// Retorna o argumento de linha de comando de índice `indice` (0-based,
// já excluindo argv[0], o caminho do executável). Retorna texto vazio
// se `indice` estiver fora do intervalo.
char* delegua_arg_argumento(int indice);

// Todos os argumentos, como texto[] (+1).
Vetor* delegua_arg_argumentos(void);

// Opções da linha de comando (+1): `--nome=valor`, `--nome valor`, `-n valor`, ou verdadeiro para
// uma opção sem valor. O valor seguinte só é da opção se não começar com `-`.
Dicionario* delegua_arg_nomeados(void);
int delegua_arg_tem_argumento(char* nome);
// Valor da opção (+1), ou `padrao` se ela não foi informada.
void* delegua_arg_obter_argumento(char* nome, void* padrao);
