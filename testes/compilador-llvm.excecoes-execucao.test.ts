/// <reference types="jest" />
import { descreverComClang, usarCompilacaoEExecucao } from './utilitarios/compilar-executar';

// `falhar` e `pegue` em execução.

descreverComClang('Compilador - exceções (execução)', () => {
    const compilarEExecutar = usarCompilacaoEExecucao('delegua-excecoes-');

    it('falhar com objeto de classe que não herda de Excecao', async () => {
        const linhas = await compilarEExecutar('falhar-objeto', [
            'classe Erro {',
            '    codigo: inteiro',
            '    construtor(c) { isto.codigo = c }',
            '}',
            'classe Erro2 {',
            '    codigo: inteiro',
            '    construtor(c) { isto.codigo = c }',
            '    paraTexto() { retorna "E" + texto(isto.codigo) }',
            '}',
            'tente { falhar Erro(3) } pegue (erro) { escreva(erro.codigo) }',
            'tente { falhar Erro(4) } pegue (erro) { escreva(erro) }',
            'tente { falhar Erro2(5) } pegue (erro) { escreva(erro) }',
            'tente { falhar "x" } pegue (erro) { escreva(erro, erro.mensagem) }',
        ]);

        expect(linhas).toEqual(['3', '<[ Erro métodos=[construtor] propriedades=[codigo] ]>', 'E5', 'x x']);
    });
});
