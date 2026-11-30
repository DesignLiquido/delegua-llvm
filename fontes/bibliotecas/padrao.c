#include "./padrao.h"
#include "./excecoes.h"
#include "./arc.h"
#include "./numeros.h"
#include <time.h>

#ifdef _WIN32
#include <wchar.h>

static void _delegua_handler_parametro_invalido(
    const wchar_t* expressao,
    const wchar_t* funcao,
    const wchar_t* arquivo,
    unsigned int linha,
    uintptr_t reservado
) {
    fprintf(stderr, "\n[DELEGUA ERRO] Parametro invalido no tempo de execucao (CRT).\n");
    fprintf(stderr, "  Causa provavel: realloc/free de ponteiro invalido.\n");
    fprintf(stderr, "  O vetor pode ter sido atribuido sem inicializacao adequada.\n");
    fflush(stderr);
}

// Saída do console em UTF-8. Os textos de Delégua são UTF-8, mas o console do Windows
// (cmd.exe, PowerShell) interpreta a saída na página de código dele (ex.: 850 ou 1252), o
// que corrompe acentos. Se houver um console e ele não estiver em UTF-8, muda para UTF-8 e
// restaura a página original ao terminar, para não deixar o console alterado. (Só a saída:
// a leitura do console em UTF-8 não é confiável em todas as versões do Windows.)
// Declaradas aqui, e não com <windows.h>, para não trazer as macros do Windows para o
// código do tempo de execução; ficam na kernel32, sempre ligada.
__declspec(dllimport) unsigned int __stdcall GetConsoleOutputCP(void);
__declspec(dllimport) int __stdcall SetConsoleOutputCP(unsigned int codigo);
#define DELEGUA_CP_UTF8 65001u

static unsigned int _delegua_pagina_saida_original = 0;

static void _delegua_restaurar_console(void) {
    if (_delegua_pagina_saida_original != 0) {
        fflush(stdout);
        fflush(stderr);
        SetConsoleOutputCP(_delegua_pagina_saida_original);
    }
}

static void _delegua_console_utf8(void) {
    // 0: o processo não tem console (saída para arquivo ou canal, sem console anexado).
    unsigned int atual = GetConsoleOutputCP();
    if (atual == 0 || atual == DELEGUA_CP_UTF8) return;
    if (SetConsoleOutputCP(DELEGUA_CP_UTF8)) {
        _delegua_pagina_saida_original = atual;
        atexit(_delegua_restaurar_console);
    }
}

__attribute__((constructor))
static void _delegua_registrar_handlers(void) {
    _set_invalid_parameter_handler(_delegua_handler_parametro_invalido);
    _delegua_console_utf8();
}
#endif

// Utilidades

static void remove_nova_linha(char *s)
{
  size_t tamanho = strlen(s);
  if (tamanho > 0 && s[tamanho - 1] == '\n')
  {
    s[tamanho - 1] = '\0';
  }
}

// Implementações

int escreva(const char *fmt, ...)
{
  // Formata num buffer (números como no interpretador) e escreve de uma vez.
  char local[512];
  va_list ap, copia;
  va_start(ap, fmt);
  va_copy(copia, ap);
  int r = delegua_vsnprintf(local, sizeof local, fmt, ap);
  va_end(ap);
  if (r >= 0 && (size_t)r < sizeof local) {
    fwrite(local, 1, (size_t)r, stdout);
  } else if (r >= 0) {
    char* grande = (char*)malloc((size_t)r + 1);
    if (!grande) abort();
    delegua_vsnprintf(grande, (size_t)r + 1, fmt, copia);
    fwrite(grande, 1, (size_t)r, stdout);
    free(grande);
  }
  va_end(copia);
  fflush(stdout);
  return r;
}

void *leia(const char *texto, const char *fmt)
{
  if (texto)
  {
    fputs(texto, stdout);
    fflush(stdout);
  }

  char buffer[1024];
  if (!fgets(buffer, sizeof(buffer), stdin))
  {
    return NULL;
  }
  remove_nova_linha(buffer);

  // Retorna texto gerenciado (+1).
  if (strcmp(fmt, "%s") == 0)
  {
    return delegua_arc_texto_copiar(buffer);
  }

  // Inteiro
  if (strcmp(fmt, "%d") == 0)
  {
    int *saida = (int *)delegua_arc_caixa(sizeof(int));
    if (sscanf(buffer, "%d", saida) != 1)
    {
      delegua_arc_liberar(saida);
      return NULL;
    }
    return saida;
  }

  // Double (%lf)
  if (strcmp(fmt, "%lf") == 0)
  {
    double *saida = (double *)delegua_arc_caixa(sizeof(double));
    if (sscanf(buffer, "%lf", saida) != 1)
    {
      delegua_arc_liberar(saida);
      return NULL;
    }
    return saida;
  }

  // Não suportado.
  return NULL;
}

int inteiro(void *valor) {
  char *s = (char*) valor;

  return strtol(s, NULL, 10);
}

long long longo(void *valor) {
  char *s = (char*) valor;

  return strtoll(s, NULL, 10);
}

double numero(void *valor) {
  char *s = (char*) valor;

  return strtod(s, NULL);
}

static int semente_inicializada = 0;

static void inicializar_semente(void) {
    if (!semente_inicializada) {
        srand((unsigned int)time(NULL));
        semente_inicializada = 1;
    }
}

double aleatorio(void) {
    inicializar_semente();
    return (double)rand() / RAND_MAX;
}

int aleatorioEntre(double a, double b) {
    inicializar_semente();
    int ia = (int)a;
    int ib = (int)b;
    if (ia > ib) { int tmp = ia; ia = ib; ib = tmp; }
    return ia + rand() % (ib - ia + 1);
}

char* texto_de_inteiro(int val) {
    char* buf = delegua_arc_texto_criar(31);
    snprintf(buf, 32, "%d", val);
    return buf;
}

char* texto_de_longo(long long val) {
    char* buf = delegua_arc_texto_criar(31);
    snprintf(buf, 32, "%lld", val);
    return buf;
}

char* texto_de_numero(double val) {
    char* buf = delegua_arc_texto_criar(63);
    delegua_numero_formatar(buf, 64, val);
    return buf;
}

char* delegua_formatar(const char* fmt, ...) {
    va_list args;

    // Primeira passagem: calcular o tamanho necessário
    va_start(args, fmt);
    int tamanho = delegua_vsnprintf(NULL, 0, fmt, args);
    va_end(args);

    if (tamanho < 0) return NULL;

    char* resultado = delegua_arc_texto_criar((size_t)tamanho);

    // Segunda passagem: preencher o buffer
    va_start(args, fmt);
    delegua_vsnprintf(resultado, tamanho + 1, fmt, args);
    va_end(args);

    return resultado;
}

void falhar(const char *msg) {
  // Sem objeto: o bloco pegue cria a instância de Excecao com a mensagem.
  delegua_excecao_lancar(NULL, msg ? msg : "Falha desconhecida.");
}