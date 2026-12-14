import * as path from 'path';

interface BibliotecaCompilacao {
    arquivosC: string[];
    flagsLink: string[];
    // Flags adicionais por sistema operacional do alvo ('windows', 'linux', 'darwin').
    flagsLinkPorSistema?: { [sistema: string]: string[] };
}

const BIBLIOTECAS_NUCLEO: BibliotecaCompilacao = {
    arquivosC: ['arc.c', 'padrao.c', 'texto.c', 'vetor.c', 'dicionario.c', 'excecoes.c', 'numeros.c', 'qualquer.c', 'qualquer-metodos.c', 'funcoes.c'],
    // -lm: necessário para pow() (operador **), que é sintaxe núcleo, não opcional.
    flagsLink: ['-lm'],
};

const MAPA_MODULOS: Map<string, BibliotecaCompilacao> = new Map([
    ['matematica', { arquivosC: ['matematica.c'], flagsLink: ['-lm'] }],
    ['fisica', { arquivosC: ['fisica.c'], flagsLink: ['-lm'] }],
    ['estatistica', { arquivosC: ['estatistica.c'], flagsLink: ['-lm'] }],
    ['arquivos', { arquivosC: ['arquivos.c'], flagsLink: [] }],
    [
        'biblioteca',
        {
            arquivosC: ['biblioteca.c', 'biblioteca_abi.c'],
            flagsLink: [],
            flagsLinkPorSistema: { linux: ['-ldl'] },
        },
    ],
    ['csv', { arquivosC: ['csv.c'], flagsLink: [] }],
    ['json', { arquivosC: ['json.c'], flagsLink: [] }],
    // WinHTTP (parte do sistema) no Windows; libcurl nos demais sistemas.
    [
        'http',
        {
            arquivosC: ['http.c'],
            flagsLink: [],
            flagsLinkPorSistema: { windows: ['-lwinhttp'], linux: ['-lcurl'], darwin: ['-lcurl'] },
        },
    ],
    // CNG e CryptoAPI (parte do sistema) no Windows; OpenSSL nos demais sistemas.
    [
        'criptografia',
        {
            arquivosC: [
                'criptografia.c',
                'criptografia-hashes.c',
                'criptografia-aes-rsa.c',
                'criptografia-cng.c',
                'criptografia-openssl.c',
            ],
            flagsLink: [],
            flagsLinkPorSistema: {
                windows: ['-lbcrypt', '-lcrypt32'],
                linux: ['-lssl', '-lcrypto'],
                darwin: ['-lssl', '-lcrypto'],
            },
        },
    ],
    ['dados', { arquivosC: ['dados.c', 'csv.c'], flagsLink: [] }],
    // CommandLineToArgvW (shell32) no Windows, para ler os argumentos em UTF-16.
    ['argumentos', { arquivosC: ['argumentos.c'], flagsLink: [], flagsLinkPorSistema: { windows: ['-lshell32'] } }],
    ['processo', { arquivosC: ['processo.c'], flagsLink: [] }],
    ['memoria', { arquivosC: ['memoria.c'], flagsLink: [] }],
    // Winsock no Windows; nos demais sistemas os soquetes estão na biblioteca C.
    ['rede', { arquivosC: ['rede.c'], flagsLink: [], flagsLinkPorSistema: { windows: ['-lws2_32'] } }],
    ['tempo', { arquivosC: ['tempo.c'], flagsLink: [] }],
]);

// Verdadeiro se `nome` é um módulo embutido do compilador (tem prioridade sobre pacotes
// instalados de mesmo nome).
export function ehModuloEmbutido(nome: string): boolean {
    return MAPA_MODULOS.has(nome);
}

function removerComentarios(linhasCodigo: string[]): string[] {
    const resultado: string[] = [];
    let emBloco = false;

    for (const linha of linhasCodigo) {
        let limpa = '';
        let emTexto: string | null = null;
        let i = 0;

        while (i < linha.length) {
            const ch = linha[i];
            const prox = linha[i + 1];

            if (emBloco) {
                if (ch === '*' && prox === '/') {
                    emBloco = false;
                    i += 2;
                    continue;
                }
                i++;
                continue;
            }

            if (emTexto) {
                limpa += ch;
                if (ch === '\\' && prox !== undefined) {
                    limpa += prox;
                    i += 2;
                    continue;
                }
                if (ch === emTexto) {
                    emTexto = null;
                }
                i++;
                continue;
            }

            if (ch === '/' && prox === '/') {
                break;
            }
            if (ch === '/' && prox === '*') {
                emBloco = true;
                i += 2;
                continue;
            }
            if (ch === '"' || ch === "'") {
                emTexto = ch;
            }
            limpa += ch;
            i++;
        }

        resultado.push(limpa);
    }

    return resultado;
}

export function detectarModulosImportados(linhasCodigo: string[]): string[] {
    const modulos: Set<string> = new Set();
    const regex = /importar\s*\(\s*['"](\w+)['"]\s*\)/;
    const regexDe = /importar\s+.*\s+de\s+['"](\w+)['"]/;

    for (const linha of removerComentarios(linhasCodigo)) {
        const match = regex.exec(linha) || regexDe.exec(linha);
        if (match) {
            modulos.add(match[1]);
        }
    }

    return Array.from(modulos);
}

export function obterBibliotecasParaCompilacao(
    modulos: string[],
    diretorioBibliotecas: string,
    // Sistema operacional do alvo. Padrão: o da máquina atual.
    sistema: string = process.platform === 'win32' ? 'windows' : process.platform,
    triploAlvo?: string
): { arquivosC: string[]; flagsLink: string[] } {
    const arquivosC: Set<string> = new Set();
    const flagsLink: Set<string> = new Set();

    for (const arquivo of BIBLIOTECAS_NUCLEO.arquivosC) {
        arquivosC.add(path.join(diretorioBibliotecas, arquivo));
    }
    // O núcleo usa a libm (pow, fmod e trunc em qualquer.c).
    for (const flag of BIBLIOTECAS_NUCLEO.flagsLink) {
        flagsLink.add(flag);
    }

    for (const modulo of modulos) {
        const biblioteca = MAPA_MODULOS.get(modulo);
        if (biblioteca) {
            for (const arquivo of biblioteca.arquivosC) {
                arquivosC.add(path.join(diretorioBibliotecas, arquivo));
            }
            for (const flag of [...biblioteca.flagsLink, ...(biblioteca.flagsLinkPorSistema?.[sistema] ?? [])]) {
                flagsLink.add(flag);
            }
        }
    }

    // Na ABI MSVC, a biblioteca C padrão já fornece as funções matemáticas do tempo de execução.
    const usaMsvc = triploAlvo?.endsWith('-msvc') ?? (sistema === 'windows');
    if (usaMsvc) flagsLink.delete('-lm');

    return {
        arquivosC: Array.from(arquivosC),
        flagsLink: Array.from(flagsLink),
    };
}
