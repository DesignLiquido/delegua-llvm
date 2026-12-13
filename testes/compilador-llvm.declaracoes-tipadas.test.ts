/// <reference types="jest" />
import { CompiladorLLVM } from '../fontes/compilador-llvm';
import { ErroCompilador } from '../fontes/erros/erro-compilador';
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

    it('inicializador incompatível é rejeitado pelo analisador semântico (issue #1555)', async () => {
        const casos: Array<[string[], string]> = [
            [['var a: inteiro = "a"'], "Erro semântico: Variável 'a' é do tipo 'inteiro' e não pode receber um valor do tipo 'texto'."],
            [['const b: inteiro = "b"'], "Erro semântico: Constante 'b' é do tipo 'inteiro' e não pode receber um valor do tipo 'texto'."],
            [['var c: real = "3.5"'], "Erro semântico: Variável 'c' é do tipo 'real' e não pode receber um valor do tipo 'texto'."],
            [['var d: lógico = 1'], "Erro semântico: Variável 'd' é do tipo 'lógico' e não pode receber um valor do tipo 'número'."],
            [['const e1: texto = verdadeiro'], "Erro semântico: Constante 'e1' é do tipo 'texto' e não pode receber um valor do tipo 'lógico'."],
            [['var f: inteiro = [1, 2]'], "Erro semântico: Variável 'f' é do tipo 'inteiro' e não pode receber um valor do tipo 'número[]'."],
            [['var g: texto = {"a": 1}'], "Erro semântico: Variável 'g' é do tipo 'texto' e não pode receber um valor do tipo 'dicionário'."],
            [['classe P { }', 'var h: inteiro = P()'], "Erro semântico: Variável 'h' é do tipo 'inteiro' e não pode receber um valor do tipo 'P'."],
            [["var k: inteiro = 'k'"], "Erro semântico: Variável 'k' é do tipo 'inteiro' e não pode receber um valor do tipo 'caractere'."],
            [['var m: caractere = "mn"'], "Erro semântico: Variável 'm' é do tipo 'caractere' e não pode receber um valor do tipo 'texto'."],
        ];

        for (const [codigo, mensagemEsperada] of casos) {
            const compilador = new CompiladorLLVM();
            await expect(compilador.compilar(codigo)).rejects.toThrow(ErroCompilador);
            await expect(compilador.compilar(codigo)).rejects.toThrow(mensagemEsperada);
        }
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
