import { AcessoMetodoOuPropriedade, Variavel, AcessoMetodo, AcessoPropriedade } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { NOME_CLASSE_EXCECAO } from '../excecoes';
import { ErroCompilador } from '../erros/erro-compilador';
import { tipoEhDicionario } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Acesso a membros (`obj.propriedade`, `obj.metodo`): campos de classes, dicionários e valores `qualquer`.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarExpressaoAcessoMetodo(this: CompiladorLLVM, expressao: AcessoMetodo): Promise<any> {
    return Promise.resolve({
        objeto: expressao.objeto,
        nomeMetodo: expressao.nomeMetodo,
    });
}

export async function compilarExpressaoAcessoMetodoOuPropriedade(this: CompiladorLLVM, expressao: AcessoMetodoOuPropriedade): Promise<any> {
    const objetoResolvido = await expressao.objeto.aceitar(this);
    let objetoPtr: llvm.Value;
    let nomeClasse: string;

    if (objetoResolvido instanceof VariavelEscopo) {
        objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
        nomeClasse = objetoResolvido.tipo;
    } else {
        objetoPtr = objetoResolvido as llvm.Value;
    }

    if (!nomeClasse && expressao.objeto.constructor === Variavel) {
        nomeClasse = this.pilhaVariaveisEscopo.obterValor((expressao.objeto as Variavel).simbolo.lexema)?.tipo;
    }

    // Acesso encadeado (ex.: isto.tipos.E): o sub-objeto resolveu para llvm.Value sem tipo.
    // Infere nomeClasse a partir do AST do sub-objeto.
    if (!nomeClasse) {
        const tipoInferido = this.resolverTipoConstruto(expressao.objeto as ConstrutoInterface);
        if (tipoInferido) nomeClasse = tipoInferido;
    }

    // Valor de módulo embutido (`argumentos.quantidade`): lido por uma função C sem parâmetros.
    if (nomeClasse?.startsWith('modulo:')) {
        const componente = this.mapaModulos.get(nomeClasse.slice('modulo:'.length))?.get(expressao.simbolo.lexema);
        if (componente?.ehValor) return this.montador.CreateCall(componente.callee, [], expressao.simbolo.lexema);
    }

    // Açúcar sintático: `obj.propriedade` em um dicionário (literal {} ou campo
    // `qualquer` populado com {}) equivale a `obj["propriedade"]`.
    if (tipoEhDicionario(nomeClasse)) {
        const dictPtr = this.resolverPonteiroDireto(objetoResolvido);
        const chavePtr = this.montador.CreateGlobalStringPtr(expressao.simbolo.lexema, 'dict_chave', 0, this.modulo);
        return this.montador.CreateCall(this.funcaoDicionarioObter, [dictPtr, chavePtr], 'dict_obtido');
    }

    const nomeMembro = expressao.simbolo.lexema;
    const mapaIndices = this.indicesPropriedades.get(nomeClasse);
    const mapaTipos = this.tiposPropriedades.get(nomeClasse);
    const indice = mapaIndices?.get(nomeMembro);
    const tipoProp = mapaTipos?.get(nomeMembro);

    // Objeto em `qualquer`: campo escolhido pela classe real em tempo de execução.
    if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
        return this.obterPropriedadeQualquer(
            this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
            nomeMembro
        );
    }

    // Variável de `pegue` sem tipo: pode guardar qualquer objeto lançado por `falhar` (ex.:
    // `falhar Erro(3)` com uma classe que não herda de Excecao). Membro que Excecao não tem:
    // escolhido pela classe real, em tempo de execução.
    if ((indice === undefined || !tipoProp) && nomeClasse === NOME_CLASSE_EXCECAO) {
        return this.obterPropriedadeQualquer(objetoPtr, nomeMembro);
    }

    // Propriedade de um escalar (`vetor[5].algo`): não existe; como no interpretador, é uma
    // exceção em tempo de execução, que `tente` pode pegar.
    if (['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico'].includes(nomeClasse)) {
        return this.obterPropriedadeQualquer(
            this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, nomeClasse),
            nomeMembro
        );
    }

    if (indice === undefined || !tipoProp) {
        const mensagem = nomeClasse === 'qualquer'
            ? `Propriedade '${nomeMembro}' não pode ser acessada em valor de tipo 'qualquer': o compilador não conhece a estrutura em tempo de compilação.`
            : `Propriedade '${nomeMembro}' não encontrada na classe '${nomeClasse ?? 'desconhecida'}'.`;
        const erroMembro = new ErroCompilador(mensagem);
        erroMembro.linha = expressao.linha;
        erroMembro.tamanhoToken = nomeMembro.length;
        erroMembro.arquivo = this.arquivoDeSimbolo(expressao.simbolo);
        throw erroMembro;
    }

    const tipoStruct = this.registroClasses.get(nomeClasse);
    const tipoLlvm = this.obterTipoLlvm(tipoProp);
    const gepPtr = this.montador.CreateInBoundsGEP(
        tipoStruct,
        objetoPtr,
        [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
        `${nomeMembro}_ptr`
    );

    // Campos de estrutura estrangeira: vetores fixos e estruturas aninhadas devolvem o
    // endereço; campos byte são estendidos para inteiro.
    const campoEstrangeiro = this.lerCampoEstruturaEstrangeira(nomeClasse, nomeMembro, gepPtr);
    if (campoEstrangeiro) return campoEstrangeiro;

    return this.montador.CreateLoad(tipoLlvm, gepPtr, nomeMembro);
}

export async function compilarExpressaoAcessoPropriedade(this: CompiladorLLVM, expressao: AcessoPropriedade): Promise<any> {
    const objetoResolvido = await expressao.objeto.aceitar(this);
    let objetoPtr: llvm.Value;
    let nomeClasse: string;

    if (objetoResolvido instanceof VariavelEscopo) {
        objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
        nomeClasse = objetoResolvido.tipo;
    } else {
        objetoPtr = objetoResolvido as llvm.Value;
    }

    if (!nomeClasse && expressao.objeto.constructor === Variavel) {
        nomeClasse = this.pilhaVariaveisEscopo.obterValor((expressao.objeto as Variavel).simbolo.lexema)?.tipo;
    }

    // Acesso encadeado: infere nomeClasse a partir do AST quando não resolvida pelo escopo.
    if (!nomeClasse) {
        const tipoInferido = this.resolverTipoConstruto(expressao.objeto as ConstrutoInterface);
        if (tipoInferido) nomeClasse = tipoInferido;
    }

    const mapaIndices = this.indicesPropriedades.get(nomeClasse);
    const mapaTipos = this.tiposPropriedades.get(nomeClasse);
    const indice = mapaIndices?.get(expressao.nomePropriedade);
    const tipoProp = mapaTipos?.get(expressao.nomePropriedade);

    // Objeto em `qualquer`: campo escolhido pela classe real em tempo de execução.
    if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
        return this.obterPropriedadeQualquer(
            this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
            expressao.nomePropriedade
        );
    }

    if (indice === undefined || !tipoProp) {
        const mensagem = nomeClasse === 'qualquer'
            ? `Propriedade '${expressao.nomePropriedade}' não pode ser acessada em valor de tipo 'qualquer': o compilador não conhece a estrutura em tempo de compilação.`
            : `Propriedade '${expressao.nomePropriedade}' não encontrada na classe '${nomeClasse ?? 'desconhecida'}'.`;
        const erroPropriedade = new ErroCompilador(mensagem);
        erroPropriedade.linha = expressao.linha;
        erroPropriedade.tamanhoToken = expressao.nomePropriedade.length;
        throw erroPropriedade;
    }

    const tipoStruct = this.registroClasses.get(nomeClasse);
    const tipoLlvm = this.obterTipoLlvm(tipoProp);
    const gepPtr = this.montador.CreateInBoundsGEP(
        tipoStruct,
        objetoPtr,
        [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
        `${expressao.nomePropriedade}_ptr`
    );

    const campoEstrangeiro = this.lerCampoEstruturaEstrangeira(nomeClasse, expressao.nomePropriedade, gepPtr);
    if (campoEstrangeiro) return campoEstrangeiro;

    return this.montador.CreateLoad(tipoLlvm, gepPtr, expressao.nomePropriedade);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarExpressaoAcessoMetodo: typeof compilarExpressaoAcessoMetodo;
        visitarExpressaoAcessoMetodo: typeof compilarExpressaoAcessoMetodo;
        compilarExpressaoAcessoMetodoOuPropriedade: typeof compilarExpressaoAcessoMetodoOuPropriedade;
        visitarExpressaoAcessoMetodoOuPropriedade: typeof compilarExpressaoAcessoMetodoOuPropriedade;
        compilarExpressaoAcessoPropriedade: typeof compilarExpressaoAcessoPropriedade;
        visitarExpressaoAcessoPropriedade: typeof compilarExpressaoAcessoPropriedade;
    }
}

export const membrosAcessoMembros = {
    compilarExpressaoAcessoMetodo,
    visitarExpressaoAcessoMetodo: compilarExpressaoAcessoMetodo,
    compilarExpressaoAcessoMetodoOuPropriedade,
    visitarExpressaoAcessoMetodoOuPropriedade: compilarExpressaoAcessoMetodoOuPropriedade,
    compilarExpressaoAcessoPropriedade,
    visitarExpressaoAcessoPropriedade: compilarExpressaoAcessoPropriedade,
};
