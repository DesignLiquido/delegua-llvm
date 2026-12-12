import { Binario, FuncaoConstruto, FuncaoDeclaracao, Literal, Para, Retorna, Vetor, Declaracao } from '@designliquido/delegua';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { ErroCompilador } from '../erros/erro-compilador';
import { anotadoComoTexto, tipoEhVetor, tipoEhPonteiro } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Definição de funções: protótipo, corpo, inferência do tipo de retorno, `retorna` e funções anônimas.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarDeclaracaoDefinicaoFuncao(this: CompiladorLLVM, declaracao: FuncaoDeclaracao): Promise<void> {
    // Função nomeada dentro de outra função (ou de um bloco): é um valor de função guardado
    // numa variável local, que pode capturar as variáveis de fora e chamar a si mesma.
    if (this.quadroArcAtual()) {
        const nome = declaracao.simbolo.lexema;
        const slot = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), nome, true);
        // No escopo antes do corpo: a função pode chamar a si mesma (pela célula capturada).
        this.pilhaVariaveisEscopo.topoDaPilha().set(nome, new VariavelEscopo(slot, undefined, 'qualquer'));
        this.armazenarVariavelArc(slot, await this.criarValorFuncaoAnonima(declaracao.funcao), 'qualquer');
        return;
    }

    const tipoRetorno = this.obterTipoLlvm(declaracao.funcao.tipo);
    // Cria a função e a registra no escopo (também permite recursão), a menos que o
    // protótipo já tenha sido declarado.
    const objetoLlvmFuncao = this.declararPrototipoFuncao(declaracao);

    // Metadados de depuração: cria DISubprogram para esta função.
    const linhaFuncao = (declaracao.simbolo as any).linha ?? 0;
    const hashFuncao = (declaracao.simbolo as any).hashArquivo as number | undefined;
    this.criarSubprogramaDebug(objetoLlvmFuncao, declaracao.simbolo.lexema, linhaFuncao, this.obterArquivoDebugParaHash(hashFuncao));

    const mapaVariaveis: Map<string, VariavelEscopo> = new Map<string, VariavelEscopo>();
    // Aqui temos que iterar de novo os parâmetros da função, dado que a
    // referência aos argumentos da função só estão disponíveis depois que o
    // objeto LLVM da função é criado.
    for (const [indice, parametro] of declaracao.funcao.parametros.entries()) {
        // Parâmetro sem tipo é `qualquer` (ptr*, valor etiquetado): todo uso deve concordar.
        const variavelEscopo = VariavelEscopo.deParametro(objetoLlvmFuncao.getArg(indice), parametro);
        mapaVariaveis.set(parametro.nome.lexema, variavelEscopo);
    }

    const tipoRetornoAnterior = this.tipoRetornoFuncaoAtual;
    this.tipoRetornoFuncaoAtual = declaracao.funcao.tipo ?? null;

    // Prepara parâmetros para emissão de debug info dentro do corpo da função.
    const parametrosDebugFuncao = this.construtorDebug
        ? declaracao.funcao.parametros.map((parametro, indice) => ({
              arg: objetoLlvmFuncao.getArg(indice),
              nome: parametro.nome.lexema,
              tipo: parametro.tipoDado ?? 'qualquer',
              argNo: indice + 1,
              linha: linhaFuncao,
          }))
        : undefined;
    this.pilhaVariaveisEscopo.empilhar(mapaVariaveis);
    await this.visitarCorpoFuncao(declaracao.funcao, objetoLlvmFuncao, parametrosDebugFuncao);
    this.pilhaVariaveisEscopo.removerUltimo();

    // Função que termina sem `retorna` (ex.: procedimento sem tipo de retorno): o último
    // bloco precisa de um terminador. Devolve o valor nulo do tipo de retorno (0, 0.0,
    // nulo, vetor vazio), como uma função Delégua sem retorno explícito.
    const blocoFinal = this.montador.GetInsertBlock();
    if (blocoFinal && !blocoFinal.getTerminator()) {
        if (tipoRetorno.isVoidTy()) {
            this.registrarRetornoArc(this.montador.CreateRetVoid());
        } else {
            this.registrarRetornoArc(
                this.montador.CreateRet(llvm.Constant.getNullValue(tipoRetorno) as unknown as llvm.Value)
            );
        }
    }
    this.encerrarQuadroArc();

    this.finalizarSubprogramaDebug();
    this.tipoRetornoFuncaoAtual = tipoRetornoAnterior;
}

/**
 * Cria a função LLVM (só a assinatura) e a registra no escopo atual. O compilador declara
 * assim todas as funções do nível superior antes de compilar classes e corpos, para que
 * métodos e funções chamem funções declaradas mais adiante no código (ou em outro arquivo).
 */
export function declararPrototipoFuncao(this: CompiladorLLVM, declaracao: FuncaoDeclaracao): llvm.Function {
    const existente = this.prototiposFuncoes.get(declaracao);
    if (existente) return existente;

    const tipoRetorno = this.obterTipoLlvm(declaracao.funcao.tipo);
    const tiposParametros: llvm.Type[] = [];
    for (const parametro of declaracao.funcao.parametros) {
        // Vetores são passados por ponteiro (ptr para o %Vetor), como nos métodos de classe;
        // quem chama já passa o ponteiro.
        const tipoParametroLlvm = tipoEhVetor(parametro.tipoDado)
            ? this.montador.getPtrTy()
            : this.obterTipoLlvm(parametro.tipoDado);
        tiposParametros.push(tipoParametroLlvm);
    }

    const objetoLlvmFuncao = llvm.Function.Create(
        llvm.FunctionType.get(tipoRetorno, tiposParametros, false),
        llvm.Function.LinkageTypes.ExternalLinkage,
        declaracao.simbolo.lexema,
        this.modulo
    );
    this.registrarFuncaoDeleguaArc(objetoLlvmFuncao, declaracao.simbolo.lexema, declaracao.funcao.tipo);
    // Atributos de otimização para funções do usuário.
    objetoLlvmFuncao.addFnAttr(llvm.Attribute.get(this.contexto, llvm.Attribute.AttrKind.NoUnwind));

    this.pilhaVariaveisEscopo
        .topoDaPilha()
        .set(declaracao.simbolo.lexema, new VariavelEscopo(objetoLlvmFuncao, declaracao));
    this.prototiposFuncoes.set(declaracao, objetoLlvmFuncao);
    return objetoLlvmFuncao;
}

export async function compilarCorpoFuncao(
    this: CompiladorLLVM,
    funcaoConstruto: FuncaoConstruto,
    objetoLlvmFuncao: llvm.Function,
    parametrosDebug?: Array<{ arg: llvm.Value; nome: string; tipo: string; argNo: number; linha: number }>
) {
    const blocoEscopo = llvm.BasicBlock.Create(this.contexto, 'entry', objetoLlvmFuncao);
    this.montador.SetInsertPoint(blocoEscopo);
    this.iniciarQuadroArc();
    this.quadroArcAtual().retornoTexto =
        funcaoConstruto.tipoExplicito && anotadoComoTexto(funcaoConstruto.tipo, funcaoConstruto);
    // Emite alloca + store + llvm.dbg.declare para cada parâmetro formal.
    // A alloca substitui a referência direta ao argumento LLVM no escopo de variáveis,
    // permitindo ao LLDB/CodeLLDB inspecionar parâmetros nas janelas de variáveis e watch.
    if (parametrosDebug && this.construtorDebug) {
        const escopo = this.pilhaVariaveisEscopo.topoDaPilha();
        for (const param of parametrosDebug) {
            // Tipos ptr (texto, vetor, classe, qualquer) usam a convenção "caller passa
            // a própria alloca como ptr*". O parâmetro já RECEBE essa alloca (um ptr).
            // Criar outra alloca e armazenar o ptr nela introduziria dupla indireção:
            //   alloca_param → alloca_caller → char* (ou struct)
            // mas carregarValorSeNecessario / carregarArgumentoTexto só fazem UM load,
            // retornando alloca_caller como se fosse o valor final → lixo ou segfault.
            // Para escalares (i32, i64, double, i1) o arg já é o valor direto; a alloca
            // é correta pois adiciona exatamente um nível de indireção.
            if (tipoEhPonteiro(param.arg.getType())) continue;
            const tipoLlvm = this.obterTipoLlvm(param.tipo);
            const aloc = this.montador.CreateAlloca(tipoLlvm, null, `${param.nome}_param`);
            this.montador.CreateStore(param.arg, aloc);
            this.emitirDeclaracaoParametroDebug(aloc, param.nome, param.tipo, param.linha, param.argNo);
            const varEscopo = escopo.get(param.nome);
            if (varEscopo) {
                varEscopo.variavelLlvm = aloc;
            }
        }
    }
    // Variáveis capturadas por funções anônimas do corpo (funcoes-valor.ts).
    this.iniciarCapturasCorpo(funcaoConstruto.corpo);
    const pilhaTentesAnterior = this.pilhaTentes;
    this.pilhaTentes = [];
    try {
        for (const construtoInstrucao of funcaoConstruto.corpo) {
            await construtoInstrucao.aceitar(this);
        }
    } finally {
        this.pilhaTentes = pilhaTentesAnterior;
        this.encerrarCapturasCorpo();
    }
}

/**
 * 'vazio' se nenhum `retorna valor` aparece no corpo; senão um tipo não vazio. Percorre todas
 * as instruções aninhadas (`se`, `senão`, `enquanto`, `escolha`, `tente`...), mas não entra
 * em funções anônimas, cujos `retorna` são delas.
 */
export function inferirTipoRetornoCorpo(this: CompiladorLLVM, corpo: Declaracao[]): string {
    if (!corpo) return 'vazio';
    const visitados = new Set<unknown>();
    const temRetornoComValor = (no: any): boolean => {
        if (!no || typeof no !== 'object' || visitados.has(no)) return false;
        visitados.add(no);
        if (Array.isArray(no)) return no.some(temRetornoComValor);
        if (no instanceof FuncaoConstruto) return false;
        if (no instanceof Retorna) return no.valor != null;
        for (const chave of Object.keys(no)) {
            const valor = no[chave];
            if (valor && typeof valor === 'object' && temRetornoComValor(valor)) return true;
        }
        return false;
    };
    return temRetornoComValor(corpo) ? 'lógico' : 'vazio';
}

export async function compilarExpressaoRetornar(this: CompiladorLLVM, declaracao: Retorna): Promise<any> {
    const linhaRetorna = declaracao.linha ?? 0;
    this.definirLocalizacaoDebug(linhaRetorna, 0);
    if (!declaracao.valor) {
        // `retorna` sem valor devolve o valor nulo do tipo de retorno da função LLVM: uma
        // função sem tipo declarado (ou 'nulo'/'qualquer') é compilada com retorno ptr.
        const tipoRetornoLlvm = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
        if (!tipoRetornoLlvm || tipoRetornoLlvm.isVoidTy()) {
            await this.emitirRetorno(undefined, false);
        } else {
            await this.emitirRetorno(llvm.Constant.getNullValue(tipoRetornoLlvm) as unknown as llvm.Value, false);
        }
        return Promise.resolve();
    }

    // `retorna [1, 2]` numa função `: inteiro[]`: o literal assume o tipo de elemento
    // declarado (mesma regra de `var v: inteiro[] = [...]`), senão os elementos seriam
    // gravados como double e lidos como i32.
    this.tiparLiteralVetor(declaracao.valor, this.tipoRetornoFuncaoAtual ?? undefined);

    let valorResolvido = await declaracao.valor.aceitar(this);
    valorResolvido =
        this.vetorParaTipo(
            valorResolvido,
            this.resolverTipoConstruto(declaracao.valor),
            this.tipoRetornoFuncaoAtual ?? undefined
        ) ?? valorResolvido;

    if (valorResolvido instanceof VariavelEscopo) {
        const tipoRetorno = declaracao.valor.tipo || valorResolvido.tipo || 'número';
        // Instâncias de classe e vetores: o ptr já é o valor final (ponteiro direto no heap).
        if (this.ehTipoObjeto(valorResolvido.tipo) || tipoEhVetor(valorResolvido.tipo)) {
            const ptrRetorno = this.ehTipoObjeto(valorResolvido.tipo)
                ? this.carregarPtrClasseSePreciso(valorResolvido)
                : this.ponteiroParaVetor(valorResolvido);
            await this.emitirRetorno(ptrRetorno, true);
            return Promise.resolve();
        }
        if (tipoEhPonteiro(valorResolvido.variavelLlvm.getType())) {
            // Carrega com o tipo real do slot (o do AST pode ser só o palpite do avaliador,
            // ex.: `inteiro` para uma variável criada como `qualquer`).
            const slotRetorno = valorResolvido.variavelLlvm;
            const tipoLlvmRetorno =
                slotRetorno.constructor === llvm.AllocaInst
                    ? (slotRetorno as llvm.AllocaInst).getAllocatedType()
                    : slotRetorno.constructor === llvm.GlobalVariable
                      ? (slotRetorno as llvm.GlobalVariable).getValueType()
                      : this.obterTipoLlvm(valorResolvido.tipo || tipoRetorno);
            const valorCarregado = this.montador.CreateLoad(
                tipoLlvmRetorno,
                valorResolvido.variavelLlvm,
                'load_retorno'
            );
            // Variável `qualquer` numa função tipada (ou o inverso): converte (qualquer.ts).
            const tipoRetornoFuncaoVariavel = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
            const valorRetorno =
                tipoRetornoFuncaoVariavel && !tipoRetornoFuncaoVariavel.isVoidTy()
                    ? this.ajustarQualquerAoTipoLlvm(valorCarregado, tipoRetornoFuncaoVariavel)
                    : valorCarregado;
            await this.emitirRetorno(valorRetorno, true);
        } else {
            const tipoRetornoFuncaoVariavel = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
            const valorRetorno =
                tipoRetornoFuncaoVariavel && !tipoRetornoFuncaoVariavel.isVoidTy()
                    ? this.ajustarQualquerAoTipoLlvm(valorResolvido.variavelLlvm, tipoRetornoFuncaoVariavel)
                    : valorResolvido.variavelLlvm;
            await this.emitirRetorno(valorRetorno, true);
        }
        return Promise.resolve();
    }

    let valorFinal = valorResolvido as llvm.Value;

    // Conversões de tipo quando a função foi compilada via compilarLambda e tem tipo de retorno esperado.
    if (this.tipoRetornoFuncaoAtual === 'inteiro') {
        const operadorLexema = declaracao.valor instanceof Binario ? declaracao.valor.operador?.lexema : undefined;
        const opComparacao = ['==', '!=', '<', '<=', '>', '>='].includes(operadorLexema ?? '');

        if (opComparacao) {
            // Comparação produz i1 → ZExt para i32
            valorFinal = this.montador.CreateZExt(valorFinal, this.montador.getInt32Ty(), 'bool_para_int_ret');
        } else if ((declaracao.valor?.tipo ?? '') === 'número') {
            // Literal/expressão número (double) → FPToSI para i32
            valorFinal = this.montador.CreateFPToSI(valorFinal, this.montador.getInt32Ty(), 'double_para_int_ret');
        }
    }

    if (typeof (valorFinal as any)?.getType !== 'function') {
        const erroRetorno = new ErroCompilador(
            `Expressão de retorno não suportada pelo compilador (${(declaracao.valor as any)?.constructor?.name ?? 'desconhecida'}).`
        );
        erroRetorno.linha = declaracao.linha;
        throw erroRetorno;
    }

    // `qualquer` × escalar entre o valor e o tipo de retorno da função (ex.: `retorna (a + b) / 2`
    // com parâmetros sem tipo numa função que o avaliador tipou como `número`).
    const tipoRetornoLlvmFuncao = this.montador.GetInsertBlock()?.getParent()?.getReturnType();
    if (tipoRetornoLlvmFuncao && !tipoRetornoLlvmFuncao.isVoidTy()) {
        valorFinal = this.ajustarQualquerAoTipoLlvm(valorFinal, tipoRetornoLlvmFuncao);
    }

    // Retorno entregue com +1: retém (o slot local de origem, se houver, é liberado antes do `ret`).
    await this.emitirRetorno(valorFinal, true);
    return Promise.resolve();
}

export async function compilarExpressaoFuncaoConstruto(this: CompiladorLLVM, expressao: FuncaoConstruto): Promise<any> {
    // Função anônima usada como valor: objeto de função com as capturas (funcoes-valor.ts).
    // Quem precisa do construto (mapear, ordenar...) o verifica antes de visitar.
    if (!this.montador || !this.modulo) return Promise.resolve(expressao);
    return this.criarValorFuncaoAnonima(expressao);
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoDefinicaoFuncao: typeof compilarDeclaracaoDefinicaoFuncao;
        visitarDeclaracaoDefinicaoFuncao: typeof compilarDeclaracaoDefinicaoFuncao;
        declararPrototipoFuncao: typeof declararPrototipoFuncao;
        compilarCorpoFuncao: typeof compilarCorpoFuncao;
        visitarCorpoFuncao: typeof compilarCorpoFuncao;
        inferirTipoRetornoCorpo: typeof inferirTipoRetornoCorpo;
        compilarExpressaoRetornar: typeof compilarExpressaoRetornar;
        visitarExpressaoRetornar: typeof compilarExpressaoRetornar;
        compilarExpressaoFuncaoConstruto: typeof compilarExpressaoFuncaoConstruto;
        visitarExpressaoFuncaoConstruto: typeof compilarExpressaoFuncaoConstruto;
    }
}

export const membrosDefinicao = {
    compilarDeclaracaoDefinicaoFuncao,
    visitarDeclaracaoDefinicaoFuncao: compilarDeclaracaoDefinicaoFuncao,
    declararPrototipoFuncao,
    compilarCorpoFuncao,
    visitarCorpoFuncao: compilarCorpoFuncao,
    inferirTipoRetornoCorpo,
    compilarExpressaoRetornar,
    visitarExpressaoRetornar: compilarExpressaoRetornar,
    compilarExpressaoFuncaoConstruto,
    visitarExpressaoFuncaoConstruto: compilarExpressaoFuncaoConstruto,
};
