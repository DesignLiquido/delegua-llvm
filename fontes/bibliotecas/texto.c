#include "./texto.h"
#include "./arc.h"
#include "./excecoes.h"
#include <stdio.h>
#include <ctype.h>
#include <stdint.h>

// ─── Caracteres (pontos de código UTF-8) ─────────────────────────────────────
//
// Os textos são `char*` em UTF-8, mas tamanho, índice, subtexto, encontrar e inverter contam
// caracteres (pontos de código), como o interpretador. Para um texto com caracteres fora do
// ASCII, o deslocamento em bytes de cada caractere é guardado num cache pequeno, indexado pelo
// endereço do texto: laços que percorrem `texto[i]` não recalculam a tabela a cada acesso.
// Textos só-ASCII não precisam da tabela (índice = byte). Só textos gerenciados pelo ARC entram
// no cache (o ARC avisa quando um deles é liberado); os demais (memória de FFI) são indexados a
// cada chamada.

typedef struct {
    const char* texto;
    int32_t bytes;
    int32_t caracteres;
    int32_t* inicios;  // NULL: só ASCII. Senão inicios[0..caracteres] (o último é `bytes`).
} IndiceTexto;

#define TAMANHO_CACHE_INDICES 64
static IndiceTexto cache_indices[TAMANHO_CACHE_INDICES];

static int eh_inicio_de_caractere(unsigned char c) {
    return (c & 0xC0) != 0x80;
}

static void construir_indice(const char* s, IndiceTexto* indice) {
    size_t bytes = strlen(s);
    int32_t caracteres = 0;
    int ascii = 1;
    for (size_t i = 0; i < bytes; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c >= 0x80) ascii = 0;
        if (eh_inicio_de_caractere(c)) caracteres++;
    }
    indice->texto = s;
    indice->bytes = (int32_t)bytes;
    indice->caracteres = caracteres;
    indice->inicios = NULL;
    if (ascii) return;
    indice->inicios = (int32_t*)malloc(((size_t)caracteres + 1) * sizeof(int32_t));
    if (!indice->inicios) abort();
    int32_t k = 0;
    for (size_t i = 0; i < bytes; i++) {
        if (eh_inicio_de_caractere((unsigned char)s[i])) indice->inicios[k++] = (int32_t)i;
    }
    indice->inicios[caracteres] = (int32_t)bytes;
}

static size_t posicao_cache(const char* s) {
    return ((uintptr_t)s >> 4) % TAMANHO_CACHE_INDICES;
}

// Índice de caracteres de `s`. Para textos não gerenciados, `temporario` guarda o índice e o
// chamador o solta com soltar_indice.
static const IndiceTexto* obter_indice(const char* s, IndiceTexto* temporario) {
    if (!delegua_arc_eh_gerenciado(s)) {
        construir_indice(s, temporario);
        return temporario;
    }
    IndiceTexto* entrada = &cache_indices[posicao_cache(s)];
    if (entrada->texto != s) {
        free(entrada->inicios);
        construir_indice(s, entrada);
    }
    return entrada;
}

static void soltar_indice(const IndiceTexto* indice, IndiceTexto* temporario) {
    if (indice == temporario) free(temporario->inicios);
}

// Byte em que começa o caractere `caractere` (0 ≤ caractere ≤ total).
static int32_t byte_do_caractere(const IndiceTexto* indice, int32_t caractere) {
    return indice->inicios ? indice->inicios[caractere] : caractere;
}

// Caractere que contém o byte `byte` (busca binária nos inícios).
static int32_t caractere_do_byte(const IndiceTexto* indice, int32_t byte) {
    if (!indice->inicios) return byte;
    int32_t baixo = 0, alto = indice->caracteres;
    while (baixo < alto) {
        int32_t meio = (baixo + alto + 1) / 2;
        if (indice->inicios[meio] <= byte) baixo = meio;
        else alto = meio - 1;
    }
    return baixo;
}

void delegua_texto_esquecer(const void* texto) {
    IndiceTexto* entrada = &cache_indices[posicao_cache((const char*)texto)];
    if (entrada->texto != texto) return;
    free(entrada->inicios);
    entrada->texto = NULL;
    entrada->inicios = NULL;
}

int32_t delegua_texto_tamanho(const char* s) {
    if (!s) return 0;
    IndiceTexto temporario;
    const IndiceTexto* indice = obter_indice(s, &temporario);
    int32_t caracteres = indice->caracteres;
    soltar_indice(indice, &temporario);
    return caracteres;
}

char* delegua_texto_fatiar(const char* s, int inicio, int fim) {
    // Como `subtexto`, mas limites negativos contam a partir do fim (`t.fatiar(-2)`, `t[1:-1]`).
    int32_t tamanho = delegua_texto_tamanho(s);
    if (inicio < 0) inicio += tamanho;
    if (fim < 0) fim += tamanho;
    return delegua_texto_subtexto(s, inicio, fim);
}

char* delegua_texto_para_caractere(char* s) {
    if (s && delegua_texto_tamanho(s) == 1) {
        if (delegua_eh_caractere(s)) return s;
        char* caractere = delegua_arc_caractere_criar(s);
        delegua_arc_liberar(s);
        return caractere;
    }
    // delegua_excecao_lancar copia a mensagem e não volta: o texto pode ser liberado antes.
    static char mensagem[512];
    snprintf(mensagem, sizeof mensagem,
             "Não é possível converter o texto '%s' para caractere: o texto deve ter exatamente um caractere.",
             s ? s : "");
    delegua_arc_liberar(s);
    delegua_excecao_lancar(NULL, mensagem);
    return NULL;
}

// Troca maiúsculas/minúsculas em ASCII e nas letras acentuadas do Latin-1 em UTF-8 (À-Þ ↔ à-þ,
// codificadas como C3 80-9E ↔ C3 A0-BE, sem × e ÷): o tamanho em bytes não muda. Outros
// caracteres são copiados como estão.
static char* trocar_caixa(const char* s, int para_maiusculas) {
    size_t tam = strlen(s);
    char* resultado = delegua_arc_texto_criar(tam);
    for (size_t i = 0; i < tam; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c < 0x80) {
            if (para_maiusculas && c >= 'a' && c <= 'z') c = (unsigned char)(c - 32);
            else if (!para_maiusculas && c >= 'A' && c <= 'Z') c = (unsigned char)(c + 32);
            resultado[i] = (char)c;
            continue;
        }
        resultado[i] = (char)c;
        if (c == 0xC3 && i + 1 < tam) {
            unsigned char segundo = (unsigned char)s[i + 1];
            if (para_maiusculas && segundo >= 0xA0 && segundo <= 0xBE && segundo != 0xB7) segundo = (unsigned char)(segundo - 0x20);
            else if (!para_maiusculas && segundo >= 0x80 && segundo <= 0x9E && segundo != 0x97) segundo = (unsigned char)(segundo + 0x20);
            resultado[++i] = (char)segundo;
        }
    }
    resultado[tam] = '\0';
    return resultado;
}

char* delegua_texto_maiusculo(const char* s) {
    return trocar_caixa(s, 1);
}

char* delegua_texto_minusculo(const char* s) {
    return trocar_caixa(s, 0);
}

int delegua_texto_inclui(const char* s, const char* sub) {
    return strstr(s, sub) != NULL ? 1 : 0;
}

char* delegua_texto_subtexto(const char* s, int inicio, int fim) {
    // `inicio` e `fim` em caracteres.
    IndiceTexto temporario;
    const IndiceTexto* indice = obter_indice(s, &temporario);
    int tam = indice->caracteres;
    if (inicio < 0) inicio = 0;
    if (fim > tam) fim = tam;
    if (inicio >= fim) {
        soltar_indice(indice, &temporario);
        char* vazio = delegua_arc_texto_criar(0);
        vazio[0] = '\0';
        return vazio;
    }
    int32_t de = byte_do_caractere(indice, inicio);
    int32_t ate = byte_do_caractere(indice, fim);
    soltar_indice(indice, &temporario);
    int tamanho = ate - de;
    char* resultado = delegua_arc_texto_criar(tamanho);
    memcpy(resultado, s + de, tamanho);
    resultado[tamanho] = '\0';
    return resultado;
}

char* delegua_texto_substituir(const char* s, const char* de, const char* para) {
    size_t tam_de = strlen(de);
    size_t tam_para = strlen(para);

    if (tam_de == 0) {
        size_t tam = strlen(s);
        char* copia = delegua_arc_texto_criar(tam);
        memcpy(copia, s, tam + 1);
        return copia;
    }

    // Contar ocorrências de 'de' em 's'
    size_t contagem = 0;
    const char* pos = s;
    while ((pos = strstr(pos, de)) != NULL) {
        contagem++;
        pos += tam_de;
    }

    size_t tam_s = strlen(s);
    size_t tam_resultado;
    if (tam_para >= tam_de) {
        tam_resultado = tam_s + contagem * (tam_para - tam_de);
    } else {
        tam_resultado = tam_s - contagem * (tam_de - tam_para);
    }

    char* resultado = delegua_arc_texto_criar(tam_resultado);
    char* dest = resultado;
    const char* src = s;
    while ((pos = strstr(src, de)) != NULL) {
        size_t parte = pos - src;
        memcpy(dest, src, parte);
        dest += parte;
        memcpy(dest, para, tam_para);
        dest += tam_para;
        src = pos + tam_de;
    }
    strcpy(dest, src);
    return resultado;
}

// ───────────────────────────────────────────────────────────
// Aparar, dividir, buscar
// ───────────────────────────────────────────────────────────

static char* copiar_trecho(const char* inicio, size_t tamanho) {
    char* resultado = delegua_arc_texto_criar(tamanho);
    if (!resultado) return NULL;
    memcpy(resultado, inicio, tamanho);
    resultado[tamanho] = '\0';
    return resultado;
}

static char* aparar(const char* s, int noInicio, int noFim) {
    if (!s) return copiar_trecho("", 0);
    const char* inicio = s;
    const char* fim = s + strlen(s);
    if (noInicio) {
        while (inicio < fim && isspace((unsigned char)*inicio)) inicio++;
    }
    if (noFim) {
        while (fim > inicio && isspace((unsigned char)*(fim - 1))) fim--;
    }
    return copiar_trecho(inicio, (size_t)(fim - inicio));
}

char* delegua_texto_aparar(const char* s) { return aparar(s, 1, 1); }
char* delegua_texto_aparar_inicio(const char* s) { return aparar(s, 1, 0); }
char* delegua_texto_aparar_fim(const char* s) { return aparar(s, 0, 1); }

// Acrescenta `parte` a `saida`, delegando para delegua_vetor_adicionar.
// O vetor (gerenciado) retém a parte; a referência criada aqui é então liberada.
static void acrescentar_parte(Vetor* saida, char* parte) {
    delegua_vetor_adicionar(saida, &parte, (int)sizeof(char*));
    delegua_arc_liberar(parte);
}

Vetor* delegua_texto_dividir(const char* s, const char* delimitador, int limite) {
    Vetor* saida = delegua_vetor_criar(0, (int)sizeof(char*), 1);
    if (!saida || !s) return saida;
    if (!delimitador) delimitador = "";

    size_t tamDelimitador = strlen(delimitador);

    if (tamDelimitador == 0) {
        for (const char* c = s; *c; c++) {
            if (limite > 0 && saida->tamanho == limite - 1) {
                acrescentar_parte(saida, copiar_trecho(c, strlen(c)));
                return saida;
            }
            acrescentar_parte(saida, copiar_trecho(c, 1));
        }
        return saida;
    }

    const char* inicio = s;
    const char* encontrado;
    while ((limite <= 0 || saida->tamanho < limite - 1) && (encontrado = strstr(inicio, delimitador)) != NULL) {
        acrescentar_parte(saida, copiar_trecho(inicio, (size_t)(encontrado - inicio)));
        inicio = encontrado + tamDelimitador;
    }
    acrescentar_parte(saida, copiar_trecho(inicio, strlen(inicio)));
    return saida;
}

char* delegua_texto_caractere_em(const char* s, int posicao) {
    // `posicao` em caracteres: devolve o caractere inteiro (1 a 4 bytes em UTF-8).
    if (!s || posicao < 0) return copiar_trecho("", 0);
    IndiceTexto temporario;
    const IndiceTexto* indice = obter_indice(s, &temporario);
    if (posicao >= indice->caracteres) {
        soltar_indice(indice, &temporario);
        return copiar_trecho("", 0);
    }
    int32_t de = byte_do_caractere(indice, posicao);
    int32_t ate = byte_do_caractere(indice, posicao + 1);
    soltar_indice(indice, &temporario);
    // `s[i]` e `para cada` em texto dão um `caractere` (Delégua 1.30).
    char* caractere = copiar_trecho(s + de, (size_t)(ate - de));
    delegua_arc_definir_descritor(caractere, &delegua_descritor_caractere);
    return caractere;
}

int delegua_texto_encontrar(const char* s, const char* sub, int inicio) {
    // `inicio` e o resultado em caracteres.
    if (!s || !sub) return -1;
    IndiceTexto temporario;
    const IndiceTexto* indice = obter_indice(s, &temporario);
    int resultado = -1;
    if (inicio < 0) inicio = 0;
    if (inicio <= indice->caracteres) {
        const char* encontrado = strstr(s + byte_do_caractere(indice, inicio), sub);
        if (encontrado) resultado = caractere_do_byte(indice, (int32_t)(encontrado - s));
    }
    soltar_indice(indice, &temporario);
    return resultado;
}

int delegua_texto_encontrar_ultimo(const char* s, const char* sub, int limite) {
    // `limite` e o resultado em caracteres: a ocorrência deve começar em `limite` ou antes
    // (como `lastIndexOf` do JavaScript; negativo vale 0).
    if (!s || !sub) return -1;
    size_t tamSub = strlen(sub);
    size_t tam = strlen(s);
    if (tamSub > tam) return -1;
    IndiceTexto temporario;
    const IndiceTexto* indice = obter_indice(s, &temporario);
    if (limite < 0) limite = 0;
    size_t ultimo = tam - tamSub;
    if (limite < indice->caracteres) {
        size_t byteLimite = (size_t)byte_do_caractere(indice, limite);
        if (byteLimite < ultimo) ultimo = byteLimite;
    }
    int resultado = -1;
    for (size_t i = ultimo + 1; i-- > 0;) {
        if (memcmp(s + i, sub, tamSub) == 0) {
            resultado = caractere_do_byte(indice, (int32_t)i);
            break;
        }
    }
    soltar_indice(indice, &temporario);
    return resultado;
}

int delegua_texto_comeca_com(const char* s, const char* prefixo) {
    if (!s || !prefixo) return 0;
    return strncmp(s, prefixo, strlen(prefixo)) == 0 ? 1 : 0;
}

int delegua_texto_termina_com(const char* s, const char* sufixo) {
    if (!s || !sufixo) return 0;
    size_t tam = strlen(s);
    size_t tamSufixo = strlen(sufixo);
    if (tamSufixo > tam) return 0;
    return memcmp(s + tam - tamSufixo, sufixo, tamSufixo) == 0 ? 1 : 0;
}

char* delegua_texto_concatenar(const char* a, const char* b) {
    if (!a) a = "";
    if (!b) b = "";
    size_t tamA = strlen(a);
    size_t tamB = strlen(b);
    char* resultado = delegua_arc_texto_criar(tamA + tamB);
    if (!resultado) return NULL;
    memcpy(resultado, a, tamA);
    memcpy(resultado + tamA, b, tamB + 1);
    return resultado;
}

char* delegua_texto_inverter(const char* s) {
    if (!s) return copiar_trecho("", 0);
    size_t tam = strlen(s);
    char* resultado = delegua_arc_texto_criar(tam);
    if (!resultado) return NULL;
    // Inverte a ordem dos caracteres, mantendo os bytes de cada um na ordem.
    size_t escrito = 0;
    size_t fim = tam;
    while (fim > 0) {
        size_t inicio = fim - 1;
        while (inicio > 0 && !eh_inicio_de_caractere((unsigned char)s[inicio])) inicio--;
        memcpy(resultado + escrito, s + inicio, fim - inicio);
        escrito += fim - inicio;
        fim = inicio;
    }
    resultado[tam] = '\0';
    return resultado;
}
