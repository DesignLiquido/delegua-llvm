/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Precisa do clang para ligar o executável (o ambiente de testes de unidade pode não ter).
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

// ARC em modo estrito: o programa falha se algo vazar.
descrever('Ternário e para - execução', () => {
    jest.setTimeout(120000);

    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-ternario-'));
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
            env: { ...process.env, DELEGUA_ARC_DEPURACAO: 'estrito' },
        });
        return saida.trim().split(/\r?\n/);
    };

    it('variáveis nos ramos', () => {
        const saida = executar('variaveis', [
            'var sim = verdadeiro',
            'var nao1 = falso',
            'var a = "x"',
            'var b = "y"',
            'escreva(sim ? a : b)',
            'escreva(nao1 ? a : b)',
            'var i: inteiro = 1',
            'var j: inteiro = 2',
            'var k = nao1 ? i : j',
            'escreva(k + 1)',
            'var r: número = 2.5',
            'var m = nao1 ? i : r',
            'escreva(m * 2)',
            'var l1 = nao1 ? sim : nao1',
            'se l1 { escreva("errado") } senao { escreva("lógico") }',
            'escreva(nao1 ? "literal" : b)',
            'escreva((nao1 ? "a" : "b") + "c")',
            'escreva(1 + (sim ? i : j))',
        ]);
        expect(saida).toEqual(['x', 'y', '3', '5', 'lógico', 'y', 'bc', '2']);
    });

    it('só o ramo escolhido é avaliado', () => {
        const saida = executar('ramos', [
            'funcao f(): texto {',
            '    escreva("f")',
            '    retorna "a"',
            '}',
            'funcao g(): texto {',
            '    escreva("g")',
            '    retorna "b"',
            '}',
            'var c = falso',
            'escreva(c ? f() : g())',
            'escreva(verdadeiro ? f() : g())',
            'var v: inteiro[] = [1]',
            'var indice = 5',
            'escreva(indice < v.tamanho() ? v[indice] : -1)',
            'funcao fatorial(n: inteiro): inteiro { retorna n <= 1 ? 1 : n * fatorial(n - 1) }',
            'escreva(fatorial(5))',
            'funcao p() { escreva("p") }',
            'funcao q() { escreva("q") }',
            'c ? p() : q()',
        ]);
        expect(saida).toEqual(['g', 'b', 'f', 'a', '-1', '120', 'q']);
    });

    it('textos, vetores, dicionários, objetos e nulo', () => {
        const saida = executar('ponteiros', [
            'classe Animal {',
            '    nome: texto',
            '    construtor(nome: texto) { isto.nome = nome }',
            '    som(): texto { retorna isto.nome + " animal" }',
            '}',
            'classe Gato herda Animal {',
            '    som(): texto { retorna isto.nome + " mia" }',
            '}',
            'classe Cao herda Animal {',
            '    som(): texto { retorna isto.nome + " late" }',
            '}',
            'funcao animal(gato: lógico): Animal {',
            '    var bicho = gato ? Gato("g" + "1") : Cao("c" + "1")',
            '    retorna bicho',
            '}',
            'escreva(animal(verdadeiro).som())',
            'escreva(animal(falso).som())',
            'var c = falso',
            'var nomes: texto[] = ["a", "b"]',
            'var escolhidos = c ? [] : nomes',
            'escreva(escolhidos.tamanho())',
            'var outros = verdadeiro ? nomes : []',
            'outros.adicionar("c" + "d")',
            'escreva(nomes.juntar(","))',
            'var d1 = {"k": "d1"}',
            'var d2 = {"k": "d2"}',
            'var d = c ? d1 : d2',
            'escreva(d["k"])',
            'funcao talvez(tem: lógico): texto { retorna tem ? "t" + "em" : nulo }',
            'escreva(talvez(verdadeiro))',
            'escreva(talvez(falso) == nulo)',
            'var o1 = Animal("o1")',
            'var o2 = Animal("o2")',
            'var o = c ? o1 : o2',
            'escreva(o.nome)',
            'o = verdadeiro ? o1 : o2',
            'escreva(o.nome)',
        ]);
        expect(saida).toEqual([
            'g1 mia', 'c1 late', '2', 'a,b,cd', 'd2', 'tem', 'verdadeiro', 'o2', 'o1',
        ]);
    });

    it('tipos diferentes e qualquer', () => {
        const saida = executar('qualquer', [
            'funcao f(c) { retorna c ? 1 : "um" }',
            'escreva(f(verdadeiro))',
            'escreva(f(falso))',
            'funcao g(c, x) {',
            '    var y = c ? x : 10',
            '    retorna y',
            '}',
            'escreva(g(verdadeiro, "x" + "y"))',
            'escreva(g(falso, 1))',
            'funcao h(c): inteiro { retorna c ? 3 : 4 }',
            'escreva(h(falso))',
            'funcao n(c: lógico): número { retorna c ? 1 : 2.5 }',
            'escreva(n(falso))',
            'var c = falso',
            'var misto = c ? "texto" : verdadeiro',
            'escreva(misto)',
            'escreva(c ? nulo : nulo)',
            'var z = 7',
            'escreva(z > 5 ? z > 6 ? "maior" : "seis" : "menor")',
            'escreva([c ? "a" : "b", c ? "c" : "d"].juntar("-"))',
        ]);
        expect(saida).toEqual(['1', 'um', 'xy', '10', '4', '2.5', 'verdadeiro', 'nulo', 'maior', 'b-d']);
    });

    it('temporários em laços não vazam nem são liberados cedo', () => {
        const saida = executar('lacos', [
            'funcao rotulo(i: inteiro): texto { retorna i % 2 == 0 ? "p" + texto(i) : "i" + texto(i) }',
            'var total = ""',
            'para (var i: inteiro = 0; i < 2000; i = i + 1) {',
            '    var t = i % 3 == 0 ? rotulo(i) : "-" + rotulo(i)',
            '    total = t.tamanho() > 2 ? t : total',
            '}',
            'escreva(total)',
        ]);
        expect(saida).toEqual(['-i1999']);
    });

    it('para sem inicializador, condição ou incremento', () => {
        const saida = executar('para', [
            'var i = 0',
            'para (; i < 2; i = i + 1) { escreva(i) }',
            'para (; i < 4; ) {',
            '    escreva(i)',
            '    i = i + 1',
            '}',
            'para (;;) {',
            '    i = i + 1',
            '    se i == 6 { continua }',
            '    se i > 7 { sustar }',
            '    escreva(i)',
            '}',
            'funcao f(): inteiro {',
            '    para (var k = 0;; k = k + 1) { se k == 3 { retorna 33 } }',
            '    retorna 0',
            '}',
            'escreva(f())',
        ]);
        expect(saida).toEqual(['0', '1', '2', '3', '5', '7', '33']);
    });
});
