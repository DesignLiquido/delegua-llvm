import {
    Lexador,
    AvaliadorSintatico,
    AcessoElementoMatriz,
    AcessoIndiceVariavel,
    AcessoMetodoOuPropriedade,
    Agrupamento,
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
import { lerMetadadosClasse, lerMetadadosMetodo } from '@designliquido/delegua/ffi';
import { ConstrutoInterface, ParametroInterface, VisitanteDeleguaInterface } from '@designliquido/delegua/interfaces';
import { ContinuarQuebra, SustarQuebra } from '@designliquido/delegua/quebras';
import llvm, { APFloat, APInt, ConstantFP, ConstantInt } from '@designliquido/llvm-bindings';

import { AnalisadorSemanticoLLVM } from './analisador-semantico/analisador-semantico';
import { detectarModulosImportados } from './bibliotecas-compilacao';
import { PilhaVariaveisEscopo } from './pilha-variaveis-escopo';
import { VariavelEscopo } from './variavel-escopo';
import { funcaoPodeSerChamadaDireto, tipoVetorInferido, vetorComoQualquer, vetorParaTipo } from './vetores-tipados';
import { declaradoComoVetorSemElemento, normalizarVetoresSemElemento } from './vetores-sem-elemento';
import { AcessoIndiceOuMatrizDialeto, AcessoNomeavel, AvaliadorSintaticoComTipagem, DicionarioDialeto, ListaCompreensaoDialeto, OperandoInterface, PassesModuloComRun, TipoDeDialeto, TuplaDialeto } from './interfaces';

import { EntradaFuncaoModulo } from './interfaces/entrada-funcao-modulo';
import {
    registrarModuloArquivos,
    registrarModuloCriptografia,
    registrarModuloCsv,
    registrarModuloDados,
    registrarModuloEstatistica,
    registrarModuloFisica,
    registrarModuloHttp,
    registrarModuloJson,
    registrarModuloMatematica,
    registrarModuloArgumentos,
    registrarModuloProcesso,
    registrarModuloMemoria,
    registrarModuloRede,
    registrarModuloTempo,
} from './registro-modulos';
import {
    EstruturaEstrangeira,
    carregarArgumentoFFI,
    carregarArgumentoFuncaoFFI,
    carregarArgumentoPonteiro,
    lerCampoEstruturaEstrangeira,
    obterTrampolimFFI,
    registrarEstruturaEstrangeira,
    tamanhoEstruturaEstrangeira,
    tipoFFIParaLlvm,
    valorParaCampoEstruturaEstrangeira,
} from './ffi/compilacao-ffi';
import { obterComparadorOrdenacao, ordenarComFuncao } from './ordenacao';
import {
    compilarFalhar,
    compilarTente,
    criarObjetoExcecao,
    emitirRetorno,
    emitirSaidaDeTentes,
    saidaTemFinalmente,
    TenteAtivo,
    herdaDeExcecao,
    idsDescendentes,
    mensagemDeExcecao,
    registrarClasseExcecao,
} from './excecoes';
import {
    resolverEMesclarDeclaracoes,
    ehImportacaoResolvida,
    criarContextoResolucao,
    registrarSimbolosImportados,
    normalizarCodigoImportacoes,
    prepararImportacoesLocais,
} from './resolucao-importacoes';
import { ImportacoesLocais, renomearReferencias } from './espacos-nomes';
import * as caminho from 'path';
import { ErroCompilador } from './erros/erro-compilador';
import { AlvoCompilacao, arquiteturaLlvmDoTriplo } from './alvos';
import {
    tipoEhInteiroDelegua,
    tipoEhVetor,
    tipoEhDicionario,
    normalizarTiposReais,
    tipoElementoVetor,
    definirTipoPrevalente,
    normalizarParaTipoInteiro,
    ehValorLlvm,
    tipoEhPonteiro,
    operandoEhInteiro,
    operandoEhPonteiroOuTexto,
    expressaoEhLiteralInteiro,
    criarConstanteInteira,
    incrementoEhPositivo,
} from './ajudantes';

import {
    obterTipoDebug,
    definirLocalizacaoDebug,
    criarSubprogramaDebug,
    finalizarSubprogramaDebug,
    obterArquivoDebugParaHash,
    emitirDeclaracaoVariavelDebug,
    emitirDeclaracaoParametroDebug,
} from './depuracao';
import {
    registrarInterface,
    registrarMetodosSobrescritos,
    tipoFuncaoDe,
    tiposLlvmIguais,
    assinaturasCompativeis,
    resolverImplementacaoMetodo,
    classeDescendeDe,
    classeImplementaInterface,
    obterDespachoVirtual,
    obterDespachoInterface,
    preencherDespachos,
} from './despacho';
import {
    instanciarClasse,
    chamarMetodoInstancia,
} from './classes';
import {
    larguraInteira,
    larguraTipoInteiro,
    coagirEscalar,
    igualarLargurasInteiras,
    resolverMultiplicacao,
    resolverAdicao,
    resolverSubtracao,
    resolverDivisao,
    resolverDivisaoInteira,
    resolverModulo,
    resolverExponenciacao,
    compararTextos,
    resolverIgualdade,
} from './operacoes';
import {
    obterLiteralTextoSeguro,
    literalTextoArc,
    garantirPonteiroTextoNaoNulo,
    normalizarOperandoParaTextoSeguro,
    textoDeLogico,
    textoParaExibir,
    chamarMetodoTexto,
    chamarFuncaoTexto,
    parsearTemplateString,
    resolverTextoInterpolado,
    buscarFormatoLeia,
    caractereDeTexto,
    tamanhoDeTexto,
} from './texto';
import {
    chamarMetodoDicionario,
    coletarDicionarioEmVetor,
    embalarValorParaDicionario,
    embalarValorEmHeap,
    tamElementoEmBytes,
    constTamElem,
    elementoVetorGerenciado,
    argumentosVetorCriar,
    ELEMENTOS_ESCALARES,
    escalarParaElemento,
    chamarMetodoVetor,
    chamarMapear,
    chamarEncontrar,
} from './colecoes';
import {
    ajustarQualquerAoTipoLlvm,
    converterArgumentoParaEscalar,
    chamarMetodoQualquer,
    converterQualquerPara,
    definirIndiceQualquer,
    obterIndiceQualquer,
    ehOperandoQualquer,
    embalarComoQualquer,
    obterDescritorQualquer,
    operandoComoQualquer,
    operarQualquer,
    tipoOperacaoComQualquer,
    veracidadeQualquer,
} from './qualquer';
import { resolverTipoDeConstruto } from './resolucao-tipos';
import {
    ajustarRetornoDeFuncoesQueDevolvemFuncao,
    CapturaPendente,
    chamarValorFuncao,
    criarAllocaNuloTrampolim,
    criarValorFuncaoAnonima,
    criarValorFuncaoNomeada,
    encerrarCapturasCorpo,
    iniciarCapturasCorpo,
    preencherTrampolins,
    slotCelulaCapturada,
} from './funcoes-valor';
import {
    AcessoQualquer,
    algumaClasseTemCampo,
    algumaClasseTemMetodo,
    chamarMetodoObjetoQualquer,
    definirPropriedadeQualquer,
    obterPropriedadeQualquer,
    preencherAcessosQualquer,
} from './objetos-qualquer';
import {
    concluirGlobalNivelSuperior,
    declararGlobaisNivelSuperior,
    liberarGlobaisNivelSuperior,
    prepararGlobalNivelSuperior,
    registrarUsoGlobal,
    slotGlobalEmDeclaracao,
} from './globais';
import {
    tipoGerenciadoArc,
    emitirArcReter,
    emitirArcLiberar,
    emitirArcAtribuir,
    obterDescritorArcClasse,
    alocarObjetoArc,
    iniciarQuadroArc,
    quadroArcAtual,
    registrarRetornoArc,
    encerrarQuadroArc,
    retornoPonteiroEhProprio,
    registrarFuncaoDeleguaArc,
    instalarRastreamentoArc,
    registrarTemporarioArc,
    liberarTemporariosInstrucaoArc,
    armazenarVariavelArc,
    slotEhDonoArc,
    armazenarCampoArc,
    consumirTemporarioArc,
    entrarInstrucaoArc,
    sairInstrucaoArc,
    liberarTodosTemporariosArc,
    atribuirDonoArc,
    reterRetornoArc,
    finalizarQuadrosArc,
    QuadroArc,
} from './arc';
import {
    criarFuncaoNativa,
} from './funcoes-nativas';

/** Operador de atribuição composta → operador simples equivalente. */
const OPERADORES_COMPOSTOS: ReadonlyMap<string, string> = new Map([
    ['MAIS_IGUAL', 'ADICAO'],
    ['MENOS_IGUAL', 'SUBTRACAO'],
    ['MULTIPLICACAO_IGUAL', 'MULTIPLICACAO'],
    ['DIVISAO_IGUAL', 'DIVISAO'],
    ['DIVISAO_INTEIRA_IGUAL', 'DIVISAO_INTEIRA'],
    ['MODULO_IGUAL', 'MODULO'],
]);

export class CompiladorLLVM implements VisitanteDeleguaInterface {
    // Métodos implementados como mixins (ver as atribuições ao protótipo no fim do arquivo).
    // depuracao.ts
    obterTipoDebug: typeof obterTipoDebug;
    definirLocalizacaoDebug: typeof definirLocalizacaoDebug;
    criarSubprogramaDebug: typeof criarSubprogramaDebug;
    finalizarSubprogramaDebug: typeof finalizarSubprogramaDebug;
    obterArquivoDebugParaHash: typeof obterArquivoDebugParaHash;
    emitirDeclaracaoVariavelDebug: typeof emitirDeclaracaoVariavelDebug;
    emitirDeclaracaoParametroDebug: typeof emitirDeclaracaoParametroDebug;
    // despacho.ts
    registrarInterface: typeof registrarInterface;
    registrarMetodosSobrescritos: typeof registrarMetodosSobrescritos;
    tipoFuncaoDe: typeof tipoFuncaoDe;
    tiposLlvmIguais: typeof tiposLlvmIguais;
    assinaturasCompativeis: typeof assinaturasCompativeis;
    resolverImplementacaoMetodo: typeof resolverImplementacaoMetodo;
    classeDescendeDe: typeof classeDescendeDe;
    classeImplementaInterface: typeof classeImplementaInterface;
    obterDespachoVirtual: typeof obterDespachoVirtual;
    obterDespachoInterface: typeof obterDespachoInterface;
    preencherDespachos: typeof preencherDespachos;
    // classes.ts
    instanciarClasse: typeof instanciarClasse;
    chamarMetodoInstancia: typeof chamarMetodoInstancia;
    // operacoes.ts
    larguraInteira: typeof larguraInteira;
    larguraTipoInteiro: typeof larguraTipoInteiro;
    coagirEscalar: typeof coagirEscalar;
    igualarLargurasInteiras: typeof igualarLargurasInteiras;
    resolverMultiplicacao: typeof resolverMultiplicacao;
    resolverAdicao: typeof resolverAdicao;
    resolverSubtracao: typeof resolverSubtracao;
    resolverDivisao: typeof resolverDivisao;
    resolverDivisaoInteira: typeof resolverDivisaoInteira;
    resolverModulo: typeof resolverModulo;
    resolverExponenciacao: typeof resolverExponenciacao;
    compararTextos: typeof compararTextos;
    resolverIgualdade: typeof resolverIgualdade;
    // texto.ts
    obterLiteralTextoSeguro: typeof obterLiteralTextoSeguro;
    literalTextoArc: typeof literalTextoArc;
    garantirPonteiroTextoNaoNulo: typeof garantirPonteiroTextoNaoNulo;
    normalizarOperandoParaTextoSeguro: typeof normalizarOperandoParaTextoSeguro;
    textoDeLogico: typeof textoDeLogico;
    textoParaExibir: typeof textoParaExibir;
    vetorComoQualquer: typeof vetorComoQualquer;
    chamarMetodoTexto: typeof chamarMetodoTexto;
    chamarFuncaoTexto: typeof chamarFuncaoTexto;
    caractereDeTexto: typeof caractereDeTexto;
    tamanhoDeTexto: typeof tamanhoDeTexto;
    parsearTemplateString: typeof parsearTemplateString;
    resolverTextoInterpolado: typeof resolverTextoInterpolado;
    buscarFormatoLeia: typeof buscarFormatoLeia;
    // funcoes-valor.ts
    chamarValorFuncao: typeof chamarValorFuncao;
    criarAllocaNuloTrampolim: typeof criarAllocaNuloTrampolim;
    criarValorFuncaoAnonima: typeof criarValorFuncaoAnonima;
    criarValorFuncaoNomeada: typeof criarValorFuncaoNomeada;
    encerrarCapturasCorpo: typeof encerrarCapturasCorpo;
    iniciarCapturasCorpo: typeof iniciarCapturasCorpo;
    preencherTrampolins: typeof preencherTrampolins;
    slotCelulaCapturada: typeof slotCelulaCapturada;
    // objetos-qualquer.ts
    algumaClasseTemCampo: typeof algumaClasseTemCampo;
    algumaClasseTemMetodo: typeof algumaClasseTemMetodo;
    chamarMetodoObjetoQualquer: typeof chamarMetodoObjetoQualquer;
    definirPropriedadeQualquer: typeof definirPropriedadeQualquer;
    obterPropriedadeQualquer: typeof obterPropriedadeQualquer;
    preencherAcessosQualquer: typeof preencherAcessosQualquer;
    // globais.ts
    declararGlobaisNivelSuperior: typeof declararGlobaisNivelSuperior;
    concluirGlobalNivelSuperior: typeof concluirGlobalNivelSuperior;
    liberarGlobaisNivelSuperior: typeof liberarGlobaisNivelSuperior;
    prepararGlobalNivelSuperior: typeof prepararGlobalNivelSuperior;
    registrarUsoGlobal: typeof registrarUsoGlobal;
    slotGlobalEmDeclaracao: typeof slotGlobalEmDeclaracao;
    // qualquer.ts
    ajustarQualquerAoTipoLlvm: typeof ajustarQualquerAoTipoLlvm;
    converterArgumentoParaEscalar: typeof converterArgumentoParaEscalar;
    funcaoPodeSerChamadaDireto: typeof funcaoPodeSerChamadaDireto;
    tipoVetorInferido: typeof tipoVetorInferido;
    vetorParaTipo: typeof vetorParaTipo;
    chamarMetodoQualquer: typeof chamarMetodoQualquer;
    definirIndiceQualquer: typeof definirIndiceQualquer;
    obterIndiceQualquer: typeof obterIndiceQualquer;
    converterQualquerPara: typeof converterQualquerPara;
    ehOperandoQualquer: typeof ehOperandoQualquer;
    embalarComoQualquer: typeof embalarComoQualquer;
    obterDescritorQualquer: typeof obterDescritorQualquer;
    operandoComoQualquer: typeof operandoComoQualquer;
    operarQualquer: typeof operarQualquer;
    veracidadeQualquer: typeof veracidadeQualquer;
    // colecoes.ts
    chamarMetodoDicionario: typeof chamarMetodoDicionario;
    coletarDicionarioEmVetor: typeof coletarDicionarioEmVetor;
    embalarValorParaDicionario: typeof embalarValorParaDicionario;
    embalarValorEmHeap: typeof embalarValorEmHeap;
    tamElementoEmBytes: typeof tamElementoEmBytes;
    constTamElem: typeof constTamElem;
    elementoVetorGerenciado: typeof elementoVetorGerenciado;
    tipoGerenciadoArc: typeof tipoGerenciadoArc;
    emitirArcReter: typeof emitirArcReter;
    emitirArcLiberar: typeof emitirArcLiberar;
    emitirArcAtribuir: typeof emitirArcAtribuir;
    obterDescritorArcClasse: typeof obterDescritorArcClasse;
    alocarObjetoArc: typeof alocarObjetoArc;
    iniciarQuadroArc: typeof iniciarQuadroArc;
    quadroArcAtual: typeof quadroArcAtual;
    registrarRetornoArc: typeof registrarRetornoArc;
    encerrarQuadroArc: typeof encerrarQuadroArc;
    retornoPonteiroEhProprio: typeof retornoPonteiroEhProprio;
    registrarFuncaoDeleguaArc: typeof registrarFuncaoDeleguaArc;
    instalarRastreamentoArc: typeof instalarRastreamentoArc;
    registrarTemporarioArc: typeof registrarTemporarioArc;
    liberarTemporariosInstrucaoArc: typeof liberarTemporariosInstrucaoArc;
    armazenarVariavelArc: typeof armazenarVariavelArc;
    slotEhDonoArc: typeof slotEhDonoArc;
    armazenarCampoArc: typeof armazenarCampoArc;
    consumirTemporarioArc: typeof consumirTemporarioArc;
    entrarInstrucaoArc: typeof entrarInstrucaoArc;
    sairInstrucaoArc: typeof sairInstrucaoArc;
    liberarTodosTemporariosArc: typeof liberarTodosTemporariosArc;
    atribuirDonoArc: typeof atribuirDonoArc;
    reterRetornoArc: typeof reterRetornoArc;
    finalizarQuadrosArc: typeof finalizarQuadrosArc;
    argumentosVetorCriar: typeof argumentosVetorCriar;
    escalarParaElemento: typeof escalarParaElemento;
    chamarMetodoVetor: typeof chamarMetodoVetor;
    chamarMapear: typeof chamarMapear;
    chamarEncontrar: typeof chamarEncontrar;
    // funcoes-nativas.ts
    criarFuncaoNativa: typeof criarFuncaoNativa;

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
    registrarModuloArquivos: () => void;
    registrarModuloCriptografia: () => void;
    registrarModuloCsv: () => void;
    registrarModuloDados: () => void;
    registrarModuloEstatistica: () => void;
    registrarModuloFisica: () => void;
    registrarModuloHttp: () => void;
    registrarModuloJson: () => void;
    registrarModuloMatematica: () => void;
    registrarModuloArgumentos: () => void;
    registrarModuloProcesso: () => void;
    registrarModuloMemoria: () => void;
    registrarModuloRede: () => void;
    registrarModuloTempo: () => void;

    // Exceções (implementado via mixin em excecoes.ts).
    registrarClasseExcecao: () => void;
    herdaDeExcecao: (nomeClasse: string) => boolean;
    idsDescendentes: (nomeClasse: string) => number[];
    mensagemDeExcecao: (objeto: llvm.Value, nomeClasse: string) => llvm.Value;
    criarObjetoExcecao: (mensagem: llvm.Value) => llvm.Value;
    compilarFalhar: (expressao: Falhar) => Promise<void>;
    compilarTente: (declaracao: Tente) => Promise<void>;
    emitirRetorno: (valor: llvm.Value | undefined, reter: boolean) => Promise<void>;
    emitirSaidaDeTentes: (restantes: number) => Promise<boolean>;
    saidaTemFinalmente: (restantes: number) => boolean;

    // vetor.ordenar(funcao) (implementado via mixin em ordenacao.ts).
    ordenarComFuncao: (
        vetorPtr: llvm.Value,
        tipoElemento: string,
        argumento: ConstrutoInterface,
        linha?: number
    ) => Promise<llvm.Value>;
    obterComparadorOrdenacao: (
        funcaoAlvo: llvm.Function,
        tiposParametros: string[],
        tipoRetorno: string,
        tipoElemento: string,
        nomeAlvo: string
    ) => llvm.Function;

    // FFI (implementado via mixin em ffi/compilacao-ffi.ts).
    tipoFFIParaLlvm: (tipoDelegua: string) => llvm.Type;
    registrarEstruturaEstrangeira: (declaracao: Classe) => void;
    tamanhoEstruturaEstrangeira: (nomeEstrutura: string) => number;
    lerCampoEstruturaEstrangeira: (
        nomeEstrutura: string,
        nomeCampo: string,
        ponteiroCampo: llvm.Value
    ) => llvm.Value | undefined;
    valorParaCampoEstruturaEstrangeira: (
        nomeEstrutura: string,
        nomeCampo: string,
        valor: ConstrutoInterface,
        linha?: number
    ) => Promise<llvm.Value | undefined>;
    carregarArgumentoFFI: (argumento: ConstrutoInterface, tipoPar: string) => Promise<llvm.Value>;
    carregarArgumentoPonteiro: (argumento: ConstrutoInterface) => Promise<llvm.Value>;
    carregarArgumentoFuncaoFFI: (argumento: ConstrutoInterface) => Promise<llvm.Value>;
    obterTrampolimFFI: (
        funcaoAlvo: llvm.Function,
        tiposParametros: string[],
        tipoRetorno: string,
        nomeAlvo: string
    ) => llvm.Function;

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

    protected extrairNomesVariaveisIteracao(variavelIteracao: any): string[] {
        if (!variavelIteracao) {
            return [];
        }

        if (variavelIteracao.simbolo?.lexema) {
            return [variavelIteracao.simbolo.lexema];
        }

        if (variavelIteracao.primeiro && variavelIteracao.segundo) {
            return [variavelIteracao.primeiro?.valor, variavelIteracao.segundo?.valor].filter(Boolean);
        }

        return [];
    }

    protected criarVariavelEscopoIteracao(valor: any): VariavelEscopo {
        if (valor instanceof VariavelEscopo) {
            return valor;
        }

        if (valor?.variavelLlvm) {
            return valor as VariavelEscopo;
        }

        if (valor?.getType) {
            return new VariavelEscopo(valor as llvm.Value, undefined, 'qualquer');
        }

        return new VariavelEscopo(null as unknown as llvm.Value, undefined, 'qualquer');
    }

    protected async executarCorpoParaCada(
        variavelIteracao: any,
        vetorOuDicionario: any,
        corpo: Declaracao[] = []
    ): Promise<void> {
        const iteravelResolvido = vetorOuDicionario?.aceitar
            ? await vetorOuDicionario.aceitar(this)
            : vetorOuDicionario;
        const nomesIteracao = this.extrairNomesVariaveisIteracao(variavelIteracao);
        const iteracoes =
            Array.isArray(iteravelResolvido) && iteravelResolvido.length > 0 ? iteravelResolvido : [iteravelResolvido];

        for (const item of iteracoes) {
            const escopoIteracao = new Map<string, VariavelEscopo>();

            if (nomesIteracao.length >= 1) {
                escopoIteracao.set(nomesIteracao[0], this.criarVariavelEscopoIteracao(item));
            }

            if (nomesIteracao.length >= 2) {
                escopoIteracao.set(nomesIteracao[1], this.criarVariavelEscopoIteracao(item));
            }

            this.pilhaVariaveisEscopo.empilhar(escopoIteracao);

            try {
                await this.aceitarListaDeclaracoes(corpo);
            } finally {
                this.pilhaVariaveisEscopo.removerUltimo();
            }
        }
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

    /**
     * Com um parâmetro variádico no fim (`...resto`), agrupa os argumentos a partir dele num
     * literal de vetor de `qualquer`; sem ele, devolve os argumentos como estão.
     */
    agruparArgumentosVariadicos(
        argumentos: ConstrutoInterface[],
        parametros: ParametroInterface[],
        hashArquivo: number,
        linha: number
    ): ConstrutoInterface[] {
        const ultimo = parametros?.[parametros.length - 1];
        if (ultimo?.abrangencia !== 'multiplo') return [...argumentos];
        const fixos = argumentos.slice(0, parametros.length - 1);
        const restantes = argumentos.slice(parametros.length - 1);
        return [...fixos, new Vetor(hashArquivo, linha, restantes, 'qualquer[]')];
    }

    /**
     * Elementos de um literal de vetor guardados como `qualquer`: algum é `qualquer`, ou há tipos
     * diferentes entre eles (números inteiros e reais contam como o mesmo tipo).
     */
    protected elementosVetorSaoQualquer(valores: ConstrutoInterface[]): boolean {
        const normalizar = (tipo: string) =>
            ['inteiro', 'número', 'numero', 'longo', 'real'].includes(tipo) ? 'número' : tipoEhVetor(tipo) ? 'vetor' : tipo;
        const tipos = new Set<string>();
        for (const valor of valores) {
            const tipo = this.resolverTipoConstruto(valor);
            if (tipo === 'qualquer') return true;
            // Literal nulo não define o tipo dos demais.
            if (tipo && tipo !== 'nulo') tipos.add(normalizar(tipo));
        }
        return tipos.size > 1;
    }

    /**
     * Tipo de retorno de um método. Sem tipo declarado, o avaliador às vezes informa `vazio` mesmo
     * com `retorna valor` no corpo: o método devolve então `qualquer` (valor etiquetado).
     */
    protected tipoRetornoMetodo(funcao: FuncaoConstruto, ehConstrutor: boolean): string {
        if (ehConstrutor) return 'vazio';
        const tipo = funcao.tipo ?? this.inferirTipoRetornoCorpo(funcao.corpo);
        if (tipo === 'vazio' && this.inferirTipoRetornoCorpo(funcao.corpo) !== 'vazio') return 'qualquer';
        if (tipo === 'nulo' && !funcao.tipoExplicito) return 'qualquer';
        return tipo;
    }

    /**
     * 'vazio' se nenhum `retorna valor` aparece no corpo; senão um tipo não vazio. Percorre todas
     * as instruções aninhadas (`se`, `senão`, `enquanto`, `escolha`, `tente`...), mas não entra
     * em funções anônimas, cujos `retorna` são delas.
     */
    protected inferirTipoRetornoCorpo(corpo: Declaracao[]): string {
        if (!corpo) return 'vazio';
        const visitados = new Set<unknown>();
        const temRetornoComValor = (no: any): boolean => {
            if (!no || typeof no !== 'object' || visitados.has(no)) return false;
            visitados.add(no);
            if (Array.isArray(no)) return no.some(temRetornoComValor);
            if (no instanceof FuncaoConstruto) return false;
            if (no instanceof Retorna) return no.valor != null;
            for (const chave of Object.keys(no)) {
                const valor = no[chave];
                if (valor && typeof valor === 'object' && temRetornoComValor(valor)) return true;
            }
            return false;
        };
        return temRetornoComValor(corpo) ? 'lógico' : 'vazio';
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
        const nomeClasse = declaracao.simbolo.lexema;
        // Classe estrangeira com @definicao: emite `declare` via getOrInsertFunction
        // e registra no mapaModulos para despacho sem ponteiro self.
        if (declaracao.estrangeira) {
            // Campos: a classe estrangeira também descreve uma estrutura C (ver ffi/compilacao-ffi.ts).
            if (declaracao.propriedades?.length) {
                this.registrarEstruturaEstrangeira(declaracao);
                this.classesEstrangeiras.add(nomeClasse);
                if (!this.mapaModulos.has(nomeClasse)) this.mapaModulos.set(nomeClasse, new Map());
            }
            const meta = lerMetadadosClasse(declaracao.decoradores);
            if (meta) {
                // biblioteca="nativo": os símbolos vêm das fontes C do próprio pacote
                // ("nativo.fontes" no pacoteca.jsonc), compiladas junto com o programa —
                // não há biblioteca do sistema para ligar.
                if (meta.biblioteca !== CompiladorLLVM.BIBLIOTECA_NATIVA_PACOTE) {
                    this.bibliotecasEstrangeiras.add(meta.biblioteca);
                }
                this.classesEstrangeiras.add(nomeClasse);
                const funcoes = new Map<string, EntradaFuncaoModulo>();
                for (const metodo of declaracao.metodos) {
                    const nomeMetodo = metodo.simbolo.lexema;
                    const metaMetodo = lerMetadadosMetodo(metodo.decoradores, nomeMetodo, meta.prefixo);
                    const tiposParams = (metodo.funcao?.parametros ?? []).map(p => p.tipoDado ?? 'vazio');
                    const tipoRetorno = metodo.tipo ?? 'vazio';
                    const tiposLlvm = tiposParams.map(t => this.tipoFFIParaLlvm(t));
                    const tipoRetornoLlvm = this.tipoFFIParaLlvm(tipoRetorno);
                    const tipoFuncao = llvm.FunctionType.get(tipoRetornoLlvm, tiposLlvm, false);
                    const callee = this.modulo.getOrInsertFunction(metaMetodo.simbolo, tipoFuncao);
                    funcoes.set(nomeMetodo, { callee, tiposParametros: tiposParams, tipoRetorno });
                }
                this.mapaModulos.set(nomeClasse, funcoes);
                this.metodosClasse.set(nomeClasse, new Map(
                    [...funcoes.entries()].map(([nome, e]) => [nome, e.tipoRetorno === 'byte' ? 'inteiro' : e.tipoRetorno])
                ));
            }
            return;
        }

        // Detecta superclasse (primeira entrada em superClasses, se existir).
        const superClasseRef = declaracao.superClasses?.[0] as { simbolo?: { lexema?: string }; tipo?: string };
        const nomeSuperClasse: string | null = superClasseRef?.simbolo?.lexema ?? superClasseRef?.tipo ?? null;
        const temSuperClasseRegistrada = !!nomeSuperClasse && this.indicesPropriedades.has(nomeSuperClasse);

        this.idClasse.set(nomeClasse, this.proximoIdClasse++);
        this.interfacesDaClasse.set(nomeClasse, (declaracao.implementa ?? []).map((simbolo) => simbolo.lexema));

        // 1. Coletar tipos LLVM das propriedades e construir o struct.
        //    Com herança plana: campos do pai vêm primeiro, depois os próprios.
        const tiposPropsLlvm: llvm.Type[] = [];
        const mapaIndices: Map<string, number> = new Map();
        const mapaTipos: Map<string, string> = new Map();

        if (temSuperClasseRegistrada) {
            const indicesPai = this.indicesPropriedades.get(nomeSuperClasse);
            const tiposPai = this.tiposPropriedades.get(nomeSuperClasse);
            // Ordena pelo índice para garantir a ordem original dos campos.
            const camposPai = [...indicesPai.entries()].sort((a, b) => a[1] - b[1]);
            for (const [nomeCampo] of camposPai) {
                const tipoCampo = tiposPai.get(nomeCampo);
                tiposPropsLlvm.push(this.obterTipoLlvm(tipoCampo));
                mapaIndices.set(nomeCampo, tiposPropsLlvm.length - 1);
                mapaTipos.set(nomeCampo, tipoCampo);
            }
        } else {
            // Classe raiz (sem superclasse registrada): reserva o campo 0 oculto com o id de
            // identidade em tempo de execução (usado por eInstanciaDe). Subclasses herdam este
            // campo automaticamente pelo laço de cópia de campos do pai, acima.
            tiposPropsLlvm.push(this.obterTipoLlvm('inteiro'));
            mapaIndices.set('__tipoId', tiposPropsLlvm.length - 1);
            mapaTipos.set('__tipoId', 'inteiro');
        }

        // Campos @fraco (referência fraca, Fase 4.2): herdados da superclasse + próprios.
        const camposFracos = new Set<string>(
            temSuperClasseRegistrada ? this.camposFracosArc.get(nomeSuperClasse) ?? [] : []
        );
        for (const propriedade of declaracao.propriedades) {
            const tipoProp = propriedade.tipo || 'número';
            tiposPropsLlvm.push(this.obterTipoLlvm(tipoProp));
            mapaIndices.set(propriedade.nome.lexema, tiposPropsLlvm.length - 1);
            mapaTipos.set(propriedade.nome.lexema, tipoProp);
            const decoradorFraco = (propriedade.decoradores ?? []).find(
                (decorador) => decorador?.nome === '@fraco' || decorador?.nome === 'fraco'
            );
            if (decoradorFraco) {
                if (!this.tipoGerenciadoArc(tipoProp) || tipoProp === 'texto') {
                    const erroFraco = new ErroCompilador(
                        `@fraco só se aplica a campos que referenciam objetos, vetores ou dicionários; '${propriedade.nome.lexema}' é '${tipoProp}'.`
                    );
                    erroFraco.linha = decoradorFraco.linha ?? propriedade.nome.linha;
                    throw erroFraco;
                }
                camposFracos.add(propriedade.nome.lexema);
            }
        }
        this.camposFracosArc.set(nomeClasse, camposFracos);

        const tipoStruct = llvm.StructType.create(this.contexto, nomeClasse);
        tipoStruct.setBody(tiposPropsLlvm);

        this.registroClasses.set(nomeClasse, tipoStruct);
        this.indicesPropriedades.set(nomeClasse, mapaIndices);
        this.tiposPropriedades.set(nomeClasse, mapaTipos);

        if (!this.classesComMarcadorTipo.has(nomeClasse)) {
            const tipoFuncaoMarcador = llvm.FunctionType.get(
                llvm.Type.getVoidTy(this.contexto),
                [llvm.PointerType.get(this.contexto, 0)],
                false
            );
            llvm.Function.Create(
                tipoFuncaoMarcador,
                llvm.Function.LinkageTypes.ExternalLinkage,
                `__delegua_tipo_${nomeClasse}`,
                this.modulo
            );
            this.classesComMarcadorTipo.add(nomeClasse);
        }

        // 2. Compilar cada método como função LLVM com %NomeClasse* como primeiro parâmetro
        const tipoSelf = llvm.PointerType.get(this.contexto, 0);
        if (!this.metodosClasse.has(nomeClasse)) {
            this.metodosClasse.set(nomeClasse, new Map());
        }
        if (!this.parametrosMetodosClasse.has(nomeClasse)) {
            this.parametrosMetodosClasse.set(nomeClasse, new Map());
        }

        // Passo 2a: pré-declarar todas as funções antes de compilar qualquer corpo,
        // permitindo referências cruzadas entre métodos da mesma classe.
        const funcoesMetodos = new Map<string, llvm.Function>();
        for (const metodo of declaracao.metodos) {
            const ehConstrutor = metodo.simbolo.lexema === 'construtor';
            const nomeFuncaoLlvm = `${nomeClasse}_${metodo.simbolo.lexema}`;

            const tiposParametros: llvm.Type[] = [tipoSelf];
            for (const parametro of metodo.funcao.parametros) {
                // Vetores são sempre passados por ponteiro (ptr), nunca por valor (%Vetor).
                tiposParametros.push(
                    tipoEhVetor(parametro.tipoDado)
                        ? llvm.PointerType.get(this.contexto, 0)
                        : this.obterTipoLlvm(parametro.tipoDado)
                );
            }

            const tipoRetornoStr: string = this.tipoRetornoMetodo(metodo.funcao, ehConstrutor);
            // 'vazio' → void; 'nulo' e 'qualquer' → ptr (null pointer / opaque any).
            const tipoRetorno =
                tipoRetornoStr === 'vazio'
                    ? llvm.Type.getVoidTy(this.contexto)
                    : this.obterTipoLlvm(tipoRetornoStr);

            const tipoFuncao = llvm.FunctionType.get(tipoRetorno, tiposParametros, false);
            const objetoLlvmFuncaoPre = llvm.Function.Create(
                tipoFuncao,
                llvm.Function.LinkageTypes.ExternalLinkage,
                nomeFuncaoLlvm,
                this.modulo
            );
            funcoesMetodos.set(metodo.simbolo.lexema, objetoLlvmFuncaoPre);
            this.registrarFuncaoDeleguaArc(objetoLlvmFuncaoPre, nomeFuncaoLlvm, tipoRetornoStr);

            this.metodosClasse.get(nomeClasse).set(metodo.simbolo.lexema, tipoRetornoStr);
            this.parametrosMetodosClasse.get(nomeClasse).set(metodo.simbolo.lexema, metodo.funcao.parametros);
        }

        // Passo 2b: compilar os corpos usando as funções já declaradas.
        for (const metodo of declaracao.metodos) {
            const ehConstrutor = metodo.simbolo.lexema === 'construtor';
            const objetoLlvmFuncao = funcoesMetodos.get(metodo.simbolo.lexema);

            const tipoRetornoStr: string = this.tipoRetornoMetodo(metodo.funcao, ehConstrutor);

            // Escopo do método: arg 0 = %self (isto), restantes = parâmetros
            const mapaVariaveis: Map<string, VariavelEscopo> = new Map();
            const selfArg = objetoLlvmFuncao.getArg(0);
            mapaVariaveis.set('isto', new VariavelEscopo(selfArg, undefined, nomeClasse));

            for (const [indice, parametro] of metodo.funcao.parametros.entries()) {
                const argLlvm = objetoLlvmFuncao.getArg(indice + 1);
                // Parâmetro sem tipo é `qualquer` (ptr*, valor etiquetado).
                mapaVariaveis.set(parametro.nome.lexema, new VariavelEscopo(argLlvm, undefined, parametro.tipoDado ?? 'qualquer'));
            }

            this.pilhaVariaveisEscopo.empilhar(mapaVariaveis);
            this.pilhaIsto.push(selfArg);
            const tipoRetornoAnteriorMetodo = this.tipoRetornoFuncaoAtual;
            this.tipoRetornoFuncaoAtual = tipoRetornoStr;
            const linhaMetodo = (metodo.simbolo as any).linha ?? 0;
            const hashMetodo = (metodo.simbolo as any).hashArquivo as number | undefined;
            this.criarSubprogramaDebug(objetoLlvmFuncao, metodo.simbolo.lexema, linhaMetodo, this.obterArquivoDebugParaHash(hashMetodo));
            // Prepara parâmetros do método para debug info; arg 0 é 'isto' (self).
            const parametrosDebugMetodo = this.construtorDebug
                ? metodo.funcao.parametros.map((parametro, indice) => ({
                      arg: objetoLlvmFuncao.getArg(indice + 1),
                      nome: parametro.nome.lexema,
                      tipo: parametro.tipoDado ?? 'qualquer',
                      argNo: indice + 2,
                      linha: linhaMetodo,
                  }))
                : undefined;
            await this.visitarCorpoFuncao(metodo.funcao, objetoLlvmFuncao, parametrosDebugMetodo);
            this.finalizarSubprogramaDebug();
            const blocoAtualMetodo = this.montador.GetInsertBlock();
            if (blocoAtualMetodo && !blocoAtualMetodo.getTerminator()) {
                if (tipoRetornoStr === 'vazio') {
                    this.registrarRetornoArc(this.montador.CreateRetVoid());
                } else if (tipoRetornoStr === 'nulo' || tipoRetornoStr === 'qualquer') {
                    this.registrarRetornoArc(
                        this.montador.CreateRet(llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value)
                    );
                } else {
                    this.montador.CreateUnreachable();
                }
            }
            this.encerrarQuadroArc();
            this.tipoRetornoFuncaoAtual = tipoRetornoAnteriorMetodo;
            this.pilhaIsto.pop();
            this.pilhaVariaveisEscopo.removerUltimo();
        }

        // Registra relação de herança e copia métodos herdados não sobrescritos.
        if (nomeSuperClasse) {
            this.superClasses.set(nomeClasse, nomeSuperClasse);

            const metodosPai = this.metodosClasse.get(nomeSuperClasse);
            if (metodosPai) {
                const nomesPropriosFilho = new Set(declaracao.metodos.map((m) => m.simbolo.lexema));
                for (const [nomeMetodo, tipoRetorno] of metodosPai.entries()) {
                    if (!nomesPropriosFilho.has(nomeMetodo) && nomeMetodo !== 'construtor') {
                        this.metodosClasse.get(nomeClasse).set(nomeMetodo, tipoRetorno);
                    }
                }
            }
        }

        return Promise.resolve();
    }

    async visitarDeclaracaoComentario(_: Comentario): Promise<any> {
        // Comentários não são tratados no LLVM.
        return Promise.resolve();
    }

    async visitarDeclaracaoConst(declaracao: Const): Promise<any> {
        // Tratar similar a var mas imutável. Aloca e armazena o inicializador.
        const tipoVariavel =
            declaracao.tipo === 'qualquer' ? this.resolverTipoConstruto(declaracao.inicializador) : declaracao.tipo;
        const tipoLlvm = this.obterTipoLlvm(tipoVariavel);
        const linhaConst = (declaracao.simbolo as any).linha ?? 0;
        this.definirLocalizacaoDebug(linhaConst, 0);
        const aloc = this.criarAllocaNoBlocoEntrada(tipoLlvm, declaracao.simbolo.lexema, true);
        let valor = await declaracao.inicializador.aceitar(this);

        const tipoInicializador = this.resolverTipoConstruto(declaracao.inicializador);
        if (tipoVariavel === 'inteiro' && tipoInicializador === 'número') {
            valor = this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), 'double_para_int');
        } else if (tipoVariavel === 'número' && tipoInicializador === 'inteiro') {
            valor = this.montador.CreateSIToFP(valor, this.montador.getDoubleTy(), 'int_para_double');
        } else if (tipoVariavel === 'longo' && tipoInicializador === 'inteiro') {
            valor = this.montador.CreateSExt(valor, llvm.Type.getInt64Ty(this.contexto), 'int_para_longo');
        } else if (tipoVariavel === 'longo' && tipoInicializador === 'número') {
            valor = this.montador.CreateFPToSI(valor, llvm.Type.getInt64Ty(this.contexto), 'double_para_longo');
        }

        this.armazenarVariavelArc(aloc, valor, tipoVariavel);
        this.emitirDeclaracaoVariavelDebug(aloc, declaracao.simbolo.lexema, tipoVariavel, linhaConst);

        const topo = this.pilhaVariaveisEscopo.topoDaPilha();
        const variavelEscopo = new VariavelEscopo(aloc, declaracao, tipoVariavel, true);
        topo.set(declaracao.simbolo.lexema, variavelEscopo);
        return Promise.resolve();
    }

    async visitarDeclaracaoConstMultiplo(declaracao: ConstMultiplo): Promise<any> {
        const simbolos = declaracao.simbolos || [];
        const tipoDeclarado = declaracao.tipo;

        const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
        for (const [indice, simbolo] of simbolos.entries()) {
            const nomeSimbolo = simbolo?.lexema || `const_${indice}`;

            if (!this.montador || !declaracao.inicializador?.aceitar) {
                topoDaPilha.set(
                    nomeSimbolo,
                    new VariavelEscopo(
                        declaracao.inicializador as unknown as llvm.Value,
                        declaracao,
                        tipoDeclarado || 'qualquer',
                        true
                    )
                );
                continue;
            }

            const tipoVariavel =
                tipoDeclarado === 'qualquer' || !tipoDeclarado
                    ? this.resolverTipoConstruto(declaracao.inicializador)
                    : tipoDeclarado;

            const tipoLlvm = this.obterTipoLlvm(tipoVariavel);
            const alocacao = this.criarAllocaNoBlocoEntrada(tipoLlvm, nomeSimbolo, true);
            const valorResolvido = await declaracao.inicializador.aceitar(this);
            this.armazenarVariavelArc(alocacao, valorResolvido, tipoVariavel);

            topoDaPilha.set(nomeSimbolo, new VariavelEscopo(alocacao, declaracao, tipoVariavel, true));
        }

        return Promise.resolve();
    }

    async visitarDeclaracaoDeExpressao(declaracao: Expressao): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
        await declaracao.expressao.aceitar(this);
        return Promise.resolve();
    }

    async visitarDeclaracaoEnquanto(declaracao: Enquanto): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
        const funcaoAtual = this.montador.GetInsertBlock().getParent();

        const blocoCond = llvm.BasicBlock.Create(this.contexto, 'enquanto_condicao', funcaoAtual);
        const blocoCorpo = llvm.BasicBlock.Create(this.contexto, 'enquanto_corpo', funcaoAtual);
        const blocoApos = llvm.BasicBlock.Create(this.contexto, 'enquanto_apos', funcaoAtual);

        this.montador.CreateBr(blocoCond);
        this.montador.SetInsertPoint(blocoCond);

        const condRaw = await declaracao.condicao.aceitar(this);
        const cond = this.carregarCondicao(condRaw, declaracao.condicao.tipo, 'enquanto_condicao_carga');

        this.montador.CreateCondBr(cond, blocoCorpo, blocoApos);

        this.montador.SetInsertPoint(blocoCorpo);
        this.pilhaBlocosLoop.push({ blocoSaida: blocoApos, blocoRetorno: blocoCond, tentesAtivos: this.pilhaTentes.length });
        await this.aceitarListaDeclaracoes(declaracao.corpo.declaracoes);
        this.pilhaBlocosLoop.pop();
        // O corpo pode terminar em `retorna`, `sustar` ou `continua` (bloco já terminado).
        if (!this.montador.GetInsertBlock().getTerminator()) {
            this.montador.CreateBr(blocoCond);
        }

        this.montador.SetInsertPoint(blocoApos);
        return Promise.resolve();
    }

    async visitarDeclaracaoEscrevaMesmaLinha(declaracao: EscrevaMesmaLinha): Promise<any> {
        // Semelhante ao escrever com quebra, mas sem símbolo de nova linha: ajusta formato para não usar \n.
        const tipoPrimeiroArgumento = declaracao.argumentos[0].tipo;
        // Reutiliza o formato do printf, removendo o símbolo de nova linha final.
        let formato = this.printfFormatos.get(tipoPrimeiroArgumento) || '%s\n';
        formato = formato.replace(/\n$/, '');

        const argumentosResolvidos: llvm.Value[] = [];
        for (const argumento of declaracao.argumentos) {
            const arg = await argumento.aceitar(this);
            if (arg instanceof VariavelEscopo) {
                const tipoArg = this.obterTipoLlvm(argumento.tipo);
                let carregado: llvm.Value = this.montador.CreateLoad(tipoArg, arg.variavelLlvm, 'load_var');
                if (formato.includes('%s')) {
                    carregado = this.normalizarOperandoParaTextoSeguro(
                        { valor: carregado, tipo: argumento.tipo || 'texto' },
                        'escreva_sem_linha'
                    );
                }
                argumentosResolvidos.push(carregado);
            } else {
                if (formato.includes('%s')) {
                    argumentosResolvidos.push(
                        this.normalizarOperandoParaTextoSeguro(
                            { valor: arg as llvm.Value, tipo: argumento.tipo || 'texto' },
                            'escreva_sem_linha_val'
                        )
                    );
                } else {
                    argumentosResolvidos.push(arg);
                }
            }
        }
        const formatoPtr = this.montador.CreateGlobalStringPtr(
            formato,
            `formato_printf_${tipoPrimeiroArgumento}_sem_nl`,
            0,
            this.modulo
        );

        argumentosResolvidos.unshift(formatoPtr);
        this.montador.CreateCall(this.funcaoEscreva, argumentosResolvidos);
        return Promise.resolve();
    }

    async visitarDeclaracaoFazer(declaracao: Fazer): Promise<any> {
        // Guarda: se o compilador não estiver inicializado (sem montador ativo),
        // percorre corpo e condição sem emitir CFG — compatível com testes de visitantes isolados.
        if (!this.montador) {
            await this.aceitarListaDeclaracoes(
                declaracao.caminhoFazer?.declaracoes
            );

            if (declaracao.condicaoEnquanto?.aceitar) {
                await declaracao.condicaoEnquanto.aceitar(this);
            } 

            return Promise.resolve();
        }

        const funcaoAtual = this.montador.GetInsertBlock().getParent();

        const blocoCorpo = llvm.BasicBlock.Create(this.contexto, 'fazer_corpo', funcaoAtual);
        const blocoCondicao = llvm.BasicBlock.Create(this.contexto, 'fazer_condicao', funcaoAtual);
        const blocoApos = llvm.BasicBlock.Create(this.contexto, 'fazer_apos', funcaoAtual);

        // Salta incondicionalmente para o corpo (executa pelo menos uma vez).
        this.montador.CreateBr(blocoCorpo);

        // Corpo do laço.
        this.montador.SetInsertPoint(blocoCorpo);
        this.pilhaBlocosLoop.push({ blocoSaida: blocoApos, blocoRetorno: blocoCondicao, tentesAtivos: this.pilhaTentes.length });
        await this.aceitarListaDeclaracoes(
            declaracao.caminhoFazer?.declaracoes
        );
        this.pilhaBlocosLoop.pop();
        // O corpo pode terminar em `retorna`, `sustar` ou `continua` (bloco já terminado).
        if (!this.montador.GetInsertBlock().getTerminator()) {
            this.montador.CreateBr(blocoCondicao);
        }

        // Avaliação da condição de continuação.
        this.montador.SetInsertPoint(blocoCondicao);
        const condicaoBruta = declaracao.condicaoEnquanto?.aceitar
            ? await declaracao.condicaoEnquanto.aceitar(this) : null;

        if (condicaoBruta !== null) {
            const tipoCond = declaracao.condicaoEnquanto?.tipo ?? 'lógico';
            const condicao = this.carregarCondicao(condicaoBruta, tipoCond, 'fazer_condicao_carga');
            this.montador.CreateCondBr(condicao, blocoCorpo, blocoApos);
        } else {
            // Condição ausente: laço infinito (improvável em Delégua, mas seguro).
            this.montador.CreateBr(blocoCorpo);
        }

        this.montador.SetInsertPoint(blocoApos);
        return Promise.resolve();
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
        const variavelIteracao = declaracao.variavelIteracao;
        const corpo = declaracao.corpo?.declaracoes || [];
        const nomeElemento = this.extrairNomesVariaveisIteracao(variavelIteracao)[0] ?? 'elemento';

        let iteravelResolvido = declaracao.vetorOuDicionario?.aceitar ? await declaracao.vetorOuDicionario.aceitar(this) : declaracao.vetorOuDicionario;

        // Quando o iterável resolve para um llvm.Value bruto (ex.: acesso a propriedade de classe),
        // tenta inferir o tipo via AST. O gepPtr já é o struct-ptr direto — armazena sem indireção extra.
        if (!(iteravelResolvido instanceof VariavelEscopo) && ehValorLlvm(iteravelResolvido)) {
            const tipoInferido = declaracao.vetorOuDicionario ? this.resolverTipoConstruto(declaracao.vetorOuDicionario as ConstrutoInterface) : null;
            if (tipoInferido && tipoEhVetor(tipoInferido)) {
                iteravelResolvido = new VariavelEscopo(iteravelResolvido as llvm.Value, undefined, tipoInferido);
            } else if (tipoInferido === 'texto' && tipoEhPonteiro((iteravelResolvido as llvm.Value).getType())) {
                // Texto bruto (literal ou retorno de chamada) é o próprio char*: guarda-o num
                // slot para seguir a mesma convenção de dupla indireção das variáveis de texto.
                const slotTexto = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'para_cada_texto', true);
                this.montador.CreateStore(iteravelResolvido as llvm.Value, slotTexto);
                iteravelResolvido = new VariavelEscopo(slotTexto, undefined, 'texto');
            }
        }

        // `qualquer`: vetor, dicionário (chaves) ou texto (caracteres), escolhido pela etiqueta.
        let iteravelEhQualquer = false;
        const tipoIteravelQualquer =
            iteravelResolvido instanceof VariavelEscopo
                ? iteravelResolvido.variavelLlvm
                    ? iteravelResolvido.tipo
                    : undefined
                : ehValorLlvm(iteravelResolvido)
                  ? this.resolverTipoConstruto(declaracao.vetorOuDicionario as ConstrutoInterface)
                  : undefined;
        if (tipoIteravelQualquer === 'qualquer') {
            const ptr = this.montador.getPtrTy();
            const funcaoIteravel = this.obterFuncaoRuntime('delegua_qualquer_iteravel', ptr, [ptr]);
            const elementos = this.montador.CreateCall(
                funcaoIteravel,
                [this.operandoComoQualquer(iteravelResolvido, 'qualquer')],
                'para_cada_elementos'
            );
            iteravelResolvido = new VariavelEscopo(elementos, undefined, 'qualquer[]');
            iteravelEhQualquer = true;
        }

        // Fallback para iteráveis JS (caso não seja VariavelEscopo LLVM com variavelLlvm válida).
        if (!(iteravelResolvido instanceof VariavelEscopo) || !iteravelResolvido.variavelLlvm) {
            await this.executarCorpoParaCada(variavelIteracao, declaracao.vetorOuDicionario, corpo);
            return Promise.resolve();
        }

        // Dicionário: itera sobre as chaves, em ordem de inserção.
        if (tipoEhDicionario(iteravelResolvido.tipo)) {
            const dicionarioPtr = this.resolverPonteiroDireto(iteravelResolvido);
            const chaves = this.coletarDicionarioEmVetor('chaves', dicionarioPtr);
            iteravelResolvido = new VariavelEscopo(chaves, undefined, 'vetor<texto>');
        }

        const tipoIterable = iteravelResolvido.tipo ?? 'vetor';
        const ehTexto = tipoIterable === 'texto';
        const ehVetor = tipoEhVetor(tipoIterable);

        if (!ehTexto && !ehVetor) {
            // Tipo desconhecido: fallback.
            await this.executarCorpoParaCada(variavelIteracao, declaracao.vetorOuDicionario, corpo);
            return Promise.resolve();
        }

        const funcaoAtual = this.montador.GetInsertBlock().getParent();

        // Índice i = 0 na entrada da função.
        const alocIndice = this.criarAllocaNoBlocoEntrada(this.montador.getInt32Ty(), 'para_cada_i');
        this.montador.CreateStore(ConstantInt.get(this.contexto, new APInt(32, 0)), alocIndice);
        this.contadoresNaoNegativos.add(nomeElemento + '_i');

        // Tamanho do iterável.
        let tamanho: llvm.Value;
        let vetorPtr: llvm.Value;
        // O iterável fica retido num slot dono durante o laço: um temporário (`para cada x em
        // v.fatiar(1)`) seria liberado pela primeira instrução do corpo, e uma reatribuição da
        // variável iterada no corpo não deve liberar o vetor/texto que ainda está sendo percorrido.
        const slotIteravel = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'para_cada_iteravel', true);
        if (ehVetor) {
            vetorPtr = this.ponteiroParaVetor(iteravelResolvido);
            this.armazenarVariavelArc(slotIteravel, vetorPtr, tipoIterable);
            tamanho = this.montador.CreateCall(this.funcaoVetorTamanho, [vetorPtr], 'para_cada_tam');
        } else {
            // texto: strlen retorna i64; trunca para i32.
            // O slot (alloca, global, célula, campo ou parâmetro, que também é ptr*) guarda o texto.
            const textoPtr = this.montador.CreateLoad(
                this.montador.getPtrTy(),
                iteravelResolvido.variavelLlvm,
                'texto_ptr'
            );
            this.armazenarVariavelArc(slotIteravel, textoPtr, 'texto');
            // Em caracteres (pontos de código), como no interpretador.
            tamanho = this.tamanhoDeTexto(textoPtr);
        }

        // Blocos.
        const blocoCabeca = llvm.BasicBlock.Create(this.contexto, 'para_cada_cab', funcaoAtual);
        const blocoCorpo = llvm.BasicBlock.Create(this.contexto, 'para_cada_corpo', funcaoAtual);
        const blocoInc = llvm.BasicBlock.Create(this.contexto, 'para_cada_inc', funcaoAtual);
        const blocoApos = llvm.BasicBlock.Create(this.contexto, 'para_cada_apos', funcaoAtual);

        this.montador.CreateBr(blocoCabeca);

        // Cabeça: i < tamanho.
        this.montador.SetInsertPoint(blocoCabeca);
        const iAtual = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_atual');
        const condicao = this.montador.CreateICmpSLT(iAtual, tamanho, 'para_cada_cond');
        this.montador.CreateCondBr(condicao, blocoCorpo, blocoApos);

        // Corpo: declara variável de elemento no escopo.
        this.montador.SetInsertPoint(blocoCorpo);

        let alocElemento: llvm.AllocaInst;
        let tipoElementoStr: string;

        if (ehVetor) {
            tipoElementoStr = tipoElementoVetor(tipoIterable);
            const tipoElemLlvm = this.obterTipoLlvm(tipoElementoStr);
            alocElemento = this.criarAllocaNoBlocoEntrada(tipoElemLlvm, nomeElemento + '_val', true);

            const iCorpo = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_corpo');
            // TODO: Como obter o nome do vetor aqui?
            // (Um `qualquer` é iterado sobre outro vetor a cada laço: sem o cache da variável.)
            const nomeVetor = iteravelEhQualquer
                ? `__iteravel_${this.contadorIteraveis++}`
                : declaracao.vetorOuDicionario instanceof Variavel
                    ? declaracao.vetorOuDicionario.simbolo.lexema
                    : nomeElemento + '_vec';
            const ponteiroElementos = this.carregarPonteiroElementosVetor(nomeVetor, vetorPtr);
            const gepElem = this.montador.CreateInBoundsGEP(tipoElemLlvm, ponteiroElementos, [iCorpo], 'ptr_elem', true);
            const valorElementos = this.montador.CreateLoad(tipoElemLlvm, gepElem, nomeElemento + '_carregado');
            // Elemento gerenciado: a variável do laço retém o seu (o corpo pode remover o
            // elemento do vetor enquanto ainda o usa).
            this.armazenarVariavelArc(alocElemento, valorElementos, tipoElementoStr);
        } else {
            // texto: cada elemento é uma string alocada via tempo de execução (segura caso escape do laço).
            tipoElementoStr = 'texto';
            alocElemento = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), nomeElemento + '_ptr', true);

            const iCorpo = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_corpo');
            // Lê o texto retido antes do laço (mesmo texto cujo tamanho foi medido).
            const textoPtr2 = this.montador.CreateLoad(this.montador.getPtrTy(), slotIteravel, 'texto_ptr2');
            // Caractere `i` (em caracteres) como texto gerenciado próprio; o índice de
            // caracteres do texto fica em cache entre as iterações (texto.c).
            const charTexto = this.caractereDeTexto(textoPtr2, iCorpo);
            this.armazenarVariavelArc(alocElemento, charTexto, 'texto');
        }

        const escopoIteracao = new Map<string, VariavelEscopo>();
        if (ehVetor && this.ehTipoObjeto(tipoElementoStr)) {
            // Elementos de classe são ponteiros no vetor; carrega o ptr do alloca
            // para que variavelLlvm seja o object ptr direto, igual a instanciarClasse.
            const objPtr = this.montador.CreateLoad(
                this.montador.getPtrTy(),
                alocElemento as unknown as llvm.Value,
                nomeElemento + '_obj'
            );
            escopoIteracao.set(nomeElemento, new VariavelEscopo(objPtr, undefined, tipoElementoStr));
        } else {
            escopoIteracao.set(
                nomeElemento,
                new VariavelEscopo(alocElemento as unknown as llvm.Value, undefined, tipoElementoStr)
            );
        }
        this.pilhaVariaveisEscopo.empilhar(escopoIteracao);
        this.pilhaBlocosLoop.push({ blocoSaida: blocoApos, blocoRetorno: blocoInc, tentesAtivos: this.pilhaTentes.length });

        await this.processarDeclaracoesBloco(corpo);

        this.pilhaBlocosLoop.pop();
        this.pilhaVariaveisEscopo.removerUltimo();

        // O corpo pode terminar em `retorna` (bloco já terminado).
        if (!this.montador.GetInsertBlock().getTerminator()) this.montador.CreateBr(blocoInc);

        // Incremento: i++.
        this.montador.SetInsertPoint(blocoInc);
        const iInc = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_inc');
        const iMais1 = this.montador.CreateAdd(iInc, ConstantInt.get(this.contexto, new APInt(32, 1)), 'i_prox');
        this.montador.CreateStore(iMais1, alocIndice);
        this.montador.CreateBr(blocoCabeca);

        this.montador.SetInsertPoint(blocoApos);
        this.contadoresNaoNegativos.delete(nomeElemento + '_i');

        return Promise.resolve();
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
        const simbolos = declaracao.simbolos || [];
        const tipoDeclarado = declaracao.tipo;

        const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
        for (const [indice, simbolo] of simbolos.entries()) {
            const nomeSimbolo = simbolo?.lexema || `var_${indice}`;

            if (!this.montador || !declaracao.inicializador?.aceitar) {
                topoDaPilha.set(
                    nomeSimbolo,
                    new VariavelEscopo(
                        declaracao.inicializador as unknown as llvm.Value,
                        declaracao,
                        tipoDeclarado || 'qualquer',
                        false
                    )
                );
                continue;
            }

            const tipoVariavel =
                tipoDeclarado === 'qualquer' || !tipoDeclarado
                    ? this.resolverTipoConstruto(declaracao.inicializador)
                    : tipoDeclarado;

            const tipoLlvm = this.obterTipoLlvm(tipoVariavel);
            const alocacao = this.criarAllocaNoBlocoEntrada(tipoLlvm, nomeSimbolo, true);
            const valorResolvido = await declaracao.inicializador.aceitar(this);
            this.armazenarVariavelArc(alocacao, valorResolvido, tipoVariavel);

            topoDaPilha.set(nomeSimbolo, new VariavelEscopo(alocacao, declaracao, tipoVariavel, false));
        }

        return Promise.resolve();
    }

    /**
     * Atribuição composta (`n += x`, `v[i] -= x`, `o.campo *= x`) como a atribuição simples
     * equivalente (`n = n + x`...), para que valham as mesmas conversões. O avaliador entrega
     * `Atribuir(alvo, Binario(alvo, +=, x))`, com `indice` à parte quando o alvo é indexado.
     */
    protected desmembrarAtribuicaoComposta(expressao: Atribuir): ConstrutoInterface {
        const { hashArquivo, linha } = expressao;
        const simboloOperador = expressao.simboloOperador;
        const operadorSimples = OPERADORES_COMPOSTOS.get(simboloOperador.tipo);
        if (!operadorSimples) {
            const erroOperador = new ErroCompilador(`Operador composto '${simboloOperador.tipo}' não suportado.`);
            erroOperador.linha = simboloOperador.linha;
            throw erroOperador;
        }
        const composto = expressao.valor as Binario;
        const valor = new Binario(
            hashArquivo,
            composto.esquerda,
            { ...simboloOperador, tipo: operadorSimples } as typeof composto.operador,
            composto.direita
        );
        if (expressao.indice) {
            return new AtribuicaoPorIndice(hashArquivo, linha, expressao.alvo, expressao.indice, valor);
        }
        const alvo = expressao.alvo;
        if (alvo instanceof AcessoMetodoOuPropriedade) {
            return new DefinirValor(hashArquivo, linha, alvo.objeto, alvo.simbolo, valor);
        }
        return new Atribuir(hashArquivo, alvo, valor);
    }

    async visitarExpressaoDeAtribuicao(expressao: Atribuir): Promise<any> {
        this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
        if (expressao.simboloOperador) {
            return await this.desmembrarAtribuicaoComposta(expressao).aceitar(this);
        }
        const alvoResolvido = await expressao.alvo.aceitar(this);

        if (alvoResolvido instanceof VariavelEscopo) {
            if (alvoResolvido.ehConstante) {
                const nomeConstante = (expressao.alvo as Variavel).simbolo?.lexema || 'desconhecida';
                const erroConstante = new ErroCompilador(`Não é possível reatribuir a constante '${nomeConstante}'.`);
                erroConstante.linha = expressao.linha;
                erroConstante.tamanhoToken = nomeConstante.length;
                throw erroConstante;
            }
            const tipoAlvo = alvoResolvido.tipo || 'qualquer';

            this.tiparLiteralVetor(expressao.valor, tipoAlvo);
            const valorResolvido = await expressao.valor.aceitar(this);
            const tipoValor = this.resolverTipoConstruto(expressao.valor);
            const vetorTipado = this.vetorParaTipo(valorResolvido, tipoValor, tipoAlvo);
            if (vetorTipado) {
                this.armazenarEmVariavel(alvoResolvido, vetorTipado, tipoAlvo, tipoAlvo);
                return Promise.resolve(vetorTipado);
            }
            const valorLlvm = this.carregarValorSeNecessario(
                valorResolvido,
                tipoValor ||
                    (valorResolvido instanceof VariavelEscopo ? valorResolvido.tipo : null) ||
                    tipoAlvo,
                'load_atrib'
            );
            // `qualquer` × escalar entre o valor e o slot (ex.: `i = texto.tamanho()` com `i`
            // sem tipo): o slot guarda o tipo com que a variável foi criada (qualquer.ts).
            const slotAlvo = alvoResolvido.variavelLlvm;
            const tipoSlot =
                slotAlvo?.constructor === llvm.AllocaInst
                    ? (slotAlvo as llvm.AllocaInst).getAllocatedType()
                    : slotAlvo?.constructor === llvm.GlobalVariable
                      ? (slotAlvo as llvm.GlobalVariable).getValueType()
                      : tipoAlvo === 'qualquer' && slotAlvo?.constructor === llvm.Argument
                      ? this.montador.getPtrTy()
                      : undefined;
            if (tipoSlot && ehValorLlvm(valorLlvm)) {
                const slotEhPonteiro = tipoEhPonteiro(tipoSlot);
                const valorEhPonteiro = tipoEhPonteiro(valorLlvm.getType());
                if (slotEhPonteiro && !valorEhPonteiro && tipoAlvo === 'qualquer') {
                    this.armazenarEmVariavel(alvoResolvido, this.embalarComoQualquer(valorLlvm), 'qualquer', 'qualquer');
                    return Promise.resolve(valorResolvido);
                }
                if (!slotEhPonteiro && valorEhPonteiro) {
                    const convertido = this.ajustarQualquerAoTipoLlvm(valorLlvm, tipoSlot);
                    this.armazenarEmVariavel(alvoResolvido, convertido, tipoAlvo, tipoAlvo);
                    return Promise.resolve(valorResolvido);
                }
                // Dois escalares de tipos diferentes (inteiro × número): converte para o slot.
                if (!slotEhPonteiro && !valorEhPonteiro && !this.tiposLlvmIguais(valorLlvm.getType(), tipoSlot)) {
                    const convertido = this.coagirEscalar(valorLlvm, tipoSlot, 'ajuste_atrib');
                    this.armazenarEmVariavel(alvoResolvido, convertido, tipoAlvo, tipoAlvo);
                    return Promise.resolve(valorResolvido);
                }
            }
            this.armazenarEmVariavel(alvoResolvido, valorLlvm, expressao.alvo.tipo, tipoValor);
            return Promise.resolve(valorResolvido);
        }

        // Alvo é acesso a propriedade (isto.campo = valor): resolve GEP e armazena.
        const infoPropriedade = await this.resolverGepPropriedadeAlvo(expressao.alvo as ConstrutoInterface);
        if (infoPropriedade?.objetoQualquer) {
            const valorResolvido = await expressao.valor.aceitar(this);
            const valorQualquer = this.operandoComoQualquer(
                valorResolvido as llvm.Value | VariavelEscopo,
                this.resolverTipoConstruto(expressao.valor)
            );
            this.definirPropriedadeQualquer(infoPropriedade.objetoQualquer, infoPropriedade.nomePropriedade, valorQualquer);
            return Promise.resolve(valorResolvido);
        }
        if (infoPropriedade) {
            this.tiparLiteralVetor(expressao.valor, infoPropriedade.tipoProp);
            const valorResolvido = await expressao.valor.aceitar(this);
            const { gepPtr, tipoProp, nomeClasse, nomePropriedade } = infoPropriedade;
            const valorCarregado =
                tipoProp === 'qualquer' && (valorResolvido instanceof VariavelEscopo || ehValorLlvm(valorResolvido))
                    ? this.operandoComoQualquer(valorResolvido, this.resolverTipoConstruto(expressao.valor))
                    : this.carregarValorSeNecessario(valorResolvido, tipoProp, 'load_prop_atrib');
            this.armazenarCampoArc(gepPtr, valorCarregado, tipoProp, nomeClasse, nomePropriedade);
            return Promise.resolve(valorResolvido);
        }

        const valorResolvido = await expressao.valor.aceitar(this);
        return Promise.resolve(valorResolvido);
    }

    protected async resolverGepPropriedadeAlvo(
        expressao: ConstrutoInterface
    ): Promise<{
        gepPtr?: llvm.Value;
        tipoProp?: string;
        nomeClasse?: string;
        nomePropriedade: string;
        // Objeto em `qualquer`: a escrita é feita pela classe real em tempo de execução.
        objetoQualquer?: llvm.Value;
    } | null> {
        const construtorExp = expressao.constructor;
        if (construtorExp !== AcessoPropriedade && construtorExp !== AcessoMetodoOuPropriedade) {
            return null;
        }
        const acesso = expressao as any;
        const nomePropriedade: string = acesso.nomePropriedade ?? acesso.simbolo?.lexema;
        if (!nomePropriedade) return null;

        const objetoResolvido = await acesso.objeto.aceitar(this);
        let objetoPtr: llvm.Value;
        let nomeClasse: string;

        if (objetoResolvido instanceof VariavelEscopo) {
            objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
            nomeClasse = objetoResolvido.tipo;
        } else {
            objetoPtr = objetoResolvido as llvm.Value;
            if (acesso.objeto.constructor === Variavel) {
                nomeClasse = this.pilhaVariaveisEscopo.obterValor(acesso.objeto.simbolo?.lexema)?.tipo;
            }
        }
        if (!nomeClasse) {
            const tipoInferido = this.resolverTipoConstruto(acesso.objeto as ConstrutoInterface);
            if (tipoInferido) nomeClasse = tipoInferido;
        }

        const mapaIndices = this.indicesPropriedades.get(nomeClasse);
        const mapaTipos = this.tiposPropriedades.get(nomeClasse);
        const indice = mapaIndices?.get(nomePropriedade);
        const tipoProp = mapaTipos?.get(nomePropriedade);
        if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
            return {
                nomePropriedade,
                objetoQualquer: this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
            };
        }
        if (indice === undefined || !tipoProp) return null;

        const tipoStruct = this.registroClasses.get(nomeClasse);
        const gepPtr = this.montador.CreateInBoundsGEP(
            tipoStruct,
            objetoPtr,
            [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
            `${nomePropriedade}_alvo`
        );
        return { gepPtr, tipoProp, nomeClasse, nomePropriedade };
    }

    async visitarExpressaoAcessoIndiceVariavel(expressao: AcessoIndiceVariavel): Promise<any> {
        const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
        const alvoBruto =
            expressaoTipada.entidadeChamada ??
            expressaoTipada.entidade ??
            expressaoTipada.variavel ??
            expressaoTipada.objeto;
        const indiceBruto = expressaoTipada.indice ?? expressaoTipada.índice;

        const alvoResolvido = alvoBruto?.aceitar ? await alvoBruto.aceitar(this) : alvoBruto;
        const indiceResolvido = indiceBruto?.aceitar ? await indiceBruto.aceitar(this) : indiceBruto;

        // Quando alvoResolvido é llvm.Value bruto (ex.: acesso encadeado isto.simbolos[i]),
        // infere o tipo via AST e encapsula diretamente em VariavelEscopo sem alloca temporária.
        // O valor bruto já é %Vetor* — não deve ser armazenado em alloca antes de passar para GEP.
        let alvoParaIndice: any = alvoResolvido;
        if (!(alvoResolvido instanceof VariavelEscopo) && ehValorLlvm(alvoResolvido)) {
            const tipoInferido = alvoBruto ? this.resolverTipoConstruto(alvoBruto as ConstrutoInterface) : null;
            if (tipoInferido && (tipoInferido === 'texto' || tipoEhDicionario(tipoInferido) || tipoEhVetor(tipoInferido))) {
                // Um vetor devolvido por função ou método (`fonte.versoes()[0]`) chega como
                // %Vetor por valor: o GEP precisa do endereço.
                const valorAlvo = tipoEhVetor(tipoInferido)
                    ? this.ponteiroParaVetor(alvoResolvido)
                    : (alvoResolvido as llvm.Value);
                alvoParaIndice = new VariavelEscopo(valorAlvo, undefined, tipoInferido);
            }
        }

        // Caminho LLVM IR: texto[inteiro] → char exposto como ptr para buffer [2 x i8].
        if (alvoParaIndice instanceof VariavelEscopo && alvoParaIndice.tipo === 'texto') {
            const varLlvmTexto = alvoParaIndice.variavelLlvm as llvm.Value;
            const construtorInstTexto = varLlvmTexto.constructor;
            // AllocaInst/GEPInst/Argument são ptr* → precisa de load (parâmetros texto usam a
            // mesma convenção de dupla indireção). LoadInst/CallInst já são o ptr direto.
            const ehPtrDiretoTexto =
                construtorInstTexto !== llvm.GetElementPtrInst &&
                (construtorInstTexto !== llvm.AllocaInst && construtorInstTexto !== llvm.GlobalVariable) &&
                construtorInstTexto !== llvm.Argument;
            const textoPtr = ehPtrDiretoTexto
                ? varLlvmTexto
                : this.montador.CreateLoad(this.montador.getPtrTy(), varLlvmTexto, 'txt_ptr');

            let indiceValor: llvm.Value;
            if (indiceBruto instanceof Literal && typeof indiceBruto.valor === 'number') {
                indiceValor = ConstantInt.get(this.contexto, new APInt(32, Math.trunc(indiceBruto.valor)));
            } else if (indiceResolvido instanceof VariavelEscopo) {
                const tipoIdx = indiceResolvido.tipo ?? 'inteiro';
                const tipoIdxLlvm = this.obterTipoLlvm(tipoIdx);
                const idxCarregado = this.montador.CreateLoad(tipoIdxLlvm, indiceResolvido.variavelLlvm, 'txt_idx');
                indiceValor =
                    tipoIdx === 'número'
                        ? this.montador.CreateFPToSI(idxCarregado, this.montador.getInt32Ty(), 'txt_idx_i')
                        : this.indiceComoInteiro(idxCarregado, 'txt');
            } else {
                // Expressões como `i + 1` podem chegar como double.
                indiceValor = this.indiceComoInteiro(indiceResolvido as llvm.Value, 'txt');
            }

            // Texto gerenciado com o caractere `indiceValor` (em caracteres, não bytes):
            // sobrevive ao retorno da função e é liberado pelo ARC.
            const heapBuf = this.caractereDeTexto(textoPtr, indiceValor);

            const alocPtr = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'txt_char_ptr_alloca');
            this.montador.CreateStore(heapBuf, alocPtr);
            return Promise.resolve(new VariavelEscopo(alocPtr, undefined, 'texto'));
        }

        // Caminho LLVM IR: dicionário (literal {} ou campo `qualquer` populado com {})
        // acessado por chave texto — delega para o tempo de execução de hash.
        if (alvoParaIndice instanceof VariavelEscopo && tipoEhDicionario(alvoParaIndice.tipo)) {
            const dictPtr = this.resolverPonteiroDireto(alvoParaIndice);
            const chavePtr = this.resolverPonteiroDireto(indiceResolvido);
            const valorObtido = this.montador.CreateCall(
                this.funcaoDicionarioObter,
                [dictPtr, chavePtr],
                'dict_obtido'
            );
            return Promise.resolve(valorObtido);
        }

        // Caminho LLVM IR: vetor com struct %Vetor na memória.
        if (alvoParaIndice instanceof VariavelEscopo && tipoEhVetor(alvoParaIndice.tipo)) {
            const alvoResolvido = alvoParaIndice;
            const tipoElementoStr = tipoElementoVetor(alvoResolvido.tipo);
            const tipoElemento = this.obterTipoLlvm(tipoElementoStr);

            // Verifica se o índice é um contador não-negativo (habilita flag nuw).
            const nomeIndice = indiceBruto instanceof Variavel ? indiceBruto.simbolo?.lexema : undefined;
            const indiceNaoNegativo = nomeIndice ? this.contadoresNaoNegativos.has(nomeIndice) : false;

            // Resolve o índice como valor LLVM i32 (GEP exige índice inteiro).
            const indiceValor = this.resolverIndiceVetorComoI32(indiceBruto, indiceResolvido, 'f');

            // Carrega o ponteiro de elementos (com cache para evitar loads redundantes).
            const nomeVetorBase = alvoBruto instanceof Variavel ? alvoBruto.simbolo?.lexema : undefined;
            const nomeVetor =
                nomeVetorBase && nomeVetorBase.length > 0
                    ? nomeVetorBase
                    : this.extrairNomeValorLlvm(alvoResolvido.variavelLlvm);
            const vetorPtr = this.ponteiroParaVetor(alvoResolvido);
            const ptrElementos = this.carregarPonteiroElementosVetor(nomeVetor, vetorPtr);

            // GEP para o elemento, com flag nuw quando o índice é garantidamente não-negativo.
            const gepElemento = this.montador.CreateInBoundsGEP(
                tipoElemento,
                ptrElementos,
                [indiceValor],
                'ptr_elemento',
                indiceNaoNegativo
            );

            const elementoCarregado = this.montador.CreateLoad(tipoElemento, gepElemento, 'elemento');
            return Promise.resolve(elementoCarregado);
        }

        // Caminho JS (interpretador): alvo já é array ou string.
        const alvoFinal = alvoResolvido instanceof VariavelEscopo ? alvoResolvido.variavelLlvm : alvoResolvido;

        if (Array.isArray(alvoFinal) || typeof alvoFinal === 'string') {
            return Promise.resolve(alvoFinal[indiceResolvido]);
        }

        // Alvo `qualquer` (ex.: parâmetro sem tipo): vetor, dicionário ou texto, conforme a
        // etiqueta em tempo de execução (qualquer.ts).
        if (ehValorLlvm(alvoFinal) && (indiceResolvido instanceof VariavelEscopo || ehValorLlvm(indiceResolvido))) {
            return this.obterIndiceQualquer(
                this.operandoComoQualquer(alvoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
                this.operandoComoQualquer(indiceResolvido as llvm.Value | VariavelEscopo, this.resolverTipoConstruto(indiceBruto))
            );
        }

        const erroIndice = new ErroCompilador(`visitarExpressaoAcessoIndiceVariavel: tipo de alvo não suportado (${typeof alvoFinal}).`);
        erroIndice.linha = expressao.linha;
        erroIndice.arquivo = this.arquivoDeSimbolo((alvoBruto as any)?.simbolo);
        throw erroIndice;
    }

    async visitarExpressaoAcessoElementoMatriz(expressao: AcessoElementoMatriz): Promise<any> {
        const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
        const matrizBruta =
            expressaoTipada.entidadeChamada ??
            expressaoTipada.entidade ??
            expressaoTipada.variavel ??
            expressaoTipada.objeto;
        const indiceLinhaBruto = expressaoTipada.indicePrimario ?? expressaoTipada.indiceLinha ?? expressaoTipada.linha;
        const indiceColunaBruto =
            expressaoTipada.indiceSecundario ?? expressaoTipada.indiceColuna ?? expressaoTipada.coluna;

        const matrizResolvida = matrizBruta?.aceitar ? await matrizBruta.aceitar(this) : matrizBruta;
        const linhaResolvida = indiceLinhaBruto?.aceitar ? await indiceLinhaBruto.aceitar(this) : indiceLinhaBruto;
        const colunaResolvida = indiceColunaBruto?.aceitar ? await indiceColunaBruto.aceitar(this) : indiceColunaBruto;

        const matrizFinal = matrizResolvida instanceof VariavelEscopo ? matrizResolvida.variavelLlvm : matrizResolvida;

        if (Array.isArray(matrizFinal) && Array.isArray(matrizFinal[linhaResolvida])) {
            return Promise.resolve(matrizFinal[linhaResolvida][colunaResolvida]);
        }

        return Promise.resolve(undefined);
    }

    async visitarExpressaoAcessoMetodo(expressao: AcessoMetodo): Promise<any> {
        return Promise.resolve({
            objeto: expressao.objeto,
            nomeMetodo: expressao.nomeMetodo,
        });
    }

    async visitarExpressaoAcessoMetodoOuPropriedade(expressao: AcessoMetodoOuPropriedade): Promise<any> {
        const objetoResolvido = await expressao.objeto.aceitar(this);
        let objetoPtr: llvm.Value;
        let nomeClasse: string;

        if (objetoResolvido instanceof VariavelEscopo) {
            objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
            nomeClasse = objetoResolvido.tipo;
        } else {
            objetoPtr = objetoResolvido as llvm.Value;
        }

        if (!nomeClasse && expressao.objeto.constructor === Variavel) {
            nomeClasse = this.pilhaVariaveisEscopo.obterValor((expressao.objeto as Variavel).simbolo.lexema)?.tipo;
        }

        // Acesso encadeado (ex.: isto.tipos.E): o sub-objeto resolveu para llvm.Value sem tipo.
        // Infere nomeClasse a partir do AST do sub-objeto.
        if (!nomeClasse) {
            const tipoInferido = this.resolverTipoConstruto(expressao.objeto as ConstrutoInterface);
            if (tipoInferido) nomeClasse = tipoInferido;
        }

        // Valor de módulo embutido (`argumentos.quantidade`): lido por uma função C sem parâmetros.
        if (nomeClasse?.startsWith('modulo:')) {
            const componente = this.mapaModulos.get(nomeClasse.slice('modulo:'.length))?.get(expressao.simbolo.lexema);
            if (componente?.ehValor) return this.montador.CreateCall(componente.callee, [], expressao.simbolo.lexema);
        }

        // Açúcar sintático: `obj.propriedade` em um dicionário (literal {} ou campo
        // `qualquer` populado com {}) equivale a `obj["propriedade"]`.
        if (tipoEhDicionario(nomeClasse)) {
            const dictPtr = this.resolverPonteiroDireto(objetoResolvido);
            const chavePtr = this.montador.CreateGlobalStringPtr(expressao.simbolo.lexema, 'dict_chave', 0, this.modulo);
            return this.montador.CreateCall(this.funcaoDicionarioObter, [dictPtr, chavePtr], 'dict_obtido');
        }

        const nomeMembro = expressao.simbolo.lexema;
        const mapaIndices = this.indicesPropriedades.get(nomeClasse);
        const mapaTipos = this.tiposPropriedades.get(nomeClasse);
        const indice = mapaIndices?.get(nomeMembro);
        const tipoProp = mapaTipos?.get(nomeMembro);

        // Objeto em `qualquer`: campo escolhido pela classe real em tempo de execução.
        if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
            return this.obterPropriedadeQualquer(
                this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
                nomeMembro
            );
        }

        // Propriedade de um escalar (`vetor[5].algo`): não existe; como no interpretador, é uma
        // exceção em tempo de execução, que `tente` pode pegar.
        if (['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico'].includes(nomeClasse)) {
            return this.obterPropriedadeQualquer(
                this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, nomeClasse),
                nomeMembro
            );
        }

        if (indice === undefined || !tipoProp) {
            const mensagem = nomeClasse === 'qualquer'
                ? `Propriedade '${nomeMembro}' não pode ser acessada em valor de tipo 'qualquer': o compilador não conhece a estrutura em tempo de compilação.`
                : `Propriedade '${nomeMembro}' não encontrada na classe '${nomeClasse ?? 'desconhecida'}'.`;
            const erroMembro = new ErroCompilador(mensagem);
            erroMembro.linha = expressao.linha;
            erroMembro.tamanhoToken = nomeMembro.length;
            erroMembro.arquivo = this.arquivoDeSimbolo(expressao.simbolo);
            throw erroMembro;
        }

        const tipoStruct = this.registroClasses.get(nomeClasse);
        const tipoLlvm = this.obterTipoLlvm(tipoProp);
        const gepPtr = this.montador.CreateInBoundsGEP(
            tipoStruct,
            objetoPtr,
            [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
            `${nomeMembro}_ptr`
        );

        // Campos de estrutura estrangeira: vetores fixos e estruturas aninhadas devolvem o
        // endereço; campos byte são estendidos para inteiro.
        const campoEstrangeiro = this.lerCampoEstruturaEstrangeira(nomeClasse, nomeMembro, gepPtr);
        if (campoEstrangeiro) return campoEstrangeiro;

        return this.montador.CreateLoad(tipoLlvm, gepPtr, nomeMembro);
    }

    async visitarExpressaoAcessoPropriedade(expressao: AcessoPropriedade): Promise<any> {
        const objetoResolvido = await expressao.objeto.aceitar(this);
        let objetoPtr: llvm.Value;
        let nomeClasse: string;

        if (objetoResolvido instanceof VariavelEscopo) {
            objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
            nomeClasse = objetoResolvido.tipo;
        } else {
            objetoPtr = objetoResolvido as llvm.Value;
        }

        if (!nomeClasse && expressao.objeto.constructor === Variavel) {
            nomeClasse = this.pilhaVariaveisEscopo.obterValor((expressao.objeto as Variavel).simbolo.lexema)?.tipo;
        }

        // Acesso encadeado: infere nomeClasse a partir do AST quando não resolvida pelo escopo.
        if (!nomeClasse) {
            const tipoInferido = this.resolverTipoConstruto(expressao.objeto as ConstrutoInterface);
            if (tipoInferido) nomeClasse = tipoInferido;
        }

        const mapaIndices = this.indicesPropriedades.get(nomeClasse);
        const mapaTipos = this.tiposPropriedades.get(nomeClasse);
        const indice = mapaIndices?.get(expressao.nomePropriedade);
        const tipoProp = mapaTipos?.get(expressao.nomePropriedade);

        // Objeto em `qualquer`: campo escolhido pela classe real em tempo de execução.
        if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
            return this.obterPropriedadeQualquer(
                this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
                expressao.nomePropriedade
            );
        }

        if (indice === undefined || !tipoProp) {
            const mensagem = nomeClasse === 'qualquer'
                ? `Propriedade '${expressao.nomePropriedade}' não pode ser acessada em valor de tipo 'qualquer': o compilador não conhece a estrutura em tempo de compilação.`
                : `Propriedade '${expressao.nomePropriedade}' não encontrada na classe '${nomeClasse ?? 'desconhecida'}'.`;
            const erroPropriedade = new ErroCompilador(mensagem);
            erroPropriedade.linha = expressao.linha;
            erroPropriedade.tamanhoToken = expressao.nomePropriedade.length;
            throw erroPropriedade;
        }

        const tipoStruct = this.registroClasses.get(nomeClasse);
        const tipoLlvm = this.obterTipoLlvm(tipoProp);
        const gepPtr = this.montador.CreateInBoundsGEP(
            tipoStruct,
            objetoPtr,
            [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
            `${expressao.nomePropriedade}_ptr`
        );

        const campoEstrangeiro = this.lerCampoEstruturaEstrangeira(nomeClasse, expressao.nomePropriedade, gepPtr);
        if (campoEstrangeiro) return campoEstrangeiro;

        return this.montador.CreateLoad(tipoLlvm, gepPtr, expressao.nomePropriedade);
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
        const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
        const alvoBruto =
            expressaoTipada.entidadeChamada ??
            expressaoTipada.entidade ??
            expressaoTipada.variavel ??
            expressaoTipada.objeto;
        const indiceBruto = expressaoTipada.indice ?? expressaoTipada.índice;
        const valorBruto = expressaoTipada.valor;

        const alvoResolvido = alvoBruto?.aceitar ? await alvoBruto.aceitar(this) : alvoBruto;
        const indiceResolvido = indiceBruto?.aceitar ? await indiceBruto.aceitar(this) : indiceBruto;
        const valorResolvido = valorBruto?.aceitar ? await valorBruto.aceitar(this) : valorBruto;

        // Mesma inferência de tipo usada na leitura (visitarExpressaoAcessoIndiceVariavel):
        // um alvo bruto (ex.: campo de struct `qualquer` já carregado) não vem com tipo
        // anexado, então precisa ser encapsulado em VariavelEscopo para cair nos caminhos
        // de vetor/dicionário abaixo.
        let alvoParaIndiceEscrita: any = alvoResolvido;
        if (!(alvoResolvido instanceof VariavelEscopo) && ehValorLlvm(alvoResolvido)) {
            const tipoInferido = alvoBruto ? this.resolverTipoConstruto(alvoBruto as ConstrutoInterface) : null;
            if (tipoInferido && (tipoEhDicionario(tipoInferido) || tipoEhVetor(tipoInferido))) {
                alvoParaIndiceEscrita = new VariavelEscopo(alvoResolvido as llvm.Value, undefined, tipoInferido);
            }
        }

        // Caminho LLVM IR: escrita por chave texto em dicionário (literal {} ou campo `qualquer`).
        if (alvoParaIndiceEscrita instanceof VariavelEscopo && tipoEhDicionario(alvoParaIndiceEscrita.tipo)) {
            const dictPtr = this.resolverPonteiroDireto(alvoParaIndiceEscrita);
            const chavePtr = this.resolverPonteiroDireto(indiceResolvido);
            const valorPtr = this.embalarValorParaDicionario(valorResolvido);
            this.montador.CreateCall(this.funcaoDicionarioDefinir, [dictPtr, chavePtr, valorPtr]);
            return Promise.resolve(valorPtr);
        }

        // Caminho LLVM IR: escrita por índice em vetor com struct %Vetor.
        if (alvoParaIndiceEscrita instanceof VariavelEscopo && tipoEhVetor(alvoParaIndiceEscrita.tipo)) {
            const alvoResolvidoVetor = alvoParaIndiceEscrita;
            const tipoElementoStr = tipoElementoVetor(alvoResolvidoVetor.tipo);
            const tipoElemento = this.obterTipoLlvm(tipoElementoStr);

            // Resolve o índice como valor LLVM i32.
            const indiceValor = this.resolverIndiceVetorComoI32(indiceBruto, indiceResolvido, 'store');

            // Escreve via tempo de execução em vez de um GEP cru sobre o ponteiro de elementos
            // atual: `delegua_vetor_definir_indice` cresce (realoca) o vetor quando
            // `indiceValor` está além do tamanho atual, e devolve o endereço de destino
            // já válido. Sem isso, atribuição por índice além da capacidade (ex.: usar
            // `vetor[indice] = valor` para empilhar, como em PilhaEscoposExecucao no
            // MVP autointerpretador de `delegua-delegua`) escreve fora dos limites do
            // buffer alocado — corrompendo o heap silenciosamente em vez de crescer.
            const tamElemento = this.constTamElem(tipoElementoStr);
            const vetorPtr = this.ponteiroParaVetor(alvoResolvidoVetor);
            const gepElemento = this.montador.CreateCall(
                this.funcaoVetorDefinirIndice,
                [vetorPtr, indiceValor, tamElemento],
                'ptr_elem_store'
            );
            // Invalida o cache de ponteiro de elementos (mesma convenção de `.adicionar()`
            // em chamarMetodoVetor): uma realocação pode ter movido o buffer.
            this.cachePointerVetor.clear();

            // Resolve o valor a armazenar. Para elementos de instância de classe e vetores,
            // só carrega se a origem for AllocaInst/GEP (ptr* que aponta PARA o valor);
            // Argument/CallInst/LoadInst já SÃO o ponteiro direto.
            let valorFinal: llvm.Value;
            if (tipoElementoStr === 'qualquer') {
                // Vetor de `qualquer`: o elemento é um valor etiquetado (escalares em caixa).
                valorFinal = this.operandoComoQualquer(
                    valorResolvido as llvm.Value | VariavelEscopo,
                    this.resolverTipoConstruto(valorBruto as ConstrutoInterface)
                );
            } else if (
                ELEMENTOS_ESCALARES.has(tipoElementoStr) &&
                (valorResolvido instanceof VariavelEscopo || ehValorLlvm(valorResolvido))
            ) {
                valorFinal = this.escalarParaElemento(
                    valorResolvido as llvm.Value | VariavelEscopo,
                    this.resolverTipoConstruto(valorBruto as ConstrutoInterface),
                    tipoElementoStr
                );
            } else if (valorResolvido instanceof VariavelEscopo) {
                const construtorInstValor = valorResolvido.variavelLlvm?.constructor;
                const ehPonteiroDiretoUnico =
                    this.ehTipoObjeto(valorResolvido.tipo) || tipoEhVetor(valorResolvido.tipo);
                const origemPrecisaCarregar = ehPonteiroDiretoUnico
                    ? (construtorInstValor === llvm.AllocaInst || construtorInstValor === llvm.GlobalVariable) || construtorInstValor === llvm.GetElementPtrInst
                    : (construtorInstValor === llvm.AllocaInst || construtorInstValor === llvm.GlobalVariable) ||
                      construtorInstValor === llvm.GetElementPtrInst ||
                      construtorInstValor === llvm.Argument;
                valorFinal =
                    !tipoEhPonteiro(tipoElemento) || origemPrecisaCarregar
                        ? this.montador.CreateLoad(tipoElemento, valorResolvido.variavelLlvm, 'val_store')
                        : valorResolvido.variavelLlvm;
            } else {
                valorFinal = valorResolvido as llvm.Value;
            }

            // Converte o tipo do valor para o tipo do elemento do vetor, se necessário.
            const construtorTipoValor = valorFinal.getType()?.constructor;
            const construtorTipoElemento = tipoElemento?.constructor;
            if (construtorTipoValor !== construtorTipoElemento) {
                if (construtorTipoValor === llvm.Type && construtorTipoElemento === llvm.IntegerType) {
                    // double → inteiro (ex.: literal numérico em vetor de inteiros).
                    valorFinal = this.montador.CreateFPToSI(valorFinal, tipoElemento, 'val_fptosi');
                } else if (construtorTipoValor === llvm.IntegerType && construtorTipoElemento === llvm.Type) {
                    // inteiro → double (ex.: literal inteiro em vetor de números).
                    valorFinal = this.montador.CreateSIToFP(valorFinal, tipoElemento, 'val_sitofp');
                }
            } else {
                // Inteiros de larguras diferentes (`inteiro` num vetor de `longo`).
                valorFinal = this.coagirEscalar(valorFinal, tipoElemento, 'val_elem');
            }

            if (this.elementoVetorGerenciado(tipoElementoStr)) {
                // Vetor gerenciado: retém o novo elemento e libera o sobrescrito (buracos
                // criados por definir_indice já vêm zerados).
                this.emitirArcAtribuir(gepElemento, valorFinal);
            } else {
                this.montador.CreateStore(valorFinal, gepElemento);
            }
            return Promise.resolve(valorFinal);
        }

        // Caminho JS (interpretador).
        const alvoFinal = alvoResolvido instanceof VariavelEscopo ? alvoResolvido.variavelLlvm : alvoResolvido;

        if (Array.isArray(alvoFinal)) {
            alvoFinal[indiceResolvido] = valorResolvido;
            return Promise.resolve(valorResolvido);
        }

        // Alvo `qualquer` (ex.: parâmetro sem tipo): vetor ou dicionário, conforme a etiqueta
        // em tempo de execução (qualquer.ts).
        if (
            ehValorLlvm(alvoFinal) &&
            (indiceResolvido instanceof VariavelEscopo || ehValorLlvm(indiceResolvido)) &&
            (valorResolvido instanceof VariavelEscopo || ehValorLlvm(valorResolvido))
        ) {
            const valorQualquer = this.operandoComoQualquer(
                valorResolvido as llvm.Value | VariavelEscopo,
                this.resolverTipoConstruto(valorBruto as ConstrutoInterface)
            );
            this.definirIndiceQualquer(
                this.operandoComoQualquer(alvoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
                this.operandoComoQualquer(
                    indiceResolvido as llvm.Value | VariavelEscopo,
                    this.resolverTipoConstruto(indiceBruto as ConstrutoInterface)
                ),
                valorQualquer
            );
            return Promise.resolve(valorQualquer);
        }

        return Promise.resolve(valorResolvido);
    }

    async visitarExpressaoAtribuicaoPorIndicesMatriz(expressao: AtribuicaoPorIndicesMatriz): Promise<any> {
        const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
        const matrizBruta =
            expressaoTipada.entidadeChamada ??
            expressaoTipada.entidade ??
            expressaoTipada.variavel ??
            expressaoTipada.objeto;
        const indiceLinhaBruto = expressaoTipada.indicePrimario ?? expressaoTipada.indiceLinha ?? expressaoTipada.linha;
        const indiceColunaBruto =
            expressaoTipada.indiceSecundario ?? expressaoTipada.indiceColuna ?? expressaoTipada.coluna;
        const valorBruto = expressaoTipada.valor;

        const matrizResolvida = matrizBruta?.aceitar ? await matrizBruta.aceitar(this) : matrizBruta;
        const linhaResolvida = indiceLinhaBruto?.aceitar ? await indiceLinhaBruto.aceitar(this) : indiceLinhaBruto;
        const colunaResolvida = indiceColunaBruto?.aceitar ? await indiceColunaBruto.aceitar(this) : indiceColunaBruto;
        const valorResolvido = valorBruto?.aceitar ? await valorBruto.aceitar(this) : valorBruto;

        const matrizFinal = matrizResolvida instanceof VariavelEscopo ? matrizResolvida.variavelLlvm : matrizResolvida;

        if (Array.isArray(matrizFinal) && Array.isArray(matrizFinal[linhaResolvida])) {
            matrizFinal[linhaResolvida][colunaResolvida] = valorResolvido;
        }

        return Promise.resolve(valorResolvido);
    }

    async visitarExpressaoDefinirValor(expressao: DefinirValor): Promise<any> {
        const objetoResolvido = await expressao.objeto.aceitar(this);
        let objetoPtr: llvm.Value;
        let nomeClasse: string;

        if (objetoResolvido instanceof VariavelEscopo) {
            objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
            nomeClasse = objetoResolvido.tipo;
        } else {
            objetoPtr = objetoResolvido as llvm.Value;
        }

        if (!nomeClasse) {
            if (expressao.objeto.constructor === Variavel) {
                nomeClasse = this.pilhaVariaveisEscopo.obterValor((expressao.objeto as Variavel).simbolo.lexema)?.tipo;
            } else if (expressao.objeto.constructor === Isto) {
                nomeClasse = this.pilhaVariaveisEscopo.obterValor('isto')?.tipo;
            } else {
                // Acesso encadeado (ex.: `r.origem.x = 1`, com `origem` estrutura aninhada).
                const tipoInferido = this.resolverTipoConstruto(expressao.objeto as ConstrutoInterface);
                if (tipoInferido && tipoInferido !== 'qualquer') nomeClasse = tipoInferido;
            }
        }

        // Açúcar sintático: `obj.propriedade = valor` em um dicionário equivale a
        // `obj["propriedade"] = valor`.
        if (tipoEhDicionario(nomeClasse)) {
            const dictPtr = this.resolverPonteiroDireto(objetoResolvido);
            const chavePtr = this.montador.CreateGlobalStringPtr(expressao.nome.lexema, 'dict_chave', 0, this.modulo);
            const valorResolvido = await expressao.valor.aceitar(this);
            const valorPtr = this.embalarValorParaDicionario(valorResolvido);
            this.montador.CreateCall(this.funcaoDicionarioDefinir, [dictPtr, chavePtr, valorPtr]);
            return Promise.resolve();
        }

        const nomePropriedade = expressao.nome.lexema;
        const mapaIndices = this.indicesPropriedades.get(nomeClasse);
        const mapaTipos = this.tiposPropriedades.get(nomeClasse);
        const indice = mapaIndices?.get(nomePropriedade);
        const tipoProp = mapaTipos?.get(nomePropriedade);

        // Objeto em `qualquer`: campo escolhido pela classe real em tempo de execução.
        if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
            const objetoQualquer = this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer');
            const valorResolvido = await expressao.valor.aceitar(this);
            const valorQualquer = this.operandoComoQualquer(
                valorResolvido as llvm.Value | VariavelEscopo,
                this.resolverTipoConstruto(expressao.valor)
            );
            this.definirPropriedadeQualquer(objetoQualquer, nomePropriedade, valorQualquer);
            return Promise.resolve();
        }

        if (indice === undefined || !tipoProp) {
            const erroDefinirValor = new ErroCompilador(`Propriedade '${nomePropriedade}' não encontrada na classe '${nomeClasse}'.`);
            erroDefinirValor.linha = expressao.linha;
            erroDefinirValor.tamanhoToken = nomePropriedade.length;
            erroDefinirValor.arquivo = this.arquivoDeSimbolo(expressao.nome);
            throw erroDefinirValor;
        }

        const tipoStruct = this.registroClasses.get(nomeClasse);
        const gepPtr = this.montador.CreateInBoundsGEP(
            tipoStruct,
            objetoPtr,
            [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
            `${nomePropriedade}_ptr`
        );

        // Campo de estrutura estrangeira: converte para o tipo C do campo (byte, longo,
        // lógico, função via trampolim...).
        const valorCampoEstrangeiro = await this.valorParaCampoEstruturaEstrangeira(
            nomeClasse,
            nomePropriedade,
            expressao.valor,
            expressao.linha
        );
        if (valorCampoEstrangeiro) {
            this.montador.CreateStore(valorCampoEstrangeiro, gepPtr);
            return Promise.resolve();
        }

        this.tiparLiteralVetor(expressao.valor, tipoProp);
        const novoValor = await expressao.valor.aceitar(this);
        let novoValorLlvm: llvm.Value;
        const vetorTipado = this.vetorParaTipo(novoValor, this.resolverTipoConstruto(expressao.valor), tipoProp);
        const valorEhQualquer =
            this.resolverTipoConstruto(expressao.valor) === 'qualquer' &&
            (novoValor instanceof VariavelEscopo || ehValorLlvm(novoValor));
        if (vetorTipado) {
            novoValorLlvm = vetorTipado;
        } else if (tipoProp === 'qualquer' && (novoValor instanceof VariavelEscopo ? novoValor.variavelLlvm : ehValorLlvm(novoValor))) {
            // Campo `qualquer`: escalares vão numa caixa etiquetada.
            novoValorLlvm = this.operandoComoQualquer(
                novoValor as llvm.Value | VariavelEscopo,
                this.resolverTipoConstruto(expressao.valor)
            );
        } else if (valorEhQualquer) {
            // Valor `qualquer` (etiquetado): convertido para o tipo do campo pela etiqueta; campos
            // de ponteiro (texto, vetor, objeto, qualquer) guardam o próprio valor.
            const valorQualquer = this.operandoComoQualquer(novoValor as llvm.Value | VariavelEscopo, 'qualquer');
            const tipoCampoLlvm = this.obterTipoLlvm(tipoProp);
            novoValorLlvm =
                tipoProp === 'texto'
                    ? this.converterQualquerPara(valorQualquer, 'texto')
                    : tipoEhPonteiro(tipoCampoLlvm)
                      ? valorQualquer
                      : this.ajustarQualquerAoTipoLlvm(valorQualquer, tipoCampoLlvm);
        } else if (novoValor instanceof VariavelEscopo) {
            novoValorLlvm = this.carregarValorSeNecessario(novoValor, tipoProp, 'load_val');
        } else if (!ehValorLlvm(novoValor)) {
            // Dicionários, objetos JS e outros não-LLVM: ponteiro nulo como sentinela.
            novoValorLlvm = llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value;
        } else {
            novoValorLlvm = novoValor as llvm.Value;
        }

        // Coerce o valor ao tipo do campo para evitar stores de tamanho errado
        // (ex.: double 0.0 num campo inteiro escreve 8 bytes em vez de 4; i32 num campo
        // `longo` deixa os 4 bytes altos com lixo).
        if (novoValorLlvm && (tipoEhInteiroDelegua(tipoProp) || tipoProp === 'número' || tipoProp === 'numero')) {
            novoValorLlvm = this.coagirEscalar(novoValorLlvm, this.obterTipoLlvm(tipoProp), 'coerce_campo');
        }

        this.armazenarCampoArc(gepPtr, novoValorLlvm, tipoProp, nomeClasse, nomePropriedade);
        return Promise.resolve();
    }

    async visitarExpressaoDeleguaFuncao(expressao: FuncaoConstruto): Promise<any> {
        // Função anônima usada como valor (ver visitarExpressaoFuncaoConstruto).
        if (!this.montador || !this.modulo) return Promise.resolve(expressao);
        return this.criarValorFuncaoAnonima(expressao);
    }

    async visitarExpressaoDicionario(expressao: Dicionario): Promise<any> {
        const expressaoTipada = expressao as unknown as DicionarioDialeto;

        // Normaliza os dois formatos possíveis do AST em pares (chave, valor).
        const pares: Array<{ chaveBruta: ConstrutoInterface; valorBruto: ConstrutoInterface }> = [];
        if (Array.isArray(expressaoTipada.entradas)) {
            for (const entrada of expressaoTipada.entradas) {
                pares.push({ chaveBruta: entrada?.chave, valorBruto: entrada?.valor });
            }
        } else {
            const chaves = expressaoTipada.chaves || [];
            const valores = expressaoTipada.valores || [];
            const total = Math.min(chaves.length, valores.length);
            for (let indice = 0; indice < total; indice++) {
                pares.push({ chaveBruta: chaves[indice], valorBruto: valores[indice] });
            }
        }

        const dictPtr = this.montador.CreateCall(this.funcaoDicionarioCriar, [], 'dict_novo');

        for (const { chaveBruta, valorBruto } of pares) {
            const chaveResolvida = chaveBruta?.aceitar ? await chaveBruta.aceitar(this) : chaveBruta;
            const valorResolvido = valorBruto?.aceitar ? await valorBruto.aceitar(this) : valorBruto;

            const chavePtr = this.resolverPonteiroDireto(chaveResolvida);
            const valorPtr = this.embalarValorParaDicionario(valorResolvido);

            this.montador.CreateCall(this.funcaoDicionarioDefinir, [dictPtr, chavePtr, valorPtr]);
        }

        return Promise.resolve(dictPtr);
    }

    async visitarExpressaoAcessoIntervaloVariavel(_: AcessoIntervaloVariavel): Promise<any> {
        // Fatiamento (slicing) não tem geração de IR neste compilador.
        return Promise.resolve();
    }

    async visitarExpressaoAjuda(_: AjudaComoConstruto): Promise<any> {
        // Sistema de ajuda em tempo de execução não tem mapeamento em IR.
        return Promise.resolve();
    }

    async visitarExpressaoElvis(expressao: Elvis): Promise<any> {
        // Quando o montador não está em contexto de IR (testes isolados), fallback JS.
        if (!this.montador?.GetInsertBlock?.()) {
            const esq = await expressao.esquerda.aceitar(this);
            if (esq) return Promise.resolve(esq);
            return await expressao.direita.aceitar(this);
        }

        const funcaoAtual = this.montador.GetInsertBlock().getParent();

        // Avalia o lado esquerdo.
        const esquerdaResolvido = await expressao.esquerda.aceitar(this);
        const tipoEsq = this.resolverTipoConstruto(expressao.esquerda);
        const tipoLlvmEsq = this.obterTipoLlvm(tipoEsq);
        let valorEsquerdo: llvm.Value;
        if (esquerdaResolvido instanceof VariavelEscopo) {
            valorEsquerdo = this.montador.CreateLoad(tipoLlvmEsq, esquerdaResolvido.variavelLlvm, 'elvis_esq');
        } else {
            valorEsquerdo = esquerdaResolvido as llvm.Value;
        }

        const condicao = this.garantirCondicaoI1(valorEsquerdo);

        const blocoEsqVerdadeiro = llvm.BasicBlock.Create(this.contexto, 'elvis_esq_true', funcaoAtual);
        const blocoEsqNulo = llvm.BasicBlock.Create(this.contexto, 'elvis_esq_null', funcaoAtual);
        const blocoJuncao = llvm.BasicBlock.Create(this.contexto, 'elvis_juncao', funcaoAtual);

        this.montador.CreateCondBr(condicao, blocoEsqVerdadeiro, blocoEsqNulo);

        // Bloco esquerda verdadeira: usa valorEsquerdo diretamente.
        this.montador.SetInsertPoint(blocoEsqVerdadeiro);
        const bbEsqTrue = this.montador.GetInsertBlock();
        this.montador.CreateBr(blocoJuncao);

        // Bloco esquerda nula: avalia direita.
        this.montador.SetInsertPoint(blocoEsqNulo);
        const direitaRaw = await expressao.direita.aceitar(this);
        const tipoDir = this.resolverTipoConstruto(expressao.direita);
        const tipoLlvmDir = this.obterTipoLlvm(tipoDir);
        let valorDireito: llvm.Value;
        if (direitaRaw instanceof VariavelEscopo) {
            valorDireito = this.montador.CreateLoad(tipoLlvmDir, direitaRaw.variavelLlvm, 'elvis_dir');
        } else {
            valorDireito = direitaRaw as llvm.Value;
        }
        const bbEsqNull = this.montador.GetInsertBlock();
        this.montador.CreateBr(blocoJuncao);

        // Bloco de convergência: PHI entre os dois caminhos.
        this.montador.SetInsertPoint(blocoJuncao);
        const phi = this.montador.CreatePHI(tipoLlvmEsq, 2, 'elvis_res');
        phi.addIncoming(valorEsquerdo, bbEsqTrue);
        phi.addIncoming(valorDireito, bbEsqNull);

        return Promise.resolve(phi);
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
        // Função anônima usada como valor: objeto de função com as capturas (funcoes-valor.ts).
        // Quem precisa do construto (mapear, ordenar...) o verifica antes de visitar.
        if (!this.montador || !this.modulo) return Promise.resolve(expressao);
        return this.criarValorFuncaoAnonima(expressao);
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
        const listaDialeto = listaCompreensao as unknown as ListaCompreensaoDialeto;
        const origem: ConstrutoInterface | unknown[] =
            listaCompreensao.paraCada?.vetorOuDicionario ??
            listaDialeto.lista ??
            listaDialeto.iteravel ??
            [];
        const origemResolvida = 'aceitar' in origem && typeof origem.aceitar === 'function' ? await origem.aceitar(this) : origem;

        const resultado: any[] = [];
        if (Array.isArray(origemResolvida)) {
            for (const item of origemResolvida) {
                const expressaoRetorno = listaCompreensao.expressaoRetorno ?? listaDialeto.expressao;
                if (expressaoRetorno?.aceitar) {
                    resultado.push(await expressaoRetorno.aceitar(this));
                } else {
                    resultado.push(item);
                }
            }
        }

        return Promise.resolve(resultado);
    }

    async visitarExpressaoLogica(expressao: Logico): Promise<any> {
        this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
        const esquerda = await expressao.esquerda.aceitar(this);
        const tipoEsquerda = this.resolverTipoConstruto(expressao.esquerda);
        const esquerdaRes = this.resolverOperando(esquerda, tipoEsquerda);
        const esquerdaI1 = this.garantirCondicaoI1(esquerdaRes.valor);

        if (expressao.operador.tipo !== 'OU' && expressao.operador.tipo !== 'E') {
            return Promise.resolve(esquerda);
        }

        // Curto-circuito real via branch: o operando direito só é avaliado quando
        // necessário. Essencial para padrões como `indice < tamanho e vetor[indice] == x`,
        // onde avaliar o lado direito incondicionalmente causaria acesso fora dos limites.
        const funcaoAtual = this.montador.GetInsertBlock().getParent();
        const blocoAvaliaDireita = llvm.BasicBlock.Create(this.contexto, 'logico_avalia_direita', funcaoAtual);
        const blocoApos = llvm.BasicBlock.Create(this.contexto, 'logico_apos', funcaoAtual);
        const resultadoAlloca = this.criarAllocaNoBlocoEntrada(llvm.Type.getInt1Ty(this.contexto), 'logico_resultado');

        this.montador.CreateStore(esquerdaI1, resultadoAlloca);
        if (expressao.operador.tipo === 'OU') {
            this.montador.CreateCondBr(esquerdaI1, blocoApos, blocoAvaliaDireita);
        } else {
            this.montador.CreateCondBr(esquerdaI1, blocoAvaliaDireita, blocoApos);
        }

        this.montador.SetInsertPoint(blocoAvaliaDireita);
        const direita = await expressao.direita.aceitar(this);
        const tipoDireita = this.resolverTipoConstruto(expressao.direita);
        const direitaRes = this.resolverOperando(direita, tipoDireita);
        const direitaI1 = this.garantirCondicaoI1(direitaRes.valor);
        this.montador.CreateStore(direitaI1, resultadoAlloca);
        if (!this.montador.GetInsertBlock().getTerminator()) {
            this.montador.CreateBr(blocoApos);
        }

        this.montador.SetInsertPoint(blocoApos);
        return Promise.resolve(this.montador.CreateLoad(llvm.Type.getInt1Ty(this.contexto), resultadoAlloca, 'logico_tmp'));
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
        const linhaRetorna = declaracao.linha ?? 0;
        this.definirLocalizacaoDebug(linhaRetorna, 0);
        if (!declaracao.valor) {
            // `retorna` sem valor devolve o valor nulo do tipo de retorno da função LLVM: uma
            // função sem tipo declarado (ou 'nulo'/'qualquer') é compilada com retorno ptr.
            const tipoRetornoLlvm = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
            if (!tipoRetornoLlvm || tipoRetornoLlvm.isVoidTy()) {
                await this.emitirRetorno(undefined, false);
            } else {
                await this.emitirRetorno(llvm.Constant.getNullValue(tipoRetornoLlvm) as unknown as llvm.Value, false);
            }
            return Promise.resolve();
        }

        // `retorna [1, 2]` numa função `: inteiro[]`: o literal assume o tipo de elemento
        // declarado (mesma regra de `var v: inteiro[] = [...]`), senão os elementos seriam
        // gravados como double e lidos como i32.
        this.tiparLiteralVetor(declaracao.valor, this.tipoRetornoFuncaoAtual ?? undefined);

        let valorResolvido = await declaracao.valor.aceitar(this);
        valorResolvido =
            this.vetorParaTipo(
                valorResolvido,
                this.resolverTipoConstruto(declaracao.valor),
                this.tipoRetornoFuncaoAtual ?? undefined
            ) ?? valorResolvido;

        if (valorResolvido instanceof VariavelEscopo) {
            const tipoRetorno = declaracao.valor.tipo || valorResolvido.tipo || 'número';
            // Instâncias de classe e vetores: o ptr já é o valor final (ponteiro direto no heap).
            if (this.ehTipoObjeto(valorResolvido.tipo) || tipoEhVetor(valorResolvido.tipo)) {
                const ptrRetorno = this.ehTipoObjeto(valorResolvido.tipo)
                    ? this.carregarPtrClasseSePreciso(valorResolvido)
                    : this.ponteiroParaVetor(valorResolvido);
                await this.emitirRetorno(ptrRetorno, true);
                return Promise.resolve();
            }
            if (tipoEhPonteiro(valorResolvido.variavelLlvm.getType())) {
                // Carrega com o tipo real do slot (o do AST pode ser só o palpite do avaliador,
                // ex.: `inteiro` para uma variável criada como `qualquer`).
                const slotRetorno = valorResolvido.variavelLlvm;
                const tipoLlvmRetorno =
                    slotRetorno.constructor === llvm.AllocaInst
                        ? (slotRetorno as llvm.AllocaInst).getAllocatedType()
                        : slotRetorno.constructor === llvm.GlobalVariable
                          ? (slotRetorno as llvm.GlobalVariable).getValueType()
                          : this.obterTipoLlvm(valorResolvido.tipo || tipoRetorno);
                const valorCarregado = this.montador.CreateLoad(
                    tipoLlvmRetorno,
                    valorResolvido.variavelLlvm,
                    'load_retorno'
                );
                // Variável `qualquer` numa função tipada (ou o inverso): converte (qualquer.ts).
                const tipoRetornoFuncaoVariavel = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
                const valorRetorno =
                    tipoRetornoFuncaoVariavel && !tipoRetornoFuncaoVariavel.isVoidTy()
                        ? this.ajustarQualquerAoTipoLlvm(valorCarregado, tipoRetornoFuncaoVariavel)
                        : valorCarregado;
                await this.emitirRetorno(valorRetorno, true);
            } else {
                const tipoRetornoFuncaoVariavel = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
                const valorRetorno =
                    tipoRetornoFuncaoVariavel && !tipoRetornoFuncaoVariavel.isVoidTy()
                        ? this.ajustarQualquerAoTipoLlvm(valorResolvido.variavelLlvm, tipoRetornoFuncaoVariavel)
                        : valorResolvido.variavelLlvm;
                await this.emitirRetorno(valorRetorno, true);
            }
            return Promise.resolve();
        }

        let valorFinal = valorResolvido as llvm.Value;

        // Conversões de tipo quando a função foi compilada via compilarLambda e tem tipo de retorno esperado.
        if (this.tipoRetornoFuncaoAtual === 'inteiro') {
            const operadorLexema = declaracao.valor instanceof Binario ? declaracao.valor.operador?.lexema : undefined;
            const opComparacao = ['==', '!=', '<', '<=', '>', '>='].includes(operadorLexema ?? '');

            if (opComparacao) {
                // Comparação produz i1 → ZExt para i32
                valorFinal = this.montador.CreateZExt(valorFinal, this.montador.getInt32Ty(), 'bool_para_int_ret');
            } else if ((declaracao.valor?.tipo ?? '') === 'número') {
                // Literal/expressão número (double) → FPToSI para i32
                valorFinal = this.montador.CreateFPToSI(valorFinal, this.montador.getInt32Ty(), 'double_para_int_ret');
            }
        }

        if (typeof (valorFinal as any)?.getType !== 'function') {
            const erroRetorno = new ErroCompilador(
                `Expressão de retorno não suportada pelo compilador (${(declaracao.valor as any)?.constructor?.name ?? 'desconhecida'}).`
            );
            erroRetorno.linha = declaracao.linha;
            throw erroRetorno;
        }

        // `qualquer` × escalar entre o valor e o tipo de retorno da função (ex.: `retorna (a + b) / 2`
        // com parâmetros sem tipo numa função que o avaliador tipou como `número`).
        const tipoRetornoLlvmFuncao = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
        if (tipoRetornoLlvmFuncao && !tipoRetornoLlvmFuncao.isVoidTy()) {
            valorFinal = this.ajustarQualquerAoTipoLlvm(valorFinal, tipoRetornoLlvmFuncao);
        }

        // Retorno entregue com +1: retém (o slot local de origem, se houver, é liberado antes do `ret`).
        await this.emitirRetorno(valorFinal, true);
        return Promise.resolve();
    }

    async visitarExpressaoSeparador(_: Separador): Promise<any> {
        return Promise.resolve();
    }

    /**
     * Tipo de `condicao ? a : b`: o dos dois ramos, se for o mesmo; o numérico prevalente; o
     * ancestral comum de duas classes; o do outro ramo, se um é `nulo` e o outro, ponteiro. Nos
     * demais casos, `qualquer`.
     */
    tipoTernario(expressao: SeTernario): string {
        const tipoSe = this.resolverTipoConstruto(expressao.expressaoSe) ?? 'qualquer';
        const tipoSenao = this.resolverTipoConstruto(expressao.expressaoSenao) ?? 'qualquer';
        if (tipoSe === tipoSenao) return tipoSe === 'nulo' ? 'qualquer' : tipoSe;

        const numericos = ['inteiro', 'longo', 'número', 'numero'];
        if (numericos.includes(tipoSe) && numericos.includes(tipoSenao)) {
            return definirTipoPrevalente(
                tipoSe === 'numero' ? 'número' : tipoSe,
                tipoSenao === 'numero' ? 'número' : tipoSenao
            );
        }

        const ehPonteiro = (tipo: string) =>
            tipo === 'texto' || tipoEhVetor(tipo) || tipoEhDicionario(tipo) || this.ehTipoObjeto(tipo);
        if (tipoSe === 'nulo' && ehPonteiro(tipoSenao)) return tipoSenao;
        if (tipoSenao === 'nulo' && ehPonteiro(tipoSe)) return tipoSe;

        // Um literal de vetor segue o tipo dos elementos do outro ramo (ex.: `c ? nomes : []`).
        if (tipoEhVetor(tipoSe) && tipoEhVetor(tipoSenao)) {
            if (expressao.expressaoSenao instanceof Vetor && expressao.expressaoSenao.valores.length === 0) return tipoSe;
            if (expressao.expressaoSe instanceof Vetor && expressao.expressaoSe.valores.length === 0) return tipoSenao;
        }

        if (this.ehTipoObjeto(tipoSe) && this.ehTipoObjeto(tipoSenao)) {
            const ancestrais: string[] = [];
            for (let atual: string | undefined = tipoSe; atual; atual = this.superClasses.get(atual)) ancestrais.push(atual);
            for (let atual: string | undefined = tipoSenao; atual; atual = this.superClasses.get(atual)) {
                if (ancestrais.includes(atual)) return atual;
            }
        }
        return 'qualquer';
    }

    /** Valor de um ramo do ternário, no tipo do resultado. Indefinido se o ramo não tem valor. */
    protected async avaliarRamoTernario(ramo: ConstrutoInterface, tipoResultado: string): Promise<llvm.Value | undefined> {
        this.tiparLiteralVetor(ramo, tipoResultado);
        const resolvido = await ramo.aceitar(this);
        const tipoRamo = this.tipoValorCarregado(resolvido, this.resolverTipoConstruto(ramo));

        if (!(resolvido instanceof VariavelEscopo)) {
            if (typeof (resolvido as any)?.getType !== 'function') {
                const erroRamo = new ErroCompilador(
                    `Expressão não suportada em um ramo do ternário (${(ramo as any)?.constructor?.name ?? 'desconhecida'}).`
                );
                erroRamo.linha = ramo.linha;
                throw erroRamo;
            }
            if ((resolvido as llvm.Value).getType().isVoidTy?.()) return undefined;
        }

        if (tipoResultado === 'qualquer') return this.operandoComoQualquer(resolvido, tipoRamo);
        const valor =
            resolvido instanceof VariavelEscopo && tipoEhVetor(tipoResultado) && tipoEhVetor(tipoRamo)
                ? this.ponteiroParaVetor(resolvido)
                : this.resolverOperando(resolvido, tipoRamo).valor;
        return this.ajustarQualquerAoTipoLlvm(valor, this.obterTipoValorTernario(tipoResultado));
    }

    /** Tipo LLVM do valor (já carregado) do ternário: vetores e instâncias são ponteiros. */
    protected obterTipoValorTernario(tipo: string): llvm.Type {
        return tipoEhVetor(tipo) || tipoEhDicionario(tipo) || this.ehTipoObjeto(tipo)
            ? this.montador.getPtrTy()
            : this.obterTipoLlvm(tipo);
    }

    async visitarExpressaoSeTernario(expressao: SeTernario): Promise<any> {
        this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
        const tipo = this.tipoTernario(expressao);
        // Quem consulta o tipo no AST precisa do mesmo tipo com que o valor é gerado.
        expressao.tipo = tipo as any;

        const condicaoResolvida = await expressao.condicao.aceitar(this);
        const condicao = this.carregarCondicao(condicaoResolvida, expressao.condicao.tipo, 'ternary_cond');

        // Só o ramo escolhido é avaliado.
        const funcaoAtual = this.montador.GetInsertBlock().getParent();
        const blocoSe = llvm.BasicBlock.Create(this.contexto, 'ternario_se', funcaoAtual);
        const blocoSenao = llvm.BasicBlock.Create(this.contexto, 'ternario_senao', funcaoAtual);
        const blocoApos = llvm.BasicBlock.Create(this.contexto, 'ternario_apos', funcaoAtual);
        this.montador.CreateCondBr(condicao, blocoSe, blocoSenao);

        const semValor = tipo === 'vazio';
        const tipoLlvm = semValor ? undefined : this.obterTipoValorTernario(tipo);
        const resultado = semValor ? undefined : this.criarAllocaNoBlocoEntrada(tipoLlvm, 'ternario_resultado');

        for (const [bloco, ramo] of [
            [blocoSe, expressao.expressaoSe],
            [blocoSenao, expressao.expressaoSenao],
        ] as [llvm.BasicBlock, ConstrutoInterface][]) {
            this.montador.SetInsertPoint(bloco);
            if (semValor) {
                await ramo.aceitar(this);
            } else {
                const valor = await this.avaliarRamoTernario(ramo, tipo);
                this.montador.CreateStore(
                    valor ?? (llvm.Constant.getNullValue(tipoLlvm) as unknown as llvm.Value),
                    resultado
                );
            }
            this.montador.CreateBr(blocoApos);
        }

        this.montador.SetInsertPoint(blocoApos);
        if (semValor) return Promise.resolve();
        return Promise.resolve(this.montador.CreateLoad(tipoLlvm, resultado, 'ternario_valor'));
    }

    async visitarExpressaoSuper(expressao: Super): Promise<any> {
        // `super` retorna o ponteiro `isto` atual, mas tipado como a superclasse.
        // Isso permite que `super.metodo()` despache para `SuperClasse_metodo`.
        let istoEscopo: VariavelEscopo;
        try {
            istoEscopo = this.pilhaVariaveisEscopo.obterValor('isto');
        } catch {
            return Promise.resolve(null);
        }
        if (!istoEscopo) return Promise.resolve(null);

        // O nome da superclasse pode vir do nó AST (superclasse) ou do mapa de herança.
        const nomeSuperClasse: string = expressao.superclasse ?? this.superClasses.get(istoEscopo.tipo) ?? null;

        if (!nomeSuperClasse) return Promise.resolve(istoEscopo);

        return Promise.resolve(new VariavelEscopo(istoEscopo.variavelLlvm, undefined, nomeSuperClasse));
    }

    // Assíncrona (a interface é síncrona) porque a saída pode executar blocos `finalmente`.
    async visitarExpressaoSustar(declaracao?: Sustar): Promise<any> {
        if (this.montador && this.pilhaBlocosLoop.length > 0) {
            const { blocoSaida, tentesAtivos } = this.pilhaBlocosLoop[this.pilhaBlocosLoop.length - 1];
            if (await this.emitirSaidaDeTentes(tentesAtivos ?? 0)) this.montador.CreateBr(blocoSaida);
            // Cria bloco morto para absorver instruções subsequentes no mesmo bloco (nunca alcançado).
            const funcaoAtual = this.montador.GetInsertBlock().getParent();
            const blocoMorto = llvm.BasicBlock.Create(this.contexto, 'sustar_morto', funcaoAtual);
            this.montador.SetInsertPoint(blocoMorto);
        }
    }

    async visitarExpressaoTupla(expressao: Tupla): Promise<any> {
        const expressaoTipada = expressao as unknown as TuplaDialeto;
        const itens = expressaoTipada.valores || expressaoTipada.elementos || [];
        const tuplaResolvida: any[] = [];

        for (const item of itens) {
            if (item?.aceitar) {
                tuplaResolvida.push(await item.aceitar(this));
            } else {
                tuplaResolvida.push(item);
            }
        }

        return Promise.resolve(tuplaResolvida);
    }

    async visitarExpressaoTuplaN(_: TuplaN): Promise<any> {
        // Tuplas sem limite de tamanho não têm geração de IR neste compilador.
        return Promise.resolve();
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
        if (alvo && tipoInferido === 'qualquer') {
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
        this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
        const operandoResolvido = await expressao.operando.aceitar(this);

        const tipoDoOperando = this.tipoValorCarregado(operandoResolvido, expressao.operando.tipo);
        let valor: llvm.Value;
        if (operandoResolvido instanceof VariavelEscopo) {
            if (tipoEhPonteiro(operandoResolvido.variavelLlvm.getType())) {
                const tipoOperando = this.obterTipoLlvm(tipoDoOperando);
                valor = this.montador.CreateLoad(tipoOperando, operandoResolvido.variavelLlvm, 'load_unary');
            } else {
                valor = operandoResolvido.variavelLlvm;
            }
        } else {
            valor = operandoResolvido;
        }

        switch (expressao.operador.tipo) {
            case 'SUBTRACAO':
                // `-x` com `x: qualquer`: o tipo numérico só se sabe em tempo de execução.
                if (tipoEhPonteiro(valor.getType())) {
                    const ptr = this.montador.getPtrTy();
                    return Promise.resolve(
                        this.montador.CreateCall(this.obterFuncaoRuntime('delegua_qualquer_negar', ptr, [ptr]), [valor], 'qualquer_negado')
                    );
                }
                if (tipoDoOperando === 'inteiro') {
                    return Promise.resolve(this.montador.CreateNeg(valor));
                } else {
                    return Promise.resolve(this.montador.CreateFNeg(valor));
                }

            case 'INCREMENTAR':
                let novoValor: llvm.Value;
                if (tipoDoOperando === 'inteiro') {
                    const um = ConstantInt.get(this.contexto, new APInt(32, 1));
                    novoValor = this.montador.CreateNSWAdd(valor, um, 'inc');
                } else {
                    const um = ConstantFP.get(this.montador.getDoubleTy(), new APFloat(1.0));
                    novoValor = this.montador.CreateFAdd(valor, um, 'inc');
                }

                if (operandoResolvido instanceof VariavelEscopo) {
                    this.montador.CreateStore(novoValor, operandoResolvido.variavelLlvm);
                }

                return Promise.resolve(novoValor);

            case 'DECREMENTAR':
                let valorDecrementado: llvm.Value;
                if (tipoDoOperando === 'inteiro') {
                    const um = ConstantInt.get(this.contexto, new APInt(32, 1));
                    valorDecrementado = this.montador.CreateNSWSub(valor, um, 'dec');
                } else {
                    const um = ConstantFP.get(this.montador.getDoubleTy(), new APFloat(1.0));
                    valorDecrementado = this.montador.CreateFSub(valor, um, 'dec');
                }

                if (operandoResolvido instanceof VariavelEscopo) {
                    this.montador.CreateStore(valorDecrementado, operandoResolvido.variavelLlvm);
                }

                return Promise.resolve(valorDecrementado);

            case 'BIT_NOT':
                return Promise.resolve(this.montador.CreateNot(valor));

            case 'NAO':
            case 'NEGACAO':
                return Promise.resolve(this.montador.CreateNot(this.garantirCondicaoI1(valor), 'nao_tmp'));

            default: {
                const erroUnario = new ErroCompilador(`Operador unário ${expressao.operador.tipo} não implementado.`);
                erroUnario.linha = expressao.linha;
                throw erroUnario;
            }
        }
    }

    async visitarExpressaoVetor(expressao: Vetor): Promise<any> {
        // Filtra Separadores (vírgulas) que o parser inclui entre os elementos.
        const valores = (expressao.valores || []).filter((v) => v.constructor !== Separador);

        // Sem contexto LLVM: retorna array JS (caminho do interpretador).
        if (!this.tipoEstruturaVetor) {
            const valoresResolvidos: any[] = [];
            for (const valor of valores) {
                valoresResolvidos.push(valor?.aceitar ? await valor.aceitar(this) : valor);
            }
            return Promise.resolve(valoresResolvidos);
        }

        const tamanho = valores.length;

        // Pré-resolve o primeiro elemento para detectar o tipo real dos elementos.
        // O parser usa 'inteiro[]' como padrão para vetores sem tipo explícito, mas os
        // valores reais podem ser ptrs (texto, objetos), exigindo stride de 8 bytes.
        let primeiroPreResolvido: any = tamanho > 0 ? await valores[0].aceitar(this) : null;
        let tipoElementoStr = tipoElementoVetor(
            expressao.tipo ?? (tamanho > 0 ? this.resolverTipoConstruto(valores[0]) : 'inteiro')
        );
        if (tipoElementoStr === 'inteiro' && primeiroPreResolvido !== null) {
            if (primeiroPreResolvido instanceof VariavelEscopo) {
                const tp = primeiroPreResolvido.tipo;
                if (tp && tp !== 'inteiro' && tp !== 'qualquer' && !tipoEhVetor(tp)) {
                    tipoElementoStr = tp;
                }
            } else if (ehValorLlvm(primeiroPreResolvido) &&
                       tipoEhPonteiro((primeiroPreResolvido as llvm.Value).getType())) {
                tipoElementoStr = 'texto';
            }
        }
        // Algum elemento `qualquer`, ou elementos de tipos diferentes (ex.: `["seno", [0.5], 0.4]`):
        // o vetor guarda valores etiquetados (qualquer.ts).
        let elementosQualquer = this.elementosVetorSaoQualquer(valores);
        if (elementosQualquer) tipoElementoStr = 'qualquer';
        // Tipo de elemento `qualquer` por outra via (ex.: tipo do literal no AST): elementos
        // sempre etiquetados, nunca escalares crus num vetor gerenciado.
        if (tipoElementoStr === 'qualquer') elementosQualquer = true;
        const tipoElemento = this.obterTipoLlvm(tipoElementoStr);

        // Aloca Vetor no heap via delegua_vetor_criar (com capacidade e crescimento geométrico).
        const vetorHeap = this.montador.CreateCall(
            this.funcaoVetorCriar,
            this.argumentosVetorCriar(tamanho, tipoElementoStr),
            'vetor'
        );

        // Inicializa cada posição com seu valor.
        if (tamanho > 0) {
            const idx0 = ConstantInt.get(this.contexto, new APInt(32, 0));
            const gepCampoPtr = this.montador.CreateInBoundsGEP(
                this.tipoEstruturaVetor,
                vetorHeap,
                [idx0, idx0],
                'ptr_campo_ptr'
            );
            const ptrHeap = this.montador.CreateLoad(this.montador.getPtrTy(), gepCampoPtr, 'arr_heap');

            for (let i = 0; i < tamanho; i++) {
                const bruto: any = i === 0 ? primeiroPreResolvido : await valores[i].aceitar(this);
                let valorElem: llvm.Value;

                if (elementosQualquer && (bruto instanceof VariavelEscopo || ehValorLlvm(bruto))) {
                    valorElem = this.operandoComoQualquer(bruto, this.resolverTipoConstruto(valores[i]));
                } else if (bruto instanceof VariavelEscopo) {
                    valorElem = this.carregarValorSeNecessario(bruto, tipoElementoStr, 'load_elem');
                } else if (ehValorLlvm(bruto)) {
                    valorElem = bruto as llvm.Value;
                    // Converte double → i32 quando o tipo do vetor é inteiro.
                    const construtorTipoBruto = valorElem.getType()?.constructor;
                    if (tipoEhInteiroDelegua(tipoElementoStr) && construtorTipoBruto === llvm.Type) {
                        valorElem = this.montador.CreateFPToSI(valorElem, tipoElemento, 'elem_to_int');
                    } else if (tipoElementoStr === 'número' && construtorTipoBruto === llvm.IntegerType) {
                        valorElem = this.montador.CreateSIToFP(valorElem, tipoElemento, 'elem_to_double');
                    } else {
                        // Inteiros de larguras diferentes (`inteiro` num vetor de `longo`).
                        valorElem = this.coagirEscalar(valorElem, tipoElemento, 'elem');
                    }
                } else {
                    // Primitivo JS (número sem tipo): cria constante LLVM diretamente.
                    const n = Number(bruto) || 0;
                    if (tipoElementoStr === 'inteiro') {
                        valorElem = ConstantInt.get(this.contexto, new APInt(32, n));
                    } else if (tipoElementoStr === 'longo') {
                        valorElem = ConstantInt.get(this.contexto, new APInt(64, n));
                    } else {
                        valorElem = ConstantFP.get(tipoElemento, new APFloat(n));
                    }
                }

                const gepElem = this.montador.CreateInBoundsGEP(
                    tipoElemento,
                    ptrHeap,
                    [ConstantInt.get(this.contexto, new APInt(32, i))],
                    `ptr_arr_${i}`
                );
                if (this.elementoVetorGerenciado(tipoElementoStr)) {
                    // Vetor gerenciado guarda ponteiros: um escalar vai numa caixa etiquetada.
                    if (!tipoEhPonteiro(valorElem.getType()) && valorElem.getType()?.constructor !== llvm.StructType) {
                        valorElem = this.embalarComoQualquer(valorElem);
                    }
                    // O vetor é dono de cada elemento (o buffer vem zerado de delegua_vetor_criar).
                    this.emitirArcAtribuir(gepElem, valorElem);
                } else {
                    this.montador.CreateStore(valorElem, gepElem);
                }
            }
        }

        return Promise.resolve(vetorHeap);
    }

    protected async visitarCorpoFuncao(
        funcaoConstruto: FuncaoConstruto,
        objetoLlvmFuncao: llvm.Function,
        parametrosDebug?: Array<{ arg: llvm.Value; nome: string; tipo: string; argNo: number; linha: number }>
    ) {
        const blocoEscopo = llvm.BasicBlock.Create(this.contexto, 'entry', objetoLlvmFuncao);
        this.montador.SetInsertPoint(blocoEscopo);
        this.iniciarQuadroArc();
        // Emite alloca + store + llvm.dbg.declare para cada parâmetro formal.
        // A alloca substitui a referência direta ao argumento LLVM no escopo de variáveis,
        // permitindo ao LLDB/CodeLLDB inspecionar parâmetros nas janelas de variáveis e watch.
        if (parametrosDebug && this.construtorDebug) {
            const escopo = this.pilhaVariaveisEscopo.topoDaPilha();
            for (const param of parametrosDebug) {
                // Tipos ptr (texto, vetor, classe, qualquer) usam a convenção "caller passa
                // a própria alloca como ptr*". O parâmetro já RECEBE essa alloca (um ptr).
                // Criar outra alloca e armazenar o ptr nela introduziria dupla indireção:
                //   alloca_param → alloca_caller → char* (ou struct)
                // mas carregarValorSeNecessario / carregarArgumentoTexto só fazem UM load,
                // retornando alloca_caller como se fosse o valor final → lixo ou segfault.
                // Para escalares (i32, i64, double, i1) o arg já é o valor direto; a alloca
                // é correta pois adiciona exatamente um nível de indireção.
                if (tipoEhPonteiro(param.arg.getType())) continue;
                const tipoLlvm = this.obterTipoLlvm(param.tipo);
                const aloc = this.montador.CreateAlloca(tipoLlvm, null, `${param.nome}_param`);
                this.montador.CreateStore(param.arg, aloc);
                this.emitirDeclaracaoParametroDebug(aloc, param.nome, param.tipo, param.linha, param.argNo);
                const varEscopo = escopo.get(param.nome);
                if (varEscopo) {
                    varEscopo.variavelLlvm = aloc;
                }
            }
        }
        // Variáveis capturadas por funções anônimas do corpo (funcoes-valor.ts).
        this.iniciarCapturasCorpo(funcaoConstruto.corpo);
        const pilhaTentesAnterior = this.pilhaTentes;
        this.pilhaTentes = [];
        try {
            for (const construtoInstrucao of funcaoConstruto.corpo) {
                await construtoInstrucao.aceitar(this);
            }
        } finally {
            this.pilhaTentes = pilhaTentesAnterior;
            this.encerrarCapturasCorpo();
        }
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

    /**
     * Determina o próximo bloco na estrutura de escolha.
     */
    protected obterProximoBloco(
        indiceCasoAtual: number,
        blocosCasos: llvm.BasicBlock[],
        blocoPadrao: llvm.BasicBlock | null,
        blocoApos: llvm.BasicBlock
    ): llvm.BasicBlock {
        const proximoIndiceCaso = indiceCasoAtual + 1;
        if (proximoIndiceCaso < blocosCasos.length) {
            return blocosCasos[proximoIndiceCaso];
        }
        return blocoPadrao || blocoApos;
    }

    /**
     * Constrói a comparação OR de todas as condições de um caso.
     * Retorna um llvm.Value booleano que é true se qualquer condição for satisfeita.
     */
    protected async construirComparacaoCaso(
        valorEscolha: llvm.Value,
        tipoEscolha: string,
        condicoes: ConstrutoInterface[]
    ): Promise<llvm.Value> {
        let comparacaoFinal: llvm.Value = null;

        for (const condicao of condicoes) {
            const valorCaso: llvm.Value = await condicao.aceitar(this);
            const tipoCaso = this.resolverTipoConstruto(condicao);

            const operandoEscolhaResolvido: OperandoInterface = this.resolverOperando(valorEscolha, tipoEscolha);
            const operandoCasoResolvido: OperandoInterface = this.resolverOperando(valorCaso, tipoCaso);

            const comparacao = await this.resolverIgualdade(operandoEscolhaResolvido, operandoCasoResolvido);

            if (comparacaoFinal === null) {
                comparacaoFinal = comparacao;
            } else {
                comparacaoFinal = this.montador.CreateOr(comparacaoFinal, comparacao, this.NOMES_BLOCOS.CASO_OU);
            }
        }

        return comparacaoFinal;
    }

    /**
     * Cria todos os blocos básicos necessários para a estrutura de escolha.
     */
    protected criarBlocosCasosEscolha(
        declaracao: Escolha,
        funcaoAtual: llvm.Function
    ): {
        blocosCasos: llvm.BasicBlock[];
        blocoPadrao: llvm.BasicBlock | null;
        blocoApos: llvm.BasicBlock;
    } {
        const blocoApos = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_APOS, funcaoAtual);

        const blocosCasos: llvm.BasicBlock[] = [];
        for (let indiceCaso = 0; indiceCaso < declaracao.caminhos.length; indiceCaso++) {
            const blocoCaso = llvm.BasicBlock.Create(
                this.contexto,
                `${this.NOMES_BLOCOS.ESCOLHA_CASO}_${indiceCaso}`,
                funcaoAtual
            );
            blocosCasos.push(blocoCaso);
        }

        let blocoPadrao: llvm.BasicBlock | null = null;
        if (declaracao.caminhoPadrao) {
            blocoPadrao = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_PADRAO, funcaoAtual);
        }

        return { blocosCasos, blocoPadrao, blocoApos };
    }

    /**
     * Cria a função LLVM (só a assinatura) e a registra no escopo atual. O compilador declara
     * assim todas as funções do nível superior antes de compilar classes e corpos, para que
     * métodos e funções chamem funções declaradas mais adiante no código (ou em outro arquivo).
     */
    protected declararPrototipoFuncao(declaracao: FuncaoDeclaracao): llvm.Function {
        const existente = this.prototiposFuncoes.get(declaracao);
        if (existente) return existente;

        const tipoRetorno = this.obterTipoLlvm(declaracao.funcao.tipo);
        const tiposParametros: llvm.Type[] = [];
        for (const parametro of declaracao.funcao.parametros) {
            // Vetores são passados por ponteiro (ptr para o %Vetor), como nos métodos de classe;
            // quem chama já passa o ponteiro.
            const tipoParametroLlvm = tipoEhVetor(parametro.tipoDado)
                ? this.montador.getPtrTy()
                : this.obterTipoLlvm(parametro.tipoDado);
            tiposParametros.push(tipoParametroLlvm);
        }

        const objetoLlvmFuncao = llvm.Function.Create(
            llvm.FunctionType.get(tipoRetorno, tiposParametros, false),
            llvm.Function.LinkageTypes.ExternalLinkage,
            declaracao.simbolo.lexema,
            this.modulo
        );
        this.registrarFuncaoDeleguaArc(objetoLlvmFuncao, declaracao.simbolo.lexema, declaracao.funcao.tipo);
        // Atributos de otimização para funções do usuário.
        objetoLlvmFuncao.addFnAttr(llvm.Attribute.get(this.contexto, llvm.Attribute.AttrKind.NoUnwind));

        this.pilhaVariaveisEscopo
            .topoDaPilha()
            .set(declaracao.simbolo.lexema, new VariavelEscopo(objetoLlvmFuncao, declaracao));
        this.prototiposFuncoes.set(declaracao, objetoLlvmFuncao);
        return objetoLlvmFuncao;
    }

    async visitarDeclaracaoDefinicaoFuncao(declaracao: FuncaoDeclaracao): Promise<void> {
        // Função nomeada dentro de outra função (ou de um bloco): é um valor de função guardado
        // numa variável local, que pode capturar as variáveis de fora e chamar a si mesma.
        if (this.quadroArcAtual()) {
            const nome = declaracao.simbolo.lexema;
            const slot = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), nome, true);
            // No escopo antes do corpo: a função pode chamar a si mesma (pela célula capturada).
            this.pilhaVariaveisEscopo.topoDaPilha().set(nome, new VariavelEscopo(slot, undefined, 'qualquer'));
            this.armazenarVariavelArc(slot, await this.criarValorFuncaoAnonima(declaracao.funcao), 'qualquer');
            return;
        }

        const tipoRetorno = this.obterTipoLlvm(declaracao.funcao.tipo);
        // Cria a função e a registra no escopo (também permite recursão), a menos que o
        // protótipo já tenha sido declarado.
        const objetoLlvmFuncao = this.declararPrototipoFuncao(declaracao);

        // Metadados de depuração: cria DISubprogram para esta função.
        const linhaFuncao = (declaracao.simbolo as any).linha ?? 0;
        const hashFuncao = (declaracao.simbolo as any).hashArquivo as number | undefined;
        this.criarSubprogramaDebug(objetoLlvmFuncao, declaracao.simbolo.lexema, linhaFuncao, this.obterArquivoDebugParaHash(hashFuncao));

        const mapaVariaveis: Map<string, VariavelEscopo> = new Map<string, VariavelEscopo>();
        // Aqui temos que iterar de novo os parâmetros da função, dado que a
        // referência aos argumentos da função só estão disponíveis depois que o
        // objeto LLVM da função é criado.
        for (const [indice, parametro] of declaracao.funcao.parametros.entries()) {
            // Parâmetro sem tipo é `qualquer` (ptr*, valor etiquetado): todo uso deve concordar.
            const variavelEscopo = new VariavelEscopo(
                objetoLlvmFuncao.getArg(indice),
                undefined,
                parametro.tipoDado ?? 'qualquer'
            );
            mapaVariaveis.set(parametro.nome.lexema, variavelEscopo);
        }

        const tipoRetornoAnterior = this.tipoRetornoFuncaoAtual;
        this.tipoRetornoFuncaoAtual = declaracao.funcao.tipo ?? null;

        // Prepara parâmetros para emissão de debug info dentro do corpo da função.
        const parametrosDebugFuncao = this.construtorDebug
            ? declaracao.funcao.parametros.map((parametro, indice) => ({
                  arg: objetoLlvmFuncao.getArg(indice),
                  nome: parametro.nome.lexema,
                  tipo: parametro.tipoDado ?? 'qualquer',
                  argNo: indice + 1,
                  linha: linhaFuncao,
              }))
            : undefined;
        this.pilhaVariaveisEscopo.empilhar(mapaVariaveis);
        await this.visitarCorpoFuncao(declaracao.funcao, objetoLlvmFuncao, parametrosDebugFuncao);
        this.pilhaVariaveisEscopo.removerUltimo();

        // Função que termina sem `retorna` (ex.: procedimento sem tipo de retorno): o último
        // bloco precisa de um terminador. Devolve o valor nulo do tipo de retorno (0, 0.0,
        // nulo, vetor vazio), como uma função Delégua sem retorno explícito.
        const blocoFinal = this.montador.GetInsertBlock();
        if (blocoFinal && !blocoFinal.getTerminator()) {
            if (tipoRetorno.isVoidTy()) {
                this.registrarRetornoArc(this.montador.CreateRetVoid());
            } else {
                this.registrarRetornoArc(
                    this.montador.CreateRet(llvm.Constant.getNullValue(tipoRetorno) as unknown as llvm.Value)
                );
            }
        }
        this.encerrarQuadroArc();

        this.finalizarSubprogramaDebug();
        this.tipoRetornoFuncaoAtual = tipoRetornoAnterior;
    }

    /**
     * Retorna verdadeiro quando todos os casos de uma escolha contêm exatamente uma
     * condição que é um literal inteiro sem casas decimais. Nesse caso é possível
     * emitir a instrução nativa `switch` do LLVM em vez de uma cadeia de `icmp`.
     */
    protected escolhaPodeUsarSwitchNativo(declaracao: Escolha): boolean {
        const tipoEscolha = this.resolverTipoConstruto(declaracao.identificadorOuLiteral);
        if (!tipoEhInteiroDelegua(tipoEscolha)) {
            return false;
        }

        return declaracao.caminhos.every(
            (caso) =>
                caso.condicoes.length === 1 &&
                caso.condicoes[0] instanceof Literal &&
                typeof (caso.condicoes[0] as Literal).valor === 'number' &&
                Number.isInteger((caso.condicoes[0] as Literal).valor)
        );
    }

    /**
     * Processa uma declaração de escolha (switch).
     *
     * Quando o valor discriminado é inteiro e todos os casos são literais inteiros
     * emite a instrução `switch` nativa do LLVM, que o backend transforma em tabela
     * de salto ou árvore de decisão binária — ambas mais eficientes que uma cadeia
     * linear de `icmp` + `cond_br`.
     *
     * Nos demais casos (tipo texto, condições compostas com OR, etc.) mantém a
     * implementação original por cadeia de comparações.
     */
    async visitarDeclaracaoEscolha(declaracao: Escolha): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
        const funcaoAtual = this.montador.GetInsertBlock().getParent();

        const valorEscolhaRaw = await declaracao.identificadorOuLiteral.aceitar(this);
        const valorEscolha = this.carregarValorSeNecessario(
            valorEscolhaRaw,
            declaracao.identificadorOuLiteral.tipo,
            this.NOMES_BLOCOS.LOAD_ESCOLHA
        );

        if (this.escolhaPodeUsarSwitchNativo(declaracao)) {
            // Caminho otimizado: instrução switch nativa do LLVM.
            // O backend a transforma em tabela de salto ou árvore de decisão binária,
            // ambas mais eficientes que a cadeia linear de icmp + cond_br.
            const blocoPadrao = declaracao.caminhoPadrao
                ? llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_PADRAO, funcaoAtual)
                : null;
            const blocoApos = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_APOS, funcaoAtual);

            const instrucaoSwitch = this.montador.CreateSwitch(
                valorEscolha,
                blocoPadrao ?? blocoApos,
                declaracao.caminhos.length
            );

            for (let i = 0; i < declaracao.caminhos.length; i++) {
                const caso = declaracao.caminhos[i];
                const blocoCorpo = llvm.BasicBlock.Create(
                    this.contexto,
                    `${this.NOMES_BLOCOS.ESCOLHA_CORPO}_${i}`,
                    funcaoAtual
                );
                const valorCaso = ConstantInt.get(
                    this.contexto,
                    new APInt(32, Math.trunc((caso.condicoes[0] as Literal).valor as number))
                );
                instrucaoSwitch.addCase(valorCaso, blocoCorpo);

                this.montador.SetInsertPoint(blocoCorpo);
                await this.processarDeclaracoesBloco(caso.declaracoes);
                if (!this.montador.GetInsertBlock().getTerminator()) {
                    this.montador.CreateBr(blocoApos);
                }
            }

            if (blocoPadrao) {
                this.montador.SetInsertPoint(blocoPadrao);
                await this.processarDeclaracoesBloco(declaracao.caminhoPadrao.declaracoes);
                if (!this.montador.GetInsertBlock().getTerminator()) {
                    this.montador.CreateBr(blocoApos);
                }
            }

            this.montador.SetInsertPoint(blocoApos);
        } else {
            // Caminho geral: cadeia linear de icmp + cond_br.
            // Usado quando o tipo não é inteiro ou há condições compostas (OR).
            const { blocosCasos, blocoPadrao, blocoApos } = this.criarBlocosCasosEscolha(declaracao, funcaoAtual);
            const tipoEscolha = this.resolverTipoConstruto(declaracao.identificadorOuLiteral);

            const blocoInicial = blocosCasos.length > 0 ? blocosCasos[0] : blocoPadrao || blocoApos;
            this.montador.CreateBr(blocoInicial);

            for (let indiceCaso = 0; indiceCaso < declaracao.caminhos.length; indiceCaso++) {
                this.montador.SetInsertPoint(blocosCasos[indiceCaso]);

                const caso = declaracao.caminhos[indiceCaso];
                const comparacaoFinal = await this.construirComparacaoCaso(valorEscolha, tipoEscolha, caso.condicoes);

                const blocoCorpo = llvm.BasicBlock.Create(
                    this.contexto,
                    `${this.NOMES_BLOCOS.ESCOLHA_CORPO}_${indiceCaso}`,
                    funcaoAtual
                );

                const proximoBloco = this.obterProximoBloco(indiceCaso, blocosCasos, blocoPadrao, blocoApos);

                this.montador.CreateCondBr(comparacaoFinal, blocoCorpo, proximoBloco);

                this.montador.SetInsertPoint(blocoCorpo);
                await this.processarDeclaracoesBloco(caso.declaracoes);
                if (!this.montador.GetInsertBlock().getTerminator()) {
                    this.montador.CreateBr(blocoApos);
                }
            }

            if (blocoPadrao) {
                this.montador.SetInsertPoint(blocoPadrao);
                await this.processarDeclaracoesBloco(declaracao.caminhoPadrao.declaracoes);
                if (!this.montador.GetInsertBlock().getTerminator()) {
                    this.montador.CreateBr(blocoApos);
                }
            }

            this.montador.SetInsertPoint(blocoApos);
        }

        return Promise.resolve();
    }

    /** O construto é `alvo[chave]` com `alvo` do tipo dicionário. */
    protected ehLeituraDeDicionario(construto: ConstrutoInterface): boolean {
        if (construto?.constructor !== AcessoIndiceVariavel) return false;
        const acesso = construto as unknown as AcessoNomeavel;
        const alvo = acesso.entidadeChamada ?? acesso.entidade ?? acesso.variavel ?? acesso.objeto;
        if (!alvo) return false;
        if (alvo.constructor === Variavel) {
            try {
                return tipoEhDicionario(this.pilhaVariaveisEscopo.obterValor((alvo as Variavel).simbolo.lexema)?.tipo);
            } catch {
                return false;
            }
        }
        return tipoEhDicionario(this.resolverTipoConstruto(alvo as ConstrutoInterface));
    }

    /** Formato do printf para um valor numérico pelo tipo LLVM (i32, i64, double); undefined nos demais. */
    protected formatoNumericoPeloTipoLlvm(tipo: llvm.Type): string | undefined {
        if (!tipo) return undefined;
        if (tipo.getTypeID() === llvm.Type.TypeID.DoubleTyID) return this.printfFormatos.get('número');
        const largura = this.larguraTipoInteiro(tipo);
        if (largura === 64) return this.printfFormatos.get('longo');
        if (largura === 32) return this.printfFormatos.get('inteiro');
        if (largura === 1) return this.printfFormatos.get('lógico');
        return undefined;
    }

    async visitarDeclaracaoEscreva(declaracao: Escreva): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.simboloEscreva?.linha ?? 0, 0);
        const argumentosResolvidos: llvm.Value[] = [];

        const formatosTexto: string[] = [];

        for (const argumento of declaracao.argumentos) {
            const argumentoResolvido = await argumento.aceitar(this);

            if (argumentoResolvido instanceof VariavelEscopo && this.herdaDeExcecao(argumentoResolvido.tipo)) {
                formatosTexto.push('%s');
                const objetoExcecao = this.carregarPtrClasseSePreciso(argumentoResolvido);
                argumentosResolvidos.push(
                    this.textoParaExibir(
                        { valor: this.mensagemDeExcecao(objetoExcecao, argumentoResolvido.tipo), tipo: 'texto' },
                        'escreva_excecao'
                    )
                );
                continue;
            }
            const tipoArgumentoQualquer =
                argumentoResolvido instanceof VariavelEscopo
                    ? argumentoResolvido.tipo || argumento.tipo
                    : this.resolverTipoConstruto(argumento) || argumento.tipo;
            if (
                tipoArgumentoQualquer === 'qualquer' ||
                tipoEhVetor(tipoArgumentoQualquer) ||
                tipoEhDicionario(tipoArgumentoQualquer)
            ) {
                // `qualquer` (e vetores/dicionários, que também têm descritor ARC): a
                // representação textual depende da etiqueta em tempo de execução.
                formatosTexto.push('%s');
                argumentosResolvidos.push(
                    this.converterQualquerPara(
                        this.operandoComoQualquer(argumentoResolvido as llvm.Value | VariavelEscopo, tipoArgumentoQualquer),
                        'texto'
                    )
                );
                continue;
            }
            if (argumentoResolvido instanceof VariavelEscopo) {
                const tipoArgumento = argumentoResolvido.tipo || argumento.tipo;
                const formatoArgumento =
                    this.printfFormatos.get(tipoArgumento) ||
                    (this.tipoEhOpaco(tipoArgumento) ? '%s' : undefined);
                formatosTexto.push(formatoArgumento);
                const tipoLlvm = this.obterTipoLlvm(tipoArgumento);
                // Parâmetro escalar: o próprio argumento é o valor.
                let valorCarregado: llvm.Value = tipoEhPonteiro(argumentoResolvido.variavelLlvm.getType())
                    ? this.montador.CreateLoad(tipoLlvm, argumentoResolvido.variavelLlvm, 'load_var')
                    : argumentoResolvido.variavelLlvm;
                if ((formatoArgumento || '').includes('%s')) {
                    valorCarregado = this.textoParaExibir(
                        { valor: valorCarregado, tipo: tipoArgumento || 'texto' },
                        'escreva_var'
                    );
                }
                argumentosResolvidos.push(valorCarregado);
            } else {
                const tipoArgumento = this.resolverTipoConstruto(argumento) || argumento.tipo;
                let formatoArgumento =
                    this.printfFormatos.get(tipoArgumento) ||
                    (this.tipoEhOpaco(tipoArgumento) ? '%s' : undefined);
                // O tipo inferido de uma expressão pode divergir do valor gerado (ex.: campo
                // `longo` + literal, inferido como `número`): para números, vale o tipo LLVM.
                const formatoPeloValor = ehValorLlvm(argumentoResolvido)
                    ? this.formatoNumericoPeloTipoLlvm((argumentoResolvido as llvm.Value).getType())
                    : undefined;
                if (formatoPeloValor && !(formatoArgumento || '').includes('%s')) {
                    formatoArgumento = formatoPeloValor;
                }
                if (!formatoArgumento && this.ehLeituraDeDicionario(argumento)) {
                    // Valores de dicionário são ponteiros opacos, sem o tipo em tempo de
                    // execução: sem um tipo declarado, não há como escolher o formato.
                    const erroTipo = new ErroCompilador(
                        `Não é possível escrever um valor de dicionário sem tipo conhecido. ` +
                            `Atribua-o antes a uma variável com tipo declarado (ex.: \`var valor: texto = dicionario["chave"]\`).`
                    );
                    erroTipo.linha = argumento.linha;
                    throw erroTipo;
                }
                formatosTexto.push(formatoArgumento);
                if ((formatoArgumento || '').includes('%s')) {
                    argumentosResolvidos.push(
                        this.textoParaExibir(
                            { valor: argumentoResolvido as llvm.Value, tipo: tipoArgumento || 'texto' },
                            'escreva_val'
                        )
                    );
                } else {
                    argumentosResolvidos.push(argumentoResolvido);
                }
            }
        }

        const formatoResolvido = this.montador.CreateGlobalStringPtr(
            // Argumentos separados por espaço, sem espaço antes da quebra de linha (ex.: "%s %i\n").
            formatosTexto.join(' ') + '\n',
            'fmt',
            0,
            this.modulo
        );

        argumentosResolvidos.unshift(formatoResolvido);

        this.montador.CreateCall(this.funcaoEscreva, argumentosResolvidos);
        return Promise.resolve();
    }

    async visitarDeclaracaoPara(declaracao: Para): Promise<Promise<any> | void> {
        this.definirLocalizacaoDebug(declaracao.condicao?.linha ?? declaracao.linha ?? 0, 0);
        const funcaoAtual = this.montador.GetInsertBlock().getParent();

        // Detecta contadores garantidamente não-negativos para habilitar flags GEP nuw/nusw.
        const nomesContadoresAdicionados: string[] = [];
        for (const init of [].concat(declaracao.inicializador ?? [])) {
            if (init instanceof Var && init.inicializador instanceof Literal) {
                const valor = (init.inicializador as Literal).valor;
                if (
                    typeof valor === 'number' &&
                    valor >= 0 &&
                    incrementoEhPositivo(declaracao.incrementar, init.simbolo.lexema)
                ) {
                    this.contadoresNaoNegativos.add(init.simbolo.lexema);
                    nomesContadoresAdicionados.push(init.simbolo.lexema);
                }
            }
        }

        for (const inicializador of [].concat(declaracao.inicializador ?? [])) {
            await inicializador.aceitar(this);
        }

        const blocoCabecaLoop = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_CABECA, funcaoAtual);
        const blocoCorpoLoop = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_CORPO, funcaoAtual);
        const blocoIncremento = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_INCREMENTO, funcaoAtual);
        const blocoAposLoop = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_APOS, funcaoAtual);

        this.montador.CreateBr(blocoCabecaLoop);
        this.montador.SetInsertPoint(blocoCabecaLoop);

        if (declaracao.condicao) {
            const condicaoRaw = await declaracao.condicao.aceitar(this);
            const condicao = this.carregarCondicao(
                condicaoRaw,
                declaracao.condicao.tipo,
                this.NOMES_BLOCOS.LOAD_CONDICAO_PARA
            );
            this.montador.CreateCondBr(condicao, blocoCorpoLoop, blocoAposLoop);
        } else {
            // Sem condição: só `sustar`, `retorna` ou uma exceção encerram o laço.
            this.montador.CreateBr(blocoCorpoLoop);
        }

        this.montador.SetInsertPoint(blocoCorpoLoop);
        this.pilhaBlocosLoop.push({ blocoSaida: blocoAposLoop, blocoRetorno: blocoIncremento, tentesAtivos: this.pilhaTentes.length });
        await this.processarDeclaracoesBloco(declaracao.corpo.declaracoes);
        this.pilhaBlocosLoop.pop();

        // O corpo pode terminar em `retorna`, `sustar` ou `continua` (bloco já terminado).
        if (!this.montador.GetInsertBlock().getTerminator()) {
            this.montador.CreateBr(blocoIncremento);
        }
        this.montador.SetInsertPoint(blocoIncremento);

        if (declaracao.incrementar) {
            await declaracao.incrementar.aceitar(this);
        }

        this.montador.CreateBr(blocoCabecaLoop);
        this.montador.SetInsertPoint(blocoAposLoop);

        // Remove contadores do conjunto ao sair do laço.
        for (const nome of nomesContadoresAdicionados) {
            this.contadoresNaoNegativos.delete(nome);
        }

        return Promise.resolve();
    }

    async visitarDeclaracaoSe(declaracao: Se): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.condicao.linha ?? 0, 0);
        const funcaoAtual = this.montador.GetInsertBlock().getParent();

        const condicaoRaw = await declaracao.condicao.aceitar(this);
        const condicao = this.carregarCondicao(
            condicaoRaw,
            declaracao.condicao.tipo,
            this.NOMES_BLOCOS.LOAD_CONDICAO_SE
        );

        const blocoEntao = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.SE_ENTAO, funcaoAtual);
        const blocoApos = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.SE_APOS, funcaoAtual);

        // Cria bloco senão apenas quando há caminho alternativo, evitando blocos vazios.
        const blocoSenao = declaracao.caminhoSenao
            ? llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.SE_SENAO, funcaoAtual, blocoApos)
            : blocoApos;

        this.montador.CreateCondBr(condicao, blocoEntao, blocoSenao);

        this.montador.SetInsertPoint(blocoEntao);
        if (declaracao.caminhoEntao) {
            await declaracao.caminhoEntao.aceitar(this);
        }
        if (!this.montador.GetInsertBlock().getTerminator()) {
            this.montador.CreateBr(blocoApos);
        }

        if (declaracao.caminhoSenao) {
            this.montador.SetInsertPoint(blocoSenao);
            await declaracao.caminhoSenao.aceitar(this);
            if (!this.montador.GetInsertBlock().getTerminator()) {
                this.montador.CreateBr(blocoApos);
            }
        }

        this.montador.SetInsertPoint(blocoApos);
        return Promise.resolve();
    }

    async visitarDeclaracaoVar(declaracao: Var): Promise<any> {
        // Se a variável não tem tipo, o tipo do inicializador deve ser verificado.
        let tipoVariavel = declaracao.tipo;
        // `var x = nulo`: receberá um valor de outro tipo depois.
        if (tipoVariavel === 'nulo') tipoVariavel = 'qualquer';
        // Tipo só inferido pelo avaliador (palpite) e inicializador que o compilador sabe ser
        // `qualquer` (ex.: chamada de função que devolve função anônima): vale `qualquer`.
        if (
            !declaracao.tipoExplicito &&
            (tipoVariavel !== 'qualquer') &&
            declaracao.inicializador &&
            this.resolverTipoConstruto(declaracao.inicializador) === 'qualquer'
        ) {
            tipoVariavel = 'qualquer';
        }
        if (tipoVariavel === 'qualquer' && !declaradoComoVetorSemElemento(declaracao)) {
            // 'nulo' não é um tipo útil para travar a variável: uma var `qualquer`
            // inicializada com nulo quase sempre é reatribuída depois a um valor real.
            const tipoInferidoInicializador = this.resolverTipoConstruto(declaracao.inicializador);
            if (tipoInferidoInicializador && tipoInferidoInicializador !== 'nulo') {
                tipoVariavel = tipoInferidoInicializador;
            }
        } else if (tipoEhVetor(tipoVariavel) && /^qualquer\b/.test(tipoElementoVetor(tipoVariavel) ?? '')) {
            // O analisador semântico tipa `var f = v.fatiar(...)` como `qualquer[]`; o tipo do
            // inicializador (ex.: `inteiro[]`) determina o layout real dos elementos.
            const tipoInferidoVetor = this.resolverTipoConstruto(declaracao.inicializador);
            const elementoInferido = tipoEhVetor(tipoInferidoVetor) ? tipoElementoVetor(tipoInferidoVetor) : undefined;
            if (elementoInferido && !/^qualquer\b/.test(elementoInferido)) {
                tipoVariavel = tipoInferidoVetor;
            }
        }
        tipoVariavel = this.tipoVetorInferido(declaracao, tipoVariavel);
        this.definirLocalizacaoDebug(declaracao.simbolo.linha ?? 0, 0);

        // Importação de módulo: var mod = importar('nome') → armazena sentinela sem alloca.
        if (declaracao.inicializador?.constructor === ImportarComoConstruto) {
            const inicializadorResolvido = declaracao.inicializador as ImportarComoConstruto;
            const sentinela = await inicializadorResolvido.aceitar(this);
            const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
            topoDaPilha.set(
                declaracao.simbolo.lexema,
                sentinela instanceof VariavelEscopo ? sentinela : new VariavelEscopo(null, undefined, 'qualquer')
            );
            return Promise.resolve();
        }

        // Instanciação de classe: var p = Ponto(...)
        if (this.ehTipoObjeto(tipoVariavel)) {
            const inicializadorResolvido = await declaracao.inicializador.aceitar(this);
            // O inicializador pode ser um CallInst cru (construtor/método) ou um
            // VariavelEscopo (ex.: cópia de outra variável) — em ambos os casos, resolve
            // para o ponteiro direto do objeto (mesma convenção usada em toda leitura de
            // instância de classe: só AllocaInst/GEP precisam de load).
            // Variável `ponteiro`/`qualquer` reinterpretada como instância (ex.: o ponteiro de
            // carga recebido por uma função de retorno chamada por código C): a alloca guarda o
            // ponteiro do objeto, que precisa ser carregado.
            const ehPonteiroGenerico =
                inicializadorResolvido instanceof VariavelEscopo &&
                (inicializadorResolvido.tipo === 'ponteiro' || inicializadorResolvido.tipo === 'qualquer') &&
                (inicializadorResolvido.variavelLlvm?.constructor === llvm.AllocaInst || inicializadorResolvido.variavelLlvm?.constructor === llvm.GlobalVariable);
            const objetoPtr = ehPonteiroGenerico
                ? this.montador.CreateLoad(
                      this.montador.getPtrTy(),
                      (inicializadorResolvido as VariavelEscopo).variavelLlvm,
                      'ponteiro_para_objeto'
                  )
                : inicializadorResolvido instanceof VariavelEscopo
                  ? this.carregarPtrClasseSePreciso(inicializadorResolvido)
                  : (inicializadorResolvido as llvm.Value);
            // Sempre aloca um slot real (em vez de vincular o CallInst diretamente): isso é
            // o que permite reatribuição (`x = outraInstancia`) funcionar depois — sem
            // alloca não há memória para um `store` de reatribuição escrever. Usa o bloco de
            // entrada (não o ponto de inserção atual) para evitar crescimento de pilha sem
            // limite quando a declaração está dentro de um laço.
            const allocaVariavel = this.criarAllocaNoBlocoEntrada(
                this.montador.getPtrTy(),
                declaracao.simbolo.lexema,
                true
            );
            this.armazenarVariavelArc(allocaVariavel, objetoPtr, tipoVariavel);
            const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
            topoDaPilha.set(declaracao.simbolo.lexema, new VariavelEscopo(allocaVariavel, undefined, tipoVariavel));
            return Promise.resolve();
        }

        // Declaração de vetor: var numeros = [1, 2, 3]  ou  var numeros: inteiro[] = [...]
        if (tipoEhVetor(tipoVariavel)) {
            // Propaga o tipo declarado para o inicializador, pois o parser pode inferir
            // tipo diferente (ex.: inteiro[] declarado mas inicializador com tipo número[]).
            if (declaracao.inicializador instanceof Vetor) {
                const tipoElementoDeclarado = tipoElementoVetor(tipoVariavel);
                (declaracao.inicializador as Vetor).tipo = `${tipoElementoDeclarado}[]`;
            }
            const inicializadorVetor = await declaracao.inicializador.aceitar(this);
            const vetorPtr =
                this.vetorParaTipo(
                    inicializadorVetor,
                    this.resolverTipoConstruto(declaracao.inicializador),
                    tipoVariavel
                ) ?? this.ponteiroParaVetor(inicializadorVetor);
            const allocaVetor = this.criarAllocaNoBlocoEntrada(
                this.montador.getPtrTy(),
                declaracao.simbolo.lexema,
                true
            );
            this.armazenarVariavelArc(allocaVetor, vetorPtr, tipoVariavel);
            const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
            topoDaPilha.set(declaracao.simbolo.lexema, new VariavelEscopo(allocaVetor, undefined, tipoVariavel));
            return Promise.resolve();
        }

        const tipoLlvm = this.obterTipoLlvm(tipoVariavel);
        const inicializacaoVariavel = this.criarAllocaNoBlocoEntrada(tipoLlvm, declaracao.simbolo.lexema, true);
        let valorOuReferenciaVariavel = await declaracao.inicializador.aceitar(this);

        if (valorOuReferenciaVariavel instanceof VariavelEscopo) {
            const tipoOrigem =
                valorOuReferenciaVariavel.tipo || this.resolverTipoConstruto(declaracao.inicializador) || tipoVariavel;
            if (tipoEhPonteiro(valorOuReferenciaVariavel.variavelLlvm.getType())) {
                const tipoLlvmOrigem = this.obterTipoLlvm(tipoOrigem);
                valorOuReferenciaVariavel = this.montador.CreateLoad(
                    tipoLlvmOrigem,
                    valorOuReferenciaVariavel.variavelLlvm,
                    'load_inicializador_var'
                );
            } else {
                valorOuReferenciaVariavel = valorOuReferenciaVariavel.variavelLlvm;
            }
        } else if (!ehValorLlvm(valorOuReferenciaVariavel)) {
            // Dicionários, objetos JS e outros não-LLVM: ponteiro nulo como sentinela.
            valorOuReferenciaVariavel = llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value;
        }

        // `qualquer` (leitura de dicionário, variável sem tipo...) numa variável de tipo escalar:
        // convertido pela etiqueta.
        if (
            ehValorLlvm(valorOuReferenciaVariavel) &&
            tipoEhPonteiro((valorOuReferenciaVariavel as llvm.Value).getType()) &&
            (tipoEhInteiroDelegua(tipoVariavel) || ['número', 'numero', 'lógico', 'logico'].includes(tipoVariavel))
        ) {
            valorOuReferenciaVariavel = this.ajustarQualquerAoTipoLlvm(valorOuReferenciaVariavel as llvm.Value, tipoLlvm);
        }

        // Isso aqui é necessario pois delegua entende numero literal sem . como numero
        // Ex: var idade: inteiro = 18
        // O Literal 18 deveria ter tipo inteiro
        // Então precisamos converter para que a verificação de modulo do llvm
        // não reclame.
        const tipoInicializador = this.resolverTipoConstruto(declaracao.inicializador);
        if (tipoVariavel === 'inteiro' && tipoInicializador === 'número') {
            valorOuReferenciaVariavel = this.montador.CreateFPToSI(
                valorOuReferenciaVariavel,
                this.montador.getInt32Ty(),
                'double_para_int'
            );
        } else if (tipoVariavel === 'inteiro' && tipoInicializador === 'longo') {
            valorOuReferenciaVariavel = this.montador.CreateTrunc(
                valorOuReferenciaVariavel,
                this.montador.getInt32Ty(),
                'longo_para_int'
            );
        } else if (tipoVariavel === 'número' && tipoInicializador === 'inteiro') {
            valorOuReferenciaVariavel = this.montador.CreateSIToFP(
                valorOuReferenciaVariavel,
                this.montador.getDoubleTy(),
                'int_para_double'
            );
        } else if (tipoVariavel === 'número' && tipoInicializador === 'longo') {
            valorOuReferenciaVariavel = this.montador.CreateSIToFP(
                valorOuReferenciaVariavel,
                this.montador.getDoubleTy(),
                'longo_para_double'
            );
        } else if (tipoVariavel === 'longo' && tipoInicializador === 'inteiro') {
            valorOuReferenciaVariavel = this.montador.CreateSExt(
                valorOuReferenciaVariavel,
                llvm.Type.getInt64Ty(this.contexto),
                'int_para_longo'
            );
        } else if (tipoVariavel === 'longo' && tipoInicializador === 'número') {
            valorOuReferenciaVariavel = this.montador.CreateFPToSI(
                valorOuReferenciaVariavel,
                llvm.Type.getInt64Ty(this.contexto),
                'double_para_longo'
            );
        }

        // Escalar de outro tipo que o slot (ex.: `var ultima = v.tamanho() - 1`, inteiro, numa
        // variável que o avaliador tipou como número): converte. Com ponteiros opacos, o `store`
        // de um i32 num slot de double seria aceito pelo LLVM e lido como lixo.
        if (ehValorLlvm(valorOuReferenciaVariavel)) {
            const tipoValorInicial = (valorOuReferenciaVariavel as llvm.Value).getType();
            if (!tipoEhPonteiro(tipoValorInicial) && !tipoEhPonteiro(tipoLlvm) && !this.tiposLlvmIguais(tipoValorInicial, tipoLlvm)) {
                valorOuReferenciaVariavel = this.coagirEscalar(valorOuReferenciaVariavel as llvm.Value, tipoLlvm, 'ajuste_var');
            } else if (
                tipoVariavel === 'qualquer' &&
                !tipoEhPonteiro(tipoValorInicial) &&
                tipoValorInicial?.constructor !== llvm.StructType
            ) {
                // Escalar numa variável `qualquer`: caixa etiquetada (qualquer.ts).
                valorOuReferenciaVariavel = this.embalarComoQualquer(valorOuReferenciaVariavel as llvm.Value);
            }
        }
        this.armazenarVariavelArc(inicializacaoVariavel, valorOuReferenciaVariavel, tipoVariavel);
        this.emitirDeclaracaoVariavelDebug(
            inicializacaoVariavel,
            declaracao.simbolo.lexema,
            tipoVariavel,
            (declaracao.simbolo as any).linha ?? 0
        );

        const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
        const variavelEscopo = new VariavelEscopo(inicializacaoVariavel, declaracao, tipoVariavel);
        topoDaPilha.set(declaracao.simbolo.lexema, variavelEscopo);

        return Promise.resolve();
    }

    async visitarExpressaoAgrupamento(expressao: Agrupamento): Promise<any> {
        return await expressao.expressao.aceitar(this);
    }

    static readonly BIBLIOTECA_NATIVA_PACOTE = 'nativo';

    static readonly TIPOS_RETORNO_METODOS_TEXTO: { [metodo: string]: string } = {
        aparar: 'texto',
        apararInicio: 'texto',
        apararInício: 'texto',
        apararFim: 'texto',
        concatenar: 'texto',
        dividir: 'texto[]',
        encontrar: 'inteiro',
        encontrarUltimo: 'inteiro',
        encontrarÚltimo: 'inteiro',
        inclui: 'lógico',
        comecaCom: 'lógico',
        começaCom: 'lógico',
        terminaCom: 'lógico',
        inverter: 'texto',
        maiusculo: 'texto',
        minusculo: 'texto',
        subtexto: 'texto',
        substituir: 'texto',
        tamanho: 'inteiro',
    };

    static readonly TIPOS_RETORNO_METODOS_DICIONARIO: { [metodo: string]: string } = {
        tamanho: 'inteiro',
        contem: 'lógico',
        contém: 'lógico',
        remover: 'lógico',
        chaves: 'texto[]',
        valores: 'qualquer[]',
    };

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
        this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
        // Atribuição composta dentro de outra expressão: o avaliador sintático entrega, por
        // exemplo, `n *= 2 + 3` como `(n *= 2) + 3`, em que nada é atribuído a `n`.
        if (OPERADORES_COMPOSTOS.has(expressao.operador.tipo)) {
            const lexema = expressao.operador.lexema;
            const erroComposto = new ErroCompilador(
                `Operador '${lexema}' não pode ser usado dentro de outra expressão. ` +
                    `Coloque o lado direito entre parênteses (ex.: n ${lexema} (a + b)).`
            );
            erroComposto.linha = expressao.operador.linha;
            throw erroComposto;
        }
        const promises = await Promise.all([expressao.esquerda.aceitar(this), expressao.direita.aceitar(this)]);

        let operandoEsquerdo: llvm.Value | VariavelEscopo | ConstantFP = promises[0],
            operandoDireito: llvm.Value | VariavelEscopo | ConstantFP = promises[1];

        let tipoEsquerdo = this.resolverTipoConstruto(expressao.esquerda);
        let tipoDireito = this.resolverTipoConstruto(expressao.direita);

        // Um lado `qualquer`: o tipo real só se sabe em tempo de execução (qualquer.ts).
        if (tipoOperacaoComQualquer(expressao.operador.tipo, tipoEsquerdo, tipoDireito)) {
            let esquerdo = this.operandoComoQualquer(operandoEsquerdo as llvm.Value | VariavelEscopo, tipoEsquerdo);
            let direito = this.operandoComoQualquer(operandoDireito as llvm.Value | VariavelEscopo, tipoDireito);
            // Vetores de elementos diferentes: o resultado é um vetor de `qualquer`.
            if (
                tipoEhVetor(tipoEsquerdo) &&
                tipoEhVetor(tipoDireito) &&
                tipoElementoVetor(tipoEsquerdo) !== tipoElementoVetor(tipoDireito)
            ) {
                esquerdo = this.vetorComoQualquer(esquerdo);
                direito = this.vetorComoQualquer(direito);
            }
            return this.operarQualquer(expressao.operador.tipo, esquerdo, direito);
        }

        // Quando um operando é inteiro (por tipo AST ou por tipo LLVM real) e o outro
        // é um literal numérico inteiro, trata o literal como inteiro para evitar
        // promoção indevida a double.
        const esquerdoEhInteiro = operandoEhInteiro(tipoEsquerdo, operandoEsquerdo);
        const direitoEhInteiro = operandoEhInteiro(tipoDireito, operandoDireito);

        const direitaEhLiteralInteiro = expressaoEhLiteralInteiro(expressao.direita);
        const esquerdaEhLiteralInteiro = expressaoEhLiteralInteiro(expressao.esquerda);

        if (esquerdoEhInteiro && tipoDireito === 'número' && direitaEhLiteralInteiro) {
            const { tipoInteiro, bits } = normalizarParaTipoInteiro(tipoEsquerdo);
            tipoEsquerdo = tipoInteiro;
            tipoDireito = tipoInteiro;
            operandoDireito = criarConstanteInteira(this.contexto, bits, (expressao.direita as Literal).valor as number);
        } else if (direitoEhInteiro && tipoEsquerdo === 'número' && esquerdaEhLiteralInteiro) {
            const { tipoInteiro, bits } = normalizarParaTipoInteiro(tipoDireito);
            tipoDireito = tipoInteiro;
            tipoEsquerdo = tipoInteiro;
            operandoEsquerdo = criarConstanteInteira(this.contexto, bits, (expressao.esquerda as Literal).valor as number);
        }

        const operandoEsquerdoResolvido: OperandoInterface = this.resolverOperando(operandoEsquerdo, tipoEsquerdo);
        const operandoDireitoResolvido: OperandoInterface = this.resolverOperando(operandoDireito, tipoDireito);

        const tipoPrevalente = definirTipoPrevalente(
            operandoEsquerdoResolvido.tipo,
            operandoDireitoResolvido.tipo
        );

        if (tipoPrevalente === 'número' && operandoEsquerdoResolvido.tipo !== tipoPrevalente) {
            operandoEsquerdoResolvido.valor = this.montador.CreateSIToFP(
                operandoEsquerdoResolvido.valor,
                llvm.Type.getDoubleTy(this.contexto)
            );
            operandoEsquerdoResolvido.tipo = 'número';
        }

        if (tipoPrevalente === 'número' && operandoDireitoResolvido.tipo !== tipoPrevalente) {
            operandoDireitoResolvido.valor = this.montador.CreateSIToFP(
                operandoDireitoResolvido.valor,
                llvm.Type.getDoubleTy(this.contexto)
            );
            operandoDireitoResolvido.tipo = 'número';
        }

        // `longo` com `inteiro` (ex.: tempo.monotonicoMilissegundos() + limite): estende o
        // operando mais estreito, com sinal, para a largura do outro.
        this.igualarLargurasInteiras(operandoEsquerdoResolvido, operandoDireitoResolvido);

        switch (expressao.operador.tipo) {
            case 'MULTIPLICACAO':
                return this.resolverMultiplicacao(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'ADICAO':
                return this.resolverAdicao(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'SUBTRACAO':
                return this.resolverSubtracao(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'DIVISAO':
                return this.resolverDivisao(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'DIVISAO_INTEIRA':
                return this.resolverDivisaoInteira(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'MODULO':
                return this.resolverModulo(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'EXPONENCIACAO':
                return this.resolverExponenciacao(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'MENOR_MENOR':
                return Promise.resolve(
                    this.montador.CreateShl(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            case 'MAIOR_MAIOR':
                return Promise.resolve(
                    this.montador.CreateAShr(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            case 'BIT_AND':
                return Promise.resolve(
                    this.montador.CreateAnd(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            case 'BIT_OR':
                return Promise.resolve(
                    this.montador.CreateOr(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            case 'BIT_XOR':
                return Promise.resolve(
                    this.montador.CreateXor(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            case 'MENOR':
                if (
                    operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                    operandoEhPonteiroOuTexto(operandoDireitoResolvido)
                ) {
                    return Promise.resolve(
                        this.montador.CreateICmpSLT(
                            this.compararTextos(
                                operandoEsquerdoResolvido.valor,
                                operandoDireitoResolvido.valor,
                                operandoEsquerdoResolvido.tipo,
                                operandoDireitoResolvido.tipo
                            ),
                            llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                        )
                    );
                } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                    return Promise.resolve(
                        this.montador.CreateICmpSLT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                } else {
                    return Promise.resolve(
                        this.montador.CreateFCmpOLT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                }
            case 'MENOR_IGUAL':
                if (
                    operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                    operandoEhPonteiroOuTexto(operandoDireitoResolvido)
                ) {
                    return Promise.resolve(
                        this.montador.CreateICmpSLE(
                            this.compararTextos(
                                operandoEsquerdoResolvido.valor,
                                operandoDireitoResolvido.valor,
                                operandoEsquerdoResolvido.tipo,
                                operandoDireitoResolvido.tipo
                            ),
                            llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                        )
                    );
                } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                    return Promise.resolve(
                        this.montador.CreateICmpSLE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                } else {
                    return Promise.resolve(
                        this.montador.CreateFCmpOLE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                }
            case 'MAIOR':
                if (
                    operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                    operandoEhPonteiroOuTexto(operandoDireitoResolvido)
                ) {
                    return Promise.resolve(
                        this.montador.CreateICmpSGT(
                            this.compararTextos(
                                operandoEsquerdoResolvido.valor,
                                operandoDireitoResolvido.valor,
                                operandoEsquerdoResolvido.tipo,
                                operandoDireitoResolvido.tipo
                            ),
                            llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                        )
                    );
                } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                    return Promise.resolve(
                        this.montador.CreateICmpSGT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                } else {
                    return Promise.resolve(
                        this.montador.CreateFCmpOGT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                }
            case 'MAIOR_IGUAL':
                if (
                    operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                    operandoEhPonteiroOuTexto(operandoDireitoResolvido)
                ) {
                    return Promise.resolve(
                        this.montador.CreateICmpSGE(
                            this.compararTextos(
                                operandoEsquerdoResolvido.valor,
                                operandoDireitoResolvido.valor,
                                operandoEsquerdoResolvido.tipo,
                                operandoDireitoResolvido.tipo
                            ),
                            llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                        )
                    );
                } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                    return Promise.resolve(
                        this.montador.CreateICmpSGE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                } else {
                    return Promise.resolve(
                        this.montador.CreateFCmpOGE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                }
            case 'IGUAL_IGUAL':
                return this.resolverIgualdade(operandoEsquerdoResolvido, operandoDireitoResolvido);
            case 'DIFERENTE':
                // Comparação com nulo: ICmpNE(ptr, null) em vez de strcmp(ptr, null) que crasharia.
                if (operandoEsquerdoResolvido.tipo === 'nulo' || operandoDireitoResolvido.tipo === 'nulo') {
                    return Promise.resolve(
                        this.montador.CreateICmpNE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                }
                if (
                    operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                    operandoEhPonteiroOuTexto(operandoDireitoResolvido)
                ) {
                    return Promise.resolve(
                        this.montador.CreateICmpNE(
                            this.compararTextos(
                                operandoEsquerdoResolvido.valor,
                                operandoDireitoResolvido.valor,
                                operandoEsquerdoResolvido.tipo,
                                operandoDireitoResolvido.tipo
                            ),
                            llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                        )
                    );
                } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                    return Promise.resolve(
                        this.montador.CreateICmpNE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                } else {
                    // Não ordenada: NaN é diferente de tudo, inclusive de si mesmo (IEEE 754).
                    return Promise.resolve(
                        this.montador.CreateFCmpUNE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                    );
                }
        }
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

    // Assíncrona pelo mesmo motivo de visitarExpressaoSustar.
    async visitarExpressaoContinua(_: Continua): Promise<any> {
        if (this.montador && this.pilhaBlocosLoop.length > 0) {
            const { blocoRetorno, tentesAtivos } = this.pilhaBlocosLoop[this.pilhaBlocosLoop.length - 1];
            if (await this.emitirSaidaDeTentes(tentesAtivos ?? 0)) this.montador.CreateBr(blocoRetorno);
            // Cria bloco morto para absorver instruções subsequentes no mesmo bloco (nunca alcançado).
            const funcaoAtual = this.montador.GetInsertBlock().getParent();
            const blocoMorto = llvm.BasicBlock.Create(this.contexto, 'continua_morto', funcaoAtual);
            this.montador.SetInsertPoint(blocoMorto);
        }
        return new ContinuarQuebra();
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

    // Carrega um argumento lógico como int C de 32 bits (0/1).
    protected async carregarArgumentoLogicoComoInteiro(argumento: ConstrutoInterface): Promise<llvm.Value> {
        const resolvido = await argumento.aceitar(this);
        let valor: llvm.Value;
        if (resolvido instanceof VariavelEscopo) {
            const tipoLlvm = this.obterTipoLlvm(resolvido.tipo || 'lógico');
            valor = tipoEhPonteiro(resolvido.variavelLlvm.getType())
                ? this.montador.CreateLoad(tipoLlvm, resolvido.variavelLlvm, 'load_arg_logico')
                : resolvido.variavelLlvm;
        } else {
            valor = resolvido as llvm.Value;
        }
        const tipo = valor.getType();
        if (tipo.isIntegerTy(32)) return valor;
        if (tipo.isIntegerTy(1) || tipo.isIntegerTy(8)) {
            return this.montador.CreateZExt(valor, this.montador.getInt32Ty(), 'logico_para_int');
        }
        if (tipo.isIntegerTy(64)) return this.montador.CreateTrunc(valor, this.montador.getInt32Ty(), 'longo_para_int');
        // double: compara o construtor em vez de isDoubleTy() (ver carregarArgumentoInteiro).
        if (tipo?.constructor === llvm.Type) {
            return this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), 'numero_para_int');
        }
        return valor;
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

    // Carrega o ponteiro de elementos de um vetor, usando cache para evitar loads redundantes.
    protected carregarPonteiroElementosVetor(nomeVetor: string, vetorPtr: llvm.Value): llvm.Value {
        const blocoAtual = this.montador.GetInsertBlock();
        if (this.cacheBlocoAtual !== blocoAtual) {
            this.cachePointerVetor.clear();
            this.cacheBlocoAtual = blocoAtual;
        }
        const cached = this.cachePointerVetor.get(nomeVetor);
        if (cached) return cached;

        const idx0 = ConstantInt.get(this.contexto, new APInt(32, 0));
        const tipoPonteiro = llvm.PointerType.get(this.contexto, 0);
        const gepCampoPtr = this.montador.CreateInBoundsGEP(
            this.tipoEstruturaVetor,
            vetorPtr,
            [idx0, ConstantInt.get(this.contexto, new APInt(32, 0))],
            'ptr_campo_elementos'
        );
        const ptrElementos = this.montador.CreateLoad(tipoPonteiro, gepCampoPtr, 'ptr_elementos');
        this.cachePointerVetor.set(nomeVetor, ptrElementos);
        return ptrElementos;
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

    // Resolve o ponteiro LLVM de uma função passada como argumento.
    // Se for FuncaoConstruto (lambda), compila-a primeiro.
    // Se for referência a função nomeada, carrega da pilha de escopo.
    protected async resolverPonteiroDeFuncao(
        argumento: ConstrutoInterface,
        tiposParametrosEsperados: string[],
        tipoRetornoEsperado: string
    ): Promise<llvm.Value> {
        const nomeConstruct = argumento.constructor;
        if (nomeConstruct === FuncaoConstruto) {
            return await this.compilarLambda(
                argumento as FuncaoConstruto,
                tiposParametrosEsperados,
                tipoRetornoEsperado
            );
        }
        // Referência a função nomeada ou variável
        const resolvido = await argumento.aceitar(this);
        if (resolvido instanceof VariavelEscopo) {
            return resolvido.variavelLlvm;
        }
        return resolvido as llvm.Value;
    }

    // Compila uma função anônima (FuncaoConstruto) como função LLVM com nome único.
    // Parâmetros sem tipo recebem o tipo esperado de tiposParametrosEsperados.
    // O tipo de retorno esperado é usado para selecionar o tipo LLVM correto.
    protected async compilarLambda(
        construto: FuncaoConstruto,
        tiposParametrosEsperados: string[],
        tipoRetornoEsperado: string
    ): Promise<llvm.Function> {
        const nomeLambda = `__lambda_${this.contadorLambda++}`;

        // Monta tipos dos parâmetros: usa a anotação do parâmetro ou o tipo esperado.
        const tiposParamStr: string[] = construto.parametros.map((p, i) => {
            const tipo =
                p.tipoDado && p.tipoDado !== 'qualquer' ? p.tipoDado : (tiposParametrosEsperados[i] ?? 'número');
            return tipo;
        });
        const tiposParamLlvm = tiposParamStr.map((t) => this.obterTipoLlvm(t));

        // Tipo de retorno: usa o declarado ou o esperado.
        // Sem tipo declarado, o avaliador marca a função anônima como 'qualquer' ou 'vazio':
        // nesses casos vale o tipo esperado por quem recebe a função.
        const tipoRetornoStr =
            construto.tipo && construto.tipo !== 'qualquer' && construto.tipo !== 'vazio'
                ? construto.tipo
                : tipoRetornoEsperado;
        const tipoRetornoLlvm = this.obterTipoLlvm(tipoRetornoStr);

        const tipoFuncao = llvm.FunctionType.get(tipoRetornoLlvm, tiposParamLlvm, false);
        const funcaoLlvm = llvm.Function.Create(
            tipoFuncao,
            llvm.Function.LinkageTypes.ExternalLinkage,
            nomeLambda,
            this.modulo
        );
        this.registrarFuncaoDeleguaArc(funcaoLlvm, nomeLambda, tipoRetornoStr);

        // Metadados de depuração: cria DISubprogram para este lambda.
        const linhaLambda = construto.linha ?? 0;
        this.criarSubprogramaDebug(funcaoLlvm, nomeLambda, linhaLambda);

        // Escopo: mapeia parâmetros para os argumentos LLVM da função.
        const mapaVariaveis: Map<string, VariavelEscopo> = new Map();
        for (const [i, param] of construto.parametros.entries()) {
            const argLlvm = funcaoLlvm.getArg(i);
            mapaVariaveis.set(param.nome.lexema, new VariavelEscopo(argLlvm, undefined, tiposParamStr[i]));
        }

        // Salva e restaura ponto de inserção e tipo de retorno corrente.
        const blocoAnterior = this.montador.GetInsertBlock();
        const tipoRetornoAnterior = this.tipoRetornoFuncaoAtual;
        this.tipoRetornoFuncaoAtual = tipoRetornoStr;

        this.pilhaVariaveisEscopo.empilhar(mapaVariaveis);
        await this.visitarCorpoFuncao(construto, funcaoLlvm);
        this.encerrarQuadroArc();
        this.pilhaVariaveisEscopo.removerUltimo();

        this.finalizarSubprogramaDebug();
        this.tipoRetornoFuncaoAtual = tipoRetornoAnterior;
        this.montador.SetInsertPoint(blocoAnterior);

        return funcaoLlvm;
    }

    protected async carregarArgumentoTexto(argumento: ConstrutoInterface): Promise<llvm.Value> {
        const resolvido = await argumento.aceitar(this);
        if (resolvido instanceof VariavelEscopo) {
            return this.montador.CreateLoad(this.montador.getPtrTy(), resolvido.variavelLlvm, 'load_arg_texto');
        }
        return resolvido as llvm.Value;
    }

    protected async carregarArgumentoInteiro(argumento: ConstrutoInterface): Promise<llvm.Value> {
        const resolvido = await argumento.aceitar(this);
        let valor: llvm.Value;
        if (resolvido instanceof VariavelEscopo) {
            const tipoLlvm = this.obterTipoLlvm(resolvido.tipo ?? argumento.tipo ?? 'inteiro');
            // Parâmetros escalares chegam por valor (Argument não é ponteiro) — só carrega se
            // variavelLlvm realmente for ponteiro (alloca local).
            valor = tipoEhPonteiro(resolvido.variavelLlvm.getType())
                ? this.montador.CreateLoad(tipoLlvm, resolvido.variavelLlvm, 'load_arg_int')
                : resolvido.variavelLlvm;
        } else {
            valor = resolvido as llvm.Value;
        }
        // Converte double → i32 se necessário (literais inteiros chegam como double no Delégua).
        // Compara o construtor em vez de usar isDoubleTy() para evitar "Illegal invocation"
        // em subclasses Napi.
        if (valor.getType()?.constructor === llvm.Type) {
            return this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), 'double_para_int');
        }
        // `qualquer` (ponteiro): convertido pela etiqueta em tempo de execução.
        if (valor.getType()?.constructor === llvm.PointerType) {
            return this.converterQualquerPara(valor, 'inteiro');
        }
        return valor;
    }

    protected async chamarAleatorioEntre(argumentos: ConstrutoInterface[]): Promise<llvm.Value> {
        const a = await this.carregarArgumentoNumero(argumentos[0]);
        const b = await this.carregarArgumentoNumero(argumentos[1]);
        return this.montador.CreateCall(this.funcaoAleatorioEntre, [a, b]);
    }

    protected async carregarArgumentoNumero(argumento: ConstrutoInterface): Promise<llvm.Value> {
        const resolvido = await argumento.aceitar(this);
        let valor: llvm.Value;
        if (resolvido instanceof VariavelEscopo) {
            const tipoLlvm = this.obterTipoLlvm(resolvido.tipo ?? argumento.tipo ?? 'número');
            // Parâmetros escalares chegam por valor (Argument não é ponteiro) — só carrega se
            // variavelLlvm realmente for ponteiro (alloca local).
            valor = tipoEhPonteiro(resolvido.variavelLlvm.getType())
                ? this.montador.CreateLoad(tipoLlvm, resolvido.variavelLlvm, 'load_arg_num')
                : resolvido.variavelLlvm;
        } else {
            valor = resolvido as llvm.Value;
        }
        // `qualquer` (ponteiro): convertido pela etiqueta em tempo de execução.
        if (valor.getType()?.constructor === llvm.PointerType) {
            return this.converterQualquerPara(valor, 'número');
        }
        // Converte i32 → double se necessário
        if ((resolvido instanceof VariavelEscopo ? resolvido.tipo : argumento.tipo) === 'inteiro') {
            return this.montador.CreateSIToFP(valor, this.montador.getDoubleTy(), 'int_para_double');
        }
        return valor;
    }

    async visitarExpressaoDeChamada(expressao: Chamada): Promise<any> {
        this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
        // `super(...)` é `super.construtor(...)`.
        if (expressao.entidadeChamada.constructor === Super) {
            const simboloSuper = (expressao.entidadeChamada as Super).simboloChave;
            const construtor = new AcessoMetodoOuPropriedade(expressao.hashArquivo, expressao.entidadeChamada, {
                ...simboloSuper,
                lexema: 'construtor',
            } as any);
            return await this.visitarExpressaoDeChamada(
                new Chamada(expressao.hashArquivo, construtor, expressao.argumentos)
            );
        }
        // Instanciação de classe: Ponto(...)
        if (expressao.entidadeChamada.constructor === Variavel) {
            const nomeEntidadeChamada = (expressao.entidadeChamada as Variavel).simbolo.lexema;
            if (this.registroClasses.has(nomeEntidadeChamada)) {
                return await this.instanciarClasse(nomeEntidadeChamada, expressao.argumentos);
            }
            // inteiro(x), longo(x), numero(x), real(x) com x `qualquer`: conversão pela etiqueta
            // (número é truncado; texto é interpretado), em tempo de execução (qualquer.ts).
            const conversoesQualquer: { [nome: string]: string } = {
                inteiro: 'inteiro',
                longo: 'longo',
                numero: 'número',
                número: 'número',
                real: 'número',
                decimal: 'número',
            };
            if (
                conversoesQualquer[nomeEntidadeChamada] &&
                expressao.argumentos.length === 1 &&
                this.resolverTipoConstruto(expressao.argumentos[0]) === 'qualquer'
            ) {
                const valor = this.operandoComoQualquer(await expressao.argumentos[0].aceitar(this), 'qualquer');
                if (nomeEntidadeChamada === 'inteiro') {
                    // Parte inteira etiquetada: um `número` quando não cabe em 32 bits.
                    const ptr = this.montador.getPtrTy();
                    return this.montador.CreateCall(
                        this.obterFuncaoRuntime('delegua_qualquer_truncar', ptr, [ptr]),
                        [valor],
                        'qualquer_truncado'
                    );
                }
                return this.converterQualquerPara(valor, conversoesQualquer[nomeEntidadeChamada]);
            }
            // inteiro(x) com x numérico converte o valor; com texto, chama a função C (atoi).
            if (nomeEntidadeChamada === 'inteiro' && expressao.argumentos.length === 1) {
                const tipoArgumento = this.resolverTipoConstruto(expressao.argumentos[0]);
                if (tipoArgumento === 'número' || tipoArgumento === 'numero' || tipoArgumento === 'inteiro' || tipoArgumento === 'longo') {
                    return await this.carregarArgumentoInteiro(expressao.argumentos[0]);
                }
            }
            // longo(x): com x numérico converte para i64; com texto, chama a função C (strtoll).
            if (nomeEntidadeChamada === 'longo' && expressao.argumentos.length === 1) {
                const tipoI64 = llvm.Type.getInt64Ty(this.contexto);
                const tipoArgumento = this.resolverTipoConstruto(expressao.argumentos[0]);
                if (tipoArgumento === 'número' || tipoArgumento === 'numero') {
                    const valor = await this.carregarArgumentoNumero(expressao.argumentos[0]);
                    return this.coagirEscalar(valor, tipoI64, 'para_longo');
                }
                if (tipoEhInteiroDelegua(tipoArgumento)) {
                    const valor = await this.carregarArgumentoInteiro(expressao.argumentos[0]);
                    return this.coagirEscalar(valor, tipoI64, 'para_longo');
                }
                const textoPtr = await this.carregarArgumentoTexto(expressao.argumentos[0]);
                return this.montador.CreateCall(this.funcaoLongo, [textoPtr], 'texto_para_longo');
            }
            // real(x) / decimal(x): conversão para double. O núcleo envolve em real(...) os
            // retornos e inicializadores de contexto `real` (garantirTipoReal).
            if ((nomeEntidadeChamada === 'real' || nomeEntidadeChamada === 'decimal') && expressao.argumentos.length === 1) {
                const valor = await this.carregarArgumentoNumero(expressao.argumentos[0]);
                const idTipo = valor.getType().getTypeID();
                if (idTipo === llvm.Type.TypeID.IntegerTyID) {
                    return this.montador.CreateSIToFP(valor, this.montador.getDoubleTy(), 'para_real');
                }
                return valor;
            }
            // texto() escolhe a função C com base no tipo do argumento
            if (nomeEntidadeChamada === 'texto') {
                return await this.chamarFuncaoTexto(expressao.argumentos);
            }
            // aleatorioEntre precisa de despacho próprio para carregar variáveis como double
            if (nomeEntidadeChamada === 'aleatorioEntre') {
                return await this.chamarAleatorioEntre(expressao.argumentos);
            }
            // mapear(lista, fn) — função global que mapeia elementos de um vetor
            if (nomeEntidadeChamada === 'mapear') {
                return await this.chamarMapear(expressao.argumentos);
            }
            // encontrar(lista, fn) — retorna todos os elementos que satisfazem o predicado
            if (nomeEntidadeChamada === 'encontrar') {
                return await this.chamarEncontrar(expressao.argumentos);
            }
            if (nomeEntidadeChamada === 'maximo' || nomeEntidadeChamada === 'minimo') {
                const a = await this.carregarArgumentoInteiro(expressao.argumentos[0]);
                const b = await this.carregarArgumentoInteiro(expressao.argumentos[1]);
                const cond =
                    nomeEntidadeChamada === 'maximo'
                        ? this.montador.CreateICmpSGT(a, b, 'cmp_max')
                        : this.montador.CreateICmpSLT(a, b, 'cmp_min');
                return this.montador.CreateSelect(cond, a, b, nomeEntidadeChamada + '_res');
            }
        }

        // Chamada de método: p.distancia() — Delégua usa AcessoMetodoOuPropriedade na maioria dos casos
        if (
            expressao.entidadeChamada.constructor === AcessoMetodo ||
            expressao.entidadeChamada.constructor === AcessoMetodoOuPropriedade
        ) {
            return await this.chamarMetodoInstancia(expressao.entidadeChamada as AcessoMetodo, expressao.argumentos);
        }

        // Chamada de um valor de função (variável, parâmetro ou expressão que não é uma função
        // conhecida): pela convenção uniforme dos valores de função (funcoes-valor.ts).
        const entidadeChamada: any = expressao.entidadeChamada;
        const nomeEntidadeValor: string | undefined = entidadeChamada?.simbolo?.lexema ?? entidadeChamada?.simboloFuncao?.lexema;
        let variavelEntidade: VariavelEscopo | undefined;
        if (nomeEntidadeValor) {
            try {
                variavelEntidade = this.pilhaVariaveisEscopo.obterValor(nomeEntidadeValor);
            } catch {
                variavelEntidade = undefined;
            }
        }
        const entidadeEhFuncaoConhecida = variavelEntidade?.variavelLlvm?.constructor === llvm.Function;
        if (!entidadeEhFuncaoConhecida && (variavelEntidade?.variavelLlvm || !nomeEntidadeValor)) {
            this.registrarUsoGlobal(variavelEntidade);
            const valorFuncao = variavelEntidade
                ? this.operandoComoQualquer(variavelEntidade, variavelEntidade.tipo ?? 'qualquer')
                : this.operandoComoQualquer(await entidadeChamada.aceitar(this), this.resolverTipoConstruto(entidadeChamada));
            return this.chamarValorFuncao(valorFuncao, expressao.argumentos);
        }

        const entidadeChamadaResolvida = await expressao.entidadeChamada.aceitar(this);
        const variavelEscopoCorrespondente = this.pilhaVariaveisEscopo.obterValor(
            (expressao.entidadeChamada as Variavel).simbolo.lexema
        );
        const argumentos: llvm.Value[] = [];

        if (variavelEscopoCorrespondente.construtoVariavel) {
            const construtoCorrespondente = (
                variavelEscopoCorrespondente.construtoVariavel as unknown as FuncaoDeclaracao
            ).funcao;

            const tiposParametros = [];
            for (const parametro of construtoCorrespondente.parametros) {
                tiposParametros.push(parametro.tipoDado);
            }

            // Parâmetro variádico (`funcao f(a, ...resto)`): os argumentos excedentes num vetor.
            // Argumentos omitidos: valor padrão do parâmetro (`funcao f(a, b = 2)`), ou nulo.
            const argumentosChamada: ConstrutoInterface[] = this.agruparArgumentosVariadicos(
                expressao.argumentos,
                construtoCorrespondente.parametros,
                expressao.hashArquivo,
                expressao.linha
            );
            for (let indice = argumentosChamada.length; indice < construtoCorrespondente.parametros.length; indice++) {
                const padrao = construtoCorrespondente.parametros[indice].valorPadrao;
                argumentosChamada.push(
                    padrao?.aceitar ? padrao : new Literal(expressao.hashArquivo, expressao.linha, padrao ?? null)
                );
            }

            for (const [indice, argumento] of argumentosChamada.entries()) {
                // Parâmetros texto/dicionário seguem a convenção ptr* (dupla indireção): o corpo
                // da função faz `load ptr, ptr %arg` antes de usar o valor — a mesma convenção
                // das chamadas de método. O valor vai numa caixa temporária própria, para que
                // uma reatribuição do parâmetro dentro da função não altere a variável de quem chamou.
                const tipoParamDeclarado = tiposParametros[indice];
                // Literal de vetor passado a parâmetro tipado (ex.: f([3, 8]) com
                // `numeros: inteiro[]`): usa o tipo do elemento do parâmetro, como na
                // declaração de variável — sem isso o literal vira número[] (double).
                if (tipoEhVetor(tipoParamDeclarado) && argumento instanceof Vetor) {
                    (argumento as Vetor).tipo = `${tipoElementoVetor(tipoParamDeclarado)}[]`;
                }
                if (tipoParamDeclarado === 'texto' || tipoEhDicionario(tipoParamDeclarado)) {
                    const valorPonteiro =
                        tipoParamDeclarado === 'texto'
                            ? await this.carregarArgumentoTexto(argumento)
                            : this.resolverPonteiroDireto(await argumento.aceitar(this));
                    const caixa = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'arg_ptr_caixa');
                    this.montador.CreateStore(valorPonteiro, caixa);
                    argumentos.push(caixa);
                    continue;
                }

                if (!tipoParamDeclarado || tipoParamDeclarado === 'qualquer') {
                    // Parâmetro `qualquer`: mesma convenção ptr*, com escalares em caixas
                    // etiquetadas (qualquer.ts) para o corpo saber o tipo em tempo de execução.
                    const valorQualquer = this.operandoComoQualquer(
                        await argumento.aceitar(this),
                        this.resolverTipoConstruto(argumento)
                    );
                    const caixa = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'arg_qualquer_caixa');
                    this.montador.CreateStore(valorQualquer, caixa);
                    argumentos.push(caixa);
                    continue;
                }

                const argumentoAjustado = this.resolverArgumentoChamada(argumento, tiposParametros[indice]);
                let argumentoResolvido = await argumentoAjustado.aceitar(this);
                const funcaoChamada = entidadeChamadaResolvida.variavelLlvm;
                const escalar = this.converterArgumentoParaEscalar(
                    argumentoResolvido,
                    tipoParamDeclarado,
                    funcaoChamada?.constructor === llvm.Function && indice < funcaoChamada.arg_size()
                        ? funcaoChamada.getArg(indice).getType()
                        : undefined
                );
                if (escalar) {
                    argumentos.push(escalar);
                    continue;
                }
                if (tipoEhVetor(tipoParamDeclarado)) {
                    // Parâmetro vetor recebe ptr para o %Vetor (ver declararPrototipoFuncao).
                    argumentos.push(
                        this.vetorParaTipo(
                            argumentoResolvido,
                            this.resolverTipoConstruto(argumentoAjustado),
                            tipoParamDeclarado
                        ) ?? this.ponteiroParaVetor(argumentoResolvido)
                    );
                    continue;
                }
                if (argumentoResolvido instanceof VariavelEscopo && this.ehInstanciaDeClasse(argumentoResolvido, tiposParametros[indice])) {
                    // Instância de classe: o valor é o ponteiro do objeto. Só uma variável local
                    // (alloca) precisa de load; um parâmetro de método já é o ponteiro.
                    argumentoResolvido = this.carregarPtrClasseSePreciso(argumentoResolvido);
                } else if (argumentoResolvido instanceof VariavelEscopo) {
                    const tipoParam = tiposParametros[indice] || argumentoResolvido.tipo || 'número';
                    const tipoLlvm = this.obterTipoLlvm(tipoParam);
                    if (tipoEhPonteiro(argumentoResolvido.variavelLlvm.getType())) {
                        // Variável escalar de outro tipo (ex.: `var i = 3`, que é número, passada a
                        // um parâmetro inteiro): carrega com o tipo da variável e converte. Carregar
                        // um i32 do slot de um double lia os bits baixos do número.
                        const tipoVariavel = argumentoResolvido.tipo;
                        const escalares = ['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico'];
                        const converter =
                            escalares.includes(tipoVariavel) && escalares.includes(tipoParam) && tipoVariavel !== tipoParam;
                        argumentoResolvido = this.montador.CreateLoad(
                            converter ? this.obterTipoLlvm(tipoVariavel) : tipoLlvm,
                            argumentoResolvido.variavelLlvm,
                            'load_arg'
                        );
                        if (converter) argumentoResolvido = this.coagirEscalar(argumentoResolvido, tipoLlvm, 'conv_arg');
                    } else {
                        argumentoResolvido = argumentoResolvido.variavelLlvm;
                    }
                }
                argumentos.push(argumentoResolvido);
            }
        } else {
            for (const argumento of expressao.argumentos) {
                const argumentoAjustado = this.resolverArgumentoChamada(argumento, argumento.tipo || 'texto');
                let argumentoResolvido = await argumentoAjustado.aceitar(this);
                if (argumentoResolvido instanceof VariavelEscopo && this.ehInstanciaDeClasse(argumentoResolvido)) {
                    argumentoResolvido = this.carregarPtrClasseSePreciso(argumentoResolvido);
                } else if (argumentoResolvido instanceof VariavelEscopo) {
                    const tipoParam = argumentoResolvido.tipo || argumento.tipo || 'número';
                    const tipoLlvm = this.obterTipoLlvm(tipoParam);
                    if (tipoEhPonteiro(argumentoResolvido.variavelLlvm.getType())) {
                        argumentoResolvido = this.montador.CreateLoad(
                            tipoLlvm,
                            argumentoResolvido.variavelLlvm,
                            'load_arg'
                        );
                    } else {
                        argumentoResolvido = argumentoResolvido.variavelLlvm;
                    }
                }
                argumentos.push(argumentoResolvido);
            }
        }

        return this.montador.CreateCall(entidadeChamadaResolvida.variavelLlvm, argumentos);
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
        const avaliadorSintaticoComTipagem = avaliador as unknown as AvaliadorSintaticoComTipagem;
        if (!avaliadorSintaticoComTipagem.tiposDefinidosPorBibliotecas) {
            avaliadorSintaticoComTipagem.tiposDefinidosPorBibliotecas = {};
        }

        if (!avaliadorSintaticoComTipagem.__ajusteInferenciaMembroAplicado) {
            const inferenciaOriginal =
                avaliadorSintaticoComTipagem.logicaComumInferenciaTiposAcessoMetodoOuPropriedade?.bind(
                    avaliadorSintaticoComTipagem
                );
            if (inferenciaOriginal) {
                avaliadorSintaticoComTipagem.logicaComumInferenciaTiposAcessoMetodoOuPropriedade = (
                    entidadeChamada: any
                ) => {
                    try {
                        return inferenciaOriginal(entidadeChamada);
                    } catch (erro) {
                        const nomeTipoObjeto = entidadeChamada?.objeto?.tipo;
                        if (typeof nomeTipoObjeto === 'string' && nomeTipoObjeto.match(/^[A-Z]/)) {
                            return 'qualquer';
                        }
                        // Variável `qualquer` (ex.: `var json = importar("json")`): o avaliador
                        // não conhece as funções do módulo. O compilador valida a chamada
                        // depois (função inexistente no módulo gera erro de compilação).
                        if (nomeTipoObjeto === 'qualquer' && entidadeChamada?.objeto?.constructor === Variavel) {
                            return 'qualquer';
                        }
                        // Métodos embutidos que o compilador implementa além das primitivas
                        // conhecidas pelo avaliador (ex.: texto.encontrarUltimo, texto.comecaCom).
                        const nomeMembro = entidadeChamada?.simbolo?.lexema;
                        const tipoEmbutido =
                            nomeTipoObjeto === 'texto'
                                ? CompiladorLLVM.TIPOS_RETORNO_METODOS_TEXTO[nomeMembro]
                                : tipoEhDicionario(nomeTipoObjeto)
                                  ? CompiladorLLVM.TIPOS_RETORNO_METODOS_DICIONARIO[nomeMembro]
                                  : undefined;
                        if (tipoEmbutido) return tipoEmbutido;

                        throw erro;
                    }
                };
            }

            avaliadorSintaticoComTipagem.__ajusteInferenciaMembroAplicado = true;
        }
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
        this.prototiposFuncoes = new Map();
        this.pilhaVariaveisEscopo = new PilhaVariaveisEscopo();
        this.registroClasses = new Map();
        this.indicesPropriedades = new Map();
        this.tiposPropriedades = new Map();
        this.metodosClasse = new Map();
        this.parametrosMetodosClasse = new Map();
        this.superClasses = new Map();
        this.idClasse = new Map();
        this.proximoIdClasse = 0;
        this.mapaModulos = new Map();
        this.funcoesRuntime = new Map();
        this.estruturasEstrangeiras = new Map();
        this.trampolinsFFI = new Map();
        this.comparadoresOrdenacao = new Map();
        this.pilhaTentes = [];
        this.contadorComparadores = 0;
        this.bibliotecasEstrangeiras = new Set();
        this.classesEstrangeiras = new Set();
        this.pilhaIsto = [];
        this.classesComMarcadorTipo = new Set();
        const mapaVariaveis: Map<string, VariavelEscopo> = new Map<string, VariavelEscopo>();
        this.pilhaVariaveisEscopo.empilhar(mapaVariaveis);

        this.contexto = new llvm.LLVMContext();
        this.modulo = new llvm.Module('demo', this.contexto);
        this.montador = new llvm.IRBuilder(this.contexto);
        this.instalarRastreamentoArc();

        // Define target triple e data layout: plataforma nativa ou o alvo de compilação cruzada.
        llvm.InitializeNativeTarget();
        llvm.InitializeNativeTargetAsmPrinter();
        const triploNativo = llvm.config.LLVM_DEFAULT_TARGET_TRIPLE;
        const triploAlvo = this.alvo?.triplo ?? triploNativo;
        this.modulo.setTargetTriple(triploAlvo);
        // O LLVM das ligações pode ter só o backend nativo. Para outra arquitetura, a
        // disposição de memória vem da tabela de alvos e o IR não é otimizado aqui (o clang
        // otimiza ao gerar o código do alvo).
        const mesmaArquiteturaNativa = arquiteturaLlvmDoTriplo(triploAlvo) === arquiteturaLlvmDoTriplo(triploNativo);
        if (mesmaArquiteturaNativa) {
            const alvoLlvm = llvm.TargetRegistry.lookupTarget(triploAlvo);
            this.maquinaAlvo = alvoLlvm.createTargetMachine(triploAlvo, 'generic', '');
            this.layoutDados = this.maquinaAlvo.createDataLayout();
        } else {
            this.maquinaAlvo = null;
            this.layoutDados = new llvm.DataLayout(this.alvo.layoutDados);
        }
        this.modulo.setDataLayout(this.layoutDados);

        this.tipoEstruturaVetor = null;
        this.cacheLiteraisTextoArc = new Map();
        this.descritoresArcClasse = new Map();
        this.camposFracosArc = new Map();
        this.pilhaQuadrosArc = [];
        this.quadrosArcConcluidos = [];
        this.nomesFuncoesArc = new WeakMap();
        this.funcoesRetornoProprioArc = new Set();
        this.contemExcecoes = false;
        this.contadorLambda = 0;
        this.cachePointerVetor = new Map();
        this.tipoRetornoFuncaoAtual = null;
        this.pilhaSubprogramas = [];

        // Inicializa metadados DWARF quando a emissão de debug foi solicitada.
        this.construtorDebug = null;
        this.arquivoDebug = null;
        this.unidadeCompilacaoDebug = null;
        if (emitirDebug && nomeArquivoFonte) {
            this.construtorDebug = new llvm.DIBuilder(this.modulo);
            const dirEntradaNorm = (diretorioArquivoFonte ?? '.').replace(/\\/g, '/');
            this.arquivoDebug = this.construtorDebug.createFile(
                nomeArquivoFonte,
                dirEntradaNorm
            );
            // Hash -1 é usado pelo lexador para o arquivo de entrada principal.
            const caminhoEntrada = diretorioArquivoFonte
                ? `${dirEntradaNorm}/${nomeArquivoFonte}`
                : nomeArquivoFonte;
            this.mapaHashParaCaminho.set(-1, caminhoEntrada);
            this.cacheArquivosDebug.set(-1, this.arquivoDebug);
            this.unidadeCompilacaoDebug = this.construtorDebug.createCompileUnit(
                llvm.dwarf.SourceLanguage.DW_LANG_C,
                this.arquivoDebug,
                'delegua-llvm',
                otimizar,
                '',
                0
            );
            this.modulo.addModuleFlag(
                llvm.Module.ModFlagBehavior.Warning,
                'Debug Info Version',
                llvm.LLVMConstants.DEBUG_METADATA_VERSION
            );
        }

        CompiladorLLVM.ajustarAvaliadorSintatico(this.avaliadorSintatico);

        // Resolve importações de arquivo (.delegua) parseando cada arquivo independentemente
        // com um AvaliadorSintatico próprio (sem inferência de tipos cruzada entre arquivos).
        let declaracoesImportadas: Declaracao[] = [];
        let codigoPrincipal = codigo;
        const avaliadorComTipagem = this.avaliadorSintatico as unknown as AvaliadorSintaticoComTipagem;

        this.mapaHashParaCaminho = new Map();
        this.cacheArquivosDebug = new Map();

        this.modulosUtilizados = new Set();
        this.fontesNativasPacotes = new Set();
        this.bibliotecasNativasPacotes = new Set();
        let contextoResolucao = criarContextoResolucao();
        let importacoesLocais: ImportacoesLocais | null = null;
        contextoResolucao.prepararAvaliador = (avaliador) => CompiladorLLVM.ajustarAvaliadorSintatico(avaliador);

        if (diretorioBase) {
            codigo = normalizarCodigoImportacoes(codigo, diretorioBase, contextoResolucao);
            const registroClasses: { [nome: string]: Declaracao } = {};
            const resultadoImportacoes = await resolverEMesclarDeclaracoes(
                codigo,
                diretorioBase,
                new Set(),
                registroClasses,
                new Map(),
                contextoResolucao
            );
            declaracoesImportadas = resultadoImportacoes.declaracoes;
            this.mapaHashParaCaminho = resultadoImportacoes.mapaHash;
            contextoResolucao = resultadoImportacoes.contexto;
            this.fontesNativasPacotes = contextoResolucao.fontesNativas;
            this.bibliotecasNativasPacotes = contextoResolucao.bibliotecasNativas;

            // Apelidos de `importar tudo como` e elementos vindos de arquivos com espaço de nomes.
            importacoesLocais = prepararImportacoesLocais(
                codigo,
                nomeArquivoFonte ? caminho.join(diretorioArquivoFonte ?? diretorioBase, nomeArquivoFonte) : '<principal>',
                diretorioBase,
                contextoResolucao
            );
            const simbolosLocais = importacoesLocais.simbolosLocais();

            // analisar() reseta tiposDefinidosEmCodigo logo de início; envolve
            // inicializarPilhaEscopos (chamada depois do reset, antes do loop de parse)
            // para injetar as classes importadas no momento certo.
            const inicializarOriginal = avaliadorComTipagem.inicializarPilhaEscopos?.bind(avaliadorComTipagem);
            if (inicializarOriginal) {
                avaliadorComTipagem.inicializarPilhaEscopos = () => {
                    inicializarOriginal();
                    Object.assign(avaliadorComTipagem.tiposDefinidosEmCodigo, registroClasses);
                    Object.assign((avaliadorComTipagem as any).interfacesDeclaradas, contextoResolucao.interfaces);
                    registrarSimbolosImportados(avaliadorComTipagem, declaracoesImportadas, simbolosLocais);
                };
            }

            // Remove linhas de importação de arquivo e de pacote do código principal — já foram resolvidas.
            codigoPrincipal = codigo.map((l) => (ehImportacaoResolvida(l, diretorioBase, contextoResolucao) ? '' : l));
        }

        const resultadoLexador = this.lexador.mapear(codigoPrincipal, -1);
        if (importacoesLocais) {
            try {
                resultadoLexador.simbolos = importacoesLocais.reescreverSimbolos(resultadoLexador.simbolos);
            } catch (erro) {
                throw new ErroCompilador((erro as Error).message);
            }
        }
        const resultadoAvaliadorSintatico = await this.avaliadorSintatico.analisar(resultadoLexador, -1);

        // Restaura inicializarPilhaEscopos para não afetar chamadas subsequentes.
        if (diretorioBase) {
            delete avaliadorComTipagem.inicializarPilhaEscopos;
        }

        if (resultadoAvaliadorSintatico.erros.length > 0) {
            const primeiroErro = resultadoAvaliadorSintatico.erros[0];
            const erroSintatico = new ErroCompilador(
                `Erro sintático: ${primeiroErro.message ?? JSON.stringify(resultadoAvaliadorSintatico.erros)}`
            );
            erroSintatico.linha = primeiroErro.simbolo?.linha ?? primeiroErro.linha;
            erroSintatico.coluna = primeiroErro.simbolo?.colunaInicio;
            throw erroSintatico;
        }

        if (importacoesLocais) {
            renomearReferencias(resultadoAvaliadorSintatico.declaracoes, importacoesLocais.renomeacoes(), -1);
        }

        const todasDeclaracoes: Declaracao[] = [...declaracoesImportadas, ...resultadoAvaliadorSintatico.declaracoes];
        // O núcleo tipa literais decimais como `real`; para o compilador, é `número`.
        normalizarTiposReais(todasDeclaracoes);
        normalizarVetoresSemElemento(todasDeclaracoes);

        const analisadorSemantico = new AnalisadorSemanticoLLVM();
        const diagnosticosSemanticos = analisadorSemantico.analisar(todasDeclaracoes, this.mapaHashParaCaminho);
        if (diagnosticosSemanticos.length > 0) {
            throw AnalisadorSemanticoLLVM.paraErroCompilador(diagnosticosSemanticos[0]);
        }

        // Detecta módulos importados para registrar apenas as funções necessárias.
        const modulosImportados = new Set<string>(detectarModulosImportados(codigo));
        // Módulos usados por arquivos e pacotes importados também precisam ser registrados.
        contextoResolucao.modulosEmbutidos.forEach((modulo) => modulosImportados.add(modulo));
        modulosImportados.forEach((modulo) => this.modulosUtilizados.add(modulo));

        this.criarFuncaoNativa(modulosImportados);

        const topoDaPilhaDeVariaveis = this.pilhaVariaveisEscopo.topoDaPilha();
        topoDaPilhaDeVariaveis.set('numero', new VariavelEscopo(this.funcaoNumero?.getCallee() as llvm.Value));
        topoDaPilhaDeVariaveis.set('inteiro', new VariavelEscopo(this.funcaoInteiro?.getCallee() as llvm.Value));
        topoDaPilhaDeVariaveis.set('aleatorio', new VariavelEscopo(this.funcaoAleatorio?.getCallee() as llvm.Value));
        topoDaPilhaDeVariaveis.set(
            'aleatorioEntre',
            new VariavelEscopo(this.funcaoAleatorioEntre?.getCallee() as llvm.Value)
        );

        // Importações de módulos embutidos antes de tudo: `var json = importar("json")` e
        // `importar tudo como json de "json"` só criam sentinelas (sem IR), e funções e
        // métodos compilados a seguir precisam enxergá-las.
        for (const declaracao of todasDeclaracoes) {
            const declaracaoQualquer: any = declaracao;
            if (declaracaoQualquer.constructor === Importar) {
                await declaracaoQualquer.aceitar(this);
            } else if (
                declaracaoQualquer.constructor === Var &&
                declaracaoQualquer.inicializador?.constructor === ImportarComoConstruto
            ) {
                const inicializadorImportacao = declaracaoQualquer.inicializador as ImportarComoConstruto;
                const sentinela = await inicializadorImportacao.aceitar(this);
                if (sentinela instanceof VariavelEscopo) {
                    topoDaPilhaDeVariaveis.set(declaracaoQualquer.simbolo.lexema, sentinela);
                }
            }
        }

        // Classe embutida Excecao (falhar/pegue e `classe X herda Excecao`).
        this.registrarClasseExcecao();

        // Assinaturas de todas as funções do nível superior, antes de classes e corpos: métodos
        // e funções podem chamar funções declaradas mais adiante.
        this.escopoAntesDasFuncoes = new Map(this.pilhaVariaveisEscopo.topoDaPilha());
        // Funções e métodos sem tipo que devolvem função anônima devolvem `qualquer` (o avaliador
        // os tipa pelo `retorna` da função interna).
        for (const declaracao of todasDeclaracoes) {
            if (declaracao instanceof FuncaoDeclaracao) {
                ajustarRetornoDeFuncoesQueDevolvemFuncao(declaracao.funcao);
                // `vazio` inferido para função sem tipo que devolve valor: `qualquer`, como nos métodos.
                const funcao = declaracao.funcao;
                // `nulo` inferido (de `retorna nulo`) também: o valor real só se sabe ao executar.
                if (
                    !funcao.tipoExplicito &&
                    ((funcao.tipo === 'vazio' && this.inferirTipoRetornoCorpo(funcao.corpo) !== 'vazio') || funcao.tipo === 'nulo')
                ) {
                    funcao.tipo = 'qualquer';
                }
            }
            if (declaracao instanceof Classe) {
                for (const metodo of declaracao.metodos ?? []) ajustarRetornoDeFuncoesQueDevolvemFuncao(metodo.funcao);
            }
        }
        const declaracoesFuncoesNivelSuperior = todasDeclaracoes.filter((d) => d instanceof FuncaoDeclaracao);
        for (const declaracao of declaracoesFuncoesNivelSuperior) {
            this.declararPrototipoFuncao(declaracao as FuncaoDeclaracao);
        }

        // Variáveis e constantes de nível superior como globais, antes de classes e corpos de
        // funções, que podem lê-las e alterá-las (globais.ts).
        this.declararGlobaisNivelSuperior(todasDeclaracoes);

        // Interfaces antes das classes: métodos e funções podem receber parâmetros de interface.
        for (const declaracao of todasDeclaracoes) {
            if (declaracao instanceof InterfaceDeclaracao) this.registrarInterface(declaracao);
        }

        // Classes primeiro: os structs e métodos devem existir antes de qualquer uso.
        const declaracoesClasses = todasDeclaracoes.filter((d) => d instanceof Classe);
        this.registrarMetodosSobrescritos(declaracoesClasses as Classe[]);
        // Membros de todas as classes, antes de compilá-las: um método pode acessar `x.membro`
        // com `x: qualquer` de uma classe declarada mais adiante (objetos-qualquer.ts).
        for (const classe of declaracoesClasses as Classe[]) {
            for (const metodo of classe.metodos ?? []) this.metodosDeclaradosClasses.add(metodo.simbolo.lexema);
            for (const propriedade of classe.propriedades ?? []) this.camposDeclaradosClasses.add(propriedade.nome.lexema);
        }
        for (const declaracao of declaracoesClasses) {
            await declaracao.aceitar(this);
        }

        // Declarações de funções durante o código.
        // Delégua permite declarar funções a qualquer momento do código, mas o montador LLVM
        // reclama se fizermos isso no ponto de entrada.
        const declaracoesFuncoes = todasDeclaracoes.filter((d) => d instanceof FuncaoDeclaracao);
        for (const declaracao of declaracoesFuncoes) {
            await declaracao.aceitar(this);
        }

        const outrasDeclaracoes = todasDeclaracoes.filter(
            (d) => !(d instanceof FuncaoDeclaracao) && !(d instanceof Classe)
        );
        if (bibliotecaDinamica) {
            if (outrasDeclaracoes.length > 0) {
                await this.compilarCorpoEntrada('delegua_iniciar_biblioteca', outrasDeclaracoes, false);
            }
        } else {
            await this.criarPontoEntrada(outrasDeclaracoes);
        }

        this.preencherDespachos();
        await this.preencherAcessosQualquer();
        this.preencherTrampolins();

        if (llvm.verifyModule(this.modulo)) {
            throw new Error('Falha ao verificar módulo LLVM.');
        }

        if (otimizar && this.maquinaAlvo && !this.contemExcecoes) {
            const passesModulo = new llvm.ModulePassManager();
            const passesFuncao = passesModulo.createFunctionPassManager();
            passesFuncao.addSROAPass();
            passesFuncao.addEarlyCSEPass();
            passesFuncao.addInstCombinePass();
            passesModulo.addFunctionPasses(passesFuncao);
            (passesModulo as unknown as PassesModuloComRun).run(this.modulo, this.maquinaAlvo);
        }

        // Finaliza os metadados DWARF antes de imprimir o IR.
        if (this.construtorDebug) {
            this.construtorDebug.finalize();
        }

        let irFinal = this.modulo.print();

        // Injeta metadados !llvm.linker.options e comentários de link para bibliotecas FFI.
        if (this.bibliotecasEstrangeiras.size > 0) {
            const bibliotecas = [...this.bibliotecasEstrangeiras];
            const metaIdMax = [...irFinal.matchAll(/^!(\d+)\s*=/gm)].reduce(
                (max, m) => Math.max(max, parseInt(m[1], 10)),
                -1
            );
            let nextId = metaIdMax + 1;
            const linhasNovas: string[] = [''];
            const idsLinker: string[] = [];
            for (const biblioteca of bibliotecas) {
                linhasNovas.push(`; ffi-link: -l${biblioteca}`);
            }
            for (const biblioteca of bibliotecas) {
                linhasNovas.push(`!${nextId} = !{!"-l${biblioteca}"}`);
                idsLinker.push(`!${nextId}`);
                nextId++;
            }
            linhasNovas.push(`!llvm.linker.options = !{ ${idsLinker.join(', ')} }`);
            irFinal += linhasNovas.join('\n');
        }

        return irFinal;
    }
}

// Mixins: métodos de registro de módulos extraídos para arquivos separados.
CompiladorLLVM.prototype.registrarModuloMatematica = registrarModuloMatematica;
CompiladorLLVM.prototype.registrarModuloFisica = registrarModuloFisica;
CompiladorLLVM.prototype.registrarModuloEstatistica = registrarModuloEstatistica;
CompiladorLLVM.prototype.registrarModuloArquivos = registrarModuloArquivos;
CompiladorLLVM.prototype.registrarModuloCsv = registrarModuloCsv;
CompiladorLLVM.prototype.registrarModuloJson = registrarModuloJson;
CompiladorLLVM.prototype.registrarModuloHttp = registrarModuloHttp;
CompiladorLLVM.prototype.registrarModuloCriptografia = registrarModuloCriptografia;
CompiladorLLVM.prototype.registrarModuloDados = registrarModuloDados;
CompiladorLLVM.prototype.registrarModuloArgumentos = registrarModuloArgumentos;
CompiladorLLVM.prototype.registrarModuloProcesso = registrarModuloProcesso;
CompiladorLLVM.prototype.registrarModuloMemoria = registrarModuloMemoria;
CompiladorLLVM.prototype.registrarModuloRede = registrarModuloRede;
CompiladorLLVM.prototype.registrarModuloTempo = registrarModuloTempo;
CompiladorLLVM.prototype.tipoFFIParaLlvm = tipoFFIParaLlvm;
CompiladorLLVM.prototype.registrarEstruturaEstrangeira = registrarEstruturaEstrangeira;
CompiladorLLVM.prototype.tamanhoEstruturaEstrangeira = tamanhoEstruturaEstrangeira;
CompiladorLLVM.prototype.lerCampoEstruturaEstrangeira = lerCampoEstruturaEstrangeira;
CompiladorLLVM.prototype.valorParaCampoEstruturaEstrangeira = valorParaCampoEstruturaEstrangeira;
CompiladorLLVM.prototype.carregarArgumentoFFI = carregarArgumentoFFI;
CompiladorLLVM.prototype.carregarArgumentoPonteiro = carregarArgumentoPonteiro;
CompiladorLLVM.prototype.carregarArgumentoFuncaoFFI = carregarArgumentoFuncaoFFI;
CompiladorLLVM.prototype.obterTrampolimFFI = obterTrampolimFFI;
CompiladorLLVM.prototype.ordenarComFuncao = ordenarComFuncao;
CompiladorLLVM.prototype.registrarClasseExcecao = registrarClasseExcecao;
CompiladorLLVM.prototype.herdaDeExcecao = herdaDeExcecao;
CompiladorLLVM.prototype.idsDescendentes = idsDescendentes;
CompiladorLLVM.prototype.mensagemDeExcecao = mensagemDeExcecao;
CompiladorLLVM.prototype.criarObjetoExcecao = criarObjetoExcecao;
CompiladorLLVM.prototype.compilarFalhar = compilarFalhar;
CompiladorLLVM.prototype.compilarTente = compilarTente;
CompiladorLLVM.prototype.emitirRetorno = emitirRetorno;
CompiladorLLVM.prototype.emitirSaidaDeTentes = emitirSaidaDeTentes;
CompiladorLLVM.prototype.saidaTemFinalmente = saidaTemFinalmente;
CompiladorLLVM.prototype.obterComparadorOrdenacao = obterComparadorOrdenacao;
CompiladorLLVM.prototype.obterTipoDebug = obterTipoDebug;
CompiladorLLVM.prototype.definirLocalizacaoDebug = definirLocalizacaoDebug;
CompiladorLLVM.prototype.criarSubprogramaDebug = criarSubprogramaDebug;
CompiladorLLVM.prototype.finalizarSubprogramaDebug = finalizarSubprogramaDebug;
CompiladorLLVM.prototype.obterArquivoDebugParaHash = obterArquivoDebugParaHash;
CompiladorLLVM.prototype.emitirDeclaracaoVariavelDebug = emitirDeclaracaoVariavelDebug;
CompiladorLLVM.prototype.emitirDeclaracaoParametroDebug = emitirDeclaracaoParametroDebug;
CompiladorLLVM.prototype.registrarInterface = registrarInterface;
CompiladorLLVM.prototype.registrarMetodosSobrescritos = registrarMetodosSobrescritos;
CompiladorLLVM.prototype.tipoFuncaoDe = tipoFuncaoDe;
CompiladorLLVM.prototype.tiposLlvmIguais = tiposLlvmIguais;
CompiladorLLVM.prototype.assinaturasCompativeis = assinaturasCompativeis;
CompiladorLLVM.prototype.resolverImplementacaoMetodo = resolverImplementacaoMetodo;
CompiladorLLVM.prototype.classeDescendeDe = classeDescendeDe;
CompiladorLLVM.prototype.classeImplementaInterface = classeImplementaInterface;
CompiladorLLVM.prototype.obterDespachoVirtual = obterDespachoVirtual;
CompiladorLLVM.prototype.obterDespachoInterface = obterDespachoInterface;
CompiladorLLVM.prototype.preencherDespachos = preencherDespachos;
CompiladorLLVM.prototype.instanciarClasse = instanciarClasse;
CompiladorLLVM.prototype.chamarMetodoInstancia = chamarMetodoInstancia;
CompiladorLLVM.prototype.larguraInteira = larguraInteira;
CompiladorLLVM.prototype.larguraTipoInteiro = larguraTipoInteiro;
CompiladorLLVM.prototype.coagirEscalar = coagirEscalar;
CompiladorLLVM.prototype.igualarLargurasInteiras = igualarLargurasInteiras;
CompiladorLLVM.prototype.resolverMultiplicacao = resolverMultiplicacao;
CompiladorLLVM.prototype.resolverAdicao = resolverAdicao;
CompiladorLLVM.prototype.resolverSubtracao = resolverSubtracao;
CompiladorLLVM.prototype.resolverDivisao = resolverDivisao;
CompiladorLLVM.prototype.resolverDivisaoInteira = resolverDivisaoInteira;
CompiladorLLVM.prototype.resolverModulo = resolverModulo;
CompiladorLLVM.prototype.resolverExponenciacao = resolverExponenciacao;
CompiladorLLVM.prototype.compararTextos = compararTextos;
CompiladorLLVM.prototype.resolverIgualdade = resolverIgualdade;
CompiladorLLVM.prototype.obterLiteralTextoSeguro = obterLiteralTextoSeguro;
CompiladorLLVM.prototype.literalTextoArc = literalTextoArc;
CompiladorLLVM.prototype.garantirPonteiroTextoNaoNulo = garantirPonteiroTextoNaoNulo;
CompiladorLLVM.prototype.textoDeLogico = textoDeLogico;
CompiladorLLVM.prototype.textoParaExibir = textoParaExibir;
CompiladorLLVM.prototype.vetorComoQualquer = vetorComoQualquer;
CompiladorLLVM.prototype.normalizarOperandoParaTextoSeguro = normalizarOperandoParaTextoSeguro;
CompiladorLLVM.prototype.chamarMetodoTexto = chamarMetodoTexto;
CompiladorLLVM.prototype.chamarFuncaoTexto = chamarFuncaoTexto;
CompiladorLLVM.prototype.caractereDeTexto = caractereDeTexto;
CompiladorLLVM.prototype.tamanhoDeTexto = tamanhoDeTexto;
CompiladorLLVM.prototype.parsearTemplateString = parsearTemplateString;
CompiladorLLVM.prototype.resolverTextoInterpolado = resolverTextoInterpolado;
CompiladorLLVM.prototype.buscarFormatoLeia = buscarFormatoLeia;
CompiladorLLVM.prototype.chamarMetodoDicionario = chamarMetodoDicionario;
CompiladorLLVM.prototype.coletarDicionarioEmVetor = coletarDicionarioEmVetor;
CompiladorLLVM.prototype.embalarValorParaDicionario = embalarValorParaDicionario;
CompiladorLLVM.prototype.embalarValorEmHeap = embalarValorEmHeap;
CompiladorLLVM.prototype.ajustarQualquerAoTipoLlvm = ajustarQualquerAoTipoLlvm;
CompiladorLLVM.prototype.converterArgumentoParaEscalar = converterArgumentoParaEscalar;
CompiladorLLVM.prototype.funcaoPodeSerChamadaDireto = funcaoPodeSerChamadaDireto;
CompiladorLLVM.prototype.tipoVetorInferido = tipoVetorInferido;
CompiladorLLVM.prototype.vetorParaTipo = vetorParaTipo;
CompiladorLLVM.prototype.declararGlobaisNivelSuperior = declararGlobaisNivelSuperior;
CompiladorLLVM.prototype.algumaClasseTemCampo = algumaClasseTemCampo;
CompiladorLLVM.prototype.chamarValorFuncao = chamarValorFuncao;
CompiladorLLVM.prototype.criarAllocaNuloTrampolim = criarAllocaNuloTrampolim;
CompiladorLLVM.prototype.criarValorFuncaoAnonima = criarValorFuncaoAnonima;
CompiladorLLVM.prototype.criarValorFuncaoNomeada = criarValorFuncaoNomeada;
CompiladorLLVM.prototype.encerrarCapturasCorpo = encerrarCapturasCorpo;
CompiladorLLVM.prototype.iniciarCapturasCorpo = iniciarCapturasCorpo;
CompiladorLLVM.prototype.preencherTrampolins = preencherTrampolins;
CompiladorLLVM.prototype.slotCelulaCapturada = slotCelulaCapturada;
CompiladorLLVM.prototype.algumaClasseTemMetodo = algumaClasseTemMetodo;
CompiladorLLVM.prototype.chamarMetodoObjetoQualquer = chamarMetodoObjetoQualquer;
CompiladorLLVM.prototype.definirPropriedadeQualquer = definirPropriedadeQualquer;
CompiladorLLVM.prototype.obterPropriedadeQualquer = obterPropriedadeQualquer;
CompiladorLLVM.prototype.preencherAcessosQualquer = preencherAcessosQualquer;
CompiladorLLVM.prototype.concluirGlobalNivelSuperior = concluirGlobalNivelSuperior;
CompiladorLLVM.prototype.liberarGlobaisNivelSuperior = liberarGlobaisNivelSuperior;
CompiladorLLVM.prototype.prepararGlobalNivelSuperior = prepararGlobalNivelSuperior;
CompiladorLLVM.prototype.registrarUsoGlobal = registrarUsoGlobal;
CompiladorLLVM.prototype.slotGlobalEmDeclaracao = slotGlobalEmDeclaracao;
CompiladorLLVM.prototype.chamarMetodoQualquer = chamarMetodoQualquer;
CompiladorLLVM.prototype.definirIndiceQualquer = definirIndiceQualquer;
CompiladorLLVM.prototype.obterIndiceQualquer = obterIndiceQualquer;
CompiladorLLVM.prototype.converterQualquerPara = converterQualquerPara;
CompiladorLLVM.prototype.ehOperandoQualquer = ehOperandoQualquer;
CompiladorLLVM.prototype.embalarComoQualquer = embalarComoQualquer;
CompiladorLLVM.prototype.obterDescritorQualquer = obterDescritorQualquer;
CompiladorLLVM.prototype.operandoComoQualquer = operandoComoQualquer;
CompiladorLLVM.prototype.operarQualquer = operarQualquer;
CompiladorLLVM.prototype.veracidadeQualquer = veracidadeQualquer;
CompiladorLLVM.prototype.tamElementoEmBytes = tamElementoEmBytes;
CompiladorLLVM.prototype.elementoVetorGerenciado = elementoVetorGerenciado;
CompiladorLLVM.prototype.tipoGerenciadoArc = tipoGerenciadoArc;
CompiladorLLVM.prototype.emitirArcReter = emitirArcReter;
CompiladorLLVM.prototype.emitirArcLiberar = emitirArcLiberar;
CompiladorLLVM.prototype.emitirArcAtribuir = emitirArcAtribuir;
CompiladorLLVM.prototype.obterDescritorArcClasse = obterDescritorArcClasse;
CompiladorLLVM.prototype.alocarObjetoArc = alocarObjetoArc;
CompiladorLLVM.prototype.iniciarQuadroArc = iniciarQuadroArc;
CompiladorLLVM.prototype.quadroArcAtual = quadroArcAtual;
CompiladorLLVM.prototype.registrarRetornoArc = registrarRetornoArc;
CompiladorLLVM.prototype.encerrarQuadroArc = encerrarQuadroArc;
CompiladorLLVM.prototype.retornoPonteiroEhProprio = retornoPonteiroEhProprio;
CompiladorLLVM.prototype.registrarFuncaoDeleguaArc = registrarFuncaoDeleguaArc;
CompiladorLLVM.prototype.instalarRastreamentoArc = instalarRastreamentoArc;
CompiladorLLVM.prototype.registrarTemporarioArc = registrarTemporarioArc;
CompiladorLLVM.prototype.liberarTemporariosInstrucaoArc = liberarTemporariosInstrucaoArc;
CompiladorLLVM.prototype.armazenarVariavelArc = armazenarVariavelArc;
CompiladorLLVM.prototype.slotEhDonoArc = slotEhDonoArc;
CompiladorLLVM.prototype.armazenarCampoArc = armazenarCampoArc;
CompiladorLLVM.prototype.consumirTemporarioArc = consumirTemporarioArc;
CompiladorLLVM.prototype.entrarInstrucaoArc = entrarInstrucaoArc;
CompiladorLLVM.prototype.sairInstrucaoArc = sairInstrucaoArc;
CompiladorLLVM.prototype.liberarTodosTemporariosArc = liberarTodosTemporariosArc;
CompiladorLLVM.prototype.atribuirDonoArc = atribuirDonoArc;
CompiladorLLVM.prototype.reterRetornoArc = reterRetornoArc;
CompiladorLLVM.prototype.finalizarQuadrosArc = finalizarQuadrosArc;
CompiladorLLVM.prototype.argumentosVetorCriar = argumentosVetorCriar;
CompiladorLLVM.prototype.escalarParaElemento = escalarParaElemento;
CompiladorLLVM.prototype.constTamElem = constTamElem;
CompiladorLLVM.prototype.chamarMetodoVetor = chamarMetodoVetor;
CompiladorLLVM.prototype.chamarMapear = chamarMapear;
CompiladorLLVM.prototype.chamarEncontrar = chamarEncontrar;
CompiladorLLVM.prototype.criarFuncaoNativa = criarFuncaoNativa;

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
