import llvm from '@designliquido/llvm-bindings';
import {
    Chamada,
    Classe,
    Const,
    Declaracao,
    FuncaoDeclaracao,
    ImportarComoConstruto,
    Var,
    Variavel,
} from '@designliquido/delegua';

import type { CompiladorLLVM } from './compilador-llvm';
import { ErroCompilador } from './erros/erro-compilador';
import { VariavelEscopo } from './variavel-escopo';
import { declaradoComoVetorSemElemento } from './vetores/vetores-sem-elemento';
import { tipoEhVetor, tipoElementoVetor } from './ajudantes';

/**
 * Variáveis e constantes de nível superior como globais LLVM (Fase 1 de
 * planos/PLANO-BIBLIOTECAS.md). Implementado como mixin de CompiladorLLVM.
 *
 * As funções e os métodos são compilados antes do ponto de entrada; para que enxerguem uma
 * variável de nível superior, cada uma ganha um global (ligação interna, valor inicial nulo)
 * registrado no escopo antes deles. O ponto de entrada compila a declaração como sempre (numa
 * alloca) e depois troca a alloca pelo global (vincularGlobalNivelSuperior), de modo que
 * ponto de entrada, funções e métodos usem o mesmo armazenamento.
 */

const TIPOS_ESCALARES = new Set(['inteiro', 'número', 'numero', 'lógico', 'logico', 'longo', 'real', 'decimal']);

/** Tipo Delégua com que visitarDeclaracaoVar/Const vão criar a variável (mesmas regras). */
function tipoVariavelNivelSuperior(
    compilador: CompiladorLLVM,
    declaracao: Var | Const,
    nomesClasses: Set<string>
): string {
    const inicializador: any = declaracao.inicializador;
    // Instanciação de classe: o avaliador às vezes deixa `qualquer`.
    if (inicializador?.constructor === Chamada && inicializador.entidadeChamada?.constructor === Variavel) {
        const nomeChamado = (inicializador.entidadeChamada as Variavel).simbolo?.lexema;
        if (nomeChamado && nomesClasses.has(nomeChamado) && (!declaracao.tipo || declaracao.tipo === 'qualquer')) {
            return nomeChamado;
        }
    }
    let tipo = declaracao.tipo === 'nulo' ? 'qualquer' : declaracao.tipo;
    // Mesma regra de visitarDeclaracaoVar: tipo só inferido e inicializador `qualquer`.
    if (
        declaracao instanceof Var &&
        !declaracao.tipoExplicito &&
        (tipo !== 'qualquer') &&
        inicializador &&
        compilador.resolverTipoConstruto(inicializador) === 'qualquer'
    ) {
        tipo = 'qualquer';
    }
    if (declaracao instanceof Const && !declaradoComoVetorSemElemento(declaracao)) {
        return tipo === 'qualquer'
            ? (compilador.resolverTipoConstruto(inicializador) ?? 'qualquer')
            : compilador.tipoVetorInferido(declaracao, tipo);
    }
    if (declaradoComoVetorSemElemento(declaracao)) return 'qualquer';
    if (tipo === 'qualquer') {
        const inferido = inicializador ? compilador.resolverTipoConstruto(inicializador) : undefined;
        if (inferido && inferido !== 'nulo') tipo = inferido;
    } else if (tipoEhVetor(tipo) && /^qualquer\b/.test(tipoElementoVetor(tipo) ?? '')) {
        const inferido = inicializador ? compilador.resolverTipoConstruto(inicializador) : undefined;
        const elemento = tipoEhVetor(inferido) ? tipoElementoVetor(inferido) : undefined;
        if (elemento && !/^qualquer\b/.test(elemento)) tipo = inferido;
    }
    return compilador.tipoVetorInferido(declaracao, tipo) || 'qualquer';
}

/** Tipo LLVM do armazenamento: escalares pelo valor; o resto (texto, objetos, vetores...) é ptr. */
function tipoArmazenamento(this: CompiladorLLVM, tipo: string): llvm.Type {
    return TIPOS_ESCALARES.has(tipo) ? this.obterTipoLlvm(tipo) : this.montador.getPtrTy();
}

/**
 * `var x = nomeDeFuncao`: apelido da função, sem global. Se uma função de mesmo nome é
 * declarada mais adiante (ex.: `var aleatorioGlobal = aleatorio` antes de
 * `funcao aleatorio() { retorna aleatorioGlobal() }`), o apelido é o que o nome significava
 * antes dela — a função embutida —, como na execução em ordem do interpretador.
 */
function registrarApelidoFuncao(
    this: CompiladorLLVM,
    declaracao: Var | Const,
    declaracoes: Declaracao[],
    indice: number
): boolean {
    const inicializador: any = declaracao.inicializador;
    if (inicializador?.constructor !== Variavel) return false;
    const nomeAlvo = (inicializador as Variavel).simbolo?.lexema;
    if (!nomeAlvo) return false;
    const declaradaDepois = declaracoes
        .slice(indice + 1)
        .some((d) => d instanceof FuncaoDeclaracao && d.simbolo?.lexema === nomeAlvo);
    let alvo: VariavelEscopo | undefined;
    if (declaradaDepois) {
        // Em arquivo importado com `tudo como m`, o nome vem qualificado (`m__aleatorio`); o que
        // ele significava antes da função era o nome sem o espaço de nomes.
        const nomeSemEspaco = /__(.+)$/.exec(nomeAlvo)?.[1];
        alvo =
            this.escopoAntesDasFuncoes.get(nomeAlvo) ??
            (nomeSemEspaco ? this.escopoAntesDasFuncoes.get(nomeSemEspaco) : undefined);
    } else {
        try {
            alvo = this.pilhaVariaveisEscopo.obterValor(nomeAlvo);
        } catch {
            alvo = undefined;
        }
    }
    if (!alvo || alvo.variavelLlvm?.constructor !== llvm.Function) return false;
    this.pilhaVariaveisEscopo.topoDaPilha().set(declaracao.simbolo.lexema, alvo);
    this.apelidosFuncao.add(declaracao);
    return true;
}

/**
 * Cria os globais das variáveis e constantes de nível superior e os registra no escopo atual
 * (o do programa), antes de compilar classes e funções.
 */
export function declararGlobaisNivelSuperior(this: CompiladorLLVM, declaracoes: Declaracao[]): void {
    const nomesClasses = new Set(
        declaracoes.filter((d) => d instanceof Classe).map((d) => (d as Classe).simbolo.lexema)
    );
    const escopo = this.pilhaVariaveisEscopo.topoDaPilha();
    for (const [indice, declaracao] of declaracoes.entries()) {
        if (!(declaracao instanceof Var) && !(declaracao instanceof Const)) continue;
        if ((declaracao.inicializador as any)?.constructor === ImportarComoConstruto) continue;
        if (registrarApelidoFuncao.call(this, declaracao, declaracoes, indice)) continue;

        const nome = declaracao.simbolo.lexema;
        const tipo = tipoVariavelNivelSuperior(this, declaracao, nomesClasses);
        const tipoLlvm = tipoArmazenamento.call(this, tipo);
        const global = new llvm.GlobalVariable(
            this.modulo,
            tipoLlvm,
            false,
            llvm.GlobalValue.LinkageTypes.InternalLinkage,
            llvm.Constant.getNullValue(tipoLlvm),
            `global_${nome}`
        );
        this.globaisNivelSuperior.set(declaracao, global);
        this.globaisArc.add(global);
        this.tiposGlobais.set(global, tipo);
        escopo.set(nome, new VariavelEscopo(global, declaracao, tipo, declaracao instanceof Const));
    }
}

/**
 * Antes de o ponto de entrada compilar uma declaração de nível superior: o slot que a declaração
 * pedir para si (criarAllocaNoBlocoEntrada com o nome da variável) será o global.
 */
export function prepararGlobalNivelSuperior(this: CompiladorLLVM, declaracao: Var | Const): void {
    const global = this.globaisNivelSuperior.get(declaracao);
    this.globalEmDeclaracao = global ? { nome: declaracao.simbolo.lexema, global } : null;
}

/**
 * Chamado por criarAllocaNoBlocoEntrada: devolve o global se o slot pedido é o da variável de
 * nível superior em declaração, com o mesmo tipo LLVM; senão undefined (alloca comum).
 */
export function slotGlobalEmDeclaracao(
    this: CompiladorLLVM,
    tipo: llvm.Type,
    nome: string
): llvm.GlobalVariable | undefined {
    const emDeclaracao = this.globalEmDeclaracao;
    if (!emDeclaracao || emDeclaracao.nome !== nome) return undefined;
    // Só o ponto de entrada usa a variável: fica local (alloca), como antes, e o otimizador
    // pode mantê-la em registrador.
    if (!this.globaisUsados.has(emDeclaracao.global)) {
        this.globalEmDeclaracao = null;
        descartarGlobal.call(this, emDeclaracao.global);
        return undefined;
    }
    if (!this.tiposLlvmIguais(tipo, emDeclaracao.global.getValueType())) return undefined;
    this.globalEmDeclaracao = null;
    return emDeclaracao.global;
}

function descartarGlobal(this: CompiladorLLVM, global: llvm.GlobalVariable): void {
    this.globaisArc.delete(global);
    this.tiposGlobais.delete(global);
    try {
        global.eraseFromParent();
    } catch {
        /* sem usos e com ligação interna: o otimizador o remove */
    }
}

/**
 * Depois de o ponto de entrada compilar a declaração: se ela não usou o global (tipo diferente
 * do previsto, ou valor guardado direto no escopo) e alguma função ou método o usa, grava o
 * valor nele ou acusa o erro.
 */
export function concluirGlobalNivelSuperior(this: CompiladorLLVM, declaracao: Var | Const): void {
    const pendente = this.globalEmDeclaracao;
    this.globalEmDeclaracao = null;
    if (!pendente) return;
    const { nome, global } = pendente;
    const variavel = this.pilhaVariaveisEscopo.topoDaPilha().get(nome);
    if (!this.globaisUsados.has(global)) {
        // Ninguém fora do ponto de entrada usa (e a declaração não pediu slot com esse nome).
        descartarGlobal.call(this, global);
        return;
    }
    const valor = variavel?.variavelLlvm;
    const construtor = valor?.constructor;
    const ehSlot = construtor === llvm.AllocaInst || construtor === llvm.GetElementPtrInst;
    if (valor && !ehSlot && this.tiposLlvmIguais(valor.getType(), global.getValueType())) {
        this.montador.CreateStore(valor, global);
        return;
    }
    const erro = new ErroCompilador(
        `Variável de nível superior '${nome}' é usada em funções, mas seu tipo não pôde ser determinado antes ` +
            `de compilá-las. Declare o tipo (ex.: \`var ${nome}: texto = ...\`).`
    );
    erro.linha = declaracao.linha;
    throw erro;
}

/** Registra que uma função ou método leu ou alterou o global (ver concluirGlobalNivelSuperior). */
export function registrarUsoGlobal(this: CompiladorLLVM, variavel: VariavelEscopo | undefined): void {
    const valor = variavel?.variavelLlvm;
    if (this.compilandoPontoEntrada) return;
    if (valor && valor.constructor === llvm.GlobalVariable && this.globaisArc.has(valor)) {
        this.globaisUsados.add(valor);
    }
}

/**
 * Fim normal do ponto de entrada: solta as referências guardadas nos globais gerenciados, como
 * as variáveis locais de qualquer função (a contagem de vazamentos do ARC conta o que sobrar).
 */
export function liberarGlobaisNivelSuperior(this: CompiladorLLVM): void {
    const ptr = this.montador.getPtrTy();
    const nulo = llvm.Constant.getNullValue(ptr) as unknown as llvm.Value;
    for (const [global, tipo] of this.tiposGlobais) {
        if (global.getValueType()?.constructor !== llvm.PointerType || !this.tipoGerenciadoArc(tipo)) continue;
        this.emitirArcLiberar(this.montador.CreateLoad(ptr, global, 'global_fim'));
        this.montador.CreateStore(nulo, global);
    }
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module './compilador-llvm' {
    interface CompiladorLLVM {
        declararGlobaisNivelSuperior: typeof declararGlobaisNivelSuperior;
        concluirGlobalNivelSuperior: typeof concluirGlobalNivelSuperior;
        liberarGlobaisNivelSuperior: typeof liberarGlobaisNivelSuperior;
        prepararGlobalNivelSuperior: typeof prepararGlobalNivelSuperior;
        registrarUsoGlobal: typeof registrarUsoGlobal;
        slotGlobalEmDeclaracao: typeof slotGlobalEmDeclaracao;
    }
}

export const membrosGlobais = {
    declararGlobaisNivelSuperior,
    concluirGlobalNivelSuperior,
    liberarGlobaisNivelSuperior,
    prepararGlobalNivelSuperior,
    registrarUsoGlobal,
    slotGlobalEmDeclaracao,
};
