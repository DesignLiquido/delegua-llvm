import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { FuncaoConstruto, FuncaoDeclaracao, Vetor } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';

import { tipoEhPonteiro, tipoEhVetor, tipoElementoVetor } from './ajudantes';
import type { CompiladorLLVM } from './compilador-llvm';
import { coletarNomesEmFuncoesAnonimas } from './funcoes-valor';
import { VariavelEscopo } from './variavel-escopo';

/**
 * Vetores de elemento conhecido (`inteiro[]`, `texto[]`...): quando uma função pode ser chamada
 * diretamente pelo código C de `mapear`, `filtrarPor` e `ordenar`, e a conversão de um vetor cuja
 * disposição só se conhece em tempo de execução. Implementado como mixin de CompiladorLLVM.
 */

export type MetodoComFuncao = 'mapear' | 'filtrarPor' | 'ordenar';

// Tipos de elemento para os quais há versão C que recebe um ponteiro de função.
const ELEMENTOS_DIRETOS: { [metodo in 'mapear' | 'filtrarPor']: Set<string> } = {
    mapear: new Set(['inteiro', 'número', 'texto']),
    filtrarPor: new Set(['inteiro', 'número']),
};

const normalizar = (tipo: string | undefined | null) => (tipo === 'numero' ? 'número' : tipo);

/**
 * Verdadeiro se `argumento` pode ser passado como ponteiro de função: uma função anônima sem
 * capturas ou uma função nomeada do programa, com os tipos exatos que o código C espera. Nos
 * demais casos (variável com valor de função, capturas, tipos diferentes), o método é executado
 * pelo tempo de execução, com um valor de função.
 */
export function funcaoPodeSerChamadaDireto(
    this: CompiladorLLVM,
    argumento: ConstrutoInterface | undefined,
    metodo: MetodoComFuncao,
    tipoElemento: string
): boolean {
    if (!argumento) return false;
    const elemento = normalizar(tipoElemento);
    if (metodo !== 'ordenar' && !ELEMENTOS_DIRETOS[metodo].has(elemento)) return false;
    const tipoRetornoEsperado = metodo === 'mapear' ? elemento : 'inteiro';

    if (argumento instanceof FuncaoConstruto) {
        if (capturaVariaveis.call(this, argumento)) return false;
        if (metodo === 'ordenar') return true;
        return (
            argumento.parametros.length === 1 &&
            [undefined, null, 'qualquer', elemento].includes(normalizar(argumento.parametros[0].tipoDado)) &&
            argumento.tipoExplicito &&
            normalizar(argumento.tipo) === tipoRetornoEsperado
        );
    }

    const lexema: string | undefined =
        (argumento as any).simbolo?.lexema ?? (argumento as any).simboloFuncao?.lexema;
    let variavel: VariavelEscopo | undefined;
    try {
        variavel = lexema ? this.pilhaVariaveisEscopo.obterValor(lexema) : undefined;
    } catch {
        variavel = undefined;
    }
    if (variavel?.variavelLlvm?.constructor !== llvm.Function) return false;
    const declaracao = variavel.construtoVariavel;
    if (!(declaracao instanceof FuncaoDeclaracao)) return false;
    if (metodo === 'ordenar') return true;
    const { parametros, tipo, tipoExplicito } = declaracao.funcao;
    return (
        parametros.length === 1 &&
        normalizar(parametros[0].tipoDado) === elemento &&
        tipoExplicito &&
        normalizar(tipo) === tipoRetornoEsperado
    );
}

/** Verdadeiro se a função anônima usa `isto` ou variáveis locais de quem a declara. */
function capturaVariaveis(this: CompiladorLLVM, construto: FuncaoConstruto): boolean {
    for (const nome of coletarNomesEmFuncoesAnonimas([construto])) {
        if (nome === 'isto') return true;
        let variavel: VariavelEscopo | undefined;
        try {
            variavel = this.pilhaVariaveisEscopo.obterValor(nome);
        } catch {
            variavel = undefined;
        }
        if (variavel?.variavelLlvm && this.celulaDoSlot.has(variavel.variavelLlvm)) return true;
    }
    return false;
}

/** Códigos de disposição de `delegua_qualquer_para_vetor` (bibliotecas/qualquer.h). */
function codigoDisposicao(compilador: CompiladorLLVM, tipoElemento: string): number {
    if (compilador.elementoVetorGerenciado(tipoElemento)) return 0;
    switch (normalizar(tipoElemento)) {
        case 'inteiro':
            return 1;
        case 'número':
            return 2;
        case 'lógico':
        case 'logico':
            return 3;
        case 'longo':
            return 4;
        default:
            return -1;
    }
}

/**
 * Vetor guardado num `qualquer` (ou num vetor de `qualquer`) para um destino `T[]`: se a disposição
 * dos elementos for outra, é um vetor novo com os elementos convertidos. Devolve undefined quando
 * não há o que converter (o tipo da origem já é conhecido).
 */
export function vetorParaTipo(
    this: CompiladorLLVM,
    valor: llvm.Value | VariavelEscopo,
    tipoOrigem: string | undefined,
    tipoDestino: string | undefined
): llvm.Value | undefined {
    if (!tipoEhVetor(tipoDestino)) return undefined;
    const elementoDestino = tipoElementoVetor(tipoDestino);
    if (!elementoDestino || /^qualquer\b/.test(elementoDestino)) return undefined;
    const origemEhVetorQualquer = tipoEhVetor(tipoOrigem) && /^qualquer\b/.test(tipoElementoVetor(tipoOrigem) ?? '');
    if (tipoOrigem !== 'qualquer' && !origemEhVetorQualquer) return undefined;
    const codigo = codigoDisposicao(this, elementoDestino);
    if (codigo < 0) return undefined;
    if (valor instanceof VariavelEscopo ? !valor.variavelLlvm : !tipoEhPonteiro(valor?.getType?.())) return undefined;

    const ptr = this.montador.getPtrTy();
    const vetor =
        tipoOrigem === 'qualquer' ? this.operandoComoQualquer(valor, 'qualquer') : this.ponteiroParaVetor(valor);
    return this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_para_vetor', ptr, [ptr, this.montador.getInt32Ty()]),
        [vetor, ConstantInt.get(this.contexto, new APInt(32, codigo))],
        'vetor_tipado'
    );
}

/**
 * Tipo de uma variável sem tipo declarado que o avaliador supôs `T[]`, mas cujo inicializador o
 * compilador sabe ser um vetor de `qualquer` (ex.: `v.mapear(f)` com `f` sem tipo).
 */
export function tipoVetorInferido(
    this: CompiladorLLVM,
    declaracao: { tipoExplicito?: boolean; inicializador?: ConstrutoInterface },
    tipo: string
): string {
    if (declaracao.tipoExplicito || !tipoEhVetor(tipo) || !declaracao.inicializador) return tipo;
    if (declaracao.inicializador instanceof Vetor) return tipo;
    const inferido = this.resolverTipoConstruto(declaracao.inicializador);
    const elemento = tipoEhVetor(inferido) ? tipoElementoVetor(inferido) : undefined;
    return elemento && /^qualquer\b/.test(elemento) ? inferido : tipo;
}

/** Vetor de qualquer disposição como vetor de `qualquer` (+1). */
export function vetorComoQualquer(this: CompiladorLLVM, vetor: llvm.Value): llvm.Value {
    const ptr = this.montador.getPtrTy();
    return this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_para_vetor', ptr, [ptr, this.montador.getInt32Ty()]),
        [vetor, ConstantInt.get(this.contexto, new APInt(32, 0))],
        'vetor_qualquer'
    );
}
