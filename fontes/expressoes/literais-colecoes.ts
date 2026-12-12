import { Dicionario, Literal, Vetor, Separador, ListaCompreensao } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APFloat, APInt, ConstantFP, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { DicionarioDialeto, ListaCompreensaoDialeto } from '../interfaces';
import * as caminho from 'path';
import { tipoEhInteiroDelegua, tipoEhVetor, tipoElementoVetor, ehValorLlvm, tipoEhPonteiro } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Literais de coleções: vetores (`[1, 2]`), dicionários (`{"a": 1}`) e compreensão de listas.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarExpressaoVetor(this: CompiladorLLVM, expressao: Vetor): Promise<any> {
    // Filtra Separadores (vírgulas) que o parser inclui entre os elementos.
    const valores = (expressao.valores || []).filter((v) => v.constructor !== Separador);

    // Sem contexto LLVM: retorna array JS (caminho do interpretador).
    if (!this.tipoEstruturaVetor) {
        const valoresResolvidos: any[] = [];
        for (const valor of valores) {
            valoresResolvidos.push(valor?.aceitar ? await valor.aceitar(this) : valor);
        }
        return Promise.resolve(valoresResolvidos);
    }

    const tamanho = valores.length;

    // Pré-resolve o primeiro elemento para detectar o tipo real dos elementos.
    // O parser usa 'inteiro[]' como padrão para vetores sem tipo explícito, mas os
    // valores reais podem ser ptrs (texto, objetos), exigindo stride de 8 bytes.
    let primeiroPreResolvido: any = tamanho > 0 ? await valores[0].aceitar(this) : null;
    let tipoElementoStr = tipoElementoVetor(
        expressao.tipo ?? (tamanho > 0 ? this.resolverTipoConstruto(valores[0]) : 'inteiro')
    );
    if (tipoElementoStr === 'inteiro' && primeiroPreResolvido !== null) {
        if (primeiroPreResolvido instanceof VariavelEscopo) {
            const tp = primeiroPreResolvido.tipo;
            if (tp && tp !== 'inteiro' && tp !== 'qualquer' && !tipoEhVetor(tp)) {
                tipoElementoStr = tp;
            }
        } else if (ehValorLlvm(primeiroPreResolvido) &&
                   tipoEhPonteiro((primeiroPreResolvido as llvm.Value).getType())) {
            tipoElementoStr = 'texto';
        }
    }
    // Algum elemento `qualquer`, ou elementos de tipos diferentes (ex.: `["seno", [0.5], 0.4]`):
    // o vetor guarda valores etiquetados (qualquer.ts).
    let elementosQualquer = this.elementosVetorSaoQualquer(valores);
    if (elementosQualquer) tipoElementoStr = 'qualquer';
    // Tipo de elemento `qualquer` por outra via (ex.: tipo do literal no AST): elementos
    // sempre etiquetados, nunca escalares crus num vetor gerenciado.
    if (tipoElementoStr === 'qualquer') elementosQualquer = true;
    const tipoElemento = this.obterTipoLlvm(tipoElementoStr);

    // Aloca Vetor no heap via delegua_vetor_criar (com capacidade e crescimento geométrico).
    const vetorHeap = this.montador.CreateCall(
        this.funcaoVetorCriar,
        this.argumentosVetorCriar(tamanho, tipoElementoStr),
        'vetor'
    );

    // Inicializa cada posição com seu valor.
    if (tamanho > 0) {
        const idx0 = ConstantInt.get(this.contexto, new APInt(32, 0));
        const gepCampoPtr = this.montador.CreateInBoundsGEP(
            this.tipoEstruturaVetor,
            vetorHeap,
            [idx0, idx0],
            'ptr_campo_ptr'
        );
        const ptrHeap = this.montador.CreateLoad(this.montador.getPtrTy(), gepCampoPtr, 'arr_heap');

        for (let i = 0; i < tamanho; i++) {
            const bruto: any = i === 0 ? primeiroPreResolvido : await valores[i].aceitar(this);
            let valorElem: llvm.Value;

            if (elementosQualquer && (bruto instanceof VariavelEscopo || ehValorLlvm(bruto))) {
                valorElem = this.operandoComoQualquer(bruto, this.resolverTipoConstruto(valores[i]));
            } else if (bruto instanceof VariavelEscopo) {
                valorElem = this.carregarValorSeNecessario(bruto, tipoElementoStr, 'load_elem');
            } else if (ehValorLlvm(bruto)) {
                valorElem = bruto as llvm.Value;
                // Converte double → i32 quando o tipo do vetor é inteiro.
                const construtorTipoBruto = valorElem.getType()?.constructor;
                if (tipoEhInteiroDelegua(tipoElementoStr) && construtorTipoBruto === llvm.Type) {
                    valorElem = this.montador.CreateFPToSI(valorElem, tipoElemento, 'elem_to_int');
                } else if (tipoElementoStr === 'número' && construtorTipoBruto === llvm.IntegerType) {
                    valorElem = this.montador.CreateSIToFP(valorElem, tipoElemento, 'elem_to_double');
                } else {
                    // Inteiros de larguras diferentes (`inteiro` num vetor de `longo`).
                    valorElem = this.coagirEscalar(valorElem, tipoElemento, 'elem');
                }
            } else {
                // Primitivo JS (número sem tipo): cria constante LLVM diretamente.
                const n = Number(bruto) || 0;
                if (tipoElementoStr === 'inteiro') {
                    valorElem = ConstantInt.get(this.contexto, new APInt(32, n));
                } else if (tipoElementoStr === 'longo') {
                    valorElem = ConstantInt.get(this.contexto, new APInt(64, n));
                } else {
                    valorElem = ConstantFP.get(tipoElemento, new APFloat(n));
                }
            }

            const gepElem = this.montador.CreateInBoundsGEP(
                tipoElemento,
                ptrHeap,
                [ConstantInt.get(this.contexto, new APInt(32, i))],
                `ptr_arr_${i}`
            );
            if (this.elementoVetorGerenciado(tipoElementoStr)) {
                // Vetor gerenciado guarda ponteiros: um escalar vai numa caixa etiquetada.
                if (!tipoEhPonteiro(valorElem.getType()) && valorElem.getType()?.constructor !== llvm.StructType) {
                    valorElem = this.embalarComoQualquer(valorElem);
                }
                // O vetor é dono de cada elemento (o buffer vem zerado de delegua_vetor_criar).
                this.emitirArcAtribuir(gepElem, valorElem);
            } else {
                this.montador.CreateStore(valorElem, gepElem);
            }
        }
    }

    return Promise.resolve(vetorHeap);
}

/**
 * Elementos de um literal de vetor guardados como `qualquer`: algum é `qualquer`, ou há tipos
 * diferentes entre eles (números inteiros e reais contam como o mesmo tipo).
 */
export function elementosVetorSaoQualquer(this: CompiladorLLVM, valores: ConstrutoInterface[]): boolean {
    const normalizar = (tipo: string) =>
        ['inteiro', 'número', 'numero', 'longo', 'real'].includes(tipo) ? 'número' : tipoEhVetor(tipo) ? 'vetor' : tipo;
    const tipos = new Set<string>();
    for (const valor of valores) {
        const tipo = this.resolverTipoConstruto(valor);
        if (tipo === 'qualquer') return true;
        // Literal nulo não define o tipo dos demais.
        if (tipo && tipo !== 'nulo') tipos.add(normalizar(tipo));
    }
    return tipos.size > 1;
}

export async function compilarExpressaoDicionario(this: CompiladorLLVM, expressao: Dicionario): Promise<any> {
    const expressaoTipada = expressao as unknown as DicionarioDialeto;

    // Normaliza os dois formatos possíveis do AST em pares (chave, valor).
    const pares: Array<{ chaveBruta: ConstrutoInterface; valorBruto: ConstrutoInterface }> = [];
    if (Array.isArray(expressaoTipada.entradas)) {
        for (const entrada of expressaoTipada.entradas) {
            pares.push({ chaveBruta: entrada?.chave, valorBruto: entrada?.valor });
        }
    } else {
        const chaves = expressaoTipada.chaves || [];
        const valores = expressaoTipada.valores || [];
        const total = Math.min(chaves.length, valores.length);
        for (let indice = 0; indice < total; indice++) {
            pares.push({ chaveBruta: chaves[indice], valorBruto: valores[indice] });
        }
    }

    const dictPtr = this.montador.CreateCall(this.funcaoDicionarioCriar, [], 'dict_novo');

    for (const { chaveBruta, valorBruto } of pares) {
        const chaveResolvida = chaveBruta?.aceitar ? await chaveBruta.aceitar(this) : chaveBruta;
        const valorResolvido = valorBruto?.aceitar ? await valorBruto.aceitar(this) : valorBruto;

        const chavePtr = this.resolverPonteiroDireto(chaveResolvida);
        const valorPtr = this.embalarValorParaDicionario(valorResolvido);

        this.montador.CreateCall(this.funcaoDicionarioDefinir, [dictPtr, chavePtr, valorPtr]);
    }

    return Promise.resolve(dictPtr);
}

export async function compilarExpressaoListaCompreensao(this: CompiladorLLVM, listaCompreensao: ListaCompreensao): Promise<any> {
    const listaDialeto = listaCompreensao as unknown as ListaCompreensaoDialeto;
    const origem: ConstrutoInterface | unknown[] =
        listaCompreensao.paraCada?.vetorOuDicionario ??
        listaDialeto.lista ??
        listaDialeto.iteravel ??
        [];
    const origemResolvida = 'aceitar' in origem && typeof origem.aceitar === 'function' ? await origem.aceitar(this) : origem;

    const resultado: any[] = [];
    if (Array.isArray(origemResolvida)) {
        for (const item of origemResolvida) {
            const expressaoRetorno = listaCompreensao.expressaoRetorno ?? listaDialeto.expressao;
            if (expressaoRetorno?.aceitar) {
                resultado.push(await expressaoRetorno.aceitar(this));
            } else {
                resultado.push(item);
            }
        }
    }

    return Promise.resolve(resultado);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarExpressaoVetor: typeof compilarExpressaoVetor;
        visitarExpressaoVetor: typeof compilarExpressaoVetor;
        elementosVetorSaoQualquer: typeof elementosVetorSaoQualquer;
        compilarExpressaoDicionario: typeof compilarExpressaoDicionario;
        visitarExpressaoDicionario: typeof compilarExpressaoDicionario;
        compilarExpressaoListaCompreensao: typeof compilarExpressaoListaCompreensao;
        visitarExpressaoListaCompreensao: typeof compilarExpressaoListaCompreensao;
    }
}

export const membrosLiteraisColecoes = {
    compilarExpressaoVetor,
    visitarExpressaoVetor: compilarExpressaoVetor,
    elementosVetorSaoQualquer,
    compilarExpressaoDicionario,
    visitarExpressaoDicionario: compilarExpressaoDicionario,
    compilarExpressaoListaCompreensao,
    visitarExpressaoListaCompreensao: compilarExpressaoListaCompreensao,
};
