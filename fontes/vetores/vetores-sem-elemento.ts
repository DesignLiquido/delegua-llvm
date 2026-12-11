import {
    Atribuir,
    Const,
    DefinirValor,
    FuncaoConstruto,
    Retorna,
    Var,
    Variavel,
    Vetor,
} from '@designliquido/delegua';

/**
 * `vetor` sem tipo de elemento (`var itens: vetor`, `funcao f(v: vetor): vetor`, campo
 * `itens: vetor`): a disposição dos elementos só se conhece em tempo de execução (um vetor de
 * números guarda doubles; um de textos, ponteiros). É o que `qualquer` já faz, então a declaração
 * passa a ser `qualquer`, e os acessos e métodos são escolhidos pela etiqueta.
 *
 * Os literais que iniciam ou são atribuídos a essas declarações viram vetores de `qualquer`,
 * para que aceitem elementos de tipos diferentes (`var v: vetor = [1]`, `v.adicionar("a")`).
 */
const SEM_ELEMENTO = 'vetor';

/** Declarações `Var`/`Const` anotadas como `vetor`: o tipo não é inferido do inicializador. */
const declaracoesSemElemento = new WeakSet<object>();

export function declaradoComoVetorSemElemento(declaracao: unknown): boolean {
    return !!declaracao && typeof declaracao === 'object' && declaracoesSemElemento.has(declaracao);
}

function literalDeQualquer(construto: unknown): void {
    if (construto instanceof Vetor) construto.tipo = 'qualquer[]';
}

function percorrer(raiz: unknown, visitar: (no: any) => boolean | void): void {
    const visitados = new WeakSet<object>();
    const pendentes: unknown[] = [raiz];
    while (pendentes.length > 0) {
        const atual = pendentes.pop();
        if (!atual || typeof atual !== 'object' || visitados.has(atual)) continue;
        visitados.add(atual);
        if (!Array.isArray(atual) && visitar(atual) === false) continue;
        for (const valor of Object.values(atual)) {
            if (valor && typeof valor === 'object') pendentes.push(valor);
        }
    }
}

export function normalizarVetoresSemElemento(raiz: unknown): void {
    // Nomes de variáveis, parâmetros e campos declarados como `vetor`. A marcação dos literais
    // pelo nome pode sobrar em variáveis homônimas de outro tipo, mas então o tipo do destino
    // prevalece na geração de código (tiparLiteralVetor).
    const nomes = new Set<string>();

    percorrer(raiz, (no) => {
        if (no instanceof Var || no instanceof Const) {
            if (no.tipo !== SEM_ELEMENTO) return;
            if (no.tipoExplicito) {
                no.tipo = 'qualquer';
                declaracoesSemElemento.add(no);
                nomes.add(no.simbolo.lexema);
                literalDeQualquer(no.inicializador);
            } else if (!(no.inicializador instanceof Vetor)) {
                no.tipo = 'qualquer';
            }
        } else if (no instanceof FuncaoConstruto) {
            for (const parametro of no.parametros ?? []) {
                if (parametro.tipoDado !== SEM_ELEMENTO) continue;
                parametro.tipoDado = undefined;
                nomes.add(parametro.nome.lexema);
                literalDeQualquer(parametro.valorPadrao);
            }
            if (no.tipo === SEM_ELEMENTO) {
                no.tipo = 'qualquer';
                percorrer(no.corpo, (interno) => {
                    if (interno instanceof FuncaoConstruto) return false;
                    if (interno instanceof Retorna) literalDeQualquer(interno.valor);
                });
            }
        } else if (no.constructor?.name === 'PropriedadeClasse' && no.tipo === SEM_ELEMENTO) {
            no.tipo = 'qualquer';
            nomes.add(no.nome.lexema);
            literalDeQualquer(no.valorInicial);
        }
    });

    percorrer(raiz, (no) => {
        if (no instanceof Atribuir && no.alvo instanceof Variavel && nomes.has(no.alvo.simbolo?.lexema)) {
            if (!no.indice) literalDeQualquer(no.valor);
        } else if (no instanceof DefinirValor && nomes.has(no.nome?.lexema)) {
            literalDeQualquer(no.valor);
        }
    });
}
