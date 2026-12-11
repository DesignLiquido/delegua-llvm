import { Constante, Vetor } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { tipoEhDicionario, tipoEhPonteiro, tipoEhVetor, tipoElementoVetor } from './ajudantes';
import { ErroCompilador } from './erros/erro-compilador';
import { VariavelEscopo } from './variavel-escopo';
import { tipoMetodoQualquer } from './qualquer';
import type { CompiladorLLVM } from './compilador-llvm';

/**
 * Vetores e dicionários: métodos embutidos, `mapear`, `encontrar`, e o empacotamento de valores
 * em dicionários. Implementado como mixin de CompiladorLLVM.
 */

export async function chamarMetodoDicionario(
    this: CompiladorLLVM,
    nomeMetodo: string,
    dicionarioPtr: llvm.Value,
    argumentos: ConstrutoInterface[],
    linha?: number
): Promise<llvm.Value> {
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();

    switch (nomeMetodo) {
        case 'tamanho':
            return this.montador.CreateCall(this.funcaoDicionarioTamanho, [dicionarioPtr], 'dict_tamanho');

        case 'contem':
        case 'contém': {
            const chave = await this.carregarArgumentoTexto(argumentos[0]);
            const resultado = this.montador.CreateCall(this.funcaoDicionarioContem, [dicionarioPtr, chave]);
            return this.inteiroParaLogico(resultado, 'dict_contem');
        }

        case 'remover': {
            const chave = await this.carregarArgumentoTexto(argumentos[0]);
            const funcao = this.obterFuncaoRuntime('delegua_dicionario_remover', i32, [ptr, ptr]);
            const resultado = this.montador.CreateCall(funcao, [dicionarioPtr, chave]);
            return this.inteiroParaLogico(resultado, 'dict_removido');
        }

        case 'chaves':
        case 'valores':
            return this.coletarDicionarioEmVetor(nomeMetodo, dicionarioPtr);

        default: {
            const erroDicionario = new ErroCompilador(`Método de dicionário '${nomeMetodo}' não implementado.`);
            erroDicionario.linha = linha;
            erroDicionario.tamanhoToken = nomeMetodo.length;
            throw erroDicionario;
        }
    }
}

// Retorna um Vetor* com as chaves (char*) ou os valores (void*) do
// dicionário, em ordem de inserção.
export function coletarDicionarioEmVetor(
    this: CompiladorLLVM,
    qual: 'chaves' | 'valores',
    dicionarioPtr: llvm.Value
): llvm.Value {
    const ptr = this.montador.getPtrTy();
    const nomeC = qual === 'chaves' ? 'delegua_dicionario_chaves' : 'delegua_dicionario_valores';
    const funcao = this.obterFuncaoRuntime(nomeC, ptr, [ptr]);
    return this.montador.CreateCall(funcao, [dicionarioPtr], `dict_${qual}`);
}

// Resolve um valor a ser armazenado como valor de dicionário (sempre void*).
// Ponteiros (qualquer/texto/vetor/instâncias) são usados diretamente; escalares
// (inteiro/número/lógico/longo) são embalados em uma célula no heap, já que um
// dicionário sobrevive ao escopo/pilha de onde o valor foi lido.
export function embalarValorParaDicionario(this: CompiladorLLVM, resolvido: any): llvm.Value {
    if (resolvido instanceof VariavelEscopo) {
        const tipo = resolvido.tipo;
        const ehPonteiro =
            tipoEhDicionario(tipo) ||
            tipo === 'texto' ||
            tipo === 'qualquer' ||
            tipoEhVetor(tipo) ||
            this.ehTipoObjeto(tipo);
        // Vetores são objetos ARC no heap: a variável guarda o ponteiro, que o dicionário
        // retém. Não copiar o cabeçalho %Vetor por valor (o slot tem só 8 bytes).
        if (ehPonteiro) {
            return this.resolverPonteiroDireto(resolvido);
        }
        const tipoLlvmEscalar = this.obterTipoLlvm(tipo);
        const valorCarregado = this.montador.CreateLoad(tipoLlvmEscalar, resolvido.variavelLlvm, 'dict_valor_escalar');
        return this.embalarValorEmHeap(valorCarregado, tipoLlvmEscalar);
    }

    const valorLlvm = resolvido as llvm.Value;
    const construtorTipo = valorLlvm?.getType()?.constructor;
    if (construtorTipo === llvm.PointerType) {
        return valorLlvm;
    }
    return this.embalarValorEmHeap(valorLlvm, valorLlvm.getType());
}

// Aloca uma caixa ARC (delegua_arc_caixa) do tamanho do tipo dado e armazena o valor nela.
export function embalarValorEmHeap(this: CompiladorLLVM, valor: llvm.Value, tipo: llvm.Type): llvm.Value {
    const construtorTipo = tipo?.constructor;
    // Escalares vão para caixas etiquetadas (qualquer.ts), identificáveis em tempo de execução.
    const tipoValor = valor?.getType?.();
    if (
        tipoValor === tipo ||
        (tipoValor?.constructor === construtorTipo && construtorTipo !== llvm.StructType && construtorTipo !== llvm.PointerType)
    ) {
        if (construtorTipo === llvm.IntegerType || (construtorTipo === llvm.Type && tipo.isDoubleTy())) {
            return this.embalarComoQualquer(valor);
        }
    }
    // Estruturas (ex.: %Vetor devolvido por valor por uma função) ocupam mais de 8 bytes.
    const tamanhoBytes = tipo?.isStructTy?.()
        ? this.layoutDados.getTypeAllocSize(tipo)
        : construtorTipo === llvm.IntegerType && tipo.isIntegerTy(32)
          ? 4
          : construtorTipo === llvm.IntegerType && tipo.isIntegerTy(1)
            ? 1
            : 8;
    const tamanho = ConstantInt.get(this.contexto, new APInt(64, tamanhoBytes));
    const funcaoCaixa = this.obterFuncaoRuntime('delegua_arc_caixa', this.montador.getPtrTy(), [
        llvm.Type.getInt64Ty(this.contexto),
    ]);
    const caixa = this.montador.CreateCall(funcaoCaixa, [tamanho], 'dict_caixa');
    this.montador.CreateStore(valor, caixa);
    return caixa;
}

export function tamElementoEmBytes(this: CompiladorLLVM, tipoElem: string): number {
    if (tipoElem === 'inteiro') return 4;
    // lógico (i1) ocupa 1 byte, como no GEP sobre i1; o tempo de execução lê 1 byte como lógico.
    if (tipoElem === 'lógico' || tipoElem === 'logico') return 1;
    // número, longo, texto (ponteiro 64-bit) → 8 bytes
    return 8;
}

// Verdadeiro se os elementos de um vetor deste tipo são ponteiros gerenciados por ARC
// (texto, instâncias, vetores, dicionários, `qualquer`, handles opacos): o tempo de execução retém o
// que o vetor guarda e libera o que ele remove. Escalares (inteiro, número, lógico, longo) não.
export function elementoVetorGerenciado(this: CompiladorLLVM, tipoElem: string): boolean {
    if (!tipoElem) return false;
    // Escalares, ponteiros de função e ponteiros brutos de FFI não têm cabeçalho ARC.
    const naoGerenciados = ['inteiro', 'número', 'numero', 'longo', 'lógico', 'logico', 'real', 'ponteiro'];
    if (naoGerenciados.includes(tipoElem)) return false;
    return !tipoElem.startsWith('função') && !tipoElem.startsWith('funcao');
}

// Constante DELEGUA_ELEMENTOS_* (bibliotecas/vetor.h) dos elementos de um vetor.
function codigoElementos(compilador: CompiladorLLVM, tipoElem: string): number {
    if (compilador.elementoVetorGerenciado(tipoElem)) return 1;
    return tipoElem === 'longo' ? 2 : 0;
}

// Argumentos (tamanho_inicial, tam_elem, elementos) de delegua_vetor_criar.
export function argumentosVetorCriar(this: CompiladorLLVM, tamanhoInicial: number, tipoElem: string): llvm.Value[] {
    return [
        ConstantInt.get(this.contexto, new APInt(32, tamanhoInicial)),
        ConstantInt.get(this.contexto, new APInt(32, this.tamElementoEmBytes(tipoElem))),
        ConstantInt.get(this.contexto, new APInt(32, codigoElementos(this, tipoElem))),
    ];
}

// Constante i32 para tamanho de elemento.
export function constTamElem(this: CompiladorLLVM, tipoElem: string): llvm.Value {
    return ConstantInt.get(this.contexto, new APInt(32, this.tamElementoEmBytes(tipoElem)));
}

// Tipos de elemento com versões próprias em C de `juntar` e `ordenar`.
const ELEMENTOS_COM_VERSAO_C = new Set(['inteiro', 'número', 'numero', 'texto']);

// Tipos de elemento guardados por valor, convertidos por escalarParaElemento.
export const ELEMENTOS_ESCALARES = new Set(['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico']);

/** Valor escalar (ou `qualquer`) convertido para o tipo dos elementos de um vetor. */
export function escalarParaElemento(
    this: CompiladorLLVM,
    valor: llvm.Value | VariavelEscopo,
    tipoValor: string | undefined,
    tipoElem: string
): llvm.Value {
    if (tipoValor === 'qualquer') {
        return this.converterQualquerPara(this.operandoComoQualquer(valor, 'qualquer'), tipoElem);
    }
    const tipo = valor instanceof VariavelEscopo ? (valor.tipo ?? tipoValor ?? tipoElem) : tipoElem;
    const carregado =
        valor instanceof VariavelEscopo ? this.carregarValorSeNecessario(valor, tipo, 'load_elem') : valor;
    if (tipoEhPonteiro(carregado.getType())) return this.converterQualquerPara(carregado, tipoElem);
    return this.coagirEscalar(carregado, this.obterTipoLlvm(tipoElem), 'elem');
}

export async function chamarMetodoVetor(
    this: CompiladorLLVM,
    nomeMetodo: string,
    vetorPtr: llvm.Value,
    tipoElem: string,
    argumentos: ConstrutoInterface[],
    linha?: number
): Promise<llvm.Value> {
    // Vetor de `qualquer`: métodos que comparam ou convertem elementos vão para o despacho em
    // tempo de execução (qualquer.ts); tamanho e adicionar seguem o caminho tipado abaixo.
    if (
        tipoElem === 'qualquer' &&
        tipoMetodoQualquer(nomeMetodo) &&
        !['tamanho', 'adicionar', 'empilhar'].includes(nomeMetodo)
    ) {
        return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);
    }
    const tamElem = this.constTamElem(tipoElem);
    const ehNumero = ConstantInt.get(
        this.contexto,
        new APInt(32, tipoElem === 'número' || tipoElem === 'numero' ? 1 : 0)
    );

    switch (nomeMetodo) {
        case 'adicionar':
        case 'empilhar': {
            // Aloca um slot temporário no bloco de entrada para evitar stack overflow em loops.
            const tipoLlvmElem = this.obterTipoLlvm(tipoElem);
            const alocElem = this.criarAllocaNoBlocoEntrada(tipoLlvmElem, 'novo_elem');
            let valorElem: llvm.Value;
            if (tipoElem === 'qualquer') {
                // Vetor de `qualquer`: o elemento é um valor etiquetado (qualquer.ts).
                valorElem = this.operandoComoQualquer(
                    await argumentos[0].aceitar(this),
                    this.resolverTipoConstruto(argumentos[0])
                );
            } else if (ELEMENTOS_ESCALARES.has(tipoElem)) {
                valorElem = this.escalarParaElemento(
                    await argumentos[0].aceitar(this),
                    this.resolverTipoConstruto(argumentos[0]),
                    tipoElem
                );
            } else if (this.ehTipoObjeto(tipoElem)) {
                // Objeto de classe: elemento do vetor é o ponteiro direto do objeto, não o
                // conteúdo — mesma convenção de carregarPtrClasseSePreciso. Sem isso, uma
                // VariavelEscopo alocada (AllocaInst) guardaria o endereço do slot da
                // pilha em vez do ponteiro do objeto, virando um ponteiro pendurado assim
                // que a função que a declarou retornar.
                const argResolvido = await argumentos[0].aceitar(this);
                valorElem =
                    argResolvido instanceof VariavelEscopo
                        ? this.carregarPtrClasseSePreciso(argResolvido)
                        : (argResolvido as llvm.Value);
            } else {
                valorElem = await this.carregarArgumentoTexto(argumentos[0]);
            }
            this.montador.CreateStore(valorElem, alocElem);
            this.cachePointerVetor.clear();
            return this.montador.CreateCall(this.funcaoVetorAdicionar, [vetorPtr, alocElem, tamElem]);
        }

        case 'removerUltimo':
            return this.montador.CreateCall(this.funcaoVetorRemoverUltimo, [vetorPtr]);

        case 'removerPrimeiro':
            return this.montador.CreateCall(this.funcaoVetorRemoverPrimeiro, [vetorPtr, tamElem]);

        case 'inverter':
            return this.montador.CreateCall(this.funcaoVetorInverter, [vetorPtr, tamElem]);

        case 'ordenar': {
            // ordenar(funcaoComparacao): ordenação estável guiada pela função.
            if (argumentos[0]) {
                if (!this.funcaoPodeSerChamadaDireto(argumentos[0], 'ordenar', tipoElem)) {
                    return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);
                }
                return await this.ordenarComFuncao(vetorPtr, tipoElem, argumentos[0], linha);
            }
            // Elementos que o código C não compara diretamente: pela etiqueta, em tempo de execução.
            if (!ELEMENTOS_COM_VERSAO_C.has(tipoElem)) {
                return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);
            }
            // Ordem crescente: 0 = inteiro, 1 = número, 2 = texto (strcmp).
            const tipoOrdenacao = ConstantInt.get(
                this.contexto,
                new APInt(32, tipoElem === 'número' || tipoElem === 'numero' ? 1 : tipoElem === 'texto' ? 2 : 0)
            );
            this.montador.CreateCall(this.funcaoVetorOrdenar, [vetorPtr, tamElem, tipoOrdenacao]);
            return vetorPtr;
        }

        case 'concatenar':
            // Vários vetores (`v.concatenar(a, b)`): pelo despacho em tempo de execução.
            return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);

        case 'fatiar': {
            const inicio = await this.carregarArgumentoInteiro(argumentos[0]);
            const fim = argumentos[1]
                ? await this.carregarArgumentoInteiro(argumentos[1])
                : ConstantInt.get(this.contexto, new APInt(32, 0x7fffffff));
            return this.montador.CreateCall(this.funcaoVetorFatiar, [vetorPtr, inicio, fim, tamElem], 'fatia');
        }

        case 'juntar': {
            if (!ELEMENTOS_COM_VERSAO_C.has(tipoElem)) {
                return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);
            }
            const sep = await this.carregarArgumentoTexto(argumentos[0]);
            if (tipoElem === 'inteiro') {
                return this.montador.CreateCall(this.funcaoVetorJuntarInteiro, [vetorPtr, sep]);
            } else if (tipoElem === 'número' || tipoElem === 'numero') {
                return this.montador.CreateCall(this.funcaoVetorJuntarNumero, [vetorPtr, sep]);
            } else {
                return this.montador.CreateCall(this.funcaoVetorJuntarTexto, [vetorPtr, sep]);
            }
        }

        case 'filtrarPor': {
            if (!this.funcaoPodeSerChamadaDireto(argumentos[0], 'filtrarPor', tipoElem)) {
                return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);
            }
            const fnPtr = await this.resolverPonteiroDeFuncao(
                argumentos[0],
                [tipoElem],
                'inteiro' // predicado retorna inteiro (0/1)
            );
            if (tipoElem === 'inteiro') {
                return this.montador.CreateCall(this.funcaoVetorFiltrarInteiro, [vetorPtr, fnPtr], 'filtrado');
            }
            return this.montador.CreateCall(this.funcaoVetorFiltrarNumero, [vetorPtr, fnPtr], 'filtrado');
        }

        case 'mapear': {
            if (!this.funcaoPodeSerChamadaDireto(argumentos[0], 'mapear', tipoElem)) {
                return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);
            }
            const tipoRetorno = tipoElem;
            const fnPtr = await this.resolverPonteiroDeFuncao(argumentos[0], [tipoElem], tipoRetorno);
            if (tipoElem === 'inteiro') {
                return this.montador.CreateCall(this.funcaoVetorMapearInteiro, [vetorPtr, fnPtr], 'mapeado');
            } else if (tipoElem === 'número' || tipoElem === 'numero') {
                return this.montador.CreateCall(this.funcaoVetorMapearNumero, [vetorPtr, fnPtr], 'mapeado');
            }
            return this.montador.CreateCall(this.funcaoVetorMapearTexto, [vetorPtr, fnPtr], 'mapeado');
        }
        case 'tamanho':
            return this.montador.CreateCall(this.funcaoVetorTamanho, [vetorPtr]);

        case 'inclui': {
            if (tipoElem === 'texto') {
                const valorBusca = await this.carregarArgumentoTexto(argumentos[0]);
                const encontrado = this.montador.CreateCall(this.funcaoVetorIncluiTexto, [vetorPtr, valorBusca]);
                // O runtime devolve int; `inclui` é lógico (i1) para poder ser retornado e
                // atribuído como tal.
                return this.montador.CreateICmpNE(
                    encontrado,
                    ConstantInt.get(this.contexto, new APInt(32, 0)),
                    'vetor_inclui'
                );
            }
            // Outros elementos: comparação pela etiqueta em tempo de execução (qualquer.ts).
            return this.chamarMetodoQualquer(nomeMetodo, vetorPtr, argumentos);
        }

        default: {
            const erroVetor = new ErroCompilador(`Método de vetor '${nomeMetodo}' não implementado.`);
            erroVetor.linha = linha;
            erroVetor.tamanhoToken = nomeMetodo.length;
            throw erroVetor;
        }
    }
}

export async function chamarMapear(this: CompiladorLLVM, argumentos: ConstrutoInterface[]): Promise<llvm.Value> {
    // mapear(lista, fn)  →  novo vetor com fn aplicada a cada elemento
    const vetorArg = argumentos[0];
    const fnArg = argumentos[1];

    // Resolve o vetor de entrada
    const vetorResolvido = await vetorArg.aceitar(this);
    const vetorPtr = this.ponteiroParaVetor(vetorResolvido);

    // Determina o tipo do elemento
    const tipoVetor = this.resolverTipoConstruto(vetorArg) ?? vetorArg.tipo;
    const tipoElem = tipoElementoVetor(tipoVetor);
    return this.chamarMetodoVetor('mapear', vetorPtr, tipoElem, [fnArg]);
}

export async function chamarEncontrar(this: CompiladorLLVM, argumentos: ConstrutoInterface[]): Promise<llvm.Value> {
    // encontrar(lista, fn) → novo vetor com todos os elementos que satisfazem fn
    const vetorArg = argumentos[0];
    const fnArg = argumentos[1];

    const vetorResolvido = await vetorArg.aceitar(this);
    const vetorPtr = this.ponteiroParaVetor(vetorResolvido);

    const tipoVetor = this.resolverTipoConstruto(vetorArg) ?? vetorArg.tipo;
    const tipoElem = tipoElementoVetor(tipoVetor);

    return this.chamarMetodoVetor('filtrarPor', vetorPtr, tipoElem, [fnArg]);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module './compilador-llvm' {
    interface CompiladorLLVM {
        chamarMetodoDicionario: typeof chamarMetodoDicionario;
        coletarDicionarioEmVetor: typeof coletarDicionarioEmVetor;
        embalarValorParaDicionario: typeof embalarValorParaDicionario;
        embalarValorEmHeap: typeof embalarValorEmHeap;
        tamElementoEmBytes: typeof tamElementoEmBytes;
        elementoVetorGerenciado: typeof elementoVetorGerenciado;
        argumentosVetorCriar: typeof argumentosVetorCriar;
        escalarParaElemento: typeof escalarParaElemento;
        constTamElem: typeof constTamElem;
        chamarMetodoVetor: typeof chamarMetodoVetor;
        chamarMapear: typeof chamarMapear;
        chamarEncontrar: typeof chamarEncontrar;
    }
}

export const membrosColecoes = {
    chamarMetodoDicionario,
    coletarDicionarioEmVetor,
    embalarValorParaDicionario,
    embalarValorEmHeap,
    tamElementoEmBytes,
    elementoVetorGerenciado,
    argumentosVetorCriar,
    escalarParaElemento,
    constTamElem,
    chamarMetodoVetor,
    chamarMapear,
    chamarEncontrar,
};
