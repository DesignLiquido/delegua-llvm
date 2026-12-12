/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Compila e executa programas que exercitam vetores como referências `Vetor*` no heap
// (Fase 0 do plano ARC). A saída do executável é a especificação: o IR sozinho não mostra
// cópias rasas, campos não inicializados ou elementos gravados com o layout errado.
// Precisa do clang para ligar o executável (o ambiente de testes de unidade pode não ter).
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('Vetores como referências no heap - execução', () => {
    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-vetores-'));
    });

    afterAll(() => {
        fs.rmSync(diretorio, { recursive: true, force: true });
    });

    async function compilarEExecutar(nome: string, linhas: string[]): Promise<string[]> {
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
            execFile(executavel, [], { encoding: 'utf-8' }, (erro, stdout) => (erro ? rejeitar(erro) : resolver(stdout)))
        );
        return saida.split(/\r?\n/).filter((linha) => linha !== '');
    }

    it('retorno, cópia de referência, fatiar, mapear, filtrarPor e crescimento', async () => {
        const linhas = await compilarEExecutar('vetores', [
            'funcao criar(): inteiro[] {',
            '    var r: inteiro[] = [3, 1, 2]',
            '    r.adicionar(9)',
            '    retorna r',
            '}',
            'funcao literal(): inteiro[] { retorna [7, 8] }',
            'funcao dobro(x: inteiro): inteiro { retorna x * 2 }',
            'funcao par(x: inteiro): inteiro { retorna x % 2 == 0 }',
            'var v = criar()',
            'escreva(v.tamanho())',
            'v.ordenar()',
            'escreva(v[0])',
            // `var w = v`: mesma referência — adicionar por w é visível em v.
            'var w = v',
            'w.adicionar(100)',
            'escreva(v.tamanho())',
            // Sem anotação: o tipo do elemento vem do vetor de origem, não `qualquer[]`.
            'var f = v.fatiar(1, 3)',
            'escreva(f[0])',
            'var m = v.mapear(dobro)',
            'escreva(m[4])',
            'escreva(v.filtrarPor(par).tamanho())',
            // Literal retornado assume o tipo de elemento declarado pela função.
            'escreva(literal()[1])',
            'var grande: inteiro[] = []',
            'para (var i = 0; i < 100000; i = i + 1) { grande.adicionar(i) }',
            'escreva(grande[99999])',
            // Escrever logo após o último elemento acrescenta (além disso, é erro: Delégua 1.30).
            'grande[100000] = 7',
            'escreva(grande.tamanho())',
        ]);
        expect(linhas).toEqual(['4', '1', '5', '2', '200', '2', '8', '99999', '100001']);
    }, 300000);

    it('campos vetor de classe começam vazios e aceitam adicionar', async () => {
        const linhas = await compilarEExecutar('campos', [
            'classe Pilha {',
            '    itens: inteiro[]',
            '    nomes: texto[]',
            '    empilhar(x: inteiro) { isto.itens.adicionar(x) }',
            '}',
            'classe Caixa {',
            '    itens: texto[]',
            '    construtor(itens: texto[]) { isto.itens = itens }',
            '    todos(): texto[] { retorna isto.itens }',
            '}',
            'var p = Pilha()',
            'p.empilhar(5)',
            'p.empilhar(6)',
            'escreva(p.itens.tamanho())',
            'escreva(p.itens[1])',
            'p.nomes.adicionar("oi")',
            'escreva(p.nomes[0])',
            'var c = Caixa("a,b,c".dividir(","))',
            'escreva(c.todos()[2])',
            'c.itens = ["x", "y"]',
            'escreva(c.itens[1])',
        ]);
        expect(linhas).toEqual(['2', '6', 'oi', 'c', 'y']);
    }, 300000);

    it('para cada sobre texto (variável e literal) e sobre dicionário', async () => {
        const linhas = await compilarEExecutar('para-cada', [
            'var palavra = "abc"',
            'var guardados: texto[] = []',
            // Cada caractere é um texto próprio: guardá-lo num vetor não aponta para a pilha.
            'para cada ch em palavra { guardados.adicionar(ch) }',
            'para cada ch em "xyz" { guardados.adicionar(ch) }',
            'escreva(guardados[0] + guardados[2] + guardados[5])',
            'var d = {"um": 1, "dois": 2}',
            'escreva(d.chaves().tamanho())',
            'para cada k em d { escreva(k) }',
        ]);
        expect(linhas).toEqual(['acz', '2', 'um', 'dois']);
    }, 300000);

    it('vetor de vetores tipado (T[][])', async () => {
        const linhas = await compilarEExecutar('vetor-de-vetores', [
            'var m: inteiro[][] = [[1, 2], [3]]',
            'escreva(m[0][1])',
            'var r: número[][] = [[1.5, 2.5]]',
            'escreva(r[0][1])',
            'var s: texto[][] = [["a", "b"]]',
            'escreva(s[0][1])',
        ]);

        expect(linhas).toEqual(['2', '2.5', 'b']);
    }, 300000);

    it('índices de vetor: fora do intervalo lança, negativo conta do fim', async () => {
        const linhas = await compilarEExecutar('indices-vetor', [
            'var v = [1, 2]',
            'tente { v[5] = 3 } pegue (erro) { escreva(erro) }',
            'tente { escreva(v[5]) } pegue (erro) { escreva(erro) }',
            'var u = [1, 2, 3]',
            'u[-1] += 5',
            'escreva(u, u[-1])',
            'funcao ler_indice(x, i) { retorna x[i] }',
            'tente { escreva(ler_indice([1], 3)) } pegue (erro) { escreva(erro) }',
        ]);

        expect(linhas).toEqual([
            'Índice do vetor fora do intervalo.',
            'Índice do vetor fora do intervalo.',
            '[1, 2, 8] 8',
            'Índice do vetor fora do intervalo.',
        ]);
    }, 300000);

    it('vetores de tipo anotado recusam elementos incompatíveis com a mensagem do núcleo', async () => {
        const linhas = await compilarEExecutar('vetores-tipados', [
            'tente { var a: inteiro[] = [1, "a"] } pegue (erro) { escreva(erro) }',
            'tente { var m: inteiro[][] = [[1], [2, "b"]] } pegue (erro) { escreva(erro) }',
            'var v: inteiro[] = [1, 2]',
            'tente { v[0] = "x" } pegue (erro) { escreva(erro) }',
            'funcao valor() { retorna "q" }',
            'tente { v[1] = valor() } pegue (erro) { escreva(erro) }',
            'escreva(v)',
            'funcao misto() { retorna [3, "z"] }',
            'tente { var w: inteiro[] = misto() } pegue (erro) { escreva(erro) }',
            'funcao soma(p: inteiro[]): inteiro { retorna p.tamanho() }',
            'tente { escreva(soma(misto())) } pegue (erro) { escreva(erro) }',
            'classe C {',
            '    contar(q: texto[]) { retorna q.tamanho() }',
            '}',
            'tente { escreva(C().contar(["a", 1])) } pegue (erro) { escreva(erro) }',
            'var livre = [1, 2]',
            'livre[0] = 5',
            'escreva(livre)',
        ]);

        expect(linhas).toEqual([
            "Elementos de 'a' devem ser do tipo 'inteiro', e não 'texto' (posição 1).",
            "Elementos de 'm[1]' devem ser do tipo 'inteiro', e não 'texto' (posição 1).",
            "Elementos de 'v' devem ser do tipo 'inteiro', e não 'texto'.",
            "Elementos de 'v' devem ser do tipo 'inteiro', e não 'texto'.",
            '[1, 2]',
            "Elementos de 'w' devem ser do tipo 'inteiro', e não 'texto' (posição 1).",
            "Elementos de 'p' devem ser do tipo 'inteiro', e não 'texto' (posição 1).",
            "Elementos de 'q' devem ser do tipo 'texto', e não 'número' (posição 1).",
            '[5, 2]',
        ]);
    }, 300000);

    it('parâmetro T[] recebe vetor de outra disposição e devolve as mudanças a quem chamou', async () => {
        const linhas = await compilarEExecutar('vetores-outra-disposicao', [
            'var w = [1, 2]',
            'funcao f(u: inteiro[]) { escreva(u[0]); u[0]++; u.adicionar(7) }',
            'f(w)',
            'escreva(w)',
            'funcao media(v: número[]): número { retorna (v[0] + v[1]) / 2 }',
            'var inteiros: inteiro[] = [3, 4]',
            'escreva(media(inteiros))',
            'funcao g(d: dicionario<texto, inteiro>): dicionario<texto, inteiro> { retorna d }',
            'escreva(g({"a": 1})["a"])',
            'funcao h(d: dicionário<texto, inteiro[]>) { escreva(d["k"]) }',
            'h({"k": [5]})',
            'classe C {',
            '    construtor(u: inteiro[]) { u[1] = 9 }',
            '    dobrar(u: inteiro[]) { u[0] = u[0] * 2 }',
            '}',
            'var c = C(w)',
            'c.dobrar(w)',
            'escreva(w)',
            'var anonima = funcao(u: inteiro[]) { u[0] = u[0] + 1 }',
            'funcao aplicar(g, v) { g(v) }',
            'aplicar(anonima, w)',
            'escreva(w)',
        ]);

        expect(linhas).toEqual(['1', '[2, 2, 7]', '3.5', '1', '[5]', '[4, 9, 7]', '[5, 9, 7]']);
    }, 300000);
});
