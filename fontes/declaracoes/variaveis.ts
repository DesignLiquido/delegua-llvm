import { Chamada, Const, ConstMultiplo, Dicionario, Literal, Se, Var, VarMultiplo, Vetor, ImportarComoConstruto } from '@designliquido/delegua';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { declaradoComoVetorSemElemento } from '../vetores/vetores-sem-elemento';
import { anotadoComoTexto, podeSerCaractere, tipoEhInteiroDelegua, tipoEhVetor, tipoElementoVetor, ehValorLlvm, tipoEhPonteiro } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Declarações de variáveis e constantes (`var`, `const`, e as de vários nomes).
 * Implementado como mixin de CompiladorLLVM.
 */

// Categoria dos tipos escalares anotados, como no núcleo (tiposCompativeis): os números são
// compatíveis entre si (`var i: inteiro = 2.7` vale 2).
const CATEGORIAS_ESCALARES: { [tipo: string]: string } = {
    inteiro: 'número',
    número: 'número',
    numero: 'número',
    longo: 'número',
    real: 'número',
    decimal: 'número',
    lógico: 'lógico',
    logico: 'lógico',
    texto: 'texto',
    caractere: 'texto',
};

/**
 * Tipo do valor de um inicializador que o compilador conhece com certeza, como o núcleo o
 * descreve (`texto`, `caractere`, `número`, `lógico`, `vetor`, `dicionário` ou o nome da
 * classe). Undefined quando só se sabe em tempo de execução (variáveis, chamadas de função, nulo).
 */
function tipoCertoDoInicializador(compilador: CompiladorLLVM, construto: unknown): string | undefined {
    if (construto instanceof Literal) {
        const valor = construto.valor;
        if (typeof valor === 'string') return (construto as any).delimitadorTexto === "'" ? 'caractere' : 'texto';
        if (typeof valor === 'number') return 'número';
        if (typeof valor === 'boolean') return 'lógico';
        return undefined;
    }
    if (construto instanceof Vetor) return 'vetor';
    if (construto instanceof Dicionario) return 'dicionário';
    // Instanciação (`P()`): a chamada de uma classe declarada.
    const nomeChamado = construto instanceof Chamada ? (construto.entidadeChamada as any)?.simbolo?.lexema : undefined;
    if (nomeChamado && compilador.ehTipoObjeto(nomeChamado)) return nomeChamado;
    return undefined;
}

/**
 * Variável ou constante de tipo escalar anotado (`inteiro`, `texto`, `lógico`...) cujo inicializador
 * certamente não cabe no tipo: a mensagem que o núcleo lança em tempo de execução (issue #1546).
 */
function descreverIncompatibilidadeEscalar(
    compilador: CompiladorLLVM,
    declaracao: Var | Const,
    descricao: 'Variável' | 'Constante'
): string | undefined {
    if (!declaracao.tipoExplicito) return undefined;
    const anotacao: string = (declaracao as any).anotacaoOriginal ?? declaracao.tipo;
    const categoriaAnotada = CATEGORIAS_ESCALARES[anotacao];
    if (!categoriaAnotada) return undefined;
    const tipoValor = tipoCertoDoInicializador(compilador, declaracao.inicializador);
    if (!tipoValor) return undefined;
    // `caractere` aceita um texto de uma letra (issue #1537).
    const textoDeUmaLetra =
        tipoValor === 'texto' && [...String((declaracao.inicializador as Literal).valor)].length === 1;
    const compativel =
        anotacao === 'caractere'
            ? tipoValor === 'caractere' || textoDeUmaLetra
            : CATEGORIAS_ESCALARES[tipoValor] === categoriaAnotada;
    if (compativel) return undefined;
    return `${descricao} '${declaracao.simbolo.lexema}' é do tipo '${anotacao}' e não pode receber um valor do tipo '${tipoValor}'.`;
}

export async function compilarDeclaracaoVar(this: CompiladorLLVM, declaracao: Var): Promise<any> {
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
    if (tipoVariavel === 'qualquer' && declaracao.inicializador && !declaradoComoVetorSemElemento(declaracao)) {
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
    const incompatibilidadeEscalar = descreverIncompatibilidadeEscalar(this, declaracao, 'Variável');
    if (incompatibilidadeEscalar) this.lancarMensagemFixa(incompatibilidadeEscalar);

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

    // Sem inicializador (`var x: inteiro`): nulo; escalares nativos não o representam e valem zero.
    if (!declaracao.inicializador) {
        const tipoLlvmSemValor =
            this.ehTipoObjeto(tipoVariavel) || tipoEhVetor(tipoVariavel)
                ? this.montador.getPtrTy()
                : this.obterTipoLlvm(tipoVariavel);
        const allocaSemValor = this.criarAllocaNoBlocoEntrada(tipoLlvmSemValor, declaracao.simbolo.lexema, true);
        this.armazenarVariavelArc(allocaSemValor, llvm.Constant.getNullValue(tipoLlvmSemValor), tipoVariavel);
        this.emitirDeclaracaoVariavelDebug(
            allocaSemValor,
            declaracao.simbolo.lexema,
            tipoVariavel,
            (declaracao.simbolo as any).linha ?? 0
        );
        const variavelSemValor = new VariavelEscopo(allocaSemValor, declaracao, tipoVariavel);
        variavelSemValor.tipoExplicito = !!declaracao.tipoExplicito;
        variavelSemValor.converteCaractere = declaracao.tipoExplicito && anotadoComoTexto(tipoVariavel, declaracao);
        this.pilhaVariaveisEscopo.topoDaPilha().set(declaracao.simbolo.lexema, variavelSemValor);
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
        this.emitirDeclaracaoVariavelDebug(
            allocaVariavel,
            declaracao.simbolo.lexema,
            tipoVariavel,
            (declaracao.simbolo as any).linha ?? 0
        );
        const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
        topoDaPilha.set(declaracao.simbolo.lexema, new VariavelEscopo(allocaVariavel, undefined, tipoVariavel));
        return Promise.resolve();
    }

    // Declaração de vetor: var numeros = [1, 2, 3]  ou  var numeros: inteiro[] = [...]
    if (tipoEhVetor(tipoVariavel)) {
        // Propaga o tipo declarado para o inicializador, pois o parser pode inferir
        // tipo diferente (ex.: inteiro[] declarado mas inicializador com tipo número[]).
        const nomeVariavel = declaracao.simbolo.lexema;
        // Tipos compostos (Delégua 1.30): literal com elemento certamente incompatível com o
        // tipo anotado lança a exceção do núcleo (capturável por `tente`).
        if (declaracao.tipoExplicito) {
            const incompatibilidade = this.descreverIncompatibilidadeLiteral(
                nomeVariavel,
                tipoVariavel,
                declaracao.inicializador
            );
            if (incompatibilidade) this.lancarMensagemFixa(incompatibilidade);
        }
        if (declaracao.inicializador instanceof Vetor) {
            const tipoElementoDeclarado = tipoElementoVetor(tipoVariavel);
            (declaracao.inicializador as Vetor).tipo = `${tipoElementoDeclarado}[]`;
            // Vetor de vetores (`inteiro[][]`): os literais internos também.
            this.tiparLiteralVetor(declaracao.inicializador, tipoVariavel);
        }
        const inicializadorVetor = await declaracao.inicializador.aceitar(this);
        const vetorPtr =
            this.vetorParaTipo(
                inicializadorVetor,
                this.resolverTipoConstruto(declaracao.inicializador),
                tipoVariavel,
                declaracao.tipoExplicito ? nomeVariavel : undefined
            ) ?? this.ponteiroParaVetor(inicializadorVetor);
        const allocaVetor = this.criarAllocaNoBlocoEntrada(
            this.montador.getPtrTy(),
            declaracao.simbolo.lexema,
            true
        );
        this.armazenarVariavelArc(allocaVetor, vetorPtr, tipoVariavel);
        const topoDaPilha = this.pilhaVariaveisEscopo.topoDaPilha();
        const variavelVetor = new VariavelEscopo(allocaVetor, undefined, tipoVariavel);
        variavelVetor.tipoExplicito = !!declaracao.tipoExplicito;
        topoDaPilha.set(nomeVariavel, variavelVetor);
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
    // `var v: texto = 'a'`: o caractere vira texto, como no interpretador.
    const converteCaractere = declaracao.tipoExplicito && anotadoComoTexto(tipoVariavel, declaracao);
    if (converteCaractere && podeSerCaractere(declaracao.inicializador) && ehValorLlvm(valorOuReferenciaVariavel)) {
        valorOuReferenciaVariavel = this.textoSemCaractere(valorOuReferenciaVariavel as llvm.Value);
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
    variavelEscopo.converteCaractere = converteCaractere;
    topoDaPilha.set(declaracao.simbolo.lexema, variavelEscopo);

    return Promise.resolve();
}

export async function compilarDeclaracaoConst(this: CompiladorLLVM, declaracao: Const): Promise<any> {
    // Tratar similar a var mas imutável. Aloca e armazena o inicializador.
    const tipoVariavel =
        declaracao.tipo === 'qualquer' ? this.resolverTipoConstruto(declaracao.inicializador) : declaracao.tipo;
    const tipoLlvm = this.obterTipoLlvm(tipoVariavel);
    const linhaConst = (declaracao.simbolo as any).linha ?? 0;
    this.definirLocalizacaoDebug(linhaConst, 0);
    const incompatibilidadeEscalar = descreverIncompatibilidadeEscalar(this, declaracao, 'Constante');
    if (incompatibilidadeEscalar) this.lancarMensagemFixa(incompatibilidadeEscalar);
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

    // `const c: texto = 'a'`: o caractere vira texto, como no interpretador.
    if (
        declaracao.tipoExplicito &&
        anotadoComoTexto(tipoVariavel, declaracao) &&
        podeSerCaractere(declaracao.inicializador) &&
        ehValorLlvm(valor)
    ) {
        valor = this.textoSemCaractere(valor);
    }
    this.armazenarVariavelArc(aloc, valor, tipoVariavel);
    this.emitirDeclaracaoVariavelDebug(aloc, declaracao.simbolo.lexema, tipoVariavel, linhaConst);

    const topo = this.pilhaVariaveisEscopo.topoDaPilha();
    const variavelEscopo = new VariavelEscopo(aloc, declaracao, tipoVariavel, true);
    topo.set(declaracao.simbolo.lexema, variavelEscopo);
    return Promise.resolve();
}

export async function compilarDeclaracaoConstMultiplo(this: CompiladorLLVM, declaracao: ConstMultiplo): Promise<any> {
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

export async function compilarDeclaracaoVarMultiplo(this: CompiladorLLVM, declaracao: VarMultiplo): Promise<any> {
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

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoVar: typeof compilarDeclaracaoVar;
        visitarDeclaracaoVar: typeof compilarDeclaracaoVar;
        compilarDeclaracaoConst: typeof compilarDeclaracaoConst;
        visitarDeclaracaoConst: typeof compilarDeclaracaoConst;
        compilarDeclaracaoConstMultiplo: typeof compilarDeclaracaoConstMultiplo;
        visitarDeclaracaoConstMultiplo: typeof compilarDeclaracaoConstMultiplo;
        compilarDeclaracaoVarMultiplo: typeof compilarDeclaracaoVarMultiplo;
        visitarDeclaracaoVarMultiplo: typeof compilarDeclaracaoVarMultiplo;
    }
}

export const membrosVariaveis = {
    compilarDeclaracaoVar,
    visitarDeclaracaoVar: compilarDeclaracaoVar,
    compilarDeclaracaoConst,
    visitarDeclaracaoConst: compilarDeclaracaoConst,
    compilarDeclaracaoConstMultiplo,
    visitarDeclaracaoConstMultiplo: compilarDeclaracaoConstMultiplo,
    compilarDeclaracaoVarMultiplo,
    visitarDeclaracaoVarMultiplo: compilarDeclaracaoVarMultiplo,
};
