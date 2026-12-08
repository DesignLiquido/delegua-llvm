import { DefinicaoModulo } from './tipos';

export const moduloCsv: DefinicaoModulo = {
    nome: 'csv',
    documentacao: `Leitura e escrita de tabelas CSV. O separador é informado pelo código do caractere (44 para \`,\`, 59 para \`;\`).

\`\`\`delegua
var csv = importar("csv")
var tabela = csv.lerCsv("dados.csv", 44)
escreva(csv.obterCelula(tabela, 0, 0))
\`\`\``,
    membros: {
        textoParaObjetoCsv: {
            funcaoC: 'delegua_csv_texto_para_tabela',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'separador', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:csv',
            documentacao: 'Converte texto CSV em tabela.',
        },
        objetoCsvParaTexto: {
            funcaoC: 'delegua_csv_tabela_para_texto',
            argumentos: [{ nome: 'tabela', tipo: 'opaco:csv' }, { nome: 'separador', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Converte a tabela em texto CSV.',
        },
        lerCsv: {
            funcaoC: 'delegua_csv_ler',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }, { nome: 'separador', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:csv',
            documentacao: 'Lê o arquivo CSV do caminho informado.',
        },
        escreverCsv: {
            funcaoC: 'delegua_csv_escrever',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }, { nome: 'tabela', tipo: 'opaco:csv' }, { nome: 'separador', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Escreve a tabela no arquivo CSV do caminho informado.',
        },
        totalLinhas: {
            funcaoC: 'delegua_csv_total_linhas',
            argumentos: [{ nome: 'tabela', tipo: 'opaco:csv' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Número de linhas da tabela.',
        },
        totalColunas: {
            funcaoC: 'delegua_csv_total_colunas',
            argumentos: [{ nome: 'tabela', tipo: 'opaco:csv' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Número de colunas da tabela.',
        },
        obterCelula: {
            funcaoC: 'delegua_csv_obter_celula',
            argumentos: [{ nome: 'tabela', tipo: 'opaco:csv' }, { nome: 'linha', tipo: 'inteiro' }, { nome: 'coluna', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Texto da célula na linha e coluna informadas (a partir de 0), ou `nulo` fora dos limites.',
        },
        liberar: {
            funcaoC: 'delegua_csv_liberar',
            argumentos: [{ nome: 'tabela', tipo: 'opaco:csv' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera a tabela antes do fim do seu ciclo de vida.',
        },
    },
};
