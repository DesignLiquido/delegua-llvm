import { Bloco, Escolha, Literal, Retorna, Se, Vetor, Elvis, SeTernario } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { OperandoInterface } from '../interfaces';
import * as caminho from 'path';
import { ErroCompilador } from '../erros/erro-compilador';
import { tipoEhInteiroDelegua, tipoEhVetor, tipoEhDicionario, definirTipoPrevalente } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Condicionais: `se`, `escolha` (com `switch` nativo quando possível), o ternário e o operador elvis.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarDeclaracaoSe(this: CompiladorLLVM, declaracao: Se): Promise<any> {
    this.definirLocalizacaoDebug(declaracao.condicao.linha ?? 0, 0);
    const funcaoAtual = this.montador.GetInsertBlock().getParent();

    const condicaoRaw = await declaracao.condicao.aceitar(this);
    const condicao = this.carregarCondicao(
        condicaoRaw,
        declaracao.condicao.tipo,
        this.NOMES_BLOCOS.LOAD_CONDICAO_SE
    );

    const blocoEntao = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.SE_ENTAO, funcaoAtual);
    const blocoApos = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.SE_APOS, funcaoAtual);

    // Cria bloco senão apenas quando há caminho alternativo, evitando blocos vazios.
    const blocoSenao = declaracao.caminhoSenao
        ? llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.SE_SENAO, funcaoAtual, blocoApos)
        : blocoApos;

    this.montador.CreateCondBr(condicao, blocoEntao, blocoSenao);

    this.montador.SetInsertPoint(blocoEntao);
    if (declaracao.caminhoEntao) {
        await declaracao.caminhoEntao.aceitar(this);
    }
    if (!this.montador.GetInsertBlock().getTerminator()) {
        this.montador.CreateBr(blocoApos);
    }

    if (declaracao.caminhoSenao) {
        this.montador.SetInsertPoint(blocoSenao);
        await declaracao.caminhoSenao.aceitar(this);
        if (!this.montador.GetInsertBlock().getTerminator()) {
            this.montador.CreateBr(blocoApos);
        }
    }

    this.montador.SetInsertPoint(blocoApos);
    return Promise.resolve();
}

/**
 * Processa uma declaração de escolha (switch).
 *
 * Quando o valor discriminado é inteiro e todos os casos são literais inteiros
 * emite a instrução `switch` nativa do LLVM, que o backend transforma em tabela
 * de salto ou árvore de decisão binária — ambas mais eficientes que uma cadeia
 * linear de `icmp` + `cond_br`.
 *
 * Nos demais casos (tipo texto, condições compostas com OR, etc.) mantém a
 * implementação original por cadeia de comparações.
 */
export async function compilarDeclaracaoEscolha(this: CompiladorLLVM, declaracao: Escolha): Promise<any> {
    this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
    const funcaoAtual = this.montador.GetInsertBlock().getParent();

    const valorEscolhaRaw = await declaracao.identificadorOuLiteral.aceitar(this);
    const valorEscolha = this.carregarValorSeNecessario(
        valorEscolhaRaw,
        declaracao.identificadorOuLiteral.tipo,
        this.NOMES_BLOCOS.LOAD_ESCOLHA
    );

    if (this.escolhaPodeUsarSwitchNativo(declaracao)) {
        // Caminho otimizado: instrução switch nativa do LLVM.
        // O backend a transforma em tabela de salto ou árvore de decisão binária,
        // ambas mais eficientes que a cadeia linear de icmp + cond_br.
        const blocoPadrao = declaracao.caminhoPadrao
            ? llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_PADRAO, funcaoAtual)
            : null;
        const blocoApos = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_APOS, funcaoAtual);

        const instrucaoSwitch = this.montador.CreateSwitch(
            valorEscolha,
            blocoPadrao ?? blocoApos,
            declaracao.caminhos.length
        );

        for (let i = 0; i < declaracao.caminhos.length; i++) {
            const caso = declaracao.caminhos[i];
            const blocoCorpo = llvm.BasicBlock.Create(
                this.contexto,
                `${this.NOMES_BLOCOS.ESCOLHA_CORPO}_${i}`,
                funcaoAtual
            );
            const valorCaso = ConstantInt.get(
                this.contexto,
                new APInt(32, Math.trunc((caso.condicoes[0] as Literal).valor as number))
            );
            instrucaoSwitch.addCase(valorCaso, blocoCorpo);

            this.montador.SetInsertPoint(blocoCorpo);
            await this.processarDeclaracoesBloco(caso.declaracoes);
            if (!this.montador.GetInsertBlock().getTerminator()) {
                this.montador.CreateBr(blocoApos);
            }
        }

        if (blocoPadrao) {
            this.montador.SetInsertPoint(blocoPadrao);
            await this.processarDeclaracoesBloco(declaracao.caminhoPadrao.declaracoes);
            if (!this.montador.GetInsertBlock().getTerminator()) {
                this.montador.CreateBr(blocoApos);
            }
        }

        this.montador.SetInsertPoint(blocoApos);
    } else {
        // Caminho geral: cadeia linear de icmp + cond_br.
        // Usado quando o tipo não é inteiro ou há condições compostas (OR).
        const { blocosCasos, blocoPadrao, blocoApos } = this.criarBlocosCasosEscolha(declaracao, funcaoAtual);
        const tipoEscolha = this.resolverTipoConstruto(declaracao.identificadorOuLiteral);

        const blocoInicial = blocosCasos.length > 0 ? blocosCasos[0] : blocoPadrao || blocoApos;
        this.montador.CreateBr(blocoInicial);

        for (let indiceCaso = 0; indiceCaso < declaracao.caminhos.length; indiceCaso++) {
            this.montador.SetInsertPoint(blocosCasos[indiceCaso]);

            const caso = declaracao.caminhos[indiceCaso];
            const comparacaoFinal = await this.construirComparacaoCaso(valorEscolha, tipoEscolha, caso.condicoes);

            const blocoCorpo = llvm.BasicBlock.Create(
                this.contexto,
                `${this.NOMES_BLOCOS.ESCOLHA_CORPO}_${indiceCaso}`,
                funcaoAtual
            );

            const proximoBloco = this.obterProximoBloco(indiceCaso, blocosCasos, blocoPadrao, blocoApos);

            this.montador.CreateCondBr(comparacaoFinal, blocoCorpo, proximoBloco);

            this.montador.SetInsertPoint(blocoCorpo);
            await this.processarDeclaracoesBloco(caso.declaracoes);
            if (!this.montador.GetInsertBlock().getTerminator()) {
                this.montador.CreateBr(blocoApos);
            }
        }

        if (blocoPadrao) {
            this.montador.SetInsertPoint(blocoPadrao);
            await this.processarDeclaracoesBloco(declaracao.caminhoPadrao.declaracoes);
            if (!this.montador.GetInsertBlock().getTerminator()) {
                this.montador.CreateBr(blocoApos);
            }
        }

        this.montador.SetInsertPoint(blocoApos);
    }

    return Promise.resolve();
}

/**
 * Retorna verdadeiro quando todos os casos de uma escolha contêm exatamente uma
 * condição que é um literal inteiro sem casas decimais. Nesse caso é possível
 * emitir a instrução nativa `switch` do LLVM em vez de uma cadeia de `icmp`.
 */
export function escolhaPodeUsarSwitchNativo(this: CompiladorLLVM, declaracao: Escolha): boolean {
    const tipoEscolha = this.resolverTipoConstruto(declaracao.identificadorOuLiteral);
    if (!tipoEhInteiroDelegua(tipoEscolha)) {
        return false;
    }

    return declaracao.caminhos.every(
        (caso) =>
            caso.condicoes.length === 1 &&
            caso.condicoes[0] instanceof Literal &&
            typeof (caso.condicoes[0] as Literal).valor === 'number' &&
            Number.isInteger((caso.condicoes[0] as Literal).valor)
    );
}

/**
 * Constrói a comparação OR de todas as condições de um caso.
 * Retorna um llvm.Value booleano que é true se qualquer condição for satisfeita.
 */
export async function construirComparacaoCaso(
    this: CompiladorLLVM,
    valorEscolha: llvm.Value,
    tipoEscolha: string,
    condicoes: ConstrutoInterface[]
): Promise<llvm.Value> {
    let comparacaoFinal: llvm.Value = null;

    for (const condicao of condicoes) {
        const valorCaso: llvm.Value = await condicao.aceitar(this);
        const tipoCaso = this.resolverTipoConstruto(condicao);

        const operandoEscolhaResolvido: OperandoInterface = this.resolverOperando(valorEscolha, tipoEscolha);
        const operandoCasoResolvido: OperandoInterface = this.resolverOperando(valorCaso, tipoCaso);

        const comparacao = await this.resolverIgualdade(operandoEscolhaResolvido, operandoCasoResolvido);

        if (comparacaoFinal === null) {
            comparacaoFinal = comparacao;
        } else {
            comparacaoFinal = this.montador.CreateOr(comparacaoFinal, comparacao, this.NOMES_BLOCOS.CASO_OU);
        }
    }

    return comparacaoFinal;
}

/**
 * Cria todos os blocos básicos necessários para a estrutura de escolha.
 */
export function criarBlocosCasosEscolha(
    this: CompiladorLLVM,
    declaracao: Escolha,
    funcaoAtual: llvm.Function
): {
    blocosCasos: llvm.BasicBlock[];
    blocoPadrao: llvm.BasicBlock | null;
    blocoApos: llvm.BasicBlock;
} {
    const blocoApos = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_APOS, funcaoAtual);

    const blocosCasos: llvm.BasicBlock[] = [];
    for (let indiceCaso = 0; indiceCaso < declaracao.caminhos.length; indiceCaso++) {
        const blocoCaso = llvm.BasicBlock.Create(
            this.contexto,
            `${this.NOMES_BLOCOS.ESCOLHA_CASO}_${indiceCaso}`,
            funcaoAtual
        );
        blocosCasos.push(blocoCaso);
    }

    let blocoPadrao: llvm.BasicBlock | null = null;
    if (declaracao.caminhoPadrao) {
        blocoPadrao = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.ESCOLHA_PADRAO, funcaoAtual);
    }

    return { blocosCasos, blocoPadrao, blocoApos };
}

/**
 * Determina o próximo bloco na estrutura de escolha.
 */
export function obterProximoBloco(
    this: CompiladorLLVM,
    indiceCasoAtual: number,
    blocosCasos: llvm.BasicBlock[],
    blocoPadrao: llvm.BasicBlock | null,
    blocoApos: llvm.BasicBlock
): llvm.BasicBlock {
    const proximoIndiceCaso = indiceCasoAtual + 1;
    if (proximoIndiceCaso < blocosCasos.length) {
        return blocosCasos[proximoIndiceCaso];
    }
    return blocoPadrao || blocoApos;
}

/**
 * Tipo de `condicao ? a : b`: o dos dois ramos, se for o mesmo; o numérico prevalente; o
 * ancestral comum de duas classes; o do outro ramo, se um é `nulo` e o outro, ponteiro. Nos
 * demais casos, `qualquer`.
 */
export function tipoTernario(this: CompiladorLLVM, expressao: SeTernario): string {
    const tipoSe = this.resolverTipoConstruto(expressao.expressaoSe) ?? 'qualquer';
    const tipoSenao = this.resolverTipoConstruto(expressao.expressaoSenao) ?? 'qualquer';
    if (tipoSe === tipoSenao) return tipoSe === 'nulo' ? 'qualquer' : tipoSe;

    const numericos = ['inteiro', 'longo', 'número', 'numero'];
    if (numericos.includes(tipoSe) && numericos.includes(tipoSenao)) {
        return definirTipoPrevalente(
            tipoSe === 'numero' ? 'número' : tipoSe,
            tipoSenao === 'numero' ? 'número' : tipoSenao
        );
    }

    const ehPonteiro = (tipo: string) =>
        tipo === 'texto' || tipoEhVetor(tipo) || tipoEhDicionario(tipo) || this.ehTipoObjeto(tipo);
    if (tipoSe === 'nulo' && ehPonteiro(tipoSenao)) return tipoSenao;
    if (tipoSenao === 'nulo' && ehPonteiro(tipoSe)) return tipoSe;

    // Um literal de vetor segue o tipo dos elementos do outro ramo (ex.: `c ? nomes : []`).
    if (tipoEhVetor(tipoSe) && tipoEhVetor(tipoSenao)) {
        if (expressao.expressaoSenao instanceof Vetor && expressao.expressaoSenao.valores.length === 0) return tipoSe;
        if (expressao.expressaoSe instanceof Vetor && expressao.expressaoSe.valores.length === 0) return tipoSenao;
    }

    if (this.ehTipoObjeto(tipoSe) && this.ehTipoObjeto(tipoSenao)) {
        const ancestrais: string[] = [];
        for (let atual: string | undefined = tipoSe; atual; atual = this.superClasses.get(atual)) ancestrais.push(atual);
        for (let atual: string | undefined = tipoSenao; atual; atual = this.superClasses.get(atual)) {
            if (ancestrais.includes(atual)) return atual;
        }
    }
    return 'qualquer';
}

/** Valor de um ramo do ternário, no tipo do resultado. Indefinido se o ramo não tem valor. */
export async function avaliarRamoTernario(this: CompiladorLLVM, ramo: ConstrutoInterface, tipoResultado: string): Promise<llvm.Value | undefined> {
    this.tiparLiteralVetor(ramo, tipoResultado);
    const resolvido = await ramo.aceitar(this);
    const tipoRamo = this.tipoValorCarregado(resolvido, this.resolverTipoConstruto(ramo));

    if (!(resolvido instanceof VariavelEscopo)) {
        if (typeof (resolvido as any)?.getType !== 'function') {
            const erroRamo = new ErroCompilador(
                `Expressão não suportada em um ramo do ternário (${(ramo as any)?.constructor?.name ?? 'desconhecida'}).`
            );
            erroRamo.linha = ramo.linha;
            throw erroRamo;
        }
        if ((resolvido as llvm.Value).getType().isVoidTy?.()) return undefined;
    }

    if (tipoResultado === 'qualquer') return this.operandoComoQualquer(resolvido, tipoRamo);
    const valor =
        resolvido instanceof VariavelEscopo && tipoEhVetor(tipoResultado) && tipoEhVetor(tipoRamo)
            ? this.ponteiroParaVetor(resolvido)
            : this.resolverOperando(resolvido, tipoRamo).valor;
    return this.ajustarQualquerAoTipoLlvm(valor, this.obterTipoValorTernario(tipoResultado));
}

/** Tipo LLVM do valor (já carregado) do ternário: vetores e instâncias são ponteiros. */
export function obterTipoValorTernario(this: CompiladorLLVM, tipo: string): llvm.Type {
    return tipoEhVetor(tipo) || tipoEhDicionario(tipo) || this.ehTipoObjeto(tipo)
        ? this.montador.getPtrTy()
        : this.obterTipoLlvm(tipo);
}

export async function compilarExpressaoSeTernario(this: CompiladorLLVM, expressao: SeTernario): Promise<any> {
    this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
    const tipo = this.tipoTernario(expressao);
    // Quem consulta o tipo no AST precisa do mesmo tipo com que o valor é gerado.
    expressao.tipo = tipo as any;

    const condicaoResolvida = await expressao.condicao.aceitar(this);
    const condicao = this.carregarCondicao(condicaoResolvida, expressao.condicao.tipo, 'ternary_cond');

    // Só o ramo escolhido é avaliado.
    const funcaoAtual = this.montador.GetInsertBlock().getParent();
    const blocoSe = llvm.BasicBlock.Create(this.contexto, 'ternario_se', funcaoAtual);
    const blocoSenao = llvm.BasicBlock.Create(this.contexto, 'ternario_senao', funcaoAtual);
    const blocoApos = llvm.BasicBlock.Create(this.contexto, 'ternario_apos', funcaoAtual);
    this.montador.CreateCondBr(condicao, blocoSe, blocoSenao);

    const semValor = tipo === 'vazio';
    const tipoLlvm = semValor ? undefined : this.obterTipoValorTernario(tipo);
    const resultado = semValor ? undefined : this.criarAllocaNoBlocoEntrada(tipoLlvm, 'ternario_resultado');

    for (const [bloco, ramo] of [
        [blocoSe, expressao.expressaoSe],
        [blocoSenao, expressao.expressaoSenao],
    ] as [llvm.BasicBlock, ConstrutoInterface][]) {
        this.montador.SetInsertPoint(bloco);
        if (semValor) {
            await ramo.aceitar(this);
        } else {
            const valor = await this.avaliarRamoTernario(ramo, tipo);
            this.montador.CreateStore(
                valor ?? (llvm.Constant.getNullValue(tipoLlvm) as unknown as llvm.Value),
                resultado
            );
        }
        this.montador.CreateBr(blocoApos);
    }

    this.montador.SetInsertPoint(blocoApos);
    if (semValor) return Promise.resolve();
    return Promise.resolve(this.montador.CreateLoad(tipoLlvm, resultado, 'ternario_valor'));
}

export async function compilarExpressaoElvis(this: CompiladorLLVM, expressao: Elvis): Promise<any> {
    // Quando o montador não está em contexto de IR (testes isolados), fallback JS.
    if (!this.montador?.GetInsertBlock?.()) {
        const esq = await expressao.esquerda.aceitar(this);
        if (esq) return Promise.resolve(esq);
        return await expressao.direita.aceitar(this);
    }

    const funcaoAtual = this.montador.GetInsertBlock().getParent();

    // Avalia o lado esquerdo.
    const esquerdaResolvido = await expressao.esquerda.aceitar(this);
    const tipoEsq = this.resolverTipoConstruto(expressao.esquerda);
    const tipoLlvmEsq = this.obterTipoLlvm(tipoEsq);
    let valorEsquerdo: llvm.Value;
    if (esquerdaResolvido instanceof VariavelEscopo) {
        valorEsquerdo = this.montador.CreateLoad(tipoLlvmEsq, esquerdaResolvido.variavelLlvm, 'elvis_esq');
    } else {
        valorEsquerdo = esquerdaResolvido as llvm.Value;
    }

    const condicao = this.garantirCondicaoI1(valorEsquerdo);

    const blocoEsqVerdadeiro = llvm.BasicBlock.Create(this.contexto, 'elvis_esq_true', funcaoAtual);
    const blocoEsqNulo = llvm.BasicBlock.Create(this.contexto, 'elvis_esq_null', funcaoAtual);
    const blocoJuncao = llvm.BasicBlock.Create(this.contexto, 'elvis_juncao', funcaoAtual);

    this.montador.CreateCondBr(condicao, blocoEsqVerdadeiro, blocoEsqNulo);

    // Bloco esquerda verdadeira: usa valorEsquerdo diretamente.
    this.montador.SetInsertPoint(blocoEsqVerdadeiro);
    const bbEsqTrue = this.montador.GetInsertBlock();
    this.montador.CreateBr(blocoJuncao);

    // Bloco esquerda nula: avalia direita.
    this.montador.SetInsertPoint(blocoEsqNulo);
    const direitaRaw = await expressao.direita.aceitar(this);
    const tipoDir = this.resolverTipoConstruto(expressao.direita);
    const tipoLlvmDir = this.obterTipoLlvm(tipoDir);
    let valorDireito: llvm.Value;
    if (direitaRaw instanceof VariavelEscopo) {
        valorDireito = this.montador.CreateLoad(tipoLlvmDir, direitaRaw.variavelLlvm, 'elvis_dir');
    } else {
        valorDireito = direitaRaw as llvm.Value;
    }
    const bbEsqNull = this.montador.GetInsertBlock();
    this.montador.CreateBr(blocoJuncao);

    // Bloco de convergência: PHI entre os dois caminhos.
    this.montador.SetInsertPoint(blocoJuncao);
    const phi = this.montador.CreatePHI(tipoLlvmEsq, 2, 'elvis_res');
    phi.addIncoming(valorEsquerdo, bbEsqTrue);
    phi.addIncoming(valorDireito, bbEsqNull);

    return Promise.resolve(phi);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoSe: typeof compilarDeclaracaoSe;
        visitarDeclaracaoSe: typeof compilarDeclaracaoSe;
        compilarDeclaracaoEscolha: typeof compilarDeclaracaoEscolha;
        visitarDeclaracaoEscolha: typeof compilarDeclaracaoEscolha;
        escolhaPodeUsarSwitchNativo: typeof escolhaPodeUsarSwitchNativo;
        construirComparacaoCaso: typeof construirComparacaoCaso;
        criarBlocosCasosEscolha: typeof criarBlocosCasosEscolha;
        obterProximoBloco: typeof obterProximoBloco;
        tipoTernario: typeof tipoTernario;
        avaliarRamoTernario: typeof avaliarRamoTernario;
        obterTipoValorTernario: typeof obterTipoValorTernario;
        compilarExpressaoSeTernario: typeof compilarExpressaoSeTernario;
        visitarExpressaoSeTernario: typeof compilarExpressaoSeTernario;
        compilarExpressaoElvis: typeof compilarExpressaoElvis;
        visitarExpressaoElvis: typeof compilarExpressaoElvis;
    }
}

export const membrosCondicionais = {
    compilarDeclaracaoSe,
    visitarDeclaracaoSe: compilarDeclaracaoSe,
    compilarDeclaracaoEscolha,
    visitarDeclaracaoEscolha: compilarDeclaracaoEscolha,
    escolhaPodeUsarSwitchNativo,
    construirComparacaoCaso,
    criarBlocosCasosEscolha,
    obterProximoBloco,
    tipoTernario,
    avaliarRamoTernario,
    obterTipoValorTernario,
    compilarExpressaoSeTernario,
    visitarExpressaoSeTernario: compilarExpressaoSeTernario,
    compilarExpressaoElvis,
    visitarExpressaoElvis: compilarExpressaoElvis,
};
