import { Bloco, Declaracao, Expressao, Se } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APFloat, APInt, ConstantFP, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { tipoEhVetor, tipoEhPonteiro } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Avaliação e carga de valores: aceitar construtos, carregar ponteiros, condições, alocações e funções do tempo de execução.
 * Implementado como mixin de CompiladorLLVM.
 */

export function extrairNomeValorLlvm(this: CompiladorLLVM, valor: llvm.Value): string {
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
export function garantirCondicaoI1(this: CompiladorLLVM, valor: llvm.Value): llvm.Value {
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

// Aceita (processa) todas as declarações de um bloco/arranjo.
export async function aceitarListaDeclaracoes(this: CompiladorLLVM, declaracoes: Declaracao[] | undefined): Promise<void> {
    if (!declaracoes) return;
    for (const declaracao of declaracoes) {
        await declaracao.aceitar(this);
    }
}

// Conveniência para aceitar (resolver) um construto e carregar seu valor se for VariavelEscopo.
export async function aceitarECarregar(
    this: CompiladorLLVM,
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

/**
 * Carrega um valor se ele for uma variável de escopo do tipo ponteiro.
 * Se o valor já for um llvm.Value direto, retorna ele mesmo.
 */
/**
 * Tipo de um valor já visitado. O tipo escalar que o compilador deu à variável prevalece sobre
 * o do avaliador sintático, que é `qualquer` para o que só o compilador conhece (ex.:
 * `var v = modulo.funcao()`): carregar o slot com outro tipo reinterpreta os seus bytes.
 */
export function tipoValorCarregado(this: CompiladorLLVM, valor: llvm.Value | VariavelEscopo, tipoConstruto: string): string {
    const escalares = ['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico'];
    return valor instanceof VariavelEscopo && escalares.includes(valor.tipo) ? valor.tipo : tipoConstruto;
}

/** Carrega uma condição (`se`, laços, ternário) e a converte para i1 pela veracidade do valor. */
export function carregarCondicao(this: CompiladorLLVM, valor: llvm.Value | VariavelEscopo, tipoConstruto: string, nomeLoad: string): llvm.Value {
    return this.garantirCondicaoI1(
        this.carregarValorSeNecessario(valor, this.tipoValorCarregado(valor, tipoConstruto), nomeLoad)
    );
}

export function carregarValorSeNecessario(
    this: CompiladorLLVM,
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
export async function processarDeclaracoesBloco(this: CompiladorLLVM, declaracoes: Declaracao[]): Promise<void> {
    for (const declaracao of declaracoes) {
        await declaracao.aceitar(this);
    }
}

// Declara (uma única vez por módulo) uma função C do tempo de execução e a devolve.
// Usado pelos métodos embutidos mais recentes, para não exigir um campo
// `funcaoX` + declaração em criarFuncaoNativa() para cada função.
export function obterFuncaoRuntime(this: CompiladorLLVM, nomeC: string, tipoRetorno: llvm.Type, tiposParametros: llvm.Type[]): llvm.FunctionCallee {
    const existente = this.funcoesRuntime.get(nomeC);
    if (existente) return existente;
    const tipoFuncao = llvm.FunctionType.get(tipoRetorno, tiposParametros, false);
    const funcao = this.modulo.getOrInsertFunction(nomeC, tipoFuncao);
    this.funcoesRuntime.set(nomeC, funcao);
    return funcao;
}

// Converte um inteiro C (0/1) em lógico (i1).
export function inteiroParaLogico(this: CompiladorLLVM, valor: llvm.Value, nome: string): llvm.Value {
    return this.montador.CreateICmpNE(valor, ConstantInt.get(this.contexto, new APInt(32, 0)), nome);
}

// Insere um alloca no bloco de entrada da função corrente, evitando
// que allocas emitidos dentro de loops consumam stack a cada iteração.
export function criarAllocaNoBlocoEntrada(
    this: CompiladorLLVM,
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

export function carregarPtrClasseSePreciso(this: CompiladorLLVM, objVar: VariavelEscopo): llvm.Value {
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

export async function compilarDeclaracaoDeExpressao(this: CompiladorLLVM, declaracao: Expressao): Promise<any> {
    this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
    await declaracao.expressao.aceitar(this);
    return Promise.resolve();
}

export async function compilarExpressaoBloco(this: CompiladorLLVM, declaracao: Bloco): Promise<any> {
    for (const instrucao of declaracao.declaracoes) {
        await instrucao.aceitar(this);
    }
    return Promise.resolve();
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        visitarExpressaoBloco: typeof compilarExpressaoBloco;
        visitarDeclaracaoDeExpressao: typeof compilarDeclaracaoDeExpressao;
        extrairNomeValorLlvm: typeof extrairNomeValorLlvm;
        garantirCondicaoI1: typeof garantirCondicaoI1;
        aceitarListaDeclaracoes: typeof aceitarListaDeclaracoes;
        aceitarECarregar: typeof aceitarECarregar;
        tipoValorCarregado: typeof tipoValorCarregado;
        carregarCondicao: typeof carregarCondicao;
        carregarValorSeNecessario: typeof carregarValorSeNecessario;
        processarDeclaracoesBloco: typeof processarDeclaracoesBloco;
        obterFuncaoRuntime: typeof obterFuncaoRuntime;
        inteiroParaLogico: typeof inteiroParaLogico;
        criarAllocaNoBlocoEntrada: typeof criarAllocaNoBlocoEntrada;
        carregarPtrClasseSePreciso: typeof carregarPtrClasseSePreciso;
    }
}

export const membrosCargaValores = {
    visitarExpressaoBloco: compilarExpressaoBloco,
    visitarDeclaracaoDeExpressao: compilarDeclaracaoDeExpressao,
    extrairNomeValorLlvm,
    garantirCondicaoI1,
    aceitarListaDeclaracoes,
    aceitarECarregar,
    tipoValorCarregado,
    carregarCondicao,
    carregarValorSeNecessario,
    processarDeclaracoesBloco,
    obterFuncaoRuntime,
    inteiroParaLogico,
    criarAllocaNoBlocoEntrada,
    carregarPtrClasseSePreciso,
};
