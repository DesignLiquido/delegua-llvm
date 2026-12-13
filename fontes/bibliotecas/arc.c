#include "arc.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// Contadores globais (o tempo de execução Delégua é monothread).
static int64_t arc_alocacoes_vivas = 0;
static int64_t arc_total_alocacoes = 0;
static int64_t arc_total_liberacoes = 0;
static int64_t arc_ciclos_coletados = 0;
// Chamadas a reter/liberar (inclusive as que não fazem nada), para medir o custo do ARC.
static int64_t arc_chamadas_reter = 0;
static int64_t arc_chamadas_liberar = 0;
// Máximo de alocações vivas ao mesmo tempo: mostra se a memória é recuperada durante a execução
// (e não só no fim).
static int64_t arc_pico_vivas = 0;
static int arc_fim_normal = 0;
static ArcQuadroLimpeza* arc_topo_limpeza = NULL;

// ─── Cabeçalho: magia (24 bits) + estado do coletor de ciclos (8 bits) ───────
//
// Os 24 bits altos de `magia` identificam o cabeçalho; o byte baixo guarda a cor e os
// marcadores do coletor de ciclos (Fase 4.1). Literais imortais usam DELEGUA_ARC_MAGIA
// inteira (byte baixo qualquer): o coletor nunca os visita, porque têm rc < 0.
#define MAGIA_BASE (DELEGUA_ARC_MAGIA >> 8)

#if defined(__SANITIZE_ADDRESS__)
#define ARC_COM_ASAN
#elif defined(__has_feature)
#if __has_feature(address_sanitizer)
#define ARC_COM_ASAN
#endif
#endif

// Com o AddressSanitizer, descritor de um objeto liberado, para reconhecer o uso após a liberação.
// O descritor, e não a magia, porque o AddressSanitizer escreve nos primeiros 8 bytes da memória
// liberada.
#ifdef ARC_COM_ASAN
static const ArcDescritor descritor_morto = {"liberado", NULL, NULL};
#endif
#define COR_MASCARA 0x03u
#define COR_PRETO 0x00u  // em uso
#define COR_CINZA 0x01u  // possível membro de ciclo (contagem tentativamente decrementada)
#define COR_BRANCO 0x02u // lixo: só referenciado de dentro do ciclo
#define COR_ROXO 0x03u   // possível raiz de ciclo
#define MARCA_BUFERIZADO 0x04u // está no buffer de raízes candidatas
#define MARCA_DESTRUIDO 0x08u  // rc chegou a 0 enquanto buferizado: só falta liberar a memória
#define MARCA_COLETADO 0x10u   // já incluído na lista de lixo da coleta atual
#define MARCA_TEM_FRACOS 0x20u // há referências fracas (@fraco) registradas para este objeto

static ArcCabecalho* cabecalho_de(const void* p) {
    return (ArcCabecalho*)((char*)p - sizeof(ArcCabecalho));
}

static void* payload_de(ArcCabecalho* c) {
    return (char*)c + sizeof(ArcCabecalho);
}

// ─── Rastro de alocações vivas (DELEGUA_ARC_DEPURACAO=vivas) ─────────────────
//
// Só na depuração: uma tabela lateral (endereçamento aberto) guarda cada cabeçalho vivo e a
// ordem em que foi alocado; ao terminar, o relatório lista os que sobraram (tipo, rc, ordem e,
// para textos, o conteúdo). Desligado, custa um teste de inteiro por alocação.

typedef struct {
    ArcCabecalho* cabecalho;  // NULL: vazio; RASTRO_REMOVIDO: removido.
    int64_t ordem;
} EntradaRastro;

#define RASTRO_REMOVIDO ((ArcCabecalho*)(uintptr_t)1)
static int arc_rastrear = 0;
static EntradaRastro* rastro = NULL;
static size_t rastro_capacidade = 0;
static size_t rastro_ocupadas = 0;  // Inclui as removidas.

static size_t rastro_posicao(const ArcCabecalho* c) {
    uintptr_t h = (uintptr_t)c >> 4;
    h ^= h >> 17;
    h *= (uintptr_t)0x9E3779B97F4A7C15ull;
    return (size_t)(h & (rastro_capacidade - 1));
}

static void rastro_inserir_sem_crescer(ArcCabecalho* c, int64_t ordem) {
    size_t i = rastro_posicao(c);
    while (rastro[i].cabecalho && rastro[i].cabecalho != RASTRO_REMOVIDO) i = (i + 1) & (rastro_capacidade - 1);
    if (!rastro[i].cabecalho) rastro_ocupadas++;
    rastro[i].cabecalho = c;
    rastro[i].ordem = ordem;
}

static void rastro_adicionar(ArcCabecalho* c, int64_t ordem) {
    if ((rastro_ocupadas + 1) * 2 > rastro_capacidade) {
        EntradaRastro* antigo = rastro;
        size_t capacidade_antiga = rastro_capacidade;
        rastro_capacidade = capacidade_antiga ? capacidade_antiga * 2 : 1024;
        rastro = (EntradaRastro*)calloc(rastro_capacidade, sizeof(EntradaRastro));
        if (!rastro) abort();
        rastro_ocupadas = 0;
        for (size_t i = 0; i < capacidade_antiga; i++) {
            if (antigo[i].cabecalho && antigo[i].cabecalho != RASTRO_REMOVIDO)
                rastro_inserir_sem_crescer(antigo[i].cabecalho, antigo[i].ordem);
        }
        free(antigo);
    }
    rastro_inserir_sem_crescer(c, ordem);
}

// Remove `c` e devolve a ordem de alocação (-1 se não estava).
static int64_t rastro_remover(const ArcCabecalho* c) {
    if (!rastro_capacidade) return -1;
    size_t i = rastro_posicao(c);
    while (rastro[i].cabecalho) {
        if (rastro[i].cabecalho == c) {
            rastro[i].cabecalho = RASTRO_REMOVIDO;
            return rastro[i].ordem;
        }
        i = (i + 1) & (rastro_capacidade - 1);
    }
    return -1;
}

static int comparar_ordem(const void* a, const void* b) {
    int64_t x = ((const EntradaRastro*)a)->ordem, y = ((const EntradaRastro*)b)->ordem;
    return x < y ? -1 : x > y;
}

static void rastro_relatar(void) {
    size_t vivas = 0;
    for (size_t i = 0; i < rastro_capacidade; i++)
        if (rastro[i].cabecalho && rastro[i].cabecalho != RASTRO_REMOVIDO) rastro[vivas++] = rastro[i];
    qsort(rastro, vivas, sizeof(EntradaRastro), comparar_ordem);
    size_t limite = vivas < 200 ? vivas : 200;
    for (size_t i = 0; i < limite; i++) {
        ArcCabecalho* c = rastro[i].cabecalho;
        const char* nome = c->tipo && c->tipo->nome ? c->tipo->nome : "?";
        fprintf(stderr, "[DELEGUA ARC] viva #%lld %s rc=%d", (long long)rastro[i].ordem, nome, (int)c->rc);
        if (c->tipo == &delegua_descritor_texto || c->tipo == &delegua_descritor_caractere) fprintf(stderr, " \"%.60s\"", (const char*)payload_de(c));
        fprintf(stderr, "\n");
    }
    if (vivas > limite) fprintf(stderr, "[DELEGUA ARC] ... e mais %lld\n", (long long)(vivas - limite));
}

// Leitura especulativa da magia: para ponteiros não gerenciados (memória de FFI, ponteiros
// brutos guardados como `qualquer`) lê 12 bytes antes do início do bloco. Só esta leitura é
// isenta do AddressSanitizer: os acessos a rc e ao descritor continuam verificados.
#if defined(__clang__) || defined(__GNUC__)
__attribute__((no_sanitize("address")))
#endif
static ArcCabecalho ler_cabecalho(const ArcCabecalho* c) {
    ArcCabecalho lido;
    lido.magia = c->magia;
    lido.tipo = c->tipo;
    return lido;
}

static ArcCabecalho* cabecalho_valido(const void* p) {
    if (!p) return NULL;
    ArcCabecalho* c = cabecalho_de(p);
    ArcCabecalho lido = ler_cabecalho(c);
    if ((lido.magia >> 8) == MAGIA_BASE) return c;
#ifdef ARC_COM_ASAN
    // Objeto já liberado (a quarentena preserva o conteúdo): esta leitura, verificada, faz o
    // AddressSanitizer mostrar o uso, a liberação e a alocação. Sem ela, um `liberar` ou `reter`
    // a mais passaria despercebido.
    if (lido.tipo == &descritor_morto) (void)*(volatile int32_t*)&c->rc;
#endif
    return NULL;
}

const ArcDescritor delegua_descritor_texto = {"texto", NULL, NULL};
const ArcDescritor delegua_descritor_caractere = {"caractere", NULL, NULL};
const ArcDescritor delegua_descritor_numero = {"número", NULL, NULL};
const ArcDescritor delegua_descritor_inteiro = {"inteiro", NULL, NULL};
const ArcDescritor delegua_descritor_longo = {"longo", NULL, NULL};
const ArcDescritor delegua_descritor_logico = {"lógico", NULL, NULL};

void delegua_arc_definir_descritor(void* p, const ArcDescritor* descritor) {
    ArcCabecalho* c = cabecalho_valido(p);
    if (c) c->tipo = descritor;
}

const ArcDescritor* delegua_arc_descritor(const void* p, int* gerenciado) {
    ArcCabecalho* c = cabecalho_valido(p);
    if (gerenciado) *gerenciado = c != NULL;
    return c ? c->tipo : NULL;
}

static unsigned cor(const ArcCabecalho* c) { return c->magia & COR_MASCARA; }
static void pintar(ArcCabecalho* c, unsigned nova) { c->magia = (c->magia & ~COR_MASCARA) | nova; }
static int tem(const ArcCabecalho* c, unsigned marca) { return (c->magia & marca) != 0; }
static void marcar(ArcCabecalho* c, unsigned marca) { c->magia |= marca; }
static void desmarcar(ArcCabecalho* c, unsigned marca) { c->magia &= ~marca; }

static int pode_ter_ciclo(const ArcCabecalho* c) {
    return c->tipo && c->tipo->visitar_filhos;
}

static void sem_memoria(size_t tamanho) {
    fprintf(stderr, "[DELEGUA ERRO] Memoria insuficiente (%zu bytes).\n", tamanho);
    fflush(stderr);
    abort();
}

// Desaloca a memória de um cabeçalho cujo destrutor já rodou.
void delegua_texto_esquecer(const void* texto); // texto.c

static void desalocar(ArcCabecalho* c) {
    // Texto liberado: o índice de caracteres guardado para o endereço deixa de valer.
    if (c->tipo == &delegua_descritor_texto || c->tipo == &delegua_descritor_caractere) {
        delegua_texto_esquecer(payload_de(c));
    }
    // Apaga a magia: um uso após a liberação deixa de ser reconhecido como gerenciado.
    // `volatile`: sem ele, o otimizador remove escritas feitas logo antes de `free`.
    *(volatile uint32_t*)&c->magia = 0;
    if (arc_rastrear) rastro_remover(c);
#ifdef ARC_COM_ASAN
    *(const ArcDescritor* volatile*)&c->tipo = &descritor_morto;
#endif
    free(c);
    arc_alocacoes_vivas--;
    arc_total_liberacoes++;
}

// ─── Referências fracas (@fraco, Fase 4.2) ───────────────────────────────────
//
// Tabela lateral: objeto alvo → slots (campos @fraco) que apontam para ele. Uma referência
// fraca não conta no rc; quando o alvo morre, todos os slots registrados viram nulo, então
// ler um campo @fraco nunca devolve memória liberada.

typedef struct EntradaFraca {
    ArcCabecalho* alvo;
    void*** slots;
    size_t tamanho;
    size_t capacidade;
    struct EntradaFraca* proxima;
} EntradaFraca;

#define BALDES_FRACOS 1024
static EntradaFraca* arc_fracos[BALDES_FRACOS];

static EntradaFraca** balde_fraco(ArcCabecalho* alvo) {
    uintptr_t chave = (uintptr_t)alvo >> 4;
    return &arc_fracos[(chave ^ (chave >> 10)) % BALDES_FRACOS];
}

static EntradaFraca* entrada_fraca(ArcCabecalho* alvo, int criar) {
    EntradaFraca** balde = balde_fraco(alvo);
    for (EntradaFraca* e = *balde; e; e = e->proxima) {
        if (e->alvo == alvo) return e;
    }
    if (!criar) return NULL;
    EntradaFraca* nova = (EntradaFraca*)calloc(1, sizeof(EntradaFraca));
    if (!nova) sem_memoria(sizeof(EntradaFraca));
    nova->alvo = alvo;
    nova->proxima = *balde;
    *balde = nova;
    return nova;
}

static void remover_entrada_fraca(EntradaFraca* entrada) {
    EntradaFraca** atual = balde_fraco(entrada->alvo);
    while (*atual && *atual != entrada) atual = &(*atual)->proxima;
    if (*atual) *atual = entrada->proxima;
    free(entrada->slots);
    free(entrada);
}

static void desregistrar_fraco(ArcCabecalho* alvo, void** slot) {
    if (!tem(alvo, MARCA_TEM_FRACOS)) return;
    EntradaFraca* entrada = entrada_fraca(alvo, 0);
    if (!entrada) return;
    for (size_t i = 0; i < entrada->tamanho; i++) {
        if (entrada->slots[i] == slot) {
            entrada->slots[i] = entrada->slots[--entrada->tamanho];
            break;
        }
    }
    if (entrada->tamanho == 0) {
        remover_entrada_fraca(entrada);
        desmarcar(alvo, MARCA_TEM_FRACOS);
    }
}

// O alvo vai morrer: zera todos os slots fracos que apontam para ele.
static void zerar_fracos(ArcCabecalho* alvo) {
    if (!tem(alvo, MARCA_TEM_FRACOS)) return;
    EntradaFraca* entrada = entrada_fraca(alvo, 0);
    desmarcar(alvo, MARCA_TEM_FRACOS);
    if (!entrada) return;
    for (size_t i = 0; i < entrada->tamanho; i++) *entrada->slots[i] = NULL;
    remover_entrada_fraca(entrada);
}

void delegua_arc_fraco_atribuir(void** slot, void* novo) {
    if (!slot) return;
    ArcCabecalho* antigo = cabecalho_valido(*slot);
    if (antigo && antigo->rc >= 0) desregistrar_fraco(antigo, slot);
    *slot = novo;
    ArcCabecalho* alvo = cabecalho_valido(novo);
    // Imortais e ponteiros sem cabeçalho nunca morrem: não precisam de registro.
    if (!alvo || alvo->rc < 0) return;
    EntradaFraca* entrada = entrada_fraca(alvo, 1);
    if (entrada->tamanho == entrada->capacidade) {
        size_t nova = entrada->capacidade ? entrada->capacidade * 2 : 4;
        void*** slots = (void***)realloc(entrada->slots, nova * sizeof(void**));
        if (!slots) sem_memoria(nova * sizeof(void**));
        entrada->slots = slots;
        entrada->capacidade = nova;
    }
    entrada->slots[entrada->tamanho++] = slot;
    marcar(alvo, MARCA_TEM_FRACOS);
}

// ─── Listas auxiliares (sem recursão: grafos longos não estouram a pilha de C) ──

typedef struct {
    ArcCabecalho** itens;
    size_t tamanho;
    size_t capacidade;
} ListaCabecalhos;

static void lista_empilhar(ListaCabecalhos* lista, ArcCabecalho* c) {
    if (lista->tamanho == lista->capacidade) {
        size_t nova = lista->capacidade ? lista->capacidade * 2 : 64;
        ArcCabecalho** itens = (ArcCabecalho**)realloc(lista->itens, nova * sizeof(ArcCabecalho*));
        if (!itens) sem_memoria(nova * sizeof(ArcCabecalho*));
        lista->itens = itens;
        lista->capacidade = nova;
    }
    lista->itens[lista->tamanho++] = c;
}

static ArcCabecalho* lista_desempilhar(ListaCabecalhos* lista) {
    return lista->tamanho ? lista->itens[--lista->tamanho] : NULL;
}

static void lista_liberar(ListaCabecalhos* lista) {
    free(lista->itens);
    lista->itens = NULL;
    lista->tamanho = lista->capacidade = 0;
}

// ─── Coletor de ciclos (Bacon & Rajan, "trial deletion" síncrono) ────────────
//
// Uma liberação que deixa rc > 0 num objeto que pode ter filhos (vetor, dicionário, instância
// de classe com campos que não são só texto) o torna raiz candidata. A coleta roda quando o
// buffer de raízes enche (num ponto de alocação, nunca dentro de um destrutor) e ao fim do
// programa no modo de depuração:
//   1. marcar cinza: a partir de cada raiz, subtrai as referências internas ao subgrafo;
//   2. varrer: o que ficou com rc > 0 tem referência externa e é repintado de preto (as
//      contagens do caminho são restauradas); o resto é branco (lixo);
//   3. coletar: as referências do lixo para objetos vivos são restauradas, o lixo é tornado
//      imortal (liberar sobre ele não faz nada) e os destrutores normais rodam (soltando os
//      filhos vivos); por fim a memória do lixo é desalocada.

#define LIMIAR_RAIZES 10000

// Cada coleta percorre o que é alcançável a partir das raízes, o que num programa com muitos
// objetos vivos (uma árvore sintática, um vetor grande) pode ser quase todo o heap. Com um
// limiar fixo, o custo total cresceria com o tamanho do heap vezes o número de coletas. O
// limiar acompanha então os objetos vivos vistos na última coleta (nunca abaixo de
// LIMIAR_RAIZES): o trabalho de cada coleta fica proporcional às raízes acumuladas.
static size_t arc_limiar_raizes = LIMIAR_RAIZES;
static size_t arc_visitados_coleta = 0;

static ListaCabecalhos arc_raizes = {0};
static int arc_coletando = 0;
static int arc_coleta_pendente = 0;
// Objetos mortos (rc = 0) que esperam no buffer de raízes para serem desalocados. Com o limiar
// adaptativo, o buffer pode passar muito tempo sem coleta: ao chegar a LIMIAR_RAIZES / 2 mortos, o
// buffer é compactado (sem percorrer o grafo), e a memória deles volta logo.
static size_t arc_raizes_mortas = 0;
static int arc_limpeza_pendente = 0;

static void limpar_raizes_mortas(void) {
    arc_limpeza_pendente = 0;
    arc_raizes_mortas = 0;
    size_t mantidas = 0;
    for (size_t i = 0; i < arc_raizes.tamanho; i++) {
        ArcCabecalho* c = arc_raizes.itens[i];
        if (tem(c, MARCA_DESTRUIDO)) {
            desmarcar(c, MARCA_BUFERIZADO);
            desalocar(c);
        } else if (cor(c) != COR_ROXO) {
            // Retido de novo depois de entrar no buffer: deixou de ser candidato.
            desmarcar(c, MARCA_BUFERIZADO);
        } else {
            arc_raizes.itens[mantidas++] = c;
        }
    }
    arc_raizes.tamanho = mantidas;
}

static void possivel_raiz(ArcCabecalho* c) {
    if (cor(c) == COR_ROXO) return;
    pintar(c, COR_ROXO);
    if (tem(c, MARCA_BUFERIZADO)) return;
    marcar(c, MARCA_BUFERIZADO);
    lista_empilhar(&arc_raizes, c);
    if (arc_raizes.tamanho >= arc_limiar_raizes) arc_coleta_pendente = 1;
}

// Visita os filhos gerenciados (mortais) de `c`, chamando `acao` com o cabeçalho de cada um.
typedef struct {
    void (*acao)(ArcCabecalho* filho, ListaCabecalhos* pilha);
    ListaCabecalhos* pilha;
} ContextoVisita;

static void visitar_um(void* filho, void* contexto) {
    ArcCabecalho* c = cabecalho_valido(filho);
    if (!c || c->rc < 0) return;
    ContextoVisita* ctx = (ContextoVisita*)contexto;
    ctx->acao(c, ctx->pilha);
}

static void visitar_filhos(ArcCabecalho* c, void (*acao)(ArcCabecalho*, ListaCabecalhos*), ListaCabecalhos* pilha) {
    if (!pode_ter_ciclo(c)) return;
    ContextoVisita ctx = {acao, pilha};
    c->tipo->visitar_filhos(payload_de(c), visitar_um, &ctx);
}

static void acao_cinza(ArcCabecalho* filho, ListaCabecalhos* pilha) {
    filho->rc--;
    lista_empilhar(pilha, filho);
}

static void marcar_cinza(ArcCabecalho* raiz, ListaCabecalhos* pilha) {
    lista_empilhar(pilha, raiz);
    ArcCabecalho* c;
    while ((c = lista_desempilhar(pilha))) {
        if (cor(c) == COR_CINZA) continue;
        pintar(c, COR_CINZA);
        arc_visitados_coleta++;
        visitar_filhos(c, acao_cinza, pilha);
    }
}

static void acao_preto(ArcCabecalho* filho, ListaCabecalhos* pilha) {
    filho->rc++;
    if (cor(filho) != COR_PRETO) {
        pintar(filho, COR_PRETO);
        lista_empilhar(pilha, filho);
    }
}

static void varrer_preto(ArcCabecalho* inicio, ListaCabecalhos* pilha) {
    pintar(inicio, COR_PRETO);
    lista_empilhar(pilha, inicio);
    ArcCabecalho* c;
    while ((c = lista_desempilhar(pilha))) visitar_filhos(c, acao_preto, pilha);
}

static void acao_empilhar(ArcCabecalho* filho, ListaCabecalhos* pilha) {
    lista_empilhar(pilha, filho);
}

static void varrer(ArcCabecalho* raiz, ListaCabecalhos* pilha, ListaCabecalhos* pilha_preta) {
    lista_empilhar(pilha, raiz);
    ArcCabecalho* c;
    while ((c = lista_desempilhar(pilha))) {
        if (cor(c) != COR_CINZA) continue;
        if (c->rc > 0) {
            varrer_preto(c, pilha_preta);
        } else {
            pintar(c, COR_BRANCO);
            visitar_filhos(c, acao_empilhar, pilha);
        }
    }
}

static void coletar_branco(ArcCabecalho* raiz, ListaCabecalhos* pilha, ListaCabecalhos* lixo) {
    lista_empilhar(pilha, raiz);
    ArcCabecalho* c;
    while ((c = lista_desempilhar(pilha))) {
        if (cor(c) != COR_BRANCO || tem(c, MARCA_COLETADO) || tem(c, MARCA_BUFERIZADO)) continue;
        marcar(c, MARCA_COLETADO);
        lista_empilhar(lixo, c);
        visitar_filhos(c, acao_empilhar, pilha);
    }
}

// Referência do lixo para um objeto vivo: o passo cinza a descontou; devolve-a para que o
// destrutor do lixo a solte normalmente.
static void acao_restaurar(ArcCabecalho* filho, ListaCabecalhos* pilha) {
    (void)pilha;
    if (!tem(filho, MARCA_COLETADO)) filho->rc++;
}

void delegua_arc_coletar_ciclos(void) {
    if (arc_coletando) return;
    arc_coletando = 1;
    arc_coleta_pendente = 0;
    arc_limpeza_pendente = 0;
    arc_raizes_mortas = 0;

    // Raízes desta coleta; as que surgirem durante os destrutores vão para um buffer novo.
    ListaCabecalhos raizes = arc_raizes;
    arc_raizes = (ListaCabecalhos){0};
    ListaCabecalhos pilha = {0}, pilha_preta = {0}, lixo = {0};
    arc_visitados_coleta = 0;

    // 1. Marcar cinza a partir das raízes ainda candidatas.
    for (size_t i = 0; i < raizes.tamanho; i++) {
        ArcCabecalho* c = raizes.itens[i];
        if (cor(c) == COR_ROXO && c->rc > 0) {
            marcar_cinza(c, &pilha);
        } else {
            desmarcar(c, MARCA_BUFERIZADO);
            if (tem(c, MARCA_DESTRUIDO)) desalocar(c);
            raizes.itens[i] = NULL;
        }
    }
    // 2. Varrer.
    for (size_t i = 0; i < raizes.tamanho; i++) {
        if (raizes.itens[i]) varrer(raizes.itens[i], &pilha, &pilha_preta);
    }
    // 3. Coletar o lixo.
    for (size_t i = 0; i < raizes.tamanho; i++) {
        ArcCabecalho* c = raizes.itens[i];
        if (!c) continue;
        desmarcar(c, MARCA_BUFERIZADO);
        coletar_branco(c, &pilha, &lixo);
    }
    for (size_t i = 0; i < lixo.tamanho; i++) visitar_filhos(lixo.itens[i], acao_restaurar, &pilha);
    for (size_t i = 0; i < lixo.tamanho; i++) {
        zerar_fracos(lixo.itens[i]);
        lixo.itens[i]->rc = DELEGUA_ARC_RC_IMORTAL;
        pintar(lixo.itens[i], COR_PRETO);
    }
    for (size_t i = 0; i < lixo.tamanho; i++) {
        ArcCabecalho* c = lixo.itens[i];
        if (c->tipo && c->tipo->destrutor) c->tipo->destrutor(payload_de(c));
    }
    for (size_t i = 0; i < lixo.tamanho; i++) desalocar(lixo.itens[i]);
    arc_ciclos_coletados += (int64_t)lixo.tamanho;
    size_t vivos = arc_visitados_coleta > lixo.tamanho ? arc_visitados_coleta - lixo.tamanho : 0;
    arc_limiar_raizes = vivos > LIMIAR_RAIZES ? vivos : LIMIAR_RAIZES;

    lista_liberar(&raizes);
    lista_liberar(&pilha);
    lista_liberar(&pilha_preta);
    lista_liberar(&lixo);
    arc_coletando = 0;
}

// ─── Depuração ───────────────────────────────────────────────────────────────

static void relatorio_depuracao(void) {
    const char* modo = getenv("DELEGUA_ARC_DEPURACAO");
    // Ciclos ainda não coletados contam como vazamento só se sobreviverem a uma coleta final.
    delegua_arc_coletar_ciclos();
    fprintf(stderr,
            "[DELEGUA ARC] alocacoes=%lld liberacoes=%lld vivas=%lld pico=%lld ciclos=%lld reter=%lld liberar=%lld\n",
            (long long)arc_total_alocacoes,
            (long long)arc_total_liberacoes,
            (long long)arc_alocacoes_vivas,
            (long long)arc_pico_vivas,
            (long long)arc_ciclos_coletados,
            (long long)arc_chamadas_reter,
            (long long)arc_chamadas_liberar);
    if (arc_rastrear) rastro_relatar();
    fflush(stderr);
    if (modo && strcmp(modo, "estrito") == 0 && arc_fim_normal && arc_alocacoes_vivas > 0) {
        _Exit(99);
    }
}

#if defined(__GNUC__) || defined(__clang__)
__attribute__((constructor))
#endif
static void registrar_depuracao(void) {
    const char* modo = getenv("DELEGUA_ARC_DEPURACAO");
    if (!modo) return;
    arc_rastrear = strcmp(modo, "vivas") == 0;
    atexit(relatorio_depuracao);
}

// ─── Primitivas ──────────────────────────────────────────────────────────────

void* delegua_arc_alocar(size_t tamanho, const ArcDescritor* descritor) {
    // Ponto seguro para a coleta: nenhum destrutor em andamento.
    if (arc_coleta_pendente) delegua_arc_coletar_ciclos();
    else if (arc_limpeza_pendente && !arc_coletando) limpar_raizes_mortas();
    ArcCabecalho* c = (ArcCabecalho*)calloc(1, sizeof(ArcCabecalho) + tamanho);
    if (!c) sem_memoria(tamanho);
    c->rc = 1;
    c->magia = (uint32_t)MAGIA_BASE << 8;
    c->tipo = descritor;
    if (++arc_alocacoes_vivas > arc_pico_vivas) arc_pico_vivas = arc_alocacoes_vivas;
    arc_total_alocacoes++;
    if (arc_rastrear) rastro_adicionar(c, arc_total_alocacoes);
    return payload_de(c);
}

void* delegua_arc_realocar(void* p, size_t novo_tamanho) {
    if (!p) return delegua_arc_alocar(novo_tamanho, NULL);
    ArcCabecalho* c = cabecalho_valido(p);
    if (!c || c->rc != 1 || tem(c, MARCA_BUFERIZADO)) {
        // Não gerenciado, imortal, compartilhado ou no buffer de raízes: realocar moveria
        // memória que outro dono (ou o coletor) ainda referencia.
        fprintf(stderr, "[DELEGUA ERRO] delegua_arc_realocar: ponteiro nao gerenciado ou compartilhado.\n");
        fflush(stderr);
        abort();
    }
    int64_t ordem = arc_rastrear ? rastro_remover(c) : -1;
    ArcCabecalho* novo = (ArcCabecalho*)realloc(c, sizeof(ArcCabecalho) + novo_tamanho);
    if (!novo) sem_memoria(novo_tamanho);
    if (arc_rastrear) rastro_adicionar(novo, ordem);
    return payload_de(novo);
}

void delegua_arc_reter(void* p) {
    arc_chamadas_reter++;
    ArcCabecalho* c = cabecalho_valido(p);
    if (!c || c->rc < 0) return;
    c->rc++;
    pintar(c, COR_PRETO);
}

static ListaCabecalhos arc_pendentes_destruicao = {0};
static int arc_destruindo = 0;

// Roda o destrutor de um objeto com rc = 0 e desaloca a memória (ou a deixa para a coleta,
// se ainda estiver no buffer de raízes candidatas).
static void destruir(ArcCabecalho* c) {
    if (c->tipo && c->tipo->destrutor) c->tipo->destrutor(payload_de(c));
    pintar(c, COR_PRETO);
    if (tem(c, MARCA_BUFERIZADO)) {
        marcar(c, MARCA_DESTRUIDO);
        if (!arc_coletando && ++arc_raizes_mortas >= LIMIAR_RAIZES / 2) arc_limpeza_pendente = 1;
        return;
    }
    desalocar(c);
}

void delegua_arc_liberar(void* p) {
    arc_chamadas_liberar++;
    ArcCabecalho* c = cabecalho_valido(p);
    if (!c || c->rc < 0) return;
    if (c->rc <= 0) {
        fprintf(stderr, "[DELEGUA ERRO] delegua_arc_liberar: liberacao dupla (rc=%d).\n", c->rc);
        fflush(stderr);
        abort();
    }
    if (--c->rc > 0) {
        if (pode_ter_ciclo(c)) possivel_raiz(c);
        return;
    }

    // Referências fracas viram nulo já: o objeto está morto mesmo antes do destrutor rodar.
    zerar_fracos(c);
    // Destruição sem recursão: o destrutor de uma cadeia longa (lista ligada, `amigos[0]` de
    // `amigos[0]`...) liberaria o próximo elo dentro de si, um quadro de pilha de C por elo, e
    // estouraria a pilha. Os objetos mortos entram numa fila que só a chamada mais externa
    // esvazia, em laço.
    lista_empilhar(&arc_pendentes_destruicao, c);
    if (arc_destruindo) return;
    arc_destruindo = 1;
    ArcCabecalho* morto;
    while ((morto = lista_desempilhar(&arc_pendentes_destruicao))) destruir(morto);
    arc_destruindo = 0;
}

void delegua_arc_atribuir(void** slot, void* novo) {
    if (!slot) return;
    delegua_arc_reter(novo);
    void* antigo = *slot;
    *slot = novo;
    delegua_arc_liberar(antigo);
}

void delegua_arc_atribuir_texto(void** slot, void* novo) {
    if (!slot) return;
    if (!delegua_eh_caractere(novo)) {
        delegua_arc_atribuir(slot, novo);
        return;
    }
    void* antigo = *slot;
    *slot = delegua_arc_texto_copiar((const char*)novo);
    delegua_arc_liberar(antigo);
}

void* delegua_texto_sem_caractere(void* p) {
    if (delegua_eh_caractere(p)) return delegua_arc_texto_copiar((const char*)p);
    delegua_arc_reter(p);
    return p;
}

int delegua_arc_eh_gerenciado(const void* p) {
    return cabecalho_valido(p) != NULL;
}

int32_t delegua_arc_contagem(const void* p) {
    ArcCabecalho* c = cabecalho_valido(p);
    return c ? c->rc : 0;
}

char* delegua_arc_texto_criar(size_t tamanho) {
    return (char*)delegua_arc_alocar(tamanho + 1, &delegua_descritor_texto);
}

char* delegua_arc_caractere_criar(const char* s) {
    size_t tamanho = s ? strlen(s) : 0;
    char* copia = (char*)delegua_arc_alocar(tamanho + 1, &delegua_descritor_caractere);
    if (tamanho > 0) memcpy(copia, s, tamanho);
    copia[tamanho] = '\0';
    return copia;
}

int delegua_eh_caractere(const void* p) {
    return p && delegua_arc_descritor(p, NULL) == &delegua_descritor_caractere;
}

char* delegua_arc_texto_copiar_trecho(const char* s, size_t tamanho) {
    char* copia = delegua_arc_texto_criar(tamanho);
    if (s && tamanho > 0) memcpy(copia, s, tamanho);
    copia[tamanho] = '\0';
    return copia;
}

char* delegua_arc_texto_copiar(const char* s) {
    if (!s) return NULL;
    return delegua_arc_texto_copiar_trecho(s, strlen(s));
}

void* delegua_arc_caixa(size_t tamanho) {
    return delegua_arc_alocar(tamanho, NULL);
}

int64_t delegua_arc_alocacoes_vivas(void) {
    return arc_alocacoes_vivas;
}

void delegua_arc_quadro_empilhar(ArcQuadroLimpeza* quadro) {
    if (!quadro) return;
    quadro->anterior = arc_topo_limpeza;
    arc_topo_limpeza = quadro;
}

void delegua_arc_quadro_desempilhar(ArcQuadroLimpeza* quadro) {
    if (!quadro) return;
    arc_topo_limpeza = quadro->anterior;
}

void* delegua_arc_quadro_topo(void) {
    return arc_topo_limpeza;
}

void delegua_arc_desenrolar_ate(void* marca) {
    while (arc_topo_limpeza && arc_topo_limpeza != (ArcQuadroLimpeza*)marca) {
        ArcQuadroLimpeza* quadro = arc_topo_limpeza;
        // Desempilha antes de liberar: um destrutor nunca vê este quadro como ativo.
        arc_topo_limpeza = quadro->anterior;
        for (int32_t i = 0; i < quadro->quantidade; i++) {
            void* valor = *quadro->slots[i];
            *quadro->slots[i] = NULL;
            delegua_arc_liberar(valor);
        }
    }
}

void delegua_arc_fim_normal(void) {
    arc_fim_normal = 1;
}
