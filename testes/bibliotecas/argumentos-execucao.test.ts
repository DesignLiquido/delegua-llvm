/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Compila e executa um programa que escreve os argumentos recebidos. No Windows, eles são
// lidos em UTF-16 (CommandLineToArgvW) e convertidos para UTF-8, independentemente da
// página de código ANSI do sistema; no Linux, de /proc/self/cmdline.
// Precisa do clang para ligar o executável (o ambiente de testes de unidade pode não ter).
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang && (process.platform === 'win32' || process.platform === 'linux') ? describe : describe.skip;

descrever('Biblioteca argumentos - execução', () => {
    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-argumentos-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    it('recebe argumentos em UTF-8, com espaços, aspas e vazios', async () => {
        const fonte = path.join(diretorio, 'argumentos.delegua');
        fs.writeFileSync(
            fonte,
            [
                'var argumentos = importar("argumentos")',
                'var total: inteiro = argumentos.quantidadeArgumentos()',
                'escreva(texto(total))',
                'para (var i = 0; i < total; i = i + 1) {',
                '    var argumento: texto = argumentos.argumento(i)',
                '    escreva("[" + argumento + "] " + texto(argumento.tamanho()))',
                '}',
            ].join('\n')
        );

        const raiz = path.resolve(__dirname, '..', '..');
        execFileSync(process.execPath, [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte], {
            cwd: raiz,
            stdio: 'pipe',
        });
        const executavel = path.join(diretorio, process.platform === 'win32' ? 'argumentos.exe' : 'argumentos');
        const longo = 'x'.repeat(10000);
        const entradas = ['matemática', 'ação com espaço', '日本語', 'aspas "internas"', '', longo];
        const saida = await new Promise<string>((resolver, rejeitar) =>
            execFile(executavel, entradas, { encoding: 'utf-8' }, (erro, stdout) => (erro ? rejeitar(erro) : resolver(stdout)))
        );
        const linhas = saida.split(/\r?\n/).filter((linha) => linha !== '');

        expect(linhas[0]).toBe(String(entradas.length));
        entradas.forEach((entrada, indice) => {
            // tamanho() conta caracteres (pontos de código), não bytes UTF-8.
            expect(linhas[indice + 1]).toBe(`[${entrada}] ${Array.from(entrada).length}`);
        });
    }, 300000);

    it('valores do módulo e opções da linha de comando, como na realização node', async () => {
        const fonte = path.join(diretorio, 'opcoes.delegua');
        fs.writeFileSync(
            fonte,
            [
                'importar tudo como argumentos de "argumentos"',
                'escreva(argumentos.quantidade, argumentos.argumentos)',
                'escreva(argumentos.argumentosNomeados)',
                'funcao opcao(nome, padraoOpcao) {',
                '    se argumentos.temArgumento(nome) { retorna argumentos.obterArgumento(nome, padraoOpcao) }',
                '    retorna padraoOpcao',
                '}',
                'escreva(opcao("porta", 80), opcao("x", "p"), opcao("v", falso), opcao("falta", 9.5))',
                'escreva(argumentos.obterArgumento("nada", 5), argumentos.obterArgumento("nada"))',
            ].join('\n')
        );
        const raiz = path.resolve(__dirname, '..', '..');
        execFileSync(process.execPath, [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte], {
            cwd: raiz,
            stdio: 'pipe',
        });
        const executavel = path.join(diretorio, process.platform === 'win32' ? 'opcoes.exe' : 'opcoes');
        const executar = (entradas: string[]) =>
            execFileSync(executavel, entradas, { encoding: 'utf-8' }).trim().split(/\r?\n/);

        expect(executar(['--porta', '8080', '--x=a=b', 'arquivo', '-v', '-n', 'ã'])).toEqual([
            '7 ["--porta", "8080", "--x=a=b", "arquivo", "-v", "-n", "ã"]',
            '{porta: 8080, x: a=b, v: verdadeiro, n: ã}',
            '8080 a=b verdadeiro 9.5',
            '5 nulo',
        ]);
        expect(executar([])).toEqual(['0 []', '{}', '80 p falso 9.5', '5 nulo']);
    }, 300000);
});
