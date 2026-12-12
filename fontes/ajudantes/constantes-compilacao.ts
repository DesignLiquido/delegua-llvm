/**
 * Tabelas constantes da compilação: formatos de `printf`/`scanf` por tipo Delégua e nomes dos blocos básicos.
 */

// Formatos de `printf` por tipo Delégua.
export const FORMATOS_PRINTF: ReadonlyMap<string, string> = new Map<string, string>([
    ['inteiro', '%d'],
    ['longo', '%lld'],
    ['número', '%g'],
    ['texto', '%s'],
    // Escrito como texto: `verdadeiro` ou `falso` (ver textoDeLogico).
    ['lógico', '%s'],
    ['logico', '%s'],
]);

// Formatos de `scanf` por tipo Delégua (`leia`).
export const FORMATOS_SCANF: ReadonlyMap<string, string> = new Map<string, string>([
    ['inteiro', '%d'],
    ['longo', '%lld'],
    ['número', '%lf'],
    ['texto', '%s'],
]);

// Nomes dos blocos básicos gerados pelas estruturas de controle.
export const NOMES_BLOCOS = {
    ESCOLHA_APOS: 'escolha_apos',
    ESCOLHA_CASO: 'escolha_caso',
    ESCOLHA_CORPO: 'escolha_corpo',
    ESCOLHA_PADRAO: 'escolha_padrao',
    SE_ENTAO: 'se_entao',
    SE_SENAO: 'se_senao',
    SE_APOS: 'se_apos',
    PARA_CABECA: 'para_cabeca',
    PARA_CORPO: 'para_corpo',
    PARA_INCREMENTO: 'para_incremento',
    PARA_APOS: 'para_apos',
    LOAD_ESCOLHA: 'load_escolha',
    LOAD_CONDICAO_SE: 'load_condicao_se',
    LOAD_CONDICAO_PARA: 'load_condicao_para',
    LOAD_OPERANDO: 'load_operando',
    CASO_OU: 'caso_ou',
    TENTE_CORPO: 'tente_corpo',
    TENTE_SENAO: 'tente_senao',
    TENTE_APOS: 'tente_apos',
    PEGUE_LANDING: 'pegue_landing',
    PEGUE_CORPO: 'pegue_corpo',
    FINALMENTE_CORPO: 'finalmente_corpo',
    TENTE_APOS_FINAL: 'tente_apos_final',
} as const;
