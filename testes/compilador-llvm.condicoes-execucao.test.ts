/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Precisa do clang para ligar o executável (o ambiente de testes de unidade pode não ter).
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('Condições - execução', () => {
    jest.setTimeout(120000);

    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-condicoes-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    const executar = (nome: string, linhas: string[]): string[] => {
        const fonte = path.join(diretorio, `${nome}.delegua`);
        const programa = path.join(diretorio, process.platform === 'win32' ? `${nome}.exe` : nome);
        fs.writeFileSync(fonte, linhas.join('\n'));
        const raiz = path.resolve(__dirname, '..');
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', programa],
            { cwd: raiz, stdio: 'pipe' }
        );
        const saida = execFileSync(programa, {
            encoding: 'utf-8',
            cwd: diretorio,
            env: { ...process.env, DELEGUA_ARC_DEPURACAO: 'estrito' },
        });
        return saida.trim().split(/\r?\n/);
    };

    // O avaliador sintático não conhece o tipo destas variáveis; o compilador, sim.
    it('variáveis sem tipo com resultados inteiro e lógico de módulos', () => {
        const saida = executar('modulos', [
            'var arquivos = importar("arquivos")',
            'var memoria = importar("memoria")',
            'var sim = arquivos.eDiretorio(".")',
            'var nenhum = arquivos.eDiretorio("nao-existe")',
            'var existe = arquivos.existe(".")',
            'se sim { escreva("se sim") }',
            'se nenhum { escreva("errado") } senao { escreva("se não") }',
            'se existe { escreva("existe") }',
            'se nao nenhum { escreva("nao nenhum") }',
            'se nao sim { escreva("errado") }',
            'se nao existe { escreva("errado") }',
            'escreva(nao sim)',
            'escreva(sim ? "ternário sim" : "errado")',
            'escreva(nenhum ? "errado" : "ternário não")',
            'var tamanho = memoria.tamanhoPonteiro()',
            'escreva(-tamanho)',
            'var contador = memoria.tamanhoPonteiro()',
            'contador++',
            'escreva(contador)',
            'contador--',
            'contador--',
            'escreva(contador)',
            'var repete = memoria.tamanhoPonteiro()',
            'enquanto repete { escreva("enquanto")',
            '    repete = 0 }',
            'repete = 1',
            'para (var i = 0; repete; i = i + 1) { escreva("para")',
            '    repete = 0 }',
            'fazer { escreva("fazer") } enquanto nenhum',
            'funcao f(): texto {',
            '    var local = arquivos.eDiretorio(".")',
            '    se local { retorna "função" }',
            '    retorna "errado"',
            '}',
            'escreva(f())',
        ]);
        expect(saida).toEqual([
            'se sim', 'se não', 'existe', 'nao nenhum', 'falso', 'ternário sim', 'ternário não', '-8', '9', '7',
            'enquanto', 'para', 'fazer', 'função',
        ]);
    });

    it('veracidade de números, textos e qualquer em todas as condições', () => {
        const saida = executar('veracidade', [
            'var n: inteiro = 2',
            'enquanto n { escreva(n)',
            '    n = n - 1 }',
            'var real: número = 0.5',
            'para (var k = 0; real; real = real - 0.5) { escreva("real") }',
            'fazer { escreva("uma vez") } enquanto n',
            'escreva(n ? "errado" : "zero")',
            'funcao veracidade(x) { retorna x ? "verdadeiro" : "falso" }',
            'escreva(veracidade(0))',
            'escreva(veracidade(3))',
            'escreva(veracidade(""))',
            'escreva(veracidade("a"))',
            'escreva(veracidade(nulo))',
        ]);
        expect(saida).toEqual(['2', '1', 'real', 'uma vez', 'zero', 'falso', 'verdadeiro', 'falso', 'verdadeiro', 'falso']);
    });
});
