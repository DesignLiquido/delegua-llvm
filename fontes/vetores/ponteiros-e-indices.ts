import { Literal, Vetor } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { tipoEhVetor, tipoElementoVetor, tipoEhPonteiro } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Ponteiros de vetores e conversão de índices.
 * Implementado como mixin de CompiladorLLVM.
 */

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
export function resolverIndiceVetorComoI32(
    this: CompiladorLLVM,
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
export function indiceComoInteiro(this: CompiladorLLVM, valor: llvm.Value, sufixoNome: string): llvm.Value {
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

// Resolve um vetor para um ponteiro Vetor* no heap:
//   - alloca ptr / GEP ptr (variável local ou campo): carrega o ponteiro Vetor*;
//   - Argument, CallInst, LoadInst: já é o ponteiro Vetor*.
export function resolverPonteiroEstruturaVetor(this: CompiladorLLVM, valor: llvm.Value): llvm.Value {
    if (!valor) return valor;
    const construtor = valor.constructor;
    if ((construtor === llvm.AllocaInst || construtor === llvm.GlobalVariable) || construtor === llvm.GetElementPtrInst) {
        return this.montador.CreateLoad(this.montador.getPtrTy(), valor, 'vetor_ptr');
    }
    return valor;
}

/**
 * Ponteiro Vetor* de um argumento ou variável: carrega de alloca/GEP se necessário.
 */
export function ponteiroParaVetor(this: CompiladorLLVM, argumento: unknown): llvm.Value {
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
export function tiparLiteralVetor(this: CompiladorLLVM, construto: unknown, tipoDestino: string | undefined): void {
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

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        resolverIndiceVetorComoI32: typeof resolverIndiceVetorComoI32;
        indiceComoInteiro: typeof indiceComoInteiro;
        resolverPonteiroEstruturaVetor: typeof resolverPonteiroEstruturaVetor;
        ponteiroParaVetor: typeof ponteiroParaVetor;
        tiparLiteralVetor: typeof tiparLiteralVetor;
    }
}

export const membrosPonteirosEIndices = {
    resolverIndiceVetorComoI32,
    indiceComoInteiro,
    resolverPonteiroEstruturaVetor,
    ponteiroParaVetor,
    tiparLiteralVetor,
};
