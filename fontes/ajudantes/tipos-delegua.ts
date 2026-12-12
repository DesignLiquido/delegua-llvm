/**
 * Ajudantes puros para inspeção e normalização de tipos Delégua (representados
 * como string, ex.: 'inteiro', 'longo', 'número', 'vetor<inteiro>', 'texto[]').
 * Não dependem de estado do compilador (LLVMContext, IRBuilder etc.).
 */

/** Verdadeiro se o tipo Delégua for um inteiro de largura fixa ('inteiro' ou 'longo'). */
export function tipoEhInteiroDelegua(tipo: string): boolean {
    return tipo === 'inteiro' || tipo === 'longo';
}

// Retorna verdadeiro se o tipo representa um vetor (qualquer notação).
export function tipoEhVetor(tipo: string): boolean {
    return tipo?.startsWith('vetor<') || tipo === 'vetor' || tipo?.endsWith('[]');
}

// Retorna verdadeiro se o tipo representa um dicionário. Restrito a 'dicionário'/
// 'dicionario' (inferido pelo avaliador sintático a partir de um literal {}, ou anotado
// explicitamente) — NÃO inclui o `qualquer` bruto: um campo apenas anotado `qualquer`
// pode ser qualquer coisa (ex.: uma instância de classe), e tratar esse acesso como
// busca em dicionário sem essa confirmação seria uma adivinhação capaz de compilar
// silenciosamente para código incorreto.
export function tipoEhDicionario(tipo: string): boolean {
    return tipo === 'dicionário' || tipo === 'dicionario';
}

// Extrai o tipo do elemento de uma string de tipo vetor.
// Aceita tanto 'vetor<inteiro>' como 'inteiro[]'.
export function tipoElementoVetor(tipoVetor: string): string {
    if (tipoVetor?.endsWith('[]')) {
        return tipoVetor.slice(0, -2);
    }
    const correspondencia = tipoVetor?.match(/^vetor<(.+)>$/);
    if (correspondencia) return correspondencia[1];
    // `vetor` sem tipo de elemento (ex.: campo `itens: vetor`): elementos de qualquer tipo.
    if (tipoVetor === 'vetor') return 'qualquer';
    return 'inteiro';
}

/** Dado dois tipos Delégua, decide o tipo prevalente numa operação binária. */
export function definirTipoPrevalente(tipo1: string, tipo2: string): string {
    if (tipo1 === 'texto' || tipo2 === 'texto') {
        return 'texto';
    }

    if (tipo1 === 'número' || tipo2 === 'número') {
        return 'número';
    }

    if (tipo1 === 'longo' || tipo2 === 'longo') {
        return 'longo';
    }

    return 'inteiro';
}

/**
 * A partir de um tipo Delégua já reconhecido como inteiro (ou 'número', caso
 * em que assume 'inteiro' por padrão), retorna o tipo inteiro final e a
 * quantidade de bits correspondente ('longo' = 64, senão 32).
 */
export function normalizarParaTipoInteiro(tipoBase: string): { tipoInteiro: string; bits: number } {
    const tipoInteiro = tipoEhInteiroDelegua(tipoBase) ? tipoBase : 'inteiro';
    const bits = tipoInteiro === 'longo' ? 64 : 32;
    return { tipoInteiro, bits };
}

// `real` (e o sinônimo `decimal`) é o tipo que o avaliador sintático do núcleo dá a literais
// com parte decimal e a declarações explícitas. Para o compilador, é o mesmo `número`
// (double). Substitui também dentro de tipos compostos, como `real[]` ou `função<real>`.
//
// `caractere` (Delégua 1.30: um único caractere entre aspas simples, como `'a'`) se comporta
// como um texto de uma letra: o compilador o representa como texto gerenciado.
//
// `tupla` é um valor etiquetado (`qualquer`): um vetor de `qualquer` com descritor de tupla.
const padraoTipoReal = /(?<![\p{L}\p{N}_])(real|decimal|caractere|tupla)(?![\p{L}\p{N}_])/gu;
const SUBSTITUTOS_TIPO_REAL: { [nome: string]: string } = { caractere: 'texto', tupla: 'qualquer' };

/**
 * Anotação `texto` (e não `caractere`, também normalizado para `texto`): um `caractere` guardado
 * ali (parâmetro, variável, retorno) vira texto, como no interpretador.
 */
export function anotadoComoTexto(tipo: string | undefined, no: object): boolean {
    return tipo === 'texto' && !(no as { declaradoComoCaractere?: boolean })?.declaradoComoCaractere;
}

// `dicionario<texto, inteiro>` (Delégua 1.30): o compilador não verifica as chaves e os valores
// de dicionários tipados; vale `dicionário`. Aceita um nível de tipos aninhados nos parâmetros.
const padraoDicionarioTipado = /(?<![\p{L}\p{N}_])dicion[aá]rio<(?:[^<>]|<[^<>]*>)*>/gu;

export function normalizarTipoReal(tipo: string): string {
    return tipo
        .replace(padraoDicionarioTipado, 'dicionário')
        .replace(padraoTipoReal, (nome) => SUBSTITUTOS_TIPO_REAL[nome] ?? 'número');
}

/**
 * Percorre a árvore sintática (declarações e construtos) e troca `real`/`decimal` por
 * `número`, `caractere` por `texto` e `dicionario<K, V>` por `dicionário`, em todas as propriedades de tipo (`tipo`, `tipoDado`, `tipoRetorno`...).
 * Só propriedades cujo nome começa com "tipo" são alteradas; tipos de símbolo do lexador
 * são maiúsculos e não são afetados.
 */
export function normalizarTiposReais(raiz: unknown): void {
    const visitados = new WeakSet<object>();
    const pendentes: unknown[] = [raiz];
    while (pendentes.length > 0) {
        const atual = pendentes.pop();
        if (!atual || typeof atual !== 'object' || visitados.has(atual as object)) continue;
        visitados.add(atual as object);
        if (Array.isArray(atual)) {
            pendentes.push(...atual);
            continue;
        }
        for (const [chave, valor] of Object.entries(atual as Record<string, unknown>)) {
            if (typeof valor === 'string') {
                padraoDicionarioTipado.lastIndex = 0;
                if (chave.startsWith('tipo') && (padraoTipoReal.test(valor) || padraoDicionarioTipado.test(valor))) {
                    padraoTipoReal.lastIndex = 0;
                    padraoDicionarioTipado.lastIndex = 0;
                    // Anotação `caractere` (parâmetro, variável, retorno): guarda o caractere como
                    // está, ao contrário da anotação `texto` (ver anotadoComoTexto).
                    if (valor === 'caractere') {
                        (atual as Record<string, unknown>).declaradoComoCaractere = true;
                    }
                    // A anotação como escrita (`real`, `caractere`), para as mensagens de erro.
                    if (chave === 'tipo') (atual as Record<string, unknown>).anotacaoOriginal = valor;
                    (atual as Record<string, unknown>)[chave] = normalizarTipoReal(valor);
                }
                padraoTipoReal.lastIndex = 0;
            } else if (valor && typeof valor === 'object') {
                pendentes.push(valor);
            }
        }
    }
}
