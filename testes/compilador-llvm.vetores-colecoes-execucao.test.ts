/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { CompiladorLLVM } from '../fontes/compilador-llvm';

// Correções encontradas ao compilar um programa maior (o DelProps): vetores guardados em
// dicionários, vetores devolvidos por funções passados a métodos, `inclui` como lógico e
// interfaces declaradas em outro arquivo.
const diretorioImportacoes = path.join(__dirname, 'exemplos', 'importacoes');

describe('Vetores, coleções e interfaces - IR', () => {
    it('inclui de vetor<texto> é lógico e pode ser retornado', async () => {
        const ir = await new CompiladorLLVM().compilar(
            [
                'funcao temA(lista: texto[]): lógico {',
                '    retorna lista.inclui("a")',
                '}',
                'escreva(temA(["a"]))',
            ],
            false
        );
        expect(ir).toMatch(/define i1 @temA\(ptr[^]*?icmp ne i32[^]*?ret i1/);
    });

    it('classe implementa interface declarada em arquivo importado', async () => {
        const ir = await new CompiladorLLVM().compilar(
            [
                'importar { Fala } de "./interface-fala"',
                'importar { Gato } de "./implementa-fala"',
                'funcao usar(f: Fala): texto { retorna f.falar() }',
                'escreva(usar(Gato()))',
            ],
            false,
            diretorioImportacoes
        );
        expect(ir).toContain('define ptr @Gato_falar(');
        expect(ir).toContain('@__despacho_Fala_falar');
    });
});

// Precisa do clang para ligar o executável.
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('Vetores e coleções - execução', () => {
    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-vetores-colecoes-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    async function compilarEExecutar(nome: string, linhas: string[]): Promise<string[]> {
        const fonte = path.join(diretorio, `${nome}.delegua`);
        fs.writeFileSync(fonte, linhas.join('\n'));
        const raiz = path.resolve(__dirname, '..');
        const executavel = path.join(diretorio, process.platform === 'win32' ? `${nome}.exe` : nome);
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', executavel],
            { cwd: raiz, stdio: 'pipe' }
        );
        const saida = await new Promise<string>((resolver, rejeitar) =>
            execFile(executavel, [], { encoding: 'utf-8' }, (erro, stdout) => (erro ? rejeitar(erro) : resolver(stdout)))
        );
        return saida.split(/\r?\n/).filter((linha) => linha !== '');
    }

    it('vetores guardados em dicionários sobrevivem à função e são compartilhados pelas leituras', async () => {
        const linhas = await compilarEExecutar('vetores-dicionario', [
            'classe Item {',
            '    nome: texto',
            '    construtor(nome: texto) { isto.nome = nome }',
            '}',
            'classe Registro {',
            '    grupos: dicionário',
            '    construtor() { isto.grupos = {} }',
            '    registrar(chave: texto, nome: texto) {',
            '        se (nao isto.grupos.contem(chave)) {',
            '            var novos: Item[] = []',
            '            isto.grupos[chave] = novos',
            '        }',
            '        var grupo: Item[] = isto.grupos[chave]',
            '        grupo.adicionar(Item(nome))',
            '    }',
            '    obter(chave: texto): Item[] {',
            '        var grupo: Item[] = isto.grupos[chave]',
            '        retorna grupo',
            '    }',
            '}',
            'funcao criar(): texto[] {',
            '    var lista: texto[] = []',
            '    lista.adicionar("w")',
            '    retorna lista',
            '}',
            'var registro = Registro()',
            'registro.registrar("a", "x")',
            'registro.registrar("a", "y")',
            'registro.registrar("b", "z")',
            'var itens: Item[] = registro.obter("a")',
            'escreva(texto(itens.tamanho()) + " " + itens[1].nome)',
            'var d: dicionário = {}',
            'd["k"] = criar()',
            'var lido: texto[] = d["k"]',
            'escreva(lido[0])',
        ]);
        expect(linhas).toEqual(['2 y', 'w']);
    }, 300000);

    it('vetor devolvido por função passado direto a um método', async () => {
        const linhas = await compilarEExecutar('vetor-argumento-metodo', [
            'classe Caixa {',
            '    itens: texto[]',
            '    construtor(itens: texto[]) { isto.itens = itens }',
            '}',
            'classe Guarda {',
            '    caixas: Caixa[]',
            '    construtor() { isto.caixas = [] }',
            '    guardar(itens: texto[]) { isto.caixas.adicionar(Caixa(itens)) }',
            '    total(): inteiro {',
            '        var caixa: Caixa = isto.caixas[0]',
            '        retorna caixa.itens.tamanho()',
            '    }',
            '}',
            'funcao criar(): texto[] {',
            '    var lista: texto[] = []',
            '    lista.adicionar("a")',
            '    lista.adicionar("b")',
            '    retorna lista',
            '}',
            'var guarda = Guarda()',
            'guarda.guardar(criar())',
            'escreva(texto(guarda.total()))',
        ]);
        expect(linhas).toEqual(['2']);
    }, 300000);

    it('textos dentro de vetores são escritos entre aspas duplas', async () => {
        const linhas = await compilarEExecutar('escreva-vetores', [
            'var v = [1, "dois", 3]',
            'escreva(v)',
            'var w: texto[] = ["a", "b"]',
            'escreva(w)',
            'escreva([["a"], [1]])',
            'escreva("lista: ${w}")',
        ]);

        expect(linhas).toEqual(['[1, "dois", 3]', '["a", "b"]', '[["a"], [1]]', 'lista: ["a", "b"]']);
    }, 300000);

    it('acesso por intervalo em vetores e textos', async () => {
        const linhas = await compilarEExecutar('intervalos', [
            'var v = [1, 2, 3, 4]',
            'escreva(v[1:3])',
            'escreva(v[-2:])',
            'escreva(v[:2])',
            'var t = "abcdef"',
            'escreva(t[1:3], t[-2:])',
            'escreva(t.fatiar(-3))',
            'funcao meio(x) { retorna x[1:-1] }',
            'escreva(meio([7, 8, 9]), meio("xyz"))',
        ]);

        expect(linhas).toEqual(['[2, 3]', '[3, 4]', '[1, 2]', 'bc ef', 'def', '[8] y']);
    }, 300000);

    it('acesso por intervalo com passo, e fatias de tuplas', async () => {
        const linhas = await compilarEExecutar('intervalo-passo', [
            'var v = [1, 2, 3, 4, 5, 6]',
            'escreva(v[::2], v[1::2], v[::-1])',
            'escreva(v[4:1:-1], v[-1:-4:-2])',
            'var t = "abcdef"',
            'escreva(t[::2], t[::-1])',
            'var n: texto[] = ["a", "b", "c"]',
            'escreva(n[::-1])',
            'var tu = (1, 2, 3, 4)',
            'escreva(tu[1:3], tu[::-1])',
            'var p = 2',
            'escreva(v[::p].tamanho())',
            'tente { escreva(v[::0]) } pegue (erro) { escreva(erro) }',
        ]);

        expect(linhas).toEqual([
            '[1, 3, 5] [2, 4, 6] [6, 5, 4, 3, 2, 1]',
            '[5, 4, 3] [6, 4]',
            'ace fedcba',
            '["c", "b", "a"]',
            '(2, 3) (4, 3, 2, 1)',
            '3',
            'O passo do fatiamento não pode ser zero.',
        ]);
    }, 300000);

    it('concatenar() e tamanho() como função', async () => {
        const linhas = await compilarEExecutar('concatenar-tamanho', [
            'var v = [1, 2]',
            'escreva(v.concatenar([3], [4, 5]))',
            'funcao junta(x, y) { retorna x.concatenar(y) }',
            'escreva(junta([1], [2]), junta("ab", "cd"))',
            'var d = {"a": 1, "b": 2}',
            'escreva(tamanho(d), tamanho(v), tamanho("ola"))',
        ]);

        expect(linhas).toEqual(['[1, 2, 3, 4, 5]', '[1, 2] abcd', '2 2 3']);
    }, 300000);

});
