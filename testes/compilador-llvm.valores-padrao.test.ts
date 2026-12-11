/// <reference types="jest" />
import { descreverComClang, usarCompilacaoEExecucao } from './utilitarios/compilar-executar';

// Valores padrão de parâmetros, que podem usar os parâmetros anteriores.

descreverComClang('Compilador - valores padrão de parâmetros (execução)', () => {
    const compilarEExecutar = usarCompilacaoEExecucao('delegua-valores-padrao-');

    it('valor padrão de parâmetro usa parâmetros anteriores', async () => {
        const linhas = await compilarEExecutar('valor-padrao', [
            'funcao f(a, b = a * 2, c = a + b) { retorna a + b + c }',
            'escreva(f(3))',
            'escreva(f(3, 1))',
            'funcao g(n: inteiro, m: inteiro = n + 1): inteiro { retorna n * m }',
            'escreva(g(4))',
            'classe P {',
            '    soma(x, y = x * 10) { retorna x + y }',
            '}',
            'var p = P()',
            'escreva(p.soma(2))',
        ]);

        expect(linhas).toEqual(['18', '8', '20', '22']);
    });

    it('valores padrão em construtores e em chamadas sem tipo enxergam parâmetros anteriores', async () => {
        const linhas = await compilarEExecutar('valor-padrao-construtor', [
            'classe R {',
            '    a: inteiro',
            '    b: inteiro',
            '    construtor(a, b = a + 1) {',
            '        isto.a = a',
            '        isto.b = b',
            '    }',
            '    escala(f, g = f * 2) { retorna (isto.a + isto.b) * g }',
            '}',
            'var r = R(1)',
            'escreva(r.a, r.b)',
            'funcao usar(o) { retorna o.escala(1) }',
            'escreva(usar(r))',
        ]);

        expect(linhas).toEqual(['1 2', '6']);
    });
});
