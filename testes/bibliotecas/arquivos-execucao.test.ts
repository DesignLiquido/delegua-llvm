/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('Módulo arquivos - execução', () => {
    jest.setTimeout(120000);

    let diretorio = '';

    beforeAll(() => {
        // Caminho real: o diretório temporário pode ser uma ligação simbólica.
        diretorio = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-arquivos-')));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    it('caminhoAbsoluto normaliza caminhos que existem e que não existem', () => {
        fs.mkdirSync(path.join(diretorio, 'real', 'sub'), { recursive: true });
        fs.writeFileSync(path.join(diretorio, 'real', 'arquivo.txt'), '');
        const relativos = [
            '.', 'real', './real/arquivo.txt', 'real/./sub/../arquivo.txt', 'nao', './nao', './real/nao.txt',
            'real/sub/../nao', './nao/./x//y/../z', '../nao', 'real/', 'nao/',
        ];
        const fonte = path.join(diretorio, 'caminhos.delegua');
        const programa = path.join(diretorio, process.platform === 'win32' ? 'caminhos.exe' : 'caminhos');
        fs.writeFileSync(
            fonte,
            [
                'var arquivos = importar("arquivos")',
                ...relativos.map((relativo) => `escreva(arquivos.caminhoAbsoluto("${relativo}"))`),
                `escreva(arquivos.caminhoAbsoluto(${JSON.stringify(path.join(diretorio, 'nao', 'x'))}))`,
            ].join('\n')
        );
        const raiz = path.resolve(__dirname, '..', '..');
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', programa],
            { cwd: raiz, stdio: 'pipe' }
        );
        const saida = execFileSync(programa, {
            cwd: diretorio,
            encoding: 'utf-8',
            env: { ...process.env, DELEGUA_ARC_DEPURACAO: 'estrito' },
        });
        // No Windows, uma barra no final é mantida.
        const semBarraFinal = (caminho: string) => caminho.replace(/[\\/]$/, '');
        expect(saida.trim().split(/\r?\n/).map(semBarraFinal)).toEqual([
            ...relativos.map((relativo) => path.resolve(diretorio, relativo)),
            path.join(diretorio, 'nao', 'x'),
        ]);
    });
});
