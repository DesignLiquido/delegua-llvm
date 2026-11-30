/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Compila um programa pela linha de comando e confere os arquivos que ficam no diretório dele.
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('ILC - arquivos gerados', () => {
    let diretorio = '';

    beforeEach(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-ilc-'));
    });

    afterEach(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    function compilar(ambiente: NodeJS.ProcessEnv, ...opcoes: string[]): string[] {
        const fonte = path.join(diretorio, 'programa.delegua');
        fs.writeFileSync(fonte, 'escreva("oi")');
        const raiz = path.resolve(__dirname, '..');
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, ...opcoes],
            { cwd: raiz, stdio: 'pipe', env: { ...process.env, ...ambiente } }
        );
        return fs.readdirSync(diretorio).filter((arquivo) => /\.(ll|o)$/.test(arquivo));
    }

    it('sem depuração, nenhum arquivo intermediário permanece', () => {
        expect(compilar({ DELEGUA_DEBUG: '' })).toEqual([]);
    }, 300000);

    it('com DELEGUA_DEBUG ou -g, o IR permanece em <programa>_debug.ll', () => {
        expect(compilar({ DELEGUA_DEBUG: 'true' })).toEqual(['programa_debug.ll']);
        fs.rmSync(path.join(diretorio, 'programa_debug.ll'));
        expect(compilar({ DELEGUA_DEBUG: '' }, '-g')).toEqual(['programa_debug.ll']);
    }, 300000);
});
