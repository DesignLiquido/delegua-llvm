import { Classe } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { tipoEhVetor, tipoEhDicionario, TIPOS_RETORNO_METODOS_TEXTO, TIPOS_RETORNO_METODOS_DICIONARIO } from '../ajudantes';
import { resolverTipoDeConstruto } from '../resolucao-tipos';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Resolução de tipos: tipos LLVM a partir de tipos Delégua, retornos de métodos embutidos e classificação de tipos.
 * Implementado como mixin de CompiladorLLVM.
 */

export function obterTipoLlvm(this: CompiladorLLVM, tipoDelegua: string): llvm.Type {
    switch (tipoDelegua) {
        case 'inteiro':
        case 'função<inteiro>':
            return this.montador.getInt32Ty();
        case 'longo':
        case 'função<longo>':
            return llvm.Type.getInt64Ty(this.contexto);
        case 'numero':
        case 'número':
        case 'função<numero>':
        case 'função<número>':
            return this.montador.getDoubleTy();
        case 'texto':
            return this.montador.getPtrTy();
        case 'lógico':
        case 'logico':
            return llvm.Type.getInt1Ty(this.contexto);
        default:
            if (tipoEhVetor(tipoDelegua) || this.tipoEhOpaco(tipoDelegua)) {
                return this.montador.getPtrTy();
            }
            // Tipos de classe conhecidos ou desconhecidos: ponteiro opaco.
            return llvm.PointerType.get(this.contexto, 0);
    }
}

// Tipo de retorno de um método embutido (texto, dicionário, vetor) ou de uma
// função de módulo importado. Undefined se não for um deles.
export function tipoRetornoMetodoEmbutido(this: CompiladorLLVM, tipoObjeto: string, nomeMetodo: string): string | undefined {
    if (!tipoObjeto || !nomeMetodo) return undefined;
    // Estrutura.tamanhoEmBytes() (sizeof de estrutura estrangeira).
    if (nomeMetodo === 'tamanhoEmBytes' && this.estruturasEstrangeiras.has(tipoObjeto)) return 'inteiro';
    if (tipoObjeto === 'texto') return TIPOS_RETORNO_METODOS_TEXTO[nomeMetodo];
    if (tipoEhDicionario(tipoObjeto)) return TIPOS_RETORNO_METODOS_DICIONARIO[nomeMetodo];
    if (tipoEhVetor(tipoObjeto)) {
        if (nomeMetodo === 'tamanho') return 'inteiro';
        if (nomeMetodo === 'juntar') return 'texto';
        if (nomeMetodo === 'fatiar' || nomeMetodo === 'filtrarPor' || nomeMetodo === 'mapear') return tipoObjeto;
        return undefined;
    }
    if (tipoObjeto.startsWith('modulo:')) {
        const tipoRetorno = this.mapaModulos.get(tipoObjeto.slice(7))?.get(nomeMetodo)?.tipoRetorno;
        if (!tipoRetorno || tipoRetorno === 'vazio') return undefined;
        return tipoRetorno === 'numero' ? 'número' : tipoRetorno === 'logico' ? 'lógico' : tipoRetorno;
    }
    return undefined;
}

/** Tipo Delégua de um construto (fontes/resolucao-tipos.ts). */
export function resolverTipoConstruto(this: CompiladorLLVM, construto: ConstrutoInterface): string {
    return resolverTipoDeConstruto.call(this, construto);
}

/** Verdadeiro se o tipo representa um handle opaco de biblioteca C (`opaco:*`). */
export function tipoEhOpaco(this: CompiladorLLVM, tipo: string | undefined): boolean {
    return !!tipo && tipo.startsWith('opaco:');
}

/** Verdadeiro se a variável (ou o parâmetro que a recebe) é instância de classe Delégua. */
// Classe ou interface: o valor é o ponteiro do objeto (uma única indireção).
export function ehTipoObjeto(this: CompiladorLLVM, tipo: string | undefined): boolean {
    return !!tipo && (this.registroClasses.has(tipo) || this.interfacesDeclaradas.has(tipo));
}

export function ehInstanciaDeClasse(this: CompiladorLLVM, variavel: VariavelEscopo, tipoParametro?: string): boolean {
    return this.ehTipoObjeto(variavel.tipo) || this.ehTipoObjeto(tipoParametro);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        obterTipoLlvm: typeof obterTipoLlvm;
        tipoRetornoMetodoEmbutido: typeof tipoRetornoMetodoEmbutido;
        resolverTipoConstruto: typeof resolverTipoConstruto;
        tipoEhOpaco: typeof tipoEhOpaco;
        ehTipoObjeto: typeof ehTipoObjeto;
        ehInstanciaDeClasse: typeof ehInstanciaDeClasse;
    }
}

export const membrosTipos = {
    obterTipoLlvm,
    tipoRetornoMetodoEmbutido,
    resolverTipoConstruto,
    tipoEhOpaco,
    ehTipoObjeto,
    ehInstanciaDeClasse,
};
