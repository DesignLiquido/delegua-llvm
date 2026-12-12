import { AcessoMetodoOuPropriedade, Chamada, Literal, Tupla, Vetor, AcessoIntervaloVariavel, TuplaN, Simbolo } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { TuplaDialeto } from '../interfaces';
import { tipoEhVetor } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Acesso por intervalo (`v[a:b:c]`) e tuplas (`(1, "a", 3)`), vetores de `qualquer` com descritor próprio.
 * Implementado como mixin de CompiladorLLVM.
 */

/**
 * Acesso por intervalo (`v[1:3]`, `t[:2]`, `v[-2:]`) como `fatiar(inicio, fim)`, que tem as
 * mesmas regras: limites negativos contam a partir do fim, e os que passam do tamanho são
 * ajustados a ele.
 */
export async function compilarExpressaoAcessoIntervaloVariavel(this: CompiladorLLVM, expressao: AcessoIntervaloVariavel): Promise<any> {
    const { hashArquivo } = expressao;
    const linha = Number(expressao.linha ?? 0);
    const tipoEntidadeIntervalo = this.resolverTipoConstruto(expressao.entidadeChamada);
    // Com passo (`v[a:b:c]`), ou alvo `qualquer` (pode ser uma tupla, cuja fatia é tupla): o
    // tempo de execução fatia com o algoritmo do interpretador (delegua_qualquer_intervalo).
    if (
        this.montador &&
        (expressao.indicePasso || !tipoEntidadeIntervalo || tipoEntidadeIntervalo === 'qualquer')
    ) {
        return await this.compilarIntervaloTempoExecucao(expressao, tipoEntidadeIntervalo);
    }
    const argumentos: ConstrutoInterface[] = [expressao.indiceInicio ?? new Literal(hashArquivo, linha, 0, 'inteiro')];
    if (expressao.indiceFim) argumentos.push(expressao.indiceFim);
    const simboloFatiar = new Simbolo('IDENTIFICADOR', 'fatiar', null, linha, hashArquivo);
    const tipoEntidade = this.resolverTipoConstruto(expressao.entidadeChamada);
    const acesso = new AcessoMetodoOuPropriedade(hashArquivo, expressao.entidadeChamada, simboloFatiar, tipoEntidade);
    return await new Chamada(hashArquivo, acesso, argumentos).aceitar(this);
}

/** `alvo[inicio:fim:passo]` por delegua_qualquer_intervalo; o valor tem o tipo do alvo. */
export async function compilarIntervaloTempoExecucao(
    this: CompiladorLLVM,
    expressao: AcessoIntervaloVariavel,
    tipoEntidade: string | undefined
): Promise<llvm.Value> {
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();
    const alvoResolvido = await expressao.entidadeChamada.aceitar(this);
    const alvo = tipoEhVetor(tipoEntidade)
        ? this.ponteiroParaVetor(alvoResolvido)
        : this.operandoComoQualquer(alvoResolvido, tipoEntidade || 'qualquer');
    const limite = async (construto: ConstrutoInterface | undefined, padrao: number) => {
        if (!construto) return [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, padrao, true))];
        const valor = await construto.aceitar(this);
        return [ConstantInt.get(this.contexto, new APInt(32, 1)), this.resolverIndiceVetorComoI32(construto, valor, 'intervalo')];
    };
    const [temInicio, inicio] = await limite(expressao.indiceInicio, 0);
    const [temFim, fim] = await limite(expressao.indiceFim, 0);
    const [, passo] = await limite(expressao.indicePasso, 1);
    const passoFinal = expressao.indicePasso ? passo : ConstantInt.get(this.contexto, new APInt(32, 1));
    return this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_intervalo', ptr, [ptr, i32, i32, i32, i32, i32]),
        [alvo, temInicio, inicio, temFim, fim, passoFinal],
        'intervalo'
    );
}

// Elementos de uma tupla de tamanho fixo (`Dupla`, `Trio` etc.), na ordem.
const PROPRIEDADES_TUPLA = [
    'primeiro',
    'segundo',
    'terceiro',
    'quarto',
    'quinto',
    'sexto',
    'setimo',
    'oitavo',
    'nono',
    'decimo',
];

// Tupla de tamanho fixo da sintaxe `[(1, "a")]` (Dupla, Trio...): a mesma tupla de `(1, "a")`.
export async function compilarExpressaoTupla(this: CompiladorLLVM, expressao: Tupla): Promise<any> {
    const expressaoTipada = expressao as unknown as TuplaDialeto & { [propriedade: string]: unknown };
    let itens = expressaoTipada.valores || expressaoTipada.elementos;
    if (!itens) {
        itens = [];
        for (const propriedade of PROPRIEDADES_TUPLA) {
            if (!(propriedade in expressaoTipada)) break;
            itens.push(expressaoTipada[propriedade] as ConstrutoInterface);
        }
    }
    return this.compilarExpressaoTuplaN(new TuplaN(expressao.hashArquivo, expressao.linha, itens));
}

// Tupla (Delégua 1.30): um vetor de `qualquer` cujo descritor ARC é trocado para o de tupla
// (vetor.c). O tempo de execução a lê como vetor (índice, `para cada`, tamanho), escreve
// entre parênteses, resolve `primeiro`...`décimo` e recusa modificações.
export async function compilarExpressaoTuplaN(this: CompiladorLLVM, expressao: TuplaN): Promise<any> {
    const elementos = expressao.elementos || [];
    if (!this.montador || !this.tipoEstruturaVetor) {
        const resolvidos: any[] = [];
        for (const elemento of elementos) {
            resolvidos.push((elemento as any)?.aceitar ? await (elemento as any).aceitar(this) : elemento);
        }
        return resolvidos;
    }

    const vetor = new Vetor(expressao.hashArquivo, expressao.linha, elementos as any[], 'qualquer[]');
    const valor = await this.visitarExpressaoVetor(vetor);
    const ptr = llvm.PointerType.get(this.contexto, 0);
    this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_tupla_marcar', llvm.Type.getVoidTy(this.contexto), [ptr]),
        [valor]
    );
    return valor;
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarExpressaoAcessoIntervaloVariavel: typeof compilarExpressaoAcessoIntervaloVariavel;
        visitarExpressaoAcessoIntervaloVariavel: typeof compilarExpressaoAcessoIntervaloVariavel;
        compilarIntervaloTempoExecucao: typeof compilarIntervaloTempoExecucao;
        compilarExpressaoTupla: typeof compilarExpressaoTupla;
        visitarExpressaoTupla: typeof compilarExpressaoTupla;
        compilarExpressaoTuplaN: typeof compilarExpressaoTuplaN;
        visitarExpressaoTuplaN: typeof compilarExpressaoTuplaN;
    }
}

export const membrosIntervalosETuplas = {
    compilarExpressaoAcessoIntervaloVariavel,
    visitarExpressaoAcessoIntervaloVariavel: compilarExpressaoAcessoIntervaloVariavel,
    compilarIntervaloTempoExecucao,
    compilarExpressaoTupla,
    visitarExpressaoTupla: compilarExpressaoTupla,
    compilarExpressaoTuplaN,
    visitarExpressaoTuplaN: compilarExpressaoTuplaN,
};
