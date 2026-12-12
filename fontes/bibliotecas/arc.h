#pragma once
#include <stddef.h>
#include <stdint.h>

/*
 * ARC (contagem automática de referências) do tempo de execução Delégua.
 *
 * Toda alocação gerenciada tem um cabeçalho de 16 bytes imediatamente ANTES do payload:
 *
 *     [ rc | magia | descritor ][ payload ... ]
 *                               ^ ponteiro visto por Delégua e pelo código C
 *
 * Assim um `texto` gerenciado continua sendo um `char*` terminado em '\0' (printf, strlen,
 * FFI funcionam sem conversão) e reter/liberar custam O(1), sem tabela auxiliar.
 *
 * - rc >= 1: vivo; rc < 0 (DELEGUA_ARC_RC_IMORTAL): estático, nunca é liberado.
 * - magia: identifica ponteiros gerenciados. reter/liberar ignoram ponteiros sem ela
 *   (literais ainda sem cabeçalho, memória de FFI, `malloc` puro), o que permite migrar o
 *   tempo de execução e o compilador aos poucos sem corromper memória.
 * - descritor: nome e destrutor do tipo; NULL para buffers simples (texto, caixas).
 *
 * Convenção de propriedade do tempo de execução C:
 * - funções que devolvem um ponteiro gerenciado devolvem +1 (o chamador é dono);
 * - coleções (Vetor, Dicionario) retêm o que guardam e liberam o que removem/sobrescrevem;
 * - parâmetros são emprestados (+0): quem guarda um parâmetro o retém.
 */

#define DELEGUA_ARC_MAGIA 0xA4C0DE1Au
#define DELEGUA_ARC_RC_IMORTAL (-1)

typedef struct ArcDescritor {
    const char* nome;
    // Libera os recursos internos do payload (NÃO o payload em si). Pode ser NULL.
    void (*destrutor)(void* payload);
    // Reservado para o coletor de ciclos (Fase 4): visita cada filho gerenciado.
    void (*visitar_filhos)(void* payload, void (*visitante)(void* filho, void* contexto), void* contexto);
    // Texto (+1) que representa o objeto em `escreva` e na interpolação: o `paraTexto()` de
    // uma classe que o define (Delégua 1.30). NULL: a representação padrão.
    char* (*para_texto)(void* payload);
} ArcDescritor;

typedef struct {
    int32_t rc;
    // 24 bits altos: identificação (DELEGUA_ARC_MAGIA >> 8); byte baixo: estado do coletor de
    // ciclos (cor e marcadores, ver arc.c).
    uint32_t magia;
    const ArcDescritor* tipo;
} ArcCabecalho;

// Descritores das alocações sem recursos internos, para identificar o conteúdo de um
// `qualquer` em tempo de execução (ver qualquer.h). Sem destrutor nem filhos.
extern const ArcDescritor delegua_descritor_texto;
// `caractere` (Delégua 1.30): um texto de um caractere, com o mesmo layout de texto (todas as
// funções de texto o aceitam), que se distingue só ao ser escrito dentro de vetores e tuplas
// (`['a']`) e em `tipo de`.
extern const ArcDescritor delegua_descritor_caractere;
extern const ArcDescritor delegua_descritor_numero;
extern const ArcDescritor delegua_descritor_inteiro;
extern const ArcDescritor delegua_descritor_longo;
extern const ArcDescritor delegua_descritor_logico;

// Literal de texto imortal com cabeçalho, para constantes devolvidas pelo tempo de execução C:
//     DELEGUA_TEXTO_ESTATICO(texto_linux, "linux");
//     return DELEGUA_TEXTO(texto_linux);
#define DELEGUA_TEXTO_ESTATICO(nome, literal)                                                \
    static const struct {                                                                    \
        ArcCabecalho cabecalho;                                                              \
        char bytes[sizeof(literal)];                                                         \
    } nome = {{DELEGUA_ARC_RC_IMORTAL, DELEGUA_ARC_MAGIA, &delegua_descritor_texto}, literal}
#define DELEGUA_TEXTO(nome) ((char*)(nome).bytes)

// Aloca `tamanho` bytes zerados com rc = 1. Aborta o programa se faltar memória.
void* delegua_arc_alocar(size_t tamanho, const ArcDescritor* descritor);

// Realoca um buffer gerenciado sem descritor (ex.: texto em construção). `p` pode ser NULL.
// Só é válido enquanto o chamador é o único dono (rc == 1).
void* delegua_arc_realocar(void* p, size_t novo_tamanho);

void delegua_arc_reter(void* p);
void delegua_arc_liberar(void* p);

// *slot = novo, retendo `novo` antes de liberar o valor anterior (seguro com *slot == novo).
void delegua_arc_atribuir(void** slot, void* novo);
// Como delegua_arc_atribuir, para parâmetros `texto`: um `caractere` vira uma cópia como texto
// (+1, dona do slot), como o interpretador faz ao passar um caractere a um parâmetro `texto`.
void delegua_arc_atribuir_texto(void** slot, void* novo);
// Valor para guardar onde a anotação é `texto` (variável, retorno), com +1: um `caractere` vira
// uma cópia como texto; outro valor é retido e devolvido.
void* delegua_texto_sem_caractere(void* p);

// 1 se `p` tem cabeçalho ARC válido (inclui imortais), 0 caso contrário.
int delegua_arc_eh_gerenciado(const void* p);

// Descritor de `p` se tiver cabeçalho ARC válido; NULL se não for gerenciado ou não tiver
// descritor. `*gerenciado` (opcional) recebe 1 se `p` tem cabeçalho ARC.
const ArcDescritor* delegua_arc_descritor(const void* p, int* gerenciado);

// Troca o descritor de uma alocação ARC (ex.: vetor recém-criado que passa a ser tupla).
void delegua_arc_definir_descritor(void* p, const ArcDescritor* descritor);

// Contagem de referências atual (-1 imortal; 0 se `p` não é gerenciado ou é NULL).
int32_t delegua_arc_contagem(const void* p);

// Textos gerenciados.
char* delegua_arc_texto_criar(size_t tamanho);
// Cópia de `s` como `caractere` (+1).
char* delegua_arc_caractere_criar(const char* s);
// Verdadeiro se `p` é um texto com o descritor de caractere.
int delegua_eh_caractere(const void* p);                       // tamanho + 1 bytes zerados
char* delegua_arc_texto_copiar(const char* s);                       // NULL → NULL
char* delegua_arc_texto_copiar_trecho(const char* s, size_t tamanho); // copia exatamente `tamanho` bytes

// Caixa sem etiqueta. Escalares guardados como `qualquer` usam delegua_qualquer_de_* (qualquer.h).
void* delegua_arc_caixa(size_t tamanho);

// ─── Quadros de limpeza (Fase 3: exceções com setjmp/longjmp) ────────────────
//
// Cada função Delégua ativa com variáveis gerenciadas empilha um quadro com os endereços dos
// seus slots donos (o compilador o monta na pilha da função). Um `falhar` que atravessa a
// função via longjmp não executa os retornos dela: delegua_excecao_lancar libera os slots de
// todos os quadros acima do `tente` de destino antes de desviar.
// Layout esperado pelo compilador: { ptr anterior, i32 quantidade, [N x ptr] slots }.
typedef struct ArcQuadroLimpeza {
    struct ArcQuadroLimpeza* anterior;
    int32_t quantidade;
    void** slots[];
} ArcQuadroLimpeza;

void delegua_arc_quadro_empilhar(ArcQuadroLimpeza* quadro);

// Espaço na pilha para um quadro com `n` slots, para código C do tempo de execução que chama
// de volta código Delégua: uma exceção (longjmp) que atravesse a função C pula as liberações
// dela, e o quadro faz com que o desenrolar as faça. Uso:
//     DELEGUA_ARC_QUADRO(limpeza, 1);
//     limpeza.quadro.slots[0] = (void**)&variavel;
//     delegua_arc_quadro_empilhar(&limpeza.quadro);
//     ... chamadas ...
//     delegua_arc_quadro_desempilhar(&limpeza.quadro);
// Os slots devem conter um ponteiro +1 ou NULL sempre que uma chamada puder lançar.
#define DELEGUA_ARC_QUADRO(nome, n)                                    \
    union {                                                            \
        ArcQuadroLimpeza quadro;                                       \
        char espaco[sizeof(ArcQuadroLimpeza) + (n) * sizeof(void**)];  \
    } nome;                                                            \
    nome.quadro.anterior = NULL;                                       \
    nome.quadro.quantidade = (n)

// Saída normal da função (antes do `ret`).
void delegua_arc_quadro_desempilhar(ArcQuadroLimpeza* quadro);
// Topo atual (guardado por cada `tente` ao instalar o tratador).
void* delegua_arc_quadro_topo(void);
// Libera os slots de todos os quadros acima de `marca` e a torna o topo.
void delegua_arc_desenrolar_ate(void* marca);

// Referência fraca (campo @fraco, Fase 4.2): *slot = novo sem reter; quando `novo` morrer,
// *slot vira NULL. Gravar outro valor (ou NULL) cancela o registro anterior.
void delegua_arc_fraco_atribuir(void** slot, void* novo);

// Coletor de ciclos (Fase 4.1, Bacon-Rajan síncrono): libera grafos de objetos que só se
// referenciam entre si. Roda sozinho quando o buffer de raízes candidatas enche e ao fim do
// programa no modo de depuração; pode ser chamado a qualquer momento fora de um destrutor.
void delegua_arc_coletar_ciclos(void);

// O programa terminou normalmente (fim de `main`): só então o modo estrito de
// DELEGUA_ARC_DEPURACAO acusa vazamentos (exit por erro ou processo.sair não contam).
void delegua_arc_fim_normal(void);

// Depuração: contadores globais. Com DELEGUA_ARC_DEPURACAO definida no ambiente, o
// programa imprime o relatório ao terminar e sai com código 99 se houver alocações vivas
// (quando DELEGUA_ARC_DEPURACAO=estrito).
int64_t delegua_arc_alocacoes_vivas(void);
