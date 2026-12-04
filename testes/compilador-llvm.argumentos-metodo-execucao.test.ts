/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Precisa do clang para ligar o executável (o ambiente de testes de unidade pode não ter).
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

// Argumentos escalares de métodos vindos de variáveis cujo tipo difere do parâmetro: uma
// variável sem tipo (`var x = 0`, que é `número`) passada a `inteiro`, e o contrário.
descrever('Argumentos escalares de métodos - execução', () => {
    jest.setTimeout(120000);

    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-argumentos-metodo-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    const executar = (nome: string, linhas: string[]): string[] => {
        const fonte = path.join(diretorio, `${nome}.delegua`);
        const programa = path.join(diretorio, process.platform === 'win32' ? `${nome}.exe` : nome);
        fs.writeFileSync(fonte, linhas.join('\n'));
        const raiz = path.resolve(__dirname, '..');
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', programa],
            { cwd: raiz, stdio: 'pipe' }
        );
        const saida = execFileSync(programa, {
            encoding: 'utf-8',
            env: { ...process.env, DELEGUA_ARC_DEPURACAO: 'estrito' },
        });
        return saida.trim().split(/\r?\n/);
    };

    it('contador sem tipo passado a parâmetro inteiro dentro de laço', () => {
        const saida = executar('contador', [
            'classe C {',
            '    mostrar(a: inteiro, b: inteiro) {',
            '        escreva(texto(a) + "/" + texto(b))',
            '    }',
            '    laco(nomes: texto[]) {',
            '        var total: inteiro = nomes.tamanho()',
            '        var feitos = 0',
            '        para cada nome em nomes {',
            '            isto.mostrar(feitos, total)',
            '            feitos = feitos + 1',
            '        }',
            '        isto.mostrar(feitos, total)',
            '    }',
            '}',
            'var c = C()',
            'c.laco(["a", "b", "c"])',
            'var w = 0',
            'w = 9',
            'c.mostrar(w, 9)',
        ]);
        expect(saida).toEqual(['0/3', '1/3', '2/3', '3/3', '9/9']);
    });

    it('inteiro passado a parâmetro número', () => {
        const saida = executar('inteiro-numero', [
            'classe C {',
            '    metade(a: número) {',
            '        escreva(a / 2)',
            '    }',
            '}',
            'var c = C()',
            'var x: inteiro = 5',
            'c.metade(x)',
        ]);
        expect(saida).toEqual(['2.5']);
    });
});
