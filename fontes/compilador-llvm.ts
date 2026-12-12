import {
    Lexador,
    AvaliadorSintatico,
    Bloco,
    CabecalhoPrograma,
    Comentario,
    Expressao,
    ExpressaoRegular,
    Falhar,
    FimPara,
    FuncaoConstruto,
    FuncaoDeclaracao,
    InicioAlgoritmo,
    Isto,
    Tente,
    Declaracao,
    Separador,
    AjudaComoConstruto,
    ComentarioComoConstruto,
    TextoDocumentacao,
    Ajuda,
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
import { instalarFimDeInstrucaoArc, membrosArc } from './arc';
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

import { membrosConstrutosSecundarios } from './expressoes/construtos-secundarios';

import { FORMATOS_PRINTF, FORMATOS_SCANF, NOMES_BLOCOS } from './ajudantes/constantes-compilacao';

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

    // Tabelas constantes (ajudantes/constantes-compilacao.ts) e formatos de `scanf` já emitidos.
    printfFormatos = FORMATOS_PRINTF;
    scanfFormatos = FORMATOS_SCANF;
    scanfFormatosCarregados: Map<string, llvm.Constant> = new Map<string, llvm.Constant>();
    protected readonly NOMES_BLOCOS = NOMES_BLOCOS;

    constructor() {
        this.lexador = new Lexador();
        this.avaliadorSintatico = new AvaliadorSintatico();
        this.pilhaVariaveisEscopo = new PilhaVariaveisEscopo();
    }

    /**
     * Pequenos utilitários usados em várias visitas.
     */

    // Caminho absoluto do arquivo-fonte de um símbolo (pelo hash do arquivo), para a depuração.
    protected arquivoDeSimbolo(simbolo: any): string | undefined {
        const hash = simbolo?.hashArquivo as number | undefined;
        return hash !== undefined ? this.mapaHashParaCaminho.get(hash) : undefined;
    }

    // Guarda um valor em uma VariavelEscopo (ou não faz nada se o destino não for ponteiro).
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

    /**
     * Visitantes simples. Os demais visitantes de VisitanteDeleguaInterface são implementados
     * nos arquivos dos mixins (`visitarX: compilarX` nos objetos `membros...`), instalados no
     * protótipo pelo Object.assign no fim deste arquivo.
     */

    async visitarDeclaracaoCabecalhoPrograma(_: CabecalhoPrograma): Promise<any> {
        // Normalmente só marca metadados; não produz IR.
        return Promise.resolve();
    }

    async visitarDeclaracaoComentario(_: Comentario): Promise<any> {
        // Comentários não são tratados no LLVM.
        return Promise.resolve();
    }

    async visitarDeclaracaoDeExpressao(declaracao: Expressao): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
        await declaracao.expressao.aceitar(this);
        return Promise.resolve();
    }

    async visitarDeclaracaoAjuda(_: Ajuda): Promise<any> {
        // Sistema de ajuda em tempo de execução não tem mapeamento em IR.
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

    async visitarDeclaracaoTextoDocumentacao(_: TextoDocumentacao): Promise<any> {
        // Docstrings não geram IR.
        return Promise.resolve();
    }

    async visitarDeclaracaoTente(declaracao: Tente): Promise<any> {
        this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
        await this.compilarTente(declaracao);
        return Promise.resolve();
    }

    /** Contador para nomes únicos das variáveis temporárias criadas pelo compilador. */
    protected contadorTemporarias = 0;

    async visitarExpressaoDeleguaFuncao(expressao: FuncaoConstruto): Promise<any> {
        // Função anônima usada como valor (ver visitarExpressaoFuncaoConstruto).
        if (!this.montador || !this.modulo) return Promise.resolve(expressao);
        return this.criarValorFuncaoAnonima(expressao);
    }

    async visitarExpressaoAjuda(_: AjudaComoConstruto): Promise<any> {
        // Sistema de ajuda em tempo de execução não tem mapeamento em IR.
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

    async visitarExpressaoFimPara(_: FimPara): Promise<any> {
        // Marca fim de for; sem geração direta de IR.
        return Promise.resolve();
    }

    async visitarExpressaoIsto(_: Isto): Promise<any> {
        const istoEscopo = this.pilhaVariaveisEscopo.obterValor('isto');
        return Promise.resolve(istoEscopo ?? null);
    }

    async visitarExpressaoSeparador(_: Separador): Promise<any> {
        return Promise.resolve();
    }

    protected async visitarCorpoFuncao(
        funcaoConstruto: FuncaoConstruto,
        objetoLlvmFuncao: llvm.Function,
        parametrosDebug?: Array<{ arg: llvm.Value; nome: string; tipo: string; argNo: number; linha: number }>
    ) {
        return this.compilarCorpoFuncao(funcaoConstruto, objetoLlvmFuncao, parametrosDebug);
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

    async visitarExpressaoBloco(declaracao: Bloco): Promise<any> {
        for (const instrucao of declaracao.declaracoes) {
            await instrucao.aceitar(this);
        }
        return Promise.resolve();
    }

    visitarExpressaoComentario(_: ComentarioComoConstruto): Promise<any> | void {
        return Promise.resolve();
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
    membrosConstrutosSecundarios,
);

// Fim de instrução ARC: envolve os visitantes das instruções simples (ver arc.ts).
instalarFimDeInstrucaoArc(CompiladorLLVM);
