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

descrever('ARC - execução sem vazamentos', () => {
    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-arc-'));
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

    it('textos temporários em laços, retornos e funções', async () => {
        const linhas = await compilarEExecutar('textos', [
            'funcao saudacao(nome: texto): texto {',
            '    var prefixo = "Olá, "',
            '    se nome == "" { retorna prefixo + "ninguém" }',
            '    retorna prefixo + nome + "!"',
            '}',
            'var s = ""',
            'para (var i = 0; i < 20000; i = i + 1) { s = s + "x" }',
            'escreva(s.tamanho())',
            'var partes = "a,b,c".dividir(",")',
            'var juntos = ""',
            'para cada p em partes { juntos = juntos + p.maiusculo() }',
            'escreva(juntos)',
            'escreva(saudacao("Ana"))',
            'escreva(saudacao(""))',
            'var contagem = 0',
            'para cada c em "abcabc".substituir("b", "") { se c == "a" { contagem = contagem + 1 } }',
            'escreva(contagem)',
            'var total = s.tamanho()',
            'escreva("${total} caracteres")',
        ]);
        expect(linhas).toEqual(['20000', 'ABC', 'Olá, Ana!', 'Olá, ninguém', '2', '20000 caracteres']);
    }, 300000);

    it('objetos em campos, vetores e dicionários', async () => {
        const linhas = await compilarEExecutar('objetos', [
            'classe No {',
            '    nome: texto',
            '    filhos: No[]',
            '    construtor(nome: texto) { isto.nome = nome }',
            '    adicionar(filho: No) { isto.filhos.adicionar(filho) }',
            '}',
            'classe Arvore {',
            '    raiz: No',
            '    nos: No[]',
            '    construtor() {',
            '        isto.nos = []',
            '        isto.raiz = No("raiz")',
            '    }',
            '    criar(nome: texto): No {',
            '        var no = No(nome)',
            '        isto.nos.adicionar(no)',
            '        isto.raiz.adicionar(no)',
            '        retorna no',
            '    }',
            '}',
            'var arvore = Arvore()',
            'para (var i = 0; i < 100; i = i + 1) { arvore.criar("no" + texto(i)) }',
            'escreva(arvore.raiz.filhos.tamanho())',
            'escreva(arvore.nos[99].nome)',
            'arvore.nos.removerUltimo()',
            'escreva(arvore.raiz.filhos[99].nome)',
            'arvore.raiz = No("nova")',
            'escreva(arvore.raiz.nome)',
            'var porNome = {}',
            'porNome["a"] = No("A")',
            'porNome["a"] = No("B")',
            'var achado: No = nulo',
            'achado = porNome["a"]',
            'escreva(achado.nome)',
            'porNome.remover("a")',
            'escreva(achado.nome)',
            // `var r = nulo` (tipo nulo) que depois recebe um objeto temporário.
            'var ultimo = nulo',
            'para (var j = 0; j < 3; j = j + 1) { ultimo = arvore.criar("extra") }',
            'se ultimo == nulo { escreva("nulo") } senao { escreva("objeto") }',
        ]);
        expect(linhas).toEqual(['100', 'no99', 'no99', 'nova', 'B', 'B', 'objeto']);
    }, 300000);

    it('exceções atravessando funções liberam as variáveis das funções abandonadas', async () => {
        const linhas = await compilarEExecutar('excecoes', [
            'classe ErroRede herda Excecao {',
            '    codigo: inteiro',
            '    construtor(mensagem: texto, codigo: inteiro) {',
            '        super.construtor(mensagem)',
            '        isto.codigo = codigo',
            '    }',
            '}',
            'classe Recurso {',
            '    nome: texto',
            '    construtor(nome: texto) { isto.nome = nome }',
            '}',
            'funcao profunda(n: inteiro): texto {',
            '    var local = "nivel " + texto(n)',
            '    var recurso = Recurso(local)',
            '    var itens: Recurso[] = [recurso, Recurso("outro")]',
            '    se n == 0 { falhar ErroRede("falhou em " + local, 503) }',
            '    retorna profunda(n - 1) + local',
            '}',
            'funcao comTexto(): texto {',
            '    var temporario = "a" + "b"',
            '    falhar "simples " + temporario',
            '}',
            'var capturadas = 0',
            'var ultima = ""',
            'para (var i = 0; i < 200; i = i + 1) {',
            '    tente {',
            '        escreva(profunda(5))',
            '    } pegue (erro: ErroRede) {',
            '        capturadas = capturadas + 1',
            '        ultima = erro.mensagem + " " + texto(erro.codigo)',
            '    }',
            '}',
            'escreva(capturadas)',
            'escreva(ultima)',
            // Sem pegue correspondente: finalmente roda e a exceção chega ao tente de fora.
            'tente {',
            '    tente {',
            '        comTexto()',
            '    } pegue (erro: ErroRede) {',
            '        escreva("não deveria")',
            '    } finalmente {',
            '        escreva("finalmente")',
            '    }',
            '} pegue (erro) {',
            '    escreva(erro.mensagem)',
            '}',
        ]);
        expect(linhas).toEqual(['200', 'falhou em nivel 0 503', 'finalmente', 'simples ab']);
    }, 300000);

    it('exceção que interrompe uma instrução solta os temporários dela no pegue', async () => {
        // g lança no meio de `f() + g(i) + f()`: o temporário de f() já existe e a instrução
        // não chega ao fim, onde seria solto.
        const linhas = await compilarEExecutar('excecao-instrucao', [
            'funcao f(): texto { retorna "f" + "1" }',
            'funcao g(n: inteiro): texto {',
            '    se n % 2 == 0 { falhar "par " + texto(n) }',
            '    retorna "g"',
            '}',
            'var erros = 0',
            'var ok = 0',
            'para (var i = 0; i < 1000; i = i + 1) {',
            '    tente {',
            '        var s = f() + g(i) + f()',
            '        ok = ok + 1',
            '    } pegue (erro) {',
            '        erros = erros + 1',
            '    }',
            '}',
            'escreva(ok)',
            'escreva(erros)',
        ]);
        expect(linhas).toEqual(['500', '500']);
    }, 300000);

    it('exceção não tratada mantém o código de saída 1 no modo estrito', async () => {
        // Sair por exceção não tratada deixa objetos vivos de propósito: com o LeakSanitizer
        // (CI com DELEGUA_FLAGS_C=-fsanitize=address), a detecção de vazamentos trocaria o
        // código de saída 1 pelo dele.
        const semDeteccaoDeVazamentos = { ASAN_OPTIONS: 'detect_leaks=0' };
        await expect(
            compilarEExecutar('nao-tratada', ['var s = "x" + "y"', 'falhar "fim " + s'], semDeteccaoDeVazamentos)
        ).rejects.toThrow(
            // Sanitizadores podem escrever avisos próprios antes da mensagem na saída de erro.
            /código de saída 1: [\s\S]*Erro não tratado: fim xy/
        );
    }, 300000);

    it('ciclos são coletados e campos @fraco não retêm e viram nulo', async () => {
        // Árvores com pai forte (ciclos pai ↔ filhos), árvores com pai @fraco, uma cadeia
        // circular de 100 mil nós (coletas automáticas no meio do programa) e um dicionário
        // que contém a si mesmo.
        const linhas = await compilarEExecutar('ciclos', [
            'classe No {',
            '    nome: texto',
            '    pai: No',
            '    filhos: No[]',
            '    construtor(nome: texto) { isto.nome = nome }',
            '}',
            'classe NoFraco {',
            '    nome: texto',
            '    @fraco',
            '    pai: NoFraco',
            '    filhos: NoFraco[]',
            '    construtor(nome: texto) { isto.nome = nome }',
            '}',
            'funcao arvoreForte(n: inteiro): inteiro {',
            '    var raiz = No(\"raiz\")',
            '    para (var i = 0; i < n; i = i + 1) {',
            '        var filho = No(\"f\")',
            '        filho.pai = raiz',
            '        raiz.filhos.adicionar(filho)',
            '    }',
            '    retorna raiz.filhos.tamanho()',
            '}',
            'funcao arvoreFraca(n: inteiro): inteiro {',
            '    var raiz = NoFraco(\"raiz\")',
            '    para (var i = 0; i < n; i = i + 1) {',
            '        var filho = NoFraco(\"f\")',
            '        filho.pai = raiz',
            '        raiz.filhos.adicionar(filho)',
            '    }',
            '    retorna raiz.filhos.tamanho()',
            '}',
            'var total = 0',
            'para (var k = 0; k < 50; k = k + 1) { total = total + arvoreForte(400) }',
            'escreva(total)',
            'total = 0',
            'para (var k = 0; k < 50; k = k + 1) { total = total + arvoreFraca(400) }',
            'escreva(total)',
            'var p = NoFraco(\"p\")',
            'var f = NoFraco(\"f\")',
            'f.pai = p',
            'se f.pai == nulo { escreva(\"pai nulo\") } senao { escreva(f.pai.nome) }',
            'p = nulo',
            'se f.pai == nulo { escreva(\"pai nulo\") } senao { escreva(f.pai.nome) }',
            'var primeiro = No(\"0\")',
            'var atual = primeiro',
            'para (var j = 0; j < 100000; j = j + 1) {',
            '    var proximo = No(\"n\")',
            '    atual.pai = proximo',
            '    atual = proximo',
            '}',
            'atual.pai = primeiro',
            'primeiro = nulo',
            'atual = nulo',
            'var d = {}',
            'd[\"eu\"] = d',
            'd = nulo',
            'escreva(\"fim\")',
        ]);
        expect(linhas).toEqual(['20000', '20000', 'p', 'pai nulo', 'fim']);
    }, 300000);

    it('cadeia longa de objetos é destruída sem estourar a pilha', async () => {
        // Cada elo libera o próximo no destrutor: com destruição recursiva, 300 mil elos
        // estouravam a pilha de C.
        const linhas = await compilarEExecutar('cadeia-longa', [
            'classe Elo {',
            '    valor: inteiro',
            '    proximo: Elo',
            '}',
            'var cabeca = Elo()',
            'para (var i = 0; i < 300000; i = i + 1) {',
            '    var novo = Elo()',
            '    novo.valor = i',
            '    novo.proximo = cabeca',
            '    cabeca = novo',
            '}',
            'escreva(cabeca.valor)',
            'cabeca = nulo',
            'escreva("liberada")',
        ]);
        expect(linhas).toEqual(['299999', 'liberada']);
    }, 300000);

    it('iterável temporário, módulos e vetores devolvidos', async () => {
        const linhas = await compilarEExecutar('modulos', [
            'var json = importar("json")',
            'funcao numeros(n: inteiro): inteiro[] {',
            '    var r: inteiro[] = []',
            '    para (var i = 0; i < n; i = i + 1) { r.adicionar(i) }',
            '    retorna r',
            '}',
            'var soma = 0',
            'para cada x em numeros(10).fatiar(5) { soma = soma + x }',
            'escreva(soma)',
            'var doc = json.textoParaJson("{\\"itens\\": [1, 2, 3]}")',
            'var itens = json.obterCampo(doc, "itens")',
            'escreva(json.tamanho(itens))',
            'escreva(json.objetoParaTextoJson(doc))',
            'var chaves = json.chaves(doc)',
            'escreva(chaves[0])',
        ]);
        expect(linhas).toEqual(['35', '3', '{"itens":[1,2,3]}', 'itens']);
    }, 300000);

    // Controle: sem a instrumentação do código gerado, o programa termina sem erro algum.
    const comAsan = /-fsanitize=\S*address/.test(process.env.DELEGUA_FLAGS_C ?? '');
    (comAsan ? it : it.skip)('AddressSanitizer verifica o código gerado', async () => {
        await expect(
            compilarEExecutar('controle-asan', [
                'var memoria = importar("memoria")',
                'classe estrangeira Ponto {',
                '    x: inteiro',
                '    y: inteiro',
                '}',
                'var p = memoria.alocar(8)',
                'var r: Ponto = p',
                'r.y = 7',
                'memoria.liberar(p)',
                'escreva(r.y)',
            ])
        ).rejects.toThrow(/heap-use-after-free/);
    }, 300000);
});
