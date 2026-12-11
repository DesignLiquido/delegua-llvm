/// <reference types="jest" />
import { CompiladorLLVM } from '../fontes/compilador-llvm';

describe('Compilador - Métodos de Texto', () => {
    it('maiusculo', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'var t: texto = "ser ou não ser"',
            'escreva(t.maiusculo())',
        ]);
        expect(resultado).toBeTruthy();
        expect(resultado).toContain('@delegua_texto_maiusculo');
    });

    it('minusculo', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'var t: texto = "SER OU NÃO SER"',
            'escreva(t.minusculo())',
        ]);
        expect(resultado).toBeTruthy();
        expect(resultado).toContain('@delegua_texto_minusculo');
    });

    it('inclui', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'var t: texto = "Ser ou não ser, eis a questão"',
            'escreva(t.inclui("ser"))',
        ]);
        expect(resultado).toBeTruthy();
        expect(resultado).toContain('@delegua_texto_inclui');
    });

    it('subtexto', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'var t: texto = "Ser ou não ser, eis a questão"',
            'escreva(t.subtexto(0, 3))',
        ]);
        expect(resultado).toBeTruthy();
        expect(resultado).toContain('@delegua_texto_subtexto');
    });

    it('substituir', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'var t: texto = "Ser ou não ser"',
            'escreva(t.substituir("Ser", "Salmão"))',
        ]);
        expect(resultado).toBeTruthy();
        expect(resultado).toContain('@delegua_texto_substituir');
    });

    it('Erro para método de texto desconhecido', async () => {
        const compilador = new CompiladorLLVM();
        await expect(
            compilador.compilar([
                'var t: texto = "olá"',
                't.inexistente()',
            ])
        ).rejects.toThrow("Primitiva 'inexistente' não existe.");
    });

    it('cadeia longa de concatenações compila em tempo linear', async () => {
        // Resolver o tipo de um lado mais de uma vez por nível dobraria o trabalho a cada termo.
        const termos = Array.from({ length: 60 }, (_, i) => (i % 2 ? 'a' : '"-"')).join(' + ');
        const ir = await new CompiladorLLVM().compilar(['var a = 1', 'var s = "x"', `escreva(s + ${termos})`]);
        expect(ir.match(/call ptr \(ptr, \.\.\.\) @delegua_formatar/g)).toHaveLength(60);
    }, 30000);

    it('métodos de texto que só o compilador implementa passam pela verificação de primitivas', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(['var t: texto = "abc"', 'escreva(t.comecaCom("a"))']);

        expect(resultado).toContain('call i32 @delegua_texto_comeca_com(');
    });

});
