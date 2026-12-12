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

    it('caractere passado a parâmetro texto vira texto; parâmetro caractere ou sem tipo o mantém', async () => {
        const linhas = await compilarEExecutar('caractere-parametro-texto', [
            'funcao f(t: texto) {',
            '    escreva(tipo de t, [t])',
            '    retorna t',
            '}',
            "escreva(tipo de f('a'))",
            "var c = 'b'",
            'f(c)',
            'escreva(tipo de c)',
            "funcao semTipo(x) { escreva(tipo de x) }",
            "semTipo('z')",
            "funcao comCaractere(x: caractere) { escreva(tipo de x) }",
            "comCaractere('y')",
            'classe K {',
            '    metodo(t: texto) { escreva(tipo de t) }',
            '}',
            "K().metodo('q')",
            "funcao comPadrao(t: texto = 'd') { escreva(tipo de t) }",
            'comPadrao()',
            'var anonima = funcao(t: texto) { retorna funcao() { retorna tipo de t } }',
            "escreva(anonima('e')())",
        ]);

        expect(linhas).toEqual([
            'texto ["a"]',
            'texto',
            'texto ["b"]',
            'caractere',
            'caractere',
            'caractere',
            'texto',
            'texto',
            'texto',
        ]);
    });

    it('caractere guardado em variável, constante ou retorno anotados texto vira texto', async () => {
        const linhas = await compilarEExecutar('caractere-variavel-retorno-texto', [
            "var v: texto = 'a'",
            'escreva(tipo de v, [v])',
            "var semTipo = 'a'",
            "semTipo = 'c'",
            'escreva(tipo de semTipo)',
            'var w: texto = "x"',
            "w = 'b'",
            'escreva(tipo de w)',
            "var k: caractere = 'k'",
            'escreva(tipo de k)',
            "const ct: texto = 'z'",
            'escreva(tipo de ct)',
            "funcao f(): texto { retorna 'c' }",
            'escreva(tipo de f())',
            "funcao g() { retorna 'c' }",
            'escreva(tipo de g())',
            "funcao h(): caractere { retorna 'h' }",
            'escreva(tipo de h())',
            'funcao comTente(c): texto {',
            '    tente { retorna c } finalmente { escreva("fim") }',
            '}',
            "escreva(tipo de comTente('t'))",
            'classe K {',
            "    nome(): texto { retorna 'n' }",
            '}',
            'escreva(tipo de K().nome())',
            "var anonima = funcao(): texto { retorna 'e' }",
            'escreva(tipo de anonima())',
            'funcao local() {',
            "    var x: texto = 'l'",
            "    x = 'm'",
            '    escreva(tipo de x)',
            '}',
            'local()',
        ]);

        expect(linhas).toEqual([
            'texto ["a"]',
            'caractere',
            'texto',
            'caractere',
            'texto',
            'texto',
            'caractere',
            'caractere',
            'fim',
            'texto',
            'texto',
            'texto',
            'texto',
        ]);
    });
});
