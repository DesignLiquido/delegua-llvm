import llvm from '@designliquido/llvm-bindings';

// Entrada no mapaModulos: associa um FunctionCallee LLVM à assinatura da função.
export interface EntradaFuncaoModulo {
    callee: llvm.FunctionCallee;
    tiposParametros: string[];
    tipoRetorno: string;
    // Componente que é um valor (`argumentos.quantidade`), e não uma função: lido sem chamada.
    ehValor?: boolean;
}
