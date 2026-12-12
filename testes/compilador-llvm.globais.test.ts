/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { CompiladorLLVM } from '../fontes/compilador-llvm';

// Variáveis e constantes de nível superior compartilhadas com funções e métodos (fontes/globais.ts).

describe('Compilador - variáveis de nível superior (IR)', () => {
    it('variável lida por função vira global; a usada só no programa continua alloca', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'var PI = 3.14',
            'var local = 2',
            'funcao area(r: número): número { retorna PI * r * r }',
            'escreva(area(local))',
        ]);

        expect(resultado).toContain('@global_PI = internal global double');
        expect(resultado).not.toContain('@global_local');
        expect(resultado).toMatch(/load double, ptr @global_PI/);
    });

    it('apelido de função embutida antes de função homônima aponta para a embutida', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'var aleatorioGlobal = aleatorio',
            'funcao aleatorio() { retorna aleatorioGlobal() }',
            'escreva(aleatorio())',
        ]);

        // A função do programa (renomeada pelo LLVM) chama a embutida, sem recursão infinita.
        expect(resultado).toContain('declare double @aleatorio()');
        expect(resultado).toMatch(/define ptr @aleatorio\.1\(\)/);
        expect(resultado).toContain('call double @aleatorio()');
    });
});

// Precisa do clang para ligar o executável.
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('Compilador - variáveis de nível superior (execução)', () => {
    let diretorio = '';
    jest.setTimeout(120000);

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-globais-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    });

    async function compilarEExecutar(nome: string, linhas: string[]): Promise<{ saida: string[]; erros: string }> {
        const fonte = path.join(diretorio, `${nome}.delegua`);
        fs.writeFileSync(fonte, linhas.join('\n'));
        const raiz = path.resolve(__dirname, '..');
        const executavel = path.join(diretorio, process.platform === 'win32' ? `${nome}.exe` : nome);
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', executavel],
            { cwd: raiz, stdio: 'pipe' }
        );
        return await new Promise((resolver, rejeitar) =>
            execFile(
                executavel,
                [],
                { encoding: 'utf-8', env: { ...process.env, DELEGUA_ARC_DEPURACAO: 'estrito' } },
                (erro, stdout, stderr) =>
                    erro ? rejeitar(erro) : resolver({ saida: stdout.split(/\r?\n/).filter((l) => l !== ''), erros: stderr })
            )
        );
    }

    it('funções e métodos leem e alteram variáveis de nível superior, sem vazamentos', async () => {
        const { saida, erros } = await compilarEExecutar('globais', [
            'var PI = 3.14',
            'var contador = 0',
            'var nomes = ["a", "b"]',
            'var tabela = {"x": 1}',
            'var saudacao = "olá"',
            'funcao area(r: número): número { retorna PI * r * r }',
            'funcao contar() {',
            '    contador = contador + 1',
            '    retorna contador',
            '}',
            'funcao adicionarNome(n: texto) { nomes.adicionar(n) }',
            'funcao descrever() { retorna saudacao + " " + texto(tabela["x"]) }',
            'classe Registro {',
            '    registrar(n: texto) { nomes.adicionar(n) }',
            '}',
            'escreva(area(2))',
            'contar()',
            'contar()',
            'escreva(contador)',
            'adicionarNome("c")',
            'Registro().registrar("d")',
            'escreva(nomes)',
            'escreva(descrever())',
            'saudacao = "oi"',
            'escreva(descrever())',
        ]);

        expect(saida).toEqual(['12.56', '2', '["a", "b", "c", "d"]', 'olá 1', 'oi 1']);
        expect(erros).toMatch(/vivas=0/);
    });

    it('argumentos omitidos recebem o valor padrão, em funções e métodos', async () => {
        const { saida } = await compilarEExecutar('padroes', [
            'funcao aprox(valor, casas = 2) { retorna texto(valor) + "/" + texto(casas) }',
            'classe Serie {',
            '    cabeca(n = 5) { retorna n }',
            '}',
            'escreva(aprox(1))',
            'escreva(aprox(1, 3))',
            'escreva(Serie().cabeca())',
            'escreva(Serie().cabeca(2))',
        ]);

        expect(saida).toEqual(['1/2', '1/3', '5', '2']);
    });

    it('`tipo de` com valor sem tipo responde pela etiqueta em tempo de execução', async () => {
        const { saida } = await compilarEExecutar('tipo-de', [
            'funcao tipoDe(x) { retorna tipo de x }',
            'escreva(tipoDe(1.5), tipoDe(2), tipoDe("a"), tipoDe(verdadeiro), tipoDe([1]), tipoDe({}), tipoDe(nulo))',
            'funcao piso(valor) {',
            '    var truncado = inteiro(valor)',
            '    se truncado > valor { retorna truncado - 1 }',
            '    retorna truncado',
            '}',
            'escreva(piso(2.7), piso(-2.1))',
        ]);

        expect(saida).toEqual(['número número texto lógico vetor dicionário nulo', '2 -3']);
    });
});
