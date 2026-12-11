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

import { AnalisadorSemanticoLLVM } from './analisador-semantico/analisador-semantico';
import { detectarModulosImportados } from './bibliotecas-compilacao';
import { PilhaVariaveisEscopo } from './pilha-variaveis-escopo';
import { VariavelEscopo } from './variavel-escopo';
import {
    descreverIncompatibilidadeLiteral,
    funcaoPodeSerChamadaDireto,
    tipoVetorInferido,
    verificarElementoVetorTipado,
    verificarLiteralParametroVetor,
    vetorComoQualquer,
    vetorParaTipo,
} from './vetores/vetores-tipados';
import { normalizarVetoresSemElemento } from './vetores/vetores-sem-elemento';
import { AvaliadorSintaticoComTipagem, OperandoInterface, PassesModuloComRun, TipoDeDialeto } from './interfaces';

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
    lancarMensagemFixa,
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
    textoDeObjetoLancado,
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
    tipoEhPonteiro,
} from './ajudantes';

import {
    obterTipoDebug,
    definirLocalizacaoDebug,
    criarSubprogramaDebug,
    finalizarSubprogramaDebug,
    obterArquivoDebugParaHash,
    emitirDeclaracaoVariavelDebug,
    emitirDeclaracaoParametroDebug,
} from './depuracao/depuracao';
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
} from './funcoes/funcoes-valor';
import {
    AcessoQualquer,
    algumaClasseTemCampo,
    algumaClasseTemMetodo,
    chamarMetodoObjetoQualquer,
    definirPropriedadeQualquer,
    obterPropriedadeQualquer,
    preencherAcessosQualquer,
    preencherParaTextoClasses,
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
} from './funcoes/funcoes-nativas';

/** Operador de atribuição composta → operador simples equivalente. */

import {
    declararTemporaria,
    construtoTemEfeitos,
    avaliarUmaVez,
    operadorSimplesDeComposto,
    atribuirElementoComOperador,
    elementoComOperandos,
    compilarAtribuicaoComposta,
    incrementarOuDecrementarMembro,
    compilarExpressaoAtribuicaoMultipla,
    compilarExpressaoDeAtribuicao,
    resolverGepPropriedadeAlvo,
    compilarExpressaoDefinirValor,
} from './atribuicoes/atribuicoes';
import {
    compilarExpressaoAcessoIndiceVariavel,
    compilarExpressaoAcessoElementoMatriz,
    compilarExpressaoAtribuicaoPorIndice,
    compilarExpressaoAtribuicaoPorIndicesMatriz,
    verificarIndiceLeituraVetor,
    carregarPonteiroElementosVetor,
} from './vetores/indices';
import {
    compilarExpressaoAcessoIntervaloVariavel,
    compilarIntervaloTempoExecucao,
    compilarExpressaoTupla,
    compilarExpressaoTuplaN,
} from './vetores/intervalos-e-tuplas';
import {
    compilarDeclaracaoEnquanto,
    compilarDeclaracaoFazer,
    compilarDeclaracaoPara,
    compilarDeclaracaoParaCada,
    extrairNomesVariaveisIteracao,
    criarVariavelEscopoIteracao,
    executarCorpoParaCada,
    compilarExpressaoSustar,
    compilarExpressaoContinua,
} from './controle-fluxo/lacos';
import {
    compilarDeclaracaoSe,
    compilarDeclaracaoEscolha,
    escolhaPodeUsarSwitchNativo,
    construirComparacaoCaso,
    criarBlocosCasosEscolha,
    obterProximoBloco,
    tipoTernario,
    avaliarRamoTernario,
    obterTipoValorTernario,
    compilarExpressaoSeTernario,
    compilarExpressaoElvis,
} from './controle-fluxo/condicionais';
import {
    compilarDeclaracaoVar,
    compilarDeclaracaoConst,
    compilarDeclaracaoConstMultiplo,
    compilarDeclaracaoVarMultiplo,
} from './declaracoes/variaveis';
import {
    compilarDeclaracaoEscreva,
    compilarDeclaracaoEscrevaMesmaLinha,
    ehLeituraDeDicionario,
    formatoNumericoPeloTipoLlvm,
} from './escrita/escreva';

import {
    compilarExpressaoDeChamada,
    agruparArgumentosVariadicos,
    resolverPonteiroDeFuncao,
    compilarLambda,
    carregarArgumentoTexto,
    carregarArgumentoInteiro,
    chamarAleatorioEntre,
    carregarArgumentoNumero,
    carregarArgumentoLogicoComoInteiro,
} from './chamadas/chamadas';
import {
    compilarExpressaoBinaria,
    compilarExpressaoLogica,
    compilarExpressaoUnaria,
    compilarExpressaoAgrupamento,
} from './expressoes/operadores';
import {
    compilarDeclaracaoClasse,
    tipoRetornoMetodo,
    compilarExpressaoSuper,
} from './declaracoes/classes';
import {
    compilarExpressaoVetor,
    elementosVetorSaoQualquer,
    compilarExpressaoDicionario,
    compilarExpressaoListaCompreensao,
} from './expressoes/literais-colecoes';
import {
    compilarDeclaracaoDefinicaoFuncao,
    declararPrototipoFuncao,
    compilarCorpoFuncao,
    inferirTipoRetornoCorpo,
    compilarExpressaoRetornar,
    compilarExpressaoFuncaoConstruto,
} from './funcoes/definicao';
import {
    compilarExpressaoAcessoMetodo,
    compilarExpressaoAcessoMetodoOuPropriedade,
    compilarExpressaoAcessoPropriedade,
} from './expressoes/acesso-membros';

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
    preencherParaTextoClasses: typeof preencherParaTextoClasses;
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
    descreverIncompatibilidadeLiteral: typeof descreverIncompatibilidadeLiteral;
    verificarElementoVetorTipado: typeof verificarElementoVetorTipado;
    verificarLiteralParametroVetor: typeof verificarLiteralParametroVetor;
    lancarMensagemFixa: typeof lancarMensagemFixa;
    textoDeObjetoLancado: typeof textoDeObjetoLancado;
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

    // atribuicoes/atribuicoes.ts
    declararTemporaria: typeof declararTemporaria;
    construtoTemEfeitos: typeof construtoTemEfeitos;
    avaliarUmaVez: typeof avaliarUmaVez;
    operadorSimplesDeComposto: typeof operadorSimplesDeComposto;
    atribuirElementoComOperador: typeof atribuirElementoComOperador;
    elementoComOperandos: typeof elementoComOperandos;
    compilarAtribuicaoComposta: typeof compilarAtribuicaoComposta;
    incrementarOuDecrementarMembro: typeof incrementarOuDecrementarMembro;
    compilarExpressaoAtribuicaoMultipla: typeof compilarExpressaoAtribuicaoMultipla;
    compilarExpressaoDeAtribuicao: typeof compilarExpressaoDeAtribuicao;
    resolverGepPropriedadeAlvo: typeof resolverGepPropriedadeAlvo;
    compilarExpressaoDefinirValor: typeof compilarExpressaoDefinirValor;
    // vetores/indices.ts
    compilarExpressaoAcessoIndiceVariavel: typeof compilarExpressaoAcessoIndiceVariavel;
    compilarExpressaoAcessoElementoMatriz: typeof compilarExpressaoAcessoElementoMatriz;
    compilarExpressaoAtribuicaoPorIndice: typeof compilarExpressaoAtribuicaoPorIndice;
    compilarExpressaoAtribuicaoPorIndicesMatriz: typeof compilarExpressaoAtribuicaoPorIndicesMatriz;
    verificarIndiceLeituraVetor: typeof verificarIndiceLeituraVetor;
    carregarPonteiroElementosVetor: typeof carregarPonteiroElementosVetor;
    // vetores/intervalos-e-tuplas.ts
    compilarExpressaoAcessoIntervaloVariavel: typeof compilarExpressaoAcessoIntervaloVariavel;
    compilarIntervaloTempoExecucao: typeof compilarIntervaloTempoExecucao;
    compilarExpressaoTupla: typeof compilarExpressaoTupla;
    compilarExpressaoTuplaN: typeof compilarExpressaoTuplaN;
    // controle-fluxo/lacos.ts
    compilarDeclaracaoEnquanto: typeof compilarDeclaracaoEnquanto;
    compilarDeclaracaoFazer: typeof compilarDeclaracaoFazer;
    compilarDeclaracaoPara: typeof compilarDeclaracaoPara;
    compilarDeclaracaoParaCada: typeof compilarDeclaracaoParaCada;
    extrairNomesVariaveisIteracao: typeof extrairNomesVariaveisIteracao;
    criarVariavelEscopoIteracao: typeof criarVariavelEscopoIteracao;
    executarCorpoParaCada: typeof executarCorpoParaCada;
    compilarExpressaoSustar: typeof compilarExpressaoSustar;
    compilarExpressaoContinua: typeof compilarExpressaoContinua;
    // controle-fluxo/condicionais.ts
    compilarDeclaracaoSe: typeof compilarDeclaracaoSe;
    compilarDeclaracaoEscolha: typeof compilarDeclaracaoEscolha;
    escolhaPodeUsarSwitchNativo: typeof escolhaPodeUsarSwitchNativo;
    construirComparacaoCaso: typeof construirComparacaoCaso;
    criarBlocosCasosEscolha: typeof criarBlocosCasosEscolha;
    obterProximoBloco: typeof obterProximoBloco;
    tipoTernario: typeof tipoTernario;
    avaliarRamoTernario: typeof avaliarRamoTernario;
    obterTipoValorTernario: typeof obterTipoValorTernario;
    compilarExpressaoSeTernario: typeof compilarExpressaoSeTernario;
    compilarExpressaoElvis: typeof compilarExpressaoElvis;
    // declaracoes/variaveis.ts
    compilarDeclaracaoVar: typeof compilarDeclaracaoVar;
    compilarDeclaracaoConst: typeof compilarDeclaracaoConst;
    compilarDeclaracaoConstMultiplo: typeof compilarDeclaracaoConstMultiplo;
    compilarDeclaracaoVarMultiplo: typeof compilarDeclaracaoVarMultiplo;
    // escrita/escreva.ts
    compilarDeclaracaoEscreva: typeof compilarDeclaracaoEscreva;
    compilarDeclaracaoEscrevaMesmaLinha: typeof compilarDeclaracaoEscrevaMesmaLinha;
    ehLeituraDeDicionario: typeof ehLeituraDeDicionario;
    formatoNumericoPeloTipoLlvm: typeof formatoNumericoPeloTipoLlvm;

    // chamadas/chamadas.ts
    compilarExpressaoDeChamada: typeof compilarExpressaoDeChamada;
    agruparArgumentosVariadicos: typeof agruparArgumentosVariadicos;
    resolverPonteiroDeFuncao: typeof resolverPonteiroDeFuncao;
    compilarLambda: typeof compilarLambda;
    carregarArgumentoTexto: typeof carregarArgumentoTexto;
    carregarArgumentoInteiro: typeof carregarArgumentoInteiro;
    chamarAleatorioEntre: typeof chamarAleatorioEntre;
    carregarArgumentoNumero: typeof carregarArgumentoNumero;
    carregarArgumentoLogicoComoInteiro: typeof carregarArgumentoLogicoComoInteiro;
    // expressoes/operadores.ts
    compilarExpressaoBinaria: typeof compilarExpressaoBinaria;
    compilarExpressaoLogica: typeof compilarExpressaoLogica;
    compilarExpressaoUnaria: typeof compilarExpressaoUnaria;
    compilarExpressaoAgrupamento: typeof compilarExpressaoAgrupamento;
    // declaracoes/classes.ts
    compilarDeclaracaoClasse: typeof compilarDeclaracaoClasse;
    tipoRetornoMetodo: typeof tipoRetornoMetodo;
    compilarExpressaoSuper: typeof compilarExpressaoSuper;
    // expressoes/literais-colecoes.ts
    compilarExpressaoVetor: typeof compilarExpressaoVetor;
    elementosVetorSaoQualquer: typeof elementosVetorSaoQualquer;
    compilarExpressaoDicionario: typeof compilarExpressaoDicionario;
    compilarExpressaoListaCompreensao: typeof compilarExpressaoListaCompreensao;
    // funcoes/definicao.ts
    compilarDeclaracaoDefinicaoFuncao: typeof compilarDeclaracaoDefinicaoFuncao;
    declararPrototipoFuncao: typeof declararPrototipoFuncao;
    compilarCorpoFuncao: typeof compilarCorpoFuncao;
    inferirTipoRetornoCorpo: typeof inferirTipoRetornoCorpo;
    compilarExpressaoRetornar: typeof compilarExpressaoRetornar;
    compilarExpressaoFuncaoConstruto: typeof compilarExpressaoFuncaoConstruto;
    // expressoes/acesso-membros.ts
    compilarExpressaoAcessoMetodo: typeof compilarExpressaoAcessoMetodo;
    compilarExpressaoAcessoMetodoOuPropriedade: typeof compilarExpressaoAcessoMetodoOuPropriedade;
    compilarExpressaoAcessoPropriedade: typeof compilarExpressaoAcessoPropriedade;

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
        fatiar: 'texto',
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
                    // Objeto `qualquer` e primitiva com tipos de retorno diferentes em mais de
                    // um tipo (ex.: `fatiar` de texto e de vetor): o avaliador escolheria o
                    // primeiro tipo registrado (texto), e desde Delégua 1.30 rejeitaria depois
                    // métodos de vetor no resultado. O tipo só é conhecido em execução.
                    const tipoObjeto = entidadeChamada?.objeto?.tipo;
                    if (!tipoObjeto || tipoObjeto === 'qualquer') {
                        const nomePrimitiva = entidadeChamada?.simbolo?.lexema;
                        const primitivasConhecidas = avaliadorSintaticoComTipagem.primitivasConhecidas || {};
                        const tiposRetorno = new Set<string>();
                        for (const tipoPrimitiva of Object.keys(primitivasConhecidas)) {
                            const informacao = primitivasConhecidas[tipoPrimitiva]?.[nomePrimitiva];
                            if (informacao) tiposRetorno.add(informacao.tipo);
                        }
                        if (tiposRetorno.size > 1) return 'qualquer';
                    }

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

            // Desde Delégua 1.30, o avaliador também rejeita primitivas inexistentes ao
            // resolver a chamada (não só ao inferir o tipo de variáveis). Os métodos de
            // texto que só o compilador implementa viram `AcessoMetodo` com o tipo de retorno.
            const resolucaoOriginal =
                avaliadorSintaticoComTipagem.resolverEntidadeChamadaAcessoMetodoOuPropriedade?.bind(
                    avaliadorSintaticoComTipagem
                );
            if (resolucaoOriginal) {
                avaliadorSintaticoComTipagem.resolverEntidadeChamadaAcessoMetodoOuPropriedade = (
                    entidadeChamada: any
                ) => {
                    try {
                        return resolucaoOriginal(entidadeChamada);
                    } catch (erro) {
                        const nomeMembro = entidadeChamada?.simbolo?.lexema;
                        const tipoEmbutido =
                            entidadeChamada?.tipo === 'texto'
                                ? CompiladorLLVM.TIPOS_RETORNO_METODOS_TEXTO[nomeMembro]
                                : undefined;
                        if (tipoEmbutido) {
                            return new AcessoMetodo(
                                entidadeChamada.hashArquivo,
                                entidadeChamada.objeto,
                                nomeMembro,
                                tipoEmbutido
                            );
                        }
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
        this.funcoesParaTextoClasse = new Map();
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
        this.preencherParaTextoClasses();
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
CompiladorLLVM.prototype.descreverIncompatibilidadeLiteral = descreverIncompatibilidadeLiteral;
CompiladorLLVM.prototype.verificarElementoVetorTipado = verificarElementoVetorTipado;
CompiladorLLVM.prototype.verificarLiteralParametroVetor = verificarLiteralParametroVetor;
CompiladorLLVM.prototype.lancarMensagemFixa = lancarMensagemFixa;
CompiladorLLVM.prototype.textoDeObjetoLancado = textoDeObjetoLancado;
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
CompiladorLLVM.prototype.preencherParaTextoClasses = preencherParaTextoClasses;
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

// Mixins: visitantes e auxiliares extraídos por assunto (atribuições, índices, laços...).
CompiladorLLVM.prototype.declararTemporaria = declararTemporaria;
CompiladorLLVM.prototype.construtoTemEfeitos = construtoTemEfeitos;
CompiladorLLVM.prototype.avaliarUmaVez = avaliarUmaVez;
CompiladorLLVM.prototype.operadorSimplesDeComposto = operadorSimplesDeComposto;
CompiladorLLVM.prototype.atribuirElementoComOperador = atribuirElementoComOperador;
CompiladorLLVM.prototype.elementoComOperandos = elementoComOperandos;
CompiladorLLVM.prototype.compilarAtribuicaoComposta = compilarAtribuicaoComposta;
CompiladorLLVM.prototype.incrementarOuDecrementarMembro = incrementarOuDecrementarMembro;
CompiladorLLVM.prototype.compilarExpressaoAtribuicaoMultipla = compilarExpressaoAtribuicaoMultipla;
CompiladorLLVM.prototype.compilarExpressaoDeAtribuicao = compilarExpressaoDeAtribuicao;
CompiladorLLVM.prototype.resolverGepPropriedadeAlvo = resolverGepPropriedadeAlvo;
CompiladorLLVM.prototype.compilarExpressaoDefinirValor = compilarExpressaoDefinirValor;
CompiladorLLVM.prototype.compilarExpressaoAcessoIndiceVariavel = compilarExpressaoAcessoIndiceVariavel;
CompiladorLLVM.prototype.compilarExpressaoAcessoElementoMatriz = compilarExpressaoAcessoElementoMatriz;
CompiladorLLVM.prototype.compilarExpressaoAtribuicaoPorIndice = compilarExpressaoAtribuicaoPorIndice;
CompiladorLLVM.prototype.compilarExpressaoAtribuicaoPorIndicesMatriz = compilarExpressaoAtribuicaoPorIndicesMatriz;
CompiladorLLVM.prototype.verificarIndiceLeituraVetor = verificarIndiceLeituraVetor;
CompiladorLLVM.prototype.carregarPonteiroElementosVetor = carregarPonteiroElementosVetor;
CompiladorLLVM.prototype.compilarExpressaoAcessoIntervaloVariavel = compilarExpressaoAcessoIntervaloVariavel;
CompiladorLLVM.prototype.compilarIntervaloTempoExecucao = compilarIntervaloTempoExecucao;
CompiladorLLVM.prototype.compilarExpressaoTupla = compilarExpressaoTupla;
CompiladorLLVM.prototype.compilarExpressaoTuplaN = compilarExpressaoTuplaN;
CompiladorLLVM.prototype.compilarDeclaracaoEnquanto = compilarDeclaracaoEnquanto;
CompiladorLLVM.prototype.compilarDeclaracaoFazer = compilarDeclaracaoFazer;
CompiladorLLVM.prototype.compilarDeclaracaoPara = compilarDeclaracaoPara;
CompiladorLLVM.prototype.compilarDeclaracaoParaCada = compilarDeclaracaoParaCada;
CompiladorLLVM.prototype.extrairNomesVariaveisIteracao = extrairNomesVariaveisIteracao;
CompiladorLLVM.prototype.criarVariavelEscopoIteracao = criarVariavelEscopoIteracao;
CompiladorLLVM.prototype.executarCorpoParaCada = executarCorpoParaCada;
CompiladorLLVM.prototype.compilarExpressaoSustar = compilarExpressaoSustar;
CompiladorLLVM.prototype.compilarExpressaoContinua = compilarExpressaoContinua;
CompiladorLLVM.prototype.compilarDeclaracaoSe = compilarDeclaracaoSe;
CompiladorLLVM.prototype.compilarDeclaracaoEscolha = compilarDeclaracaoEscolha;
CompiladorLLVM.prototype.escolhaPodeUsarSwitchNativo = escolhaPodeUsarSwitchNativo;
CompiladorLLVM.prototype.construirComparacaoCaso = construirComparacaoCaso;
CompiladorLLVM.prototype.criarBlocosCasosEscolha = criarBlocosCasosEscolha;
CompiladorLLVM.prototype.obterProximoBloco = obterProximoBloco;
CompiladorLLVM.prototype.tipoTernario = tipoTernario;
CompiladorLLVM.prototype.avaliarRamoTernario = avaliarRamoTernario;
CompiladorLLVM.prototype.obterTipoValorTernario = obterTipoValorTernario;
CompiladorLLVM.prototype.compilarExpressaoSeTernario = compilarExpressaoSeTernario;
CompiladorLLVM.prototype.compilarExpressaoElvis = compilarExpressaoElvis;
CompiladorLLVM.prototype.compilarDeclaracaoVar = compilarDeclaracaoVar;
CompiladorLLVM.prototype.compilarDeclaracaoConst = compilarDeclaracaoConst;
CompiladorLLVM.prototype.compilarDeclaracaoConstMultiplo = compilarDeclaracaoConstMultiplo;
CompiladorLLVM.prototype.compilarDeclaracaoVarMultiplo = compilarDeclaracaoVarMultiplo;
CompiladorLLVM.prototype.compilarDeclaracaoEscreva = compilarDeclaracaoEscreva;
CompiladorLLVM.prototype.compilarDeclaracaoEscrevaMesmaLinha = compilarDeclaracaoEscrevaMesmaLinha;
CompiladorLLVM.prototype.ehLeituraDeDicionario = ehLeituraDeDicionario;
CompiladorLLVM.prototype.formatoNumericoPeloTipoLlvm = formatoNumericoPeloTipoLlvm;

// Mixins: visitantes e auxiliares extraídos por assunto (chamadas, operadores, classes, literais de coleções, funções, membros).
CompiladorLLVM.prototype.compilarExpressaoDeChamada = compilarExpressaoDeChamada;
CompiladorLLVM.prototype.agruparArgumentosVariadicos = agruparArgumentosVariadicos;
CompiladorLLVM.prototype.resolverPonteiroDeFuncao = resolverPonteiroDeFuncao;
CompiladorLLVM.prototype.compilarLambda = compilarLambda;
CompiladorLLVM.prototype.carregarArgumentoTexto = carregarArgumentoTexto;
CompiladorLLVM.prototype.carregarArgumentoInteiro = carregarArgumentoInteiro;
CompiladorLLVM.prototype.chamarAleatorioEntre = chamarAleatorioEntre;
CompiladorLLVM.prototype.carregarArgumentoNumero = carregarArgumentoNumero;
CompiladorLLVM.prototype.carregarArgumentoLogicoComoInteiro = carregarArgumentoLogicoComoInteiro;
CompiladorLLVM.prototype.compilarExpressaoBinaria = compilarExpressaoBinaria;
CompiladorLLVM.prototype.compilarExpressaoLogica = compilarExpressaoLogica;
CompiladorLLVM.prototype.compilarExpressaoUnaria = compilarExpressaoUnaria;
CompiladorLLVM.prototype.compilarExpressaoAgrupamento = compilarExpressaoAgrupamento;
CompiladorLLVM.prototype.compilarDeclaracaoClasse = compilarDeclaracaoClasse;
CompiladorLLVM.prototype.tipoRetornoMetodo = tipoRetornoMetodo;
CompiladorLLVM.prototype.compilarExpressaoSuper = compilarExpressaoSuper;
CompiladorLLVM.prototype.compilarExpressaoVetor = compilarExpressaoVetor;
CompiladorLLVM.prototype.elementosVetorSaoQualquer = elementosVetorSaoQualquer;
CompiladorLLVM.prototype.compilarExpressaoDicionario = compilarExpressaoDicionario;
CompiladorLLVM.prototype.compilarExpressaoListaCompreensao = compilarExpressaoListaCompreensao;
CompiladorLLVM.prototype.compilarDeclaracaoDefinicaoFuncao = compilarDeclaracaoDefinicaoFuncao;
CompiladorLLVM.prototype.declararPrototipoFuncao = declararPrototipoFuncao;
CompiladorLLVM.prototype.compilarCorpoFuncao = compilarCorpoFuncao;
CompiladorLLVM.prototype.inferirTipoRetornoCorpo = inferirTipoRetornoCorpo;
CompiladorLLVM.prototype.compilarExpressaoRetornar = compilarExpressaoRetornar;
CompiladorLLVM.prototype.compilarExpressaoFuncaoConstruto = compilarExpressaoFuncaoConstruto;
CompiladorLLVM.prototype.compilarExpressaoAcessoMetodo = compilarExpressaoAcessoMetodo;
CompiladorLLVM.prototype.compilarExpressaoAcessoMetodoOuPropriedade = compilarExpressaoAcessoMetodoOuPropriedade;
CompiladorLLVM.prototype.compilarExpressaoAcessoPropriedade = compilarExpressaoAcessoPropriedade;
