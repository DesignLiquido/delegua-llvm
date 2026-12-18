import { Classe, FuncaoDeclaracao, Importar, Var, Declaracao, ImportarComoConstruto, InterfaceDeclaracao } from '@designliquido/delegua';
import llvm from '@designliquido/llvm-bindings';
import { AnalisadorSemanticoLLVM } from '../analisador-semantico/analisador-semantico';
import { detectarModulosImportados } from '../bibliotecas-compilacao';
import { PilhaVariaveisEscopo } from '../pilha-variaveis-escopo';
import { VariavelEscopo } from '../variavel-escopo';
import { normalizarVetoresSemElemento } from '../vetores/vetores-sem-elemento';
import { AvaliadorSintaticoComTipagem, PassesModuloComRun } from '../interfaces';
import { resolverEMesclarDeclaracoes, ehImportacaoResolvida, criarContextoResolucao, registrarSimbolosImportados, normalizarCodigoImportacoes, prepararImportacoesLocais } from '../resolucao-importacoes';
import { ImportacoesLocais, renomearReferencias } from '../espacos-nomes';
import * as caminho from 'path';
import { ErroCompilador } from '../erros/erro-compilador';
import { arquiteturaLlvmDoTriplo } from '../alvos';
import { normalizarTiposReais } from '../ajudantes';
import { ajustarRetornoDeFuncoesQueDevolvemFuncao } from '../funcoes/funcoes-valor';
import { ajustarAvaliadorSintatico } from './ajustes-avaliador-sintatico';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Fases de `compilar`: estado, alvo, depuração, análise, geração de código e finalização.
 * Implementado como mixin de CompiladorLLVM.
 */

/**
 * Zera o estado de uma compilação anterior e cria o contexto, o módulo e o montador LLVM.
 */
export function prepararEstadoCompilacao(this: CompiladorLLVM): void {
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

    this.configurarAlvo();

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
}

/**
 * Triplo e disposição de memória do alvo: a plataforma nativa ou o alvo de compilação cruzada.
 */
export function configurarAlvo(this: CompiladorLLVM): void {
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
}

/**
 * Metadados DWARF (`-g`): arquivo e unidade de compilação, quando pedidos.
 */
export function iniciarDepuracao(
    this: CompiladorLLVM,
    emitirDebug: boolean,
    otimizar: boolean,
    nomeArquivoFonte?: string,
    diretorioArquivoFonte?: string
): void {
    // Inicializa metadados DWARF quando a emissão de debug foi solicitada.
    this.construtorDebug = null;
    this.arquivoDebug = null;
    this.unidadeCompilacaoDebug = null;
    this.cacheTiposDebug = new Map();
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
}

/**
 * Resolve importações, analisa o código (léxico, sintático e semântico) e devolve as declarações
 * do programa e os módulos embutidos que ele usa.
 */
export async function analisarPrograma(
    this: CompiladorLLVM,
    codigo: string[],
    diretorioBase?: string,
    nomeArquivoFonte?: string,
    diretorioArquivoFonte?: string
): Promise<{ declaracoes: Declaracao[]; modulosImportados: Set<string> }> {
    ajustarAvaliadorSintatico(this.avaliadorSintatico);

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
    contextoResolucao.prepararAvaliador = (avaliador) => ajustarAvaliadorSintatico(avaliador);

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

    return { declaracoes: todasDeclaracoes, modulosImportados };
}

/**
 * Gera o IR: funções nativas, importações, protótipos, globais, interfaces, classes, funções e o
 * ponto de entrada (ou a inicialização da biblioteca dinâmica), e preenche o que depende de tudo.
 */
export async function gerarCodigoPrograma(
    this: CompiladorLLVM,
    todasDeclaracoes: Declaracao[],
    modulosImportados: Set<string>,
    bibliotecaDinamica: boolean
): Promise<void> {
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
        let temIniciador = false;
        if (outrasDeclaracoes.length > 0) {
            await this.compilarCorpoEntrada('delegua_iniciar_biblioteca', outrasDeclaracoes, false);
            temIniciador = true;
        }
        emitirRegistroBiblioteca.call(this, declaracoesFuncoes, temIniciador);
    } else {
        await this.criarPontoEntrada(outrasDeclaracoes);
    }

    this.preencherDespachos();
    await this.preencherAcessosQualquer();
    this.preencherParaTextoClasses();
    this.preencherTrampolins();
}

/**
 * Emite `void delegua_registrar_biblioteca(void)` para bibliotecas dinâmicas (`--biblioteca`).
 * Registra cada função de nível superior com seu trampolim uniforme (`qualquer`) na tabela ABI
 * de `biblioteca_exportacao.c` e executa `delegua_iniciar_biblioteca`, se presente.
 */
function emitirRegistroBiblioteca(
    this: CompiladorLLVM,
    declaracoesFuncoes: FuncaoDeclaracao[],
    temIniciador: boolean
): void {
    const tipoVoid = llvm.Type.getVoidTy(this.contexto);
    const tipoRegistro = llvm.FunctionType.get(tipoVoid, [], false);
    const funcaoRegistro = llvm.Function.Create(
        tipoRegistro,
        llvm.Function.LinkageTypes.ExternalLinkage,
        'delegua_registrar_biblioteca',
        this.modulo
    );

    const bloco = llvm.BasicBlock.Create(this.contexto, 'entrada', funcaoRegistro);
    this.montador.SetInsertPoint(bloco);

    const ptr = this.montador.getPtrTy();
    const registrarExportacao = this.obterFuncaoRuntime(
        'delegua_abi_registrar_exportacao',
        tipoVoid,
        [ptr, ptr]
    );

    const nomesRegistrados = new Set<string>();
    for (const declaracao of declaracoesFuncoes) {
        const nome = declaracao.simbolo?.lexema;
        if (!nome || nome.startsWith('__') || nomesRegistrados.has(nome)) continue;
        const funcaoLlvm = this.modulo.getFunction(nome);
        if (!funcaoLlvm) continue;
        nomesRegistrados.add(nome);

        const trampolim = this.obterTrampolimFuncaoNomeada(funcaoLlvm, declaracao);
        const nomePtr = this.montador.CreateGlobalStringPtr(nome, `abi_nome_${nome}`);
        this.montador.CreateCall(registrarExportacao, [nomePtr, trampolim]);
    }

    if (temIniciador) {
        const iniciador = this.modulo.getFunction('delegua_iniciar_biblioteca');
        if (iniciador) {
            this.montador.CreateCall(iniciador, []);
        }
    }

    this.montador.CreateRetVoid();
}

/**
 * Verifica e otimiza o módulo, finaliza os metadados DWARF e devolve o IR em texto, com as opções
 * de ligação das bibliotecas FFI.
 */
export function finalizarModulo(this: CompiladorLLVM, otimizar: boolean): string {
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

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        prepararEstadoCompilacao: typeof prepararEstadoCompilacao;
        configurarAlvo: typeof configurarAlvo;
        iniciarDepuracao: typeof iniciarDepuracao;
        analisarPrograma: typeof analisarPrograma;
        gerarCodigoPrograma: typeof gerarCodigoPrograma;
        finalizarModulo: typeof finalizarModulo;
    }
}

export const membrosCompilar = {
    prepararEstadoCompilacao,
    configurarAlvo,
    iniciarDepuracao,
    analisarPrograma,
    gerarCodigoPrograma,
    finalizarModulo,
};
