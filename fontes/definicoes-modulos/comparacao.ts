/**
 * Comparação entre as definições de módulos publicadas por duas realizações
 * (`definicoes-modulos.json` do llvm e do node), que devem ter interfaces idênticas.
 */

interface ArgumentoPublicado {
    nome: string;
    tipo: string;
}

interface MembroPublicado {
    argumentos: ArgumentoPublicado[];
    tipoRetorno: string;
    ehValor?: boolean;
}

interface DefinicoesPublicadas {
    modulos: { [nome: string]: { membros: { [nome: string]: MembroPublicado } } };
}

export interface ResultadoComparacaoRealizacoes {
    /** Módulos que só a primeira realização tem. */
    modulosSoPrimeira: string[];
    /** Módulos que só a segunda realização tem. */
    modulosSoSegunda: string[];
    /**
     * Divergências em módulos que as duas têm, uma por linha:
     * `modulo: só <a>: m1, m2`, `modulo: só <b>: m3` e `modulo.membro: <a> (...): t ≠ <b> (...): t`.
     */
    divergencias: string[];
}

/** Assinatura comparável de um membro: nomes e tipos dos argumentos, retorno, e se é valor. */
export function assinaturaMembro(membro: MembroPublicado): string {
    const argumentos = membro.argumentos.map((argumento) => `${argumento.nome}: ${argumento.tipo}`).join(', ');
    return `(${argumentos}): ${membro.tipoRetorno}${membro.ehValor ? ' [valor]' : ''}`;
}

/**
 * Compara duas realizações. Documentação não é comparada, só assinaturas.
 * @param nomePrimeira Nome da primeira realização (ex.: `llvm`), usado nas mensagens.
 * @param nomeSegunda Nome da segunda realização (ex.: `node`).
 */
export function compararRealizacoes(
    nomePrimeira: string,
    primeira: DefinicoesPublicadas,
    nomeSegunda: string,
    segunda: DefinicoesPublicadas
): ResultadoComparacaoRealizacoes {
    const modulosA = primeira.modulos;
    const modulosB = segunda.modulos;
    const divergencias: string[] = [];

    const comuns = Object.keys(modulosA).filter((nome) => nome in modulosB).sort();
    for (const modulo of comuns) {
        const membrosA = modulosA[modulo].membros;
        const membrosB = modulosB[modulo].membros;
        const soA = Object.keys(membrosA).filter((nome) => !(nome in membrosB)).sort();
        const soB = Object.keys(membrosB).filter((nome) => !(nome in membrosA)).sort();
        if (soA.length) {
            divergencias.push(`${modulo}: só ${nomePrimeira}: ${soA.join(', ')}`);
        }
        if (soB.length) {
            divergencias.push(`${modulo}: só ${nomeSegunda}: ${soB.join(', ')}`);
        }
        for (const membro of Object.keys(membrosA).filter((nome) => nome in membrosB).sort()) {
            const assinaturaA = assinaturaMembro(membrosA[membro]);
            const assinaturaB = assinaturaMembro(membrosB[membro]);
            if (assinaturaA !== assinaturaB) {
                divergencias.push(`${modulo}.${membro}: ${nomePrimeira} ${assinaturaA} ≠ ${nomeSegunda} ${assinaturaB}`);
            }
        }
    }

    return {
        modulosSoPrimeira: Object.keys(modulosA).filter((nome) => !(nome in modulosB)).sort(),
        modulosSoSegunda: Object.keys(modulosB).filter((nome) => !(nome in modulosA)).sort(),
        divergencias,
    };
}
