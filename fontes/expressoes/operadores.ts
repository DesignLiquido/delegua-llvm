import { AcessoIndiceVariavel, AcessoMetodoOuPropriedade, Agrupamento, Binario, Literal, Logico, Unario, Variavel } from '@designliquido/delegua';
import llvm, { APFloat, APInt, ConstantFP, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { OperandoInterface } from '../interfaces';
import { ErroCompilador } from '../erros/erro-compilador';
import { tipoEhInteiroDelegua, tipoEhVetor, tipoElementoVetor, definirTipoPrevalente, normalizarParaTipoInteiro, tipoEhPonteiro, operandoEhInteiro, operandoEhPonteiroOuTexto, expressaoEhLiteralInteiro, criarConstanteInteira } from '../ajudantes';
import { tipoOperacaoComQualquer } from '../qualquer';
import { OPERADORES_COMPOSTOS } from '../atribuicoes/atribuicoes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Operadores: binários (aritméticos, comparações, bit a bit), lógicos (`e`, `ou`), unários e agrupamento.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarExpressaoBinaria(this: CompiladorLLVM, expressao: Binario): Promise<any> {
    this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
    // Atribuição composta dentro de outra expressão: o avaliador sintático entrega, por
    // exemplo, `n *= 2 + 3` como `(n *= 2) + 3`, em que nada é atribuído a `n`.
    if (OPERADORES_COMPOSTOS.has(expressao.operador.tipo)) {
        const lexema = expressao.operador.lexema;
        const erroComposto = new ErroCompilador(
            `Operador '${lexema}' não pode ser usado dentro de outra expressão. ` +
                `Coloque o lado direito entre parênteses (ex.: n ${lexema} (a + b)).`
        );
        erroComposto.linha = expressao.operador.linha;
        throw erroComposto;
    }
    const promises = await Promise.all([expressao.esquerda.aceitar(this), expressao.direita.aceitar(this)]);

    let operandoEsquerdo: llvm.Value | VariavelEscopo | ConstantFP = promises[0],
        operandoDireito: llvm.Value | VariavelEscopo | ConstantFP = promises[1];

    let tipoEsquerdo = this.resolverTipoConstruto(expressao.esquerda);
    let tipoDireito = this.resolverTipoConstruto(expressao.direita);

    // Um lado `qualquer`: o tipo real só se sabe em tempo de execução (qualquer.ts).
    if (tipoOperacaoComQualquer(expressao.operador.tipo, tipoEsquerdo, tipoDireito)) {
        let esquerdo = this.operandoComoQualquer(operandoEsquerdo as llvm.Value | VariavelEscopo, tipoEsquerdo);
        let direito = this.operandoComoQualquer(operandoDireito as llvm.Value | VariavelEscopo, tipoDireito);
        // Vetores de elementos diferentes: o resultado é um vetor de `qualquer`.
        if (
            tipoEhVetor(tipoEsquerdo) &&
            tipoEhVetor(tipoDireito) &&
            tipoElementoVetor(tipoEsquerdo) !== tipoElementoVetor(tipoDireito)
        ) {
            esquerdo = this.vetorComoQualquer(esquerdo);
            direito = this.vetorComoQualquer(direito);
        }
        return this.operarQualquer(expressao.operador.tipo, esquerdo, direito);
    }

    // Quando um operando é inteiro (por tipo AST ou por tipo LLVM real) e o outro
    // é um literal numérico inteiro, trata o literal como inteiro para evitar
    // promoção indevida a double.
    const esquerdoEhInteiro = operandoEhInteiro(tipoEsquerdo, operandoEsquerdo);
    const direitoEhInteiro = operandoEhInteiro(tipoDireito, operandoDireito);

    const direitaEhLiteralInteiro = expressaoEhLiteralInteiro(expressao.direita);
    const esquerdaEhLiteralInteiro = expressaoEhLiteralInteiro(expressao.esquerda);

    if (esquerdoEhInteiro && tipoDireito === 'número' && direitaEhLiteralInteiro) {
        const { tipoInteiro, bits } = normalizarParaTipoInteiro(tipoEsquerdo);
        tipoEsquerdo = tipoInteiro;
        tipoDireito = tipoInteiro;
        operandoDireito = criarConstanteInteira(this.contexto, bits, (expressao.direita as Literal).valor as number);
    } else if (direitoEhInteiro && tipoEsquerdo === 'número' && esquerdaEhLiteralInteiro) {
        const { tipoInteiro, bits } = normalizarParaTipoInteiro(tipoDireito);
        tipoDireito = tipoInteiro;
        tipoEsquerdo = tipoInteiro;
        operandoEsquerdo = criarConstanteInteira(this.contexto, bits, (expressao.esquerda as Literal).valor as number);
    }

    const operandoEsquerdoResolvido: OperandoInterface = this.resolverOperando(operandoEsquerdo, tipoEsquerdo);
    const operandoDireitoResolvido: OperandoInterface = this.resolverOperando(operandoDireito, tipoDireito);

    const tipoPrevalente = definirTipoPrevalente(
        operandoEsquerdoResolvido.tipo,
        operandoDireitoResolvido.tipo
    );

    if (tipoPrevalente === 'número' && operandoEsquerdoResolvido.tipo !== tipoPrevalente) {
        operandoEsquerdoResolvido.valor = this.montador.CreateSIToFP(
            operandoEsquerdoResolvido.valor,
            llvm.Type.getDoubleTy(this.contexto)
        );
        operandoEsquerdoResolvido.tipo = 'número';
    }

    if (tipoPrevalente === 'número' && operandoDireitoResolvido.tipo !== tipoPrevalente) {
        operandoDireitoResolvido.valor = this.montador.CreateSIToFP(
            operandoDireitoResolvido.valor,
            llvm.Type.getDoubleTy(this.contexto)
        );
        operandoDireitoResolvido.tipo = 'número';
    }

    // `longo` com `inteiro` (ex.: tempo.monotonicoMilissegundos() + limite): estende o
    // operando mais estreito, com sinal, para a largura do outro.
    this.igualarLargurasInteiras(operandoEsquerdoResolvido, operandoDireitoResolvido);

    switch (expressao.operador.tipo) {
        case 'MULTIPLICACAO':
            return this.resolverMultiplicacao(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'ADICAO':
            return this.resolverAdicao(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'SUBTRACAO':
            return this.resolverSubtracao(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'DIVISAO':
            return this.resolverDivisao(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'DIVISAO_INTEIRA':
            return this.resolverDivisaoInteira(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'MODULO':
            return this.resolverModulo(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'EXPONENCIACAO':
            return this.resolverExponenciacao(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'MENOR_MENOR':
            return Promise.resolve(
                this.montador.CreateShl(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
            );
        case 'MAIOR_MAIOR':
            return Promise.resolve(
                this.montador.CreateAShr(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
            );
        case 'BIT_AND':
            return Promise.resolve(
                this.montador.CreateAnd(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
            );
        case 'BIT_OR':
            return Promise.resolve(
                this.montador.CreateOr(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
            );
        case 'BIT_XOR':
            return Promise.resolve(
                this.montador.CreateXor(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
            );
        case 'MENOR':
            if (
                operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                operandoEhPonteiroOuTexto(operandoDireitoResolvido)
            ) {
                return Promise.resolve(
                    this.montador.CreateICmpSLT(
                        this.compararTextos(
                            operandoEsquerdoResolvido.valor,
                            operandoDireitoResolvido.valor,
                            operandoEsquerdoResolvido.tipo,
                            operandoDireitoResolvido.tipo
                        ),
                        llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                    )
                );
            } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                return Promise.resolve(
                    this.montador.CreateICmpSLT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            } else {
                return Promise.resolve(
                    this.montador.CreateFCmpOLT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            }
        case 'MENOR_IGUAL':
            if (
                operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                operandoEhPonteiroOuTexto(operandoDireitoResolvido)
            ) {
                return Promise.resolve(
                    this.montador.CreateICmpSLE(
                        this.compararTextos(
                            operandoEsquerdoResolvido.valor,
                            operandoDireitoResolvido.valor,
                            operandoEsquerdoResolvido.tipo,
                            operandoDireitoResolvido.tipo
                        ),
                        llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                    )
                );
            } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                return Promise.resolve(
                    this.montador.CreateICmpSLE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            } else {
                return Promise.resolve(
                    this.montador.CreateFCmpOLE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            }
        case 'MAIOR':
            if (
                operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                operandoEhPonteiroOuTexto(operandoDireitoResolvido)
            ) {
                return Promise.resolve(
                    this.montador.CreateICmpSGT(
                        this.compararTextos(
                            operandoEsquerdoResolvido.valor,
                            operandoDireitoResolvido.valor,
                            operandoEsquerdoResolvido.tipo,
                            operandoDireitoResolvido.tipo
                        ),
                        llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                    )
                );
            } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                return Promise.resolve(
                    this.montador.CreateICmpSGT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            } else {
                return Promise.resolve(
                    this.montador.CreateFCmpOGT(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            }
        case 'MAIOR_IGUAL':
            if (
                operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                operandoEhPonteiroOuTexto(operandoDireitoResolvido)
            ) {
                return Promise.resolve(
                    this.montador.CreateICmpSGE(
                        this.compararTextos(
                            operandoEsquerdoResolvido.valor,
                            operandoDireitoResolvido.valor,
                            operandoEsquerdoResolvido.tipo,
                            operandoDireitoResolvido.tipo
                        ),
                        llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                    )
                );
            } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                return Promise.resolve(
                    this.montador.CreateICmpSGE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            } else {
                return Promise.resolve(
                    this.montador.CreateFCmpOGE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            }
        case 'IGUAL_IGUAL':
            return this.resolverIgualdade(operandoEsquerdoResolvido, operandoDireitoResolvido);
        case 'DIFERENTE':
            // Comparação com nulo: ICmpNE(ptr, null) em vez de strcmp(ptr, null) que crasharia.
            if (operandoEsquerdoResolvido.tipo === 'nulo' || operandoDireitoResolvido.tipo === 'nulo') {
                return Promise.resolve(
                    this.montador.CreateICmpNE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            }
            if (
                operandoEhPonteiroOuTexto(operandoEsquerdoResolvido) ||
                operandoEhPonteiroOuTexto(operandoDireitoResolvido)
            ) {
                return Promise.resolve(
                    this.montador.CreateICmpNE(
                        this.compararTextos(
                            operandoEsquerdoResolvido.valor,
                            operandoDireitoResolvido.valor,
                            operandoEsquerdoResolvido.tipo,
                            operandoDireitoResolvido.tipo
                        ),
                        llvm.ConstantInt.get(this.montador.getInt32Ty(), 0)
                    )
                );
            } else if (tipoEhInteiroDelegua(tipoPrevalente)) {
                return Promise.resolve(
                    this.montador.CreateICmpNE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            } else {
                // Não ordenada: NaN é diferente de tudo, inclusive de si mesmo (IEEE 754).
                return Promise.resolve(
                    this.montador.CreateFCmpUNE(operandoEsquerdoResolvido.valor, operandoDireitoResolvido.valor)
                );
            }
    }
}

export async function compilarExpressaoLogica(this: CompiladorLLVM, expressao: Logico): Promise<any> {
    this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
    const esquerda = await expressao.esquerda.aceitar(this);
    const tipoEsquerda = this.resolverTipoConstruto(expressao.esquerda);
    const esquerdaRes = this.resolverOperando(esquerda, tipoEsquerda);
    const esquerdaI1 = this.garantirCondicaoI1(esquerdaRes.valor);

    if (expressao.operador.tipo !== 'OU' && expressao.operador.tipo !== 'E') {
        return Promise.resolve(esquerda);
    }

    // Curto-circuito real via branch: o operando direito só é avaliado quando
    // necessário. Essencial para padrões como `indice < tamanho e vetor[indice] == x`,
    // onde avaliar o lado direito incondicionalmente causaria acesso fora dos limites.
    const funcaoAtual = this.montador.GetInsertBlock().getParent();
    const blocoAvaliaDireita = llvm.BasicBlock.Create(this.contexto, 'logico_avalia_direita', funcaoAtual);
    const blocoApos = llvm.BasicBlock.Create(this.contexto, 'logico_apos', funcaoAtual);
    const resultadoAlloca = this.criarAllocaNoBlocoEntrada(llvm.Type.getInt1Ty(this.contexto), 'logico_resultado');

    this.montador.CreateStore(esquerdaI1, resultadoAlloca);
    if (expressao.operador.tipo === 'OU') {
        this.montador.CreateCondBr(esquerdaI1, blocoApos, blocoAvaliaDireita);
    } else {
        this.montador.CreateCondBr(esquerdaI1, blocoAvaliaDireita, blocoApos);
    }

    this.montador.SetInsertPoint(blocoAvaliaDireita);
    const direita = await expressao.direita.aceitar(this);
    const tipoDireita = this.resolverTipoConstruto(expressao.direita);
    const direitaRes = this.resolverOperando(direita, tipoDireita);
    const direitaI1 = this.garantirCondicaoI1(direitaRes.valor);
    this.montador.CreateStore(direitaI1, resultadoAlloca);
    if (!this.montador.GetInsertBlock().getTerminator()) {
        this.montador.CreateBr(blocoApos);
    }

    this.montador.SetInsertPoint(blocoApos);
    return Promise.resolve(this.montador.CreateLoad(llvm.Type.getInt1Ty(this.contexto), resultadoAlloca, 'logico_tmp'));
}

export async function compilarExpressaoUnaria(this: CompiladorLLVM, expressao: Unario): Promise<llvm.Value> {
    this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
    const ehIncrementoOuDecremento = ['INCREMENTAR', 'DECREMENTAR'].includes(expressao.operador.tipo);
    if (
        ehIncrementoOuDecremento &&
        (expressao.operando instanceof AcessoIndiceVariavel ||
            expressao.operando instanceof AcessoMetodoOuPropriedade ||
            (expressao.operando instanceof Variavel &&
                !['inteiro', 'número', 'numero'].includes(this.resolverTipoConstruto(expressao.operando))))
    ) {
        return await this.incrementarOuDecrementarMembro(expressao);
    }
    const operandoResolvido = await expressao.operando.aceitar(this);

    const tipoDoOperando = this.tipoValorCarregado(operandoResolvido, expressao.operando.tipo);
    let valor: llvm.Value;
    if (operandoResolvido instanceof VariavelEscopo) {
        if (tipoEhPonteiro(operandoResolvido.variavelLlvm.getType())) {
            const tipoOperando = this.obterTipoLlvm(tipoDoOperando);
            valor = this.montador.CreateLoad(tipoOperando, operandoResolvido.variavelLlvm, 'load_unary');
        } else {
            valor = operandoResolvido.variavelLlvm;
        }
    } else {
        valor = operandoResolvido;
    }

    switch (expressao.operador.tipo) {
        case 'SUBTRACAO':
            // `-x` com `x: qualquer`: o tipo numérico só se sabe em tempo de execução.
            if (tipoEhPonteiro(valor.getType())) {
                const ptr = this.montador.getPtrTy();
                return Promise.resolve(
                    this.montador.CreateCall(this.obterFuncaoRuntime('delegua_qualquer_negar', ptr, [ptr]), [valor], 'qualquer_negado')
                );
            }
            if (tipoDoOperando === 'inteiro') {
                return Promise.resolve(this.montador.CreateNeg(valor));
            } else {
                return Promise.resolve(this.montador.CreateFNeg(valor));
            }

        case 'INCREMENTAR':
            let novoValor: llvm.Value;
            if (tipoDoOperando === 'inteiro') {
                const um = ConstantInt.get(this.contexto, new APInt(32, 1));
                novoValor = this.montador.CreateNSWAdd(valor, um, 'inc');
            } else {
                const um = ConstantFP.get(this.montador.getDoubleTy(), new APFloat(1.0));
                novoValor = this.montador.CreateFAdd(valor, um, 'inc');
            }

            if (operandoResolvido instanceof VariavelEscopo) {
                this.montador.CreateStore(novoValor, operandoResolvido.variavelLlvm);
            }

            return Promise.resolve(novoValor);

        case 'DECREMENTAR':
            let valorDecrementado: llvm.Value;
            if (tipoDoOperando === 'inteiro') {
                const um = ConstantInt.get(this.contexto, new APInt(32, 1));
                valorDecrementado = this.montador.CreateNSWSub(valor, um, 'dec');
            } else {
                const um = ConstantFP.get(this.montador.getDoubleTy(), new APFloat(1.0));
                valorDecrementado = this.montador.CreateFSub(valor, um, 'dec');
            }

            if (operandoResolvido instanceof VariavelEscopo) {
                this.montador.CreateStore(valorDecrementado, operandoResolvido.variavelLlvm);
            }

            return Promise.resolve(valorDecrementado);

        case 'BIT_NOT':
            return Promise.resolve(this.montador.CreateNot(valor));

        case 'NAO':
        case 'NEGACAO':
            return Promise.resolve(this.montador.CreateNot(this.garantirCondicaoI1(valor), 'nao_tmp'));

        default: {
            const erroUnario = new ErroCompilador(`Operador unário ${expressao.operador.tipo} não implementado.`);
            erroUnario.linha = expressao.linha;
            throw erroUnario;
        }
    }
}

export async function compilarExpressaoAgrupamento(this: CompiladorLLVM, expressao: Agrupamento): Promise<any> {
    return await expressao.expressao.aceitar(this);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarExpressaoBinaria: typeof compilarExpressaoBinaria;
        visitarExpressaoBinaria: typeof compilarExpressaoBinaria;
        compilarExpressaoLogica: typeof compilarExpressaoLogica;
        visitarExpressaoLogica: typeof compilarExpressaoLogica;
        compilarExpressaoUnaria: typeof compilarExpressaoUnaria;
        visitarExpressaoUnaria: typeof compilarExpressaoUnaria;
        compilarExpressaoAgrupamento: typeof compilarExpressaoAgrupamento;
        visitarExpressaoAgrupamento: typeof compilarExpressaoAgrupamento;
    }
}

export const membrosOperadores = {
    compilarExpressaoBinaria,
    visitarExpressaoBinaria: compilarExpressaoBinaria,
    compilarExpressaoLogica,
    visitarExpressaoLogica: compilarExpressaoLogica,
    compilarExpressaoUnaria,
    visitarExpressaoUnaria: compilarExpressaoUnaria,
    compilarExpressaoAgrupamento,
    visitarExpressaoAgrupamento: compilarExpressaoAgrupamento,
};
