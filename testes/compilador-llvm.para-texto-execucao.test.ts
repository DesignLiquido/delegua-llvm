/// <reference types="jest" />
import { descreverComClang, usarCompilacaoEExecucao } from './utilitarios/compilar-executar';

// Representação textual de objetos: `paraTexto()` da classe, ou a representação padrão do interpretador.

descreverComClang('Compilador - paraTexto de objetos (execução)', () => {
    const compilarEExecutar = usarCompilacaoEExecucao('delegua-para-texto-');

    it('paraTexto() de classe é usado ao escrever objetos; campo texto começa vazio', async () => {
        const linhas = await compilarEExecutar('para-texto-classe', [
            'classe P {',
            '    n: inteiro',
            '    t: texto',
            '    construtor(n) { isto.n = n }',
            '    paraTexto() { retorna "P(" + texto(isto.n) + ")" }',
            '}',
            'classe Q herda P {',
            '}',
            'escreva(P(1))',
            'escreva("${P(1)}")',
            'escreva(Q(2))',
            'escreva([P(3), P(4)])',
            'escreva("[" + P(5).t + "]")',
        ]);

        expect(linhas).toEqual(['P(1)', 'P(1)', 'P(2)', '[P(3), P(4)]', '[]']);
    });

    it('objeto sem paraTexto() é escrito como no interpretador', async () => {
        const linhas = await compilarEExecutar('objeto-sem-para-texto', [
            'classe A {',
            '    x: inteiro',
            '    construtor() { isto.x = 1 }',
            '    f() { retorna 1 }',
            '}',
            'classe B herda A {',
            '    y: texto',
            '    g() { retorna 2 }',
            '}',
            'escreva(A())',
            'escreva(B())',
            'escreva("${A()}")',
        ]);

        expect(linhas).toEqual([
            '<[ A métodos=[construtor, f] propriedades=[x] ]>',
            '<[ B métodos=[g] propriedades=[x, y] ]>',
            '<[ A métodos=[construtor, f] propriedades=[x] ]>',
        ]);
    });
});
