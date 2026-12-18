/// <reference types="jest" />
import { CompiladorLLVM } from '../fontes/compilador-llvm';

describe('Compilador - Metadados de depuração DWARF (emitirDebug)', () => {
    it('emite metadados de compile unit e versão de debug quando emitirDebug=true', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(
            ['funcao soma(a: inteiro, b: inteiro): inteiro {', '    retorna a + b', '}'],
            false,
            undefined,
            'teste.delegua',
            'D:/Delegua/teste',
            true
        );

        expect(resultado).toBeTruthy();
        expect(resultado).toContain('!llvm.dbg.cu');
        expect(resultado).toContain('DICompileUnit(language: DW_LANG_C');
        expect(resultado).toContain('"Debug Info Version"');
        expect(resultado).toContain('DISubprogram');
        expect(resultado).toContain('!DILocation');
    });

    it('emite dbg.declare para parâmetros e variáveis locais tipadas', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(
            [
                'funcao dobro(x: inteiro): inteiro {',
                '    var y: inteiro = x * 2',
                '    retorna y',
                '}',
            ],
            false,
            undefined,
            'dobro.delegua',
            undefined,
            true
        );

        expect(resultado).toBeTruthy();
        expect(resultado).toContain('#dbg_declare(');
        expect(resultado).toContain('!DILocalVariable(name: "x", arg: 1');
        expect(resultado).toContain('!DILocalVariable(name: "y"');
    });

    it('sem nomeArquivoFonte, emitirDebug=true não gera metadados DWARF', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(
            ['funcao f(): inteiro {', '    retorna 1', '}'],
            false,
            undefined,
            undefined,
            undefined,
            true
        );

        expect(resultado).toBeTruthy();
        expect(resultado).not.toContain('!llvm.dbg.cu');
    });

    it('emite dbg.declare e DIBasicType para variáveis e parâmetros do tipo qualquer', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(
            [
                'funcao identidade(entrada: qualquer): qualquer {',
                '    var copia: qualquer = entrada',
                '    retorna copia',
                '}',
            ],
            false,
            undefined,
            'qualquer.delegua',
            undefined,
            true
        );

        expect(resultado).toBeTruthy();
        expect(resultado).toContain('!DIDerivedType(tag: DW_TAG_pointer_type, name: "qualquer"');
        expect(resultado).toContain('!DILocalVariable(name: "entrada", arg: 1');
        expect(resultado).toContain('!DILocalVariable(name: "copia"');
        expect(resultado).toContain('#dbg_declare(');
    });

    it('emite metadados DWARF para classes, variáveis de instância e parâmetro isto', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(
            [
                'classe Pessoa {',
                '    idade: inteiro',
                '    construtor(idade: inteiro) {',
                '        isto.idade = idade',
                '    }',
                '    obterIdade(): inteiro {',
                '        retorna isto.idade',
                '    }',
                '}',
                'funcao criar(p: Pessoa): Pessoa {',
                '    var local: Pessoa = p',
                '    retorna local',
                '}',
            ],
            false,
            undefined,
            'classe.delegua',
            undefined,
            true
        );

        expect(resultado).toBeTruthy();
        expect(resultado).toContain('!DICompositeType(tag: DW_TAG_structure_type, name: "Pessoa"');
        expect(resultado).toContain('!DIDerivedType(tag: DW_TAG_member, name: "idade"');
        expect(resultado).toContain('!DIDerivedType(tag: DW_TAG_pointer_type, baseType:');
        expect(resultado).toContain('!DILocalVariable(name: "isto", arg: 1');
        expect(resultado).toContain('!DILocalVariable(name: "p", arg: 1');
        expect(resultado).toContain('!DILocalVariable(name: "local"');
        expect(resultado).toContain('#dbg_value(');
        expect(resultado).toContain('#dbg_declare(');
    });

    it('emite ponteiro char* para texto e suporta classes autorreferenciais', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(
            [
                'classe No {',
                '    rotulo: texto',
                '    proximo: No',
                '}',
                'funcao testa(s: texto, n: No): texto {',
                '    retorna s',
                '}',
            ],
            false,
            undefined,
            'texto_no.delegua',
            undefined,
            true
        );

        expect(resultado).toBeTruthy();
        expect(resultado).toContain('!DIBasicType(name: "char", size: 8, encoding: DW_ATE_signed_char)');
        expect(resultado).toContain('!DICompositeType(tag: DW_TAG_structure_type, name: "No"');
        expect(resultado).toContain('!DIDerivedType(tag: DW_TAG_member, name: "rotulo"');
        expect(resultado).toContain('!DIDerivedType(tag: DW_TAG_member, name: "proximo"');
    });
});
