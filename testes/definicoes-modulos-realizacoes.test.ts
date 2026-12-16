import * as fs from 'fs';

import { compararRealizacoes } from '../fontes/definicoes-modulos/comparacao';
import { gerarDefinicoesModulosJson } from '../fontes/definicoes-modulos/publicacao';

/**
 * Módulos embutidos do llvm e do node devem ter interfaces idênticas: mesmos módulos, membros,
 * nomes e tipos de argumentos e tipos de retorno (a documentação pode diferir).
 *
 * As definições do node vêm de `@designliquido/delegua-node/definicoes-modulos.json` (dependência
 * de desenvolvimento) ou, se `DELEGUA_NODE_DEFINICOES_MODULOS` estiver definida, do arquivo que ela
 * indica (ex.: `../delegua-node/definicoes-modulos.json`). Sem nenhum dos dois, o teste é ignorado.
 *
 * As listas abaixo são o inventário das diferenças atuais. O teste falha quando surge uma nova e
 * também quando uma listada deixa de existir: adicionar ou remover uma diferença é uma escolha
 * consciente, registrada aqui.
 */

/** Módulos que só o llvm tem (`biblioteca` é exclusivo de bibliotecas nativas; no node, `dados` e `http` não publicam `delegua-modulo`). */
const MODULOS_SO_LLVM = ['biblioteca', 'dados', 'http'];

/** Módulos que só o node tem. */
const MODULOS_SO_NODE = ['brasil', 'entidades', 'imagens', 'yaml'];

/** Diferenças conhecidas em módulos que as duas realizações têm. */
const DIVERGENCIAS_CONHECIDAS = [
    'arquivos: só node: éArquivo, éDiretório',
    'criptografia: só node: gerarParChavesRsa, gerarParChavesRsaAssinatura, gerarSalt',
    'csv: só node: vetorDicionariosParaCsv',
    'estatistica: só llvm: covariancia',
    'estatistica: só node: covar, moda',
    'fisica: só node: mrufh, mruv',
    'matematica: só node: absoluto, aleatorio, arredondar, arredondarParaCima, comprimentoVetor, cossenoHiperbolico, ehImpar, ehPar, fatorial, fun1, fun1R, fun2, fun2R, gerarPontosAbscissa, linspace, logaritmoBase10, logaritmoBase2, numeroOcorrencias, pontoMedio, pontosAleatorios, produto, raizCubica, senoHiperbolico, sinal, somaElementosMatriz, somatorio, tangenteHiperbolica',
    'processo: só llvm: lerTecla',
    'tempo: só node: agora, ano, carimboDeTempoUnixParaData, dia, diaDaSemana, diferencaEmDias, formatarData, horas, mes, milissegundos, minutos, nomeDiaDaSemana, segundos, semanaDoAno, tempo, textoIso8601ParaData, textoParaData',
];

function lerDefinicoesNode(): unknown | undefined {
    const caminhoInformado = process.env.DELEGUA_NODE_DEFINICOES_MODULOS;
    if (caminhoInformado) {
        return JSON.parse(fs.readFileSync(caminhoInformado, 'utf-8'));
    }
    try {
        return JSON.parse(fs.readFileSync(require.resolve('@designliquido/delegua-node/definicoes-modulos.json'), 'utf-8'));
    } catch {
        return undefined;
    }
}

const definicoesNode = lerDefinicoesNode();
const descrever = definicoesNode ? describe : describe.skip;

descrever('Interfaces idênticas entre as realizações llvm e node', () => {
    // O corpo de `describe.skip` também é executado: a comparação só acontece nos testes.
    const comparar = () =>
        compararRealizacoes('llvm', JSON.parse(gerarDefinicoesModulosJson()), 'node', definicoesNode as any);

    it('módulos de uma realização só', () => {
        const resultado = comparar();
        expect(resultado.modulosSoPrimeira).toEqual(MODULOS_SO_LLVM);
        expect(resultado.modulosSoSegunda).toEqual(MODULOS_SO_NODE);
    });

    it('membros e assinaturas dos módulos comuns', () => {
        expect(comparar().divergencias).toEqual(DIVERGENCIAS_CONHECIDAS);
    });
});

describe('compararRealizacoes', () => {
    const membro = (tipoRetorno: string, ...argumentos: [string, string][]) => ({
        argumentos: argumentos.map(([nome, tipo]) => ({ nome, tipo })),
        tipoRetorno,
    });

    it('aponta módulos, membros e assinaturas diferentes', () => {
        const resultado = compararRealizacoes(
            'a',
            {
                modulos: {
                    comum: { membros: { igual: membro('texto', ['x', 'texto']), diferente: membro('inteiro'), soA: membro('vazio') } },
                    soA: { membros: {} },
                },
            },
            'b',
            {
                modulos: {
                    comum: { membros: { igual: membro('texto', ['x', 'texto']), diferente: membro('número'), soB: membro('vazio') } },
                    soB: { membros: {} },
                },
            }
        );
        expect(resultado).toEqual({
            modulosSoPrimeira: ['soA'],
            modulosSoSegunda: ['soB'],
            divergencias: ['comum: só a: soA', 'comum: só b: soB', 'comum.diferente: a (): inteiro ≠ b (): número'],
        });
    });
});
