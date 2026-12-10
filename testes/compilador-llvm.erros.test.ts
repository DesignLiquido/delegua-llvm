/// <reference types="jest" />
import { CompiladorLLVM } from '../fontes/compilador-llvm';

describe('Compilador - Erros', () => {
    it('Acesso a propriedade inexistente deve lançar erro', async () => {
        const compilador = new CompiladorLLVM();

        await expect(compilador.compilar([
            'classe Pessoa {',
            '    nome: texto',
            '    construtor(nome: texto) {',
            '        isto.nome = nome',
            '    }',
            '}',
            'var p = Pessoa("Delegua")',
            'escreva(p.idade)'
        ])).rejects.toThrow("Propriedade 'idade' não encontrada na classe 'Pessoa'.");
    });

    it('Chamada de método inexistente deve lançar erro', async () => {
        const compilador = new CompiladorLLVM();

        await expect(compilador.compilar([
            'classe Pessoa {',
            '    nome: texto',
            '    construtor(nome: texto) {',
            '        isto.nome = nome',
            '    }',
            '}',
            'var p = Pessoa("Delegua")',
            'p.falar()'
        ])).rejects.toThrow("Método 'falar' não encontrado na classe 'Pessoa'.");
    });

    it('Variável inexistente deve lançar erro', async () => {
        const compilador = new CompiladorLLVM();

        await expect(compilador.compilar([
            'escreva(naoDeclarada)'
        ])).rejects.toThrow("Erro sintático: Variável não definida: 'naoDeclarada'.");
    });

    it('Comentários com importar não devem registrar módulos nativos falsamente', async () => {
        const compilador = new CompiladorLLVM();

        await compilador.compilar([
            '// importar tudo como http de "http"',
            '/* var d = importar("dados") */',
            'escreva("ok")',
        ]);

        expect(compilador.modulosUtilizados.has('http')).toBe(false);
        expect(compilador.modulosUtilizados.has('dados')).toBe(false);
    });

});
