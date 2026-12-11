import { ConstrutoInterface, Declaracao } from '@designliquido/delegua';

export class VariavelEscopo {
    variavelLlvm: llvm.Value;
    construtoVariavel: ConstrutoInterface | Declaracao;
    tipo: string;
    ehConstante: boolean;
    // Tipo anotado pelo usuário (`var v: inteiro[]`), e não inferido: só então atribuições de
    // valores de tipo composto incompatível lançam exceção, como no núcleo.
    tipoExplicito?: boolean;

    constructor(
        variavelLlvm: llvm.Value,
        construtoVariavel?: ConstrutoInterface | Declaracao,
        tipo?: string,
        ehConstante: boolean = false
    ) {
        this.variavelLlvm = variavelLlvm;
        this.construtoVariavel = construtoVariavel;
        this.tipo = tipo;
        this.ehConstante = ehConstante;
    }
}
