import { DefinicaoModulo } from './tipos';

export const moduloEstatistica: DefinicaoModulo = {
    nome: 'estatistica',
    documentacao: `Estatística descritiva sobre vetores de números.

\`\`\`delegua
var estatistica = importar("estatistica")
escreva(estatistica.media([1, 2, 3, 4]))  // 2.5
\`\`\``,
    membros: {
        max: {
            funcaoC: 'delegua_est_max',
            argumentos: [{ nome: 'vetor', tipo: 'vetor' }],
            tipoRetorno: 'numero',
            documentacao: 'Maior valor do vetor.',
        },
        min: {
            funcaoC: 'delegua_est_min',
            argumentos: [{ nome: 'vetor', tipo: 'vetor' }],
            tipoRetorno: 'numero',
            documentacao: 'Menor valor do vetor.',
        },
        media: {
            funcaoC: 'delegua_est_media',
            argumentos: [{ nome: 'vetor', tipo: 'vetor' }],
            tipoRetorno: 'numero',
            documentacao: 'Média aritmética dos valores do vetor.',
        },
        mediana: {
            funcaoC: 'delegua_est_mediana',
            argumentos: [{ nome: 'vetor', tipo: 'vetor' }],
            tipoRetorno: 'numero',
            documentacao: 'Mediana dos valores do vetor.',
        },
        ve: {
            funcaoC: 'delegua_est_variancia',
            argumentos: [{ nome: 'vetor', tipo: 'vetor' }],
            tipoRetorno: 'numero',
            documentacao: 'Variância amostral (divisor _n_ − 1) dos valores do vetor. Zero com menos de dois valores.',
        },
        covariancia: {
            funcaoC: 'delegua_est_covariancia',
            argumentos: [{ nome: 'vetor1', tipo: 'vetor' }, { nome: 'vetor2', tipo: 'vetor' }],
            tipoRetorno: 'numero',
            documentacao: 'Covariância amostral (divisor _n_ − 1) entre dois vetores de mesmo tamanho.',
        },
    },
};
