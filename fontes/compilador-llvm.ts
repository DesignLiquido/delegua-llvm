import {
    Lexador,
    AvaliadorSintatico,
    AcessoElementoMatriz,
    AcessoIndiceVariavel,
    AcessoMetodoOuPropriedade,
    Agrupamento,
    AtribuicaoMultipla,
    AtribuicaoPorIndice,
    AtribuicaoPorIndicesMatriz,
    Atribuir,
    Binario,
    Bloco,
    CabecalhoPrograma,
    Chamada,
    Classe,
    Comentario,
    Const,
    Constante,
    ConstMultiplo,
    Continua,
    DefinirValor,
    Dicionario,
    Enquanto,
    Escolha,
    Escreva,
    EscrevaMesmaLinha,
    Expressao,
    ExpressaoRegular,
    Falhar,
    Fazer,
    FimPara,
    FormatacaoEscrita,
    FuncaoConstruto,
    FuncaoDeclaracao,
    Importar,
    InicioAlgoritmo,
    Isto,
    Leia,
    Literal,
    Logico,
    Para,
    ParaCada,
    Retorna,
    Se,
    Super,
    Sustar,
    TendoComo,
    Tente,
    TipoDe,
    Tupla,
    Unario,
    Var,
    Variavel,
    VarMultiplo,
    Vetor,
    Declaracao,
    AcessoMetodo,
    AcessoPropriedade,
    ArgumentoReferenciaFuncao,
    ReferenciaFuncao,
    Separador,
    Elvis,
    EnquantoComoConstruto,
    FazerComoConstruto,
    ImportarComoConstruto,
    ListaCompreensao,
    ParaCadaComoConstruto,
    ParaComoConstruto,
    SeTernario,
    AcessoIntervaloVariavel,
    TuplaN,
    AjudaComoConstruto,
    ComentarioComoConstruto,
    TextoDocumentacao,
    Ajuda,
    Extensao,
    InterfaceDeclaracao,
} from '@designliquido/delegua';
import { ConstrutoInterface, ParametroInterface, VisitanteDeleguaInterface } from '@designliquido/delegua/interfaces';
import llvm, { APFloat, APInt, ConstantFP, ConstantInt } from '@designliquido/llvm-bindings';

import { PilhaVariaveisEscopo } from './pilha-variaveis-escopo';
import { VariavelEscopo } from './variavel-escopo';
import { OperandoInterface, TipoDeDialeto } from './interfaces';

import { EntradaFuncaoModulo } from './interfaces/entrada-funcao-modulo';
import {
    EstruturaEstrangeira,
} from './ffi/compilacao-ffi';
import {
    TenteAtivo,
} from './excecoes';
import { ErroCompilador } from './erros/erro-compilador';
import { AlvoCompilacao } from './alvos';
import {
    tipoEhInteiroDelegua,
    tipoEhVetor,
    tipoEhDicionario,
    tipoElementoVetor,
    tipoEhPonteiro,
} from './ajudantes';

import { resolverTipoDeConstruto } from './resolucao-tipos';
import {
    CapturaPendente,
} from './funcoes/funcoes-valor';
import {
    AcessoQualquer,
} from './objetos-qualquer';
import {
    QuadroArc,
} from './arc';

/** Operador de atribuição composta → operador simples equivalente. */



import { membrosRegistroModulos } from './registro-modulos/index';
import { membrosCompilacaoFfi } from './ffi/compilacao-ffi';
import { membrosOrdenacao } from './ordenacao';
import { membrosExcecoes } from './excecoes';
import { membrosDepuracao } from './depuracao/depuracao';
import { membrosDespacho } from './despacho';
import { membrosClasses } from './classes';
import { membrosOperacoes } from './operacoes';
import { membrosTexto } from './texto';
import { membrosVetoresTipados } from './vetores/vetores-tipados';
import { membrosColecoes } from './colecoes';
import { membrosQualquer } from './qualquer';
import { membrosGlobais } from './globais';
import { membrosObjetosQualquer } from './objetos-qualquer';
import { membrosFuncoesValor } from './funcoes/funcoes-valor';
import { membrosArc } from './arc';
import { membrosFuncoesNativas } from './funcoes/funcoes-nativas';
import { membrosAtribuicoes } from './atribuicoes/atribuicoes';
import { membrosIndices } from './vetores/indices';
import { membrosIntervalosETuplas } from './vetores/intervalos-e-tuplas';
import { membrosLacos } from './controle-fluxo/lacos';
import { membrosCondicionais } from './controle-fluxo/condicionais';
import { membrosVariaveis } from './declaracoes/variaveis';
import { membrosEscreva } from './escrita/escreva';
import { membrosChamadas } from './chamadas/chamadas';
import { membrosOperadores } from './expressoes/operadores';
import { membrosDeclaracoesClasses } from './declaracoes/classes';
import { membrosLiteraisColecoes } from './expressoes/literais-colecoes';
import { membrosDefinicao } from './funcoes/definicao';
import { membrosAcessoMembros } from './expressoes/acesso-membros';

import { ajustarAvaliadorSintatico } from './compilacao/ajustes-avaliador-sintatico';
import { TIPOS_RETORNO_METODOS_DICIONARIO, TIPOS_RETORNO_METODOS_TEXTO } from './ajudantes/metodos-embutidos';

import { membrosCompilar } from './compilacao/compilar';

export class CompiladorLLVM implements VisitanteDeleguaInterface {

    lexador: Lexador;
    avaliadorSintatico: AvaliadorSintatico;

    contexto: llvm.LLVMContext;
    modulo: llvm.Module;
    montador: llvm.IRBuilder;
    maquinaAlvo: llvm.TargetMachine;
    // Disposição de memória do alvo (tamanhos de estruturas, sizeof).
    layoutDados: llvm.DataLayout;
    // Alvo de compilação cruzada (ver alvos.ts). Indefinido: máquina atual.
    alvo: AlvoCompilacao | undefined;

    pilhaVariaveisEscopo: PilhaVariaveisEscopo;
    funcaoEscreva: llvm.FunctionCallee;
    funcaoLeia: llvm.FunctionCallee;
    funcaoInteiro: llvm.FunctionCallee;
    funcaoLongo: llvm.FunctionCallee;
    funcaoNumero: llvm.FunctionCallee;
    funcaoTextoMaiusculo: llvm.FunctionCallee;
    funcaoTextoMinusculo: llvm.FunctionCallee;
    funcaoTextoInclui: llvm.FunctionCallee;
    funcaoTextoSubtexto: llvm.FunctionCallee;
    funcaoTextoSubstituir: llvm.FunctionCallee;
    funcaoAleatorio: llvm.FunctionCallee;
    funcaoAleatorioEntre: llvm.FunctionCallee;
    funcaoTextoDeInteiro: llvm.FunctionCallee;
    funcaoTextoDeNumero: llvm.FunctionCallee;
    funcaoFormatar: llvm.FunctionCallee;
    funcaoVetorCriar: llvm.FunctionCallee;
    funcaoVetorAdicionar: llvm.FunctionCallee;
    funcaoVetorDefinirIndice: llvm.FunctionCallee;
    funcaoVetorRemoverUltimo: llvm.FunctionCallee;
    funcaoVetorRemoverPrimeiro: llvm.FunctionCallee;
    funcaoVetorInverter: llvm.FunctionCallee;
    funcaoVetorOrdenar: llvm.FunctionCallee;
    funcaoVetorFatiar: llvm.FunctionCallee;
    funcaoVetorJuntarInteiro: llvm.FunctionCallee;
    funcaoVetorJuntarNumero: llvm.FunctionCallee;
    funcaoVetorJuntarTexto: llvm.FunctionCallee;
    funcaoVetorFiltrarInteiro: llvm.FunctionCallee;
    funcaoVetorFiltrarNumero: llvm.FunctionCallee;
    funcaoVetorMapearInteiro: llvm.FunctionCallee;
    funcaoVetorMapearNumero: llvm.FunctionCallee;
    funcaoVetorMapearTexto: llvm.FunctionCallee;
    funcaoVetorTamanho: llvm.FunctionCallee;
    funcaoVetorIncluiTexto: llvm.FunctionCallee;
    funcaoDicionarioCriar: llvm.FunctionCallee;
    funcaoDicionarioDefinir: llvm.FunctionCallee;
    funcaoDicionarioObter: llvm.FunctionCallee;
    funcaoDicionarioContem: llvm.FunctionCallee;
    funcaoDicionarioTamanho: llvm.FunctionCallee;
    funcaoPotencia: llvm.FunctionCallee;
    funcaoStrlen: llvm.FunctionCallee;
    funcaoStrcmp: llvm.FunctionCallee;
    funcaoMalloc: llvm.FunctionCallee;

    protected registroClasses: Map<string, llvm.StructType> = new Map();
    protected indicesPropriedades: Map<string, Map<string, number>> = new Map();
    protected tiposPropriedades: Map<string, Map<string, string>> = new Map();
    protected metodosClasse: Map<string, Map<string, string>> = new Map();
    protected parametrosMetodosClasse: Map<string, Map<string, ParametroInterface[]>> = new Map();
    // Mapa de herança: nomeFIlho → nomePai (single inheritance).
    protected superClasses: Map<string, string> = new Map();
    // Id inteiro por classe, usado para identidade em tempo de execução (eInstanciaDe).
    // Atribuído incrementalmente à medida que classes são declaradas.
    protected idClasse: Map<string, number> = new Map();
    protected proximoIdClasse: number = 0;
    // Interfaces declaradas (`interface Nome { ... }`), registradas antes das classes.
    protected interfacesDeclaradas: Map<string, InterfaceDeclaracao> = new Map();
    // Interfaces que cada classe declara implementar diretamente (`implementa A, B`).
    protected interfacesDaClasse: Map<string, string[]> = new Map();
    // Funções de despacho dinâmico (chave `Tipo.metodo`), criadas sob demanda nos pontos de
    // chamada e preenchidas em preencherDespachos(), quando todas as classes já são conhecidas.
    protected despachos: Map<string, { funcao: llvm.Function; tipo: string; metodo: string; padrao?: llvm.Function }> =
        new Map();
    // `Classe.metodo` sobrescrito em alguma subclasse (direta ou indireta): só essas chamadas
    // precisam de despacho dinâmico. Calculado das declarações antes de compilar as classes.
    protected metodosSobrescritos: Set<string> = new Set();
    // Mapa de módulos importados: nomeModulo → (nomeFuncaoDelégua → FunctionCallee).
    // Populado em criarFuncaoNativa() à medida que as bibliotecas são implementadas.
    protected mapaModulos: Map<string, Map<string, EntradaFuncaoModulo>> = new Map();
    // Funções C do tempo de execução declaradas sob demanda por obterFuncaoRuntime().
    protected funcoesRuntime: Map<string, llvm.FunctionCallee> = new Map();
    // FFI: estruturas C declaradas como `classe estrangeira` com campos, e trampolins
    // gerados para passar funções Delégua a código C (ver ffi/compilacao-ffi.ts).
    estruturasEstrangeiras: Map<string, EstruturaEstrangeira> = new Map();
    trampolinsFFI: Map<llvm.Function, llvm.Function> = new Map();
    // Comparadores C gerados para vetor.ordenar(funcao), por função e tipo de elemento.
    comparadoresOrdenacao: Map<llvm.Function, Map<string, llvm.Function>> = new Map();
    // Quantidade de corpos de `tente` abertos na função sendo compilada (ver excecoes.ts):
    // retorna/sustar/continua precisam remover os tratadores correspondentes.
    pilhaTentes: TenteAtivo[] = [];
    contadorComparadores: number = 0;
    // Preenchidos por compilar(), para o ligador (ilc): módulos embutidos usados por
    // qualquer arquivo do programa e fontes/bibliotecas nativas declaradas por pacotes.
    modulosUtilizados: Set<string> = new Set();
    fontesNativasPacotes: Set<string> = new Set();
    bibliotecasNativasPacotes: Set<string> = new Set();
    protected pilhaIsto: llvm.Value[] = [];
    protected classesComMarcadorTipo: Set<string> = new Set();
    protected contadoresNaoNegativos: Set<string> = new Set();
    protected tipoEstruturaVetor: llvm.StructType = null;
    pilhaBlocosLoop: Array<{ blocoSaida: llvm.BasicBlock; blocoRetorno: llvm.BasicBlock; tentesAtivos?: number }> = [];
    protected contemExcecoes: boolean = false;
    /** Funções LLVM já criadas por declararPrototipoFuncao, por declaração. */
    protected prototiposFuncoes: Map<FuncaoDeclaracao, llvm.Function> = new Map();
    // Variáveis e constantes de nível superior compartilhadas com funções e métodos (globais.ts).
    globaisNivelSuperior: Map<Declaracao, llvm.GlobalVariable> = new Map();
    // Auxiliares de acesso a membros de objetos em `qualquer`, por nome (objetos-qualquer.ts).
    acessosQualquer: Map<string, AcessoQualquer> = new Map();
    // Valores de função e fechamentos (funcoes-valor.ts).
    pilhaNomesCapturados: Set<string>[] = [];
    celulaDoSlot: Map<llvm.Value, llvm.Value> = new Map();
    // Nomes dos vetores temporários de `para cada` sobre valores `qualquer`.
    protected contadorIteraveis: number = 0;
    capturasPendentes: CapturaPendente[] | null = null;
    trampolinsPendentes: any[] = [];
    trampolinsFuncoesNomeadas: Map<llvm.Function, llvm.Function> = new Map();
    metodosDeclaradosClasses: Set<string> = new Set();
    camposDeclaradosClasses: Set<string> = new Set();
    // Globais donos de referência ARC em qualquer função (não entram no quadro de uma função).
    globaisArc: Set<llvm.Value> = new Set();
    // Globais lidos ou alterados fora do ponto de entrada, e o global da declaração em compilação.
    globaisUsados: Set<llvm.Value> = new Set();
    tiposGlobais: Map<llvm.GlobalVariable, string> = new Map();
    // `var x = nomeDeFuncao` de nível superior: apelidos resolvidos em tempo de compilação, e o
    // escopo antes da declaração das funções do programa (funções embutidas).
    apelidosFuncao: Set<Declaracao> = new Set();
    escopoAntesDasFuncoes: Map<string, VariavelEscopo> = new Map();
    globalEmDeclaracao: { nome: string; global: llvm.GlobalVariable } | null = null;
    // Verdadeiro enquanto o corpo do ponto de entrada (não de funções aninhadas) é compilado.
    compilandoPontoEntrada = false;
    // Tipo de retorno esperado da função sendo compilada no momento (null = main / desconhecido).
    // Usado para converter i1 → i32 quando a função declara retorno 'inteiro'/'lógico'.
    protected tipoRetornoFuncaoAtual: string | null = null;
    // Contador para gerar nomes únicos de lambdas.
    protected contadorLambda: number = 0;
    // Cache de ponteiros de elementos de vetores para evitar loads redundantes do struct %Vetor.
    // Invalidado em mudanças de bloco básico e chamadas que podem realocar.
    protected cachePointerVetor: Map<string, llvm.Value> = new Map();
    // Bloco básico onde o cache é válido.
    protected cacheBlocoAtual: llvm.BasicBlock | null = null;
    protected _contadorNomesAnonimos: number = 0;
    // Literais de texto imortais (com cabeçalho ARC) já emitidos no módulo, por conteúdo.
    cacheLiteraisTextoArc: Map<string, llvm.Value> = new Map();
    // Descritores ARC (`__arc_desc_<Classe>`) já emitidos, por classe.
    descritoresArcClasse: Map<string, llvm.Value> = new Map();
    // Funções `__para_texto_<Classe>` (campo `para_texto` do descritor ARC) a preencher no fim.
    funcoesParaTextoClasse: Map<string, llvm.Function> = new Map();
    // Campos @fraco (referências fracas) de cada classe, inclusive os herdados.
    camposFracosArc: Map<string, Set<string>> = new Map();
    // Quadros ARC (slots donos, temporários e retornos): pilha das funções em emissão e
    // quadros já encerrados, finalizados ao fim da compilação.
    pilhaQuadrosArc: QuadroArc[] = [];
    quadrosArcConcluidos: QuadroArc[] = [];
    // Nome de cada função (wrapper JS → nome) e funções Delégua cujo retorno ptr é +1.
    nomesFuncoesArc: WeakMap<object, string> = new WeakMap();
    funcoesRetornoProprioArc: Set<string> = new Set();

    // Bibliotecas estrangeiras referenciadas por classes @definicao.
    // Campo público para que ilc.ts possa adicionar flags -l ao linker.
    bibliotecasEstrangeiras: Set<string> = new Set();
    // Nomes de classes estrangeiras declaradas — permite que visitarExpressaoDeVariavel
    // retorne um sentinela em vez de lançar erro ao acessar LibM.metodo().
    protected classesEstrangeiras: Set<string> = new Set();

    // Metadados de depuração DWARF (populados apenas quando emitirDebug=true em compilar()).
    protected construtorDebug: llvm.DIBuilder | null = null;
    protected arquivoDebug: llvm.DIFile | null = null;
    protected unidadeCompilacaoDebug: llvm.DICompileUnit | null = null;
    // Pilha de subprogramas ativos — o topo é o escopo de depuração corrente.
    protected pilhaSubprogramas: llvm.DISubprogram[] = [];
    // Mapa de hashArquivo → caminho absoluto e cache de DIFile por hash.
    protected mapaHashParaCaminho: Map<number, string> = new Map();
    protected cacheArquivosDebug: Map<number, llvm.DIFile> = new Map();
    // DIFile da função sendo compilada no momento (trocado em criarSubprogramaDebug).
    protected arquivoDebugFuncaoAtual: llvm.DIFile | null = null;

    printfFormatos: Map<string, string> = new Map<string, string>([
        ['inteiro', '%d'],
        ['longo', '%lld'],
        ['número', '%g'],
        ['texto', '%s'],
        // Escrito como texto: `verdadeiro` ou `falso` (ver textoDeLogico).
        ['lógico', '%s'],
        ['logico', '%s'],
    ]);

    scanfFormatos: Map<string, string> = new Map<string, string>([
        ['inteiro', '%d'],
        ['longo', '%lld'],
        ['número', '%lf'],
        ['texto', '%s'],
    ]);

    scanfFormatosCarregados: Map<string, llvm.Constant> = new Map<string, llvm.Constant>();

    protected readonly NOMES_BLOCOS = {
        ESCOLHA_APOS: 'escolha_apos',
        ESCOLHA_CASO: 'escolha_caso',
        ESCOLHA_CORPO: 'escolha_corpo',
        ESCOLHA_PADRAO: 'escolha_padrao',
        SE_ENTAO: 'se_entao',
        SE_SENAO: 'se_senao',
        SE_APOS: 'se_apos',
        PARA_CABECA: 'para_cabeca',
        PARA_CORPO: 'para_corpo',
        PARA_INCREMENTO: 'para_incremento',
        PARA_APOS: 'para_apos',
        LOAD_ESCOLHA: 'load_escolha',
        LOAD_CONDICAO_SE: 'load_condicao_se',
        LOAD_CONDICAO_PARA: 'load_condicao_para',
        LOAD_OPERANDO: 'load_operando',
        CASO_OU: 'caso_ou',
        TENTE_CORPO: 'tente_corpo',
        TENTE_SENAO: 'tente_senao',
        TENTE_APOS: 'tente_apos',
        PEGUE_LANDING: 'pegue_landing',
        PEGUE_CORPO: 'pegue_corpo',
        FINALMENTE_CORPO: 'finalmente_corpo',
        TENTE_APOS_FINAL: 'tente_apos_final',
    };

    // Métodos de registro de módulos (implementados via mixin em registro-modulos/).

    // Exceções (implementado via mixin em excecoes.ts).

    // vetor.ordenar(funcao) (implementado via mixin em ordenacao.ts).

    // FFI (implementado via mixin em ffi/compilacao-ffi.ts).

    constructor() {
        this.lexador = new Lexador();
        this.avaliadorSintatico = new AvaliadorSintatico();
        this.pilhaVariaveisEscopo = new PilhaVariaveisEscopo();
    }

    /**
     * Pequenos utilitários usados em várias visitas.
     */

    // Retorna verdadeiro se o incremento do laço garante que a variável
    // de nome `nomeVariavel` nunca decresce (ex.: i++, i += 1).
    protected arquivoDeSimbolo(simbolo: any): string | undefined {
        const hash = simbolo?.hashArquivo as number | undefined;
        return hash !== undefined ? this.mapaHashParaCaminho.get(hash) : undefined;
    }

    protected extrairNomeValorLlvm(valor: llvm.Value): string {
        try {
            const nome = valor.getName();
            if (nome && nome.length > 0) return nome;
        } catch {
            // getName() lança "Illegal invocation" em certos tipos de instrução LLVM
            // quando o binding nativo valida `this` contra o tipo C++ específico
        }
        try {
            const rep = valor.toString();
            if (rep && rep !== '[object Object]') return rep;
        } catch {
            // toString() também pode falhar em objetos nativos
        }
        return `_vec_${++this._contadorNomesAnonimos}`;
    }

    // Verifica se um `llvm.Type` é um ponteiro (PointerType).
    protected garantirCondicaoI1(valor: llvm.Value): llvm.Value {
        const construtorTipo = valor?.getType()?.constructor;
        // Double (construtor LLVM 'Type') usado como condição: comparar com 0.0
        if (construtorTipo === llvm.Type) {
            const zero = ConstantFP.get(this.contexto, new APFloat(0.0));
            return this.montador.CreateFCmpONE(valor, zero, 'cond_i1');
        }
        if (construtorTipo === llvm.IntegerType) {
            if (valor.getType().isIntegerTy(1)) return valor;
            // getNullValue cria zero do mesmo tipo (i1, i32, i64...) sem precisar de getIntegerBitWidth.
            const zero = llvm.Constant.getNullValue(valor.getType());
            return this.montador.CreateICmpNE(valor, zero, 'cond_i1');
        }
        // Ponteiro: veracidade de um `qualquer` (nulo, falso, 0 e "" são falsos; objetos, verdadeiros).
        if (construtorTipo === llvm.PointerType) {
            return this.veracidadeQualquer(valor);
        }
        return valor;
    }

    // Guarda um valor em uma VariavelEscopo (ou faz nothing se o destino não for ponteiro).
    // Faz conversões simples entre inteiro/número se necessário.
    protected armazenarEmVariavel(
        destino: VariavelEscopo | llvm.Value,
        valor: llvm.Value,
        tipoDestinoDelegua?: string,
        tipoValorDelegua?: string
    ): void {
        if (destino instanceof VariavelEscopo) {
            const destTipo = destino.variavelLlvm.getType();
            if (tipoEhPonteiro(destTipo)) {
                // Se for necessário ajustar o tipo entre inteiro <-> número:
                if (tipoDestinoDelegua && tipoValorDelegua && tipoDestinoDelegua !== tipoValorDelegua) {
                    if (tipoDestinoDelegua === 'inteiro' && tipoValorDelegua === 'número') {
                        valor = this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), 'double_para_int');
                    } else if (tipoDestinoDelegua === 'número' && tipoValorDelegua === 'inteiro') {
                        valor = this.montador.CreateSIToFP(valor, this.montador.getDoubleTy(), 'int_para_double');
                    }
                }
                const tipoArc = destino.tipo || tipoDestinoDelegua;
                if (this.tipoGerenciadoArc(tipoArc) && tipoEhPonteiro(valor.getType())) {
                    if (this.slotEhDonoArc(destino.variavelLlvm)) {
                        // Variável local dona de referência: move um temporário ou retém o novo; libera o antigo.
                        this.atribuirDonoArc(destino.variavelLlvm, valor);
                    } else {
                        // Slot de outro dono (ex.: parâmetro texto, que é o slot de quem chamou):
                        // só retém o novo valor. Nunca libera o antigo, que não é nosso.
                        this.emitirArcReter(valor);
                        this.montador.CreateStore(valor, destino.variavelLlvm);
                    }
                } else {
                    this.montador.CreateStore(valor, destino.variavelLlvm);
                }
            } else {
                // Destino já é valor direto: não faz sentido armazenar, mas podemos tentar sobrescrever
                // (isso é raro; normalmente destino será ponteiro).
                // No caso, não fazemos nada.
            }
        } else {
            // destino não é VariavelEscopo: nada a fazer.
        }
    }

    // Aceita (processa) todas as declarações de um bloco/arranjo.
    async aceitarListaDeclaracoes(declaracoes: Declaracao[] | undefined): Promise<void> {
        if (!declaracoes) return;
        for (const declaracao of declaracoes) {
            await declaracao.aceitar(this);
        }
    }

    // Conveniência para aceitar (resolver) um construto e carregar seu valor se for VariavelEscopo.
    protected async aceitarECarregar(
        possivelVariavel: ConstrutoInterface | VariavelEscopo | llvm.Value,
        tipo?: string,
        nomeLoad?: string
    ): Promise<llvm.Value | VariavelEscopo> {
        let resolvido: unknown;
        if (possivelVariavel && 'aceitar' in possivelVariavel && typeof possivelVariavel.aceitar === 'function') {
            resolvido = await (possivelVariavel as ConstrutoInterface).aceitar(this);
        } else {
            resolvido = possivelVariavel;
        }
        if (resolvido instanceof VariavelEscopo) {
            if (nomeLoad && tipo) {
                const tipoLlvm = this.obterTipoLlvm(tipo);
                return this.montador.CreateLoad(tipoLlvm, resolvido.variavelLlvm, nomeLoad);
            }
            return resolvido;
        }
        return resolvido as llvm.Value | VariavelEscopo;
    }

    // ─── Auxiliares de depuração DWARF ───────────────────────────────────────

    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Implementações úteis padrão para visitantes que eram esboços.
     *
     * Observação: as implementações aqui buscam oferecer comportamento útil
     * e conservador (traversal/armazenamento/carregamento), não suporte completo
     * a todas as construções complexas (ex.: métodos, indexações complexas, classes).
     */

    async visitarDeclaracaoCabecalhoPrograma(_: CabecalhoPrograma): Promise<any> {
        // Normalmente só marca metadados; não produz IR.
        return Promise.resolve();
    }

    async visitarDeclaracaoClasse(declaracao: Classe): Promise<any> {
        return this.compilarDeclaracaoClasse(declaracao);
    }

    async visitarDeclaracaoComentario(_: Comentario): Promise<any> {
        // Comentários não são tratados no LLVM.
        return Promise.resolve();
    }

    async visitarDeclaracaoConst(declaracao: Const): Promise<any> {
        return this.compilarDeclaracaoConst(declaracao);
    }

    async visitarDeclaracaoConstMultiplo(declaracao: ConstMultiplo): Promise<any> {
        return this.compilarDeclaracaoConstMultiplo(declaracao);
    }

    async visitarDeclaracaoDeExpressao(declaracao: Expressao): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
        await declaracao.expressao.aceitar(this);
        return Promise.resolve();
    }

    async visitarDeclaracaoEnquanto(declaracao: Enquanto): Promise<any> {
        return this.compilarDeclaracaoEnquanto(declaracao);
    }

    async visitarDeclaracaoEscrevaMesmaLinha(declaracao: EscrevaMesmaLinha): Promise<any> {
        return this.compilarDeclaracaoEscrevaMesmaLinha(declaracao);
    }

    async visitarDeclaracaoFazer(declaracao: Fazer): Promise<any> {
        return this.compilarDeclaracaoFazer(declaracao);
    }

    async visitarDeclaracaoAjuda(_: Ajuda): Promise<any> {
        // Sistema de ajuda em tempo de execução não tem mapeamento em IR.
        return Promise.resolve();
    }

    async visitarDeclaracaoExtensao(declaracao: Extensao): Promise<any> {
        const membrosOuMetodos = (declaracao as any).membros ?? declaracao.metodos;
        if (Array.isArray(membrosOuMetodos)) {
            await this.aceitarListaDeclaracoes(membrosOuMetodos);
        }

        return Promise.resolve();
    }

    async visitarDeclaracaoImportar(declaracao: Importar): Promise<any> {
        // Resolve o nome do módulo a partir do caminho (normalmente um Literal com valor string).
        const nomeModulo: string = declaracao.caminho?.valor ?? '';

        if (!this.mapaModulos.has(nomeModulo)) {
            // Módulo desconhecido (ex: caminho de arquivo) — ignorado nesta fase.
            return Promise.resolve();
        }

        // Forma 2a: importar tudo como alias de 'modulo'
        if (declaracao.simboloTudo) {
            const alias = declaracao.simboloTudo.lexema;
            const sentinela = new VariavelEscopo(null, undefined, `modulo:${nomeModulo}`);
            this.pilhaVariaveisEscopo.topoDaPilha().set(alias, sentinela);
            return Promise.resolve();
        }

        // Forma 2b: importar { fn1, fn2 } de 'modulo'
        if (declaracao.elementosImportacao.length > 0) {
            const funcoes = this.mapaModulos.get(nomeModulo);
            for (const elemento of declaracao.elementosImportacao) {
                const nomeFuncao = elemento.lexema;
                const entrada = funcoes?.get(nomeFuncao);
                if (entrada) {
                    // getCallee() retorna o llvm.Value (llvm.Function) subjacente ao FunctionCallee.
                    const llvmFuncao = entrada.callee.getCallee();
                    this.pilhaVariaveisEscopo
                        .topoDaPilha()
                        .set(nomeFuncao, new VariavelEscopo(llvmFuncao, undefined, 'função'));
                }
            }
        }

        return Promise.resolve();
    }

    async visitarDeclaracaoInterface(_: InterfaceDeclaracao): Promise<any> {
        // Interfaces são registradas antes das classes (registrarInterface); sem geração de IR.
        return Promise.resolve();
    }

    async visitarDeclaracaoInicioAlgoritmo(_: InicioAlgoritmo): Promise<any> {
        // Marca início — nada a gerar.
        return Promise.resolve();
    }

    async visitarDeclaracaoParaCada(declaracao: ParaCada): Promise<any> {
        return this.compilarDeclaracaoParaCada(declaracao);
    }

    async visitarDeclaracaoTextoDocumentacao(_: TextoDocumentacao): Promise<any> {
        // Docstrings não geram IR.
        return Promise.resolve();
    }

    async visitarDeclaracaoTendoComo(declaracao: TendoComo): Promise<any> {
        // Semântica de "tendo como" (ex.: try-with-resources) não implementada; percorre corpo.
        await this.aceitarListaDeclaracoes(declaracao.corpo?.declaracoes);
        return Promise.resolve();
    }

    async visitarDeclaracaoTente(declaracao: Tente): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
        await this.compilarTente(declaracao);
        return Promise.resolve();
    }

    async visitarDeclaracaoVarMultiplo(declaracao: VarMultiplo): Promise<any> {
        return this.compilarDeclaracaoVarMultiplo(declaracao);
    }

    /** Contador para nomes únicos das variáveis temporárias criadas pelo compilador. */
    protected contadorTemporarias = 0;

    async visitarExpressaoAtribuicaoMultipla(expressao: AtribuicaoMultipla): Promise<any> {
        return this.compilarExpressaoAtribuicaoMultipla(expressao);
    }

    async visitarExpressaoDeAtribuicao(expressao: Atribuir): Promise<any> {
        return this.compilarExpressaoDeAtribuicao(expressao);
    }

    async visitarExpressaoAcessoIndiceVariavel(expressao: AcessoIndiceVariavel): Promise<any> {
        return this.compilarExpressaoAcessoIndiceVariavel(expressao);
    }

    async visitarExpressaoAcessoElementoMatriz(expressao: AcessoElementoMatriz): Promise<any> {
        return this.compilarExpressaoAcessoElementoMatriz(expressao);
    }

    async visitarExpressaoAcessoMetodo(expressao: AcessoMetodo): Promise<any> {
        return this.compilarExpressaoAcessoMetodo(expressao);
    }

    async visitarExpressaoAcessoMetodoOuPropriedade(expressao: AcessoMetodoOuPropriedade): Promise<any> {
        return this.compilarExpressaoAcessoMetodoOuPropriedade(expressao);
    }

    async visitarExpressaoAcessoPropriedade(expressao: AcessoPropriedade): Promise<any> {
        return this.compilarExpressaoAcessoPropriedade(expressao);
    }

    async visitarExpressaoArgumentoReferenciaFuncao(expressao: ArgumentoReferenciaFuncao): Promise<any> {
        const alvo = (expressao as unknown as { valor?: ConstrutoInterface; argumento?: ConstrutoInterface; referencia?: ConstrutoInterface })
            .valor ??
            (expressao as unknown as { valor?: ConstrutoInterface; argumento?: ConstrutoInterface; referencia?: ConstrutoInterface }).argumento ??
            (expressao as unknown as { valor?: ConstrutoInterface; argumento?: ConstrutoInterface; referencia?: ConstrutoInterface }).referencia;
        if (alvo?.aceitar) {
            return await alvo.aceitar(this);
        }

        return Promise.resolve(alvo);
    }

    async visitarExpressaoAtribuicaoPorIndice(expressao: AtribuicaoPorIndice): Promise<any> {
        return this.compilarExpressaoAtribuicaoPorIndice(expressao);
    }

    async visitarExpressaoAtribuicaoPorIndicesMatriz(expressao: AtribuicaoPorIndicesMatriz): Promise<any> {
        return this.compilarExpressaoAtribuicaoPorIndicesMatriz(expressao);
    }

    async visitarExpressaoDefinirValor(expressao: DefinirValor): Promise<any> {
        return this.compilarExpressaoDefinirValor(expressao);
    }

    async visitarExpressaoDeleguaFuncao(expressao: FuncaoConstruto): Promise<any> {
        // Função anônima usada como valor (ver visitarExpressaoFuncaoConstruto).
        if (!this.montador || !this.modulo) return Promise.resolve(expressao);
        return this.criarValorFuncaoAnonima(expressao);
    }

    async visitarExpressaoDicionario(expressao: Dicionario): Promise<any> {
        return this.compilarExpressaoDicionario(expressao);
    }

    async visitarExpressaoAcessoIntervaloVariavel(expressao: AcessoIntervaloVariavel): Promise<any> {
        return this.compilarExpressaoAcessoIntervaloVariavel(expressao);
    }

    async visitarExpressaoAjuda(_: AjudaComoConstruto): Promise<any> {
        // Sistema de ajuda em tempo de execução não tem mapeamento em IR.
        return Promise.resolve();
    }

    async visitarExpressaoElvis(expressao: Elvis): Promise<any> {
        return this.compilarExpressaoElvis(expressao);
    }

    async visitarExpressaoEnquanto(expressao: EnquantoComoConstruto): Promise<any> {
        // Trivial: delega ao corpo e condição.
        await expressao.condicao.aceitar(this);
        await this.aceitarListaDeclaracoes(expressao.corpo?.declaracoes);
        return Promise.resolve();
    }

    async visitarExpressaoExpressaoRegular(expressao: ExpressaoRegular): Promise<RegExp> {
        // Retorna RegExp nativo (não integrado ao IR).
        return Promise.resolve(new RegExp(expressao.valor));
    }

    async visitarExpressaoFalhar(expressao: Falhar): Promise<any> {
        this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
        await this.compilarFalhar(expressao);
        return Promise.resolve();
    }

    async visitarExpressaoFazer(expressao: FazerComoConstruto): Promise<any> {
        await this.aceitarListaDeclaracoes(expressao.caminhoFazer?.declaracoes);
        await expressao.condicaoEnquanto.aceitar(this);
        return Promise.resolve();
    }

    async visitarExpressaoFimPara(_: FimPara): Promise<any> {
        // Marca fim de for; sem geração direta de IR.
        return Promise.resolve();
    }

    async visitarExpressaoFormatacaoEscrita(declaracao: FormatacaoEscrita): Promise<any> {
        const declaracaoTipada = declaracao as unknown as { expressao?: ConstrutoInterface; valor?: ConstrutoInterface; casasDecimais?: number };
        const expressaoBase = declaracaoTipada.expressao ?? declaracaoTipada.valor;
        const valorResolvido = expressaoBase?.aceitar ? await expressaoBase.aceitar(this) : expressaoBase;

        // Semântica conservadora: em caminhos sem IR, aplica formatação textual simples.
        const casasDecimais = declaracaoTipada.casasDecimais;
        if (typeof valorResolvido === 'number' && Number.isInteger(casasDecimais) && casasDecimais >= 0) {
            return Promise.resolve(valorResolvido.toFixed(casasDecimais));
        }

        return Promise.resolve(valorResolvido);
    }

    async visitarExpressaoFuncaoConstruto(expressao: FuncaoConstruto): Promise<any> {
        return this.compilarExpressaoFuncaoConstruto(expressao);
    }

    async visitarExpressaoImportar(expressao: ImportarComoConstruto): Promise<any> {
        // Importação dinâmica: var mod = importar('nomeModulo')
        // Retorna um VariavelEscopo sentinela com tipo 'modulo:<nome>' quando o módulo
        // é uma biblioteca embutida reconhecida.
        const nomeModulo = (expressao.caminho?.valor ?? '') as string;
        if (nomeModulo && this.mapaModulos.has(nomeModulo)) {
            return Promise.resolve(new VariavelEscopo(null, undefined, `modulo:${nomeModulo}`));
        }
        // Módulo não reconhecido — pode ser um caminho de arquivo; ignorado nesta fase.
        return Promise.resolve();
    }

    async visitarExpressaoIsto(_: Isto): Promise<any> {
        const istoEscopo = this.pilhaVariaveisEscopo.obterValor('isto');
        return Promise.resolve(istoEscopo ?? null);
    }

    async visitarExpressaoLeia(expressao: Leia): Promise<llvm.Value> {
        const mensagemPrompt = expressao.argumentos[0];
        const mensagemResolvida = mensagemPrompt
            ? await mensagemPrompt.aceitar(this)
            : this.montador.CreateGlobalStringPtr('', 'leia_prompt_vazio', 0, this.modulo);

        const tipoLeitura = expressao.tipo || 'texto';
        const formatoLeia = this.buscarFormatoLeia(tipoLeitura);
        const result = this.montador.CreateCall(this.funcaoLeia, [mensagemResolvida, formatoLeia]);

        return result;
    }

    async visitarExpressaoListaCompreensao(listaCompreensao: ListaCompreensao): Promise<any> {
        return this.compilarExpressaoListaCompreensao(listaCompreensao);
    }

    async visitarExpressaoLogica(expressao: Logico): Promise<any> {
        return this.compilarExpressaoLogica(expressao);
    }

    async visitarExpressaoPara(expressao: ParaComoConstruto): Promise<any> {
        // Fallback: processa inicializadores, condição e corpo.
        for (const init of [].concat(expressao.inicializador || [])) {
            await init.aceitar(this);
        }
        await expressao.condicao?.aceitar(this);
        await this.aceitarListaDeclaracoes(expressao.corpo?.declaracoes);
        return Promise.resolve();
    }

    async visitarExpressaoParaCada(expressao: ParaCadaComoConstruto): Promise<any> {
        const iteravel = (expressao as any).vetorOuDicionario ?? (expressao as any).iteravel;

        await this.executarCorpoParaCada(
            expressao.variavelIteracao,
            iteravel,
            expressao.corpo?.declaracoes || []
        );
        return Promise.resolve();
    }

    async visitarExpressaoReferenciaFuncao(expressao: ReferenciaFuncao): Promise<any> {
        // Retorna a VariavelEscopo correspondente à referência (se existir).
        try {
            return this.pilhaVariaveisEscopo.obterValor(expressao.simboloFuncao.lexema);
        } catch {
            return undefined;
        }
    }

    async visitarExpressaoRetornar(declaracao: Retorna): Promise<any> {
        return this.compilarExpressaoRetornar(declaracao);
    }

    async visitarExpressaoSeparador(_: Separador): Promise<any> {
        return Promise.resolve();
    }

    async visitarExpressaoSeTernario(expressao: SeTernario): Promise<any> {
        return this.compilarExpressaoSeTernario(expressao);
    }

    async visitarExpressaoSuper(expressao: Super): Promise<any> {
        return this.compilarExpressaoSuper(expressao);
    }

    async visitarExpressaoSustar(declaracao?: Sustar): Promise<any> {
        return this.compilarExpressaoSustar(declaracao);
    }

    async visitarExpressaoTupla(expressao: Tupla): Promise<any> {
        return this.compilarExpressaoTupla(expressao);
    }

    async visitarExpressaoTuplaN(expressao: TuplaN): Promise<any> {
        return this.compilarExpressaoTuplaN(expressao);
    }

    async visitarExpressaoTipoDe(expressao: TipoDe): Promise<any> {
        const expressaoTipada = expressao as unknown as TipoDeDialeto;
        const alvo = expressaoTipada.valor ?? expressaoTipada.expressao ?? expressaoTipada.argumento;

        let tipoInferido = 'desconhecido';
        if (alvo) {
            tipoInferido = this.resolverTipoConstruto(alvo) || tipoInferido;
        }

        // Durante testes unitários sem inicialização de LLVM, retorna string simples.
        if (!this.montador || !this.modulo) {
            return Promise.resolve(tipoInferido);
        }

        // `qualquer`: o tipo real só se sabe em tempo de execução, pela etiqueta (qualquer.ts).
        // Texto também: pode ser um `caractere` (descritor próprio, mesmo layout de texto).
        if (alvo && (tipoInferido === 'qualquer' || tipoInferido === 'texto')) {
            const ptr = this.montador.getPtrTy();
            const valor = this.operandoComoQualquer(await alvo.aceitar(this), 'qualquer');
            return this.montador.CreateCall(
                this.obterFuncaoRuntime('delegua_qualquer_nome_tipo', ptr, [ptr]),
                [valor],
                'qualquer_nome_tipo'
            );
        }

        return Promise.resolve(
            this.literalTextoArc(tipoInferido)
        );
    }

    async visitarExpressaoUnaria(expressao: Unario): Promise<llvm.Value> {
        return this.compilarExpressaoUnaria(expressao);
    }

    async visitarExpressaoVetor(expressao: Vetor): Promise<any> {
        return this.compilarExpressaoVetor(expressao);
    }

    protected async visitarCorpoFuncao(
        funcaoConstruto: FuncaoConstruto,
        objetoLlvmFuncao: llvm.Function,
        parametrosDebug?: Array<{ arg: llvm.Value; nome: string; tipo: string; argNo: number; linha: number }>
    ) {
        return this.compilarCorpoFuncao(funcaoConstruto, objetoLlvmFuncao, parametrosDebug);
    }

    protected obterTipoLlvm(tipoDelegua: string): llvm.Type {
        switch (tipoDelegua) {
            case 'inteiro':
            case 'função<inteiro>':
                return this.montador.getInt32Ty();
            case 'longo':
            case 'função<longo>':
                return llvm.Type.getInt64Ty(this.contexto);
            case 'numero':
            case 'número':
            case 'função<numero>':
            case 'função<número>':
                return this.montador.getDoubleTy();
            case 'texto':
                return this.montador.getPtrTy();
            case 'lógico':
            case 'logico':
                return llvm.Type.getInt1Ty(this.contexto);
            default:
                if (tipoEhVetor(tipoDelegua) || this.tipoEhOpaco(tipoDelegua)) {
                    return this.montador.getPtrTy();
                }
                // Tipos de classe conhecidos ou desconhecidos: ponteiro opaco.
                return llvm.PointerType.get(this.contexto, 0);
        }
    }

    /**
     * Resolve um índice de acesso a vetor (leitura ou escrita) como um `i32` do LLVM,
     * pronto para uso em GEP.
     *
     * Trata `indiceResolvido` como `VariavelEscopo` só faz `CreateLoad` quando
     * `variavelLlvm` de fato é um ponteiro (`tipoEhPonteiro`). Parâmetros escalares
     * (`inteiro`/`número`) só recebem uma alloca — e portanto só viram ponteiro — quando a
     * depuração DWARF está habilitada (ver `visitarCorpoFuncao`); sem `-g`/`--debug`, o
     * argumento já chega como valor pronto no registrador, e um `CreateLoad` incondicional
     * sobre ele falha a verificação do módulo LLVM com "Load operand must be a pointer."
     * Reproduz isoladamente ao indexar (leitura OU escrita) qualquer vetor com uma
     * variável de parâmetro como índice, fora do modo de depuração.
     */
    protected resolverIndiceVetorComoI32(
        indiceBruto: ConstrutoInterface | undefined,
        indiceResolvido: unknown,
        sufixoNome: string
    ): llvm.Value {
        if (indiceBruto instanceof Literal && typeof indiceBruto.valor === 'number') {
            return ConstantInt.get(this.contexto, new APInt(32, Math.trunc(indiceBruto.valor)));
        }

        if (indiceResolvido instanceof VariavelEscopo) {
            const tipoIdx = indiceResolvido.tipo ?? 'número';
            const tipoIdxLlvm = this.obterTipoLlvm(tipoIdx);
            const precisaCarregar = tipoEhPonteiro(indiceResolvido.variavelLlvm.getType());
            const valorBruto = precisaCarregar
                ? this.montador.CreateLoad(tipoIdxLlvm, indiceResolvido.variavelLlvm, `idx_${sufixoNome}`)
                : indiceResolvido.variavelLlvm;

            if (tipoIdx === 'número') {
                return this.montador.CreateFPToSI(valorBruto, this.montador.getInt32Ty(), `idx_${sufixoNome}_i`);
            }
            return this.indiceComoInteiro(valorBruto, sufixoNome);
        }

        if (typeof indiceResolvido === 'number') {
            return ConstantInt.get(this.contexto, new APInt(32, Math.trunc(indiceResolvido)));
        }

        // Expressões como `i + 1` chegam como valor já calculado, que pode ser double.
        return this.indiceComoInteiro(indiceResolvido as llvm.Value, sufixoNome);
    }

    /** GEP exige índice inteiro: converte um índice de ponto flutuante para i32. */
    protected indiceComoInteiro(valor: llvm.Value, sufixoNome: string): llvm.Value {
        // Compara o TypeID: isDoubleTy()/isIntegerTy() falham em algumas subclasses de Type
        // nos bindings (ver carregarArgumentoInteiro).
        const idTipo = valor?.getType?.().getTypeID();
        if (idTipo === llvm.Type.TypeID.DoubleTyID || idTipo === llvm.Type.TypeID.FloatTyID) {
            return this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), `idx_${sufixoNome}_i`);
        }
        // Índice `qualquer` (ex.: `i + 1` com `i` sem tipo): convertido pela etiqueta.
        if (idTipo === llvm.Type.TypeID.PointerTyID) {
            return this.converterQualquerPara(valor, 'inteiro');
        }
        return valor;
    }

    /**
     * Carrega um valor se ele for uma variável de escopo do tipo ponteiro.
     * Se o valor já for um llvm.Value direto, retorna ele mesmo.
     */
    /**
     * Tipo de um valor já visitado. O tipo escalar que o compilador deu à variável prevalece sobre
     * o do avaliador sintático, que é `qualquer` para o que só o compilador conhece (ex.:
     * `var v = modulo.funcao()`): carregar o slot com outro tipo reinterpreta os seus bytes.
     */
    protected tipoValorCarregado(valor: llvm.Value | VariavelEscopo, tipoConstruto: string): string {
        const escalares = ['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico'];
        return valor instanceof VariavelEscopo && escalares.includes(valor.tipo) ? valor.tipo : tipoConstruto;
    }

    /** Carrega uma condição (`se`, laços, ternário) e a converte para i1 pela veracidade do valor. */
    protected carregarCondicao(valor: llvm.Value | VariavelEscopo, tipoConstruto: string, nomeLoad: string): llvm.Value {
        return this.garantirCondicaoI1(
            this.carregarValorSeNecessario(valor, this.tipoValorCarregado(valor, tipoConstruto), nomeLoad)
        );
    }

    protected carregarValorSeNecessario(
        valor: llvm.Value | VariavelEscopo,
        tipoDelegua: string,
        nomeLoad: string
    ): llvm.Value {
        if (valor instanceof VariavelEscopo) {
            const tipoVariavel = valor.variavelLlvm.getType();
            // Instâncias de classe são sempre ponteiro direto (single indirection) — mesma
            // convenção de carregarPtrClasseSePreciso/resolverOperando: só AllocaInst/GEP
            // apontam PARA o ponteiro do objeto (precisam de load); Argument/CallInst/
            // LoadInst já SÃO o ponteiro. texto/lógico/qualquer/dicionário seguem a
            // convenção oposta (sempre ptr* de dupla indireção, sempre precisam de um load),
            // por isso usam apenas o tipo LLVM (`tipoEhPonteiro`) para decidir.
            if (this.ehTipoObjeto(tipoDelegua) || tipoEhVetor(tipoDelegua)) {
                const construtorInst = valor.variavelLlvm?.constructor;
                const precisaCarregar = (construtorInst === llvm.AllocaInst || construtorInst === llvm.GlobalVariable) || construtorInst === llvm.GetElementPtrInst;
                return precisaCarregar
                    ? this.montador.CreateLoad(this.montador.getPtrTy(), valor.variavelLlvm, nomeLoad)
                    : valor.variavelLlvm;
            }
            if (tipoEhPonteiro(tipoVariavel)) {
                const tipoLlvm = this.obterTipoLlvm(tipoDelegua);
                // Variável escalar de outro tipo (ex.: `var i = 3`, número, gravada num campo
                // inteiro): carrega com o tipo da variável e converte, em vez de reinterpretar
                // os bytes do slot (ler um i32 de um double dava os bits baixos do número).
                const escalares = ['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico'];
                if (escalares.includes(valor.tipo) && escalares.includes(tipoDelegua) && valor.tipo !== tipoDelegua) {
                    const carregado = this.montador.CreateLoad(this.obterTipoLlvm(valor.tipo), valor.variavelLlvm, nomeLoad);
                    return this.coagirEscalar(carregado, tipoLlvm, `${nomeLoad}_conv`);
                }
                return this.montador.CreateLoad(tipoLlvm, valor.variavelLlvm, nomeLoad);
            }
            return valor.variavelLlvm;
        }
        return valor as llvm.Value;
    }

    /**
     * Processa uma lista de declarações sequencialmente.
     */
    protected async processarDeclaracoesBloco(declaracoes: Declaracao[]): Promise<void> {
        for (const declaracao of declaracoes) {
            await declaracao.aceitar(this);
        }
    }

    async visitarDeclaracaoDefinicaoFuncao(declaracao: FuncaoDeclaracao): Promise<void> {
        return this.compilarDeclaracaoDefinicaoFuncao(declaracao);
    }

    async visitarDeclaracaoEscolha(declaracao: Escolha): Promise<any> {
        return this.compilarDeclaracaoEscolha(declaracao);
    }

    async visitarDeclaracaoEscreva(declaracao: Escreva): Promise<any> {
        return this.compilarDeclaracaoEscreva(declaracao);
    }

    async visitarDeclaracaoPara(declaracao: Para): Promise<Promise<any> | void> {
        return this.compilarDeclaracaoPara(declaracao);
    }

    async visitarDeclaracaoSe(declaracao: Se): Promise<any> {
        return this.compilarDeclaracaoSe(declaracao);
    }

    async visitarDeclaracaoVar(declaracao: Var): Promise<any> {
        return this.compilarDeclaracaoVar(declaracao);
    }

    async visitarExpressaoAgrupamento(expressao: Agrupamento): Promise<any> {
        return this.compilarExpressaoAgrupamento(expressao);
    }

    static readonly BIBLIOTECA_NATIVA_PACOTE = 'nativo';

    static readonly TIPOS_RETORNO_METODOS_TEXTO = TIPOS_RETORNO_METODOS_TEXTO;
    static readonly TIPOS_RETORNO_METODOS_DICIONARIO = TIPOS_RETORNO_METODOS_DICIONARIO;

    // Tipo de retorno de um método embutido (texto, dicionário, vetor) ou de uma
    // função de módulo importado. Undefined se não for um deles.
    protected tipoRetornoMetodoEmbutido(tipoObjeto: string, nomeMetodo: string): string | undefined {
        if (!tipoObjeto || !nomeMetodo) return undefined;
        // Estrutura.tamanhoEmBytes() (sizeof de estrutura estrangeira).
        if (nomeMetodo === 'tamanhoEmBytes' && this.estruturasEstrangeiras.has(tipoObjeto)) return 'inteiro';
        if (tipoObjeto === 'texto') return CompiladorLLVM.TIPOS_RETORNO_METODOS_TEXTO[nomeMetodo];
        if (tipoEhDicionario(tipoObjeto)) return CompiladorLLVM.TIPOS_RETORNO_METODOS_DICIONARIO[nomeMetodo];
        if (tipoEhVetor(tipoObjeto)) {
            if (nomeMetodo === 'tamanho') return 'inteiro';
            if (nomeMetodo === 'juntar') return 'texto';
            if (nomeMetodo === 'fatiar' || nomeMetodo === 'filtrarPor' || nomeMetodo === 'mapear') return tipoObjeto;
            return undefined;
        }
        if (tipoObjeto.startsWith('modulo:')) {
            const tipoRetorno = this.mapaModulos.get(tipoObjeto.slice(7))?.get(nomeMetodo)?.tipoRetorno;
            if (!tipoRetorno || tipoRetorno === 'vazio') return undefined;
            return tipoRetorno === 'numero' ? 'número' : tipoRetorno === 'logico' ? 'lógico' : tipoRetorno;
        }
        return undefined;
    }

    /** Tipo Delégua de um construto (fontes/resolucao-tipos.ts). */
    resolverTipoConstruto(construto: ConstrutoInterface): string {
        return resolverTipoDeConstruto.call(this, construto);
    }

    protected resolverOperando(operando: llvm.Value | VariavelEscopo, tipo: string): OperandoInterface {
        // VariavelEscopo: carrega o valor da memória se necessário.
        if (operando instanceof VariavelEscopo) {
            const variavelEscopo = operando as VariavelEscopo;
            const tipoVariavel = variavelEscopo.variavelLlvm.getType();

            if (tipoEhVetor(tipo) || this.ehTipoObjeto(tipo)) {
                // Vetores e instâncias de classe são ponteiros diretos (single indirection):
                // AllocaInst/GEP apontam PARA o ponteiro e precisam de load.
                const construtorInst = variavelEscopo.variavelLlvm?.constructor;
                if ((construtorInst === llvm.AllocaInst || construtorInst === llvm.GlobalVariable) || construtorInst === llvm.GetElementPtrInst) {
                    const valorCarregado = this.montador.CreateLoad(
                        this.montador.getPtrTy(),
                        variavelEscopo.variavelLlvm,
                        this.NOMES_BLOCOS.LOAD_OPERANDO
                    );
                    return { valor: valorCarregado, tipo };
                }
                return { valor: variavelEscopo.variavelLlvm, tipo };
            }

            if (tipoEhPonteiro(tipoVariavel)) {
                const tipoLlvm = this.obterTipoLlvm(tipo);
                const valorCarregado = this.montador.CreateLoad(
                    tipoLlvm,
                    variavelEscopo.variavelLlvm,
                    this.NOMES_BLOCOS.LOAD_OPERANDO
                );
                return {
                    valor: valorCarregado,
                    tipo: tipo,
                };
            }

            return {
                valor: variavelEscopo.variavelLlvm,
                tipo: tipo,
            };
        }

        // Valor LLVM: discrimina pelo tipo via constructor (classe LLVM) pelo mesmo motivo que
        // tipoEhPonteiro — os métodos isXxx() do binding falham com "Illegal invocation"
        // quando chamados em instâncias de subclasses via herança de protótipo Napi.
        //
        // Mapeamento de Type::New() no binding:
        //   isIntegerTy()  → llvm.IntegerType
        //   isFunctionTy() → llvm.FunctionType
        //   isStructTy()   → llvm.StructType
        //   isArrayTy()    → llvm.ArrayType
        //   isVectorTy()   → llvm.VectorType
        //   isPointerTy()  → llvm.PointerType
        //   caso contrário → llvm.Type  (double, float, void, …)
        const valorLlvm = operando as llvm.Value;
        const construtorTipoLlvm = valorLlvm.getType()?.constructor;

        if (construtorTipoLlvm === llvm.IntegerType) {
            // Infere o tipo Delégua a partir da largura do inteiro LLVM.
            const tipoInferido = tipoEhInteiroDelegua(tipo) ? tipo : 'inteiro';
            return { valor: valorLlvm, tipo: tipoInferido };
        }

        if (construtorTipoLlvm === llvm.Type) {
            return { valor: valorLlvm, tipo: 'número' };
        }

        return { valor: valorLlvm, tipo: tipo };
    }

    async visitarExpressaoBinaria(expressao: Binario): Promise<any> {
        return this.compilarExpressaoBinaria(expressao);
    }

    async visitarExpressaoBloco(declaracao: Bloco): Promise<any> {
        for (const instrucao of declaracao.declaracoes) {
            await instrucao.aceitar(this);
        }
        return Promise.resolve();
    }

    visitarExpressaoComentario(_: ComentarioComoConstruto): Promise<any> | void {
        return Promise.resolve();
    }

    async visitarExpressaoContinua(_: Continua): Promise<any> {
        return this.compilarExpressaoContinua(_);
    }

    protected resolverArgumentoChamada(argumento: ConstrutoInterface, tipoParametro: string) {
        const tipoArgumento = this.resolverTipoConstruto(argumento);
        if (tipoArgumento === tipoParametro) {
            return argumento;
        }

        if (tipoParametro === 'inteiro') {
            if (tipoArgumento === 'número') {
                argumento.tipo = 'inteiro';
                argumento.valor = Math.trunc(argumento.valor);
            } else if (tipoArgumento === 'lógico') {
                argumento.tipo = 'inteiro';
                argumento.valor = argumento.valor ? 1 : 0;
            }
        } else if (tipoParametro === 'longo') {
            if (tipoArgumento === 'número') {
                argumento.tipo = 'longo';
                argumento.valor = Math.trunc(argumento.valor);
            } else if (tipoArgumento === 'inteiro') {
                argumento.tipo = 'longo';
            }
        } else if (tipoParametro === 'número') {
            if (tipoArgumento === 'inteiro' || tipoArgumento === 'longo') {
                argumento.tipo = 'número';
            }
        }

        return argumento;
    }

    // Declara (uma única vez por módulo) uma função C do tempo de execução e a devolve.
    // Usado pelos métodos embutidos mais recentes, para não exigir um campo
    // `funcaoX` + declaração em criarFuncaoNativa() para cada função.
    obterFuncaoRuntime(nomeC: string, tipoRetorno: llvm.Type, tiposParametros: llvm.Type[]): llvm.FunctionCallee {
        const existente = this.funcoesRuntime.get(nomeC);
        if (existente) return existente;
        const tipoFuncao = llvm.FunctionType.get(tipoRetorno, tiposParametros, false);
        const funcao = this.modulo.getOrInsertFunction(nomeC, tipoFuncao);
        this.funcoesRuntime.set(nomeC, funcao);
        return funcao;
    }

    // Converte um inteiro C (0/1) em lógico (i1).
    inteiroParaLogico(valor: llvm.Value, nome: string): llvm.Value {
        return this.montador.CreateICmpNE(valor, ConstantInt.get(this.contexto, new APInt(32, 0)), nome);
    }

    // Resolve um vetor para um ponteiro Vetor* no heap:
    //   - alloca ptr / GEP ptr (variável local ou campo): carrega o ponteiro Vetor*;
    //   - Argument, CallInst, LoadInst: já é o ponteiro Vetor*.
    protected resolverPonteiroEstruturaVetor(valor: llvm.Value): llvm.Value {
        if (!valor) return valor;
        const construtor = valor.constructor;
        if ((construtor === llvm.AllocaInst || construtor === llvm.GlobalVariable) || construtor === llvm.GetElementPtrInst) {
            return this.montador.CreateLoad(this.montador.getPtrTy(), valor, 'vetor_ptr');
        }
        return valor;
    }

    // Insere um alloca no bloco de entrada da função corrente, evitando
    // que allocas emitidos dentro de loops consumam stack a cada iteração.
    protected criarAllocaNoBlocoEntrada(
        tipo: llvm.Type,
        nome: string,
        inicializarNulo: boolean = false
    ): llvm.AllocaInst {
        // Slot da variável de nível superior em declaração: o global (globais.ts).
        const slotGlobal = this.slotGlobalEmDeclaracao(tipo, nome);
        if (slotGlobal) return slotGlobal as unknown as llvm.AllocaInst;
        // Variável capturada por função anônima do corpo: célula no heap (funcoes-valor.ts).
        const slotCelula = this.slotCelulaCapturada(tipo, nome);
        if (slotCelula) return slotCelula as unknown as llvm.AllocaInst;

        const funcaoAtual = this.montador.GetInsertBlock().getParent();
        const blocoEntrada = funcaoAtual.getEntryBlock();

        // Usa um IRBuilder temporário para não alterar o ponto de inserção de
        // this.montador. SetInsertPoint(BasicBlock) só restauraria o bloco, não
        // o ponto exato dentro dele, o que pode reordenar instruções ou gerar
        // IR inválido quando há terminadores.
        const montadorEntrada = new llvm.IRBuilder(this.contexto);
        const primeiraInstrucao = blocoEntrada.getFirstNonPHI();
        if (primeiraInstrucao) {
            montadorEntrada.SetInsertPoint(primeiraInstrucao);
        } else {
            montadorEntrada.SetInsertPoint(blocoEntrada);
        }

        const aloc = montadorEntrada.CreateAlloca(tipo, null, nome);
        if (inicializarNulo && tipoEhPonteiro(tipo)) {
            montadorEntrada.CreateStore(llvm.Constant.getNullValue(tipo) as unknown as llvm.Value, aloc);
        }
        return aloc;
    }

    /**
     * Ponteiro Vetor* de um argumento ou variável: carrega de alloca/GEP se necessário.
     */
    ponteiroParaVetor(argumento: unknown): llvm.Value {
        // `qualquer` (parâmetro, variável ou campo): o slot guarda o valor etiquetado.
        if (argumento instanceof VariavelEscopo && argumento.tipo === 'qualquer' && argumento.variavelLlvm) {
            return this.operandoComoQualquer(argumento, 'qualquer');
        }
        const valor = argumento instanceof VariavelEscopo ? argumento.variavelLlvm : (argumento as llvm.Value);
        return this.resolverPonteiroEstruturaVetor(valor);
    }

    /**
     * Literal de vetor gravado num destino tipado (variável, campo, retorno): assume o tipo de
     * elemento do destino. Além do layout (inteiro vs número), isso decide se o vetor é
     * gerenciado: `isto.simbolos = []` num campo `Simbolo[]` precisa reter os objetos que
     * forem adicionados depois.
     */
    tiparLiteralVetor(construto: unknown, tipoDestino: string | undefined): void {
        if (!(construto instanceof Vetor) || !tipoEhVetor(tipoDestino)) return;
        const elemento = tipoElementoVetor(tipoDestino);
        if (!elemento || /^qualquer\b/.test(elemento)) return;
        (construto as Vetor).tipo = `${elemento}[]`;
        // Vetor de vetores (`var m: inteiro[][] = [[1, 2], [3]]`): os literais internos
        // recebem o tipo do elemento, senão ficariam `número[]` (doubles) e seriam lidos como inteiros.
        if (tipoEhVetor(elemento)) {
            for (const valor of (construto as Vetor).valores ?? []) {
                this.tiparLiteralVetor(valor, elemento);
            }
        }
    }

    /** Verdadeiro se o tipo representa um handle opaco de biblioteca C (`opaco:*`). */
    tipoEhOpaco(tipo: string | undefined): boolean {
        return !!tipo && tipo.startsWith('opaco:');
    }

    /** Verdadeiro se a variável (ou o parâmetro que a recebe) é instância de classe Delégua. */
    // Classe ou interface: o valor é o ponteiro do objeto (uma única indireção).
    ehTipoObjeto(tipo: string | undefined): boolean {
        return !!tipo && (this.registroClasses.has(tipo) || this.interfacesDeclaradas.has(tipo));
    }

    protected ehInstanciaDeClasse(variavel: VariavelEscopo, tipoParametro?: string): boolean {
        return this.ehTipoObjeto(variavel.tipo) || this.ehTipoObjeto(tipoParametro);
    }

    protected carregarPtrClasseSePreciso(objVar: VariavelEscopo): llvm.Value {
        const llvmVal = objVar.variavelLlvm;
        // Slot que guarda o ponteiro do objeto: variável local, global ou célula de variável
        // capturada por função anônima (funcoes-valor.ts).
        const ehSlot =
            llvmVal &&
            (llvmVal.constructor === llvm.AllocaInst ||
                llvmVal.constructor === llvm.GlobalVariable ||
                this.celulaDoSlot.has(llvmVal));
        if (ehSlot && this.ehTipoObjeto(objVar.tipo)) {
            return this.montador.CreateLoad(this.montador.getPtrTy(), llvmVal, 'load_obj_ptr');
        }
        return llvmVal;
    }

    /** Verdadeiro se há variável ou função com esse nome em algum escopo visível. */
    protected variavelDeclarada(nome: string): boolean {
        try {
            return !!this.pilhaVariaveisEscopo.obterValor(nome);
        } catch {
            return false;
        }
    }

    // Resolve um valor já sabidamente "em forma de ponteiro" (dicionário, chave texto)
    // para o llvm.Value de ponteiro utilizável diretamente. Um VariavelEscopo cujo
    // variavelLlvm veio de GEP/alloca ainda precisa de um load; um que já veio de um
    // load/chamada (ex.: campo de struct já carregado) é usado como está — mesmo
    // critério usado no caminho de leitura de texto por índice (ehPtrDiretoTexto).
    // Parâmetros (Argument) de dicionário/texto seguem a convenção ptr* de dupla
    // indireção (sempre precisam de um load) — diferente da convenção de instância de
    // classe, que nunca é usada aqui (só dicionário/texto passam por esta função).
    protected resolverPonteiroDireto(resolvido: any): llvm.Value {
        if (resolvido instanceof VariavelEscopo) {
            const valorLlvm = resolvido.variavelLlvm as llvm.Value;
            const construtorInst = valorLlvm?.constructor;
            // Parâmetro que é instância de classe já é o ponteiro do objeto (sem a dupla
            // indireção dos parâmetros texto/dicionário).
            if (construtorInst === llvm.Argument && this.ehTipoObjeto(resolvido.tipo)) {
                return valorLlvm;
            }
            const ehPtrDireto =
                construtorInst !== llvm.GetElementPtrInst && (construtorInst !== llvm.AllocaInst && construtorInst !== llvm.GlobalVariable) && construtorInst !== llvm.Argument;
            return ehPtrDireto ? valorLlvm : this.montador.CreateLoad(this.montador.getPtrTy(), valorLlvm, 'ptr_direto');
        }
        return resolvido as llvm.Value;
    }

    async visitarExpressaoDeChamada(expressao: Chamada): Promise<any> {
        return this.compilarExpressaoDeChamada(expressao);
    }

    async visitarExpressaoDeVariavel(expressao: Variavel | Constante): Promise<VariavelEscopo> {
        try {
            const variavel = this.pilhaVariaveisEscopo.obterValor(expressao.simbolo.lexema);
            this.registrarUsoGlobal(variavel);
            return Promise.resolve(variavel);
        } catch {
            // Classes estrangeiras são espaços de nome, não variáveis: retorna sentinela.
            if (this.classesEstrangeiras.has(expressao.simbolo.lexema)) {
                const nulo = llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value;
                return Promise.resolve(
                    new VariavelEscopo(nulo, undefined, `classeEstrangeira:${expressao.simbolo.lexema}`)
                );
            }
            const erroVariavel = new ErroCompilador(`Variável '${expressao.simbolo.lexema}' não existe neste escopo.`);
            erroVariavel.linha = expressao.linha;
            erroVariavel.tamanhoToken = expressao.simbolo.lexema.length;
            throw erroVariavel;
        }
    }

    visitarExpressaoLiteral(expressao: Literal): Promise<llvm.Value> {
        switch (expressao.tipo) {
            case 'inteiro':
                return Promise.resolve(ConstantInt.get(this.contexto, new APInt(32, expressao.valor as number)));
            case 'longo':
                return Promise.resolve(ConstantInt.get(this.contexto, new APInt(64, expressao.valor as number)));
            case 'número':
                return Promise.resolve(
                    ConstantFP.get(this.montador.getDoubleTy(), new APFloat(expressao.valor as number))
                );
            case 'lógico':
                return Promise.resolve(ConstantInt.get(this.contexto, new APInt(1, expressao.valor ? 1 : 0)));
            case 'texto': {
                const valor = expressao.valor as string;
                // `'a'`: caractere (Delégua 1.30). O tipo foi normalizado para texto, mas o
                // valor leva o descritor de caractere, que o distingue em vetores e `tipo de`.
                if ((expressao as any).delimitadorTexto === "'" && [...valor].length === 1) {
                    return Promise.resolve(this.literalTextoArc(valor, 'delegua_descritor_caractere'));
                }
                if (valor.includes('${')) {
                    return this.resolverTextoInterpolado(valor);
                }
                return Promise.resolve(this.literalTextoArc(valor));
            }
            case 'nulo':
            case null:
            case undefined:
                return Promise.resolve(
                    llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value
                );
            default:
                return Promise.resolve(
                    llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value
                );
        }
    }

    /**
     * Compila declarações de nível superior em uma função de entrada (`main` para executável
     * ou `delegua_iniciar_biblioteca` para biblioteca dinâmica).
     */
    protected async compilarCorpoEntrada(
        nomeFuncao: string,
        declaracoes: Declaracao[],
        comoExecutavel: boolean
    ): Promise<void> {
        const tipoRetorno = comoExecutavel ? this.montador.getInt32Ty() : llvm.Type.getVoidTy(this.contexto);
        const tipoFuncao = llvm.FunctionType.get(tipoRetorno, [], false);
        const funcaoInicio = llvm.Function.Create(
            tipoFuncao,
            llvm.Function.LinkageTypes.ExternalLinkage,
            nomeFuncao,
            this.modulo
        );

        const blocoEscopo = llvm.BasicBlock.Create(this.contexto, 'entry', funcaoInicio);
        this.montador.SetInsertPoint(blocoEscopo);

        this.criarSubprogramaDebug(funcaoInicio, nomeFuncao, 1);
        this.iniciarQuadroArc();
        this.iniciarCapturasCorpo(declaracoes);

        this.compilandoPontoEntrada = true;
        for (const declaracao of declaracoes) {
            // Variável de nível superior: o slot dela é o global compartilhado com as funções.
            // Apelido de função (globais.ts): já resolvido, não gera código.
            if (this.apelidosFuncao.has(declaracao)) continue;
            const ehVariavelNivelSuperior = declaracao instanceof Var || declaracao instanceof Const;
            if (ehVariavelNivelSuperior) this.prepararGlobalNivelSuperior(declaracao as Var | Const);
            await declaracao.aceitar(this);
            if (ehVariavelNivelSuperior) this.concluirGlobalNivelSuperior(declaracao as Var | Const);
        }
        this.compilandoPontoEntrada = false;
        this.encerrarCapturasCorpo();

        this.finalizarSubprogramaDebug();

        // Globais de nível superior não pertencem ao quadro do ponto de entrada: solta-os aqui.
        this.liberarGlobaisNivelSuperior();

        if (comoExecutavel) {
            // Término normal: o modo estrito de DELEGUA_ARC_DEPURACAO só acusa vazamentos nesse caso.
            this.montador.CreateCall(this.obterFuncaoRuntime('delegua_arc_fim_normal', llvm.Type.getVoidTy(this.contexto), []), []);
            this.registrarRetornoArc(this.montador.CreateRet(ConstantInt.get(this.contexto, new APInt(32, 0))));
        } else {
            this.registrarRetornoArc(this.montador.CreateRetVoid());
        }
        this.encerrarQuadroArc();
        // Todas as funções já foram compiladas: insere as liberações ARC antes de cada `ret`.
        this.finalizarQuadrosArc();

        if (llvm.verifyFunction(funcaoInicio)) {
            console.error(
                comoExecutavel
                    ? 'Falha ao verificar função de início.'
                    : `Falha ao verificar função de entrada '${nomeFuncao}'.`
            );
            return;
        }
    }

    /**
     * Delégua por definição não possui um ponto de entrada, ou seja, uma função `main()`, mas
     * LLVM, ao passar pelo CMake, requer este ponto de entrada, que é criado automaticamente.
     * @returns Sempre retorna `void`.
     */
    protected async criarPontoEntrada(declaracoes: Declaracao[]): Promise<void> {
        await this.compilarCorpoEntrada('main', declaracoes, true);
    }

    /**
     * Ajustes no avaliador sintático do núcleo: tolera membros que só o compilador conhece
     * (funções de módulos embutidos, métodos extras de texto e dicionário). Aplicado ao
     * avaliador do arquivo principal e ao de cada arquivo importado.
     */
    static ajustarAvaliadorSintatico(avaliador: unknown): void {
        ajustarAvaliadorSintatico(avaliador);
    }

    /**
     * O ponto de entrada deste compilador.
     * @param codigo O código em Delégua.
     * @param otimizar Quando verdadeiro, roda passes de otimização LLVM no IR (SROA, CSE, instcombine).
     * @returns A representação intermediária do código em LLVM.
     */
    async compilar(
        codigo: string[],
        otimizar: boolean = false,
        diretorioBase?: string,
        nomeArquivoFonte?: string,
        diretorioArquivoFonte?: string,
        emitirDebug: boolean = false,
        bibliotecaDinamica: boolean = false
    ): Promise<string> {
        this.prepararEstadoCompilacao();
        this.iniciarDepuracao(emitirDebug, otimizar, nomeArquivoFonte, diretorioArquivoFonte);
        const { declaracoes, modulosImportados } = await this.analisarPrograma(
            codigo,
            diretorioBase,
            nomeArquivoFonte,
            diretorioArquivoFonte
        );
        await this.gerarCodigoPrograma(declaracoes, modulosImportados, bibliotecaDinamica);
        return this.finalizarModulo(otimizar);
    }
}

// Métodos implementados como mixins: cada arquivo declara os seus membros em CompiladorLLVM
// (`declare module`) e exporta o objeto com as funções, instalado aqui no protótipo.
Object.assign(
    CompiladorLLVM.prototype,
    membrosRegistroModulos,
    membrosCompilacaoFfi,
    membrosOrdenacao,
    membrosExcecoes,
    membrosDepuracao,
    membrosDespacho,
    membrosClasses,
    membrosOperacoes,
    membrosTexto,
    membrosVetoresTipados,
    membrosColecoes,
    membrosQualquer,
    membrosGlobais,
    membrosObjetosQualquer,
    membrosFuncoesValor,
    membrosArc,
    membrosFuncoesNativas,
    membrosAtribuicoes,
    membrosIndices,
    membrosIntervalosETuplas,
    membrosLacos,
    membrosCondicionais,
    membrosVariaveis,
    membrosEscreva,
    membrosChamadas,
    membrosOperadores,
    membrosDeclaracoesClasses,
    membrosLiteraisColecoes,
    membrosDefinicao,
    membrosAcessoMembros,
    membrosCompilar,
);

// Fim de instrução: libera os temporários ARC da instrução (ver arc.ts, Fase 2.3). Instruções
// compostas (se, enquanto, para...) não entram aqui: as instruções internas liberam os
// temporários pendentes, inclusive os da condição.
for (const nomeVisitante of [
    'visitarDeclaracaoDeExpressao',
    'visitarDeclaracaoVar',
    'visitarDeclaracaoConst',
    'visitarDeclaracaoVarMultiplo',
    'visitarDeclaracaoConstMultiplo',
    'visitarDeclaracaoEscreva',
    'visitarDeclaracaoEscrevaMesmaLinha',
] as const) {
    const original = CompiladorLLVM.prototype[nomeVisitante] as (...argumentos: unknown[]) => Promise<unknown>;
    (CompiladorLLVM.prototype as any)[nomeVisitante] = async function (this: CompiladorLLVM, ...argumentos: unknown[]) {
        // O quadro de entrada é o mesmo da saída (funções aninhadas abrem e fecham o seu dentro).
        this.entrarInstrucaoArc();
        try {
            const resultado = await original.apply(this, argumentos);
            this.liberarTemporariosInstrucaoArc();
            return resultado;
        } finally {
            this.sairInstrucaoArc();
        }
    };
}
