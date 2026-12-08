import { DefinicaoModulo } from './tipos';

export const moduloFisica: DefinicaoModulo = {
    nome: 'fisica',
    documentacao: `Fórmulas de cinemática.

\`\`\`delegua
var fisica = importar("fisica")
escreva(fisica.velocidadeMedia(100, 20))  // 5
\`\`\``,
    membros: {
        velocidadeMedia: {
            funcaoC: 'delegua_fis_velocidade_media',
            argumentos: [{ nome: 'intervaloDeslocamento', tipo: 'numero' }, { nome: 'intervaloTempo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Velocidade média: deslocamento dividido pelo intervalo de tempo.',
        },
        deltaS: {
            funcaoC: 'delegua_fis_delta_s',
            argumentos: [{ nome: 's0', tipo: 'numero' }, { nome: 's', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Deslocamento: posição final `s` menos posição inicial `s0`.',
        },
        deltaT: {
            funcaoC: 'delegua_fis_delta_t',
            argumentos: [{ nome: 't0', tipo: 'numero' }, { nome: 't', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Intervalo de tempo: instante final `t` menos instante inicial `t0`.',
        },
        aceleracao: {
            funcaoC: 'delegua_fis_aceleracao',
            argumentos: [{ nome: 'velocidadeFinal', tipo: 'numero' }, { nome: 'velocidadeInicial', tipo: 'numero' }, { nome: 'tempoFinal', tipo: 'numero' }, { nome: 'tempoInicial', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Aceleração média: variação da velocidade dividida pela variação do tempo.',
        },
    },
};
