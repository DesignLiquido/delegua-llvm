import { FormatacaoEscrita, Leia, Retorna, TendoComo, ArgumentoReferenciaFuncao, ReferenciaFuncao, EnquantoComoConstruto, FazerComoConstruto, ParaCadaComoConstruto, ParaComoConstruto, Extensao } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Construtos secundários: formas de expressão dos laços, referências de funções, formatação de escrita, `leia`,
 * extensões e `tendo como`.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarDeclaracaoExtensao(this: CompiladorLLVM, declaracao: Extensao): Promise<any> {
    const membrosOuMetodos = (declaracao as any).membros ?? declaracao.metodos;
    if (Array.isArray(membrosOuMetodos)) {
        await this.aceitarListaDeclaracoes(membrosOuMetodos);
    }

    return Promise.resolve();
}

export async function compilarDeclaracaoTendoComo(this: CompiladorLLVM, declaracao: TendoComo): Promise<any> {
    // Semântica de "tendo como" (ex.: try-with-resources) não implementada; percorre corpo.
    await this.aceitarListaDeclaracoes(declaracao.corpo?.declaracoes);
    return Promise.resolve();
}

export async function compilarExpressaoArgumentoReferenciaFuncao(this: CompiladorLLVM, expressao: ArgumentoReferenciaFuncao): Promise<any> {
    const alvo = (expressao as unknown as { valor?: ConstrutoInterface; argumento?: ConstrutoInterface; referencia?: ConstrutoInterface })
        .valor ??
        (expressao as unknown as { valor?: ConstrutoInterface; argumento?: ConstrutoInterface; referencia?: ConstrutoInterface }).argumento ??
        (expressao as unknown as { valor?: ConstrutoInterface; argumento?: ConstrutoInterface; referencia?: ConstrutoInterface }).referencia;
    if (alvo?.aceitar) {
        return await alvo.aceitar(this);
    }

    return Promise.resolve(alvo);
}

export async function compilarExpressaoEnquanto(this: CompiladorLLVM, expressao: EnquantoComoConstruto): Promise<any> {
    // Trivial: delega ao corpo e condição.
    await expressao.condicao.aceitar(this);
    await this.aceitarListaDeclaracoes(expressao.corpo?.declaracoes);
    return Promise.resolve();
}

export async function compilarExpressaoFazer(this: CompiladorLLVM, expressao: FazerComoConstruto): Promise<any> {
    await this.aceitarListaDeclaracoes(expressao.caminhoFazer?.declaracoes);
    await expressao.condicaoEnquanto.aceitar(this);
    return Promise.resolve();
}

export async function compilarExpressaoFormatacaoEscrita(this: CompiladorLLVM, declaracao: FormatacaoEscrita): Promise<any> {
    const declaracaoTipada = declaracao as unknown as { expressao?: ConstrutoInterface; valor?: ConstrutoInterface; casasDecimais?: number };
    const expressaoBase = declaracaoTipada.expressao ?? declaracaoTipada.valor;
    const valorResolvido = expressaoBase?.aceitar ? await expressaoBase.aceitar(this) : expressaoBase;

    // Semântica conservadora: em caminhos sem IR, aplica formatação textual simples.
    const casasDecimais = declaracaoTipada.casasDecimais;
    if (typeof valorResolvido === 'number' && Number.isInteger(casasDecimais) && casasDecimais >= 0) {
        return Promise.resolve(valorResolvido.toFixed(casasDecimais));
    }

    return Promise.resolve(valorResolvido);
}

export async function compilarExpressaoLeia(this: CompiladorLLVM, expressao: Leia): Promise<llvm.Value> {
    const mensagemPrompt = expressao.argumentos[0];
    const mensagemResolvida = mensagemPrompt
        ? await mensagemPrompt.aceitar(this)
        : this.montador.CreateGlobalStringPtr('', 'leia_prompt_vazio', 0, this.modulo);

    const tipoLeitura = expressao.tipo || 'texto';
    const formatoLeia = this.buscarFormatoLeia(tipoLeitura);
    const result = this.montador.CreateCall(this.funcaoLeia, [mensagemResolvida, formatoLeia]);

    return result;
}

export async function compilarExpressaoPara(this: CompiladorLLVM, expressao: ParaComoConstruto): Promise<any> {
    // Fallback: processa inicializadores, condição e corpo.
    for (const init of [].concat(expressao.inicializador || [])) {
        await init.aceitar(this);
    }
    await expressao.condicao?.aceitar(this);
    await this.aceitarListaDeclaracoes(expressao.corpo?.declaracoes);
    return Promise.resolve();
}

export async function compilarExpressaoParaCada(this: CompiladorLLVM, expressao: ParaCadaComoConstruto): Promise<any> {
    const iteravel = (expressao as any).vetorOuDicionario ?? (expressao as any).iteravel;

    await this.executarCorpoParaCada(
        expressao.variavelIteracao,
        iteravel,
        expressao.corpo?.declaracoes || []
    );
    return Promise.resolve();
}

export async function compilarExpressaoReferenciaFuncao(this: CompiladorLLVM, expressao: ReferenciaFuncao): Promise<any> {
    // Retorna a VariavelEscopo correspondente à referência (se existir).
    try {
        return this.pilhaVariaveisEscopo.obterValor(expressao.simboloFuncao.lexema);
    } catch {
        return undefined;
    }
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoExtensao: typeof compilarDeclaracaoExtensao;
        visitarDeclaracaoExtensao: typeof compilarDeclaracaoExtensao;
        compilarDeclaracaoTendoComo: typeof compilarDeclaracaoTendoComo;
        visitarDeclaracaoTendoComo: typeof compilarDeclaracaoTendoComo;
        compilarExpressaoArgumentoReferenciaFuncao: typeof compilarExpressaoArgumentoReferenciaFuncao;
        visitarExpressaoArgumentoReferenciaFuncao: typeof compilarExpressaoArgumentoReferenciaFuncao;
        compilarExpressaoEnquanto: typeof compilarExpressaoEnquanto;
        visitarExpressaoEnquanto: typeof compilarExpressaoEnquanto;
        compilarExpressaoFazer: typeof compilarExpressaoFazer;
        visitarExpressaoFazer: typeof compilarExpressaoFazer;
        compilarExpressaoFormatacaoEscrita: typeof compilarExpressaoFormatacaoEscrita;
        visitarExpressaoFormatacaoEscrita: typeof compilarExpressaoFormatacaoEscrita;
        compilarExpressaoLeia: typeof compilarExpressaoLeia;
        visitarExpressaoLeia: typeof compilarExpressaoLeia;
        compilarExpressaoPara: typeof compilarExpressaoPara;
        visitarExpressaoPara: typeof compilarExpressaoPara;
        compilarExpressaoParaCada: typeof compilarExpressaoParaCada;
        visitarExpressaoParaCada: typeof compilarExpressaoParaCada;
        compilarExpressaoReferenciaFuncao: typeof compilarExpressaoReferenciaFuncao;
        visitarExpressaoReferenciaFuncao: typeof compilarExpressaoReferenciaFuncao;
    }
}

export const membrosConstrutosSecundarios = {
    compilarDeclaracaoExtensao,
    visitarDeclaracaoExtensao: compilarDeclaracaoExtensao,
    compilarDeclaracaoTendoComo,
    visitarDeclaracaoTendoComo: compilarDeclaracaoTendoComo,
    compilarExpressaoArgumentoReferenciaFuncao,
    visitarExpressaoArgumentoReferenciaFuncao: compilarExpressaoArgumentoReferenciaFuncao,
    compilarExpressaoEnquanto,
    visitarExpressaoEnquanto: compilarExpressaoEnquanto,
    compilarExpressaoFazer,
    visitarExpressaoFazer: compilarExpressaoFazer,
    compilarExpressaoFormatacaoEscrita,
    visitarExpressaoFormatacaoEscrita: compilarExpressaoFormatacaoEscrita,
    compilarExpressaoLeia,
    visitarExpressaoLeia: compilarExpressaoLeia,
    compilarExpressaoPara,
    visitarExpressaoPara: compilarExpressaoPara,
    compilarExpressaoParaCada,
    visitarExpressaoParaCada: compilarExpressaoParaCada,
    compilarExpressaoReferenciaFuncao,
    visitarExpressaoReferenciaFuncao: compilarExpressaoReferenciaFuncao,
};
