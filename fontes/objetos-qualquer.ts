import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';

import type { CompiladorLLVM } from './compilador-llvm';
import { tipoEhPonteiro, tipoEhVetor } from './ajudantes';
import { VariavelEscopo } from './variavel-escopo';

/**
 * Instâncias de classe guardadas em `qualquer` (Etapa 3 de planos/PLANO-QUALQUER.md): `x.campo`,
 * `x.campo = v` e `x.metodo(...)` com `x: qualquer`. Implementado como mixin de CompiladorLLVM.
 *
 * Para cada membro usado assim, o compilador cria uma função auxiliar (`__qualquer_obter_campo`,
 * `__qualquer_definir_campo`, `__qualquer_metodo_nome_N`) cujo corpo, gerado no fim da compilação
 * (preencherAcessosQualquer), compara o descritor ARC do objeto com o de cada classe que tem o
 * membro. Sem classe correspondente, o tempo de execução trata dicionários (`d.chave`) e os
 * métodos embutidos de texto/vetor/dicionário, ou lança exceção.
 *
 * Convenção das auxiliares: argumentos e resultado são `qualquer` (ponteiro único); o resultado
 * é +1.
 */

type TipoAcesso = 'obter' | 'definir' | 'metodo';

export interface AcessoQualquer {
    funcao: llvm.Function;
    tipo: TipoAcesso;
    membro: string;
    quantidadeArgumentos: number;
}

const TIPOS_ESCALARES = new Set(['inteiro', 'número', 'numero', 'lógico', 'logico', 'longo', 'real', 'decimal']);

function obterAcesso(this: CompiladorLLVM, tipo: TipoAcesso, membro: string, quantidadeArgumentos = 0): llvm.Function {
    const nome =
        tipo === 'metodo' ? `__qualquer_metodo_${membro}_${quantidadeArgumentos}` : `__qualquer_${tipo}_${membro}`;
    const existente = this.acessosQualquer.get(nome);
    if (existente) return existente.funcao;

    const ptr = this.montador.getPtrTy();
    const tipoFuncao =
        tipo === 'obter'
            ? llvm.FunctionType.get(ptr, [ptr], false)
            : tipo === 'definir'
              ? llvm.FunctionType.get(llvm.Type.getVoidTy(this.contexto), [ptr, ptr], false)
              : llvm.FunctionType.get(ptr, [ptr, ptr], false);
    const funcao = llvm.Function.Create(tipoFuncao, llvm.Function.LinkageTypes.InternalLinkage, nome, this.modulo);
    // O resultado é +1: quem chama o trata como temporário próprio (ver arc.ts).
    this.nomesFuncoesArc.set(funcao, nome);
    if (tipo !== 'definir') this.funcoesRetornoProprioArc.add(nome);
    this.acessosQualquer.set(nome, { funcao, tipo, membro, quantidadeArgumentos });
    return funcao;
}

/** `objeto.membro` com `objeto: qualquer` (resultado `qualquer`, +1). */
export function obterPropriedadeQualquer(this: CompiladorLLVM, objeto: llvm.Value, membro: string): llvm.Value {
    return this.montador.CreateCall(obterAcesso.call(this, 'obter', membro), [objeto], `qualquer_${membro}`);
}

/** `objeto.membro = valor` com `objeto: qualquer` e `valor: qualquer`. */
export function definirPropriedadeQualquer(
    this: CompiladorLLVM,
    objeto: llvm.Value,
    membro: string,
    valor: llvm.Value
): void {
    this.montador.CreateCall(obterAcesso.call(this, 'definir', membro), [objeto, valor]);
}

/** `objeto.membro(argumentos...)` com `objeto: qualquer` (resultado `qualquer`, +1). */
export async function chamarMetodoObjetoQualquer(
    this: CompiladorLLVM,
    objeto: llvm.Value,
    membro: string,
    argumentos: any[]
): Promise<llvm.Value> {
    const ptr = this.montador.getPtrTy();
    const valores: llvm.Value[] = [];
    for (const argumento of argumentos) {
        valores.push(this.operandoComoQualquer(await argumento.aceitar(this), this.resolverTipoConstruto(argumento)));
    }
    let vetor: llvm.Value = llvm.Constant.getNullValue(ptr) as unknown as llvm.Value;
    if (valores.length > 0) {
        const tipoVetor = llvm.ArrayType.get(ptr, valores.length);
        vetor = this.criarAllocaNoBlocoEntrada(tipoVetor, 'qualquer_argumentos_metodo');
        valores.forEach((valor, indice) => {
            const posicao = this.montador.CreateInBoundsGEP(
                tipoVetor,
                vetor,
                [
                    ConstantInt.get(this.contexto, new APInt(32, 0)),
                    ConstantInt.get(this.contexto, new APInt(32, indice)),
                ],
                'qualquer_argumento_metodo'
            );
            this.montador.CreateStore(valor, posicao);
        });
    }
    const funcao = obterAcesso.call(this, 'metodo', membro, valores.length);
    return this.montador.CreateCall(funcao, [objeto, vetor], `qualquer_${membro}`);
}

/** Verdadeiro se alguma classe do programa declara o campo (inclusive ainda não compilada). */
export function algumaClasseTemCampo(this: CompiladorLLVM, membro: string): boolean {
    if (this.camposDeclaradosClasses.has(membro)) return true;
    for (const indices of this.indicesPropriedades.values()) if (indices.has(membro)) return true;
    return false;
}

/** Verdadeiro se alguma classe do programa declara o método (inclusive ainda não compilada). */
export function algumaClasseTemMetodo(this: CompiladorLLVM, membro: string): boolean {
    if (this.metodosDeclaradosClasses.has(membro)) return true;
    for (const metodos of this.metodosClasse.values()) if (metodos.has(membro)) return true;
    return false;
}

/** Valor carregado de um campo (ou devolvido por método) como `qualquer` +1. */
function comoQualquerProprio(this: CompiladorLLVM, valor: llvm.Value, jaProprio: boolean): llvm.Value {
    if (!tipoEhPonteiro(valor.getType())) return this.embalarComoQualquer(valor);
    if (!jaProprio) this.emitirArcReter(valor);
    return valor;
}

/** Converte um `qualquer` para o argumento LLVM de um parâmetro Delégua (mesma convenção das chamadas). */
export function argumentoParaParametro(
    this: CompiladorLLVM,
    valor: llvm.Value,
    tipoParametro: string | undefined,
    tipoLlvm: llvm.Type
): llvm.Value {
    if (!tipoEhPonteiro(tipoLlvm)) return this.ajustarQualquerAoTipoLlvm(valor, tipoLlvm);
    // Instâncias e vetores: ponteiro único.
    if (tipoParametro && (tipoEhVetor(tipoParametro) || this.ehTipoObjeto(tipoParametro))) return valor;
    // texto, dicionário, qualquer: ptr* (caixa com o valor), como em visitarExpressaoDeChamada.
    const caixa = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'arg_qualquer_metodo');
    this.montador.CreateStore(valor, caixa);
    return caixa;
}

/** Gera os corpos das funções auxiliares (depois de todas as classes e funções compiladas). */
export async function preencherAcessosQualquer(this: CompiladorLLVM): Promise<void> {
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();
    const nulo = llvm.Constant.getNullValue(ptr) as unknown as llvm.Value;
    const funcaoDescritor = this.obterFuncaoRuntime('delegua_arc_descritor', ptr, [ptr, ptr]);

    for (const acesso of this.acessosQualquer.values()) {
        const { funcao, tipo, membro } = acesso;
        this.montador.SetCurrentDebugLocation(new llvm.DebugLoc());
        const blocoEntrada = llvm.BasicBlock.Create(this.contexto, 'entrada', funcao);
        this.montador.SetInsertPoint(blocoEntrada);
        const objeto = funcao.getArg(0);
        const descritor = this.montador.CreateCall(funcaoDescritor, [objeto, nulo], 'descritor');
        const nomeMembro = this.literalTextoArc(membro);

        // Classes com instâncias (têm descritor ARC) que possuem o membro.
        const classes = [...this.descritoresArcClasse.keys()].filter((nomeClasse) =>
            tipo === 'metodo'
                ? !!this.resolverImplementacaoMetodo(nomeClasse, membro)
                : this.indicesPropriedades.get(nomeClasse)?.has(membro)
        );

        for (const nomeClasse of classes) {
            const blocoCaso = llvm.BasicBlock.Create(this.contexto, `caso_${nomeClasse}`, funcao);
            const blocoProximo = llvm.BasicBlock.Create(this.contexto, `proximo_${nomeClasse}`, funcao);
            const ehClasse = this.montador.CreateICmpEQ(
                descritor,
                this.obterDescritorArcClasse(nomeClasse),
                'eh_classe'
            );
            this.montador.CreateCondBr(ehClasse, blocoCaso, blocoProximo);
            this.montador.SetInsertPoint(blocoCaso);

            if (tipo === 'metodo') {
                await emitirChamadaMetodo.call(this, acesso, nomeClasse);
            } else {
                const tipoStruct = this.registroClasses.get(nomeClasse);
                const indice = this.indicesPropriedades.get(nomeClasse).get(membro);
                const tipoCampo = this.tiposPropriedades.get(nomeClasse)?.get(membro) ?? 'qualquer';
                const campo = this.montador.CreateInBoundsGEP(
                    tipoStruct,
                    objeto,
                    [
                        ConstantInt.get(this.contexto, new APInt(32, 0)),
                        ConstantInt.get(this.contexto, new APInt(32, indice)),
                    ],
                    `campo_${membro}`
                );
                const tipoLlvmCampo = TIPOS_ESCALARES.has(tipoCampo) ? this.obterTipoLlvm(tipoCampo) : ptr;
                if (tipo === 'obter') {
                    const valor = this.montador.CreateLoad(tipoLlvmCampo, campo, `valor_${membro}`);
                    this.montador.CreateRet(comoQualquerProprio.call(this, valor, false));
                } else {
                    const valor = funcao.getArg(1);
                    if (TIPOS_ESCALARES.has(tipoCampo)) {
                        this.montador.CreateStore(this.ajustarQualquerAoTipoLlvm(valor, tipoLlvmCampo), campo);
                    } else {
                        this.armazenarCampoArc(campo, valor, tipoCampo, nomeClasse, membro);
                    }
                    this.montador.CreateRetVoid();
                }
            }
            this.montador.SetInsertPoint(blocoProximo);
        }

        // Nenhuma classe: o tempo de execução trata dicionários e métodos embutidos, ou falha.
        if (tipo === 'obter') {
            const padrao = this.obterFuncaoRuntime('delegua_qualquer_propriedade_obter', ptr, [ptr, ptr]);
            this.montador.CreateRet(this.montador.CreateCall(padrao, [objeto, nomeMembro]));
        } else if (tipo === 'definir') {
            const padrao = this.obterFuncaoRuntime(
                'delegua_qualquer_propriedade_definir',
                llvm.Type.getVoidTy(this.contexto),
                [ptr, ptr, ptr]
            );
            this.montador.CreateCall(padrao, [objeto, nomeMembro, funcao.getArg(1)]);
            this.montador.CreateRetVoid();
        } else {
            const padrao = this.obterFuncaoRuntime('delegua_qualquer_metodo', ptr, [ptr, ptr, i32, ptr]);
            const quantidade = ConstantInt.get(this.contexto, new APInt(32, acesso.quantidadeArgumentos));
            this.montador.CreateRet(
                this.montador.CreateCall(padrao, [nomeMembro, objeto, quantidade, funcao.getArg(1)])
            );
        }
    }
}

/**
 * Corpos de `__para_texto_<Classe>` (descritor ARC, campo `para_texto`): chamam o `paraTexto()`
 * da classe e devolvem o resultado como texto próprio (+1), para `escreva` e a interpolação.
 */
export function preencherParaTextoClasses(this: CompiladorLLVM): void {
    const ptr = this.montador.getPtrTy();
    for (const [nomeClasse, funcao] of this.funcoesParaTextoClasse) {
        this.montador.SetCurrentDebugLocation(new llvm.DebugLoc());
        this.montador.SetInsertPoint(llvm.BasicBlock.Create(this.contexto, 'entrada', funcao));
        const implementacao = this.resolverImplementacaoMetodo(nomeClasse, 'paraTexto');
        // Sem implementação compilada ou com parâmetros: a representação padrão.
        if (!implementacao || implementacao.arg_size() !== 1) {
            this.montador.CreateRet(this.literalTextoArc(representacaoPadraoObjeto.call(this, nomeClasse)));
            continue;
        }
        const resultado = this.montador.CreateCall(implementacao, [funcao.getArg(0)]);
        if (implementacao.getReturnType().isVoidTy()) {
            this.montador.CreateRet(this.literalTextoArc('nulo'));
            continue;
        }
        const classeDona = classeQueDefine.call(this, nomeClasse, 'paraTexto');
        const tipoRetorno = this.metodosClasse.get(classeDona)?.get('paraTexto');
        const valor = comoQualquerProprio.call(this, resultado, this.retornoPonteiroEhProprio(tipoRetorno));
        const texto = this.montador.CreateCall(
            this.obterFuncaoRuntime('delegua_qualquer_para_texto', ptr, [ptr]),
            [valor],
            'para_texto'
        );
        this.emitirArcLiberar(valor);
        this.montador.CreateRet(texto);
    }
}

/**
 * Representação de um objeto sem `paraTexto()`, como no interpretador: os métodos declarados na
 * própria classe e as propriedades (herdadas primeiro), por exemplo
 * `<[ Ponto métodos=[construtor, distancia] propriedades=[x, y] ]>`.
 */
function representacaoPadraoObjeto(this: CompiladorLLVM, nomeClasse: string): string {
    // Os métodos herdados também estão no mapa da classe; os próprios têm função `<Classe>_<método>`.
    const metodos = [...(this.metodosClasse.get(nomeClasse)?.keys() ?? [])].filter(
        (metodo) => !!this.modulo.getFunction(`${nomeClasse}_${metodo}`)
    );
    const propriedades = [...(this.indicesPropriedades.get(nomeClasse)?.entries() ?? [])]
        .filter(([nome]) => !nome.startsWith('__'))
        .sort(([, a], [, b]) => a - b)
        .map(([nome]) => nome);
    return `<[ ${nomeClasse} métodos=[${metodos.join(', ')}] propriedades=[${propriedades.join(', ')}] ]>`;
}

/** Vetor (+1) com os argumentos de um parâmetro variádico, a partir da posição `inicio`. */
export function vetorDeArgumentos(
    this: CompiladorLLVM,
    argumentos: llvm.Value,
    inicio: number,
    quantidade: llvm.Value
): llvm.Value {
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();
    return this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_qualquer_vetor_de_argumentos', ptr, [ptr, i32, i32]),
        [argumentos, ConstantInt.get(this.contexto, new APInt(32, inicio)), quantidade],
        'argumentos_variadicos'
    );
}

/**
 * Registra valores próprios num quadro de limpeza, para que uma exceção que atravesse a chamada
 * seguinte os libere (as funções auxiliares não têm quadro ARC). Devolve a função que emite a
 * retirada do quadro depois da chamada.
 */
export function abrirQuadroLimpeza(this: CompiladorLLVM, valores: llvm.Value[]): () => void {
    if (valores.length === 0 || !this.contemExcecoes) return () => undefined;
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();
    const vazio = llvm.Type.getVoidTy(this.contexto);
    const indice = (n: number) => ConstantInt.get(this.contexto, new APInt(32, n));
    const tipoQuadro = llvm.StructType.get(this.contexto, [
        ptr,
        i32,
        llvm.ArrayType.get(ptr, valores.length) as unknown as llvm.Type,
    ]);
    const quadro = this.criarAllocaNoBlocoEntrada(tipoQuadro, 'quadro_limpeza');
    this.montador.CreateStore(
        indice(valores.length),
        this.montador.CreateInBoundsGEP(tipoQuadro, quadro, [indice(0), indice(1)], 'quadro_quantidade')
    );
    valores.forEach((valor, i) => {
        const slot = this.criarAllocaNoBlocoEntrada(ptr, 'quadro_valor');
        this.montador.CreateStore(valor, slot);
        this.montador.CreateStore(
            slot,
            this.montador.CreateInBoundsGEP(tipoQuadro, quadro, [indice(0), indice(2), indice(i)], 'quadro_slot')
        );
    });
    this.montador.CreateCall(this.obterFuncaoRuntime('delegua_arc_quadro_empilhar', vazio, [ptr]), [quadro]);
    return () => {
        this.montador.CreateCall(this.obterFuncaoRuntime('delegua_arc_quadro_desempilhar', vazio, [ptr]), [quadro]);
    };
}

/** Caso de uma classe em `__qualquer_metodo_*`: converte os argumentos e chama a implementação. */
async function emitirChamadaMetodo(this: CompiladorLLVM, acesso: AcessoQualquer, nomeClasse: string): Promise<void> {
    const ptr = this.montador.getPtrTy();
    const { funcao, membro, quantidadeArgumentos } = acesso;
    const implementacao = this.resolverImplementacaoMetodo(nomeClasse, membro);
    const classeDona = classeQueDefine.call(this, nomeClasse, membro);
    const parametros = this.parametrosMetodosClasse.get(classeDona)?.get(membro) ?? [];
    const argumentos: llvm.Value[] = [funcao.getArg(0)];
    // Caixas criadas aqui para valores padrão (+1): soltas depois da chamada, pois as auxiliares
    // não têm quadro ARC.
    const caixasCriadas: llvm.Value[] = [];
    // Vetores convertidos para a disposição de um parâmetro `T[]` (original, convertido).
    const vetoresARestaurar: [llvm.Value, llvm.Value][] = [];
    const tipoVetor = llvm.ArrayType.get(ptr, Math.max(quantidadeArgumentos, 1));
    // Valores (`qualquer`) dos parâmetros anteriores, visíveis nos valores padrão
    // (`metodo(a, b = a * 2)`).
    const escopoParametrosAnteriores = new Map<string, VariavelEscopo>();
    for (let i = 1; i < implementacao.arg_size(); i++) {
        const parametro = parametros[i - 1];
        const tipoLlvm = implementacao.getArg(i).getType();
        let valor: llvm.Value;
        if (parametro?.abrangencia === 'multiplo') {
            // Parâmetro variádico (`metodo(...resto)`): os argumentos excedentes num vetor.
            valor = vetorDeArgumentos.call(
                this,
                funcao.getArg(1),
                i - 1,
                ConstantInt.get(this.contexto, new APInt(32, quantidadeArgumentos))
            );
            caixasCriadas.push(valor);
        } else if (i - 1 < quantidadeArgumentos) {
            const posicao = this.montador.CreateInBoundsGEP(
                tipoVetor,
                funcao.getArg(1),
                [
                    ConstantInt.get(this.contexto, new APInt(32, 0)),
                    ConstantInt.get(this.contexto, new APInt(32, i - 1)),
                ],
                'argumento_metodo'
            );
            valor = this.montador.CreateLoad(ptr, posicao, 'argumento');
        } else {
            // Omitido: valor padrão do parâmetro, ou nulo.
            const padrao = parametro?.valorPadrao;
            if (padrao?.aceitar) {
                this.pilhaVariaveisEscopo.empilhar(escopoParametrosAnteriores);
                let bruto: any;
                try {
                    bruto = await padrao.aceitar(this);
                } finally {
                    this.pilhaVariaveisEscopo.removerUltimo();
                }
                valor = this.operandoComoQualquer(bruto, this.resolverTipoConstruto(padrao));
                const brutoEhEscalar =
                    typeof (bruto as any)?.getType === 'function' && !tipoEhPonteiro((bruto as llvm.Value).getType());
                if (brutoEhEscalar) caixasCriadas.push(valor);
            } else {
                valor = llvm.Constant.getNullValue(ptr) as unknown as llvm.Value;
            }
        }
        if (parametro?.nome?.lexema) {
            const slot = this.criarAllocaNoBlocoEntrada(ptr, `parametro_${parametro.nome.lexema}`);
            this.montador.CreateStore(valor, slot);
            escopoParametrosAnteriores.set(parametro.nome.lexema, new VariavelEscopo(slot, undefined, 'qualquer'));
        }
        const vetorTipado = this.vetorParaTipo(
            valor,
            'qualquer',
            parametro?.tipoDado,
            parametro?.nome?.lexema,
            (original, convertido) => vetoresARestaurar.push([original, convertido])
        );
        if (vetorTipado) caixasCriadas.push(vetorTipado);
        argumentos.push(argumentoParaParametro.call(this, vetorTipado ?? valor, parametro?.tipoDado, tipoLlvm));
    }
    const encerrarLimpeza = abrirQuadroLimpeza.call(this, caixasCriadas);
    const resultado = this.montador.CreateCall(implementacao, argumentos);
    encerrarLimpeza();
    this.restaurarVetoresConvertidos(vetoresARestaurar);
    for (const caixa of caixasCriadas) this.emitirArcLiberar(caixa);
    if (implementacao.getReturnType().isVoidTy()) {
        this.montador.CreateRet(llvm.Constant.getNullValue(ptr) as unknown as llvm.Value);
        return;
    }
    const tipoRetorno = this.metodosClasse.get(classeDona)?.get(membro);
    const jaProprio = this.retornoPonteiroEhProprio(tipoRetorno);
    this.montador.CreateRet(comoQualquerProprio.call(this, resultado, jaProprio));
}

/** Classe (a própria ou um ancestral) que declara o método. */
function classeQueDefine(this: CompiladorLLVM, nomeClasse: string, membro: string): string {
    let atual: string | undefined = nomeClasse;
    while (atual) {
        if (this.metodosClasse.get(atual)?.has(membro)) return atual;
        atual = this.superClasses.get(atual);
    }
    return nomeClasse;
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module './compilador-llvm' {
    interface CompiladorLLVM {
        algumaClasseTemCampo: typeof algumaClasseTemCampo;
        algumaClasseTemMetodo: typeof algumaClasseTemMetodo;
        chamarMetodoObjetoQualquer: typeof chamarMetodoObjetoQualquer;
        definirPropriedadeQualquer: typeof definirPropriedadeQualquer;
        obterPropriedadeQualquer: typeof obterPropriedadeQualquer;
        preencherAcessosQualquer: typeof preencherAcessosQualquer;
        preencherParaTextoClasses: typeof preencherParaTextoClasses;
    }
}

export const membrosObjetosQualquer = {
    algumaClasseTemCampo,
    algumaClasseTemMetodo,
    chamarMetodoObjetoQualquer,
    definirPropriedadeQualquer,
    obterPropriedadeQualquer,
    preencherAcessosQualquer,
    preencherParaTextoClasses,
};
