import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import {
    ArgumentoReferenciaFuncao,
    Atribuir,
    FuncaoConstruto,
    FuncaoDeclaracao,
    Isto,
    Literal,
    ReferenciaFuncao,
    Unario,
    Variavel,
} from '@designliquido/delegua';

import type { CompiladorLLVM } from '../compilador-llvm';
import { ErroCompilador } from '../erros/erro-compilador';
import { VariavelEscopo } from '../variavel-escopo';
import { tipoEhPonteiro } from '../ajudantes';
import { abrirQuadroLimpeza, argumentoParaParametro, vetorDeArgumentos } from '../objetos-qualquer';

/**
 * Valores de função e fechamentos (Etapa 4 de planos/PLANO-QUALQUER.md). Implementado como
 * mixin de CompiladorLLVM.
 *
 * - Um valor de função é um `DeleguaFuncao` (bibliotecas/funcoes.h), criado com o trampolim
 *   `__invocar_*` da função: argumentos e resultado `qualquer`, convertidos para a assinatura real.
 * - Funções anônimas recebem como primeiro parâmetro o próprio valor de função (ambiente), de
 *   onde leem as células capturadas.
 * - Variáveis capturadas: antes de compilar um corpo, coletam-se os nomes usados dentro das
 *   funções anônimas dele (coletarNomesEmFuncoesAnonimas). Variáveis e parâmetros com esses
 *   nomes ficam numa célula no heap; o slot da variável é um GEP na célula, tratado pelo resto
 *   do compilador como qualquer outro endereço de memória.
 */

// Deslocamento das capturas em DeleguaFuncao (ver funcoes.h).
const DESLOCAMENTO_CAPTURAS = 16;

export interface CapturaPendente {
    nome: string;
    tipo: string;
    indice: number;
}

interface TrampolimPendente {
    trampolim: llvm.Function;
    alvo: llvm.Function;
    tiposParametros: (string | undefined)[];
    tipoRetorno: string | undefined;
    comAmbiente: boolean;
    // Posição do parâmetro variádico (`...resto`), ou -1.
    indiceVariadico: number;
}

/** Nomes referenciados dentro de funções anônimas (em qualquer profundidade) de `raiz`. */
export function coletarNomesEmFuncoesAnonimas(raiz: unknown): Set<string> {
    const nomes = new Set<string>();
    const visitados = new Set<unknown>();
    const visitar = (no: any, dentro: boolean) => {
        if (!no || typeof no !== 'object' || visitados.has(no)) return;
        visitados.add(no);
        if (Array.isArray(no)) {
            for (const item of no) visitar(item, dentro);
            return;
        }
        const dentroAgora = dentro || no instanceof FuncaoConstruto;
        if (dentroAgora) {
            if (no instanceof Variavel && no.simbolo?.lexema) nomes.add(no.simbolo.lexema);
            // Chamada ou argumento de uma função declarada em volta (`fatorial(n - 1)`).
            if (no instanceof ReferenciaFuncao || no instanceof ArgumentoReferenciaFuncao) {
                if (no.simboloFuncao?.lexema) nomes.add(no.simboloFuncao.lexema);
            }
            if (no instanceof Isto) nomes.add('isto');
            // Nomes usados em textos interpolados (`"${nome}"`).
            if (no instanceof Literal && typeof no.valor === 'string') {
                for (const [, expressao] of no.valor.matchAll(/\$\{(.*?)\}/g)) {
                    for (const [nome] of expressao.matchAll(/[a-zA-Z_À-ÿ][\wÀ-ÿ]*/g)) nomes.add(nome);
                }
            }
        }
        for (const chave of Object.keys(no)) {
            if (chave === 'hashArquivo' || chave === 'linha') continue;
            const valor = no[chave];
            if (valor && typeof valor === 'object') visitar(valor, dentroAgora);
        }
    };
    visitar(raiz, false);
    return nomes;
}

/** Nomes de variáveis reatribuídas em `raiz` (`x = ...`, `x += ...`, `x++`), em qualquer profundidade. */
function coletarNomesReatribuidos(raiz: unknown): Set<string> {
    const nomes = new Set<string>();
    const visitados = new Set<unknown>();
    const visitar = (no: any) => {
        if (!no || typeof no !== 'object' || visitados.has(no)) return;
        visitados.add(no);
        const alvo: unknown =
            no instanceof Atribuir
                ? no.alvo
                : no instanceof Unario && ['INCREMENTAR', 'DECREMENTAR'].includes(no.operador?.tipo)
                  ? no.operando
                  : undefined;
        if (alvo instanceof Variavel && alvo.simbolo?.lexema) nomes.add(alvo.simbolo.lexema);
        for (const chave of Object.keys(no)) {
            if (chave === 'hashArquivo' || chave === 'linha') continue;
            visitar(no[chave]);
        }
    };
    visitar(raiz);
    return nomes;
}

/**
 * Parâmetro de ponteiro duplo (texto, qualquer, dicionário): o argumento é o endereço do slot de
 * quem chamou. Objetos e vetores chegam como o próprio ponteiro.
 */
function parametroEhPonteiroDuplo(this: CompiladorLLVM, variavel: VariavelEscopo): boolean {
    return (
        tipoEhPonteiro(variavel.variavelLlvm.getType()) &&
        !(
            this.ehTipoObjeto(variavel.tipo) ||
            variavel.tipo?.endsWith?.('[]') ||
            variavel.tipo?.startsWith?.('vetor')
        )
    );
}

/**
 * Parâmetros reatribuídos no corpo ganham um slot local, dono de uma referência própria. Sem
 * ele, a atribuição gravaria no slot de quem chamou (mudando a variável de quem chamou e sem
 * ninguém para liberar o valor novo) ou, em escalares, não teria onde gravar. Parâmetros
 * `texto` sempre ganham o slot: um `caractere` recebido vira texto (armazenarParametroArc).
 */
function copiarParametrosReatribuidos(this: CompiladorLLVM, corpo: unknown): void {
    const reatribuidos = coletarNomesReatribuidos(corpo);
    const ptr = this.montador.getPtrTy();
    for (const [nome, variavel] of this.pilhaVariaveisEscopo.topoDaPilha()) {
        const original: llvm.Value | undefined = variavel?.variavelLlvm;
        const construtor: unknown = original?.constructor;
        if (!(reatribuidos.has(nome) || variavel.converteCaractere) || construtor !== llvm.Argument) continue;
        const slot = this.criarAllocaNoBlocoEntrada(original.getType(), nome, true);
        let valor: llvm.Value = original;
        if (parametroEhPonteiroDuplo.call(this, variavel)) {
            // Argumento omitido chega como endereço nulo: lê do slot local, que começa nulo.
            const omitido = this.montador.CreateICmpEQ(
                original,
                llvm.Constant.getNullValue(ptr) as unknown as llvm.Value,
                `${nome}_omitido`
            );
            const origem = this.montador.CreateSelect(omitido, slot, original, `${nome}_origem`);
            valor = this.montador.CreateLoad(ptr, origem, `${nome}_valor`);
        }
        if (tipoEhPonteiro(valor.getType())) this.armazenarParametroArc(slot, valor, variavel);
        else this.montador.CreateStore(valor, slot);
        variavel.variavelLlvm = slot;
    }
}

/**
 * Início do corpo de uma função (inclusive o ponto de entrada e funções anônimas), depois de
 * aberto o quadro ARC: registra os nomes capturados pelas funções anônimas do corpo, cria as
 * células das capturas recebidas pelo ambiente (função anônima) e muda para células os
 * parâmetros capturados.
 */
export function iniciarCapturasCorpo(this: CompiladorLLVM, corpo: unknown): void {
    this.pilhaNomesCapturados.push(coletarNomesEmFuncoesAnonimas(corpo));

    const escopo = this.pilhaVariaveisEscopo.topoDaPilha();
    const pendentes = this.capturasPendentes;
    this.capturasPendentes = null;
    if (pendentes && pendentes.length > 0) {
        const ptr = this.montador.getPtrTy();
        const ambiente = this.montador.GetInsertBlock().getParent().getArg(0);
        for (const captura of pendentes) {
            const posicao = this.montador.CreateInBoundsGEP(
                this.montador.getInt8Ty(),
                ambiente,
                [ConstantInt.get(this.contexto, new APInt(64, DESLOCAMENTO_CAPTURAS + 8 * captura.indice))],
                `captura_${captura.nome}`
            );
            const celula = this.montador.CreateLoad(ptr, posicao, `celula_${captura.nome}`);
            const slot = this.montador.CreateInBoundsGEP(
                this.montador.getInt8Ty(),
                celula,
                [ConstantInt.get(this.contexto, new APInt(64, 0))],
                captura.nome
            );
            this.celulaDoSlot.set(slot, celula);
            this.globaisArc.add(slot);
            // Parâmetros da própria função anônima, já no escopo, prevalecem.
            if (!escopo.has(captura.nome)) escopo.set(captura.nome, new VariavelEscopo(slot, undefined, captura.tipo));
        }
    }

    // Parâmetros capturados: copiados para células.
    const capturados = this.pilhaNomesCapturados[this.pilhaNomesCapturados.length - 1];
    for (const [nome, variavel] of escopo) {
        if (!capturados.has(nome) || !variavel?.variavelLlvm) continue;
        const original = variavel.variavelLlvm;
        const construtor = original.constructor;
        if (construtor !== llvm.Argument && construtor !== llvm.AllocaInst) continue;
        if (this.celulaDoSlot.has(original)) continue;
        const tipoSlot =
            construtor === llvm.AllocaInst ? (original as llvm.AllocaInst).getAllocatedType() : original.getType();
        const slot = criarCelula.call(this, tipoSlot, nome);
        // Argument de ponteiro duplo (texto, qualquer, dicionário) é o slot de quem chamou:
        // a célula guarda o valor, não o endereço.
        const ehPonteiroDuplo = construtor === llvm.Argument && parametroEhPonteiroDuplo.call(this, variavel);
        const valor =
            construtor === llvm.AllocaInst
                ? this.montador.CreateLoad(tipoSlot, original, `${nome}_capturado`)
                : ehPonteiroDuplo
                  ? this.montador.CreateLoad(this.montador.getPtrTy(), original, `${nome}_capturado`)
                  : original;
        if (tipoEhPonteiro(valor.getType())) {
            if (construtor === llvm.Argument) this.armazenarParametroArc(slot, valor, variavel);
            else this.armazenarVariavelArc(slot, valor, variavel.tipo ?? 'qualquer');
        } else {
            this.montador.CreateStore(valor, slot);
        }
        variavel.variavelLlvm = slot;
    }

    copiarParametrosReatribuidos.call(this, corpo);
}

export function encerrarCapturasCorpo(this: CompiladorLLVM): void {
    this.pilhaNomesCapturados.pop();
}

/** Célula no heap para uma variável capturada; devolve o slot (GEP na célula). */
function criarCelula(this: CompiladorLLVM, tipo: llvm.Type, nome: string): llvm.Value {
    const quadro = this.quadroArcAtual();
    const ptr = this.montador.getPtrTy();
    const i64 = this.montador.getInt64Ty();
    const montadorEntrada = new llvm.IRBuilder(this.contexto);
    // Depois das allocas do bloco de entrada (a âncora do quadro fica logo depois delas).
    if (quadro?.ancora) montadorEntrada.SetInsertPoint(quadro.ancora);
    else montadorEntrada.SetInsertPoint(this.montador.GetInsertBlock().getParent().getEntryBlock());
    const tamanho = tipo?.isStructTy?.() ? this.layoutDados.getTypeAllocSize(tipo) : 8;
    const funcaoCelula = this.obterFuncaoRuntime('delegua_celula_criar', ptr, [i64, this.montador.getInt32Ty()]);
    const celula = montadorEntrada.CreateCall(
        funcaoCelula,
        [
            ConstantInt.get(this.contexto, new APInt(64, tamanho)),
            ConstantInt.get(this.contexto, new APInt(32, tipoEhPonteiro(tipo) ? 1 : 0)),
        ],
        `celula_${nome}`
    );
    const slot = montadorEntrada.CreateInBoundsGEP(
        this.montador.getInt8Ty(),
        celula,
        [ConstantInt.get(this.contexto, new APInt(64, 0))],
        nome
    );
    // A função é dona da célula (+1) e a solta nos retornos; o conteúdo pertence à célula.
    const slotCelula = this.criarAllocaNoBlocoEntrada(ptr, `__celula_${nome}`, true);
    montadorEntrada.CreateStore(celula, slotCelula);
    quadro?.slots.push(slotCelula);
    this.celulaDoSlot.set(slot, celula);
    this.globaisArc.add(slot);
    return slot;
}

/** Chamado por criarAllocaNoBlocoEntrada: slot em célula para variável capturada. */
export function slotCelulaCapturada(this: CompiladorLLVM, tipo: llvm.Type, nome: string): llvm.Value | undefined {
    const capturados = this.pilhaNomesCapturados[this.pilhaNomesCapturados.length - 1];
    if (!capturados || !capturados.has(nome) || !this.quadroArcAtual()) return undefined;
    return criarCelula.call(this, tipo, nome);
}

/**
 * Verdadeiro se o corpo devolve uma função anônima diretamente (`retorna funcao(...) {...}`),
 * fora de funções anônimas internas. Sem tipo declarado, o avaliador tipa a função pelo
 * `retorna` da função interna; o resultado real é um valor de função (`qualquer`).
 */
export function corpoRetornaFuncaoAnonima(corpo: unknown): boolean {
    // Funções nomeadas declaradas no próprio corpo também são valores de função.
    const locais = new Set<string>();
    if (Array.isArray(corpo)) {
        for (const declaracao of corpo) {
            if (declaracao instanceof FuncaoDeclaracao) locais.add(declaracao.simbolo.lexema);
        }
    }
    const visitados = new Set<unknown>();
    const visitar = (no: any): boolean => {
        if (!no || typeof no !== 'object' || visitados.has(no)) return false;
        visitados.add(no);
        if (Array.isArray(no)) return no.some(visitar);
        if (no instanceof FuncaoConstruto) return false;
        if (no.constructor?.name === 'Retorna') {
            if (no.valor instanceof FuncaoConstruto) return true;
            const nome = no.valor instanceof Variavel ? no.valor.simbolo?.lexema : no.valor?.simboloFuncao?.lexema;
            if (nome && locais.has(nome)) return true;
        }
        for (const chave of Object.keys(no)) {
            const valor = no[chave];
            if (valor && typeof valor === 'object' && visitar(valor)) return true;
        }
        return false;
    };
    return visitar(corpo);
}

/** Ajusta para `qualquer` o tipo de retorno não declarado de funções que devolvem função anônima. */
export function ajustarRetornoDeFuncoesQueDevolvemFuncao(funcao: FuncaoConstruto | undefined): void {
    if (funcao && !funcao.tipoExplicito && corpoRetornaFuncaoAnonima(funcao.corpo)) funcao.tipo = 'qualquer';
}

/** Tipo de retorno de uma função anônima compilada como valor. */
function tipoRetornoAnonima(this: CompiladorLLVM, construto: FuncaoConstruto): string {
    ajustarRetornoDeFuncoesQueDevolvemFuncao(construto);
    if (construto.tipo && construto.tipo !== 'qualquer' && construto.tipo !== 'vazio') return construto.tipo;
    if (construto.tipo === 'qualquer' && !construto.tipoExplicito && corpoRetornaFuncaoAnonima(construto.corpo))
        return 'qualquer';
    return this.inferirTipoRetornoCorpo(construto.corpo) !== 'vazio' ? 'qualquer' : 'vazio';
}

/** Valor de função (+1) para uma função anônima, com as variáveis capturadas. */
export async function criarValorFuncaoAnonima(this: CompiladorLLVM, construto: FuncaoConstruto): Promise<llvm.Value> {
    const ptr = this.montador.getPtrTy();
    const nomeFuncao = `__anonima_${this.contadorLambda++}`;

    // Capturas: nomes usados no corpo que, no escopo atual, são células.
    const capturas: { nome: string; celula: llvm.Value; tipo: string }[] = [];
    for (const nome of coletarNomesEmFuncoesAnonimas([construto])) {
        let variavel: VariavelEscopo | undefined;
        try {
            variavel = this.pilhaVariaveisEscopo.obterValor(nome);
        } catch {
            variavel = undefined;
        }
        const celula = variavel?.variavelLlvm ? this.celulaDoSlot.get(variavel.variavelLlvm) : undefined;
        if (variavel && celula) capturas.push({ nome, celula, tipo: variavel.tipo ?? 'qualquer' });
    }

    const tiposParametros = construto.parametros.map((p) => p.tipoDado ?? 'qualquer');
    const tipoRetorno = tipoRetornoAnonima.call(this, construto);
    const tipoRetornoLlvm =
        tipoRetorno === 'vazio' ? llvm.Type.getVoidTy(this.contexto) : this.obterTipoLlvm(tipoRetorno);
    const tiposLlvm = [ptr, ...tiposParametros.map((t) => (t.endsWith('[]') ? ptr : this.obterTipoLlvm(t)))];
    const funcao = llvm.Function.Create(
        llvm.FunctionType.get(tipoRetornoLlvm, tiposLlvm, false),
        llvm.Function.LinkageTypes.InternalLinkage,
        nomeFuncao,
        this.modulo
    );
    this.registrarFuncaoDeleguaArc(funcao, nomeFuncao, tipoRetorno);

    // Corpo: escopo com os parâmetros; as capturas entram em iniciarCapturasCorpo.
    const blocoAnterior = this.montador.GetInsertBlock();
    const tipoRetornoAnterior = this.tipoRetornoFuncaoAtual;
    const compilandoPontoEntradaAnterior = this.compilandoPontoEntrada;
    this.compilandoPontoEntrada = false;
    this.tipoRetornoFuncaoAtual = tipoRetorno;
    this.criarSubprogramaDebug(funcao, nomeFuncao, construto.linha ?? 0);
    const mapa = new Map<string, VariavelEscopo>();
    construto.parametros.forEach((parametro, indice) => {
        mapa.set(
            parametro.nome.lexema,
            VariavelEscopo.deParametro(funcao.getArg(indice + 1), parametro, tiposParametros[indice])
        );
    });
    this.capturasPendentes = capturas.map((captura, indice) => ({ nome: captura.nome, tipo: captura.tipo, indice }));
    this.pilhaVariaveisEscopo.empilhar(mapa);
    await this.visitarCorpoFuncao(construto, funcao);
    this.pilhaVariaveisEscopo.removerUltimo();
    const blocoFinal = this.montador.GetInsertBlock();
    if (blocoFinal && !blocoFinal.getTerminator()) {
        if (tipoRetornoLlvm.isVoidTy()) this.registrarRetornoArc(this.montador.CreateRetVoid());
        else
            this.registrarRetornoArc(
                this.montador.CreateRet(llvm.Constant.getNullValue(tipoRetornoLlvm) as unknown as llvm.Value)
            );
    }
    this.encerrarQuadroArc();
    this.finalizarSubprogramaDebug();
    this.tipoRetornoFuncaoAtual = tipoRetornoAnterior;
    this.compilandoPontoEntrada = compilandoPontoEntradaAnterior;
    this.montador.SetInsertPoint(blocoAnterior);

    const trampolim = obterTrampolim.call(this, funcao, tiposParametros, tipoRetorno, true, construto.parametros);
    const valor = criarObjetoFuncao.call(this, trampolim, capturas.length);
    capturas.forEach((captura, indice) => {
        this.montador.CreateCall(
            this.obterFuncaoRuntime('delegua_funcao_definir_captura', llvm.Type.getVoidTy(this.contexto), [
                ptr,
                this.montador.getInt32Ty(),
                ptr,
            ]),
            [valor, ConstantInt.get(this.contexto, new APInt(32, indice)), captura.celula]
        );
    });
    return valor;
}

/** Trampolim uniforme (qualquer) para uma função nomeada (do programa ou embutida). */
export function obterTrampolimFuncaoNomeada(
    this: CompiladorLLVM,
    funcao: llvm.Function,
    declaracao?: unknown
): llvm.Function {
    let trampolim = this.trampolinsFuncoesNomeadas.get(funcao);
    if (!trampolim) {
        const funcaoDeclarada = declaracao instanceof FuncaoDeclaracao ? declaracao.funcao : undefined;
        const tiposParametros: (string | undefined)[] = [];
        for (let i = 0; i < funcao.arg_size(); i++) {
            tiposParametros.push(funcaoDeclarada ? (funcaoDeclarada.parametros[i]?.tipoDado ?? 'qualquer') : undefined);
        }
        const tipoRetorno = funcaoDeclarada ? funcaoDeclarada.tipo : undefined;
        trampolim = obterTrampolim.call(
            this,
            funcao,
            tiposParametros,
            tipoRetorno,
            false,
            funcaoDeclarada?.parametros ?? []
        );
        this.trampolinsFuncoesNomeadas.set(funcao, trampolim);
    }
    return trampolim;
}

/** Valor de função (+1) para uma função nomeada (do programa ou embutida). */
export function criarValorFuncaoNomeada(this: CompiladorLLVM, funcao: llvm.Function, declaracao?: unknown): llvm.Value {
    const trampolim = obterTrampolimFuncaoNomeada.call(this, funcao, declaracao);
    return criarObjetoFuncao.call(this, trampolim, 0);
}

function criarObjetoFuncao(this: CompiladorLLVM, trampolim: llvm.Function, quantidadeCapturas: number): llvm.Value {
    const ptr = this.montador.getPtrTy();
    const criar = this.obterFuncaoRuntime('delegua_funcao_criar', ptr, [ptr, this.montador.getInt32Ty()]);
    return this.montador.CreateCall(
        criar,
        [trampolim, ConstantInt.get(this.contexto, new APInt(32, quantidadeCapturas))],
        'valor_funcao'
    );
}

function obterTrampolim(
    this: CompiladorLLVM,
    alvo: llvm.Function,
    tiposParametros: (string | undefined)[],
    tipoRetorno: string | undefined,
    comAmbiente: boolean,
    parametros: { abrangencia?: string }[]
): llvm.Function {
    const ptr = this.montador.getPtrTy();
    const nome = `__invocar_${this.nomesFuncoesArc.get(alvo) ?? this.contadorLambda++}`;
    const trampolim = llvm.Function.Create(
        llvm.FunctionType.get(ptr, [ptr, this.montador.getInt32Ty(), ptr], false),
        llvm.Function.LinkageTypes.InternalLinkage,
        nome,
        this.modulo
    );
    const indiceVariadico = parametros.findIndex((parametro) => parametro.abrangencia === 'multiplo');
    this.trampolinsPendentes.push({ trampolim, alvo, tiposParametros, tipoRetorno, comAmbiente, indiceVariadico });
    return trampolim;
}

/** `valor(argumentos...)` com `valor` um valor de função (`qualquer`, resultado +1). */
export async function chamarValorFuncao(
    this: CompiladorLLVM,
    valor: llvm.Value,
    argumentos: any[]
): Promise<llvm.Value> {
    const ptr = this.montador.getPtrTy();
    const valores: llvm.Value[] = [];
    for (const argumento of argumentos) {
        valores.push(this.operandoComoQualquer(await argumento.aceitar(this), this.resolverTipoConstruto(argumento)));
    }
    let vetor: llvm.Value = llvm.Constant.getNullValue(ptr) as unknown as llvm.Value;
    if (valores.length > 0) {
        const tipoVetor = llvm.ArrayType.get(ptr, valores.length);
        vetor = this.criarAllocaNoBlocoEntrada(tipoVetor, 'argumentos_funcao');
        valores.forEach((valorArgumento, indice) => {
            const posicao = this.montador.CreateInBoundsGEP(
                tipoVetor,
                vetor,
                [
                    ConstantInt.get(this.contexto, new APInt(32, 0)),
                    ConstantInt.get(this.contexto, new APInt(32, indice)),
                ],
                'argumento_funcao'
            );
            this.montador.CreateStore(valorArgumento, posicao);
        });
    }
    const chamar = this.obterFuncaoRuntime('delegua_funcao_chamar', ptr, [ptr, this.montador.getInt32Ty(), ptr]);
    return this.montador.CreateCall(
        chamar,
        [valor, ConstantInt.get(this.contexto, new APInt(32, valores.length)), vetor],
        'resultado_funcao'
    );
}

/** Tipo Delégua de um parâmetro sem declaração, pelo tipo LLVM (funções embutidas). */
function tipoPeloLlvm(tipo: llvm.Type): string {
    if ((tipo.constructor as unknown) === llvm.IntegerType) {
        if (tipo.isIntegerTy(1)) return 'lógico';
        if (tipo.isIntegerTy(64)) return 'longo';
        return 'inteiro';
    }
    if (tipo.constructor === llvm.Type && tipo.isDoubleTy()) return 'número';
    return 'texto';
}

/** Gera os corpos dos trampolins (no fim da compilação). */
export function preencherTrampolins(this: CompiladorLLVM): void {
    const ptr = this.montador.getPtrTy();
    const nulo = llvm.Constant.getNullValue(ptr) as unknown as llvm.Value;
    for (const pendente of this.trampolinsPendentes) {
        const { trampolim, alvo, comAmbiente } = pendente;
        this.montador.SetCurrentDebugLocation(new llvm.DebugLoc());
        this.montador.SetInsertPoint(llvm.BasicBlock.Create(this.contexto, 'entrada', trampolim));
        const quantidade = trampolim.getArg(1);
        const vetor = trampolim.getArg(2);
        const argumentos: llvm.Value[] = comAmbiente ? [trampolim.getArg(0)] : [];
        const primeiro = comAmbiente ? 1 : 0;
        // Vetores criados aqui (variádicos, ou convertidos para `T[]`; +1), soltos depois da chamada.
        const proprios: llvm.Value[] = [];
        // Vetores convertidos para a disposição de um parâmetro `T[]` (original, convertido).
        const vetoresARestaurar: [llvm.Value, llvm.Value][] = [];
        for (let i = primeiro; i < alvo.arg_size(); i++) {
            const indice = i - primeiro;
            const tipoLlvm = alvo.getArg(i).getType();
            const tipoDelegua = pendente.tiposParametros[indice] ?? tipoPeloLlvm(tipoLlvm);
            if (indice === pendente.indiceVariadico) {
                const excedentes = vetorDeArgumentos.call(this, vetor, indice, quantidade);
                proprios.push(excedentes);
                argumentos.push(argumentoParaParametro.call(this, excedentes, tipoDelegua, tipoLlvm));
                continue;
            }
            // Argumento ausente (menos argumentos que parâmetros): nulo.
            const presente = this.montador.CreateICmpSGT(
                quantidade,
                ConstantInt.get(this.contexto, new APInt(32, indice)),
                'presente'
            );
            const posicao = this.montador.CreateInBoundsGEP(
                ptr,
                vetor,
                [ConstantInt.get(this.contexto, new APInt(32, indice))],
                'posicao'
            );
            const vetorValido = this.montador.CreateSelect(
                presente,
                posicao,
                this.criarAllocaNuloTrampolim(),
                'posicao_valida'
            );
            const valor = this.montador.CreateLoad(ptr, vetorValido, 'argumento');
            // Função embutida (C): ponteiro passa direto (ex.: char*), sem a convenção ptr*.
            if (pendente.tiposParametros[indice] === undefined && tipoEhPonteiro(tipoLlvm)) {
                argumentos.push(valor);
                continue;
            }
            const vetorTipado = this.vetorParaTipo(valor, 'qualquer', tipoDelegua, undefined, (original, convertido) =>
                vetoresARestaurar.push([original, convertido])
            );
            if (vetorTipado) proprios.push(vetorTipado);
            argumentos.push(argumentoParaParametro.call(this, vetorTipado ?? valor, tipoDelegua, tipoLlvm));
        }
        const encerrarLimpeza = abrirQuadroLimpeza.call(this, proprios);
        const resultado = this.montador.CreateCall(alvo, argumentos);
        encerrarLimpeza();
        this.restaurarVetoresConvertidos(vetoresARestaurar);
        for (const proprio of proprios) this.emitirArcLiberar(proprio);
        if (alvo.getReturnType().isVoidTy()) {
            this.montador.CreateRet(nulo);
            continue;
        }
        if (!tipoEhPonteiro(resultado.getType())) {
            this.montador.CreateRet(this.embalarComoQualquer(resultado));
            continue;
        }
        // Funções do programa devolvem ponteiros gerenciados +1; embutidas (texto de C) também.
        const proprio = pendente.tipoRetorno === undefined || this.retornoPonteiroEhProprio(pendente.tipoRetorno);
        if (!proprio) this.emitirArcReter(resultado);
        this.montador.CreateRet(resultado);
    }
    this.trampolinsPendentes = [];
}

/** Slot com ponteiro nulo, para argumentos ausentes num trampolim. */
export function criarAllocaNuloTrampolim(this: CompiladorLLVM): llvm.Value {
    return this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'argumento_ausente', true);
}

/** Erro para valor que não pode ser chamado. */
export function erroChamadaInvalida(linha?: number): ErroCompilador {
    const erro = new ErroCompilador('Este valor não pode ser chamado como função.');
    erro.linha = linha;
    return erro;
}

export async function compilarExpressaoDeleguaFuncao(this: CompiladorLLVM, expressao: FuncaoConstruto): Promise<any> {
    // Função anônima usada como valor (ver visitarExpressaoFuncaoConstruto).
    if (!this.montador || !this.modulo) return Promise.resolve(expressao);
    return this.criarValorFuncaoAnonima(expressao);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        visitarExpressaoDeleguaFuncao: typeof compilarExpressaoDeleguaFuncao;
        chamarValorFuncao: typeof chamarValorFuncao;
        criarAllocaNuloTrampolim: typeof criarAllocaNuloTrampolim;
        criarValorFuncaoAnonima: typeof criarValorFuncaoAnonima;
        criarValorFuncaoNomeada: typeof criarValorFuncaoNomeada;
        obterTrampolimFuncaoNomeada: typeof obterTrampolimFuncaoNomeada;
        encerrarCapturasCorpo: typeof encerrarCapturasCorpo;
        iniciarCapturasCorpo: typeof iniciarCapturasCorpo;
        preencherTrampolins: typeof preencherTrampolins;
        slotCelulaCapturada: typeof slotCelulaCapturada;
    }
}

export const membrosFuncoesValor = {
    visitarExpressaoDeleguaFuncao: compilarExpressaoDeleguaFuncao,
    chamarValorFuncao,
    criarAllocaNuloTrampolim,
    criarValorFuncaoAnonima,
    criarValorFuncaoNomeada,
    obterTrampolimFuncaoNomeada,
    encerrarCapturasCorpo,
    iniciarCapturasCorpo,
    preencherTrampolins,
    slotCelulaCapturada,
};
