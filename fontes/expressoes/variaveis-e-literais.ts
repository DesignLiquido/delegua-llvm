import { Constante, Literal, TipoDe, Variavel } from '@designliquido/delegua';
import llvm, { APFloat, APInt, ConstantFP, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { TipoDeDialeto } from '../interfaces';
import { ErroCompilador } from '../erros/erro-compilador';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Literais, leitura de variáveis e `tipo de`.
 * Implementado como mixin de CompiladorLLVM.
 */

export function compilarExpressaoLiteral(this: CompiladorLLVM, expressao: Literal): Promise<llvm.Value> {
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

export async function compilarExpressaoDeVariavel(this: CompiladorLLVM, expressao: Variavel | Constante): Promise<VariavelEscopo> {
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

export async function compilarExpressaoTipoDe(this: CompiladorLLVM, expressao: TipoDe): Promise<any> {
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

/** Verdadeiro se há variável ou função com esse nome em algum escopo visível. */
export function variavelDeclarada(this: CompiladorLLVM, nome: string): boolean {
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
export function resolverPonteiroDireto(this: CompiladorLLVM, resolvido: any): llvm.Value {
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

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarExpressaoLiteral: typeof compilarExpressaoLiteral;
        visitarExpressaoLiteral: typeof compilarExpressaoLiteral;
        compilarExpressaoDeVariavel: typeof compilarExpressaoDeVariavel;
        visitarExpressaoDeVariavel: typeof compilarExpressaoDeVariavel;
        compilarExpressaoTipoDe: typeof compilarExpressaoTipoDe;
        visitarExpressaoTipoDe: typeof compilarExpressaoTipoDe;
        variavelDeclarada: typeof variavelDeclarada;
        resolverPonteiroDireto: typeof resolverPonteiroDireto;
    }
}

export const membrosVariaveisELiterais = {
    compilarExpressaoLiteral,
    visitarExpressaoLiteral: compilarExpressaoLiteral,
    compilarExpressaoDeVariavel,
    visitarExpressaoDeVariavel: compilarExpressaoDeVariavel,
    compilarExpressaoTipoDe,
    visitarExpressaoTipoDe: compilarExpressaoTipoDe,
    variavelDeclarada,
    resolverPonteiroDireto,
};
