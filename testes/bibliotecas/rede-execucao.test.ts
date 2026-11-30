/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';

const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('Módulo rede - execução', () => {
    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-rede-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    it('escreverArquivo envia os bytes do arquivo, inclusive nulos, e informa erros', async () => {
        const conteudo = Buffer.alloc(200000);
        for (let i = 0; i < conteudo.length; i++) conteudo[i] = (i * 31) % 256;
        fs.writeFileSync(path.join(diretorio, 'dados.bin'), conteudo);

        const partes: Buffer[] = [];
        let concluir: () => void;
        const terminou = new Promise<void>((resolver) => (concluir = resolver));
        const servidor = net.createServer((soquete) => {
            soquete.on('data', (parte) => partes.push(parte as Buffer));
            soquete.on('end', () => {
                soquete.end();
                concluir();
            });
        });
        await new Promise<void>((resolver) => servidor.listen(0, '127.0.0.1', resolver));

        try {
            const fonte = path.join(diretorio, 'cliente.delegua');
            const programa = path.join(diretorio, process.platform === 'win32' ? 'cliente.exe' : 'cliente');
            fs.writeFileSync(
                fonte,
                [
                    'importar tudo como rede de "rede"',
                    `var conexao = rede.conectar("127.0.0.1", ${(servidor.address() as net.AddressInfo).port}, 5000)`,
                    'se rede.escreverArquivo(conexao, "nao-existe.bin") { escreva("enviou") } senao { escreva(rede.ultimoErro()) }',
                    'se rede.escreverArquivo(conexao, "dados.bin") { escreva("enviou") } senao { escreva(rede.ultimoErro()) }',
                    'rede.fechar(conexao)',
                ].join('\n')
            );
            const raiz = path.resolve(__dirname, '..', '..');
            execFileSync(
                process.execPath,
                [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', programa],
                { cwd: raiz, stdio: 'pipe' }
            );
            // Assíncrono: o servidor roda neste mesmo processo.
            const saida = await new Promise<string>((resolver, rejeitar) =>
                execFile(programa, { cwd: diretorio, encoding: 'utf-8' }, (erro, stdout) =>
                    erro ? rejeitar(erro) : resolver(stdout)
                )
            );
            await terminou;

            const linhas = saida.trim().split(/\r?\n/);
            expect(linhas[0]).toMatch(/^falha ao ler arquivo: /);
            expect(linhas[1]).toBe('enviou');
            expect(Buffer.concat(partes).equals(conteudo)).toBe(true);
        } finally {
            servidor.close();
        }
    }, 300000);

    it('soquetes e tempos limite por parâmetros sem tipo', () => {
        const fonte = path.join(diretorio, 'servidor.delegua');
        const programa = path.join(diretorio, process.platform === 'win32' ? 'servidor.exe' : 'servidor');
        fs.writeFileSync(
            fonte,
            [
                'importar tudo como rede de "rede"',
                'funcao atender(servidor, configuracao) {',
                '    var conexao = rede.aceitar(servidor, configuracao["limite"])',
                '    se conexao == nulo { retorna falso }',
                '    escreva(rede.lerAte(conexao, "\\n", 100, configuracao["limite"]))',
                '    responder(conexao, "resposta")',
                '    rede.fechar(conexao)',
                '    retorna verdadeiro',
                '}',
                'funcao responder(conexao, mensagem) { rede.escrever(conexao, mensagem) }',
                'var servidor = rede.escutar("127.0.0.1", 0)',
                'var cliente = rede.conectar("127.0.0.1", rede.portaLocal(servidor), 2000)',
                'rede.escrever(cliente, "pedido\\n")',
                'escreva(texto(atender(servidor, {"limite": 2000})))',
                'escreva(rede.lerAte(cliente, "", 100, 2000))',
                'rede.fechar(cliente)',
                'rede.fechar(servidor)',
            ].join('\n')
        );
        const raiz = path.resolve(__dirname, '..', '..');
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', programa],
            { cwd: raiz, stdio: 'pipe' }
        );
        const linhas = execFileSync(programa, { encoding: 'utf-8' }).split(/\r?\n/).filter(Boolean);
        expect(linhas).toEqual(['pedido', 'verdadeiro', 'resposta']);
    }, 300000);
});
