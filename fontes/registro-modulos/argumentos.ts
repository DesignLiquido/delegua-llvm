import llvm from '@designliquido/llvm-bindings';
import type { CompiladorLLVM } from '../compilador-llvm';
import { EntradaFuncaoModulo } from '../interfaces/entrada-funcao-modulo';

export function registrarModuloArgumentos(this: CompiladorLLVM): void {
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();

    const reg = (nomeCFunc: string, tiposParametros: string[], tipoRetorno: string): EntradaFuncaoModulo => {
        // Na ABI dos módulos, lógico é um int C.
        const ehInteiro = (tipo: string) => tipo === 'inteiro' || tipo === 'lógico';
        const tiposLlvm = tiposParametros.map((t) => (ehInteiro(t) ? i32 : ptr));
        const tipoRetLlvm = ehInteiro(tipoRetorno) ? i32 : ptr;
        const tipo = llvm.FunctionType.get(tipoRetLlvm, tiposLlvm, false);
        const callee = this.modulo.getOrInsertFunction(nomeCFunc, tipo);
        return { callee, tiposParametros, tipoRetorno };
    };

    const funcoes = new Map<string, EntradaFuncaoModulo>([
        ['quantidadeArgumentos', reg('delegua_arg_quantidade_argumentos', [], 'inteiro')],
        ['argumento', reg('delegua_arg_argumento', ['inteiro'], 'texto')],
        // Como na realização node: valores e opções (`--nome valor`, `--nome=valor`, `-n valor`).
        ['quantidade', { ...reg('delegua_arg_quantidade_argumentos', [], 'inteiro'), ehValor: true }],
        ['argumentos', { ...reg('delegua_arg_argumentos', [], 'texto[]'), ehValor: true }],
        ['argumentosNomeados', { ...reg('delegua_arg_nomeados', [], 'dicionário'), ehValor: true }],
        ['temArgumento', reg('delegua_arg_tem_argumento', ['texto'], 'lógico')],
        ['obterArgumento', reg('delegua_arg_obter_argumento', ['texto', 'qualquer'], 'qualquer')],
    ]);

    this.mapaModulos.set('argumentos', funcoes);
}
