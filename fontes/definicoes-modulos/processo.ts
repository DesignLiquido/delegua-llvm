import { DefinicaoModulo } from './tipos';

export const moduloProcesso: DefinicaoModulo = {
    nome: 'processo',
    documentacao: `Informações e controle do processo atual e execução de programas.

\`\`\`delegua
var processo = importar("processo")
escreva(processo.sistemaOperacional())
var saida = processo.executarCapturando("git", ["rev-parse", "HEAD"], "")
se processo.ultimoCodigoSaida() != 0 {
    processo.escreverErro("falhou")
    processo.sair(1)
}
\`\`\``,
    membros: {
        sair: {
            funcaoC: 'delegua_processo_sair',
            argumentos: [{ nome: 'codigo', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Encerra o programa com o código de saída informado (descarrega a saída padrão e a de erro antes).',
        },
        escreverErro: {
            funcaoC: 'delegua_processo_escrever_erro',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Escreve o texto na saída de erro, seguido de quebra de linha.',
        },
        escreverSemQuebra: {
            funcaoC: 'delegua_processo_escrever_sem_quebra',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Escreve o texto na saída padrão, sem quebra de linha, e a descarrega.',
        },
        ehTerminal: {
            funcaoC: 'delegua_processo_eh_terminal',
            argumentos: [{ nome: 'descritor', tipo: 'inteiro' }],
            tipoRetorno: 'lógico',
            documentacao: 'Se o descritor (0: entrada, 1: saída, 2: erro) é um terminal que interpreta sequências ANSI (cores, retorno de carro, apagar linha). No Windows, ativa o processamento dessas sequências no console.',
        },
        lerTecla: {
            funcaoC: 'delegua_processo_ler_tecla',
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Lê uma única tecla da entrada padrão em modo bruto (sem eco e sem aguardar Enter). Retorna "cima", "baixo", "esquerda", "direita", "enter", "esc", "ctrl+c", "backspace", "tab", "espaco", o caractere digitado, ou "" em fim de entrada.',
        },
        sistemaOperacional: {
            funcaoC: 'delegua_processo_sistema_operacional',
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Sistema operacional para o qual o programa foi compilado: "windows", "darwin", "linux", "freebsd", "wasm" ou "desconhecido".',
        },
        arquitetura: {
            funcaoC: 'delegua_processo_arquitetura',
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Arquitetura para a qual o programa foi compilado: "amd64", "arm64", "386", "arm", "riscv64", "wasm32" ou "desconhecida".',
        },
        variavelAmbiente: {
            funcaoC: 'delegua_processo_variavel_ambiente',
            argumentos: [{ nome: 'nome', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Valor da variável de ambiente, ou `nulo` se não estiver definida.',
        },
        definirVariavelAmbiente: {
            funcaoC: 'delegua_processo_definir_variavel_ambiente',
            argumentos: [{ nome: 'nome', tipo: 'texto' }, { nome: 'valor', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Define a variável de ambiente para este processo e seus filhos.',
        },
        executar: {
            funcaoC: 'delegua_processo_executar',
            argumentos: [{ nome: 'programa', tipo: 'texto' }, { nome: 'argumentos', tipo: 'texto[]' }, { nome: 'diretorio', tipo: 'texto' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Executa `programa` com `argumentos` (pode ser `nulo`) no `diretorio` (`nulo` ou "": diretório atual), herdando entrada, saída e erro. Não passa por um interpretador de comandos: os argumentos chegam ao programa exatamente como informados. Retorna o código de saída, ou -1 se o programa não pôde ser iniciado.',
        },
        executarCapturando: {
            funcaoC: 'delegua_processo_executar_capturando',
            argumentos: [{ nome: 'programa', tipo: 'texto' }, { nome: 'argumentos', tipo: 'texto[]' }, { nome: 'diretorio', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Como `executar`, mas captura e retorna a saída padrão do programa. O código de saída fica disponível em `ultimoCodigoSaida()`.',
        },
        ultimoCodigoSaida: {
            funcaoC: 'delegua_processo_ultimo_codigo_saida',
            argumentos: [],
            tipoRetorno: 'inteiro',
            documentacao: 'Código de saída da última chamada a `executarCapturando`.',
        },
    },
};
