import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';

import type { CompiladorLLVM } from './compilador-llvm';
import { VariavelEscopo } from './variavel-escopo';
import { ErroCompilador } from './erros/erro-compilador';
import { ehValorLlvm, tipoEhDicionario, tipoEhPonteiro, tipoEhVetor, tipoElementoVetor } from './ajudantes';

/**
 * Valores `qualquer` com etiqueta de tipo em tempo de execução.
 * Implementado como mixin de CompiladorLLVM (ver o fim de compilador-llvm.ts).
 *
 * Um `qualquer` é um ponteiro: nulo, objeto gerenciado (texto, vetor, dicionário, instância)
 * ou caixa etiquetada de escalar (delegua_qualquer_de_*). As operações sobre ele são chamadas
 * ao tempo de execução (bibliotecas/qualquer.c).
 */

// Mesmos valores de bibliotecas/qualquer.h (DELEGUA_OP_*).
const OPERADORES_ARITMETICOS: { [operador: string]: number } = {
    ADICAO: 1,
    SUBTRACAO: 2,
    MULTIPLICACAO: 3,
    DIVISAO: 4,
    MODULO: 5,
    EXPONENCIACAO: 6,
    DIVISAO_INTEIRA: 7,
};

// Mesmos valores de bibliotecas/qualquer.h (DELEGUA_CMP_*).
const OPERADORES_COMPARACAO: { [operador: string]: number } = {
    IGUAL_IGUAL: 1,
    DIFERENTE: 2,
    MENOR: 3,
    MENOR_IGUAL: 4,
    MAIOR: 5,
    MAIOR_IGUAL: 6,
};

const TIPOS_ESCALARES = new Set(['número', 'inteiro', 'longo', 'lógico', 'real', 'decimal']);

export function operadorAceitaQualquer(operador: string): boolean {
    return operador in OPERADORES_ARITMETICOS || operador in OPERADORES_COMPARACAO;
}

export function operadorEhComparacao(operador: string): boolean {
    return operador in OPERADORES_COMPARACAO;
}

/**
 * Tipo de uma operação binária em que um dos lados é `qualquer`: comparação é `lógico`,
 * `+` com texto é `texto`, o resto é `qualquer` (o tipo do resultado só se sabe em tempo de
 * execução). Devolve undefined se nenhum lado é `qualquer`.
 */
export function tipoOperacaoComQualquer(
    operador: string,
    tipoEsquerdo: string,
    tipoDireito: string
): string | undefined {
    if (tipoEsquerdo !== 'qualquer' && tipoDireito !== 'qualquer') {
        return operador === 'ADICAO' ? tipoAdicaoDeColecoes(tipoEsquerdo, tipoDireito) : undefined;
    }
    if (!operadorAceitaQualquer(operador)) return undefined;
    if (operadorEhComparacao(operador)) return 'lógico';
    if (operador === 'ADICAO' && (tipoEsquerdo === 'texto' || tipoDireito === 'texto')) return 'texto';
    return 'qualquer';
}

/**
 * `+` com vetor, dicionário ou `nulo`: junta dois vetores, mescla dois dicionários e, com qualquer
 * outro operando, concatena as representações em texto.
 */
function tipoAdicaoDeColecoes(tipoEsquerdo: string, tipoDireito: string): string | undefined {
    if (tipoEhVetor(tipoEsquerdo) && tipoEhVetor(tipoDireito)) {
        return tipoElementoVetor(tipoEsquerdo) === tipoElementoVetor(tipoDireito) ? tipoEsquerdo : 'qualquer[]';
    }
    if (tipoEhDicionario(tipoEsquerdo) && tipoEhDicionario(tipoDireito)) return 'dicionário';
    const ehColecaoOuNulo = (tipo: string) => tipo === 'nulo' || tipoEhVetor(tipo) || tipoEhDicionario(tipo);
    return ehColecaoOuNulo(tipoEsquerdo) || ehColecaoOuNulo(tipoDireito) ? 'texto' : undefined;
}

/** Global externo de um descritor de bibliotecas/arc.c (ex.: delegua_descritor_texto). */
export function obterDescritorQualquer(this: CompiladorLLVM, nome: string): llvm.GlobalVariable {
    const existente = this.modulo.getGlobalVariable(nome);
    if (existente) return existente;
    const ptr = this.montador.getPtrTy();
    const tipoDescritor = llvm.StructType.get(this.contexto, [ptr, ptr, ptr]);
    return new llvm.GlobalVariable(
        this.modulo,
        tipoDescritor,
        true,
        llvm.GlobalValue.LinkageTypes.ExternalLinkage,
        null,
        nome
    );
}

/**
 * Converte um valor LLVM já carregado em `qualquer`: ponteiros passam como estão; escalares
 * vão para uma caixa etiquetada (+1, rastreada pelo ARC como temporário).
 */
export function embalarComoQualquer(this: CompiladorLLVM, valor: llvm.Value): llvm.Value {
    if (typeof (valor as any)?.getType !== 'function') {
        // Ex.: função anônima passada a parâmetro sem tipo (valores de função: Etapa 4).
        throw new ErroCompilador(
            'Este valor ainda não pode ser usado como `qualquer` (ex.: função anônima passada a parâmetro sem tipo).'
        );
    }
    const tipo = valor.getType();
    const construtorTipo = tipo?.constructor;
    if (construtorTipo === llvm.PointerType) return valor;

    const i32 = this.montador.getInt32Ty();
    if (construtorTipo === llvm.IntegerType) {
        if (tipo.isIntegerTy(1)) {
            const funcao = this.obterFuncaoRuntime('delegua_qualquer_de_logico', this.montador.getPtrTy(), [i32]);
            return this.montador.CreateCall(
                funcao,
                [this.montador.CreateZExt(valor, i32, 'logico_i32')],
                'qualquer_logico'
            );
        }
        if (tipo.isIntegerTy(64)) {
            const funcao = this.obterFuncaoRuntime('delegua_qualquer_de_longo', this.montador.getPtrTy(), [
                this.montador.getInt64Ty(),
            ]);
            return this.montador.CreateCall(funcao, [valor], 'qualquer_longo');
        }
        const valor32 = tipo.isIntegerTy(32) ? valor : this.montador.CreateSExtOrTrunc(valor, i32, 'inteiro_i32');
        const funcao = this.obterFuncaoRuntime('delegua_qualquer_de_inteiro', this.montador.getPtrTy(), [i32]);
        return this.montador.CreateCall(funcao, [valor32], 'qualquer_inteiro');
    }
    if (construtorTipo === llvm.Type && tipo.isDoubleTy()) {
        const funcao = this.obterFuncaoRuntime('delegua_qualquer_de_numero', this.montador.getPtrTy(), [
            this.montador.getDoubleTy(),
        ]);
        return this.montador.CreateCall(funcao, [valor], 'qualquer_numero');
    }
    // Estruturas por valor (ex.: %Vetor): caixa sem etiqueta, como antes.
    return this.embalarValorEmHeap(valor, tipo);
}

/**
 * Valor `qualquer` (ponteiro único) de um operando visitado. Variáveis `qualquer`/texto/
 * dicionário seguem a convenção ptr* (alloca, GEP ou parâmetro apontam PARA o valor);
 * resultados de chamadas já são o valor.
 */
export function operandoComoQualquer(
    this: CompiladorLLVM,
    operando: llvm.Value | VariavelEscopo,
    tipoDelegua: string
): llvm.Value {
    // Função nomeada usada como valor (ex.: passada a parâmetro sem tipo): objeto de função.
    if (operando instanceof VariavelEscopo && operando.variavelLlvm?.constructor === llvm.Function) {
        return this.criarValorFuncaoNomeada(operando.variavelLlvm as llvm.Function, operando.construtoVariavel);
    }
    if ((operando as llvm.Value)?.constructor === llvm.Function) {
        return this.criarValorFuncaoNomeada(operando as llvm.Function);
    }
    if (operando instanceof VariavelEscopo) {
        const variavel = operando.variavelLlvm;
        const construtor = variavel?.constructor;
        const ehArmazenamento =
            construtor === llvm.AllocaInst ||
            construtor === llvm.GetElementPtrInst ||
            construtor === llvm.Argument ||
            construtor === llvm.GlobalVariable;
        if (ehArmazenamento && tipoEhPonteiro(variavel.getType())) {
            // Parâmetro escalar cru (ex.: `x: número`), de vetor ou de instância de classe não é
            // armazenamento: é o próprio valor (convenção de ponteiro único).
            if (
                construtor === llvm.Argument &&
                (TIPOS_ESCALARES.has(tipoDelegua) || tipoEhVetor(tipoDelegua) || this.ehTipoObjeto(tipoDelegua))
            ) {
                return this.embalarComoQualquer(variavel);
            }
            // O tipo real do slot prevalece sobre o tipo Delégua (que pode ser só `qualquer`).
            const tipoCarregado =
                construtor === llvm.AllocaInst
                    ? (variavel as llvm.AllocaInst).getAllocatedType()
                    : construtor === llvm.GlobalVariable
                      ? (variavel as llvm.GlobalVariable).getValueType()
                      : TIPOS_ESCALARES.has(tipoDelegua)
                        ? this.obterTipoLlvm(tipoDelegua)
                        : this.montador.getPtrTy();
            const carregado = this.montador.CreateLoad(tipoCarregado, variavel, 'qualquer_operando');
            return this.embalarComoQualquer(carregado);
        }
        return this.embalarComoQualquer(variavel);
    }
    return this.embalarComoQualquer(operando as llvm.Value);
}

/**
 * Verdadeiro se o operando visitado é um `qualquer`: pelo tipo da variável no escopo ou,
 * na falta dele, pelo tipo inferido da expressão.
 */
export function ehOperandoQualquer(this: CompiladorLLVM, construto: any, resolvido: unknown): boolean {
    const tipoEscopo = resolvido instanceof VariavelEscopo ? resolvido.tipo : undefined;
    const tipo = tipoEscopo || this.resolverTipoConstruto(construto) || construto?.tipo;
    return tipo === 'qualquer';
}

/** `esquerdo <operador> direito` em tempo de execução. Comparação devolve i1; o resto, `qualquer`. */
export function operarQualquer(
    this: CompiladorLLVM,
    operador: string,
    esquerdo: llvm.Value,
    direito: llvm.Value
): llvm.Value {
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();
    if (operador in OPERADORES_COMPARACAO) {
        const funcao = this.obterFuncaoRuntime('delegua_qualquer_comparar', i32, [i32, ptr, ptr]);
        const codigo = ConstantInt.get(this.contexto, new APInt(32, OPERADORES_COMPARACAO[operador]));
        const resultado = this.montador.CreateCall(funcao, [codigo, esquerdo, direito], 'qualquer_cmp');
        return this.montador.CreateICmpNE(
            resultado,
            ConstantInt.get(this.contexto, new APInt(32, 0)),
            'qualquer_cmp_i1'
        );
    }
    const funcao = this.obterFuncaoRuntime('delegua_qualquer_operar', ptr, [i32, ptr, ptr]);
    const codigo = ConstantInt.get(this.contexto, new APInt(32, OPERADORES_ARITMETICOS[operador]));
    return this.montador.CreateCall(funcao, [codigo, esquerdo, direito], 'qualquer_op');
}

/**
 * Converte um `qualquer` (ponteiro único) para o tipo concreto pedido pelo contexto.
 * Tipos de ponteiro (texto exceto, objetos, vetores, dicionários) passam como estão.
 */
export function converterQualquerPara(this: CompiladorLLVM, valor: llvm.Value, tipoDestino: string): llvm.Value {
    const ptr = this.montador.getPtrTy();
    switch (tipoDestino) {
        case 'número':
        case 'real':
        case 'decimal':
            return this.montador.CreateCall(
                this.obterFuncaoRuntime('delegua_qualquer_para_numero', this.montador.getDoubleTy(), [ptr]),
                [valor],
                'qualquer_para_numero'
            );
        case 'inteiro':
            return this.montador.CreateCall(
                this.obterFuncaoRuntime('delegua_qualquer_para_inteiro', this.montador.getInt32Ty(), [ptr]),
                [valor],
                'qualquer_para_inteiro'
            );
        case 'longo':
            return this.montador.CreateCall(
                this.obterFuncaoRuntime('delegua_qualquer_para_longo', this.montador.getInt64Ty(), [ptr]),
                [valor],
                'qualquer_para_longo'
            );
        case 'lógico':
            return this.veracidadeQualquer(valor);
        case 'texto':
            return this.montador.CreateCall(
                this.obterFuncaoRuntime('delegua_qualquer_para_texto', ptr, [ptr]),
                [valor],
                'qualquer_para_texto'
            );
        default:
            return valor;
    }
}

/**
 * Argumento já resolvido para um parâmetro escalar, quando precisa de conversão: um `qualquer`
 * (variável ou valor) é convertido pela etiqueta em tempo de execução, e um escalar de outro tipo
 * é convertido para o do parâmetro. Nos demais casos devolve undefined (quem chama segue a regra
 * do tipo do argumento).
 */
export function converterArgumentoParaEscalar(
    this: CompiladorLLVM,
    argumento: unknown,
    tipoParametro: string | undefined | null,
    tipoEsperado: llvm.Type | undefined
): llvm.Value | undefined {
    const ehEscalar = TIPOS_ESCALARES.has(tipoParametro) || tipoParametro === 'numero' || tipoParametro === 'logico';
    if (!ehEscalar || !tipoEsperado || tipoEhPonteiro(tipoEsperado)) return undefined;

    if (argumento instanceof VariavelEscopo) {
        if (argumento.tipo !== 'qualquer' || !argumento.variavelLlvm) return undefined;
        if (!tipoEhPonteiro(argumento.variavelLlvm.getType())) return undefined;
        return this.ajustarQualquerAoTipoLlvm(this.operandoComoQualquer(argumento, 'qualquer'), tipoEsperado);
    }

    if (!ehValorLlvm(argumento)) return undefined;
    const valor = argumento as llvm.Value;
    if (tipoEhPonteiro(valor.getType())) {
        // Alloca e GEP são endereços de um valor, não um `qualquer`.
        if (valor.constructor === llvm.AllocaInst || valor.constructor === llvm.GetElementPtrInst) return undefined;
        return this.ajustarQualquerAoTipoLlvm(valor, tipoEsperado);
    }
    return this.tiposLlvmIguais(valor.getType(), tipoEsperado)
        ? undefined
        : this.ajustarQualquerAoTipoLlvm(valor, tipoEsperado);
}

/**
 * Ajusta um valor ao tipo LLVM esperado pelo contexto (retorno, argumento, variável), quando a
 * diferença é só a de `qualquer` × escalar: um ponteiro onde se espera escalar é um `qualquer`
 * convertido em tempo de execução; um escalar onde se espera ponteiro vai numa caixa etiquetada;
 * escalares de tipos diferentes são convertidos (coagirEscalar). Outros casos voltam inalterados.
 */
export function ajustarQualquerAoTipoLlvm(
    this: CompiladorLLVM,
    valor: llvm.Value,
    tipoEsperado: llvm.Type
): llvm.Value {
    const construtorValor = valor.getType()?.constructor;
    const construtorEsperado = tipoEsperado?.constructor;
    if (construtorValor === llvm.PointerType && construtorEsperado !== llvm.PointerType) {
        if (construtorEsperado === llvm.IntegerType) {
            if (tipoEsperado.isIntegerTy(1)) return this.converterQualquerPara(valor, 'lógico');
            if (tipoEsperado.isIntegerTy(64)) return this.converterQualquerPara(valor, 'longo');
            if (tipoEsperado.isIntegerTy(32)) return this.converterQualquerPara(valor, 'inteiro');
        }
        if (construtorEsperado === llvm.Type && tipoEsperado.isDoubleTy())
            return this.converterQualquerPara(valor, 'número');
        return valor;
    }
    if (
        construtorEsperado === llvm.PointerType &&
        construtorValor !== llvm.PointerType &&
        construtorValor !== llvm.StructType
    ) {
        return this.embalarComoQualquer(valor);
    }
    // Dois escalares (ex.: `retorna truncado - 1`, inteiro, numa função tipada como número).
    if (construtorValor !== llvm.PointerType && construtorEsperado !== llvm.PointerType) {
        return this.coagirEscalar(valor, tipoEsperado, 'ajuste_escalar');
    }
    return valor;
}

// Métodos de texto, vetor e dicionário despachados em tempo de execução para um alvo `qualquer`
// (bibliotecas/qualquer-metodos.c), com o tipo Delégua do resultado. `qualquer` fica como está;
// os demais são convertidos do valor etiquetado.
const TIPOS_METODOS_QUALQUER: { [metodo: string]: string } = {
    tamanho: 'inteiro',
    contem: 'lógico',
    contém: 'lógico',
    inclui: 'lógico',
    comecaCom: 'lógico',
    começaCom: 'lógico',
    terminaCom: 'lógico',
    aparar: 'texto',
    apararInicio: 'texto',
    apararInício: 'texto',
    apararFim: 'texto',
    minusculo: 'texto',
    minúsculo: 'texto',
    maiusculo: 'texto',
    maiúsculo: 'texto',
    subtexto: 'texto',
    substituir: 'texto',
    juntar: 'texto',
    paraTexto: 'texto',
    indiceDe: 'inteiro',
    encontrar: 'inteiro',
    dividir: 'texto[]',
    chaves: 'texto[]',
    valores: 'qualquer[]',
    adicionar: 'inteiro',
    empilhar: 'inteiro',
    remover: 'lógico',
    removerUltimo: 'qualquer',
    desempilhar: 'qualquer',
    removerPrimeiro: 'qualquer',
    inverter: 'qualquer',
    ordenar: 'qualquer',
    fatiar: 'qualquer',
    concatenar: 'qualquer',
    filtrarPor: 'qualquer',
    mapear: 'qualquer',
};

/** Tipo do resultado de `alvo.metodo()` com `alvo: qualquer`, ou undefined se o método não é embutido. */
export function tipoMetodoQualquer(metodo: string): string | undefined {
    return Object.prototype.hasOwnProperty.call(TIPOS_METODOS_QUALQUER, metodo)
        ? TIPOS_METODOS_QUALQUER[metodo]
        : undefined;
}

/** Vetor temporário (na pilha) com os argumentos como `qualquer`, para o tempo de execução. */
async function argumentosComoQualquer(
    this: CompiladorLLVM,
    argumentos: any[]
): Promise<{ quantidade: llvm.Value; vetor: llvm.Value }> {
    const compilador = this;
    const ptr = compilador.montador.getPtrTy();
    const valores: llvm.Value[] = [];
    for (const argumento of argumentos) {
        valores.push(
            compilador.operandoComoQualquer(
                await argumento.aceitar(compilador),
                compilador.resolverTipoConstruto(argumento)
            )
        );
    }
    const quantidade = ConstantInt.get(compilador.contexto, new APInt(32, valores.length));
    if (valores.length === 0) return { quantidade, vetor: llvm.Constant.getNullValue(ptr) as unknown as llvm.Value };
    const tipoVetor = llvm.ArrayType.get(ptr, valores.length);
    const vetor = this.criarAllocaNoBlocoEntrada(tipoVetor, 'qualquer_argumentos');
    valores.forEach((valor, indice) => {
        const posicao = compilador.montador.CreateInBoundsGEP(
            tipoVetor,
            vetor,
            [
                ConstantInt.get(compilador.contexto, new APInt(32, 0)),
                ConstantInt.get(compilador.contexto, new APInt(32, indice)),
            ],
            'qualquer_argumento'
        );
        compilador.montador.CreateStore(valor, posicao);
    });
    return { quantidade, vetor };
}

/** `alvo.metodo(argumentos...)` com `alvo: qualquer`, despachado pela etiqueta em tempo de execução. */
export async function chamarMetodoQualquer(
    this: CompiladorLLVM,
    nomeMetodo: string,
    alvoResolvido: llvm.Value | VariavelEscopo,
    argumentos: any[]
): Promise<llvm.Value> {
    const ptr = this.montador.getPtrTy();
    const alvo = this.operandoComoQualquer(alvoResolvido, 'qualquer');
    const { quantidade, vetor } = await argumentosComoQualquer.call(this, argumentos);
    const funcao = this.obterFuncaoRuntime('delegua_qualquer_metodo', ptr, [ptr, ptr, this.montador.getInt32Ty(), ptr]);
    const resultado = this.montador.CreateCall(
        funcao,
        [this.literalTextoArc(nomeMetodo), alvo, quantidade, vetor],
        `qualquer_${nomeMetodo}`
    );
    return this.converterQualquerPara(resultado, tipoMetodoQualquer(nomeMetodo) ?? 'qualquer');
}

/** `alvo[indice]` com `alvo: qualquer` (resultado `qualquer`, +1). */
export function obterIndiceQualquer(this: CompiladorLLVM, alvo: llvm.Value, indice: llvm.Value): llvm.Value {
    const ptr = this.montador.getPtrTy();
    const funcao = this.obterFuncaoRuntime('delegua_qualquer_indice_obter', ptr, [ptr, ptr]);
    return this.montador.CreateCall(funcao, [alvo, indice], 'qualquer_indice');
}

/** `alvo[indice] = valor` com `alvo: qualquer`. */
export function definirIndiceQualquer(
    this: CompiladorLLVM,
    alvo: llvm.Value,
    indice: llvm.Value,
    valor: llvm.Value
): void {
    const ptr = this.montador.getPtrTy();
    const funcao = this.obterFuncaoRuntime('delegua_qualquer_indice_definir', llvm.Type.getVoidTy(this.contexto), [
        ptr,
        ptr,
        ptr,
    ]);
    this.montador.CreateCall(funcao, [alvo, indice, valor]);
}

/** Veracidade de um `qualquer` como i1 (nulo, falso, 0 e "" são falsos). */
export function veracidadeQualquer(this: CompiladorLLVM, valor: llvm.Value): llvm.Value {
    const i32 = this.montador.getInt32Ty();
    const resultado = this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_para_logico', i32, [this.montador.getPtrTy()]),
        [valor],
        'qualquer_logico'
    );
    return this.montador.CreateICmpNE(
        resultado,
        ConstantInt.get(this.contexto, new APInt(32, 0)),
        'qualquer_verdadeiro'
    );
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module './compilador-llvm' {
    interface CompiladorLLVM {
        ajustarQualquerAoTipoLlvm: typeof ajustarQualquerAoTipoLlvm;
        converterArgumentoParaEscalar: typeof converterArgumentoParaEscalar;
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
    }
}

export const membrosQualquer = {
    ajustarQualquerAoTipoLlvm,
    converterArgumentoParaEscalar,
    chamarMetodoQualquer,
    definirIndiceQualquer,
    obterIndiceQualquer,
    converterQualquerPara,
    ehOperandoQualquer,
    embalarComoQualquer,
    obterDescritorQualquer,
    operandoComoQualquer,
    operarQualquer,
    veracidadeQualquer,
};
