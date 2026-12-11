// Tipos de retorno dos métodos embutidos de texto e de dicionário que o compilador implementa,
// além das primitivas que o avaliador sintático do núcleo conhece (ex.: `texto.comecaCom`).
// Usados pelo compilador, pelos ajustes do avaliador sintático e pelo analisador semântico.

export const TIPOS_RETORNO_METODOS_TEXTO: { [metodo: string]: string } = {
    aparar: 'texto',
    apararInicio: 'texto',
    apararInício: 'texto',
    apararFim: 'texto',
    concatenar: 'texto',
    dividir: 'texto[]',
    encontrar: 'inteiro',
    encontrarUltimo: 'inteiro',
    encontrarÚltimo: 'inteiro',
    fatiar: 'texto',
    inclui: 'lógico',
    comecaCom: 'lógico',
    começaCom: 'lógico',
    terminaCom: 'lógico',
    inverter: 'texto',
    maiusculo: 'texto',
    minusculo: 'texto',
    subtexto: 'texto',
    substituir: 'texto',
    tamanho: 'inteiro',
};

export const TIPOS_RETORNO_METODOS_DICIONARIO: { [metodo: string]: string } = {
    tamanho: 'inteiro',
    contem: 'lógico',
    contém: 'lógico',
    remover: 'lógico',
    chaves: 'texto[]',
    valores: 'qualquer[]',
};
