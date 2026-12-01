/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// No Windows, o módulo usa a CNG, que faz parte do sistema; nos demais, precisa do OpenSSL.
function podeCompilar(): boolean {
    if (process.platform === 'win32') {
        return spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
    }
    return (
        spawnSync('clang', ['-fsyntax-only', '-x', 'c', '-'], {
            input: '#include <openssl/evp.h>\n',
            stdio: ['pipe', 'ignore', 'ignore'],
        }).status === 0
    );
}

const descrever = podeCompilar() ? describe : describe.skip;

// Compila e executa programas; os resultados são conferidos com o módulo crypto do Node.js.
descrever('Módulo criptografia - execução', () => {
    jest.setTimeout(120000);

    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-criptografia-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    const executar = (nome: string, linhas: string[]): string[] => {
        const fonte = path.join(diretorio, `${nome}.delegua`);
        const programa = path.join(diretorio, process.platform === 'win32' ? `${nome}.exe` : nome);
        fs.writeFileSync(fonte, ['var cript = importar("criptografia")', ...linhas].join('\n'));
        const raiz = path.resolve(__dirname, '..', '..');
        execFileSync(
            process.execPath,
            [require.resolve('ts-node/dist/bin'), path.join(raiz, 'fontes', 'ilc.ts'), fonte, '-o', programa],
            { cwd: raiz, stdio: 'pipe' }
        );
        return execFileSync(programa, { encoding: 'utf-8' }).trimEnd().split(/\r?\n/);
    };

    const texto = (valor: string) => JSON.stringify(valor);
    const resumo = (algoritmo: string, valor: string) => crypto.createHash(algoritmo).update(valor).digest('hex');

    it('resumos, HMAC e PBKDF2', () => {
        const longo = 'abc'.repeat(100);
        const saida = executar('resumos', [
            'escreva(cript.md5(""))',
            'escreva(cript.md5("olá"))',
            'escreva(cript.sha1("olá"))',
            'escreva(cript.sha256("olá"))',
            'escreva(cript.sha512("olá"))',
            `escreva(cript.sha256(${texto(longo)}))`,
            `escreva(cript.hmacSha256("olá", "chave"))`,
            `escreva(cript.hmacSha512("olá", ${texto(longo)}))`,
            'escreva(cript.hmacSha256("olá", ""))',
            'escreva(cript.derivarChavePbkdf2("senha", "sal", 1000, 40))',
        ]);
        expect(saida).toEqual([
            resumo('md5', ''),
            resumo('md5', 'olá'),
            resumo('sha1', 'olá'),
            resumo('sha256', 'olá'),
            resumo('sha512', 'olá'),
            resumo('sha256', longo),
            crypto.createHmac('sha256', 'chave').update('olá').digest('hex'),
            crypto.createHmac('sha512', longo).update('olá').digest('hex'),
            crypto.createHmac('sha256', '').update('olá').digest('hex'),
            crypto.pbkdf2Sync('senha', 'sal', 1000, 40, 'sha256').toString('hex'),
        ]);
    });

    it('valores aleatórios', () => {
        const saida = executar('aleatorios', [
            'escreva(cript.gerarBytesAleatorios(16))',
            'escreva(cript.gerarBytesAleatorios(16))',
            'escreva(cript.gerarTextoAleatorio(20))',
            'escreva(cript.gerarUuid())',
        ]);
        expect(saida[0]).toMatch(/^[0-9a-f]{32}$/);
        expect(saida[1]).not.toBe(saida[0]);
        expect(saida[2]).toMatch(/^[A-Za-z0-9]{20}$/);
        expect(saida[3]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });

    it('AES-256-GCM', () => {
        const cifrar = (valor: string, chave: string, iv: string) => {
            const nonce = iv ? crypto.createHash('md5').update(iv).digest().subarray(0, 12) : Buffer.alloc(12);
            const cifra = crypto.createCipheriv('aes-256-gcm', crypto.createHash('sha256').update(chave).digest(), nonce);
            return Buffer.concat([cifra.update(valor), cifra.final(), cifra.getAuthTag()]).toString('hex');
        };
        const longo = 'texto longo '.repeat(50);
        const alterado = cifrar('mensagem', 'chave', 'iv').replace(/^../, (b) => (b === '00' ? '01' : '00'));
        const saida = executar('aes', [
            'escreva(cript.criptografarAes256("mensagem", "chave", "iv"))',
            'escreva(cript.criptografarAes256("mensagem", "chave", ""))',
            'escreva(cript.criptografarAes256("", "chave", "iv"))',
            `escreva(cript.descriptografarAes256("${cifrar(longo, 'k', 'n')}", "k", "n") == ${texto(longo)})`,
            `escreva(cript.descriptografarAes256("${cifrar('olá', 'k', '')}", "k", ""))`,
            `var alterado: texto = cript.descriptografarAes256("${alterado}", "chave", "iv")`,
            'escreva(alterado == nulo)',
        ]);
        expect(saida).toEqual([
            cifrar('mensagem', 'chave', 'iv'),
            cifrar('mensagem', 'chave', ''),
            cifrar('', 'chave', 'iv'),
            'verdadeiro',
            'olá',
            'verdadeiro',
        ]);
    });

    it('RSA com chaves geradas pelo programa', () => {
        const saida = executar('rsa-geradas', [
            'var privada: texto = cript.gerarChavePrivadaRsa(2048)',
            'var publica: texto = cript.derivarChavePublicaRsa(privada)',
            'escreva(privada)',
            'escreva("---")',
            'escreva(publica)',
            'escreva("---")',
            'escreva(cript.criptografarRsa("olá", publica))',
            'escreva(cript.assinarRsa("mensagem", privada))',
            'escreva(cript.descriptografarRsa(cript.criptografarRsa("ida e volta", publica), privada))',
            'escreva(cript.verificarAssinaturaRsa("mensagem", cript.assinarRsa("mensagem", privada), publica))',
        ]).join('\n');
        const [privada, publica, resto] = saida.split('\n---\n').map((parte) => parte.trim() + '\n');
        const [cifrado, assinatura, idaEVolta, verificada] = resto.trim().split('\n');

        expect(privada).toMatch(/^-----BEGIN PRIVATE KEY-----\n([A-Za-z0-9+/=]{1,64}\n)+-----END PRIVATE KEY-----\n$/);
        expect(publica).toMatch(/^-----BEGIN PUBLIC KEY-----\n([A-Za-z0-9+/=]{1,64}\n)+-----END PUBLIC KEY-----\n$/);
        const chave = crypto.createPrivateKey(privada);
        expect((chave as any).asymmetricKeyDetails.modulusLength).toBe(2048);
        // As chaves têm exatamente o formato que o OpenSSL (do Node.js) produz.
        expect(chave.export({ type: 'pkcs8', format: 'pem' })).toBe(privada);
        expect(crypto.createPublicKey(privada).export({ type: 'spki', format: 'pem' })).toBe(publica);

        const decifrado = crypto.privateDecrypt({ key: privada, oaepHash: 'sha256' }, Buffer.from(cifrado, 'hex'));
        expect(decifrado.toString()).toBe('olá');
        expect(crypto.verify('sha256', Buffer.from('mensagem'), publica, Buffer.from(assinatura, 'hex'))).toBe(true);
        expect(idaEVolta).toBe('ida e volta');
        expect(verificada).toMatch(/^(1|verdadeiro)$/);
    });

    it.each([1024, 2048, 3072])('RSA de %i bits com chaves do Node.js', (bits: number) => {
        const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: bits });
        const pkcs8 = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
        const pkcs1 = privateKey.export({ type: 'pkcs1', format: 'pem' }) as string;
        const publica = publicKey.export({ type: 'spki', format: 'pem' }) as string;
        const cifrado = crypto.publicEncrypt({ key: publica, oaepHash: 'sha256' }, Buffer.from('olá')).toString('hex');
        const assinatura = crypto.sign('sha256', Buffer.from('mensagem'), pkcs8).toString('hex');

        const saida = executar(`rsa-node-${bits}`, [
            `var pkcs8 = ${texto(pkcs8)}`,
            `var pkcs1 = ${texto(pkcs1)}`,
            `var publica = ${texto(publica)}`,
            `escreva(cript.descriptografarRsa("${cifrado}", pkcs8))`,
            `escreva(cript.descriptografarRsa("${cifrado}", pkcs1))`,
            'escreva(cript.assinarRsa("mensagem", pkcs8))',
            'escreva(cript.assinarRsa("mensagem", pkcs1))',
            'escreva(cript.derivarChavePublicaRsa(pkcs1) == publica)',
            `var valida: inteiro = cript.verificarAssinaturaRsa("mensagem", "${assinatura}", publica)`,
            `var invalida: inteiro = cript.verificarAssinaturaRsa("outra", "${assinatura}", publica)`,
            'se valida == 1 { escreva("válida") } senao { escreva("inválida") }',
            'se invalida == 1 { escreva("válida") } senao { escreva("inválida") }',
            'var semChave: texto = cript.descriptografarRsa("00", "não é uma chave")',
            'escreva(semChave == nulo)',
            `var longo: texto = cript.criptografarRsa(${texto('x'.repeat(bits / 8))}, publica)`,
            'escreva(longo == nulo)',
        ]);
        // A assinatura PKCS#1 v1.5 é determinística.
        expect(saida).toEqual([
            'olá', 'olá', assinatura, assinatura, 'verdadeiro', 'válida', 'inválida', 'verdadeiro', 'verdadeiro',
        ]);
    });
});
