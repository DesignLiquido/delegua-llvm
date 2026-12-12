/// <reference types="jest" />
import { descreverComClang, usarCompilacaoEExecucao } from './utilitarios/compilar-executar';

// Declarações `var`/`const` com tipo anotado: conferência do tipo do inicializador (Delégua 1.30.1,
// issue #1546) e declarações sem inicializador.

descreverComClang('Compilador - declarações tipadas (execução)', () => {
    const compilarEExecutar = usarCompilacaoEExecucao('delegua-declaracoes-tipadas-');

    it('inicializador de tipo escalar compatível, nulo ou qualquer é aceito', async () => {
        const linhas = await compilarEExecutar('declaracoes-tipadas-compativeis', [
            'var i: inteiro = 2.7',
            'var r: real = 3',
            'const l: longo = 4',
            'var q: qualquer = "a"',
            "var t: texto = 'z'",
            'var c: caractere = "c"',
            'classe P { }',
            'var p: P = P()',
            'var semValor: texto',
            'escreva(i, r, l, q, t, c, semValor)',
        ]);

        expect(linhas).toEqual(['2 3 4 a z c nulo']);
    });

    it('inicializador certamente incompatível lança a exceção do núcleo', async () => {
        const casos = [
            'var a: inteiro = "a"',
            'const b: inteiro = "b"',
            'var c: real = "3.5"',
            'var d: lógico = 1',
            'const e1: texto = verdadeiro',
            'var f: inteiro = [1, 2]',
            'var g: texto = {"a": 1}',
            'var h: inteiro = P()',
            "var k: inteiro = 'k'",
            'var m: caractere = "mn"',
        ];
        const linhas = await compilarEExecutar('declaracoes-tipadas-incompativeis', [
            'classe P { }',
            ...casos.map((caso) => `tente { ${caso} } pegue (erro) { escreva(erro) }`),
        ]);

        expect(linhas).toEqual([
            "Variável 'a' é do tipo 'inteiro' e não pode receber um valor do tipo 'texto'.",
            "Constante 'b' é do tipo 'inteiro' e não pode receber um valor do tipo 'texto'.",
            "Variável 'c' é do tipo 'real' e não pode receber um valor do tipo 'texto'.",
            "Variável 'd' é do tipo 'lógico' e não pode receber um valor do tipo 'número'.",
            "Constante 'e1' é do tipo 'texto' e não pode receber um valor do tipo 'lógico'.",
            "Variável 'f' é do tipo 'inteiro' e não pode receber um valor do tipo 'vetor'.",
            "Variável 'g' é do tipo 'texto' e não pode receber um valor do tipo 'dicionário'.",
            "Variável 'h' é do tipo 'inteiro' e não pode receber um valor do tipo 'P'.",
            "Variável 'k' é do tipo 'inteiro' e não pode receber um valor do tipo 'caractere'.",
            "Variável 'm' é do tipo 'caractere' e não pode receber um valor do tipo 'texto'.",
        ]);
    });

    it('declarações sem inicializador valem nulo e aceitam valores depois', async () => {
        const linhas = await compilarEExecutar('declaracoes-sem-inicializador', [
            'var b: texto',
            'var c: qualquer',
            'var d: inteiro[]',
            'classe P { x: inteiro }',
            'var p: P',
            'escreva(b, c, d, p)',
            'b = "oi"',
            'd = [1, 2]',
            'p = P()',
            'c = 3',
            'escreva(b, c, d, p.x)',
        ]);

        expect(linhas).toEqual(['nulo nulo nulo nulo', 'oi 3 [1, 2] 0']);
    });

    it('encontrarUltimo/encontrarÚltimo respeitam o índice final, como lastIndexOf', async () => {
        const linhas = await compilarEExecutar('encontrar-ultimo', [
            'var s: texto = "olá mundo olá"',
            'escreva(s.encontrarÚltimo("olá", 9), s.encontrarUltimo("olá", 10), s.encontrarUltimo("olá", -3))',
            'escreva(s.encontrarUltimo("", 4), s.encontrarUltimo("olá", 100), s.encontrarUltimo("x"))',
            'escreva(s.comecaCom("olá"), s.começaCom("mundo"))',
        ]);

        expect(linhas).toEqual(['0 10 0', '4 10 -1', 'verdadeiro falso']);
    });
});
