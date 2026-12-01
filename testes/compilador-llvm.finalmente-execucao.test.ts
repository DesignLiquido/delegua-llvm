/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Compila e executa programas com o ARC em modo estrito (DELEGUA_ARC_DEPURACAO=estrito): o
// programa sai com código 99 se alguma alocação gerenciada ainda estiver viva ao terminar.
// A saída confere que nada foi liberado cedo demais; o código de saída, que nada vazou.
// Precisa do clang para ligar o executável (o ambiente de testes de unidade pode não ter).
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

jest.setTimeout(120000);

descrever('finalmente - execução em todas as saídas do tente', () => {
    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-finalmente-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    async function compilarEExecutar(
        nome: string,
        linhas: string[],
        ambiente: NodeJS.ProcessEnv = {}
    ): Promise<string[]> {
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
            execFile(
                executavel,
                [],
                { encoding: 'utf-8', env: { ...process.env, DELEGUA_ARC_DEPURACAO: 'estrito', ...ambiente } },
                (erro, stdout, stderr) =>
                    erro ? rejeitar(new Error(`código de saída ${erro.code}: ${stderr}`)) : resolver(stdout)
            )
        );
        return saida.split(/\r?\n/).filter((linha) => linha !== '');
    }

    it('retorna dentro de tente executa o finalmente depois de avaliar o valor', async () => {
        const linhas = await compilarEExecutar('retorna', [
            'funcao numero(): inteiro {',
            '    var x: inteiro = 1',
            '    tente { retorna x } finalmente {',
            '        x = 2',
            '        escreva("f1")',
            '    }',
            '    retorna 3',
            '}',
            'funcao palavra(nome: texto): texto {',
            '    var t = "a" + nome',
            '    tente { retorna t } finalmente {',
            '        t = "outro" + nome',
            '        escreva("f2 " + t)',
            '    }',
            '    retorna ""',
            '}',
            'funcao temporario(nome: texto): texto {',
            '    tente { retorna "b" + nome } finalmente { escreva("f3 " + nome + "!") }',
            '    retorna ""',
            '}',
            'funcao vetor(): texto[] {',
            '    var v: texto[] = ["x"]',
            '    tente { retorna v } finalmente { v = ["y" + "z"] }',
            '    retorna v',
            '}',
            'funcao semValor() {',
            '    tente { retorna } finalmente { escreva("f4") }',
            '}',
            'escreva(numero())',
            'escreva(palavra("!"))',
            'escreva(temporario("?"))',
            'var v: texto[] = vetor()',
            'escreva(v.juntar(","))',
            'semValor()',
        ]);
        expect(linhas).toEqual(['f1', '1', 'f2 outro!', 'a!', 'f3 ?!', 'b?', 'x', 'f4']);
    });

    it('objetos e qualquer devolvidos sobrevivem ao finalmente', async () => {
        const linhas = await compilarEExecutar('objetos', [
            'classe Caixa {',
            '    nome: texto',
            '    construtor(nome: texto) { isto.nome = nome }',
            '    trocar(outra: texto): texto {',
            '        tente { retorna isto.nome } finalmente { isto.nome = "novo " + outra }',
            '        retorna ""',
            '    }',
            '}',
            'funcao criar(nome: texto): Caixa {',
            '    var c = Caixa(nome + "1")',
            '    tente { retorna c } finalmente { c = Caixa(nome + "2") }',
            '    retorna c',
            '}',
            'funcao direta(nome: texto): Caixa {',
            '    tente { retorna Caixa(nome + "3") } finalmente { escreva("fim " + nome) }',
            '    retorna Caixa("")',
            '}',
            'funcao solto(x) {',
            '    tente { retorna x } finalmente { x = "trocado" + "!" }',
            '}',
            'var a = criar("c")',
            'escreva(a.nome)',
            'escreva(a.trocar("z"))',
            'escreva(a.nome)',
            'var b = direta("d")',
            'escreva(b.nome)',
            'escreva(solto("q" + "w"))',
            'escreva(solto(5))',
        ]);
        expect(linhas).toEqual(['c1', 'c1', 'novo z', 'fim d', 'd3', 'qw', '5']);
    });

    it('tentes aninhados executam os finalmente do mais interno para o mais externo', async () => {
        const linhas = await compilarEExecutar('aninhados', [
            'funcao f(): inteiro {',
            '    tente {',
            '        tente {',
            '            tente { retorna 1 } finalmente { escreva("a") }',
            '        } pegue (erro) { escreva("nunca") }',
            '    } finalmente {',
            '        tente { falhar "x" } pegue (erro) { escreva("b " + erro.mensagem) } finalmente { escreva("c") }',
            '    }',
            '    retorna 2',
            '}',
            'escreva(f())',
            // A pilha de tratadores continua correta depois.
            'tente { falhar "depois" } pegue (erro) { escreva(erro.mensagem) }',
        ]);
        expect(linhas).toEqual(['a', 'b x', 'c', '1', 'depois']);
    });

    it('retorna no pegue e no senão executam o finalmente', async () => {
        const linhas = await compilarEExecutar('pegue', [
            'funcao noPegue(): texto {',
            '    tente { falhar "e" + "1" } pegue (erro) { retorna erro.mensagem } finalmente { escreva("f1") }',
            '    retorna ""',
            '}',
            'funcao noSenao(): texto {',
            '    tente { escreva("corpo") } pegue (erro) { retorna "p" } senão { retorna "s" + "!" } finalmente { escreva("f2") }',
            '    retorna ""',
            '}',
            'escreva(noPegue())',
            'escreva(noSenao())',
        ]);
        expect(linhas).toEqual(['f1', 'e1', 'corpo', 'f2', 's!']);
    });

    it('exceção lançada no pegue ou no senão executa o finalmente e continua propagando', async () => {
        const linhas = await compilarEExecutar('relancar', [
            'tente {',
            '    tente { falhar "1" } pegue (erro) { falhar "2" + erro.mensagem } finalmente { escreva("f1") }',
            '} pegue (erro) { escreva(erro.mensagem) }',
            'tente {',
            '    tente { escreva("ok") } pegue (erro) { escreva("nunca") } senão { falhar "3" } finalmente { escreva("f2") }',
            '} pegue (erro) { escreva(erro.mensagem) }',
            'tente { tente { falhar "4" } finalmente { escreva("f3") } } pegue (erro) { escreva(erro.mensagem) }',
        ]);
        expect(linhas).toEqual(['f1', '21', 'ok', 'f2', '3', 'f3', '4']);
    });

    it('sustar e continua executam o finalmente dos tentes de dentro do laço', async () => {
        const linhas = await compilarEExecutar('lacos', [
            'tente {',
            '    para (var i = 0; i < 4; i = i + 1) {',
            '        tente {',
            '            se i == 1 { continua }',
            '            se i == 2 { sustar }',
            '            escreva("corpo " + texto(i))',
            '        } finalmente { escreva("f " + texto(i)) }',
            '    }',
            '    escreva("fim do laço")',
            '} finalmente { escreva("fora") }',
            'var n = 0',
            'enquanto n < 2 {',
            '    n = n + 1',
            '    tente { continua } pegue (erro) { escreva("nunca") } finalmente { escreva("e " + texto(n)) }',
            '}',
        ]);
        expect(linhas).toEqual(['corpo 0', 'f 0', 'f 1', 'f 2', 'fim do laço', 'fora', 'e 1', 'e 2']);
    });

    it('retorna e sustar no finalmente substituem a saída do tente', async () => {
        const linhas = await compilarEExecutar('substituir', [
            'funcao f(nome: texto): texto {',
            '    tente { retorna "a" + nome } finalmente { retorna "b" + nome }',
            '}',
            'funcao g(): texto {',
            '    tente { falhar "perdida" } finalmente { retorna "engolida" }',
            '}',
            'funcao h(): texto {',
            '    para cada externo em ["1", "2"] {',
            '        tente {',
            // O sustar do finalmente é do laço externo, mesmo saindo de dentro do interno.
            '            para cada interno em ["x", "y"] { retorna externo + interno }',
            '        } finalmente { sustar }',
            '    }',
            '    retorna "depois"',
            '}',
            'escreva(f("!"))',
            'escreva(g())',
            'escreva(h())',
        ]);
        expect(linhas).toEqual(['b!', 'engolida', 'depois']);
    });

    it('função anônima dentro de tente não executa o finalmente de fora', async () => {
        const linhas = await compilarEExecutar('anonima', [
            'funcao f() {',
            '    tente {',
            '        var g = funcao() { retorna 5 }',
            '        escreva(g())',
            '        escreva("corpo")',
            '    } finalmente { escreva("f") }',
            '}',
            'f()',
        ]);
        expect(linhas).toEqual(['5', 'corpo', 'f']);
    });

    it('muitas repetições não vazam nem desequilibram os tratadores', async () => {
        const linhas = await compilarEExecutar('repeticoes', [
            'funcao f(i: inteiro): texto {',
            '    tente {',
            '        se i % 3 == 0 { falhar "e" + texto(i) }',
            '        se i % 3 == 1 { retorna "r" + texto(i) }',
            '    } pegue (erro) { retorna erro.mensagem } finalmente { var lixo = "l" + texto(i) }',
            '    retorna "n"',
            '}',
            'var total = 0',
            'para (var i: inteiro = 0; i < 3000; i = i + 1) { total = total + f(i).tamanho() }',
            'escreva(total > 0)',
        ]);
        expect(linhas).toEqual(['verdadeiro']);
    });
});
