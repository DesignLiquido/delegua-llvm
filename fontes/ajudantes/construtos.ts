/**
 * Ajudantes puros para inspecionar construtos da AST do Delégua.
 */
import { Binario, FuncaoConstruto, Leia, Literal, Unario, Variavel } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';

/** Verdadeiro se `incrementar` for o unário pós/pré-incremento (`i++` ou `++i`) de `nomeVariavel`. */
export function incrementoEhPositivo(
    incrementar: ConstrutoInterface | null | undefined,
    nomeVariavel: string
): boolean {
    if (!incrementar) return false;
    // Unário pós/pré-incremento: i++  ou  ++i
    if (incrementar instanceof Unario) {
        const operando = incrementar.operando as unknown as { simbolo?: { lexema?: string }; lexema?: string };
        const lexemaOperador = incrementar.operador?.lexema;
        const lexemaOperando = operando?.simbolo?.lexema ?? operando?.lexema;
        return lexemaOperador === '++' && lexemaOperando === nomeVariavel;
    }
    return false;
}

/**
 * Valor padrão de parâmetro que usa parâmetros anteriores (`funcao f(a, b = a * 2)`, Delégua
 * 1.30): o compilador avalia o valor padrão no lugar da chamada, onde os parâmetros não existem.
 * Devolve uma cópia do valor padrão com cada referência a um parâmetro anterior trocada pelo
 * argumento correspondente da chamada. Sem referências, devolve o próprio valor padrão.
 * Funções anônimas dentro do valor padrão não são percorridas.
 */
export function substituirParametrosAnteriores(
    valorPadrao: ConstrutoInterface,
    parametros: ReadonlyArray<{ nome?: { lexema?: string } } | undefined>,
    argumentos: ReadonlyArray<ConstrutoInterface>
): ConstrutoInterface {
    const argumentosPorNome = new Map<string, ConstrutoInterface>();
    for (let indice = 0; indice < argumentos.length && indice < parametros.length; indice++) {
        const nome = parametros[indice]?.nome?.lexema;
        if (nome) argumentosPorNome.set(nome, argumentos[indice]);
    }
    if (argumentosPorNome.size === 0) return valorPadrao;

    const copiar = (no: unknown): unknown => {
        if (!no || typeof no !== 'object') return no;
        if (no instanceof Variavel) {
            const substituto = argumentosPorNome.get(no.simbolo?.lexema);
            return substituto ?? no;
        }
        if (no instanceof FuncaoConstruto) return no;
        if (Array.isArray(no)) {
            const copias = no.map(copiar);
            return copias.some((copia, indice) => copia !== no[indice]) ? copias : no;
        }
        let copia: Record<string, unknown> | undefined;
        for (const [chave, valor] of Object.entries(no as Record<string, unknown>)) {
            const valorCopiado = copiar(valor);
            if (valorCopiado !== valor) {
                copia ??= Object.assign(Object.create(Object.getPrototypeOf(no)), no);
                copia[chave] = valorCopiado;
            }
        }
        return copia ?? no;
    };
    return copiar(valorPadrao) as ConstrutoInterface;
}

/**
 * Falso se o valor de `construto` certamente não é um `caractere` (literal entre aspas duplas,
 * `leia`, operação binária): guardá-lo onde a anotação é `texto` dispensa a conversão.
 */
export function podeSerCaractere(construto: unknown): boolean {
    if (construto instanceof Literal) return (construto as { delimitadorTexto?: string }).delimitadorTexto === "'";
    return !(construto instanceof Leia || construto instanceof Binario);
}
