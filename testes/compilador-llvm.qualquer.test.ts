/// <reference types="jest" />
import { execFile, execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { CompiladorLLVM } from '../fontes/compilador-llvm';

// Valores `qualquer` com etiqueta de tipo em tempo de execução.

describe('Compilador - qualquer etiquetado (IR)', () => {
    it('aritmética com parâmetros sem tipo usa delegua_qualquer_operar', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(['funcao media(a, b) { retorna (a + b) / 2 }', 'escreva(media(1, 2))']);

        expect(resultado).toContain('call ptr @delegua_qualquer_operar(i32 1,');
        expect(resultado).toContain('call ptr @delegua_qualquer_operar(i32 4,');
        expect(resultado).not.toMatch(/fdiv ptr|fadd ptr|sitofp ptr/);
    });

    it('comparação com qualquer usa delegua_qualquer_comparar', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(['funcao maior(a, b) { retorna a > b }', 'escreva(maior(3, 2))']);

        expect(resultado).toContain('call i32 @delegua_qualquer_comparar(i32 5,');
    });

    it('argumento escalar para parâmetro sem tipo vai numa caixa etiquetada', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(['funcao f(x) { retorna x }', 'escreva(f(2.5))', 'escreva(f(verdadeiro))']);

        expect(resultado).toContain('call ptr @delegua_qualquer_de_numero(double 2.5');
        expect(resultado).toContain('call ptr @delegua_qualquer_de_logico(i32');
    });

    it('literal de texto aponta para o descritor de texto', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(['escreva("olá")']);

        expect(resultado).toContain('@delegua_descritor_texto = external constant');
        expect(resultado).toMatch(/i32 -1, i32 -1530864102, ptr @delegua_descritor_texto/);
    });

    it('vetor literal com elemento qualquer guarda valores etiquetados', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar(['funcao par(x) { retorna [x, 2] }', 'escreva(par("a"))']);

        expect(resultado).toContain('call ptr @delegua_vetor_criar(i32 2, i32 8, i32 1)');
        expect(resultado).toContain('call ptr @delegua_qualquer_de_numero(double 2');
    });

    it('`fatiar` sobre valor sem tipo não é tomado como texto', async () => {
        const compilador = new CompiladorLLVM();
        const resultado = await compilador.compilar([
            'funcao f(v) {',
            '    var copia = v.fatiar(0)',
            '    copia.ordenar()',
            '    retorna copia',
            '}',
            'escreva(f([2, 1]))',
        ]);

        expect(resultado).toBeTruthy();
    });

});

// Precisa do clang para ligar o executável.
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

descrever('Compilador - qualquer etiquetado (execução)', () => {
    let diretorio = '';
    // Cada caso compila com o ilc e liga com o clang.
    jest.setTimeout(120000);

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-qualquer-'));
    });

    afterAll(() => {
        // No Windows o executável recém-encerrado pode continuar travado por instantes.
        fs.rmSync(diretorio, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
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

    it('aritmética, comparação e texto com valores sem tipo', async () => {
        const linhas = await compilarEExecutar('aritmetica', [
            'funcao divide(a, b) { retorna a / b }',
            'funcao subtrai(a, b) { retorna a - b }',
            'funcao junta(a, b) { retorna a + b }',
            'funcao maior(a, b) { retorna a > b }',
            'funcao descreve(x) { retorna "x=" + texto(x) }',
            'escreva(divide(100, 20))',
            'escreva(divide(7, 2))',
            'escreva(subtrai(5, 3.5))',
            'escreva(junta("a", 1))',
            'escreva(junta(2, 3))',
            'escreva(texto(maior(3, 2)))',
            'escreva(texto(maior("a", "b")))',
            'escreva(descreve(1.5))',
            'escreva(divide(0, 0) == divide(0, 0))',
        ]);

        expect(linhas).toEqual(['5', '3.5', '1.5', 'a1', '5', 'verdadeiro', 'falso', 'x=1.5', 'falso']);
    });

    it('vetores com valores sem tipo', async () => {
        const linhas = await compilarEExecutar('vetores', [
            'funcao par(x) { retorna [x, 2] }',
            'funcao metades(n) {',
            '    var v = []',
            '    var i = 0',
            '    enquanto i < n {',
            '        v.adicionar(i * 0.5)',
            '        i = i + 1',
            '    }',
            '    retorna v',
            '}',
            'escreva(par("a"))',
            'escreva(metades(3))',
        ]);

        expect(linhas).toEqual(['["a", 2]', '[0, 0.5, 1]']);
    });

    it('métodos e índices em valores sem tipo (texto, vetor e dicionário)', async () => {
        const linhas = await compilarEExecutar('metodos', [
            'funcao descrever(x) {',
            '    retorna texto(x.tamanho()) + " " + texto(x.contem("b"))',
            '}',
            'funcao primeiro(x) { retorna x[0] }',
            'funcao avancar(cursor) {',
            '    var i = cursor["posicao"]',
            '    i = cursor["texto"].tamanho()',
            '    cursor["posicao"] = i',
            '    retorna cursor["texto"].subtexto(0, i).maiusculo()',
            '}',
            'funcao trocar(v) {',
            '    v[0] = "x"',
            '    v[2] = 3',
            '    retorna v',
            '}',
            'funcao vazio(linha) {',
            '    var i = 0',
            '    enquanto i < linha.tamanho() {',
            '        se texto(linha[i]).aparar().tamanho() > 0 { retorna falso }',
            '        i = i + 1',
            '    }',
            '    retorna verdadeiro',
            '}',
            'escreva(descrever("abc"))',
            'escreva(descrever(["a", "b"]))',
            'escreva(descrever({"b": 1}))',
            'escreva(primeiro("xyz"))',
            'escreva(primeiro([7, 8]))',
            'var cursor = {"texto": "abc", "posicao": 0}',
            'escreva(avancar(cursor))',
            'escreva(cursor)',
            'escreva(trocar(["a", "b"]))',
            'escreva(texto(vazio(["", " "])) + " " + texto(vazio(["a"])))',
            'escreva("a,b".dividir(",").tamanho())',
        ]);

        expect(linhas).toEqual([
            '3 verdadeiro',
            '2 verdadeiro',
            '1 verdadeiro',
            'x',
            '7',
            'ABC',
            '{texto: abc, posicao: 3}',
            '["x", "b", 3]',
            'verdadeiro falso',
            '2',
        ]);
    });

    it('negação, `e`/`ou` e condições com valores sem tipo', async () => {
        const linhas = await compilarEExecutar('logica', [
            'funcao nega(x) { retorna nao x }',
            'funcao ambos(x, y) { retorna x e y }',
            'funcao algum(x, y) { retorna x ou y }',
            'funcao oposto(x) { retorna -x }',
            'funcao classificar(x) {',
            '    se x { retorna "verdadeiro" }',
            '    retorna "falso"',
            '}',
            'escreva(texto(nega(0)) + " " + texto(nega("a")))',
            'escreva(texto(ambos(1, "")) + " " + texto(algum(nulo, 2)))',
            'escreva(oposto(3), oposto(1.5))',
            'escreva(classificar(""), classificar([1]), classificar(nulo))',
        ]);

        expect(linhas).toEqual(['verdadeiro falso', 'falso verdadeiro', '-3 -1.5', 'falso verdadeiro falso']);
    });

    it('campos e métodos de instâncias de classe em valores sem tipo', async () => {
        const linhas = await compilarEExecutar('objetos', [
            'funcao lerX(o) { retorna o.x }',
            'funcao lerAno(o) { retorna o.ano }',
            'funcao mudar(o, v) {',
            '    o.x = v',
            '    o.nome = "q"',
            '}',
            'funcao somar(o) { retorna o.soma() }',
            'funcao somar2(o, n) { retorna o.soma(n) }',
            'funcao descricao(o) { retorna o.descrever() }',
            // Classes declaradas depois das funções que as usam.
            'classe Ponto {',
            '    x: número',
            '    y: número',
            '    nome: texto',
            '    construtor(x: número, y: número) {',
            '        isto.x = x',
            '        isto.y = y',
            '        isto.nome = "p"',
            '    }',
            '    soma(d = 1) { retorna isto.x + isto.y + d }',
            '    descrever() { retorna isto.nome + "(" + texto(isto.x) + ")" }',
            '}',
            'classe Data {',
            '    ano: inteiro',
            '    construtor(a: inteiro) { isto.ano = a }',
            '    soma(d = 0) { retorna isto.ano + d }',
            '}',
            'var p = Ponto(1, 2)',
            'escreva(lerX(p))',
            'mudar(p, 10)',
            'escreva(p.x, p.nome)',
            'escreva(somar(p), somar2(p, 5))',
            'escreva(somar(Data(2020)), lerAno(Data(1999)))',
            'escreva(lerX({"x": 7}))',
            'escreva(descricao(p))',
        ]);

        expect(linhas).toEqual(['1', '10 q', '13 17', '2020 1999', '7', 'q(10)']);
    });

    it('valores de função e fechamentos (capturas por referência, inclusive depois de retornar)', async () => {
        const linhas = await compilarEExecutar('fechamentos', [
            'funcao aplicar(f, x) { retorna f(x) }',
            'funcao dobro(n) { retorna n * 2 }',
            'escreva(aplicar(dobro, 21))',
            'escreva(aplicar(funcao(n) { retorna n + 1 }, 41))',
            'funcao contador() {',
            '    var total = 0',
            '    retorna funcao() {',
            '        total = total + 1',
            '        retorna total',
            '    }',
            '}',
            'var c = contador()',
            'c()',
            'c()',
            'escreva(c())',
            'var chamado = falso',
            'funcao executar(f) { f() }',
            'executar(funcao() { chamado = verdadeiro })',
            'escreva(chamado)',
            'var lista = []',
            'funcao registrar(nome, f) { lista.adicionar({"nome": nome, "f": f}) }',
            'var prefixo = ">"',
            'registrar("a", funcao() { retorna prefixo + "a" })',
            'registrar("b", funcao() { retorna prefixo + "b" })',
            'prefixo = "#"',
            'var i = 0',
            'enquanto i < lista.tamanho() {',
            '    var item = lista[i]',
            '    var f = item["f"]',
            '    escreva(item["nome"], f())',
            '    i = i + 1',
            '}',
        ]);

        expect(linhas).toEqual(['42', '42', '3', 'verdadeiro', 'a #a', 'b #b']);
    });

    it('laço cujo corpo termina em retorna', async () => {
        const linhas = await compilarEExecutar('laco-retorna', [
            'funcao primeiroPar(v) {',
            '    var i = 0',
            '    enquanto verdadeiro {',
            '        se v[i] % 2 == 0 { retorna v[i] }',
            '        i = i + 1',
            '        se i >= v.tamanho() { retorna -1 }',
            // O corpo do laço termina em `retorna`: não pode haver salto de volta depois dele.
            '        retorna primeiroPar([v[i]])',
            '    }',
            '}',
            'escreva(primeiroPar([3, 8]))',
            'escreva(primeiroPar([3, 5]))',
        ]);

        expect(linhas).toEqual(['8', '-1']);
    });

    it('tipos inferidos pelo avaliador corrigidos pelo compilador', async () => {
        const linhas = await compilarEExecutar('inferencia', [
            // Literal com elementos de tipos diferentes: vetor de qualquer.
            'var casos = [["seno", [-1.0], -0.84], ["x", [2.0], 1.0]]',
            'escreva(casos)',
            // NaN é diferente de si mesmo.
            'var n = 0 / 0',
            'escreva(texto(n != n))',
            // inteiro (tamanho - 1) numa variável que o avaliador tipou como número.
            'funcao ultimo(v) {',
            '    var ultima = v.tamanho() - 1',
            '    retorna ultima',
            '}',
            'escreva(ultimo(["a", "b", "c"]))',
            // `retorna` dentro de `se` dentro de `enquanto`: o valor devolvido continua vivo.
            'funcao entreAspas(t) {',
            '    var i = 1',
            '    var resultado = ""',
            '    enquanto i < t.tamanho() {',
            '        se t[i] == "x" { retorna resultado }',
            '        resultado = resultado + t[i]',
            '        i = i + 1',
            '    }',
            '    retorna nulo',
            '}',
            'escreva(entreAspas("\'abxcd"))',
            // `nao` guardado em variável.
            'funcao normal(c) {',
            '    var resultado = nao (c == " ")',
            '    retorna resultado',
            '}',
            'escreva(texto(normal("a")), texto(normal(" ")))',
        ]);

        expect(linhas).toEqual(['[["seno", [-1], -0.84], ["x", [2], 1]]', 'verdadeiro', '2', 'ab', 'verdadeiro falso']);
    });

    it('ordenar, fatiar, filtrarPor e mapear em vetores sem tipo', async () => {
        const linhas = await compilarEExecutar('metodos-vetor', [
            'funcao ordenarCopia(v) {',
            '    var copia = v.fatiar(0)',
            '    copia.ordenar()',
            '    retorna copia',
            '}',
            'funcao pares(v) { retorna v.filtrarPor(funcao(x) { retorna x % 2 == 0 }) }',
            'funcao dobros(v) { retorna v.mapear(funcao(x) { retorna x * 2 }) }',
            'funcao decrescente(v) { retorna v.ordenar(funcao(a, b) { retorna b - a }) }',
            'funcao porTamanho(v) { retorna v.ordenar(funcao(a, b) { retorna a.tamanho() > b.tamanho() }) }',
            'var numeros = [5, 3, 8, 1]',
            'escreva(ordenarCopia(numeros), numeros)',
            'escreva(pares(numeros), dobros(numeros))',
            'escreva(decrescente([2, 9, 4]))',
            'escreva(porTamanho(["ccc", "a", "bb"]))',
            'escreva(ordenarCopia(["pera", "uva", "abacaxi"]))',
            'var fator = 10',
            'funcao escalar(v) { retorna v.mapear(funcao(x) { retorna x * fator }) }',
            'escreva(escalar([1, 2]))',
        ]);

        expect(linhas).toEqual([
            '[1, 3, 5, 8] [5, 3, 8, 1]',
            '[8] [10, 6, 16, 2]',
            '[9, 4, 2]',
            '["a", "bb", "ccc"]',
            '["abacaxi", "pera", "uva"]',
            '[10, 20]',
        ]);
    });

    it('literal de vetor de dicionários e escrita por índice em vetor de qualquer', async () => {
        const linhas = await compilarEExecutar('vetor-dicionarios', [
            // O literal tem tipo `vetor` no AST: os elementos são dicionários, não vetores.
            'var tabela = [{"nome": "a", "dia": 1}, {"nome": "b", "dia": 2}]',
            'funcao listar() {',
            '    var i = 0',
            '    enquanto i < tabela.tamanho() {',
            '        var item = tabela[i]',
            '        escreva(item["nome"], item["dia"])',
            '        i = i + 1',
            '    }',
            '}',
            'listar()',
            // `posicoes[q] = p` com `p` número num vetor sem tipo: o valor vai etiquetado.
            'funcao ordenarPosicoes(dias) {',
            '    var posicoes = []',
            '    var p = 0',
            '    enquanto p < dias.tamanho() {',
            '        var q = posicoes.tamanho()',
            '        posicoes.adicionar(p)',
            '        enquanto q > 0 e dias[posicoes[q - 1]] > dias[p] {',
            '            posicoes[q] = posicoes[q - 1]',
            '            q = q - 1',
            '        }',
            '        posicoes[q] = p',
            '        p = p + 1',
            '    }',
            '    retorna posicoes',
            '}',
            'escreva(ordenarPosicoes([30, 10, 20]))',
        ]);

        expect(linhas).toEqual(['a 1', 'b 2', '[1, 2, 0]']);
    });

    it('texto conta caracteres; inteiro() de valor sem tipo não transborda; caixa com acentos', async () => {
        const linhas = await compilarEExecutar('texto-caracteres', [
            'var t: texto = "Açaí é ótimo"',
            'escreva(t.tamanho(), t[1], t[3], t.subtexto(0, 4), t.encontrar("ótimo"), t.inverter())',
            'var letras = ""',
            'para cada c em "ãé" { letras = letras + "[" + c + "]" }',
            'escreva(letras)',
            'escreva("JOÃO ÇÉ".minusculo(), "joão çé".maiusculo())',
            // Parte inteira de valor sem tipo além de 32 bits.
            'funcao piso(x) {',
            '    var truncado = inteiro(x)',
            '    se truncado > x { retorna truncado - 1 }',
            '    retorna truncado',
            '}',
            'escreva(texto(piso(100000000000000.7) == 100000000000000), texto(piso(-2.5)))',
        ]);

        expect(linhas).toEqual([
            '12 ç í Açaí 7 omitó é íaçA',
            '[ã][é]',
            'joão çé JOÃO ÇÉ',
            'verdadeiro -3',
        ]);
    });

    it('classes com argumentos sem tipo, campos tipados recebendo qualquer e vetores de lógico', async () => {
        const linhas = await compilarEExecutar('campos-tipados', [
            'funcao civil(d) { retorna [2024, d, 15] }',
            'classe Data {',
            '    ano: número',
            '    dia: inteiro',
            '    nome: texto',
            '    construtor(d, sufixo = "!") {',
            '        var c = civil(d)',
            '        isto.ano = c[0]',
            '        isto.dia = c[2]',
            '        isto.nome = texto(c[1]) + sufixo',
            '    }',
            '    dobroDoDia() { retorna isto.dia * 2 }',
            '}',
            'var x = Data(3)',
            'escreva(x.ano, x.dia, x.nome)',
            // Instância capturada por função anônima: o slot é uma célula.
            'funcao executar(f) { f() }',
            'executar(funcao() {',
            '    var p = Data(4, "?")',
            '    executar(funcao() { escreva(p.nome, p.dobroDoDia()) })',
            '})',
            // Vetor de lógico: 1 byte por elemento, lido igual pelo código tipado e pelo `qualquer`.
            'var m = [verdadeiro, falso, verdadeiro]',
            'm.adicionar(falso)',
            'funcao terceiro(v) { retorna v[2] }',
            'escreva(m, texto(terceiro(m)))',
        ]);

        expect(linhas).toEqual(['2024 15 3!', '4? 30', '[verdadeiro, falso, verdadeiro, falso] verdadeiro']);
    });

    it('números escritos como no interpretador (menor representação exata, sem %g)', async () => {
        const linhas = await compilarEExecutar('formatacao-numeros', [
            'var grande: número = 1704067200000',
            'var soma: número = 0.1 + 0.2',
            'escreva(grande, soma, 1000000000000000000000, 0.00000015, 0.000001, -2.5, 0.0 - 0.0)',
            'var n = 123456789.125',
            'escreva("valor: " + texto(n), "${grande}")',
            'funcao identidade(x) { retorna x }',
            'escreva(identidade(1704067200000), [1.25, 1704067200000, 1 / 3])',
            'var v: número[] = [0.1, 10 ** 100]',
            'escreva(v.juntar(";"))',
        ]);

        expect(linhas).toEqual([
            '1704067200000 0.30000000000000004 1e+21 1.5e-7 0.000001 -2.5 0',
            'valor: 123456789.125 1704067200000',
            '1704067200000 [1.25, 1704067200000, 0.3333333333333333]',
            '0.1;1e+100',
        ]);
    });

    it('exceção que atravessa uma chamada de função, mapear, filtrarPor ou ordenar não vaza', async () => {
        const linhas = await compilarEExecutar('excecao-atravessa-chamada', [
            'funcao proteger(f) { tente { f() } pegue (erro) { escreva(erro.mensagem) } }',
            'proteger(funcao() { falhar "chamada" })',
            'funcao mapa(v, f) { tente { v.mapear(f) } pegue { escreva("mapear") } }',
            'mapa([10, 20, 30], funcao(x) { se x > 15 { falhar "x" } retorna texto(x) })',
            'funcao filtro(v, f) { tente { v.filtrarPor(f) } pegue { escreva("filtrar") } }',
            'filtro([10, 20, 30], funcao(x) { se x > 15 { falhar "x" } retorna verdadeiro })',
            'funcao ordem(v, f) { tente { v.ordenar(f) } pegue { escreva("ordenar", v) } }',
            'ordem([30, 20, 10], funcao(a, b) { falhar "x" retorna a - b })',
            // Versões tipadas.
            'funcao dobro(x: inteiro): inteiro { se x > 1 { falhar "x" } retorna x * 2 }',
            'funcao nome(x: texto): texto { se x == "b2" { falhar "x" } retorna x + "!" }',
            'var v: inteiro[] = [1, 2, 3]',
            'var t: texto[] = ["a" + texto(1), "b" + texto(2)]',
            'tente { var r = v.mapear(dobro) } pegue { escreva("inteiros") }',
            'tente { var r = t.mapear(nome) } pegue { escreva("textos", t) }',
            // Comparador que lança no meio da intercalação: o vetor fica intacto.
            'var chamadas = 0',
            'funcao comparar(a: texto, b: texto): inteiro {',
            '    chamadas = chamadas + 1',
            '    se chamadas > 3 { falhar "x" }',
            '    retorna 1',
            '}',
            'var o: texto[] = ["p" + texto(1), "q" + texto(2), "r" + texto(3), "s" + texto(4)]',
            'tente { o.ordenar(comparar) } pegue { escreva("intercalação", o) }',
        ]);

        expect(linhas).toEqual([
            'chamada',
            'mapear',
            'filtrar',
            'ordenar [30, 20, 10]',
            'inteiros',
            'textos ["a1", "b2"]',
            'intercalação ["p1", "q2", "r3", "s4"]',
        ]);
    });

    it('mapear em vetor de texto e parâmetros reatribuídos não mudam a variável de quem chamou', async () => {
        const linhas = await compilarEExecutar('parametros-reatribuidos', [
            'funcao semTipo(x) { x = x + "!" x = x + "?" retorna x }',
            'funcao comTexto(s: texto): texto { s = s + "!" retorna s }',
            'funcao comVetor(v: texto[]): texto[] { v = ["n" + texto(9)] retorna v }',
            'funcao comInteiro(n: inteiro): inteiro { n = n + 1 n++ retorna n }',
            'funcao laco(s) { para (var i = 0; i < 3; i++) { s = s + texto(i) } retorna s }',
            'classe P {',
            '    nome: texto',
            '    construtor(n: texto) { n = n + "c" isto.nome = n }',
            '    sufixo(t) { t = t + "m" retorna t }',
            '}',
            'funcao comObjeto(p: P): texto { p = P("novo") retorna p.nome }',
            'var a = "x" + texto(1)',
            'var l: texto[] = ["k" + texto(1), "k" + texto(2)]',
            'var k: inteiro = 5',
            'var p = P(a)',
            'var f = funcao(z) { z = z + "f" retorna z }',
            'escreva(semTipo(a), comTexto(a), laco(a), f(a), a)',
            'escreva(comVetor(l), l.mapear(comTexto), l)',
            'escreva(comInteiro(k), k)',
            'escreva(p.nome, p.sufixo(a), comObjeto(p), p.nome, a)',
        ]);

        expect(linhas).toEqual([
            'x1!? x1! x1012 x1f x1',
            '["n9"] ["k1!", "k2!"] ["k1", "k2"]',
            '7 5',
            'x1c x1m novoc x1c x1',
        ]);
    });

    it('atribuição composta avalia todo o lado direito antes', async () => {
        const linhas = await compilarEExecutar('atribuicao-composta-precedencia', [
            'var n = 10',
            'n -= 2 + 3',
            'escreva(n)',
            'n *= 1 + 1',
            'escreva(n)',
            'var v: inteiro[] = [20]',
            'v[0] /= 2 + 3',
            'escreva(v[0])',
        ]);

        expect(linhas).toEqual(['5', '10', '4']);
    });

    it('atribuição composta em variáveis, parâmetros, campos, vetores e dicionários', async () => {
        const linhas = await compilarEExecutar('atribuicao-composta', [
            'var n: inteiro = 7',
            'n += 2',
            'n -= 1',
            'n *= 3',
            'n %= 10',
            'escreva(n)',
            'n /= 2',
            'n += 2.5',
            'escreva(n)',
            'var l: longo = 7',
            'l += 2',
            'var x: número = 7',
            'x += 2',
            'x /= 2',
            'var t: texto = "a"',
            't += "b" + texto(1)',
            'escreva(l, x, t)',
            'funcao f(a: inteiro, b, c: texto) {',
            '    a += 2',
            '    b += 2',
            '    c += "!"',
            '    escreva(a, b, c)',
            '}',
            'f(n, 1, t)',
            'classe C {',
            '    n: inteiro',
            '    t: texto',
            '    construtor() { isto.n = 1 isto.t = "c" }',
            '    somar(q) { isto.n += q isto.t += "d" }',
            '}',
            'var c = C()',
            'c.somar(2)',
            'c.n += 5',
            'escreva(c.n, c.t)',
            'var v: inteiro[] = [1, 2]',
            'v[0] += 5',
            'var w: texto[] = ["a"]',
            'w[0] += "x" + texto(1)',
            'var d = {"a": 1}',
            'd["a"] += 2',
            'escreva(v, w, d["a"])',
        ]);

        expect(linhas).toEqual([
            '4',
            '4',
            '9 4.5 ab1',
            '6 3 ab1!',
            '8 cd',
            '[6, 2] ["ax1"] 3',
        ]);
    });

    it('divisão inteira arredonda para baixo, como no interpretador', async () => {
        const linhas = await compilarEExecutar('divisao-inteira', [
            'var i: inteiro = -7',
            'var s: inteiro = 7',
            'var dois: inteiro = 2',
            'var menos: inteiro = -2',
            'escreva(i \\ dois, s \\ menos, i \\ menos, s \\ dois, i \\ 7, s \\ 2)',
            'funcao dividir(a, b) { retorna a \\ b }',
            'escreva(dividir(i, dois), dividir(s, menos), dividir(i, menos), dividir(-7.5, 2), dividir(7.5, 2))',
            'var x: número = -7.5',
            'escreva(x \\ 2, 7.5 \\ 2)',
            'var l: longo = -7',
            'var m: longo = 2',
            'escreva(l \\ m, dividir(l, m))',
            'i \\= 2',
            'x \\= 2',
            'escreva(i, x)',
        ]);

        expect(linhas).toEqual(['-4 -4 3 3 -1 3', '-4 -4 3 -4 3', '-4 3', '-4 -4', '-4 -4']);
    });

    it('resto tem o sinal do divisor, como no interpretador', async () => {
        const linhas = await compilarEExecutar('resto', [
            'var i: inteiro = -7',
            'var s: inteiro = 7',
            'var dois: inteiro = 2',
            'var menos: inteiro = -2',
            'escreva(i % dois, s % menos, i % menos, s % dois, i % 7, i % 2)',
            'funcao resto(a, b) { retorna a % b }',
            'escreva(resto(i, dois), resto(s, menos), resto(i, menos), resto(-7.5, 2), resto(7.5, -2))',
            'var x: número = -7.5',
            'escreva(x % 2, 7.5 % 2, -8 % 2)',
            'var l: longo = -7',
            'var m: longo = 2',
            'escreva(l % m, resto(l, m))',
            'funcao confere(a: inteiro, b: inteiro): inteiro { retorna (a \\ b) * b + a % b }',
            'escreva(confere(i, dois), confere(s, menos), confere(i, menos), confere(s, dois))',
            'i %= 2',
            'x %= 2',
            'escreva(i, x)',
        ]);

        expect(linhas).toEqual(['1 -1 -1 1 0 1', '1 -1 -1 0.5 -0.5', '0.5 1.5 0', '1 1', '-7 7 -7 7', '1 0.5']);
    });

    it('argumentos `qualquer` para parâmetros escalares são convertidos pela etiqueta', async () => {
        const linhas = await compilarEExecutar('argumentos-qualquer', [
            'funcao i(a: inteiro): inteiro { retorna a + 1 }',
            'funcao n(a: número): número { retorna a + 0.5 }',
            'funcao g(a: longo): longo { retorna a + 1 }',
            'funcao l(a: lógico): texto { se a { retorna "sim" } retorna "não" }',
            'classe C {',
            '    x: inteiro',
            '    construtor(a: inteiro, b: texto) { isto.x = a }',
            '    somar(a: inteiro, b: número): número { retorna a + b }',
            '}',
            'funcao testar(q, d) {',
            '    var local = d["a"]',
            '    var c = C(d["a"], d["b"])',
            '    escreva(i(q), n(q), g(q), l(q > 5))',
            '    escreva(i(d["a"]), n(d["a"]), l(d["c"]), i(local), n(local))',
            '    escreva(c.x, c.somar(q, d["a"]), c.somar(local, local))',
            '}',
            'testar(3, {"a": 7, "b": "bb", "c": verdadeiro})',
        ]);

        expect(linhas).toEqual(['4 3.5 4 não', '8 7.5 sim 8 7.5', '7 10 14']);
    });

    it('`vetor` sem tipo de elemento aceita vetores de qualquer disposição', async () => {
        const linhas = await compilarEExecutar('vetor-sem-elemento', [
            'funcao somar(v: vetor): número {',
            '    var total: número = 0',
            '    para (var i: inteiro = 0; i < v.tamanho(); i = i + 1) { total = total + v[i] }',
            '    retorna total',
            '}',
            'funcao numeros(): vetor { retorna [1, 2.5] }',
            'funcao repassar(v) {',
            '    var lista: vetor = v',
            '    escreva(lista.tamanho(), lista[0], lista)',
            '}',
            'classe Caixa {',
            '    itens: vetor',
            '    construtor() { isto.itens = [] }',
            '    guardar(item) { isto.itens.adicionar(item) }',
            '}',
            'var d = {"n": [1, 2, 3], "t": ["a"]}',
            'var doDicionario: vetor = d["n"]',
            'doDicionario.adicionar(4)',
            'var daFuncao: vetor = numeros()',
            'escreva(somar(doDicionario), somar([1, 2]), daFuncao[1], d["n"])',
            'repassar(["a", "b"])',
            'repassar([7])',
            'repassar(d["t"])',
            // Elementos de tipos diferentes, e reatribuição com outra disposição.
            'var misto: vetor = [1]',
            'misto.adicionar("x")',
            'misto[0] = verdadeiro',
            'escreva(misto)',
            'misto = numeros()',
            'misto = [1]',
            'misto.adicionar("y")',
            'escreva(misto)',
            'var caixa = Caixa()',
            'caixa.guardar(1)',
            'caixa.guardar("z")',
            'escreva(caixa.itens, caixa.itens.tamanho())',
        ]);

        expect(linhas).toEqual([
            '10 3 2.5 [1, 2, 3, 4]',
            '2 a ["a", "b"]',
            '1 7 [7]',
            '1 a ["a"]',
            '[verdadeiro, "x"]',
            '[1, "y"]',
            '[1, "z"] 2',
        ]);
    });

    it('para cada sobre valores sem tipo: vetor, dicionário e texto', async () => {
        const linhas = await compilarEExecutar('para-cada-qualquer', [
            'funcao percorrer(v) {',
            '    var saida = ""',
            '    para cada x em v {',
            '        se x == "b" { continua }',
            '        saida = saida + "<" + texto(x) + ">"',
            '    }',
            '    escreva(saida)',
            '}',
            'percorrer(["a", "b", "c"])',
            'percorrer([1, 2.5])',
            'percorrer({"x": 1, "y": 2})',
            'percorrer("olá")',
            'percorrer([])',
            'funcao duasVezes(v, w) {',
            '    para cada x em v { escreva(x) }',
            '    v = w',
            '    para cada x em v { escreva(x) }',
            '}',
            'duasVezes([1], ["dois", "três"])',
            'tente { percorrer(5) } pegue (erro) { escreva(erro.mensagem) }',
        ]);

        expect(linhas).toEqual([
            '<a><c>',
            '<1><2.5>',
            '<x><y>',
            '<o><l><á>',
            '1',
            'dois',
            'três',
            'Valor do tipo número não pode ser percorrido com `para cada`.',
        ]);
    });

    it('variável escalar iniciada com `qualquer` é convertida pela etiqueta', async () => {
        const linhas = await compilarEExecutar('escalar-de-qualquer', [
            'funcao f(q, d: dicionário) {',
            '    var a: inteiro = d["n"]',
            '    var b: número = d["n"]',
            '    var c: lógico = d["l"]',
            '    var l: longo = d["n"]',
            '    var g: inteiro = q',
            '    var h: número = q',
            '    se c { escreva(a, b, l, g, h) }',
            '    d["n"] = d["n"] + 1',
            '    var depois: inteiro = d["n"]',
            '    escreva(depois)',
            '}',
            'f(3, {"n": 7, "l": verdadeiro})',
        ]);

        expect(linhas).toEqual(['7 7 7 3 3', '8']);
    });

    it('para cada sobre texto: parâmetro, campo, variável capturada e expressão', async () => {
        const linhas = await compilarEExecutar('para-cada-texto', [
            'funcao juntar(s: texto): texto {',
            '    var saida: texto = ""',
            '    para cada c em s { saida = saida + c + "." }',
            '    retorna saida',
            '}',
            'classe K {',
            '    t: texto',
            '    construtor(a: texto) {',
            '        isto.t = a',
            '        para cada x em a { escreva("construtor", x) }',
            '    }',
            '    percorrer(z: texto) {',
            '        para cada x em isto.t { escreva("campo", x) }',
            '        para cada x em z { escreva("parâmetro", x) }',
            '    }',
            '}',
            'funcao capturar(s: texto) {',
            '    var f = funcao() { para cada x em s { escreva("captura", x) } }',
            '    f()',
            '}',
            'escreva(juntar("olá"), juntar(""))',
            'var k = K("é")',
            'k.percorrer("b")',
            'capturar("c")',
            'para cada x em k.t { escreva("externo", x) }',
        ]);

        expect(linhas).toEqual([
            'o.l.á. ',
            'construtor é',
            'campo é',
            'parâmetro b',
            'captura c',
            'externo é',
        ]);
    });

    it('funções nomeadas dentro de funções: capturas, recursão e uso como valor', async () => {
        const linhas = await compilarEExecutar('funcoes-aninhadas', [
            'funcao externa(base: inteiro) {',
            '    var total = 10',
            '    funcao somar(x: inteiro): inteiro { retorna x + base + total }',
            '    funcao fatorial(n) {',
            '        se n <= 1 { retorna 1 }',
            '        retorna n * fatorial(n - 1)',
            '    }',
            '    total = 20',
            '    var g = somar',
            '    escreva(somar(1), fatorial(5), somar(2) + 1, g(3))',
            '    retorna somar',
            '}',
            'var f = externa(100)',
            'escreva(f(4))',
            'funcao usar(h, v) { retorna h(v) }',
            'funcao passar() {',
            '    funcao dobro(n) { retorna n * 2 }',
            '    retorna usar(dobro, 4)',
            '}',
            'classe K {',
            '    metodo(x) {',
            '        funcao auxiliar(y) { retorna y + x }',
            '        retorna auxiliar(1)',
            '    }',
            '}',
            'var k = K()',
            'escreva(passar(), k.metodo(5))',
            'se verdadeiro {',
            '    funcao dentro(a) { retorna a + "!" }',
            '    escreva(dentro("oi"))',
            '}',
        ]);

        expect(linhas).toEqual(['121 120 123 123', '124', '8 6', 'oi!']);
    });

    it('parâmetros variádicos em métodos de valores sem tipo e em valores de função', async () => {
        const linhas = await compilarEExecutar('variadicos-qualquer', [
            'classe K {',
            '    rota(nome, ...resto) {',
            '        se nome == "erro" { falhar "x" }',
            '        escreva(nome, resto.tamanho(), resto)',
            '        retorna resto',
            '    }',
            '}',
            'funcao usar(o) {',
            '    o.rota("a")',
            '    o.rota("b", 1, "dois")',
            '    tente { o.rota("erro", "y" + texto(1)) } pegue { escreva("pego") }',
            '    retorna o.rota("z", [1])',
            '}',
            'escreva(usar(K()))',
            'var f = funcao(...xs) { retorna xs }',
            'escreva(f(), f(1, "a" + texto(2)))',
            'funcao g(a, ...xs) { escreva(a, xs) }',
            'funcao chamar(h) { h("p", "q", "r") }',
            'chamar(g)',
            'tente { chamar(funcao(...ys) { falhar "v" + ys[0] }) } pegue (erro) { escreva(erro.mensagem) }',
        ]);

        expect(linhas).toEqual([
            'a 0 []',
            'b 2 [1, "dois"]',
            'pego',
            'z 1 [[1]]',
            '[[1]]',
            '[] [1, "a2"]',
            'p ["q", "r"]',
            'vp',
        ]);
    });

    it('campos `qualquer` recebem escalares em caixas etiquetadas', async () => {
        const linhas = await compilarEExecutar('campo-qualquer-escalar', [
            'classe R {',
            '    s: qualquer',
            '    construtor(a: inteiro, b: lógico) {',
            '        isto.s = a',
            '        escreva(isto.s)',
            '        isto.s = b',
            '        escreva(isto.s)',
            '        isto.s = [a]',
            '        escreva(isto.s)',
            '        isto.s = nulo',
            '        escreva(isto.s)',
            '        var l = a + 1',
            '        isto.s = l',
            '    }',
            '    status(codigo: inteiro): R {',
            '        isto.s = codigo',
            '        retorna isto',
            '    }',
            '}',
            'funcao usar(o) { o.status(201).status(202) }',
            'var r = R(3, verdadeiro)',
            'escreva(r.s)',
            'r.s = 1.5',
            'r.s += 1',
            'escreva(r.s)',
            'usar(r)',
            'escreva(r.s)',
        ]);

        expect(linhas).toEqual(['3', 'verdadeiro', '[3]', 'nulo', '4', '2.5', '202']);
    });

    it('variável iniciada com nulo e propriedade de escalar', async () => {
        const linhas = await compilarEExecutar('nulo-e-escalar', [
            'funcao f(d: dicionário) {',
            '    var codigo = nulo',
            '    se d.contem("c") { codigo = d["c"] }',
            '    var r: dicionário = {}',
            '    r[texto(codigo)] = 1',
            '    escreva(codigo, r)',
            '}',
            'f({"c": 200})',
            'f({})',
            'var global = nulo',
            'funcao definir() { global = "g" + texto(1) }',
            'definir()',
            'escreva(global)',
            'var v = [1]',
            'tente { escreva(v[0].algo) } pegue (erro) { escreva(erro.mensagem) }',
        ]);

        expect(linhas).toEqual([
            '200 {200: 1}',
            'nulo {nulo: 1}',
            'g1',
            "Propriedade 'algo' não existe em valores do tipo número.",
        ]);
    });

    it('interpolação de expressões, valores sem tipo, parâmetros e variáveis capturadas', async () => {
        const linhas = await compilarEExecutar('interpolacao-expressoes', [
            'classe P {',
            '    nome: texto',
            '    idade: inteiro',
            '    construtor(n: texto, i: inteiro) {',
            '        isto.nome = n',
            '        isto.idade = i',
            '    }',
            '    descrever() { retorna "eu ${isto.nome} ${isto.idade + 1}" }',
            '}',
            'var p = P("Ana", 30)',
            'var d = {"a": {"b": 7}}',
            'var n: inteiro = 3',
            "escreva(\"${p.nome} tem ${p.idade} e ${n + 1}; ${n}; 100% ${d['a']['b']}\")",
            'escreva(p.descrever())',
            'funcao f(q, t: texto, i: inteiro, l: inteiro[]) { escreva("${q}-${t}-${t.maiusculo()}-${i}-${l}") }',
            'f([1, "a"], "x", 5, [2])',
            'funcao g(w) { retorna funcao() { retorna "captura ${w}" } }',
            'var h = g(d)',
            'escreva(h())',
        ]);

        expect(linhas).toEqual([
            'Ana tem 30 e 4; 3; 100% 7',
            'eu Ana 31',
            '[1, "a"]-x-X-5-[2]',
            'captura {a: {b: 7}}',
        ]);
    });

    it('mapear, filtrarPor e ordenar em vetores tipados com qualquer função', async () => {
        const linhas = await compilarEExecutar('callbacks-vetores-tipados', [
            // Variável com valor de função.
            'funcao variaveis(f, g, h) {',
            '    var v: inteiro[] = [3, 1, 2]',
            '    escreva(v.mapear(f), v.filtrarPor(g))',
            '    v.ordenar(h)',
            '    escreva(v)',
            '}',
            'variaveis(funcao(n) { retorna n * 2 }, funcao(n) { retorna n > 1 }, funcao(a, b) { retorna a - b })',
            // Capturas, inclusive de `isto` e em textos.
            'funcao capturas(fator: inteiro, p: texto) {',
            '    var v: inteiro[] = [1, 2]',
            '    var t: texto[] = ["a", "b"]',
            '    escreva(v.mapear(funcao(n: inteiro): inteiro { retorna n * fator }))',
            '    escreva(v.filtrarPor(funcao(n: inteiro): lógico { retorna n * fator > 5 }))',
            '    escreva(t.mapear(funcao(x: texto): texto { retorna p + x }), t.filtrarPor(funcao(x) { retorna x == "b" }))',
            '}',
            'capturas(5, "z")',
            'classe K {',
            '    fator: inteiro',
            '    construtor() { isto.fator = 3 }',
            '    aplicar(v: inteiro[]) { retorna v.mapear(funcao(n) { retorna n * isto.fator }) }',
            '}',
            'var k = K()',
            'escreva(k.aplicar([1, 2]))',
            // O resultado tem outro tipo.
            'var w = [1, 2]',
            'var textos = w.mapear(funcao(x) { retorna "n" + texto(x) })',
            'escreva(textos[1], textos, ["a", "bb"].mapear(funcao(x) { retorna x.tamanho() }))',
            // Funções globais e caminho direto.
            'var dobro = funcao(n) { retorna n * 2 }',
            'funcao triplo(n: número): número { retorna n * 3 }',
            'escreva(mapear(w, dobro), encontrar(w, funcao(n) { retorna n > 1 }), w.mapear(triplo))',
            'funcao interna() {',
            '    funcao local(n) { retorna n + 10 }',
            '    var v: inteiro[] = [1]',
            '    escreva(v.mapear(local))',
            '}',
            'interna()',
        ]);

        expect(linhas).toEqual([
            '[6, 2, 4] [3, 2]',
            '[1, 2, 3]',
            '[5, 10]',
            '[2]',
            '["za", "zb"] ["b"]',
            '[3, 6]',
            'n2 ["n1", "n2"] [1, 2]',
            '[2, 4] [2] [3, 6]',
            '[11]',
        ]);
    });

    it('vetor de `qualquer` num destino tipado é convertido para a disposição dele', async () => {
        const linhas = await compilarEExecutar('vetor-qualquer-para-tipado', [
            'var d = {"n": [1, 2, 3], "t": ["a"], "l": [verdadeiro, falso]}',
            'var l: inteiro[] = d["n"]',
            'var t: texto[] = d["t"]',
            'var b: lógico[] = d["l"]',
            'escreva(l[1], l, t[0], b)',
            'l = d["n"]',
            'escreva(l[2])',
            'funcao somar(v: inteiro[]): inteiro { retorna v[0] + v[1] }',
            'funcao obter(): inteiro[] { retorna d["n"] }',
            'var o: inteiro[] = obter()',
            'escreva(somar(d["n"]), o[2])',
            'classe K {',
            '    itens: inteiro[]',
            '    construtor(v: inteiro[]) { isto.itens = v }',
            '    trocar(v) { isto.itens = v }',
            '    somar(v: inteiro[]) { retorna v[0] + isto.itens[0] }',
            '}',
            'var k = K(d["n"])',
            'escreva(k.itens[1], k.somar(d["n"]))',
            'k.trocar([5, 6])',
            'funcao dinamico(x, f) { retorna x.somar([7, 8]) + f([1, 2]) }',
            'escreva(k.itens[1], dinamico(k, somar))',
            // Mesma disposição: é o próprio vetor, não uma cópia.
            't.adicionar("b")',
            'escreva(d["t"])',
            'tente { var x: inteiro[] = d["n"][0] } pegue (erro) { escreva(erro.mensagem) }',
        ]);

        expect(linhas).toEqual([
            '2 [1, 2, 3] a [verdadeiro, falso]',
            '3',
            '3 3',
            '2 2',
            '6 15',
            '["a", "b"]',
            'Valor do tipo número não é um vetor.',
        ]);
    });

    it('lógicos são escritos como verdadeiro e falso, como no interpretador', async () => {
        const linhas = await compilarEExecutar('escreva-logico', [
            'var a: lógico = verdadeiro',
            'var b = falso',
            'escreva(a, b, verdadeiro, 1 > 2, nao a, a e b, "x" == "x")',
            'escreva(texto(a), "" + a, "i ${a} ${b}", "a" + (1 == 2))',
            'escreva("abc".inclui("z"), [1, 2].inclui(2), {"a": 1}.contem("a"), "a".comecaCom("a"))',
            'funcao f(x: lógico) { escreva(x, "p" + texto(x), "${x}") }',
            'f(b)',
            'classe K {',
            '    l: lógico',
            '    construtor() { isto.l = verdadeiro }',
            '    negar(): lógico { retorna nao isto.l }',
            '}',
            'var k = K()',
            'escreva(k.l, k.negar(), "${k.l}")',
            'var v = [verdadeiro, falso]',
            'escreva(v[1], v)',
            'para cada x em v { escreva(x) }',
            'escreva(a) escreva(b)',
        ]);

        expect(linhas).toEqual([
            'verdadeiro falso verdadeiro falso falso falso verdadeiro',
            'verdadeiro verdadeiro i verdadeiro falso afalso',
            'falso verdadeiro verdadeiro verdadeiro',
            'falso pfalso falso',
            'verdadeiro falso verdadeiro',
            'falso [verdadeiro, falso]',
            'verdadeiro',
            'falso',
            'verdadeiro',
            'falso',
        ]);
    });

    it('escreva de parâmetros escalares e concatenação de texto com outros tipos', async () => {
        const linhas = await compilarEExecutar('concatenacao-tipos', [
            'funcao f(n: inteiro, x: número, l: lógico, g: longo) {',
            '    escreva(n, x, l, g)',
            '    escreva("" + n + x + l + g)',
            '}',
            'f(1, 2.5, verdadeiro, 9999999999)',
            'var a = 5',
            'var v: inteiro[] = [1, 2]',
            'escreva("x" + a, a + "y", "z" + 1.5, 1 + 2 + "x" + 1 + 2, "v" + v + {"k": 1})',
            'var s = "n" + a',
            'para (var i = 0; i < 3; i++) { s = s + i }',
            'escreva(s, ("t" + verdadeiro).tamanho(), "1" == "" + 1)',
        ]);

        expect(linhas).toEqual([
            '1 2.5 verdadeiro 9999999999',
            '12.5verdadeiro9999999999',
            'x5 5y z1.5 3x12 v[1, 2]{k: 1}',
            'n5012 11 verdadeiro',
        ]);
    });

    it('`+` junta vetores, mescla dicionários e mostra nulo, como no interpretador', async () => {
        const linhas = await compilarEExecutar('adicao-colecoes-e-nulo', [
            'var a = [1]',
            'var b = a + [2]',
            'a.adicionar(9)',
            'escreva(a, b, b[1], b.tamanho())',
            'var t: texto[] = ["x" + texto(1)]',
            'var u: texto[] = t + ["y"]',
            'escreva(u, u[0], [1] + ["x"], [] + [1])',
            'var i: inteiro[] = [1, 2]',
            'var k: inteiro[] = i + i',
            'k += [7]',
            'escreva(k, k[4], i + a)',
            'escreva({"a": 1, "b": 2} + {"b": 3, "c": 4})',
            // Aritmética com nulo é erro desde Delégua 1.30; com texto, concatena.
            'escreva("" + nulo, nulo + "x", [1] + "x", [1] + 2)',
            'var z: texto = nulo',
            'escreva(z, z + "x", "${z}")',
            'z += "y"',
            'escreva(z)',
            'funcao f(p, q) { retorna p + q }',
            'escreva(f([1], [2]), f([1], ["a"]), f({"a": 1}, {"a": "n" + texto(2)}), f([1], 2), f(1, 2))',
            'funcao g(p: inteiro[], d: dicionário) {',
            '    var s = p + p',
            '    var m = d + {"z": 1}',
            '    para cada x em s { escreva(x) }',
            '    escreva(s[1], m["z"], m)',
            '}',
            'g([5, 6], {"w": nulo})',
            'classe C {',
            '    itens: inteiro[]',
            '    construtor() { isto.itens = [1] }',
            '    juntar() {',
            '        isto.itens = isto.itens + [2]',
            '        isto.itens += [3]',
            '    }',
            '}',
            'var c = C()',
            'c.juntar()',
            'escreva(c.itens, c.itens[2])',
        ]);

        expect(linhas).toEqual([
            '[1, 9] [1, 2] 2 2',
            '["x1", "y"] x1 [1, "x"] [1]',
            '[1, 2, 1, 2, 7] 7 [1, 2, 1, 9]',
            '{a: 1, b: 3, c: 4}',
            'nulo nulox [1]x [1]2',
            'nulo nulox nulo',
            'nuloy',
            '[1, 2] [1, "a"] {a: n2} [1]2 3',
            '5',
            '6',
            '5',
            '6',
            '6 1 {w: nulo, z: 1}',
            '[1, 2, 3] 3',
        ]);
    });

    it('vetor de longo: métodos tipados e valores sem tipo', async () => {
        const linhas = await compilarEExecutar('vetor-longo', [
            'classe C {',
            '    l: longo[]',
            '    vazio: longo[]',
            '    construtor() {',
            '        isto.l = [5, 6000000000, 1]',
            '        isto.vazio = []',
            '    }',
            '}',
            'funcao mostrar(v) {',
            '    escreva(v, v[1], tipo de v[1], v + v, v + [1], "t" + v)',
            '    para cada x em v { escreva(x + 1) }',
            '    escreva(v.juntar("-"), v.inclui(6000000000), v.fatiar(0, 2))',
            '    escreva(v.filtrarPor(funcao(x) { retorna x > 2 }), v.mapear(funcao(x) { retorna x * 2 }))',
            '    v.adicionar(9)',
            '    v[0] = 8',
            '    escreva(v.fatiar(0, 2).inverter(), v.ordenar())',
            '}',
            'var c = C()',
            'mostrar(c.l)',
            'escreva(c.l, c.l[1], {"a": c.l})',
            'var i: inteiro = 3',
            'var n: número = 4',
            'var l: longo = 7000000000',
            'c.l.adicionar(i)',
            'c.l.adicionar(n)',
            'c.l.adicionar(l)',
            'c.l.adicionar(2 + 3)',
            'c.l[0] = i',
            'c.l[1] = n',
            'escreva(c.l, c.l.juntar("|"), c.l.inclui(7000000000))',
            'c.l.ordenar()',
            'escreva(c.l, c.l.fatiar(0, 2))',
            'c.vazio.adicionar(6000000000)',
            'escreva(c.vazio, c.vazio[0] + 1)',
        ]);

        expect(linhas).toEqual([
            '[5, 6000000000, 1] 6000000000 longo [5, 6000000000, 1, 5, 6000000000, 1] [5, 6000000000, 1, 1] t[5, 6000000000, 1]',
            '6',
            '6000000001',
            '2',
            '5-6000000000-1 verdadeiro [5, 6000000000]',
            '[5, 6000000000] [10, 12000000000, 2]',
            '[6000000000, 8] [1, 8, 9, 6000000000]',
            '[1, 8, 9, 6000000000] 8 {a: [1, 8, 9, 6000000000]}',
            '[3, 4, 9, 6000000000, 3, 4, 7000000000, 5] 3|4|9|6000000000|3|4|7000000000|5 verdadeiro',
            '[3, 3, 4, 4, 5, 9, 6000000000, 7000000000] [3, 3]',
            '[6000000000] 6000000001',
        ]);
    });

    it('elementos de vetores tipados: valores de outros tipos são convertidos', async () => {
        const linhas = await compilarEExecutar('elementos-convertidos', [
            'funcao f(a: inteiro[], b: número[], x) {',
            '    a.adicionar(x)',
            '    a[0] = x',
            '    b.adicionar(x)',
            '    b[0] = x',
            '    escreva(a, b)',
            '}',
            'f([1, 2], [1.5], 9)',
            'var l: longo = 5',
            'var n = 2.5',
            'var z: inteiro[] = [1]',
            'z.adicionar(l)',
            'z.adicionar(n)',
            'z[0] = l',
            'escreva(z)',
            'var r: número[] = [1.5]',
            'r.adicionar(l)',
            'r.adicionar(z[2])',
            'r[0] = l',
            'escreva(r)',
        ]);

        expect(linhas).toEqual([
            '[9, 2, 9] [9, 9]',
            '[5, 5, 2]',
            '[5, 5, 2]',
        ]);
    });

    it('escreva de parâmetros de vetor tipados', async () => {
        const linhas = await compilarEExecutar('escreva-parametro-vetor', [
            'funcao f(a: número[], b: texto[], c: vetor, d: dicionário) {',
            '    escreva(a, b, c, d)',
            '    funcao interna() { escreva(a) }',
            '    interna()',
            '}',
            'f([1.5], ["t"], [1, "a"], {"z": 1})',
            'classe C {',
            '    mostrar(a: inteiro[], t: texto) { escreva(a, t) }',
            '}',
            'var c = C()',
            'c.mostrar([4, 5], "fim")',
        ]);

        expect(linhas).toEqual([
            '[1.5] ["t"] [1, "a"] {z: 1}',
            '[1.5]',
            '[4, 5] fim',
        ]);
    });

    it('variáveis declaradas como longo[] e lógico[]', async () => {
        const linhas = await compilarEExecutar('variaveis-longo-logico', [
            'funcao mostrar(v) { escreva(v, v[0], tipo de v[0]) }',
            'var v: longo[] = [5, 6000000000]',
            'v.adicionar(7)',
            'v[0] = 8',
            'escreva(v, v[1] + 1, v.juntar("-"))',
            'mostrar(v)',
            'var vazio: longo[] = []',
            'vazio.adicionar(6000000000)',
            'mostrar(vazio)',
            'para cada x em v { escreva(x) }',
            'var b: lógico[] = [verdadeiro, falso]',
            'b.adicionar(1 > 2)',
            'b[1] = verdadeiro',
            'escreva(b, b.juntar(","), b.inclui(falso))',
            'mostrar(b)',
            'funcao f(x: longo[]): longo[] { retorna x }',
            'escreva(f(v), f(v)[0])',
        ]);

        expect(linhas).toEqual([
            '[8, 6000000000, 7] 6000000001 8-6000000000-7',
            '[8, 6000000000, 7] 8 longo',
            '[6000000000] 6000000000 longo',
            '8',
            '6000000000',
            '7',
            '[verdadeiro, verdadeiro, falso] verdadeiro,verdadeiro,falso verdadeiro',
            '[verdadeiro, verdadeiro, falso] verdadeiro lógico',
            '[8, 6000000000, 7] 8',
        ]);
    });

    it('nulo em operação aritmética ou comparação de ordem lança', async () => {
        const linhas = await compilarEExecutar('nulo-aritmetica', [
            'funcao soma(a, b) { retorna a + b }',
            'funcao menor(a, b) { retorna a < b }',
            'tente { escreva(soma(nulo, 1)) } pegue (erro) { escreva(erro) }',
            'escreva(soma("x", nulo))',
            'tente { escreva(menor(nulo, 1)) } pegue (erro) { escreva(erro) }',
            'var y = nulo',
            'tente { y++ } pegue (erro) { escreva(erro) }',
        ]);

        expect(linhas).toEqual([
            "Operando nulo em operação aritmética '+'.",
            'xnulo',
            "Operando nulo em comparação '<'.",
            "Operando nulo em operação aritmética '++'.",
        ]);
    });

});
