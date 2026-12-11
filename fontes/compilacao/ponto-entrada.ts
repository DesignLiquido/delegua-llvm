import { Const, Var, Declaracao } from '@designliquido/delegua';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Corpo do ponto de entrada (`main` ou inicialização da biblioteca dinâmica) com as declarações de nível superior.
 * Implementado como mixin de CompiladorLLVM.
 */

/**
 * Compila declarações de nível superior em uma função de entrada (`main` para executável
 * ou `delegua_iniciar_biblioteca` para biblioteca dinâmica).
 */
export async function compilarCorpoEntrada(
    this: CompiladorLLVM,
    nomeFuncao: string,
    declaracoes: Declaracao[],
    comoExecutavel: boolean
): Promise<void> {
    const tipoRetorno = comoExecutavel ? this.montador.getInt32Ty() : llvm.Type.getVoidTy(this.contexto);
    const tipoFuncao = llvm.FunctionType.get(tipoRetorno, [], false);
    const funcaoInicio = llvm.Function.Create(
        tipoFuncao,
        llvm.Function.LinkageTypes.ExternalLinkage,
        nomeFuncao,
        this.modulo
    );

    const blocoEscopo = llvm.BasicBlock.Create(this.contexto, 'entry', funcaoInicio);
    this.montador.SetInsertPoint(blocoEscopo);

    this.criarSubprogramaDebug(funcaoInicio, nomeFuncao, 1);
    this.iniciarQuadroArc();
    this.iniciarCapturasCorpo(declaracoes);

    this.compilandoPontoEntrada = true;
    for (const declaracao of declaracoes) {
        // Variável de nível superior: o slot dela é o global compartilhado com as funções.
        // Apelido de função (globais.ts): já resolvido, não gera código.
        if (this.apelidosFuncao.has(declaracao)) continue;
        const ehVariavelNivelSuperior = declaracao instanceof Var || declaracao instanceof Const;
        if (ehVariavelNivelSuperior) this.prepararGlobalNivelSuperior(declaracao as Var | Const);
        await declaracao.aceitar(this);
        if (ehVariavelNivelSuperior) this.concluirGlobalNivelSuperior(declaracao as Var | Const);
    }
    this.compilandoPontoEntrada = false;
    this.encerrarCapturasCorpo();

    this.finalizarSubprogramaDebug();

    // Globais de nível superior não pertencem ao quadro do ponto de entrada: solta-os aqui.
    this.liberarGlobaisNivelSuperior();

    if (comoExecutavel) {
        // Término normal: o modo estrito de DELEGUA_ARC_DEPURACAO só acusa vazamentos nesse caso.
        this.montador.CreateCall(this.obterFuncaoRuntime('delegua_arc_fim_normal', llvm.Type.getVoidTy(this.contexto), []), []);
        this.registrarRetornoArc(this.montador.CreateRet(ConstantInt.get(this.contexto, new APInt(32, 0))));
    } else {
        this.registrarRetornoArc(this.montador.CreateRetVoid());
    }
    this.encerrarQuadroArc();
    // Todas as funções já foram compiladas: insere as liberações ARC antes de cada `ret`.
    this.finalizarQuadrosArc();

    if (llvm.verifyFunction(funcaoInicio)) {
        console.error(
            comoExecutavel
                ? 'Falha ao verificar função de início.'
                : `Falha ao verificar função de entrada '${nomeFuncao}'.`
        );
        return;
    }
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarCorpoEntrada: typeof compilarCorpoEntrada;
    }
}

export const membrosPontoEntrada = {
    compilarCorpoEntrada,
};
