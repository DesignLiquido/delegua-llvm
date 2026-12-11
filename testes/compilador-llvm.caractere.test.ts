/// <reference types="jest" />
import { descreverComClang, usarCompilacaoEExecucao } from './utilitarios/compilar-executar';

// Tipo `caractere`: um único caractere entre aspas simples (`'a'`), a função `caractere()` e `s[i]`.

descreverComClang('Compilador - caractere (execução)', () => {
    const compilarEExecutar = usarCompilacaoEExecucao('delegua-caractere-');

    it('caractere entre aspas simples se comporta como texto de uma letra', async () => {
        const linhas = await compilarEExecutar('caractere', [
            "var c = 'a'",
            'escreva(c)',
            'escreva(c + "b")',
            'var s: texto = "xyz"',
            'var d = s[1]',
            'se d == \'y\' { escreva("igual") }',
            "var k: caractere = 'z'",
            'escreva(k)',
            'funcao f(x: caractere): caractere { retorna x }',
            "escreva(f('q'))",
        ]);

        expect(linhas).toEqual(['a', 'ab', 'igual', 'z', 'q']);
    });

    it('caractere() converte texto de uma letra e rejeita os demais', async () => {
        const linhas = await compilarEExecutar('funcao-caractere', [
            'escreva(caractere("x"))',
            'tente { caractere("xy") } pegue (erro) { escreva(erro) }',
        ]);

        expect(linhas).toEqual([
            'x',
            "Não é possível converter o texto 'xy' para caractere: o texto deve ter exatamente um caractere.",
        ]);
    });

    it('caracteres são escritos entre aspas simples em vetores e tuplas', async () => {
        const linhas = await compilarEExecutar('caractere-em-vetores', [
            "var c = 'a'",
            'escreva([c, "b", \'d\'])',
            'escreva(tipo de c)',
            'var s = "xyz"',
            'escreva([s[0]], tipo de s[0])',
            'escreva([caractere("q")])',
            "escreva((1, 'w'))",
            "escreva([c + 'b'])",
            'para cada ch em "ok" { escreva(tipo de ch) }',
        ]);

        expect(linhas).toEqual([
            "['a', \"b\", 'd']",
            'caractere',
            "['x'] caractere",
            "['q']",
            "(1, 'w')",
            '["ab"]',
            'caractere',
            'caractere',
        ]);
    });
});
