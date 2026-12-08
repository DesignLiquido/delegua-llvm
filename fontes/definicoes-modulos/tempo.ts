import { DefinicaoModulo } from './tipos';

export const moduloTempo: DefinicaoModulo = {
    nome: 'tempo',
    documentacao: `Carimbos de tempo e medição de intervalos (subconjunto do módulo \`tempo\` da realização node).

\`\`\`delegua
var tempo = importar("tempo")
var inicio = tempo.monotonicoMilissegundos()
tempo.dormir(250)
escreva(tempo.monotonicoMilissegundos() - inicio)
\`\`\``,
    membros: {
        carimboDeTempoUnix: {
            funcaoC: 'delegua_tempo_carimbo_unix',
            argumentos: [],
            tipoRetorno: 'longo',
            documentacao: 'Segundos desde 1970-01-01T00:00:00Z.',
        },
        carimboDeTempoUnixMilissegundos: {
            funcaoC: 'delegua_tempo_carimbo_unix_milissegundos',
            argumentos: [],
            tipoRetorno: 'longo',
            documentacao: 'Milissegundos desde 1970-01-01T00:00:00Z.',
        },
        monotonicoMilissegundos: {
            funcaoC: 'delegua_tempo_monotonico_milissegundos',
            argumentos: [],
            tipoRetorno: 'longo',
            documentacao: 'Relógio monotônico em milissegundos (para medir intervalos e tempos limite; não volta no tempo).',
        },
        dormir: {
            funcaoC: 'delegua_tempo_dormir',
            argumentos: [{ nome: 'milissegundos', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Suspende a execução por `milissegundos`.',
        },
    },
};
