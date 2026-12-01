/// <reference types="jest" />
import { execFileSync, spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Precisa do clang para ligar o executável (o ambiente de testes de unidade pode não ter).
const temClang = spawnSync('clang', ['--version'], { stdio: 'ignore' }).status === 0;
const descrever = temClang ? describe : describe.skip;

// ARC em modo estrito: o programa falha se algo vazar.
descrever('super(...) e parâmetros herdados - execução', () => {
    jest.setTimeout(120000);

    let diretorio = '';

    beforeAll(() => {
        diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'delegua-super-'));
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

    it.each([
        [
            'simples',
            [
                'classe A {\nnome: texto\nconstrutor(nome: texto) { isto.nome = nome }\nsom(): texto { retorna "A " + isto.nome }\n}\nclasse B herda A {\nconstrutor(nome: texto) { super(nome + "!") }\n}\nvar b = B("x")\nescreva(b.nome)',
            ],
            ['x!'],
        ],
        [
            'campoProprio',
            [
                'classe A {\nnome: texto\nconstrutor(nome: texto) { isto.nome = nome }\nsom(): texto { retorna "A " + isto.nome }\n}\nclasse B herda A {\nidade: inteiro\nconstrutor(nome: texto, idade: inteiro) {\nsuper(nome)\nisto.idade = idade\n}\n}\nvar b = B("x", 7)\nescreva(b.nome)\nescreva(b.idade)',
            ],
            ['x', '7'],
        ],
        [
            'neto',
            [
                'classe A {\nnome: texto\nconstrutor(nome: texto) { isto.nome = nome }\nsom(): texto { retorna "A " + isto.nome }\n}\nclasse B herda A {\nconstrutor(nome: texto) { super(nome + "b") }\n}\nclasse C herda B {\nconstrutor(nome: texto) { super(nome + "c") }\n}\nescreva(C("x").nome)',
            ],
            ['xcb'],
        ],
        [
            'netoSemConstrutor',
            [
                'classe A {\nnome: texto\nconstrutor(nome: texto) { isto.nome = nome }\nsom(): texto { retorna "A " + isto.nome }\n}\nclasse B herda A {\nlatir(): texto { retorna "au" }\n}\nclasse C herda B {\nconstrutor(nome: texto) { super(nome + "c") }\n}\nescreva(C("x").nome)',
            ],
            ['xc'],
        ],
        [
            'semArgs',
            [
                'classe A {\nconstrutor() { escreva("A") }\n}\nclasse B herda A {\nconstrutor() {\nsuper()\nescreva("B")\n}\n}\nvar b = B()',
            ],
            ['A', 'B'],
        ],
        [
            'excecao',
            [
                'classe MeuErro herda Excecao {\nconstrutor(m: texto) { super(m + "!") }\n}\ntente { falhar MeuErro("oi") } pegue (erro: MeuErro) { escreva(erro.mensagem) }',
            ],
            ['oi!'],
        ],
        [
            'dentroDeSe',
            [
                'classe A {\nnome: texto\nconstrutor(nome: texto) { isto.nome = nome }\nsom(): texto { retorna "A " + isto.nome }\n}\nclasse B herda A {\nconstrutor(n: inteiro) { se n > 1 { super("muitos") } senao { super("um") }\n}\n}\nescreva(B(5).nome)\nescreva(B(1).nome)',
            ],
            ['muitos', 'um'],
        ],
        [
            'semTipo',
            [
                'classe A {\nvalor: qualquer\nconstrutor(v) { isto.valor = v }\n}\nclasse B herda A {\nconstrutor(v) { super(v) }\n}\nescreva(B(3).valor)\nescreva(B("t" + "u").valor)',
            ],
            ['3', 'tu'],
        ],
        [
            'valorPadrao',
            [
                'classe A {\nnome: texto\nconstrutor(nome: texto = "padrao") { isto.nome = nome }\n}\nclasse B herda A {\nconstrutor() { super() }\n}\nescreva(B().nome)',
            ],
            ['padrao'],
        ],
        [
            'netoTipado',
            [
                'classe A {\nn: inteiro\ns: texto\nconstrutor(n: inteiro, s: texto = "padrao") {\nisto.n = n\nisto.s = s\n}\n}\nclasse B herda A {\nx(): texto { retorna "x" }\n}\nclasse C herda B {\nconstrutor(n: inteiro) { super(n + 1) }\n}\nvar c = C(4)\nescreva(c.n)\nescreva(c.s)',
            ],
            ['5', 'padrao'],
        ],
        [
            'metodoHerdado',
            [
                'classe A {\nm(n: inteiro, s: texto = "padrao"): texto { retorna s + texto(n) }\n}\nclasse B herda A {\nx(): texto { retorna "x" }\n}\nclasse C herda B {\ny(): texto { retorna super.m(3) }\n}\nescreva(C().y())\nescreva(C().m(5))',
            ],
            ['padrao3', 'padrao5'],
        ],
    ])('%s', (nome: string, codigo: string[], esperado: string[]) => {
        expect(executar(nome, codigo)).toEqual(esperado);
    });
});
