import { Importar, Literal, Retorna, ImportarComoConstruto } from '@designliquido/delegua';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Declaração e expressão `importar` de módulos nativos.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarDeclaracaoImportar(this: CompiladorLLVM, declaracao: Importar): Promise<any> {
    // Resolve o nome do módulo a partir do caminho (normalmente um Literal com valor string).
    const nomeModulo: string = declaracao.caminho?.valor ?? '';

    if (!this.mapaModulos.has(nomeModulo)) {
        // Módulo desconhecido (ex: caminho de arquivo) — ignorado nesta fase.
        return Promise.resolve();
    }

    // Forma 2a: importar tudo como alias de 'modulo'
    if (declaracao.simboloTudo) {
        const alias = declaracao.simboloTudo.lexema;
        const sentinela = new VariavelEscopo(null, undefined, `modulo:${nomeModulo}`);
        this.pilhaVariaveisEscopo.topoDaPilha().set(alias, sentinela);
        return Promise.resolve();
    }

    // Forma 2b: importar { fn1, fn2 } de 'modulo'
    if (declaracao.elementosImportacao.length > 0) {
        const funcoes = this.mapaModulos.get(nomeModulo);
        for (const elemento of declaracao.elementosImportacao) {
            const nomeFuncao = elemento.lexema;
            const entrada = funcoes?.get(nomeFuncao);
            if (entrada) {
                // getCallee() retorna o llvm.Value (llvm.Function) subjacente ao FunctionCallee.
                const llvmFuncao = entrada.callee.getCallee();
                this.pilhaVariaveisEscopo
                    .topoDaPilha()
                    .set(nomeFuncao, new VariavelEscopo(llvmFuncao, undefined, 'função'));
            }
        }
    }

    return Promise.resolve();
}

export async function compilarExpressaoImportar(this: CompiladorLLVM, expressao: ImportarComoConstruto): Promise<any> {
    // Importação dinâmica: var mod = importar('nomeModulo')
    // Retorna um VariavelEscopo sentinela com tipo 'modulo:<nome>' quando o módulo
    // é uma biblioteca embutida reconhecida.
    const nomeModulo = (expressao.caminho?.valor ?? '') as string;
    if (nomeModulo && this.mapaModulos.has(nomeModulo)) {
        return Promise.resolve(new VariavelEscopo(null, undefined, `modulo:${nomeModulo}`));
    }
    // Módulo não reconhecido — pode ser um caminho de arquivo; ignorado nesta fase.
    return Promise.resolve();
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoImportar: typeof compilarDeclaracaoImportar;
        visitarDeclaracaoImportar: typeof compilarDeclaracaoImportar;
        compilarExpressaoImportar: typeof compilarExpressaoImportar;
        visitarExpressaoImportar: typeof compilarExpressaoImportar;
    }
}

export const membrosImportacao = {
    compilarDeclaracaoImportar,
    visitarDeclaracaoImportar: compilarDeclaracaoImportar,
    compilarExpressaoImportar,
    visitarExpressaoImportar: compilarExpressaoImportar,
};
