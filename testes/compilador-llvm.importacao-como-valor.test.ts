/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { CompiladorLLVM } from '../fontes/compilador-llvm';
import { normalizarCodigoImportacoes, criarContextoResolucao } from '../fontes/resolucao-importacoes';

const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

describe('Compilador - arquivos e pacotes importados como valor', () => {
    let diretorio = '';

    const gravar = (relativo: string, linhas: string[]) => {
        const destino = path.join(diretorio, relativo);
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        fs.writeFileSync(destino, linhas.join('\n'));
        return destino;
    };

    beforeEach(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-importar-valor-'));
    });

    afterEach(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    it.each([
        ['var m = importar("./m.delegua")', 'importar tudo como m de "./m.delegua"'],
        ["const m = importar('../m');  // comentário", 'importar tudo como m de "../m"'],
        ['constante módulo = importar( "./m" )\r', 'importar tudo como módulo de "./m"'],
        // Módulos embutidos, nomes não instalados e importações dentro de blocos ficam como estão.
        ['var json = importar("json")', 'var json = importar("json")'],
        ['var x = importar("nao-instalado")', 'var x = importar("nao-instalado")'],
        ['    var m = importar("./m")', '    var m = importar("./m")'],
        ['var m = importar("./m").f()', 'var m = importar("./m").f()'],
    ])('%s', (linha, esperado) => {
        expect(normalizarCodigoImportacoes([linha], diretorio, criarContextoResolucao())).toEqual([esperado]);
    });

    it('funções, variáveis e classes do arquivo são acessadas pelo nome da variável', async () => {
        gravar('m.delegua', ['var base = 10', 'funcao somar(a: inteiro): inteiro { retorna base + a }']);
        const ir = await new CompiladorLLVM().compilar(
            ['var m = importar("./m.delegua")', 'escreva(m.somar(1), m.base)'],
            false,
            diretorio
        );
        expect(ir).toContain('@m__somar(');
    });

    descrever('execução', () => {
        it('arquivos que importam arquivos e pacotes como valor', () => {
            gravar('pacotes/llvm/saudacoes/pacoteca.jsonc', [
                '{ "nome": "saudacoes", "versao": "0.1.0", "realizacoes": ["llvm"], "pontoDeEntrada": "fontes/saudacoes.delegua" }',
            ]);
            gravar('pacotes/llvm/saudacoes/fontes/saudacoes.delegua', ['funcao ola(nome) { retorna "Olá, " + nome }']);
            gravar('lib/b.delegua', ['funcao dobro(n: inteiro): inteiro { retorna n * 2 }']);
            gravar('lib/a.delegua', [
                'var b = importar("./b.delegua")',
                'funcao quadruplo(n: inteiro): inteiro { retorna b.dobro(b.dobro(n)) }',
            ]);
            const fonte = gravar('principal.delegua', [
                'var a = importar("./lib/a.delegua")',
                'const s = importar("saudacoes")',
                'var json = importar("json")',
                'funcao usar(n) { retorna a.quadruplo(n) }',
                'escreva(usar(3), s.ola("mundo"))',
            ]);
            const programa = path.join(diretorio, process.platform === 'win32' ? 'principal.exe' : 'principal');
            const raiz = path.resolve(__dirname, '..');
            execFileSync(
                process.execPath,
                [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', programa],
                { cwd: raiz, stdio: 'pipe' }
            );
            expect(execFileSync(programa, { encoding: 'utf-8' }).trim()).toBe('12 Olá, mundo');
        }, 300000);
    });
});
