/// <reference types="jest" />
import { descreverComClang, usarCompilacaoEExecucao } from './utilitarios/compilar-executar';
import { CompiladorLLVM } from '../fontes/compilador-llvm';

// Atribuições compostas (`+=`, `**=`, em elementos), múltiplas (`a, b = b, a`) e `++`/`--` em membros.

describe('Compilador - atribuições (IR)', () => {
    it('`**=` usa a exponenciação', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(['var x = 2', 'x **= 3', 'escreva(x)']);

        expect(resultado).toMatch(/@llvm\.pow|@pow/);
    });
});

descreverComClang('Compilador - atribuições (execução)', () => {
    const compilarEExecutar = usarCompilacaoEExecucao('delegua-atribuicoes-');

    it('atribuição composta com **= e em elemento de elemento', async () => {
        const linhas = await compilarEExecutar('atribuicao-composta', [
            'var x = 2',
            'x **= 3',
            'escreva(x)',
            'var d = {"a": [1, 2]}',
            'd["a"][0] += 10',
            'escreva(d["a"][0])',
            'var m = [[1, 2], [3, 4]]',
            'm[1][0] **= 2',
            'escreva(m[1][0])',
        ]);

        expect(linhas).toEqual(['8', '11', '9']);
    });

    it('atribuição múltipla é simultânea', async () => {
        const linhas = await compilarEExecutar('atribuicao-multipla', [
            'var a = 1',
            'var b = 2',
            'a, b = b, a',
            'escreva(a, b)',
            'var s = "um"',
            'var t = "dois"',
            's, t = t, s',
            'escreva(s, t)',
            'funcao troca() {',
            '    var p = 1.5',
            '    var q = 2.5',
            '    p, q = q, p',
            '    retorna p',
            '}',
            'escreva(troca())',
        ]);

        expect(linhas).toEqual(['2 1', 'dois um', '2.5']);
    });

    it('atribuição composta avalia objeto e índice uma única vez; ++ e -- em membros', async () => {
        const linhas = await compilarEExecutar('avaliacao-unica', [
            'var cont = 0',
            'funcao indice() {',
            '    cont = cont + 1',
            '    retorna 0',
            '}',
            'var v = [10]',
            'v[indice()] += 5',
            'escreva(v[0], cont)',
            'classe C { n: inteiro }',
            'var c = C()',
            'c.n++',
            'c.n += 2',
            'escreva(c.n)',
            'var w = [1]',
            'w[0]++',
            'w[0]--',
            'w[0]++',
            'escreva(w[0])',
            'funcao f(x) {',
            '    x++',
            '    retorna x',
            '}',
            'escreva(f(1), f(2.5))',
            'funcao g(x) {',
            '    var antes = x--',
            '    retorna antes',
            '}',
            'escreva(g(5))',
        ]);

        expect(linhas).toEqual(['15 1', '3', '2', '2 3.5', '5']);
    });
});
