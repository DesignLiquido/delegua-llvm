import { ConstrutoInterface, Declaracao } from '@designliquido/delegua';
import { anotadoComoTexto } from './ajudantes/tipos-delegua';

export class VariavelEscopo {
    variavelLlvm: llvm.Value;
    construtoVariavel: ConstrutoInterface | Declaracao;
    tipo: string;
    ehConstante: boolean;
    // Tipo anotado pelo usuário (`var v: inteiro[]`), e não inferido: só então atribuições de
    // valores de tipo composto incompatível lançam exceção, como no núcleo.
    tipoExplicito?: boolean;
    // Parâmetro declarado `texto` (e não `caractere`, também normalizado para `texto`): um
    // `caractere` recebido vira texto, como no interpretador (ver armazenarParametroArc).
    converteCaractere?: boolean;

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

    /** Variável de um parâmetro formal, com o tipo declarado (ou `tipo`, se informado). */
    static deParametro(
        variavelLlvm: llvm.Value,
        parametro: { tipoDado?: string; declaradoComoCaractere?: boolean },
        tipo: string = parametro.tipoDado ?? 'qualquer'
    ): VariavelEscopo {
        const variavel = new VariavelEscopo(variavelLlvm, undefined, tipo);
        variavel.converteCaractere = anotadoComoTexto(tipo, parametro);
        return variavel;
    }
}
