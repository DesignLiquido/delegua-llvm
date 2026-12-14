import llvm from '@designliquido/llvm-bindings';
import {
    AcessoIndiceVariavel,
    AcessoMetodo,
    AcessoMetodoOuPropriedade,
    AcessoPropriedade,
    Agrupamento,
    ArgumentoReferenciaFuncao,
    Binario,
    Chamada,
    FuncaoConstruto,
    FuncaoDeclaracao,
    Isto,
    Leia,
    ReferenciaFuncao,
    Separador,
    SeTernario,
    Unario,
    Variavel,
    Vetor,
} from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';

import type { CompiladorLLVM } from './compilador-llvm';
import { definirTipoPrevalente, tipoEhPonteiro, tipoEhVetor, tipoElementoVetor } from './ajudantes';
import { AcessoNomeavel } from './interfaces';
import { tipoMetodoQualquer, tipoOperacaoComQualquer } from './qualquer';
import { VariavelEscopo } from './variavel-escopo';

const TIPOS_ESCALARES = new Set(['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico']);

/**
 * Tipo Delégua de um construto, como o compilador de fato o gera: prevalece sobre o palpite
 * do avaliador sintático no AST sempre que o compilador sabe mais (tipo da variável no escopo,
 * valores `qualquer` etiquetados, declarações de funções e classes). Implementado como mixin de
 * CompiladorLLVM: as chamadas recursivas passam por `this.resolverTipoConstruto`.
 */
export function resolverTipoDeConstruto(this: CompiladorLLVM, construto: ConstrutoInterface): string {
    switch (construto.constructor) {
        case Leia:
            return 'texto';
        case Unario:
            return resolverTipoUnario.call(this, construto as Unario);
        case FuncaoConstruto:
        case ArgumentoReferenciaFuncao:
            // Valor de função (funcoes-valor.ts): objeto gerenciado, como um `qualquer`.
            return 'qualquer';
        case Agrupamento:
            // Parênteses têm o tipo da expressão interna (inclusive `qualquer`).
            return this.resolverTipoConstruto((construto as Agrupamento).expressao) ?? construto.tipo;
        case Binario:
            return resolverTipoBinario.call(this, construto as Binario);
        case Variavel:
            return resolverTipoVariavel.call(this, construto as Variavel);
        case Isto:
            return resolverTipoIsto.call(this);
        case Chamada:
            return resolverTipoChamada.call(this, construto as Chamada);
        case Vetor:
            return resolverTipoVetor.call(this, construto as Vetor);
        case AcessoIndiceVariavel:
            return resolverTipoAcessoIndice.call(this, construto as AcessoIndiceVariavel);
        case AcessoPropriedade: {
            const acesso = construto as AcessoPropriedade;
            return resolverTipoAcessoMembro.call(this, acesso, acesso.objeto, acesso.nomePropriedade);
        }
        case AcessoMetodoOuPropriedade: {
            const acesso = construto as AcessoMetodoOuPropriedade;
            const acessoNomeavel = acesso as unknown as AcessoNomeavel;
            const nomeMembro = acessoNomeavel.simbolo?.lexema ?? acessoNomeavel.nomePropriedade;
            return resolverTipoAcessoMembro.call(this, acesso, acesso.objeto, nomeMembro);
        }
        case SeTernario:
            return this.tipoTernario(construto as SeTernario);
        case ReferenciaFuncao:
            if (referenciaEhValorDeFuncao.call(this, construto as ReferenciaFuncao)) return 'qualquer';
            return construto.tipo;
        default:
            return construto.tipo;
    }
}

/** Referência a uma função guardada numa variável (funcoes-valor.ts), e não a uma função LLVM. */
function referenciaEhValorDeFuncao(this: CompiladorLLVM, referencia: ReferenciaFuncao): boolean {
    const variavel = variavelNoEscopo.call(this, referencia.simboloFuncao?.lexema);
    return !!variavel?.variavelLlvm && variavel.variavelLlvm.constructor !== llvm.Function;
}

/** Variável no escopo atual, ou undefined se o nome não está declarado. */
function variavelNoEscopo(this: CompiladorLLVM, nome: string): VariavelEscopo | undefined {
    try {
        return this.pilhaVariaveisEscopo.obterValor(nome);
    } catch {
        return undefined;
    }
}

/** `nao x` é sempre lógico; `-x` segue o operando (inclusive `qualquer`). */
function resolverTipoUnario(this: CompiladorLLVM, unario: Unario): string {
    const operador = unario.operador?.tipo;
    if (operador === 'NEGACAO' || operador === 'NAO') return 'lógico';
    if (operador === 'SUBTRACAO' && this.resolverTipoConstruto(unario.operando) === 'qualquer') {
        return 'qualquer';
    }
    return unario.tipo;
}

/**
 * Um lado `qualquer` decide o tipo do resultado (visitarExpressaoBinaria opera em tempo de
 * execução), mesmo que o avaliador tenha inferido outro. Senão vale o tipo do avaliador e, na
 * falta dele (ex.: operandos vindos de funções de módulo), comparação é lógico e aritmética
 * segue o tipo prevalente dos operandos.
 */
function resolverTipoBinario(this: CompiladorLLVM, binario: Binario): string {
    const operador = binario.operador?.tipo;
    // Uma vez por lado: numa cadeia (`a + b + c + ...`), resolver o mesmo lado de novo a cada
    // nível dobraria o trabalho por nível.
    const tipoEsquerda = this.resolverTipoConstruto(binario.esquerda);
    const tipoDireita = this.resolverTipoConstruto(binario.direita);

    const tipoComQualquer = tipoOperacaoComQualquer(operador, tipoEsquerda, tipoDireita);
    if (tipoComQualquer) return tipoComQualquer;
    // Concatenação: o avaliador supõe `lógico` se um dos lados for lógico.
    if (operador === 'ADICAO' && (tipoEsquerda === 'texto' || tipoDireita === 'texto')) return 'texto';
    if (binario.tipo && binario.tipo !== 'qualquer') return binario.tipo;
    if (['MAIOR', 'MENOR', 'MAIOR_IGUAL', 'MENOR_IGUAL', 'IGUAL_IGUAL', 'DIFERENTE'].includes(operador)) {
        return 'lógico';
    }
    if (['ADICAO', 'SUBTRACAO', 'MULTIPLICACAO', 'MODULO'].includes(operador)) {
        const conhecidos = ['inteiro', 'longo', 'número', 'texto'];
        if (conhecidos.includes(tipoEsquerda) && conhecidos.includes(tipoDireita)) {
            return definirTipoPrevalente(tipoEsquerda, tipoDireita);
        }
    }
    return binario.tipo;
}

/**
 * O tipo no escopo é o tipo com que o compilador de fato gerou a variável (inferido do
 * inicializador); o do AST pode ser só o palpite do avaliador.
 */
function resolverTipoVariavel(this: CompiladorLLVM, variavel: Variavel): string {
    const variavelEscopo = variavelNoEscopo.call(this, variavel.simbolo.lexema);
    const tipoEscopo = variavelEscopo?.tipo;
    if (tipoEscopo && tipoEscopo !== 'qualquer') return tipoEscopo;
    // Variável com armazenamento criada como `qualquer` (valor etiquetado): o palpite do
    // avaliador no AST não vale. Sentinelas (módulos, sem LLVM) seguem o AST.
    if (tipoEscopo === 'qualquer' && variavelEscopo.variavelLlvm) return 'qualquer';
    return variavel.tipo;
}

function resolverTipoIsto(this: CompiladorLLVM): string {
    return variavelNoEscopo.call(this, 'isto')?.tipo ?? 'qualquer';
}

function resolverTipoChamada(this: CompiladorLLVM, chamada: Chamada): string {
    const entidade = chamada.entidadeChamada;

    if (entidade.constructor === Variavel) {
        const tipoChamadaVariavel = resolverTipoChamadaDeVariavel.call(this, chamada, entidade as Variavel);
        if (tipoChamadaVariavel !== undefined) return tipoChamadaVariavel;
    }

    if (entidade.constructor === AcessoMetodo || entidade.constructor === AcessoMetodoOuPropriedade) {
        const acesso = entidade as AcessoMetodo & AcessoMetodoOuPropriedade;
        const tipoMapeado = resolverTipoMapear.call(
            this,
            acesso.nomeMetodo ?? acesso.simbolo?.lexema,
            acesso.objeto,
            chamada.argumentos[0]
        );
        if (tipoMapeado) return tipoMapeado;
        const tipoMetodo = resolverTipoChamadaDeMetodo.call(this, entidade as AcessoMetodo & AcessoMetodoOuPropriedade);
        if (tipoMetodo !== undefined) return tipoMetodo;
    }

    // Função declarada dentro de outra: é um valor de função, com resultado `qualquer`.
    const construtorEntidade = entidade.constructor;
    if (construtorEntidade === ReferenciaFuncao) {
        if (referenciaEhValorDeFuncao.call(this, entidade as ReferenciaFuncao)) {
            return 'qualquer';
        }
        return entidade.tipo ?? chamada.tipo;
    }

    // Argumento de função ou expressão arbitrária (ex.: comparar(a, b), f(1)(2), vetor[0](x)):
    // chamadas.ts chama via chamarValorFuncao, cujo retorno é sempre `qualquer` (ptr).
    if (
        construtorEntidade === ArgumentoReferenciaFuncao ||
        (construtorEntidade !== Variavel &&
            construtorEntidade !== AcessoMetodo &&
            construtorEntidade !== AcessoMetodoOuPropriedade)
    ) {
        return 'qualquer';
    }

    return entidade.tipo ?? chamada.tipo;
}

/**
 * `vetor.mapear(f)` e `mapear(vetor, f)`: vetor de `qualquer` quando a função não é chamada
 * diretamente (vetores-tipados.ts), pois os resultados podem ter qualquer tipo.
 */
function resolverTipoMapear(
    this: CompiladorLLVM,
    nome: string | undefined,
    vetor: ConstrutoInterface | undefined,
    funcao: ConstrutoInterface | undefined
): string | undefined {
    if (nome !== 'mapear' || !vetor) return undefined;
    const tipoVetor = this.resolverTipoConstruto(vetor);
    if (!tipoEhVetor(tipoVetor)) return undefined;
    return this.funcaoPodeSerChamadaDireto(funcao, 'mapear', tipoElementoVetor(tipoVetor)) ? tipoVetor : 'qualquer[]';
}

/**
 * `nome(...)`: instanciação de classe, conversão embutida, função declarada ou valor de função.
 * Devolve undefined quando nada aqui decide (vale o tipo do AST).
 */
function resolverTipoChamadaDeVariavel(this: CompiladorLLVM, chamada: Chamada, entidade: Variavel): string | undefined {
    const nome = entidade.simbolo.lexema;
    const variavel = variavelNoEscopo.call(this, nome);

    // Valor de função (variável, parâmetro): resultado `qualquer` (funcoes-valor.ts).
    if (
        variavel?.variavelLlvm &&
        variavel.variavelLlvm.constructor !== llvm.Function &&
        !this.registroClasses.has(nome)
    ) {
        return 'qualquer';
    }
    if (this.registroClasses.has(nome)) return nome;
    if (!variavel && (nome === 'mapear' || nome === 'encontrar')) {
        const [vetor, funcao] = chamada.argumentos;
        const tipoMapeado = resolverTipoMapear.call(this, nome, vetor, funcao);
        if (tipoMapeado) return tipoMapeado;
        const tipoVetor = vetor ? this.resolverTipoConstruto(vetor) : undefined;
        if (nome === 'encontrar' && tipoEhVetor(tipoVetor)) return tipoVetor;
    }
    if (nome === 'longo' && chamada.argumentos.length === 1) return 'longo';
    // `inteiro(x)` com `x: qualquer`: valor etiquetado (ver delegua_qualquer_truncar).
    if (nome === 'inteiro' && chamada.argumentos.length === 1 && this.resolverTipoConstruto(chamada.argumentos[0]) === 'qualquer') {
        return 'qualquer';
    }

    // Tipo de retorno a partir da declaração da função no escopo.
    if (!variavel?.construtoVariavel) return undefined;
    const declaracao = variavel.construtoVariavel as unknown as FuncaoDeclaracao;
    const funcaoLlvm = variavel.variavelLlvm as llvm.Function;
    const devolvePonteiro = funcaoLlvm?.constructor === llvm.Function && tipoEhPonteiro(funcaoLlvm.getReturnType());
    // Tipo de retorno só inferido pelo avaliador e retorno ponteiro: o valor real (texto, vetor,
    // dicionário, objeto) se sabe pela etiqueta.
    if (declaracao.funcao && !declaracao.funcao.tipoExplicito && devolvePonteiro) return 'qualquer';
    if (declaracao.funcao?.tipo) return declaracao.funcao.tipo;
    // Sem tipo de retorno (nem inferido): a função devolve `qualquer` (ptr).
    if (declaracao.funcao && devolvePonteiro) return 'qualquer';
    return undefined;
}

/**
 * `objeto.metodo(...)`: método embutido ou de classe sobre `qualquer` (despacho em tempo de
 * execução), método embutido de tipo conhecido ou método de classe. Devolve undefined quando
 * nada aqui decide.
 */
function resolverTipoChamadaDeMetodo(
    this: CompiladorLLVM,
    acesso: AcessoMetodo & AcessoMetodoOuPropriedade
): string | undefined {
    const acessoNomeavel = acesso as unknown as AcessoNomeavel;
    const nomeMetodo = acesso.nomeMetodo ?? acesso.simbolo?.lexema ?? acessoNomeavel.nomeMetodo;

    // Alvo `qualquer`: método embutido (qualquer.ts) ou de alguma classe (objetos-qualquer.ts).
    const tipoMetodoEmbutidoQualquer = nomeMetodo ? tipoMetodoQualquer(nomeMetodo) : undefined;
    const objetoEhQualquer = this.resolverTipoConstruto(acesso.objeto) === 'qualquer';
    const classeTemMetodo = !!nomeMetodo && this.algumaClasseTemMetodo(nomeMetodo);
    if (tipoMetodoEmbutidoQualquer && objetoEhQualquer && !classeTemMetodo) return tipoMetodoEmbutidoQualquer;
    if (objetoEhQualquer && classeTemMetodo) return 'qualquer';

    // Tipo conhecido do objeto. O do escopo é mais preciso que o do AST (ex.: 'modulo:json',
    // variáveis inferidas a partir do inicializador).
    let tipoObjeto = this.resolverTipoConstruto(acesso.objeto as ConstrutoInterface);
    if (acesso.objeto?.constructor === Variavel) {
        const tipoEscopo = variavelNoEscopo.call(this, (acesso.objeto as Variavel).simbolo.lexema)?.tipo;
        if (tipoEscopo && tipoEscopo !== 'qualquer') tipoObjeto = tipoEscopo;
    }
    const tipoEmbutido = this.tipoRetornoMetodoEmbutido(tipoObjeto, nomeMetodo);
    if (tipoEmbutido) return tipoEmbutido;
    if (tipoObjeto && tipoObjeto !== 'qualquer') {
        const tipoRetorno = this.metodosClasse.get(tipoObjeto)?.get(nomeMetodo);
        if (tipoRetorno && tipoRetorno !== 'vazio') return tipoRetorno;
    }
    return undefined;
}

/**
 * Literal de vetor: algum elemento `qualquer` (ou tipos diferentes) → vetor de qualquer, como em
 * visitarExpressaoVetor; senão o tipo do literal ou do primeiro elemento.
 */
function resolverTipoVetor(this: CompiladorLLVM, vetor: Vetor): string {
    const valores = (vetor.valores || []).filter((v) => v.constructor !== Separador);
    if (this.elementosVetorSaoQualquer(valores)) return 'vetor<qualquer>';
    // O tipo do literal no AST é o do vetor ('inteiro[]', 'vetor<texto>' ou só 'vetor'): o do
    // elemento sai dele, como em visitarExpressaoVetor (`vetor` sozinho: elementos `qualquer`).
    let tipoElemento =
        vetor.tipo ?? (vetor.valores?.length > 0 ? this.resolverTipoConstruto(vetor.valores[0]) : 'inteiro');
    if (vetor.tipo && tipoEhVetor(vetor.tipo)) tipoElemento = tipoElementoVetor(vetor.tipo);
    // Normaliza 'inteiro[]' → 'inteiro' para produzir 'vetor<inteiro>'.
    if (tipoElemento?.endsWith('[]')) tipoElemento = tipoElemento.slice(0, -2);
    return `vetor<${tipoElemento}>`;
}

/** `alvo[i]`: elemento do vetor, caractere do texto, ou o tipo do AST. */
function resolverTipoAcessoIndice(this: CompiladorLLVM, acesso: AcessoIndiceVariavel): string {
    const acessoNomeavel = acesso as unknown as AcessoNomeavel;
    const alvo =
        acessoNomeavel.entidadeChamada ?? acessoNomeavel.entidade ?? acessoNomeavel.variavel ?? acessoNomeavel.objeto;
    if (alvo?.constructor === Variavel) {
        const variavel = variavelNoEscopo.call(this, (alvo as Variavel).simbolo.lexema);
        if (variavel && tipoEhVetor(variavel.tipo)) return tipoElementoVetor(variavel.tipo);
        // `s[i]` num texto é um texto de um caractere.
        if (variavel?.tipo === 'texto') return 'texto';
    } else if (alvo) {
        // Alvo é uma expressão (ex.: isto.simbolos): infere pelo AST.
        const tipoAlvo = this.resolverTipoConstruto(alvo as ConstrutoInterface);
        if (tipoAlvo && tipoEhVetor(tipoAlvo)) return tipoElementoVetor(tipoAlvo);
        if (tipoAlvo === 'texto') return 'texto';
    }
    return acesso.tipo;
}

/** `objeto.membro`: tipo do campo da classe do objeto; `qualquer` se o objeto é `qualquer`. */
function resolverTipoAcessoMembro(
    this: CompiladorLLVM,
    acesso: ConstrutoInterface,
    objeto: ConstrutoInterface | undefined,
    nomeMembro: string | undefined
): string {
    let tipoObjeto: string | null = null;
    if (objeto?.constructor === Variavel) {
        tipoObjeto = variavelNoEscopo.call(this, (objeto as Variavel).simbolo.lexema)?.tipo ?? null;
    } else if (objeto?.constructor === Isto) {
        tipoObjeto = variavelNoEscopo.call(this, 'isto')?.tipo ?? null;
    } else if (objeto) {
        const tipo = this.resolverTipoConstruto(objeto);
        if (tipo && tipo !== 'qualquer') tipoObjeto = tipo;
    }
    if (tipoObjeto && nomeMembro) {
        const tipoCampo = this.tiposPropriedades.get(tipoObjeto)?.get(nomeMembro);
        if (tipoCampo) return tipoCampo;
        // Valor de módulo embutido (`argumentos.quantidade`).
        if (tipoObjeto.startsWith('modulo:')) {
            const componente = this.mapaModulos.get(tipoObjeto.slice('modulo:'.length))?.get(nomeMembro);
            if (componente?.ehValor) return componente.tipoRetorno;
        }
        // Propriedade de um escalar: exceção em tempo de execução (valor `qualquer`).
        if (TIPOS_ESCALARES.has(tipoObjeto)) return 'qualquer';
    }
    // Objeto em `qualquer`: o campo é lido pela classe real em tempo de execução.
    if (tipoObjeto === 'qualquer' || (!tipoObjeto && objeto && this.resolverTipoConstruto(objeto) === 'qualquer')) {
        return 'qualquer';
    }
    return acesso.tipo ?? 'qualquer';
}
