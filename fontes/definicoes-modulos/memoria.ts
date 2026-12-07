import { DefinicaoModulo } from './tipos';

export const moduloMemoria: DefinicaoModulo = {
    nome: 'memoria',
    documentacao: `Memória bruta para chamadas a bibliotecas nativas (parâmetros de saída, áreas de memória, campos de estruturas C). Deslocamentos em bytes.

\`\`\`delegua
var memoria = importar("memoria")
var saida = memoria.alocar(memoria.tamanhoPonteiro())
Git.abrirRepositorio(saida, ".")
var repositorio = memoria.lerPonteiro(saida, 0)
memoria.liberar(saida)
\`\`\``,
    membros: {
        alocar: {
            funcaoC: 'delegua_memoria_alocar',
            argumentos: [{ nome: 'bytes', tipo: 'inteiro' }],
            tipoRetorno: 'ponteiro',
            documentacao: 'Bloco de `bytes` bytes zerados, ou `nulo` se `bytes` ≤ 0 ou faltar memória.',
        },
        liberar: {
            funcaoC: 'delegua_memoria_liberar',
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera um bloco obtido com `alocar`.',
        },
        tamanhoPonteiro: {
            funcaoC: 'delegua_memoria_tamanho_ponteiro',
            argumentos: [],
            tipoRetorno: 'inteiro',
            documentacao: 'Tamanho de um ponteiro, em bytes.',
        },
        deslocar: {
            funcaoC: 'delegua_memoria_deslocar',
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }, { nome: 'bytes', tipo: 'longo' }],
            tipoRetorno: 'ponteiro',
            documentacao: 'Ponteiro avançado em `bytes` bytes.',
        },
        copiar: {
            funcaoC: 'delegua_memoria_copiar',
            argumentos: [{ nome: 'destino', tipo: 'ponteiro' }, { nome: 'origem', tipo: 'ponteiro' }, { nome: 'bytes', tipo: 'longo' }],
            tipoRetorno: 'vazio',
            documentacao: 'Copia `bytes` bytes de `origem` para `destino` (as áreas podem se sobrepor).',
        },
        lerPonteiro: {
            funcaoC: 'delegua_memoria_ler_ponteiro',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'ponteiro',
            documentacao: 'Ponteiro guardado em `base` + `deslocamento`.',
        },
        lerInteiro: {
            funcaoC: 'delegua_memoria_ler_inteiro',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Inteiro de 32 bits guardado em `base` + `deslocamento`.',
        },
        lerLongo: {
            funcaoC: 'delegua_memoria_ler_longo',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'longo',
            documentacao: 'Inteiro de 64 bits guardado em `base` + `deslocamento`.',
        },
        lerNumero: {
            funcaoC: 'delegua_memoria_ler_numero',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'número',
            documentacao: 'Número de ponto flutuante (64 bits) guardado em `base` + `deslocamento`.',
        },
        lerByte: {
            funcaoC: 'delegua_memoria_ler_byte',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Byte (0 a 255) guardado em `base` + `deslocamento`.',
        },
        lerTexto: {
            funcaoC: 'delegua_memoria_ler_texto',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'texto',
            documentacao: 'Cópia do texto apontado pelo ponteiro guardado em `base` + `deslocamento` (`nulo` se o ponteiro for nulo).',
        },
        escreverPonteiro: {
            funcaoC: 'delegua_memoria_escrever_ponteiro',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'ponteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o ponteiro `valor` em `base` + `deslocamento`.',
        },
        escreverInteiro: {
            funcaoC: 'delegua_memoria_escrever_inteiro',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o inteiro de 32 bits `valor` em `base` + `deslocamento`.',
        },
        escreverLongo: {
            funcaoC: 'delegua_memoria_escrever_longo',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'longo' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o inteiro de 64 bits `valor` em `base` + `deslocamento`.',
        },
        escreverNumero: {
            funcaoC: 'delegua_memoria_escrever_numero',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'número' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o número de ponto flutuante (64 bits) `valor` em `base` + `deslocamento`.',
        },
        escreverByte: {
            funcaoC: 'delegua_memoria_escrever_byte',
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o byte `valor` em `base` + `deslocamento`.',
        },
        textoDe: {
            funcaoC: 'delegua_memoria_texto_de',
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Cópia dos caracteres em `ponteiro` até o caractere nulo (`nulo` se o ponteiro for nulo).',
        },
        textoDeTamanho: {
            funcaoC: 'delegua_memoria_texto_de_tamanho',
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }, { nome: 'bytes', tipo: 'longo' }],
            tipoRetorno: 'texto',
            documentacao: 'Cópia de exatamente `bytes` bytes em `ponteiro`, como texto.',
        },
    },
};
