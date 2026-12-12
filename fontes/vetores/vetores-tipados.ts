import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { FuncaoConstruto, FuncaoDeclaracao, Separador, Vetor } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';

import { tipoEhPonteiro, tipoEhVetor, tipoElementoVetor } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';
import { coletarNomesEmFuncoesAnonimas } from '../funcoes/funcoes-valor';
import { VariavelEscopo } from '../variavel-escopo';

/**
 * Vetores de elemento conhecido (`inteiro[]`, `texto[]`...): quando uma função pode ser chamada
 * diretamente pelo código C de `mapear`, `filtrarPor` e `ordenar`, e a conversão de um vetor cuja
 * disposição só se conhece em tempo de execução. Implementado como mixin de CompiladorLLVM.
 */

export type MetodoComFuncao = 'mapear' | 'filtrarPor' | 'ordenar';

// Tipos de elemento para os quais há versão C que recebe um ponteiro de função.
const ELEMENTOS_DIRETOS: { [metodo in 'mapear' | 'filtrarPor']: Set<string> } = {
    mapear: new Set(['inteiro', 'número', 'texto']),
    filtrarPor: new Set(['inteiro', 'número']),
};

const normalizar = (tipo: string | undefined | null) => (tipo === 'numero' ? 'número' : tipo);

/**
 * Verdadeiro se `argumento` pode ser passado como ponteiro de função: uma função anônima sem
 * capturas ou uma função nomeada do programa, com os tipos exatos que o código C espera. Nos
 * demais casos (variável com valor de função, capturas, tipos diferentes), o método é executado
 * pelo tempo de execução, com um valor de função.
 */
export function funcaoPodeSerChamadaDireto(
    this: CompiladorLLVM,
    argumento: ConstrutoInterface | undefined,
    metodo: MetodoComFuncao,
    tipoElemento: string
): boolean {
    if (!argumento) return false;
    const elemento = normalizar(tipoElemento);
    if (metodo !== 'ordenar' && !ELEMENTOS_DIRETOS[metodo].has(elemento)) return false;
    const tipoRetornoEsperado = metodo === 'mapear' ? elemento : 'inteiro';

    if (argumento instanceof FuncaoConstruto) {
        if (capturaVariaveis.call(this, argumento)) return false;
        if (metodo === 'ordenar') return true;
        return (
            argumento.parametros.length === 1 &&
            [undefined, null, 'qualquer', elemento].includes(normalizar(argumento.parametros[0].tipoDado)) &&
            argumento.tipoExplicito &&
            normalizar(argumento.tipo) === tipoRetornoEsperado
        );
    }

    const lexema: string | undefined =
        (argumento as any).simbolo?.lexema ?? (argumento as any).simboloFuncao?.lexema;
    let variavel: VariavelEscopo | undefined;
    try {
        variavel = lexema ? this.pilhaVariaveisEscopo.obterValor(lexema) : undefined;
    } catch {
        variavel = undefined;
    }
    if (variavel?.variavelLlvm?.constructor !== llvm.Function) return false;
    const declaracao = variavel.construtoVariavel;
    if (!(declaracao instanceof FuncaoDeclaracao)) return false;
    if (metodo === 'ordenar') return true;
    const { parametros, tipo, tipoExplicito } = declaracao.funcao;
    return (
        parametros.length === 1 &&
        normalizar(parametros[0].tipoDado) === elemento &&
        tipoExplicito &&
        normalizar(tipo) === tipoRetornoEsperado
    );
}

/** Verdadeiro se a função anônima usa `isto` ou variáveis locais de quem a declara. */
function capturaVariaveis(this: CompiladorLLVM, construto: FuncaoConstruto): boolean {
    for (const nome of coletarNomesEmFuncoesAnonimas([construto])) {
        if (nome === 'isto') return true;
        let variavel: VariavelEscopo | undefined;
        try {
            variavel = this.pilhaVariaveisEscopo.obterValor(nome);
        } catch {
            variavel = undefined;
        }
        if (variavel?.variavelLlvm && this.celulaDoSlot.has(variavel.variavelLlvm)) return true;
    }
    return false;
}

/** Códigos de disposição de `delegua_qualquer_para_vetor` (bibliotecas/qualquer.h). */
function codigoDisposicao(compilador: CompiladorLLVM, tipoElemento: string): number {
    if (compilador.elementoVetorGerenciado(tipoElemento)) return 0;
    switch (normalizar(tipoElemento)) {
        case 'inteiro':
            return 1;
        case 'número':
            return 2;
        case 'lógico':
        case 'logico':
            return 3;
        case 'longo':
            return 4;
        default:
            return -1;
    }
}

/**
 * Vetor guardado num `qualquer` (ou num vetor de `qualquer`, ou de outra disposição conhecida) para
 * um destino `T[]`: se a disposição dos elementos for outra, é um vetor novo com os elementos
 * convertidos. Devolve undefined quando não há o que converter. `aoConverter` recebe o vetor de
 * origem e o resultado (ex.: para devolver os elementos depois de uma chamada).
 */
export function vetorParaTipo(
    this: CompiladorLLVM,
    valor: llvm.Value | VariavelEscopo,
    tipoOrigem: string | undefined,
    tipoDestino: string | undefined,
    nomeDestino?: string,
    aoConverter?: (original: llvm.Value, convertido: llvm.Value) => void
): llvm.Value | undefined {
    if (!tipoEhVetor(tipoDestino)) return undefined;
    const elementoDestino = tipoElementoVetor(tipoDestino);
    if (!elementoDestino || /^qualquer\b/.test(elementoDestino)) return undefined;
    const codigo = codigoDisposicao(this, elementoDestino);
    if (codigo < 0) return undefined;
    const elementoOrigem = tipoEhVetor(tipoOrigem) ? tipoElementoVetor(tipoOrigem) : undefined;
    const origemEhVetorQualquer = /^qualquer\b/.test(elementoOrigem ?? '');
    // Vetor de outra disposição conhecida (ex.: `número[]`, de `var v = [1, 2]`, num `inteiro[]`).
    const codigoOrigem = elementoOrigem && !origemEhVetorQualquer ? codigoDisposicao(this, elementoOrigem) : -1;
    const origemDeOutraDisposicao = codigoOrigem >= 0 && codigoOrigem !== codigo;
    if (tipoOrigem !== 'qualquer' && !origemEhVetorQualquer && !origemDeOutraDisposicao) return undefined;
    if (valor instanceof VariavelEscopo ? !valor.variavelLlvm : !tipoEhPonteiro(valor?.getType?.())) return undefined;

    const ptr = this.montador.getPtrTy();
    const vetor =
        tipoOrigem === 'qualquer' ? this.operandoComoQualquer(valor, 'qualquer') : this.ponteiroParaVetor(valor);
    // Variável ou parâmetro com nome: elementos incompatíveis lançam a exceção do núcleo em vez
    // de serem convertidos (texto em `inteiro[]` viraria 0).
    if (nomeDestino && elementoVerificavel(elementoDestino)) {
        this.montador.CreateCall(
            this.obterFuncaoRuntime('delegua_qualquer_verificar_vetor_tipado', llvm.Type.getVoidTy(this.contexto), [
                ptr,
                ptr,
                ptr,
            ]),
            [
                vetor,
                this.montador.CreateGlobalStringPtr(elementoDestino, 'tipo_elemento', 0, this.modulo),
                this.montador.CreateGlobalStringPtr(nomeDestino, 'nome_destino', 0, this.modulo),
            ]
        );
    }
    const convertido = this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_para_vetor', ptr, [ptr, this.montador.getInt32Ty()]),
        [vetor, ConstantInt.get(this.contexto, new APInt(32, codigo))],
        'vetor_tipado'
    );
    aoConverter?.(vetor, convertido);
    return convertido;
}

// Categoria de um tipo elementar nas verificações de tipos compostos: os números são todos
// compatíveis entre si (como no núcleo, `inteiro[]` aceita 2.5).
const CATEGORIAS_ELEMENTARES: { [tipo: string]: string } = {
    inteiro: 'número',
    número: 'número',
    numero: 'número',
    longo: 'número',
    texto: 'texto',
    lógico: 'lógico',
    logico: 'lógico',
};

/** Verdadeiro se o tipo de elemento (ou o elemento final de `T[][]`) é verificável pela etiqueta. */
export function elementoVerificavel(tipoElemento: string): boolean {
    let tipo = tipoElemento;
    while (tipoEhVetor(tipo)) tipo = tipoElementoVetor(tipo);
    return tipo in CATEGORIAS_ELEMENTARES;
}

// Descrição de um tipo estático como o núcleo descreve valores (descreverTipoValor): números são
// `número`, e um vetor é `T[]` com a descrição do elemento.
function descreverTipoEstatico(tipo: string): string {
    if (tipoEhVetor(tipo)) return `${descreverTipoEstatico(tipoElementoVetor(tipo))}[]`;
    if (tipo === 'longo') return 'longo';
    return CATEGORIAS_ELEMENTARES[tipo] ?? tipo;
}

/**
 * Verdadeiro se um valor de tipo estático `tipoValor` certamente não cabe num elemento
 * `tipoElemento`. Tipos que só se conhecem em tempo de execução (`qualquer`, `nulo`, classes)
 * nunca são incompatíveis aqui.
 */
function elementoEstaticoIncompativel(tipoElemento: string, tipoValor: string | undefined): boolean {
    if (!tipoValor || !elementoVerificavel(tipoElemento)) return false;
    const categoriaValor = CATEGORIAS_ELEMENTARES[tipoValor];
    if (tipoEhVetor(tipoElemento)) return categoriaValor !== undefined;
    const categoriaElemento = CATEGORIAS_ELEMENTARES[tipoElemento];
    if (tipoEhVetor(tipoValor)) return true;
    return categoriaValor !== undefined && categoriaValor !== categoriaElemento;
}

/**
 * Literal de vetor gravado numa variável `T[]` com elemento de tipo certamente incompatível:
 * a mesma mensagem que o núcleo lança em tempo de execução (issue #1532), apontando a posição
 * (e, em `T[][]`, o vetor interno: `m[1]`). Undefined se nada é certamente incompatível.
 */
export function descreverIncompatibilidadeLiteral(
    this: CompiladorLLVM,
    nome: string,
    tipoDestino: string | undefined,
    construto: unknown
): string | undefined {
    if (!(construto instanceof Vetor) || !tipoEhVetor(tipoDestino)) return undefined;
    const tipoElemento = tipoElementoVetor(tipoDestino);
    if (!elementoVerificavel(tipoElemento)) return undefined;
    const valores = (construto.valores ?? []).filter((valor) => valor?.constructor !== Separador);
    for (let posicao = 0; posicao < valores.length; posicao++) {
        const valor = valores[posicao];
        if (valor instanceof Vetor && tipoEhVetor(tipoElemento)) {
            const interna = this.descreverIncompatibilidadeLiteral(`${nome}[${posicao}]`, tipoElemento, valor);
            if (interna) return interna;
            continue;
        }
        const tipoValor = this.resolverTipoConstruto(valor);
        if (elementoEstaticoIncompativel(tipoElemento, tipoValor)) {
            return (
                `Elementos de '${nome}' devem ser do tipo '${tipoElemento}', ` +
                `e não '${descreverTipoEstatico(tipoValor)}' (posição ${posicao}).`
            );
        }
    }
    return undefined;
}

/** Literal de vetor passado a um parâmetro `T[]` com elemento certamente incompatível: lança. */
export function verificarLiteralParametroVetor(
    this: CompiladorLLVM,
    parametro: { nome?: { lexema?: string }; tipoDado?: string } | undefined,
    argumento: unknown
): void {
    const nome = parametro?.nome?.lexema;
    if (!nome || !tipoEhVetor(parametro?.tipoDado)) return;
    const incompatibilidade = this.descreverIncompatibilidadeLiteral(nome, parametro.tipoDado, argumento);
    if (incompatibilidade) this.lancarMensagemFixa(incompatibilidade);
}

/**
 * `v[i] = x` com `v: T[]`: lança a exceção do núcleo se `x` não cabe num elemento. Com o tipo
 * estático de `x` certamente incompatível, a exceção é emitida diretamente; com `x` `qualquer`,
 * a verificação é feita pela etiqueta, em tempo de execução.
 */
export function verificarElementoVetorTipado(
    this: CompiladorLLVM,
    nome: string,
    tipoVetor: string,
    valor: llvm.Value | VariavelEscopo | unknown,
    tipoValor: string | undefined
): void {
    const tipoElemento = tipoElementoVetor(tipoVetor);
    if (!tipoElemento || !elementoVerificavel(tipoElemento)) return;
    if (elementoEstaticoIncompativel(tipoElemento, tipoValor)) {
        this.lancarMensagemFixa(
            `Elementos de '${nome}' devem ser do tipo '${tipoElemento}', e não '${descreverTipoEstatico(tipoValor)}'.`
        );
        return;
    }
    if (tipoValor !== 'qualquer') return;
    const ptr = this.montador.getPtrTy();
    this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_verificar_elemento_tipado', llvm.Type.getVoidTy(this.contexto), [
            ptr,
            ptr,
            ptr,
        ]),
        [
            this.operandoComoQualquer(valor as llvm.Value | VariavelEscopo, 'qualquer'),
            this.montador.CreateGlobalStringPtr(tipoElemento, 'tipo_elemento', 0, this.modulo),
            this.montador.CreateGlobalStringPtr(nome, 'nome_destino', 0, this.modulo),
        ]
    );
}

/**
 * Tipo de uma variável sem tipo declarado que o avaliador supôs `T[]`, mas cujo inicializador o
 * compilador sabe ser um vetor de `qualquer` (ex.: `v.mapear(f)` com `f` sem tipo).
 */
export function tipoVetorInferido(
    this: CompiladorLLVM,
    declaracao: { tipoExplicito?: boolean; inicializador?: ConstrutoInterface },
    tipo: string
): string {
    if (declaracao.tipoExplicito || !tipoEhVetor(tipo) || !declaracao.inicializador) return tipo;
    if (declaracao.inicializador instanceof Vetor) return tipo;
    const inferido = this.resolverTipoConstruto(declaracao.inicializador);
    const elemento = tipoEhVetor(inferido) ? tipoElementoVetor(inferido) : undefined;
    return elemento && /^qualquer\b/.test(elemento) ? inferido : tipo;
}

/**
 * Depois de uma chamada: devolve a cada vetor de origem os elementos do vetor convertido que a
 * função recebeu (ver `aoConverter` em vetorParaTipo), para que as mudanças apareçam para quem chamou.
 */
export function restaurarVetoresConvertidos(this: CompiladorLLVM, pares: [llvm.Value, llvm.Value][]): void {
    if (pares.length === 0) return;
    const ptr = this.montador.getPtrTy();
    const funcao = this.obterFuncaoRuntime('delegua_vetor_restaurar', llvm.Type.getVoidTy(this.contexto), [ptr, ptr]);
    for (const [original, convertido] of pares) this.montador.CreateCall(funcao, [original, convertido]);
}

/** Vetor de qualquer disposição como vetor de `qualquer` (+1). */
export function vetorComoQualquer(this: CompiladorLLVM, vetor: llvm.Value): llvm.Value {
    const ptr = this.montador.getPtrTy();
    return this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_para_vetor', ptr, [ptr, this.montador.getInt32Ty()]),
        [vetor, ConstantInt.get(this.contexto, new APInt(32, 0))],
        'vetor_qualquer'
    );
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        vetorComoQualquer: typeof vetorComoQualquer;
        restaurarVetoresConvertidos: typeof restaurarVetoresConvertidos;
        funcaoPodeSerChamadaDireto: typeof funcaoPodeSerChamadaDireto;
        tipoVetorInferido: typeof tipoVetorInferido;
        vetorParaTipo: typeof vetorParaTipo;
        descreverIncompatibilidadeLiteral: typeof descreverIncompatibilidadeLiteral;
        verificarElementoVetorTipado: typeof verificarElementoVetorTipado;
        verificarLiteralParametroVetor: typeof verificarLiteralParametroVetor;
    }
}

export const membrosVetoresTipados = {
    vetorComoQualquer,
    restaurarVetoresConvertidos,
    funcaoPodeSerChamadaDireto,
    tipoVetorInferido,
    vetorParaTipo,
    descreverIncompatibilidadeLiteral,
    verificarElementoVetorTipado,
    verificarLiteralParametroVetor,
};
