#include "processo.h"
#include "arc.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
    #include <windows.h>
    #include <conio.h>
    #include <io.h>
    #ifndef STATUS_CONTROL_C_EXIT
        #define STATUS_CONTROL_C_EXIT ((DWORD)0xC000013AL)
    #endif
#else
    #include <errno.h>
    #include <fcntl.h>
    #include <signal.h>
    #include <sys/select.h>
    #include <sys/types.h>
    #include <sys/wait.h>
    #include <termios.h>
    #include <unistd.h>
#endif

static int ultimo_codigo_saida = 0;

// ── Buffer de texto que cresce por duplicação ───────────────────────────────

typedef struct {
    char* dados;
    size_t tamanho;
    size_t capacidade;
} BufferTexto;

static int buffer_garantir(BufferTexto* b, size_t adicional) {
    if (b->tamanho + adicional + 1 <= b->capacidade) return 1;
    size_t nova = b->capacidade ? b->capacidade : 256;
    while (b->tamanho + adicional + 1 > nova) nova *= 2;
    char* novos = (char*)realloc(b->dados, nova);
    if (!novos) return 0;
    b->dados = novos;
    b->capacidade = nova;
    return 1;
}

static void buffer_anexar(BufferTexto* b, const char* trecho, size_t tamanho) {
    if (!buffer_garantir(b, tamanho)) return;
    memcpy(b->dados + b->tamanho, trecho, tamanho);
    b->tamanho += tamanho;
    b->dados[b->tamanho] = '\0';
}

#ifdef _WIN32
// Usado apenas na montagem da linha de comando do Windows.
static void buffer_anexar_caractere(BufferTexto* b, char c, size_t repeticoes) {
    if (!buffer_garantir(b, repeticoes)) return;
    for (size_t i = 0; i < repeticoes; i++) b->dados[b->tamanho++] = c;
    b->dados[b->tamanho] = '\0';
}
#endif

static char* buffer_finalizar(BufferTexto* b) {
    // O buffer de montagem é interno: devolve um texto gerenciado (ARC, +1) e o libera.
    char* resultado = delegua_arc_texto_copiar_trecho(b->dados ? b->dados : "", b->tamanho);
    free(b->dados);
    b->dados = NULL;
    b->tamanho = 0;
    b->capacidade = 0;
    return resultado;
}

// ── Informações do processo ─────────────────────────────────────────────────

void delegua_processo_sair(int codigo) {
    fflush(stdout);
    fflush(stderr);
    exit(codigo);
}

void delegua_processo_escrever_erro(char* texto) {
    fflush(stdout);
    fputs(texto ? texto : "", stderr);
    fputc('\n', stderr);
    fflush(stderr);
}

void delegua_processo_escrever_sem_quebra(char* texto) {
    fputs(texto ? texto : "", stdout);
    fflush(stdout);
}

// ── Terminal ────────────────────────────────────────────────────────────────

#ifdef _WIN32
#ifndef ENABLE_VIRTUAL_TERMINAL_PROCESSING
#define ENABLE_VIRTUAL_TERMINAL_PROCESSING 0x0004
#endif

// Modos originais dos consoles de stdout e stderr, restaurados ao terminar.
static HANDLE console_alterado[2] = { NULL, NULL };
static DWORD modo_console_original[2] = { 0, 0 };
static int restauracao_console_registrada = 0;

static void restaurar_modos_console(void) {
    fflush(stdout);
    fflush(stderr);
    for (int i = 0; i < 2; i++) {
        if (console_alterado[i]) SetConsoleMode(console_alterado[i], modo_console_original[i]);
    }
}

// Ativa as sequências ANSI no console do descritor 1 ou 2. Retorna 0 se o console não as aceita
// (Windows anterior ao 10).
static int ativar_sequencias_console(int descritor) {
    HANDLE console = GetStdHandle(descritor == 2 ? STD_ERROR_HANDLE : STD_OUTPUT_HANDLE);
    DWORD modo = 0;
    if (console == NULL || console == INVALID_HANDLE_VALUE || !GetConsoleMode(console, &modo)) return 0;
    if (modo & ENABLE_VIRTUAL_TERMINAL_PROCESSING) return 1;
    if (!SetConsoleMode(console, modo | ENABLE_VIRTUAL_TERMINAL_PROCESSING)) return 0;
    int indice = descritor - 1;
    if (!console_alterado[indice]) {
        console_alterado[indice] = console;
        modo_console_original[indice] = modo;
    }
    if (!restauracao_console_registrada) {
        restauracao_console_registrada = 1;
        atexit(restaurar_modos_console);
    }
    return 1;
}
#endif

int delegua_processo_eh_terminal(int descritor) {
    if (descritor < 0 || descritor > 2) return 0;
#ifdef _WIN32
    if (!_isatty(descritor)) return 0;
    if (descritor == 0) return 1;
    return ativar_sequencias_console(descritor);
#else
    if (!isatty(descritor)) return 0;
    const char* termo = getenv("TERM");
    if (termo && strcmp(termo, "dumb") == 0) return 0;
    return 1;
#endif
}

static char* normalizar_byte_tecla(int c) {
    if (c == 3) { DELEGUA_TEXTO_ESTATICO(literal, "ctrl+c"); return DELEGUA_TEXTO(literal); }
    if (c == 13 || c == 10) { DELEGUA_TEXTO_ESTATICO(literal, "enter"); return DELEGUA_TEXTO(literal); }
    if (c == 27) { DELEGUA_TEXTO_ESTATICO(literal, "esc"); return DELEGUA_TEXTO(literal); }
    if (c == 8 || c == 127) { DELEGUA_TEXTO_ESTATICO(literal, "backspace"); return DELEGUA_TEXTO(literal); }
    if (c == 9) { DELEGUA_TEXTO_ESTATICO(literal, "tab"); return DELEGUA_TEXTO(literal); }
    if (c == 32) { DELEGUA_TEXTO_ESTATICO(literal, "espaco"); return DELEGUA_TEXTO(literal); }
    char caractere = (char)c;
    return delegua_arc_texto_copiar_trecho(&caractere, 1);
}

char* delegua_processo_ler_tecla(void) {
    fflush(stdout);
#ifdef _WIN32
    if (!_isatty(0)) {
        int c = getchar();
        if (c == EOF) { DELEGUA_TEXTO_ESTATICO(vazio, ""); return DELEGUA_TEXTO(vazio); }
        return normalizar_byte_tecla(c);
    }
    int c = _getch();
    if (c == 0 || c == 0xE0) {
        int codigo = _getch();
        if (codigo == 72) { DELEGUA_TEXTO_ESTATICO(literal, "cima"); return DELEGUA_TEXTO(literal); }
        if (codigo == 80) { DELEGUA_TEXTO_ESTATICO(literal, "baixo"); return DELEGUA_TEXTO(literal); }
        if (codigo == 75) { DELEGUA_TEXTO_ESTATICO(literal, "esquerda"); return DELEGUA_TEXTO(literal); }
        if (codigo == 77) { DELEGUA_TEXTO_ESTATICO(literal, "direita"); return DELEGUA_TEXTO(literal); }
        { DELEGUA_TEXTO_ESTATICO(vazio, ""); return DELEGUA_TEXTO(vazio); }
    }
    return normalizar_byte_tecla(c);
#else
    struct termios original;
    int alterouModo = 0;
    if (isatty(STDIN_FILENO) && tcgetattr(STDIN_FILENO, &original) == 0) {
        struct termios bruto = original;
        bruto.c_lflag &= (tcflag_t)~(ICANON | ECHO | ISIG);
        bruto.c_cc[VMIN] = 1;
        bruto.c_cc[VTIME] = 0;
        if (tcsetattr(STDIN_FILENO, TCSANOW, &bruto) == 0) {
            alterouModo = 1;
        }
    }
    unsigned char c = 0;
    ssize_t lidos = read(STDIN_FILENO, &c, 1);
    char* resultado = NULL;
    if (lidos <= 0) {
        DELEGUA_TEXTO_ESTATICO(vazio, "");
        resultado = DELEGUA_TEXTO(vazio);
    } else if (c == 27) {
        fd_set conjunto;
        FD_ZERO(&conjunto);
        FD_SET(STDIN_FILENO, &conjunto);
        struct timeval espera = {0, 50000};
        if (select(STDIN_FILENO + 1, &conjunto, NULL, NULL, &espera) > 0) {
            unsigned char seq[2] = {0, 0};
            if (read(STDIN_FILENO, &seq[0], 1) == 1 && (seq[0] == '[' || seq[0] == 'O') && read(STDIN_FILENO, &seq[1], 1) == 1) {
                if (seq[1] == 'A') { DELEGUA_TEXTO_ESTATICO(literal, "cima"); resultado = DELEGUA_TEXTO(literal); }
                else if (seq[1] == 'B') { DELEGUA_TEXTO_ESTATICO(literal, "baixo"); resultado = DELEGUA_TEXTO(literal); }
                else if (seq[1] == 'D') { DELEGUA_TEXTO_ESTATICO(literal, "esquerda"); resultado = DELEGUA_TEXTO(literal); }
                else if (seq[1] == 'C') { DELEGUA_TEXTO_ESTATICO(literal, "direita"); resultado = DELEGUA_TEXTO(literal); }
            }
        }
        if (!resultado) {
            DELEGUA_TEXTO_ESTATICO(literal, "esc");
            resultado = DELEGUA_TEXTO(literal);
        }
    } else {
        resultado = normalizar_byte_tecla((int)c);
    }
    if (alterouModo) {
        tcsetattr(STDIN_FILENO, TCSANOW, &original);
    }
    return resultado;
#endif
}

char* delegua_processo_sistema_operacional(void) {
#if defined(_WIN32)
    { DELEGUA_TEXTO_ESTATICO(literal, "windows"); return DELEGUA_TEXTO(literal); }
#elif defined(__APPLE__)
    { DELEGUA_TEXTO_ESTATICO(literal, "darwin"); return DELEGUA_TEXTO(literal); }
#elif defined(__linux__)
    { DELEGUA_TEXTO_ESTATICO(literal, "linux"); return DELEGUA_TEXTO(literal); }
#elif defined(__FreeBSD__)
    { DELEGUA_TEXTO_ESTATICO(literal, "freebsd"); return DELEGUA_TEXTO(literal); }
#elif defined(__wasm__)
    { DELEGUA_TEXTO_ESTATICO(literal, "wasm"); return DELEGUA_TEXTO(literal); }
#else
    { DELEGUA_TEXTO_ESTATICO(literal, "desconhecido"); return DELEGUA_TEXTO(literal); }
#endif
}

char* delegua_processo_arquitetura(void) {
#if defined(__x86_64__) || defined(_M_X64)
    { DELEGUA_TEXTO_ESTATICO(literal, "amd64"); return DELEGUA_TEXTO(literal); }
#elif defined(__aarch64__) || defined(_M_ARM64)
    { DELEGUA_TEXTO_ESTATICO(literal, "arm64"); return DELEGUA_TEXTO(literal); }
#elif defined(__i386__) || defined(_M_IX86)
    { DELEGUA_TEXTO_ESTATICO(literal, "386"); return DELEGUA_TEXTO(literal); }
#elif defined(__arm__) || defined(_M_ARM)
    { DELEGUA_TEXTO_ESTATICO(literal, "arm"); return DELEGUA_TEXTO(literal); }
#elif defined(__riscv) && (__riscv_xlen == 64)
    { DELEGUA_TEXTO_ESTATICO(literal, "riscv64"); return DELEGUA_TEXTO(literal); }
#elif defined(__wasm32__)
    { DELEGUA_TEXTO_ESTATICO(literal, "wasm32"); return DELEGUA_TEXTO(literal); }
#else
    { DELEGUA_TEXTO_ESTATICO(literal, "desconhecida"); return DELEGUA_TEXTO(literal); }
#endif
}

char* delegua_processo_variavel_ambiente(char* nome) {
    if (!nome) return NULL;
    const char* valor = getenv(nome);
    if (!valor) return NULL;
    return delegua_arc_texto_copiar(valor);
}

int delegua_processo_definir_variavel_ambiente(char* nome, char* valor) {
    if (!nome || !*nome) return 0;
#ifdef _WIN32
    return _putenv_s(nome, valor ? valor : "") == 0 ? 1 : 0;
#else
    return setenv(nome, valor ? valor : "", 1) == 0 ? 1 : 0;
#endif
}

int delegua_processo_ultimo_codigo_saida(void) {
    return ultimo_codigo_saida;
}

// ── Execução de programas ───────────────────────────────────────────────────

#ifdef _WIN32

// Acrescenta um argumento à linha de comando seguindo as regras de CommandLineToArgvW /
// do CRT da Microsoft: aspas em volta quando necessário, barras invertidas duplicadas
// apenas antes de aspas.
static void anexar_argumento_windows(BufferTexto* linha, const char* argumento) {
    if (*argumento && !strpbrk(argumento, " \t\n\v\"")) {
        buffer_anexar(linha, argumento, strlen(argumento));
        return;
    }
    buffer_anexar_caractere(linha, '"', 1);
    for (const char* p = argumento;; p++) {
        size_t barras = 0;
        while (*p == '\\') {
            p++;
            barras++;
        }
        if (!*p) {
            buffer_anexar_caractere(linha, '\\', barras * 2);
            break;
        }
        if (*p == '"') {
            buffer_anexar_caractere(linha, '\\', barras * 2 + 1);
            buffer_anexar_caractere(linha, '"', 1);
        } else {
            buffer_anexar_caractere(linha, '\\', barras);
            buffer_anexar_caractere(linha, *p, 1);
        }
    }
    buffer_anexar_caractere(linha, '"', 1);
}

static int termina_com_sem_caixa(const char* texto, const char* sufixo) {
    size_t t = strlen(texto), s = strlen(sufixo);
    return t >= s && _stricmp(texto + t - s, sufixo) == 0;
}

// Localiza o programa no PATH testando as extensões usuais (programa.exe, programa.cmd...),
// para que `executar("npm", ...)` funcione como em sistemas Unix.
static void resolver_programa_windows(const char* programa, char* resolvido, DWORD tamanho) {
    const char* extensoes[] = {".exe", ".cmd", ".bat", ".com"};
    if (!strpbrk(programa, "\\/") && !strchr(programa, '.')) {
        for (size_t i = 0; i < sizeof(extensoes) / sizeof(extensoes[0]); i++) {
            if (SearchPathA(NULL, programa, extensoes[i], tamanho, resolvido, NULL) > 0) return;
        }
    }
    strncpy(resolvido, programa, tamanho - 1);
    resolvido[tamanho - 1] = '\0';
}

static int executar_interno(char* programa, Vetor* argumentos, char* diretorio, BufferTexto* captura) {
    char programaResolvido[MAX_PATH * 2];
    resolver_programa_windows(programa, programaResolvido, sizeof(programaResolvido));
    int ehLote = termina_com_sem_caixa(programaResolvido, ".cmd") || termina_com_sem_caixa(programaResolvido, ".bat");

    int quantidade = argumentos ? argumentos->tamanho : 0;
    char** valores = argumentos ? (char**)argumentos->ptr : NULL;

    BufferTexto linha = {0};
    if (ehLote) {
        // Arquivos de lote são interpretados pelo cmd.exe, que expande %VAR% e trata aspas
        // de forma própria mesmo dentro de argumentos entre aspas. Recusar esses caracteres
        // evita injeção de comandos através dos argumentos.
        for (int i = 0; i < quantidade; i++) {
            if (valores[i] && strpbrk(valores[i], "%\"\r\n")) {
                fprintf(stderr, "[DELEGUA ERRO] processo.executar: argumento inseguro para arquivo de lote: %s\n", valores[i]);
                fflush(stderr);
                return -1;
            }
        }
        buffer_anexar(&linha, "cmd.exe /d /s /c \"", 18);
    }
    anexar_argumento_windows(&linha, programaResolvido);
    for (int i = 0; i < quantidade; i++) {
        buffer_anexar_caractere(&linha, ' ', 1);
        anexar_argumento_windows(&linha, valores[i] ? valores[i] : "");
    }
    if (ehLote) buffer_anexar_caractere(&linha, '"', 1);
    if (!linha.dados) return -1;

    SECURITY_ATTRIBUTES atributos = {sizeof(SECURITY_ATTRIBUTES), NULL, TRUE};
    HANDLE leitura = NULL, escrita = NULL;
    STARTUPINFOA inicio;
    PROCESS_INFORMATION informacoes;
    ZeroMemory(&inicio, sizeof(inicio));
    ZeroMemory(&informacoes, sizeof(informacoes));
    inicio.cb = sizeof(inicio);

    if (captura) {
        if (!CreatePipe(&leitura, &escrita, &atributos, 0)) {
            free(linha.dados);
            return -1;
        }
        SetHandleInformation(leitura, HANDLE_FLAG_INHERIT, 0);
        inicio.dwFlags = STARTF_USESTDHANDLES;
        inicio.hStdInput = GetStdHandle(STD_INPUT_HANDLE);
        inicio.hStdOutput = escrita;
        inicio.hStdError = GetStdHandle(STD_ERROR_HANDLE);
    }

    fflush(stdout);
    fflush(stderr);
    BOOL criado = CreateProcessA(
        NULL, linha.dados, NULL, NULL, TRUE, 0, NULL,
        (diretorio && *diretorio) ? diretorio : NULL, &inicio, &informacoes);
    free(linha.dados);

    if (captura) CloseHandle(escrita);
    if (!criado) {
        if (captura) CloseHandle(leitura);
        return -1;
    }

    if (captura) {
        char bloco[4096];
        DWORD lidos;
        while (ReadFile(leitura, bloco, sizeof(bloco), &lidos, NULL) && lidos > 0) {
            buffer_anexar(captura, bloco, lidos);
        }
        CloseHandle(leitura);
    }

    // Ignora Ctrl+C no processo pai enquanto aguarda um filho interativo: o filho
    // (ex.: subshell de `pacote ambiente shell`) recebe o sinal normalmente, e o pai
    // não morre deixando o subshell órfão disputando o console.
    if (!captura) SetConsoleCtrlHandler(NULL, TRUE);
    WaitForSingleObject(informacoes.hProcess, INFINITE);
    if (!captura) SetConsoleCtrlHandler(NULL, FALSE);
    DWORD codigo = (DWORD)-1;
    GetExitCodeProcess(informacoes.hProcess, &codigo);
    CloseHandle(informacoes.hProcess);
    CloseHandle(informacoes.hThread);
    // No Windows, Ctrl+C encerra o filho com STATUS_CONTROL_C_EXIT (0xC000013A), que
    // viraria um inteiro negativo e confundiria chamadores que verificam `< 0`.
    // Normaliza para 130 (128 + SIGINT), igual ao comportamento em sistemas Unix.
    if (codigo == STATUS_CONTROL_C_EXIT) return 130;
    return (int)codigo;
}

#else

static int executar_interno(char* programa, Vetor* argumentos, char* diretorio, BufferTexto* captura) {
    int quantidade = argumentos ? argumentos->tamanho : 0;
    char** valores = argumentos ? (char**)argumentos->ptr : NULL;

    char** argv = (char**)malloc((size_t)(quantidade + 2) * sizeof(char*));
    if (!argv) return -1;
    argv[0] = programa;
    for (int i = 0; i < quantidade; i++) argv[i + 1] = valores[i] ? valores[i] : (char*)"";
    argv[quantidade + 1] = NULL;

    int canal[2] = {-1, -1};
    if (captura && pipe(canal) != 0) {
        free(argv);
        return -1;
    }

    // Canal de erro com close-on-exec: fica vazio se execvp tiver sucesso; se falhar,
    // o filho escreve errno nele, e o pai sabe que o programa não pôde ser iniciado.
    int canalErro[2];
    if (pipe(canalErro) != 0) {
        if (captura) {
            close(canal[0]);
            close(canal[1]);
        }
        free(argv);
        return -1;
    }
    fcntl(canalErro[1], F_SETFD, FD_CLOEXEC);

    fflush(stdout);
    fflush(stderr);
    pid_t pid = fork();
    if (pid < 0) {
        if (captura) {
            close(canal[0]);
            close(canal[1]);
        }
        close(canalErro[0]);
        close(canalErro[1]);
        free(argv);
        return -1;
    }

    if (pid == 0) {
        close(canalErro[0]);
        if (captura) {
            dup2(canal[1], STDOUT_FILENO);
            close(canal[0]);
            close(canal[1]);
        }
        if (!(diretorio && *diretorio && chdir(diretorio) != 0)) {
            execvp(programa, argv);
        }
        int erro = errno;
        ssize_t escritos = write(canalErro[1], &erro, sizeof(erro));
        (void)escritos;
        _exit(127);
    }

    free(argv);
    close(canalErro[1]);
    if (captura) {
        close(canal[1]);
        char bloco[4096];
        ssize_t lidos;
        while ((lidos = read(canal[0], bloco, sizeof(bloco))) != 0) {
            if (lidos < 0) {
                if (errno == EINTR) continue;
                break;
            }
            buffer_anexar(captura, bloco, (size_t)lidos);
        }
        close(canal[0]);
    }

    int erroFilho = 0;
    ssize_t lidosErro;
    do {
        lidosErro = read(canalErro[0], &erroFilho, sizeof(erroFilho));
    } while (lidosErro < 0 && errno == EINTR);
    close(canalErro[0]);

    void (*anteriorSigint)(int) = SIG_DFL;
    if (!captura) anteriorSigint = signal(SIGINT, SIG_IGN);
    int estado = 0;
    while (waitpid(pid, &estado, 0) < 0) {
        if (errno != EINTR) {
            if (!captura) signal(SIGINT, anteriorSigint);
            return -1;
        }
    }
    if (!captura) signal(SIGINT, anteriorSigint);
    if (lidosErro > 0) return -1;
    if (WIFEXITED(estado)) return WEXITSTATUS(estado);
    if (WIFSIGNALED(estado)) return 128 + WTERMSIG(estado);
    return -1;
}

#endif

int delegua_processo_executar(char* programa, Vetor* argumentos, char* diretorio) {
    if (!programa || !*programa) {
        ultimo_codigo_saida = -1;
        return -1;
    }
    ultimo_codigo_saida = executar_interno(programa, argumentos, diretorio, NULL);
    return ultimo_codigo_saida;
}

char* delegua_processo_executar_capturando(char* programa, Vetor* argumentos, char* diretorio) {
    BufferTexto saida = {0};
    if (!programa || !*programa) {
        ultimo_codigo_saida = -1;
        return buffer_finalizar(&saida);
    }
    ultimo_codigo_saida = executar_interno(programa, argumentos, diretorio, &saida);
    return buffer_finalizar(&saida);
}
