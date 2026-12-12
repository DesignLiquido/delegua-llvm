#pragma once
#include <stdint.h>

/*
 * Valores `qualquer` com etiqueta de tipo em tempo de execução.
 *
 * Um `qualquer` é um ponteiro: nulo, um objeto gerenciado (texto, Vetor, Dicionario, instância
 * de classe) ou uma caixa de escalar. O descritor do cabeçalho ARC identifica o conteúdo.
 *
 * Funções que devolvem ponteiro devolvem +1 (o chamador é dono). Parâmetros são emprestados.
 */

// Etiquetas devolvidas por delegua_qualquer_tipo. Os valores fazem parte do contrato com o
// compilador (fontes/qualquer.ts).
#define DELEGUA_TIPO_NULO 0
#define DELEGUA_TIPO_TEXTO 1
#define DELEGUA_TIPO_NUMERO 2
#define DELEGUA_TIPO_INTEIRO 3
#define DELEGUA_TIPO_LONGO 4
#define DELEGUA_TIPO_LOGICO 5
#define DELEGUA_TIPO_VETOR 6
#define DELEGUA_TIPO_DICIONARIO 7
#define DELEGUA_TIPO_OBJETO 8
#define DELEGUA_TIPO_FUNCAO 9
// Ponteiro sem cabeçalho ARC (memória de FFI, `char*` de C): tratado como texto.
#define DELEGUA_TIPO_DESCONHECIDO 10

// Operadores de delegua_qualquer_operar.
#define DELEGUA_OP_ADICAO 1
#define DELEGUA_OP_SUBTRACAO 2
#define DELEGUA_OP_MULTIPLICACAO 3
#define DELEGUA_OP_DIVISAO 4
#define DELEGUA_OP_MODULO 5
#define DELEGUA_OP_EXPONENCIACAO 6
#define DELEGUA_OP_DIVISAO_INTEIRA 7

// Operadores de delegua_qualquer_comparar.
#define DELEGUA_CMP_IGUAL 1
#define DELEGUA_CMP_DIFERENTE 2
#define DELEGUA_CMP_MENOR 3
#define DELEGUA_CMP_MENOR_IGUAL 4
#define DELEGUA_CMP_MAIOR 5
#define DELEGUA_CMP_MAIOR_IGUAL 6

int32_t delegua_qualquer_tipo(const void* valor);

// Embalagem de escalares (+1).
void* delegua_qualquer_de_numero(double valor);
void* delegua_qualquer_de_inteiro(int32_t valor);
void* delegua_qualquer_de_longo(int64_t valor);
void* delegua_qualquer_de_logico(int32_t valor);

// Conversões. Texto numérico é convertido com strtod/strtoll; nulo vira 0.
double delegua_qualquer_para_numero(const void* valor);
int32_t delegua_qualquer_para_inteiro(const void* valor);
int64_t delegua_qualquer_para_longo(const void* valor);
// Veracidade: nulo, falso, 0 e "" são falsos.
int32_t delegua_qualquer_para_logico(const void* valor);
// Representação textual (+1), a mesma de `escreva`.
char* delegua_qualquer_para_texto(const void* valor);

// Operação aritmética (+1). `+` com texto de um dos lados concatena.
// Lança "Operando nulo em operação aritmética '<lexema>'." se o valor for nulo (`++`/`--`).
void delegua_qualquer_verificar_operando_aritmetico(const void* valor, const char* lexema);
void* delegua_qualquer_operar(int32_t operador, const void* esquerdo, const void* direito);

// Novo vetor (+1) com os elementos de `a` seguidos dos de `b` (`vetor.concatenar()`, `a + b`).
// Vetores de disposições diferentes resultam num vetor de `qualquer`.
void* delegua_vetor_concatenar(const void* a, const void* b);
// Comparação: 1 ou 0.
int32_t delegua_qualquer_comparar(int32_t operador, const void* esquerdo, const void* direito);
// Menos unário (+1).
void* delegua_qualquer_negar(const void* valor);

// `inteiro(valor)` com `valor: qualquer` (+1): parte inteira (texto é interpretado). Dentro da
// faixa de 32 bits, um `inteiro`; fora dela, um `número` sem casas decimais, sem transbordar.
void* delegua_qualquer_truncar(const void* valor);

// `tipo de valor` pela etiqueta (+1): "nulo", "texto", "número", "inteiro", "longo", "lógico",
// "vetor", "dicionário" ou o nome da classe/objeto.
char* delegua_qualquer_nome_tipo(const void* valor);

// ─── Métodos e índices (Etapa 2) ─────────────────────────────────────────────

// `alvo.nome(argumentos...)` com `alvo: qualquer`: escolhe a implementação de texto, vetor ou
// dicionário pela etiqueta. Argumentos são `qualquer` emprestados; o resultado é +1 (lógicos
// e inteiros em caixas etiquetadas). Método inexistente para o tipo lança exceção.
void* delegua_qualquer_metodo(const char* nome, void* alvo, int32_t quantidade, void** argumentos);

// Vetor guardado num `qualquer`, com a disposição de elementos pedida (+1): o próprio vetor, se já
// for a dele, ou um novo com os elementos convertidos. Disposição: 0 ponteiros gerenciados,
// 1 inteiro, 2 número, 3 lógico, 4 longo. `nulo` continua nulo; lança exceção se não for vetor.
void* delegua_qualquer_para_vetor(void* valor, int32_t disposicao);
// Depois da chamada que recebeu `convertido` (vetor de `delegua_qualquer_para_vetor` passado a um
// parâmetro `T[]`): devolve os elementos a `original`, na disposição dele, para que as mudanças
// feitas pela função apareçam para quem chamou. Nada faz se os dois forem o mesmo vetor.
void delegua_vetor_restaurar(void* original, void* convertido);

// `alvo[inicio:fim:passo]` (Delégua 1.30) num texto, vetor (de qualquer disposição) ou tupla,
// com o algoritmo do interpretador: limites negativos contam do fim; sem limite, o início e o
// fim dependem do sinal do passo; posições fora do texto/vetor são puladas. Passo zero e alvos
// de outros tipos lançam exceção. Devolve um valor novo (+1) do mesmo tipo do alvo.
void* delegua_qualquer_intervalo(void* alvo, int32_t tem_inicio, int32_t inicio, int32_t tem_fim, int32_t fim,
                                 int32_t passo);

// Tipos compostos (Delégua 1.30): verifica, sem converter, um vetor (guardado num `qualquer`)
// gravado numa variável ou parâmetro `T[]`, e lança a mesma mensagem do núcleo apontando o
// primeiro elemento incompatível ("Elementos de 'v' devem ser do tipo 'inteiro', e não 'texto'
// (posição 1)."). Vetores aninhados (`T[][]`) são percorridos. `nulo` e elementos de tipos que o
// tempo de execução não distingue (classes) são aceitos.
void delegua_qualquer_verificar_vetor_tipado(void* valor, const char* tipo_elemento, const char* nome);
// O mesmo para um único elemento (`v[i] = x`), sem a posição na mensagem.
void delegua_qualquer_verificar_elemento_tipado(void* valor, const char* tipo_elemento, const char* nome);

// Argumentos de um parâmetro variádico, a partir de `inicio`, como vetor de `qualquer` (+1).
void* delegua_qualquer_vetor_de_argumentos(void** argumentos, int32_t inicio, int32_t quantidade);

// Elementos percorridos por `para cada`, como vetor de `qualquer` (+1): os do vetor, as chaves do
// dicionário ou os caracteres do texto. Lança exceção nos demais tipos.
void* delegua_qualquer_iteravel(void* valor);

// `alvo[indice]` (+1): vetor por posição, dicionário por chave, texto por caractere.
void* delegua_qualquer_indice_obter(void* alvo, const void* indice);
// `alvo[indice] = valor`.
void delegua_qualquer_indice_definir(void* alvo, const void* indice, void* valor);

// `alvo.nome` / `alvo.nome = valor` quando nenhuma classe do programa tem o campo (Etapa 3):
// dicionário por chave; outros valores lançam exceção. `_obter` devolve +1.
void* delegua_qualquer_propriedade_obter(void* alvo, const char* nome);
void delegua_qualquer_propriedade_definir(void* alvo, const char* nome, void* valor);
