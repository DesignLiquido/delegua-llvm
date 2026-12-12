#pragma once
#include <stdlib.h>
#include <stdint.h>
#include <string.h>

// Tamanho, posições e índices de texto contam caracteres (pontos de código UTF-8), não bytes.
int32_t delegua_texto_tamanho(const char* s);
// Chamado pelo ARC ao liberar um texto: descarta o índice de caracteres guardado para ele.
void delegua_texto_esquecer(const void* texto);
char* delegua_texto_maiusculo(const char* s);
char* delegua_texto_minusculo(const char* s);
int   delegua_texto_inclui(const char* s, const char* sub);
char* delegua_texto_subtexto(const char* s, int inicio, int fim);
char* delegua_texto_substituir(const char* s, const char* de, const char* para);

#include "vetor.h"

// Remove espaços em branco (isspace) do início e do fim.
char* delegua_texto_aparar(const char* s);
char* delegua_texto_aparar_inicio(const char* s);
char* delegua_texto_aparar_fim(const char* s);

// Divide `s` em `delimitador`, retornando novo Vetor* com char*. Delimitador vazio
// divide em caracteres. `limite` > 0 limita a quantidade de partes (a última
// parte contém o restante do texto); `limite` <= 0 não limita.
Vetor* delegua_texto_dividir(const char* s, const char* delimitador, int limite);

// Como `subtexto`, mas limites negativos contam a partir do fim.
char* delegua_texto_fatiar(const char* s, int inicio, int fim);

// `caractere(x)`: devolve `s` (a mesma referência, +1 passada adiante) se tiver exatamente um
// caractere; senão lança a exceção do interpretador.
char* delegua_texto_para_caractere(char* s);

// Retorna um texto recém-alocado com o caractere em `indice` (ou "" se fora dos limites).
char* delegua_texto_caractere_em(const char* s, int indice);

// Índice (em bytes) da primeira ocorrência de `sub` a partir de `inicio`, ou -1.
int   delegua_texto_encontrar(const char* s, const char* sub, int inicio);
// Índice (em caracteres) da última ocorrência de `sub` que começa até `limite`, ou -1.
int   delegua_texto_encontrar_ultimo(const char* s, const char* sub, int limite);

int   delegua_texto_comeca_com(const char* s, const char* prefixo);
int   delegua_texto_termina_com(const char* s, const char* sufixo);
char* delegua_texto_concatenar(const char* a, const char* b);
char* delegua_texto_inverter(const char* s);
