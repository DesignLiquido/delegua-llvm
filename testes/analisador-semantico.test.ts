/// <reference types="jest" />
import { CompiladorLLVM } from '../fontes/compilador-llvm';
import { ErroCompilador } from '../fontes/erros/erro-compilador';

describe('Analisador Semântico (Fase 1)', () => {
    it('deve rejeitar comparação de igualdade entre lógico e número/inteiro (arquivos.eArquivo == 0)', async () => {
        const compilador = new CompiladorLLVM();

        await expect(
            compilador.compilar([
                'var arq = importar("arquivos")',
                'se arq.eArquivo("teste.txt") == 0 {',
                '    escreva("não é arquivo")',
                '}',
            ])
        ).rejects.toThrow("Erro semântico: Comparação '==' inválida entre 'lógico' e 'número'.");
    });

    it('deve rejeitar comparação de diferença entre lógico e número (arquivos.eDiretorio != 0)', async () => {
        const compilador = new CompiladorLLVM();

        let erroCapturado: unknown;
        try {
            await compilador.compilar([
                'var arq = importar("arquivos")',
                'var ehDir: lógico = arq.eDiretorio(".") != 0',
            ]);
        } catch (erro) {
            erroCapturado = erro;
        }

        expect(erroCapturado).toBeInstanceOf(ErroCompilador);
        expect((erroCapturado as ErroCompilador).message).toContain("Comparação '!=' inválida entre 'lógico' e 'número'.");
        expect((erroCapturado as ErroCompilador).linha).toBe(2);
    });

    it('deve rejeitar comparação de ordem envolvendo lógico', async () => {
        const compilador = new CompiladorLLVM();

        await expect(
            compilador.compilar([
                'var a: lógico = verdadeiro',
                'se a < 1 {',
                '    escreva("inválido")',
                '}',
            ])
        ).rejects.toThrow("Erro semântico: Comparação '<' inválida entre 'lógico' e 'número'.");
    });

    it('deve rejeitar operação aritmética inválida com lógico ou texto', async () => {
        const compilador = new CompiladorLLVM();

        await expect(
            compilador.compilar(['var x = verdadeiro + 1'])
        ).rejects.toThrow("Erro semântico: Operação '+' inválida entre 'lógico' e 'número'.");

        await expect(
            compilador.compilar(['var y = "abc" - 1'])
        ).rejects.toThrow("Erro semântico: Operação '-' inválida entre 'texto' e 'número'.");
    });

    it('deve rejeitar função inexistente em módulo nativo', async () => {
        const compilador = new CompiladorLLVM();

        await expect(
            compilador.compilar([
                'var arq = importar("arquivos")',
                'arq.funcaoInexistente("a")',
            ])
        ).rejects.toThrow("Erro semântico: Função 'funcaoInexistente' não encontrada no módulo 'arquivos'.");
    });

    it('deve rejeitar excesso ou tipo de argumento inválido em módulo nativo', async () => {
        const compilador = new CompiladorLLVM();

        await expect(
            compilador.compilar([
                'var arq = importar("arquivos")',
                'arq.eArquivo("a", "b")',
            ])
        ).rejects.toThrow("Erro semântico: Função 'arquivos.eArquivo' espera no máximo 1 argumento(s), mas recebeu 2.");

        await expect(
            compilador.compilar([
                'var arq = importar("arquivos")',
                'arq.eArquivo(123)',
            ])
        ).rejects.toThrow("Erro semântico: Argumento 1 de 'arquivos.eArquivo' espera 'texto', mas recebeu 'número'.");
    });

    it('deve rejeitar uso de expressão do tipo vazio como valor', async () => {
        const compilador = new CompiladorLLVM();

        await expect(
            compilador.compilar([
                'funcao nada(): vazio {}',
                'var x = nada()',
            ])
        ).rejects.toThrow("Erro semântico: Expressão do tipo 'vazio' não pode ser atribuída à variável 'x'.");

        await expect(
            compilador.compilar([
                'funcao nada(): vazio {}',
                'se nada() { escreva("ok") }',
            ])
        ).rejects.toThrow("Erro semântico: Condição do 'se' não pode ser do tipo 'vazio'.");
    });

    it('deve aceitar uso direto de lógico, concatenação com texto e comparação com qualquer', async () => {
        const compilador = new CompiladorLLVM();

        const ir = await compilador.compilar([
            'var arq = importar("arquivos")',
            'se nao arq.eArquivo("teste.txt") {',
            '    escreva("ok " + 1)',
            '}',
            'funcao dinamica(a) {',
            '    retorna a == 0',
            '}',
        ]);

        expect(ir).toContain('define');
    });
});
