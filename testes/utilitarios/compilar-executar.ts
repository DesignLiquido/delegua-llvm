/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/** Verdadeiro se o clang, que liga os executáveis, está disponível. */
export const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;

/** `describe` para testes que compilam e executam programas: pulado sem o clang. */
export const descreverComClang = temClang ? describe : describe.skip;

/**
 * Prepara, no `describe` atual, um diretório temporário e devolve uma função que compila um
 * programa com o ilc, executa o binário e devolve as linhas não vazias da saída padrão.
 * Cada caso compila e liga um executável: o tempo limite é aumentado.
 * @param prefixoDiretorio Prefixo do diretório temporário (ex.: `delegua-tuplas-`).
 */
export function usarCompilacaoEExecucao(
    prefixoDiretorio: string
): (nome: string, linhas: string[]) => Promise<string[]> {
    let diretorio = '';
    jest.setTimeout(120000);

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), prefixoDiretorio));
    });

    afterAll(() => {
        // No Windows o executável recém-encerrado pode continuar travado por instantes.
        fs.rmSync(diretorio, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    });

    return async (nome: string, linhas: string[]): Promise<string[]> => {
        const fonte = path.join(diretorio, `${nome}.delegua`);
        fs.writeFileSync(fonte, linhas.join('\n'));
        const raiz = path.resolve(__dirname, '..', '..');
        const executavel = path.join(diretorio, process.platform === 'win32' ? `${nome}.exe` : nome);
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', executavel],
            { cwd: raiz, stdio: 'pipe' }
        );
        const saida = await new Promise<string>((resolver, rejeitar) =>
            execFile(executavel, [], { encoding: 'utf-8' }, (erro, stdout) =>
                erro ? rejeitar(erro) : resolver(stdout)
            )
        );
        return saida.split(/\r?\n/).filter((linha) => linha !== '');
    };
}
