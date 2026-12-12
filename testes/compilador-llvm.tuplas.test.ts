/// <reference types="jest" />
import { descreverComClang, usarCompilacaoEExecucao } from './utilitarios/compilar-executar';

// Tuplas: `(1, "a", 3)`, leitura por índice, `primeiro`...`décimo`, imutabilidade.

descreverComClang('Compilador - tuplas (execução)', () => {
    const compilarEExecutar = usarCompilacaoEExecucao('delegua-tuplas-');

    it('tuplas: leitura, primeiro...décimo, escrita entre parênteses e imutabilidade', async () => {
        const linhas = await compilarEExecutar('tuplas', [
            'var t = (1, "a", (2, 3))',
            'escreva(t)',
            'escreva(t[1], t.primeiro, t.tamanho())',
            'escreva(tipo de t)',
            'para cada x em (4, 5) { escreva(x) }',
            'funcao f(x) { retorna x.segundo }',
            'escreva(f(("p", "q")))',
            'var u: tupla = (7, 8)',
            'escreva(u.primeiro + u.segundo)',
            'tente { t[0] = 5 } pegue (erro) { escreva(erro) }',
            'tente { escreva(t.quarto) } pegue (erro) { escreva(erro) }',
        ]);

        expect(linhas).toEqual([
            '(1, "a", (2, 3))',
            'a 1 3',
            'tupla',
            '4',
            '5',
            'q',
            '15',
            'Não é possível modificar uma tupla. As tuplas são estruturas de dados imutáveis.',
            "A tupla possui 3 elementos e não tem o elemento 'quarto'.",
        ]);
    });

    it('paraTexto() de tuplas; [(...)] é tupla, e [(...), (...)] é vetor de tuplas', async () => {
        const linhas = await compilarEExecutar('tuplas-para-texto', [
            'var t = (1, "a")',
            'escreva(t.paraTexto())',
            'var d = [(1, "a", verdadeiro)]',
            'escreva(d.paraTexto(), d.segundo, tipo de d)',
            'var q: qualquer = t',
            'escreva(q.paraTexto())',
            'escreva([(1, 2), (3, 4)])',
            'escreva([(1, 2),])',
            'escreva([(1 + 2)])',
        ]);

        expect(linhas).toEqual([
            '(1, "a")',
            '(1, "a", verdadeiro) a tupla',
            '(1, "a")',
            '[(1, 2), (3, 4)]',
            '[(1, 2)]',
            '[3]',
        ]);
    });
});
