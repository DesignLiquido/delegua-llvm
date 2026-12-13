import {
    AcessoElementoMatriz,
    AcessoIndiceVariavel,
    AcessoIntervaloVariavel,
    AcessoMetodo,
    AcessoMetodoOuPropriedade,
    AcessoPropriedade,
    Agrupamento,
    AtribuicaoPorIndice,
    AtribuicaoPorIndicesMatriz,
    Atribuir,
    Binario,
    Bloco,
    Chamada,
    Classe,
    Const,
    Constante,
    ConstMultiplo,
    Declaracao,
    DefinirValor,
    Dicionario,
    Elvis,
    Enquanto,
    EnquantoComoConstruto,
    Escolha,
    Escreva,
    EscrevaMesmaLinha,
    Expressao,
    Falhar,
    Fazer,
    FazerComoConstruto,
    FormatacaoEscrita,
    FuncaoConstruto,
    FuncaoDeclaracao,
    Importar,
    ImportarComoConstruto,
    InterfaceDeclaracao,
    Isto,
    Leia,
    ListaCompreensao,
    Literal,
    Logico,
    Para,
    ParaCada,
    ParaCadaComoConstruto,
    ParaComoConstruto,
    ReferenciaFuncao,
    Retorna,
    Se,
    Separador,
    SeTernario,
    Super,
    TendoComo,
    Tente,
    TipoDe,
    Tupla,
    TuplaN,
    Unario,
    Var,
    Variavel,
    VarMultiplo,
    Vetor,
} from '@designliquido/delegua';
import { ConstrutoInterface, SimboloInterface } from '@designliquido/delegua/interfaces';

import {
    definirTipoPrevalente,
    tipoEhDicionario,
    tipoEhInteiroDelegua,
    tipoEhVetor,
    tipoElementoVetor,
    TIPOS_RETORNO_METODOS_DICIONARIO,
    TIPOS_RETORNO_METODOS_TEXTO,
} from '../ajudantes';
import { definicoesModulos } from '../definicoes-modulos/index';
import { ErroCompilador } from '../erros/erro-compilador';
import { AcessoNomeavel } from '../interfaces';

/**
 * Diagnóstico semântico produzido antes da geração de LLVM IR.
 */
export interface DiagnosticoSemantico {
    mensagem: string;
    linha?: number;
    coluna?: number;
    tamanhoToken?: number;
    arquivo?: string;
}

const TIPOS_NUMERICOS = new Set(['inteiro', 'longo', 'número']);

const OPERADORES_COMPARACAO_IGUALDADE = new Set(['IGUAL_IGUAL', 'DIFERENTE']);
const OPERADORES_COMPARACAO_ORDEM = new Set(['MENOR', 'MENOR_IGUAL', 'MAIOR', 'MAIOR_IGUAL']);
const OPERADORES_ARITMETICOS = new Set([
    'ADICAO',
    'SUBTRACAO',
    'MULTIPLICACAO',
    'DIVISAO',
    'DIVISAO_INTEIRA',
    'MODULO',
    'EXPONENCIACAO',
]);
const OPERADORES_BIT_A_BIT = new Set(['BIT_AND', 'BIT_OR', 'BIT_XOR', 'MENOR_MENOR', 'MAIOR_MAIOR']);

/**
 * Normaliza grafias equivalentes de tipos Delégua para comparação semântica.
 */
function normalizarNomeTipo(tipo: string | undefined): string {
    if (!tipo) return 'qualquer';
    if (tipo === 'numero' || tipo === 'real' || tipo === 'decimal') return 'número';
    if (tipo === 'logico') return 'lógico';
    if (tipo === 'dicionario') return 'dicionário';
    return tipo;
}

function tipoEhNumerico(tipo: string): boolean {
    return TIPOS_NUMERICOS.has(normalizarNomeTipo(tipo));
}

function tipoEhPonteiroOuReferencia(tipo: string): boolean {
    const t = normalizarNomeTipo(tipo);
    return (
        t === 'texto' ||
        t === 'nulo' ||
        t === 'ponteiro' ||
        t === 'qualquer' ||
        t.startsWith('opaco:') ||
        tipoEhVetor(t) ||
        tipoEhDicionario(t) ||
        (!TIPOS_NUMERICOS.has(t) && t !== 'lógico' && t !== 'vazio')
    );
}

/**
 * Analisador semântico estrito para o compilador `delegua-llvm` (Fase 1).
 *
 * Executa antes da geração de LLVM IR para capturar incompatibilidades de tipo
 * (como comparações entre `lógico` e `inteiro`/`número`), mau uso de `vazio`,
 * e chamadas inválidas a módulos nativos com localização precisa de código-fonte.
 */
export class AnalisadorSemanticoLLVM {
    private pilhaEscopos: Array<Map<string, string>> = [];
    private funcoesDeclaradas: Map<string, FuncaoDeclaracao> = new Map();
    private classesDeclaradas: Set<string> = new Set();
    private interfacesDeclaradas: Set<string> = new Set();
    private propriedadesClasses: Map<string, Map<string, string>> = new Map();
    private metodosClasses: Map<string, Map<string, string>> = new Map();
    private superClasses: Map<string, string> = new Map();
    private classeAtual: string | null = null;
    private mapaHashParaCaminho: Map<number, string> = new Map();
    private diagnosticos: DiagnosticoSemantico[] = [];

    analisar(
        declaracoes: Declaracao[],
        mapaHashParaCaminho?: Map<number, string>
    ): DiagnosticoSemantico[] {
        this.pilhaEscopos = [new Map()];
        this.funcoesDeclaradas = new Map();
        this.classesDeclaradas = new Set(['Excecao']);
        this.interfacesDeclaradas = new Set();
        this.propriedadesClasses = new Map([['Excecao', new Map([['mensagem', 'texto']])]]);
        this.metodosClasses = new Map();
        this.superClasses = new Map();
        this.classeAtual = null;
        this.mapaHashParaCaminho = mapaHashParaCaminho ?? new Map();
        this.diagnosticos = [];

        this.registrarGlobaisPadrao();
        this.registrarAssinaturasNivelSuperior(declaracoes);

        for (const declaracao of declaracoes) {
            this.visitarDeclaracao(declaracao);
        }

        return this.diagnosticos;
    }

    /**
     * Converte o primeiro diagnóstico semântico em `ErroCompilador` com localização.
     */
    static paraErroCompilador(diagnostico: DiagnosticoSemantico): ErroCompilador {
        const erro = new ErroCompilador(`Erro semântico: ${diagnostico.mensagem}`);
        erro.linha = diagnostico.linha;
        erro.coluna = diagnostico.coluna;
        erro.tamanhoToken = diagnostico.tamanhoToken;
        erro.arquivo = diagnostico.arquivo;
        return erro;
    }

    private registrarGlobaisPadrao(): void {
        const escopoGlobal = this.pilhaEscopos[0];
        escopoGlobal.set('numero', 'função');
        escopoGlobal.set('número', 'função');
        escopoGlobal.set('inteiro', 'função');
        escopoGlobal.set('longo', 'função');
        escopoGlobal.set('texto', 'função');
        escopoGlobal.set('aleatorio', 'função');
        escopoGlobal.set('aleatorioEntre', 'função');
    }

    private registrarAssinaturasNivelSuperior(declaracoes: Declaracao[]): void {
        const escopoGlobal = this.pilhaEscopos[0];

        for (const declaracao of declaracoes) {
            if (declaracao instanceof Importar) {
                const nomeModulo: string = declaracao.caminho?.valor ?? '';
                if (!definicoesModulos[nomeModulo]) continue;
                if (declaracao.simboloTudo) {
                    escopoGlobal.set(declaracao.simboloTudo.lexema, `modulo:${nomeModulo}`);
                } else if (declaracao.elementosImportacao?.length > 0) {
                    for (const elemento of declaracao.elementosImportacao) {
                        escopoGlobal.set(elemento.lexema, `funcao-modulo:${nomeModulo}:${elemento.lexema}`);
                    }
                }
            } else if (
                declaracao instanceof Var &&
                declaracao.inicializador instanceof ImportarComoConstruto
            ) {
                const nomeModulo = String((declaracao.inicializador as ImportarComoConstruto).caminho?.valor ?? '');
                if (definicoesModulos[nomeModulo]) {
                    escopoGlobal.set(declaracao.simbolo.lexema, `modulo:${nomeModulo}`);
                }
            } else if (declaracao instanceof Classe) {
                const nomeClasse = declaracao.simbolo.lexema;
                this.classesDeclaradas.add(nomeClasse);
                if (declaracao.superClasse) {
                    this.superClasses.set(nomeClasse, declaracao.superClasse.simbolo.lexema);
                }
                const mapaProps = new Map<string, string>();
                for (const prop of declaracao.propriedades ?? []) {
                    mapaProps.set(prop.nome.lexema, normalizarNomeTipo(prop.tipo));
                }
                this.propriedadesClasses.set(nomeClasse, mapaProps);

                const mapaMetodos = new Map<string, string>();
                for (const metodo of declaracao.metodos ?? []) {
                    mapaMetodos.set(metodo.simbolo.lexema, this.tipoRetornoFuncao(metodo.funcao));
                }
                this.metodosClasses.set(nomeClasse, mapaMetodos);
            } else if (declaracao instanceof InterfaceDeclaracao) {
                const nomeInterface = declaracao.simbolo.lexema;
                this.interfacesDeclaradas.add(nomeInterface);
                const mapaMetodos = new Map<string, string>();
                for (const metodo of declaracao.metodos ?? []) {
                    if (metodo?.nome?.lexema) {
                        mapaMetodos.set(metodo.nome.lexema, normalizarNomeTipo(metodo.tipoRetorno));
                    }
                }
                this.metodosClasses.set(nomeInterface, mapaMetodos);
            } else if (declaracao instanceof FuncaoDeclaracao) {
                this.funcoesDeclaradas.set(declaracao.simbolo.lexema, declaracao);
                const tipoRetorno = this.tipoRetornoFuncao(declaracao.funcao);
                escopoGlobal.set(declaracao.simbolo.lexema, tipoRetorno);
            }
        }
    }

    private entrarEscopo(): void {
        this.pilhaEscopos.push(new Map());
    }

    private sairEscopo(): void {
        if (this.pilhaEscopos.length > 1) {
            this.pilhaEscopos.pop();
        }
    }

    private definirVariavel(nome: string, tipo: string): void {
        this.pilhaEscopos[this.pilhaEscopos.length - 1].set(nome, normalizarNomeTipo(tipo));
    }

    private obterTipoVariavel(nome: string): string | undefined {
        for (let i = this.pilhaEscopos.length - 1; i >= 0; i--) {
            const tipo = this.pilhaEscopos[i].get(nome);
            if (tipo !== undefined) return tipo;
        }
        return undefined;
    }

    private registrarErro(mensagem: string, simboloOuNo?: SimboloInterface | any): void {
        const hashArquivo = simboloOuNo?.hashArquivo;
        const arquivo = typeof hashArquivo === 'number' ? this.mapaHashParaCaminho.get(hashArquivo) : undefined;
        const linha = simboloOuNo?.linha;
        const coluna = simboloOuNo?.colunaInicio;
        const tamanhoToken =
            typeof simboloOuNo?.lexema === 'string' && simboloOuNo.lexema.length > 0
                ? simboloOuNo.lexema.length
                : undefined;

        this.diagnosticos.push({
            mensagem,
            linha,
            coluna,
            tamanhoToken,
            arquivo,
        });
    }

    private visitarDeclaracao(declaracao: Declaracao | undefined | null): void {
        if (!declaracao) return;

        if (declaracao instanceof Expressao) {
            this.visitarConstruto(declaracao.expressao);
            return;
        }

        if (declaracao instanceof Var || declaracao instanceof Const) {
            if (declaracao.inicializador) {
                this.visitarConstruto(declaracao.inicializador);
                const tipoInic = this.inferirTipo(declaracao.inicializador);
                if (tipoInic === 'vazio') {
                    this.registrarErro(
                        `Expressão do tipo 'vazio' não pode ser atribuída à variável '${declaracao.simbolo.lexema}'.`,
                        declaracao.simbolo
                    );
                } else {
                    this.validarTipoInicializadorDeclaracao(declaracao, tipoInic);
                }
                const tipoDeclarado = declaracao.tipoExplicito ? normalizarNomeTipo(declaracao.tipo) : 'qualquer';
                const tipoFinal =
                    tipoDeclarado && tipoDeclarado !== 'qualquer' ? tipoDeclarado : tipoInic;
                this.definirVariavel(declaracao.simbolo.lexema, tipoFinal);
            } else {
                this.definirVariavel(declaracao.simbolo.lexema, normalizarNomeTipo(declaracao.tipo));
            }
            return;
        }

        if (declaracao instanceof VarMultiplo || declaracao instanceof ConstMultiplo) {
            if (declaracao.inicializador) {
                this.visitarConstruto(declaracao.inicializador);
                if (this.inferirTipo(declaracao.inicializador) === 'vazio') {
                    this.registrarErro(
                        "Expressão do tipo 'vazio' não pode ser atribuída.",
                        declaracao.simbolos?.[0]
                    );
                }
            }
            for (const simbolo of declaracao.simbolos ?? []) {
                this.definirVariavel(simbolo.lexema, normalizarNomeTipo(declaracao.tipo));
            }
            return;
        }

        if (declaracao instanceof Escreva || declaracao instanceof EscrevaMesmaLinha) {
            for (const arg of declaracao.argumentos ?? []) {
                this.visitarConstruto(arg);
            }
            return;
        }

        if (declaracao instanceof Bloco) {
            this.entrarEscopo();
            for (const sub of declaracao.declaracoes ?? []) {
                this.visitarDeclaracao(sub);
            }
            this.sairEscopo();
            return;
        }

        if (declaracao instanceof Se) {
            this.visitarConstruto(declaracao.condicao);
            if (this.inferirTipo(declaracao.condicao) === 'vazio') {
                this.registrarErro("Condição do 'se' não pode ser do tipo 'vazio'.", declaracao.condicao);
            }
            this.visitarDeclaracao(declaracao.caminhoEntao);
            this.visitarDeclaracao(declaracao.caminhoSenao);
            return;
        }

        if (declaracao instanceof Enquanto) {
            this.visitarConstruto(declaracao.condicao);
            if (this.inferirTipo(declaracao.condicao) === 'vazio') {
                this.registrarErro("Condição do 'enquanto' não pode ser do tipo 'vazio'.", declaracao.condicao);
            }
            this.visitarDeclaracao(declaracao.corpo);
            return;
        }

        if (declaracao instanceof Fazer) {
            this.visitarDeclaracao((declaracao as any).caminhoFaca ?? (declaracao as any).bloco);
            this.visitarConstruto(declaracao.condicaoEnquanto);
            if (this.inferirTipo(declaracao.condicaoEnquanto) === 'vazio') {
                this.registrarErro("Condição do 'fazer ... enquanto' não pode ser do tipo 'vazio'.", declaracao.condicaoEnquanto);
            }
            return;
        }

        if (declaracao instanceof Para) {
            this.entrarEscopo();
            if (Array.isArray(declaracao.inicializador)) {
                for (const init of declaracao.inicializador) {
                    this.visitarDeclaracao(init);
                }
            } else if (declaracao.inicializador) {
                this.visitarDeclaracao(declaracao.inicializador as Declaracao);
            }
            if (declaracao.condicao) {
                this.visitarConstruto(declaracao.condicao);
                if (this.inferirTipo(declaracao.condicao) === 'vazio') {
                    this.registrarErro("Condição do 'para' não pode ser do tipo 'vazio'.", declaracao.condicao);
                }
            }
            if (declaracao.incrementar) {
                this.visitarConstruto(declaracao.incrementar);
            }
            this.visitarDeclaracao(declaracao.corpo);
            this.sairEscopo();
            return;
        }

        if (declaracao instanceof ParaCada) {
            this.visitarConstruto(declaracao.vetorOuDicionario);
            this.entrarEscopo();
            const tipoIteravel = this.inferirTipo(declaracao.vetorOuDicionario);
            const tipoElemento = tipoEhVetor(tipoIteravel)
                ? tipoElementoVetor(tipoIteravel)
                : tipoIteravel === 'texto'
                  ? 'texto'
                  : 'qualquer';
            const variavelIteracao = declaracao.variavelIteracao as any;
            if (variavelIteracao?.simbolo?.lexema) {
                this.definirVariavel(variavelIteracao.simbolo.lexema, tipoElemento);
            }
            this.visitarDeclaracao(declaracao.corpo);
            this.sairEscopo();
            return;
        }

        if (declaracao instanceof Escolha) {
            this.visitarConstruto(declaracao.identificadorOuLiteral);
            for (const caminho of declaracao.caminhos ?? []) {
                for (const cond of caminho.condicoes ?? []) {
                    this.visitarConstruto(cond);
                }
                for (const sub of caminho.declaracoes ?? []) {
                    this.visitarDeclaracao(sub);
                }
            }
            if (declaracao.caminhoPadrao) {
                for (const sub of declaracao.caminhoPadrao.declaracoes ?? []) {
                    this.visitarDeclaracao(sub);
                }
            }
            return;
        }

        if (declaracao instanceof Tente) {
            for (const sub of declaracao.caminhoTente ?? []) {
                this.visitarDeclaracao(sub);
            }
            if (Array.isArray(declaracao.caminhoPegue)) {
                this.entrarEscopo();
                for (const sub of declaracao.caminhoPegue as any[]) {
                    if (Array.isArray(sub?.corpo)) {
                        for (const decl of sub.corpo) {
                            this.visitarDeclaracao(decl);
                        }
                    } else {
                        this.visitarDeclaracao(sub);
                    }
                }
                this.sairEscopo();
            } else if ((declaracao.caminhoPegue as any) instanceof FuncaoConstruto) {
                this.visitarFuncaoConstruto(declaracao.caminhoPegue as unknown as FuncaoConstruto);
            }
            for (const sub of declaracao.caminhoFinalmente ?? []) {
                this.visitarDeclaracao(sub);
            }
            return;
        }

        if (declaracao instanceof TendoComo) {
            this.visitarConstruto(declaracao.inicializacaoVariavel);
            this.entrarEscopo();
            this.definirVariavel(declaracao.simboloVariavel.lexema, this.inferirTipo(declaracao.inicializacaoVariavel));
            this.visitarDeclaracao(declaracao.corpo);
            this.sairEscopo();
            return;
        }

        if (declaracao instanceof Retorna) {
            if (declaracao.valor) {
                this.visitarConstruto(declaracao.valor);
                if (this.inferirTipo(declaracao.valor) === 'vazio') {
                    this.registrarErro("Expressão do tipo 'vazio' não pode ser retornada.", declaracao.simboloChave);
                }
            }
            return;
        }

        if (declaracao instanceof Falhar) {
            this.visitarConstruto(declaracao.explicacao);
            return;
        }

        if (declaracao instanceof FuncaoDeclaracao) {
            this.definirVariavel(declaracao.simbolo.lexema, this.tipoRetornoFuncao(declaracao.funcao));
            this.funcoesDeclaradas.set(declaracao.simbolo.lexema, declaracao);
            this.visitarFuncaoConstruto(declaracao.funcao);
            return;
        }

        if (declaracao instanceof Classe) {
            const classeAnterior = this.classeAtual;
            this.classeAtual = declaracao.simbolo.lexema;
            for (const metodo of declaracao.metodos ?? []) {
                this.visitarFuncaoConstruto(metodo.funcao);
            }
            this.classeAtual = classeAnterior;
            return;
        }

        if (declaracao instanceof InterfaceDeclaracao || declaracao instanceof Importar) {
            return;
        }
    }

    private visitarFuncaoConstruto(funcao: FuncaoConstruto | undefined | null): void {
        if (!funcao) return;
        this.entrarEscopo();
        for (const param of funcao.parametros ?? []) {
            this.definirVariavel(param.nome.lexema, normalizarNomeTipo(param.tipoDado));
        }
        for (const sub of funcao.corpo ?? []) {
            this.visitarDeclaracao(sub);
        }
        this.sairEscopo();
    }

    private visitarConstruto(construto: ConstrutoInterface | undefined | null): void {
        if (!construto || typeof construto !== 'object') return;

        if (construto instanceof Agrupamento) {
            this.visitarConstruto(construto.expressao);
            return;
        }

        if (construto instanceof Unario) {
            this.visitarConstruto(construto.operando);
            const tipoOperando = this.inferirTipo(construto.operando);
            if (tipoOperando === 'vazio') {
                this.registrarErro(
                    `Operador '${construto.operador?.lexema ?? ''}' não pode ser aplicado a expressão do tipo 'vazio'.`,
                    construto.operador ?? construto
                );
            } else if (
                construto.operador?.tipo === 'SUBTRACAO' &&
                tipoOperando !== 'qualquer' &&
                !tipoEhNumerico(tipoOperando)
            ) {
                this.registrarErro(
                    `Operador unário '-' não pode ser aplicado ao tipo '${tipoOperando}'.`,
                    construto.operador
                );
            }
            return;
        }

        if (construto instanceof Binario) {
            this.visitarConstruto(construto.esquerda);
            this.visitarConstruto(construto.direita);
            this.validarExpressaoBinaria(construto);
            return;
        }

        if (construto instanceof Atribuir) {
            this.visitarConstruto(construto.alvo);
            this.visitarConstruto(construto.valor);
            if (this.inferirTipo(construto.valor) === 'vazio') {
                this.registrarErro("Expressão do tipo 'vazio' não pode ser atribuída.", construto.valor ?? construto);
            }
            return;
        }

        if (construto instanceof DefinirValor) {
            this.visitarConstruto(construto.objeto);
            this.visitarConstruto(construto.valor);
            if (this.inferirTipo(construto.valor) === 'vazio') {
                this.registrarErro("Expressão do tipo 'vazio' não pode ser atribuída.", construto.nome ?? construto);
            }
            return;
        }

        if (construto instanceof AtribuicaoPorIndice) {
            this.visitarConstruto(construto.objeto);
            this.visitarConstruto(construto.indice);
            this.visitarConstruto(construto.valor);
            if (this.inferirTipo(construto.valor) === 'vazio') {
                this.registrarErro("Expressão do tipo 'vazio' não pode ser atribuída.", construto.valor ?? construto);
            }
            return;
        }

        if (construto instanceof AtribuicaoPorIndicesMatriz) {
            this.visitarConstruto(construto.objeto);
            this.visitarConstruto(construto.valor);
            return;
        }

        if (construto instanceof Chamada) {
            this.visitarConstruto(construto.entidadeChamada);
            for (const arg of construto.argumentos ?? []) {
                this.visitarConstruto(arg);
                if (this.inferirTipo(arg) === 'vazio') {
                    this.registrarErro("Expressão do tipo 'vazio' não pode ser passada como argumento.", arg);
                }
            }
            this.validarChamadaModuloNativo(construto);
            return;
        }

        if (construto instanceof AcessoMetodo) {
            this.visitarConstruto(construto.objeto);
            return;
        }

        if (construto instanceof AcessoMetodoOuPropriedade || construto instanceof AcessoPropriedade) {
            this.visitarConstruto(construto.objeto);
            return;
        }

        if (construto instanceof AcessoIndiceVariavel) {
            const acesso = construto as unknown as AcessoNomeavel;
            this.visitarConstruto(acesso.entidadeChamada ?? acesso.entidade ?? acesso.variavel ?? acesso.objeto);
            this.visitarConstruto(construto.indice);
            return;
        }

        if (construto instanceof AcessoElementoMatriz) {
            this.visitarConstruto(construto.entidadeChamada);
            return;
        }

        if (construto instanceof AcessoIntervaloVariavel) {
            this.visitarConstruto(construto.entidadeChamada);
            this.visitarConstruto(construto.indiceInicio);
            this.visitarConstruto(construto.indiceFim);
            return;
        }

        if (construto instanceof Vetor) {
            for (const val of construto.valores ?? []) {
                if (val.constructor !== Separador) {
                    this.visitarConstruto(val);
                }
            }
            return;
        }

        if (construto instanceof Dicionario) {
            for (const chave of construto.chaves ?? []) {
                this.visitarConstruto(chave);
            }
            for (const val of construto.valores ?? []) {
                this.visitarConstruto(val);
            }
            return;
        }

        if (construto instanceof SeTernario) {
            this.visitarConstruto(construto.condicao);
            if (this.inferirTipo(construto.condicao) === 'vazio') {
                this.registrarErro("Condição do operador ternário não pode ser do tipo 'vazio'.", construto.condicao);
            }
            this.visitarConstruto(construto.expressaoSe);
            this.visitarConstruto(construto.expressaoSenao);
            return;
        }

        if (construto instanceof Elvis) {
            this.visitarConstruto(construto.esquerda);
            this.visitarConstruto(construto.direita);
            return;
        }

        if (construto instanceof FuncaoConstruto) {
            this.visitarFuncaoConstruto(construto);
            return;
        }

        if (construto instanceof FormatacaoEscrita) {
            this.visitarConstruto(construto.expressao);
            return;
        }

        if (construto instanceof TipoDe) {
            this.visitarConstruto(construto.valor);
            return;
        }

        if (construto instanceof ListaCompreensao) {
            this.visitarConstruto((construto as any).referencia);
            return;
        }

        if (construto instanceof EnquantoComoConstruto || construto instanceof FazerComoConstruto || construto instanceof ParaComoConstruto || construto instanceof ParaCadaComoConstruto) {
            return;
        }

        if (construto instanceof Tupla || construto instanceof TuplaN) {
            return;
        }
    }

    private validarExpressaoBinaria(expressao: Binario): void {
        const operador = expressao.operador?.tipo;
        const lexema = expressao.operador?.lexema ?? operador ?? '';
        if (!operador) return;

        const tipoEsquerda = normalizarNomeTipo(this.inferirTipo(expressao.esquerda));
        const tipoDireita = normalizarNomeTipo(this.inferirTipo(expressao.direita));

        if (tipoEsquerda === 'vazio' || tipoDireita === 'vazio') {
            this.registrarErro(
                `Operação '${lexema}' não pode usar expressão do tipo 'vazio'.`,
                expressao.operador
            );
            return;
        }

        if (tipoEsquerda === 'qualquer' || tipoDireita === 'qualquer') {
            return;
        }

        if (OPERADORES_COMPARACAO_IGUALDADE.has(operador)) {
            if (tipoEsquerda === 'lógico' || tipoDireita === 'lógico') {
                if (tipoEsquerda !== tipoDireita) {
                    this.registrarErro(
                        `Comparação '${lexema}' inválida entre '${tipoEsquerda}' e '${tipoDireita}'.`,
                        expressao.operador
                    );
                }
                return;
            }
            if (
                (tipoEsquerda === 'nulo' && !tipoEhPonteiroOuReferencia(tipoDireita)) ||
                (tipoDireita === 'nulo' && !tipoEhPonteiroOuReferencia(tipoEsquerda))
            ) {
                this.registrarErro(
                    `Comparação '${lexema}' inválida entre '${tipoEsquerda}' e '${tipoDireita}'.`,
                    expressao.operador
                );
            }
            return;
        }

        if (OPERADORES_COMPARACAO_ORDEM.has(operador)) {
            const ambosNumericos = tipoEhNumerico(tipoEsquerda) && tipoEhNumerico(tipoDireita);
            const ambosTextos =
                (tipoEsquerda === 'texto' || tipoEsquerda === 'caractere') &&
                (tipoDireita === 'texto' || tipoDireita === 'caractere');
            if (!ambosNumericos && !ambosTextos) {
                this.registrarErro(
                    `Comparação '${lexema}' inválida entre '${tipoEsquerda}' e '${tipoDireita}'.`,
                    expressao.operador
                );
            }
            return;
        }

        if (OPERADORES_ARITMETICOS.has(operador)) {
            if (operador === 'ADICAO') {
                if (
                    tipoEsquerda === 'texto' ||
                    tipoDireita === 'texto' ||
                    tipoEsquerda === 'caractere' ||
                    tipoDireita === 'caractere' ||
                    tipoEsquerda === 'nulo' ||
                    tipoDireita === 'nulo' ||
                    tipoEhVetor(tipoEsquerda) ||
                    tipoEhVetor(tipoDireita) ||
                    (tipoEhDicionario(tipoEsquerda) && tipoEhDicionario(tipoDireita))
                ) {
                    return;
                }
            }
            if (!tipoEhNumerico(tipoEsquerda) || !tipoEhNumerico(tipoDireita)) {
                this.registrarErro(
                    `Operação '${lexema}' inválida entre '${tipoEsquerda}' e '${tipoDireita}'.`,
                    expressao.operador
                );
            }
            return;
        }

        if (OPERADORES_BIT_A_BIT.has(operador)) {
            if (!tipoEhNumerico(tipoEsquerda) || !tipoEhNumerico(tipoDireita)) {
                this.registrarErro(
                    `Operação bit a bit '${lexema}' inválida entre '${tipoEsquerda}' e '${tipoDireita}'.`,
                    expressao.operador
                );
            }
        }
    }

    private validarChamadaModuloNativo(chamada: Chamada): void {
        const entidade = chamada.entidadeChamada;
        let nomeModulo: string | undefined;
        let nomeFuncao: string | undefined;
        let simboloErro: SimboloInterface | any = chamada;

        if (entidade instanceof AcessoMetodo || entidade instanceof AcessoMetodoOuPropriedade) {
            const acesso = entidade as AcessoMetodo & AcessoMetodoOuPropriedade;
            const acessoNomeavel = acesso as unknown as AcessoNomeavel;
            const tipoObjeto = this.inferirTipo(acesso.objeto);
            if (!tipoObjeto.startsWith('modulo:')) return;

            nomeModulo = tipoObjeto.slice('modulo:'.length);
            nomeFuncao = acesso.nomeMetodo ?? acesso.simbolo?.lexema ?? acessoNomeavel.nomePropriedade;
            simboloErro = acesso.simbolo ?? chamada;
        } else if (entidade instanceof Variavel) {
            const tipoVar = this.obterTipoVariavel(entidade.simbolo.lexema);
            if (!tipoVar?.startsWith('funcao-modulo:')) return;

            const [, mod, fn] = tipoVar.split(':');
            nomeModulo = mod;
            nomeFuncao = fn;
            simboloErro = entidade.simbolo;
        } else {
            return;
        }

        if (!nomeModulo || !nomeFuncao) return;
        const moduloDef = definicoesModulos[nomeModulo];
        if (!moduloDef) return;

        const membroDef = moduloDef.membros[nomeFuncao];
        if (!membroDef) {
            this.registrarErro(
                `Função '${nomeFuncao}' não encontrada no módulo '${nomeModulo}'.`,
                simboloErro
            );
            return;
        }

        if (membroDef.ehValor) {
            this.registrarErro(
                `'${nomeModulo}.${nomeFuncao}' é um valor, não uma função.`,
                simboloErro
            );
            return;
        }

        const args = chamada.argumentos ?? [];
        const maxArgs = membroDef.argumentos.length;
        if (args.length > maxArgs) {
            this.registrarErro(
                `Função '${nomeModulo}.${nomeFuncao}' espera no máximo ${maxArgs} argumento(s), mas recebeu ${args.length}.`,
                simboloErro
            );
            return;
        }

        for (let i = 0; i < args.length; i++) {
            const tipoEsperado = normalizarNomeTipo(membroDef.argumentos[i]?.tipo);
            const tipoRecebido = normalizarNomeTipo(this.inferirTipo(args[i]));
            if (!this.tipoCompativelComEsperado(tipoRecebido, tipoEsperado)) {
                this.registrarErro(
                    `Argumento ${i + 1} de '${nomeModulo}.${nomeFuncao}' espera '${tipoEsperado}', mas recebeu '${tipoRecebido}'.`,
                    args[i]
                );
            }
        }
    }

    private validarTipoInicializadorDeclaracao(declaracao: Var | Const, tipoInic: string): void {
        if (!declaracao.tipoExplicito) return;

        const anotacaoOriginal: string = (declaracao as any).anotacaoOriginal ?? declaracao.tipo;
        const tipoDeclarado = normalizarNomeTipo(declaracao.tipo);
        const tipoValor = normalizarNomeTipo(tipoInic);

        if (
            tipoDeclarado === 'qualquer' ||
            tipoValor === 'qualquer' ||
            tipoValor === 'vazio' ||
            tipoValor === 'nulo'
        ) {
            return;
        }

        if (tipoDeclarado.startsWith('função') || tipoDeclarado.startsWith('funcao')) {
            return;
        }

        if (this.interfacesDeclaradas.has(tipoDeclarado) && this.classesDeclaradas.has(tipoValor)) {
            return;
        }

        const descricao = declaracao instanceof Const ? 'Constante' : 'Variável';

        // Um texto literal de exatamente um caractere é aceito em `caractere` (issue #1537).
        if (anotacaoOriginal === 'caractere') {
            const textoDeUmaLetra =
                tipoValor === 'texto' &&
                declaracao.inicializador instanceof Literal &&
                [...String(declaracao.inicializador.valor)].length === 1;
            if (tipoValor === 'caractere' || textoDeUmaLetra) {
                return;
            }
            this.registrarErro(
                `${descricao} '${declaracao.simbolo.lexema}' é do tipo 'caractere' e não pode receber um valor do tipo '${tipoValor}'.`,
                declaracao.simbolo
            );
            return;
        }

        if (this.tipoCompativelComEsperado(tipoValor, tipoDeclarado)) {
            return;
        }

        const tipoExibido = anotacaoOriginal === 'real' ? 'real' : tipoDeclarado;
        this.registrarErro(
            `${descricao} '${declaracao.simbolo.lexema}' é do tipo '${tipoExibido}' e não pode receber um valor do tipo '${tipoValor}'.`,
            declaracao.simbolo
        );
    }

    private ehSubclasse(nomeClasse: string, nomeSuper: string): boolean {
        let atual: string | undefined = nomeClasse;
        while (atual) {
            if (atual === nomeSuper) return true;
            atual = this.superClasses.get(atual);
        }
        return false;
    }

    private tipoCompativelComEsperado(tipoRecebido: string, tipoEsperado: string): boolean {
        if (tipoRecebido === 'qualquer' || tipoEsperado === 'qualquer') return true;
        if (tipoRecebido === tipoEsperado) return true;
        if (tipoEhNumerico(tipoEsperado) && tipoEhNumerico(tipoRecebido)) return true;
        if (tipoEsperado === 'texto' && tipoRecebido === 'caractere') return true;
        if (tipoEsperado === 'ponteiro' && tipoEhPonteiroOuReferencia(tipoRecebido)) return true;
        if (tipoRecebido === 'ponteiro' && tipoEhPonteiroOuReferencia(tipoEsperado)) return true;
        if (tipoEsperado.startsWith('opaco:') && (tipoRecebido === 'nulo' || tipoRecebido === 'texto')) return true;
        if (tipoRecebido.startsWith('opaco:') && tipoEsperado === 'texto') return true;
        if (tipoEhDicionario(tipoEsperado) && tipoEhDicionario(tipoRecebido)) return true;
        if (this.classesDeclaradas.has(tipoEsperado) && this.classesDeclaradas.has(tipoRecebido)) {
            return this.ehSubclasse(tipoRecebido, tipoEsperado);
        }
        if (tipoEhVetor(tipoEsperado) && tipoEhVetor(tipoRecebido)) {
            const elemEsp = normalizarNomeTipo(tipoElementoVetor(tipoEsperado));
            const elemRec = normalizarNomeTipo(tipoElementoVetor(tipoRecebido));
            return (
                elemEsp === 'qualquer' ||
                elemRec === 'qualquer' ||
                this.tipoCompativelComEsperado(elemRec, elemEsp)
            );
        }
        return false;
    }

    private inferirTipo(construto: ConstrutoInterface | undefined | null): string {
        if (!construto) return 'qualquer';

        if (construto instanceof Literal) {
            if (typeof construto.valor === 'boolean') return 'lógico';
            if (typeof construto.valor === 'string') {
                return (construto as any).delimitadorTexto === "'" ? 'caractere' : 'texto';
            }
            if (construto.valor === null) return 'nulo';
            return normalizarNomeTipo(construto.tipo);
        }

        if (construto instanceof Logico) return 'lógico';
        if (construto instanceof Leia) return 'texto';
        if (construto instanceof TipoDe) return 'texto';
        if (construto instanceof Dicionario) return 'dicionário';
        if (construto instanceof FuncaoConstruto) return 'qualquer';

        if (construto instanceof ImportarComoConstruto) {
            const nomeModulo = String(construto.caminho?.valor ?? '');
            return definicoesModulos[nomeModulo] ? `modulo:${nomeModulo}` : 'qualquer';
        }

        if (construto instanceof Isto) {
            return this.classeAtual ?? 'qualquer';
        }

        if (construto instanceof Super) {
            return (this.classeAtual ? this.superClasses.get(this.classeAtual) : undefined) ?? 'qualquer';
        }

        if (construto instanceof Agrupamento) {
            return this.inferirTipo(construto.expressao);
        }

        if (construto instanceof Variavel || construto instanceof Constante) {
            const nome = construto.simbolo?.lexema;
            if (nome) {
                const tipoEscopo = this.obterTipoVariavel(nome);
                if (tipoEscopo) return tipoEscopo;
            }
            return normalizarNomeTipo((construto as any).tipo);
        }

        if (construto instanceof Unario) {
            const op = construto.operador?.tipo;
            if (op === 'NEGACAO' || op === 'NAO') return 'lógico';
            if (op === 'SUBTRACAO') return this.inferirTipo(construto.operando);
            return normalizarNomeTipo(construto.tipo);
        }

        if (construto instanceof Binario) {
            const op = construto.operador?.tipo;
            const esq = this.inferirTipo(construto.esquerda);
            const dir = this.inferirTipo(construto.direita);
            if (esq === 'qualquer' || dir === 'qualquer') return 'qualquer';
            if (
                op === 'E' ||
                op === 'OU' ||
                op === 'EM' ||
                OPERADORES_COMPARACAO_IGUALDADE.has(op) ||
                OPERADORES_COMPARACAO_ORDEM.has(op)
            ) {
                return 'lógico';
            }
            if (op === 'ADICAO' && (esq === 'texto' || dir === 'texto')) return 'texto';
            if (op === 'DIVISAO') return 'número';
            if (op === 'DIVISAO_INTEIRA') return esq === 'longo' || dir === 'longo' ? 'longo' : 'inteiro';
            if (OPERADORES_ARITMETICOS.has(op) && tipoEhNumerico(esq) && tipoEhNumerico(dir)) {
                return definirTipoPrevalente(esq, dir);
            }
            if (OPERADORES_BIT_A_BIT.has(op)) {
                return esq === 'longo' || dir === 'longo' ? 'longo' : 'inteiro';
            }
            return normalizarNomeTipo(construto.tipo);
        }

        if (construto instanceof Chamada) {
            return this.inferirTipoChamada(construto);
        }

        if (construto instanceof AcessoPropriedade || construto instanceof AcessoMetodoOuPropriedade) {
            const acessoNomeavel = construto as unknown as AcessoNomeavel;
            const nomeMembro =
                (construto as AcessoPropriedade).nomePropriedade ??
                acessoNomeavel.simbolo?.lexema ??
                acessoNomeavel.nomePropriedade;
            const tipoObj = this.inferirTipo((construto as AcessoPropriedade).objeto);
            if (tipoObj.startsWith('modulo:') && nomeMembro) {
                const membro = definicoesModulos[tipoObj.slice('modulo:'.length)]?.membros[nomeMembro];
                if (membro?.ehValor) return normalizarNomeTipo(membro.tipoRetorno);
            }
            if (nomeMembro) {
                const tipoCampo = this.obterTipoPropriedadeClasse(tipoObj, nomeMembro);
                if (tipoCampo) return tipoCampo;
            }
            return tipoObj === 'qualquer' ? 'qualquer' : normalizarNomeTipo((construto as any).tipo);
        }

        if (construto instanceof AcessoIndiceVariavel) {
            const acesso = construto as unknown as AcessoNomeavel;
            const alvo = acesso.entidadeChamada ?? acesso.entidade ?? acesso.variavel ?? acesso.objeto;
            const tipoAlvo = this.inferirTipo(alvo);
            if (tipoEhVetor(tipoAlvo)) return normalizarNomeTipo(tipoElementoVetor(tipoAlvo));
            if (tipoAlvo === 'texto') return 'texto';
            if (tipoEhDicionario(tipoAlvo) || tipoAlvo === 'qualquer') return 'qualquer';
            return normalizarNomeTipo(construto.tipo);
        }

        if (construto instanceof Vetor) {
            return normalizarNomeTipo(construto.tipo);
        }

        if (construto instanceof SeTernario) {
            const tipoSe = this.inferirTipo(construto.expressaoSe);
            const tipoSenao = this.inferirTipo(construto.expressaoSenao);
            return tipoSe === tipoSenao ? tipoSe : 'qualquer';
        }

        return normalizarNomeTipo(construto.tipo);
    }

    private inferirTipoChamada(chamada: Chamada): string {
        const entidade = chamada.entidadeChamada;

        if (entidade instanceof Variavel) {
            const nome = entidade.simbolo.lexema;
            if (this.classesDeclaradas.has(nome)) return nome;
            if (nome === 'texto') return 'texto';
            if (nome === 'longo' && chamada.argumentos.length === 1) return 'longo';
            if (nome === 'inteiro' && chamada.argumentos.length === 1) {
                return this.inferirTipo(chamada.argumentos[0]) === 'qualquer' ? 'qualquer' : 'inteiro';
            }
            if (nome === 'numero' || nome === 'número') return 'número';
            if (nome === 'aleatorio') return 'número';
            if (nome === 'aleatorioEntre') return 'inteiro';

            const tipoEscopo = this.obterTipoVariavel(nome);
            if (tipoEscopo?.startsWith('funcao-modulo:')) {
                const [, mod, fn] = tipoEscopo.split(':');
                const tipoRetorno = definicoesModulos[mod]?.membros[fn]?.tipoRetorno;
                if (tipoRetorno) return normalizarNomeTipo(tipoRetorno);
            }
            const funcaoDecl = this.funcoesDeclaradas.get(nome);
            if (funcaoDecl) {
                return this.tipoRetornoFuncao(funcaoDecl.funcao);
            }
            if (tipoEscopo && tipoEscopo !== 'função') return tipoEscopo;
            const tipoBruto = normalizarNomeTipo((entidade as any).tipo);
        if (tipoBruto === 'função') return 'qualquer';
        const matchFuncao = tipoBruto.match(/^função<(.+)>$/);
        if (matchFuncao) return normalizarNomeTipo(matchFuncao[1]);
        return tipoBruto;
        }

        if (entidade instanceof AcessoMetodo || entidade instanceof AcessoMetodoOuPropriedade) {
            const acesso = entidade as AcessoMetodo & AcessoMetodoOuPropriedade;
            const acessoNomeavel = acesso as unknown as AcessoNomeavel;
            const nomeMetodo = acesso.nomeMetodo ?? acesso.simbolo?.lexema ?? acessoNomeavel.nomePropriedade;
            const tipoObjeto = this.inferirTipo(acesso.objeto);

            if (!nomeMetodo) return normalizarNomeTipo((entidade as any).tipo);

            if (tipoObjeto.startsWith('modulo:')) {
                const tipoRetorno = definicoesModulos[tipoObjeto.slice('modulo:'.length)]?.membros[nomeMetodo]?.tipoRetorno;
                if (tipoRetorno) return normalizarNomeTipo(tipoRetorno);
            }

            if (tipoObjeto === 'texto' && TIPOS_RETORNO_METODOS_TEXTO[nomeMetodo]) {
                return TIPOS_RETORNO_METODOS_TEXTO[nomeMetodo];
            }

            if (tipoEhDicionario(tipoObjeto) && TIPOS_RETORNO_METODOS_DICIONARIO[nomeMetodo]) {
                return TIPOS_RETORNO_METODOS_DICIONARIO[nomeMetodo];
            }

            if (tipoEhVetor(tipoObjeto)) {
                if (nomeMetodo === 'tamanho') return 'inteiro';
                if (nomeMetodo === 'juntar') return 'texto';
                if (nomeMetodo === 'fatiar' || nomeMetodo === 'filtrarPor') return tipoObjeto;
                if (nomeMetodo === 'mapear') return 'qualquer[]';
            }

            const tipoMetodoClasse = this.obterTipoMetodoClasse(tipoObjeto, nomeMetodo);
            if (tipoMetodoClasse) return tipoMetodoClasse;

            if (tipoObjeto === 'qualquer' || entidade instanceof AcessoMetodoOuPropriedade) return 'qualquer';
        }

        const tipoBruto = normalizarNomeTipo((entidade as any).tipo);
        if (tipoBruto === 'função') return 'qualquer';
        const matchFuncao = tipoBruto.match(/^função<(.+)>$/);
        if (matchFuncao) return normalizarNomeTipo(matchFuncao[1]);
        return tipoBruto;
    }

    private tipoRetornoFuncao(funcao: FuncaoConstruto | undefined | null): string {
        if (!funcao) return 'qualquer';
        const tipo = normalizarNomeTipo(funcao.tipo);
        if (!funcao.tipoExplicito && (tipo === 'vazio' || tipo === 'nulo')) {
            return 'qualquer';
        }
        return tipo;
    }

    private obterTipoPropriedadeClasse(nomeClasse: string, nomeProp: string): string | undefined {
        let atual: string | undefined = nomeClasse;
        while (atual) {
            const tipo = this.propriedadesClasses.get(atual)?.get(nomeProp);
            if (tipo !== undefined) return tipo;
            atual = this.superClasses.get(atual);
        }
        return undefined;
    }

    private obterTipoMetodoClasse(nomeClasse: string, nomeMetodo: string): string | undefined {
        let atual: string | undefined = nomeClasse;
        while (atual) {
            const tipo = this.metodosClasses.get(atual)?.get(nomeMetodo);
            if (tipo !== undefined) return tipo;
            atual = this.superClasses.get(atual);
        }
        return undefined;
    }
}
