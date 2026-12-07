import { definicoesModulos } from '.';
import { DefinicaoModulo } from './tipos';

/** Versão do formato de `definicoes-modulos.json`, lido por editores (`delegua-lsp`). */
export const VERSAO_FORMATO_DEFINICOES_MODULOS = 1;

/** Nome do arquivo publicado na raiz do pacote, referenciado em `package.json` (`delegua.definicoesModulos`). */
export const ARQUIVO_DEFINICOES_MODULOS = 'definicoes-modulos.json';

/** Grafias sem acento usadas internamente → nomes de tipos de Delégua. */
const tiposNormalizados: { [tipo: string]: string } = {
    numero: 'número',
    logico: 'lógico',
    dicionario: 'dicionário',
};

function normalizarTipo(tipo: string): string {
    if (tipo.endsWith('[]')) {
        return `${normalizarTipo(tipo.slice(0, -2))}[]`;
    }
    return tiposNormalizados[tipo] ?? tipo;
}

function publicarModulo(definicao: DefinicaoModulo) {
    const membros: { [nome: string]: unknown } = {};
    for (const [nome, membro] of Object.entries(definicao.membros)) {
        membros[nome] = {
            argumentos: membro.argumentos.map((argumento) => ({
                nome: argumento.nome,
                tipo: normalizarTipo(argumento.tipo),
                ...(argumento.documentacao ? { documentacao: argumento.documentacao } : {}),
                ...(argumento.obrigatorio === false ? { obrigatorio: false } : {}),
            })),
            tipoRetorno: normalizarTipo(membro.tipoRetorno),
            ...(membro.ehValor ? { ehValor: true } : {}),
            ...(membro.documentacao ? { documentacao: membro.documentacao } : {}),
        };
    }
    return {
        ...(definicao.documentacao ? { documentacao: definicao.documentacao } : {}),
        membros,
    };
}

/**
 * Conteúdo de `definicoes-modulos.json`: assinaturas e documentação dos módulos embutidos,
 * sem detalhes da realização (funções C), com módulos em ordem alfabética.
 */
export function gerarDefinicoesModulosJson(): string {
    const modulos: { [nome: string]: unknown } = {};
    for (const nome of Object.keys(definicoesModulos).sort()) {
        modulos[nome] = publicarModulo(definicoesModulos[nome]);
    }
    const conteudo = {
        versaoFormato: VERSAO_FORMATO_DEFINICOES_MODULOS,
        realizacao: 'llvm',
        modulos,
    };
    return JSON.stringify(conteudo, null, 4) + '\n';
}
