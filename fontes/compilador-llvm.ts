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
import llvm from '@designliquido/llvm-bindings';

import { PilhaVariaveisEscopo } from './pilha-variaveis-escopo';
import { VariavelEscopo } from './variavel-escopo';
import { OperandoInterface } from './interfaces';

import { EntradaFuncaoModulo } from './interfaces/entrada-funcao-modulo';
import {
    EstruturaEstrangeira,
} from './ffi/compilacao-ffi';
import {
    TenteAtivo,
} from './excecoes';
import { AlvoCompilacao } from './alvos';
import {
    tipoEhInteiroDelegua,
    tipoEhVetor,
    tipoEhPonteiro,
} from './ajudantes';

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

import { membrosPontoEntrada } from './compilacao/ponto-entrada';
import { membrosVariaveisELiterais } from './expressoes/variaveis-e-literais';
import { membrosImportacao } from './registro-modulos/importacao';
import { membrosTipos } from './compilacao/tipos';
import { membrosCargaValores } from './compilacao/carga-valores';
import { membrosPonteirosEIndices } from './vetores/ponteiros-e-indices';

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
        return this.compilarDeclaracaoImportar(declaracao);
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
        return this.compilarExpressaoImportar(expressao);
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
        return this.compilarExpressaoTipoDe(expressao);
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

    async visitarExpressaoDeChamada(expressao: Chamada): Promise<any> {
        return this.compilarExpressaoDeChamada(expressao);
    }

    async visitarExpressaoDeVariavel(expressao: Variavel | Constante): Promise<VariavelEscopo> {
        return this.compilarExpressaoDeVariavel(expressao);
    }

    visitarExpressaoLiteral(expressao: Literal): Promise<llvm.Value> {
        return this.compilarExpressaoLiteral(expressao);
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
    membrosPontoEntrada,
    membrosVariaveisELiterais,
    membrosImportacao,
    membrosTipos,
    membrosCargaValores,
    membrosPonteirosEIndices,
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
