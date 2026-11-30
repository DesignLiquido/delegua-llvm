import llvm from '@designliquido/llvm-bindings';
import { Declaracao } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';

import { CompiladorLLVM } from '../../fontes/compilador-llvm';
import { OperandoInterface } from '../../fontes/interfaces';
import { VariavelEscopo } from '../../fontes/variavel-escopo';

/**
 * CompiladorLLVM com os métodos protegidos usados pelos testes expostos como públicos, para que
 * os testes os chamem e os substituam com `jest.spyOn` sem `as any`. Cada método só repassa
 * para a implementação original: se a assinatura dela mudar, este arquivo deixa de compilar.
 */
export class CompiladorLLVMTestavel extends CompiladorLLVM {
    public override resolverOperando(operando: llvm.Value | VariavelEscopo, tipo: string): OperandoInterface {
        return super.resolverOperando(operando, tipo);
    }

    public override armazenarEmVariavel(
        destino: VariavelEscopo | llvm.Value,
        valor: llvm.Value,
        tipoDestinoDelegua?: string,
        tipoValorDelegua?: string
    ): void {
        super.armazenarEmVariavel(destino, valor, tipoDestinoDelegua, tipoValorDelegua);
    }

    public override resolverArgumentoChamada(argumento: ConstrutoInterface, tipoParametro: string): ConstrutoInterface {
        return super.resolverArgumentoChamada(argumento, tipoParametro);
    }

    public override criarPontoEntrada(declaracoes: Declaracao[]): Promise<void> {
        return super.criarPontoEntrada(declaracoes);
    }
}

/**
 * Valor de teste no lugar de um tipo que o teste não constrói por inteiro (objetos LLVM,
 * construtos do AST, dublês do montador): o único ponto de conversão de tipo dos testes.
 */
export function falso<T>(valor: unknown): T {
    return valor as T;
}
