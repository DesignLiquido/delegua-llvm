/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang && (process.platform === 'win32' || process.platform === 'linux' || process.platform === 'darwin')
    ? describe
    : describe.skip;

descrever('Biblioteca dinâmica (ABI) - execução', () => {
    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-biblioteca-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    it('compila biblioteca com --biblioteca e chama funções com escalares, texto, vetor, dicionário e exceção', () => {
        const fonteLib = path.join(diretorio, 'exemplo_lib.delegua');
        fs.writeFileSync(
            fonteLib,
            [
                'funcao dobro(x: número): número {',
                '    retorna x * 2',
                '}',
                'funcao saudar(nome: texto): texto {',
                '    retorna "Olá, " + nome + "!"',
                '}',
                'funcao dobrarVetor(v: número[]): número[] {',
                '    var saida: número[] = []',
                '    para cada item em v {',
                '        saida.adicionar(item * 2)',
                '    }',
                '    retorna saida',
                '}',
                'funcao resumir(d: dicionário): dicionário {',
                '    retorna { "ok": verdadeiro, "nome": d["nome"], "total": 42 }',
                '}',
                'funcao falharSempre() {',
                '    falhar "boom da dll"',
                '}',
            ].join('\n'),
            'utf-8'
        );

        const extLib = process.platform === 'win32' ? '.dll' : process.platform === 'darwin' ? '.dylib' : '.so';
        const caminhoLib = path.join(diretorio, `exemplo_lib${extLib}`);
        const raiz = path.resolve(__dirname, '..', '..');
        const tsNode = require.resolve('ts-node/dist/bin');
        const ilc = path.join(raiz, 'fontes', 'ilc.ts');

        execFileSync(process.execPath, [tsNode, ilc, fonteLib, '--biblioteca', '-o', caminhoLib], {
            cwd: raiz,
            stdio: 'pipe',
        });
        expect(fs.existsSync(caminhoLib)).toBe(true);

        const caminhoLibEscapado = caminhoLib.replace(/\\/g, '/');
        const fonteHost = path.join(diretorio, 'host.delegua');
        fs.writeFileSync(
            fonteHost,
            [
                'var biblioteca = importar("biblioteca")',
                `var id = biblioteca.abrir("${caminhoLibEscapado}")`,
                'escreva("id=" + texto(id))',
                'var sims = biblioteca.simbolos(id)',
                'escreva("simbolos=" + texto(sims.tamanho()))',
                'escreva("dobro=" + texto(biblioteca.chamar(id, "dobro", [21])))',
                'escreva("saudar=" + texto(biblioteca.chamar(id, "saudar", ["Delégua"])))',
                'escreva("vetor=" + texto(biblioteca.chamar(id, "dobrarVetor", [[1, 2, 3]])))',
                'var r = biblioteca.chamar(id, "resumir", [{ "nome": "Pacoteca" }])',
                'escreva("dict=" + texto(r["ok"]) + "," + texto(r["nome"]) + "," + texto(r["total"]))',
                'tente {',
                '    biblioteca.chamar(id, "falharSempre", [])',
                '} pegue (erro) {',
                '    escreva("erro=" + texto(erro))',
                '}',
                'escreva("fechar=" + texto(biblioteca.fechar(id)))',
            ].join('\n'),
            'utf-8'
        );

        const caminhoHost = path.join(diretorio, process.platform === 'win32' ? 'host.exe' : 'host');
        execFileSync(process.execPath, [tsNode, ilc, fonteHost, '-o', caminhoHost], {
            cwd: raiz,
            stdio: 'pipe',
        });

        const saida = execFileSync(caminhoHost, [], { encoding: 'utf-8' });
        const linhas = saida.split(/\r?\n/).filter((l) => l !== '');
        expect(linhas).toEqual([
            'id=1',
            'simbolos=5',
            'dobro=42',
            'saudar=Olá, Delégua!',
            'vetor=[2, 4, 6]',
            'dict=verdadeiro,Pacoteca,42',
            'erro=boom da dll',
            'fechar=verdadeiro',
        ]);
    }, 300000);
});
