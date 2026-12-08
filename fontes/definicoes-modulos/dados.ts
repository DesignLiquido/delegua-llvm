import { DefinicaoModulo } from './tipos';

export const moduloDados: DefinicaoModulo = {
    nome: 'dados',
    documentacao: `Análise de dados tabulares: recortes de dados (tabelas) e séries (colunas).

\`\`\`delegua
var dados = importar("dados")
var recorte = dados.lerCSV("vendas.csv")
escreva(dados.serieMedia(dados.selecionarColuna(recorte, "valor")))
\`\`\``,
    membros: {
        lerCSV: {
            funcaoC: 'delegua_dados_ler_csv',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'opaco:dados_recorte',
            documentacao: 'Lê um arquivo CSV como recorte de dados.',
        },
        cabeca: {
            funcaoC: 'delegua_dados_cabeca',
            argumentos: [{ nome: 'recorte', tipo: 'opaco:dados_recorte' }, { nome: 'quantidade', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:dados_recorte',
            documentacao: 'Recorte com as primeiras `quantidade` linhas.',
        },
        cauda: {
            funcaoC: 'delegua_dados_cauda',
            argumentos: [{ nome: 'recorte', tipo: 'opaco:dados_recorte' }, { nome: 'quantidade', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:dados_recorte',
            documentacao: 'Recorte com as últimas `quantidade` linhas.',
        },
        info: {
            funcaoC: 'delegua_dados_info',
            argumentos: [{ nome: 'recorte', tipo: 'opaco:dados_recorte' }],
            tipoRetorno: 'texto',
            documentacao: 'Resumo do recorte: número de linhas e colunas e o tipo de cada coluna.',
        },
        paraTexto: {
            funcaoC: 'delegua_dados_para_texto',
            argumentos: [{ nome: 'recorte', tipo: 'opaco:dados_recorte' }],
            tipoRetorno: 'texto',
            documentacao: 'Representação do recorte como texto tabular.',
        },
        removerNulo: {
            funcaoC: 'delegua_dados_remover_nulo',
            argumentos: [{ nome: 'recorte', tipo: 'opaco:dados_recorte' }],
            tipoRetorno: 'opaco:dados_recorte',
            documentacao: 'Recorte sem as linhas que têm valores nulos.',
        },
        selecionarColuna: {
            funcaoC: 'delegua_dados_selecionar_coluna',
            argumentos: [{ nome: 'recorte', tipo: 'opaco:dados_recorte' }, { nome: 'nome', tipo: 'texto' }],
            tipoRetorno: 'opaco:dados_serie',
            documentacao: 'Série com os valores da coluna `nome`.',
        },
        serieMax: {
            funcaoC: 'delegua_dados_serie_max',
            argumentos: [{ nome: 'serie', tipo: 'opaco:dados_serie' }],
            tipoRetorno: 'numero',
            documentacao: 'Maior valor da série.',
        },
        serieMin: {
            funcaoC: 'delegua_dados_serie_min',
            argumentos: [{ nome: 'serie', tipo: 'opaco:dados_serie' }],
            tipoRetorno: 'numero',
            documentacao: 'Menor valor da série.',
        },
        serieMedia: {
            funcaoC: 'delegua_dados_serie_media',
            argumentos: [{ nome: 'serie', tipo: 'opaco:dados_serie' }],
            tipoRetorno: 'numero',
            documentacao: 'Média dos valores da série.',
        },
        serieTamanho: {
            funcaoC: 'delegua_dados_serie_tamanho',
            argumentos: [{ nome: 'serie', tipo: 'opaco:dados_serie' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Número de valores da série.',
        },
        liberar: {
            funcaoC: 'delegua_dados_liberar',
            argumentos: [{ nome: 'recorte', tipo: 'opaco:dados_recorte' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera o recorte antes do fim do seu ciclo de vida.',
        },
        liberarSerie: {
            funcaoC: 'delegua_dados_serie_liberar',
            argumentos: [{ nome: 'serie', tipo: 'opaco:dados_serie' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera a série antes do fim do seu ciclo de vida.',
        },
    },
};
