import { Classe, FuncaoConstruto, Super, Vetor } from '@designliquido/delegua';
import { lerMetadadosClasse, lerMetadadosMetodo } from '@designliquido/delegua/ffi';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { EntradaFuncaoModulo } from '../interfaces/entrada-funcao-modulo';
import { ErroCompilador } from '../erros/erro-compilador';
import { tipoEhVetor } from '../ajudantes';
import { CompiladorLLVM } from '../compilador-llvm';

/**
 * Declaração de classes: estrutura, métodos, construtor, herança e `super`.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarDeclaracaoClasse(this: CompiladorLLVM, declaracao: Classe): Promise<any> {
    const nomeClasse = declaracao.simbolo.lexema;
    // Classe estrangeira com @definicao: emite `declare` via getOrInsertFunction
    // e registra no mapaModulos para despacho sem ponteiro self.
    if (declaracao.estrangeira) {
        // Campos: a classe estrangeira também descreve uma estrutura C (ver ffi/compilacao-ffi.ts).
        if (declaracao.propriedades?.length) {
            this.registrarEstruturaEstrangeira(declaracao);
            this.classesEstrangeiras.add(nomeClasse);
            if (!this.mapaModulos.has(nomeClasse)) this.mapaModulos.set(nomeClasse, new Map());
        }
        const meta = lerMetadadosClasse(declaracao.decoradores);
        if (meta) {
            // biblioteca="nativo": os símbolos vêm das fontes C do próprio pacote
            // ("nativo.fontes" no pacoteca.jsonc), compiladas junto com o programa —
            // não há biblioteca do sistema para ligar.
            if (meta.biblioteca !== CompiladorLLVM.BIBLIOTECA_NATIVA_PACOTE) {
                this.bibliotecasEstrangeiras.add(meta.biblioteca);
            }
            this.classesEstrangeiras.add(nomeClasse);
            const funcoes = new Map<string, EntradaFuncaoModulo>();
            for (const metodo of declaracao.metodos) {
                const nomeMetodo = metodo.simbolo.lexema;
                const metaMetodo = lerMetadadosMetodo(metodo.decoradores, nomeMetodo, meta.prefixo);
                const tiposParams = (metodo.funcao?.parametros ?? []).map(p => p.tipoDado ?? 'vazio');
                const tipoRetorno = metodo.tipo ?? 'vazio';
                const tiposLlvm = tiposParams.map(t => this.tipoFFIParaLlvm(t));
                const tipoRetornoLlvm = this.tipoFFIParaLlvm(tipoRetorno);
                const tipoFuncao = llvm.FunctionType.get(tipoRetornoLlvm, tiposLlvm, false);
                const callee = this.modulo.getOrInsertFunction(metaMetodo.simbolo, tipoFuncao);
                funcoes.set(nomeMetodo, { callee, tiposParametros: tiposParams, tipoRetorno });
            }
            this.mapaModulos.set(nomeClasse, funcoes);
            this.metodosClasse.set(nomeClasse, new Map(
                [...funcoes.entries()].map(([nome, e]) => [nome, e.tipoRetorno === 'byte' ? 'inteiro' : e.tipoRetorno])
            ));
        }
        return;
    }

    // Detecta superclasse (primeira entrada em superClasses, se existir).
    const superClasseRef = declaracao.superClasses?.[0] as { simbolo?: { lexema?: string }; tipo?: string };
    const nomeSuperClasse: string | null = superClasseRef?.simbolo?.lexema ?? superClasseRef?.tipo ?? null;
    const temSuperClasseRegistrada = !!nomeSuperClasse && this.indicesPropriedades.has(nomeSuperClasse);

    this.idClasse.set(nomeClasse, this.proximoIdClasse++);
    this.interfacesDaClasse.set(nomeClasse, (declaracao.implementa ?? []).map((simbolo) => simbolo.lexema));

    // 1. Coletar tipos LLVM das propriedades e construir o struct.
    //    Com herança plana: campos do pai vêm primeiro, depois os próprios.
    const tiposPropsLlvm: llvm.Type[] = [];
    const mapaIndices: Map<string, number> = new Map();
    const mapaTipos: Map<string, string> = new Map();

    if (temSuperClasseRegistrada) {
        const indicesPai = this.indicesPropriedades.get(nomeSuperClasse);
        const tiposPai = this.tiposPropriedades.get(nomeSuperClasse);
        // Ordena pelo índice para garantir a ordem original dos campos.
        const camposPai = [...indicesPai.entries()].sort((a, b) => a[1] - b[1]);
        for (const [nomeCampo] of camposPai) {
            const tipoCampo = tiposPai.get(nomeCampo);
            tiposPropsLlvm.push(this.obterTipoLlvm(tipoCampo));
            mapaIndices.set(nomeCampo, tiposPropsLlvm.length - 1);
            mapaTipos.set(nomeCampo, tipoCampo);
        }
    } else {
        // Classe raiz (sem superclasse registrada): reserva o campo 0 oculto com o id de
        // identidade em tempo de execução (usado por eInstanciaDe). Subclasses herdam este
        // campo automaticamente pelo laço de cópia de campos do pai, acima.
        tiposPropsLlvm.push(this.obterTipoLlvm('inteiro'));
        mapaIndices.set('__tipoId', tiposPropsLlvm.length - 1);
        mapaTipos.set('__tipoId', 'inteiro');
    }

    // Campos @fraco (referência fraca, Fase 4.2): herdados da superclasse + próprios.
    const camposFracos = new Set<string>(
        temSuperClasseRegistrada ? this.camposFracosArc.get(nomeSuperClasse) ?? [] : []
    );
    for (const propriedade of declaracao.propriedades) {
        const tipoProp = propriedade.tipo || 'número';
        tiposPropsLlvm.push(this.obterTipoLlvm(tipoProp));
        mapaIndices.set(propriedade.nome.lexema, tiposPropsLlvm.length - 1);
        mapaTipos.set(propriedade.nome.lexema, tipoProp);
        const decoradorFraco = (propriedade.decoradores ?? []).find(
            (decorador) => decorador?.nome === '@fraco' || decorador?.nome === 'fraco'
        );
        if (decoradorFraco) {
            if (!this.tipoGerenciadoArc(tipoProp) || tipoProp === 'texto') {
                const erroFraco = new ErroCompilador(
                    `@fraco só se aplica a campos que referenciam objetos, vetores ou dicionários; '${propriedade.nome.lexema}' é '${tipoProp}'.`
                );
                erroFraco.linha = decoradorFraco.linha ?? propriedade.nome.linha;
                throw erroFraco;
            }
            camposFracos.add(propriedade.nome.lexema);
        }
    }
    this.camposFracosArc.set(nomeClasse, camposFracos);

    const tipoStruct = llvm.StructType.create(this.contexto, nomeClasse);
    tipoStruct.setBody(tiposPropsLlvm);

    this.registroClasses.set(nomeClasse, tipoStruct);
    this.indicesPropriedades.set(nomeClasse, mapaIndices);
    this.tiposPropriedades.set(nomeClasse, mapaTipos);

    if (!this.classesComMarcadorTipo.has(nomeClasse)) {
        const tipoFuncaoMarcador = llvm.FunctionType.get(
            llvm.Type.getVoidTy(this.contexto),
            [llvm.PointerType.get(this.contexto, 0)],
            false
        );
        llvm.Function.Create(
            tipoFuncaoMarcador,
            llvm.Function.LinkageTypes.ExternalLinkage,
            `__delegua_tipo_${nomeClasse}`,
            this.modulo
        );
        this.classesComMarcadorTipo.add(nomeClasse);
    }

    // 2. Compilar cada método como função LLVM com %NomeClasse* como primeiro parâmetro
    const tipoSelf = llvm.PointerType.get(this.contexto, 0);
    if (!this.metodosClasse.has(nomeClasse)) {
        this.metodosClasse.set(nomeClasse, new Map());
    }
    if (!this.parametrosMetodosClasse.has(nomeClasse)) {
        this.parametrosMetodosClasse.set(nomeClasse, new Map());
    }

    // Passo 2a: pré-declarar todas as funções antes de compilar qualquer corpo,
    // permitindo referências cruzadas entre métodos da mesma classe.
    const funcoesMetodos = new Map<string, llvm.Function>();
    for (const metodo of declaracao.metodos) {
        const ehConstrutor = metodo.simbolo.lexema === 'construtor';
        const nomeFuncaoLlvm = `${nomeClasse}_${metodo.simbolo.lexema}`;

        const tiposParametros: llvm.Type[] = [tipoSelf];
        for (const parametro of metodo.funcao.parametros) {
            // Vetores são sempre passados por ponteiro (ptr), nunca por valor (%Vetor).
            tiposParametros.push(
                tipoEhVetor(parametro.tipoDado)
                    ? llvm.PointerType.get(this.contexto, 0)
                    : this.obterTipoLlvm(parametro.tipoDado)
            );
        }

        const tipoRetornoStr: string = this.tipoRetornoMetodo(metodo.funcao, ehConstrutor);
        // 'vazio' → void; 'nulo' e 'qualquer' → ptr (null pointer / opaque any).
        const tipoRetorno =
            tipoRetornoStr === 'vazio'
                ? llvm.Type.getVoidTy(this.contexto)
                : this.obterTipoLlvm(tipoRetornoStr);

        const tipoFuncao = llvm.FunctionType.get(tipoRetorno, tiposParametros, false);
        const objetoLlvmFuncaoPre = llvm.Function.Create(
            tipoFuncao,
            llvm.Function.LinkageTypes.ExternalLinkage,
            nomeFuncaoLlvm,
            this.modulo
        );
        funcoesMetodos.set(metodo.simbolo.lexema, objetoLlvmFuncaoPre);
        this.registrarFuncaoDeleguaArc(objetoLlvmFuncaoPre, nomeFuncaoLlvm, tipoRetornoStr);

        this.metodosClasse.get(nomeClasse).set(metodo.simbolo.lexema, tipoRetornoStr);
        this.parametrosMetodosClasse.get(nomeClasse).set(metodo.simbolo.lexema, metodo.funcao.parametros);
    }

    // Passo 2b: compilar os corpos usando as funções já declaradas.
    for (const metodo of declaracao.metodos) {
        const ehConstrutor = metodo.simbolo.lexema === 'construtor';
        const objetoLlvmFuncao = funcoesMetodos.get(metodo.simbolo.lexema);

        const tipoRetornoStr: string = this.tipoRetornoMetodo(metodo.funcao, ehConstrutor);

        // Escopo do método: arg 0 = %self (isto), restantes = parâmetros
        const mapaVariaveis: Map<string, VariavelEscopo> = new Map();
        const selfArg = objetoLlvmFuncao.getArg(0);
        mapaVariaveis.set('isto', new VariavelEscopo(selfArg, undefined, nomeClasse));

        for (const [indice, parametro] of metodo.funcao.parametros.entries()) {
            const argLlvm = objetoLlvmFuncao.getArg(indice + 1);
            // Parâmetro sem tipo é `qualquer` (ptr*, valor etiquetado).
            mapaVariaveis.set(parametro.nome.lexema, VariavelEscopo.deParametro(argLlvm, parametro));
        }

        this.pilhaVariaveisEscopo.empilhar(mapaVariaveis);
        this.pilhaIsto.push(selfArg);
        const tipoRetornoAnteriorMetodo = this.tipoRetornoFuncaoAtual;
        this.tipoRetornoFuncaoAtual = tipoRetornoStr;
        const linhaMetodo = (metodo.simbolo as any).linha ?? 0;
        const hashMetodo = (metodo.simbolo as any).hashArquivo as number | undefined;
        this.criarSubprogramaDebug(objetoLlvmFuncao, metodo.simbolo.lexema, linhaMetodo, this.obterArquivoDebugParaHash(hashMetodo));
        // Prepara parâmetros do método para debug info; arg 0 é 'isto' (self).
        const parametrosDebugMetodo = this.construtorDebug
            ? [
                  {
                      arg: selfArg,
                      nome: 'isto',
                      tipo: nomeClasse,
                      argNo: 1,
                      linha: linhaMetodo,
                  },
                  ...metodo.funcao.parametros.map((parametro, indice) => ({
                      arg: objetoLlvmFuncao.getArg(indice + 1),
                      nome: parametro.nome.lexema,
                      tipo: parametro.tipoDado ?? 'qualquer',
                      argNo: indice + 2,
                      linha: linhaMetodo,
                  })),
              ]
            : undefined;
        await this.visitarCorpoFuncao(metodo.funcao, objetoLlvmFuncao, parametrosDebugMetodo);
        this.finalizarSubprogramaDebug();
        const blocoAtualMetodo = this.montador.GetInsertBlock();
        if (blocoAtualMetodo && !blocoAtualMetodo.getTerminator()) {
            if (tipoRetornoStr === 'vazio') {
                this.registrarRetornoArc(this.montador.CreateRetVoid());
            } else if (tipoRetornoStr === 'nulo' || tipoRetornoStr === 'qualquer') {
                this.registrarRetornoArc(
                    this.montador.CreateRet(llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value)
                );
            } else {
                this.montador.CreateUnreachable();
            }
        }
        this.encerrarQuadroArc();
        this.tipoRetornoFuncaoAtual = tipoRetornoAnteriorMetodo;
        this.pilhaIsto.pop();
        this.pilhaVariaveisEscopo.removerUltimo();
    }

    // Registra relação de herança e copia métodos herdados não sobrescritos.
    if (nomeSuperClasse) {
        this.superClasses.set(nomeClasse, nomeSuperClasse);

        const metodosPai = this.metodosClasse.get(nomeSuperClasse);
        if (metodosPai) {
            const nomesPropriosFilho = new Set(declaracao.metodos.map((m) => m.simbolo.lexema));
            for (const [nomeMetodo, tipoRetorno] of metodosPai.entries()) {
                if (!nomesPropriosFilho.has(nomeMetodo) && nomeMetodo !== 'construtor') {
                    this.metodosClasse.get(nomeClasse).set(nomeMetodo, tipoRetorno);
                }
            }
        }
    }

    return Promise.resolve();
}

/**
 * Tipo de retorno de um método. Sem tipo declarado, o avaliador às vezes informa `vazio` mesmo
 * com `retorna valor` no corpo: o método devolve então `qualquer` (valor etiquetado).
 */
export function tipoRetornoMetodo(this: CompiladorLLVM, funcao: FuncaoConstruto, ehConstrutor: boolean): string {
    if (ehConstrutor) return 'vazio';
    const tipo = funcao.tipo ?? this.inferirTipoRetornoCorpo(funcao.corpo);
    if (tipo === 'vazio' && this.inferirTipoRetornoCorpo(funcao.corpo) !== 'vazio') return 'qualquer';
    if (tipo === 'nulo' && !funcao.tipoExplicito) return 'qualquer';
    return tipo;
}

export async function compilarExpressaoSuper(this: CompiladorLLVM, expressao: Super): Promise<any> {
    // `super` retorna o ponteiro `isto` atual, mas tipado como a superclasse.
    // Isso permite que `super.metodo()` despache para `SuperClasse_metodo`.
    let istoEscopo: VariavelEscopo;
    try {
        istoEscopo = this.pilhaVariaveisEscopo.obterValor('isto');
    } catch {
        return Promise.resolve(null);
    }
    if (!istoEscopo) return Promise.resolve(null);

    // O nome da superclasse pode vir do nó AST (superclasse) ou do mapa de herança.
    const nomeSuperClasse: string = expressao.superclasse ?? this.superClasses.get(istoEscopo.tipo) ?? null;

    if (!nomeSuperClasse) return Promise.resolve(istoEscopo);

    return Promise.resolve(new VariavelEscopo(istoEscopo.variavelLlvm, undefined, nomeSuperClasse));
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoClasse: typeof compilarDeclaracaoClasse;
        visitarDeclaracaoClasse: typeof compilarDeclaracaoClasse;
        tipoRetornoMetodo: typeof tipoRetornoMetodo;
        compilarExpressaoSuper: typeof compilarExpressaoSuper;
        visitarExpressaoSuper: typeof compilarExpressaoSuper;
    }
}

export const membrosDeclaracoesClasses = {
    compilarDeclaracaoClasse,
    visitarDeclaracaoClasse: compilarDeclaracaoClasse,
    tipoRetornoMetodo,
    compilarExpressaoSuper,
    visitarExpressaoSuper: compilarExpressaoSuper,
};
