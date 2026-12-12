import { AcessoMetodoOuPropriedade, Chamada, FuncaoConstruto, FuncaoDeclaracao, Literal, Se, Super, Variavel, Vetor, AcessoMetodo } from '@designliquido/delegua';
import { ConstrutoInterface, ParametroInterface } from '@designliquido/delegua/interfaces';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { tipoEhInteiroDelegua, tipoEhVetor, tipoEhDicionario, tipoElementoVetor, tipoEhPonteiro, substituirParametrosAnteriores } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Chamadas de funções, métodos, construtores e funções embutidas, e a preparação dos argumentos.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarExpressaoDeChamada(this: CompiladorLLVM, expressao: Chamada): Promise<any> {
    this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
    // `super(...)` é `super.construtor(...)`.
    if (expressao.entidadeChamada.constructor === Super) {
        const simboloSuper = (expressao.entidadeChamada as Super).simboloChave;
        const construtor = new AcessoMetodoOuPropriedade(expressao.hashArquivo, expressao.entidadeChamada, {
            ...simboloSuper,
            lexema: 'construtor',
        } as any);
        return await this.visitarExpressaoDeChamada(
            new Chamada(expressao.hashArquivo, construtor, expressao.argumentos)
        );
    }
    // Instanciação de classe: Ponto(...)
    if (expressao.entidadeChamada.constructor === Variavel) {
        const nomeEntidadeChamada = (expressao.entidadeChamada as Variavel).simbolo.lexema;
        if (this.registroClasses.has(nomeEntidadeChamada)) {
            return await this.instanciarClasse(nomeEntidadeChamada, expressao.argumentos);
        }
        // inteiro(x), longo(x), numero(x), real(x) com x `qualquer`: conversão pela etiqueta
        // (número é truncado; texto é interpretado), em tempo de execução (qualquer.ts).
        const conversoesQualquer: { [nome: string]: string } = {
            inteiro: 'inteiro',
            longo: 'longo',
            numero: 'número',
            número: 'número',
            real: 'número',
            decimal: 'número',
        };
        if (
            conversoesQualquer[nomeEntidadeChamada] &&
            expressao.argumentos.length === 1 &&
            this.resolverTipoConstruto(expressao.argumentos[0]) === 'qualquer'
        ) {
            const valor = this.operandoComoQualquer(await expressao.argumentos[0].aceitar(this), 'qualquer');
            if (nomeEntidadeChamada === 'inteiro') {
                // Parte inteira etiquetada: um `número` quando não cabe em 32 bits.
                const ptr = this.montador.getPtrTy();
                return this.montador.CreateCall(
                    this.obterFuncaoRuntime('delegua_qualquer_truncar', ptr, [ptr]),
                    [valor],
                    'qualquer_truncado'
                );
            }
            return this.converterQualquerPara(valor, conversoesQualquer[nomeEntidadeChamada]);
        }
        // inteiro(x) com x numérico converte o valor; com texto, chama a função C (atoi).
        if (nomeEntidadeChamada === 'inteiro' && expressao.argumentos.length === 1) {
            const tipoArgumento = this.resolverTipoConstruto(expressao.argumentos[0]);
            if (tipoArgumento === 'número' || tipoArgumento === 'numero' || tipoArgumento === 'inteiro' || tipoArgumento === 'longo') {
                return await this.carregarArgumentoInteiro(expressao.argumentos[0]);
            }
        }
        // longo(x): com x numérico converte para i64; com texto, chama a função C (strtoll).
        if (nomeEntidadeChamada === 'longo' && expressao.argumentos.length === 1) {
            const tipoI64 = llvm.Type.getInt64Ty(this.contexto);
            const tipoArgumento = this.resolverTipoConstruto(expressao.argumentos[0]);
            if (tipoArgumento === 'número' || tipoArgumento === 'numero') {
                const valor = await this.carregarArgumentoNumero(expressao.argumentos[0]);
                return this.coagirEscalar(valor, tipoI64, 'para_longo');
            }
            if (tipoEhInteiroDelegua(tipoArgumento)) {
                const valor = await this.carregarArgumentoInteiro(expressao.argumentos[0]);
                return this.coagirEscalar(valor, tipoI64, 'para_longo');
            }
            const textoPtr = await this.carregarArgumentoTexto(expressao.argumentos[0]);
            return this.montador.CreateCall(this.funcaoLongo, [textoPtr], 'texto_para_longo');
        }
        // real(x) / decimal(x): conversão para double. O núcleo envolve em real(...) os
        // retornos e inicializadores de contexto `real` (garantirTipoReal).
        if ((nomeEntidadeChamada === 'real' || nomeEntidadeChamada === 'decimal') && expressao.argumentos.length === 1) {
            const valor = await this.carregarArgumentoNumero(expressao.argumentos[0]);
            const idTipo = valor.getType().getTypeID();
            if (idTipo === llvm.Type.TypeID.IntegerTyID) {
                return this.montador.CreateSIToFP(valor, this.montador.getDoubleTy(), 'para_real');
            }
            return valor;
        }
        // texto() escolhe a função C com base no tipo do argumento
        if (nomeEntidadeChamada === 'texto') {
            return await this.chamarFuncaoTexto(expressao.argumentos);
        }
        // caractere(x) (Delégua 1.30): o texto de x, que precisa ter exatamente um caractere.
        // O compilador representa caracteres como textos.
        if (nomeEntidadeChamada === 'caractere' && expressao.argumentos.length === 1) {
            const comoTexto = await this.chamarFuncaoTexto(expressao.argumentos);
            const ptr = this.montador.getPtrTy();
            const funcao = this.obterFuncaoRuntime('delegua_texto_para_caractere', ptr, [ptr]);
            return this.montador.CreateCall(funcao, [comoTexto], 'para_caractere');
        }
        // tamanho(x): o mesmo que `x.tamanho()` (texto, vetor, dicionário ou valor sem tipo),
        // salvo quando o programa declara a sua própria `tamanho`.
        if (
            nomeEntidadeChamada === 'tamanho' &&
            expressao.argumentos.length === 1 &&
            !this.variavelDeclarada('tamanho')
        ) {
            const argumento = expressao.argumentos[0];
            const simboloTamanho = { ...(expressao.entidadeChamada as Variavel).simbolo, lexema: 'tamanho' };
            const acesso = new AcessoMetodoOuPropriedade(
                expressao.hashArquivo,
                argumento,
                simboloTamanho,
                this.resolverTipoConstruto(argumento)
            );
            return await new Chamada(expressao.hashArquivo, acesso, []).aceitar(this);
        }
        // aleatorioEntre precisa de despacho próprio para carregar variáveis como double
        if (nomeEntidadeChamada === 'aleatorioEntre') {
            return await this.chamarAleatorioEntre(expressao.argumentos);
        }
        // mapear(lista, fn) — função global que mapeia elementos de um vetor
        if (nomeEntidadeChamada === 'mapear') {
            return await this.chamarMapear(expressao.argumentos);
        }
        // encontrar(lista, fn) — retorna todos os elementos que satisfazem o predicado
        if (nomeEntidadeChamada === 'encontrar') {
            return await this.chamarEncontrar(expressao.argumentos);
        }
        if (nomeEntidadeChamada === 'maximo' || nomeEntidadeChamada === 'minimo') {
            const a = await this.carregarArgumentoInteiro(expressao.argumentos[0]);
            const b = await this.carregarArgumentoInteiro(expressao.argumentos[1]);
            const cond =
                nomeEntidadeChamada === 'maximo'
                    ? this.montador.CreateICmpSGT(a, b, 'cmp_max')
                    : this.montador.CreateICmpSLT(a, b, 'cmp_min');
            return this.montador.CreateSelect(cond, a, b, nomeEntidadeChamada + '_res');
        }
    }

    // Chamada de método: p.distancia() — Delégua usa AcessoMetodoOuPropriedade na maioria dos casos
    if (
        expressao.entidadeChamada.constructor === AcessoMetodo ||
        expressao.entidadeChamada.constructor === AcessoMetodoOuPropriedade
    ) {
        return await this.chamarMetodoInstancia(expressao.entidadeChamada as AcessoMetodo, expressao.argumentos);
    }

    // Chamada de um valor de função (variável, parâmetro ou expressão que não é uma função
    // conhecida): pela convenção uniforme dos valores de função (funcoes-valor.ts).
    const entidadeChamada: any = expressao.entidadeChamada;
    const nomeEntidadeValor: string | undefined = entidadeChamada?.simbolo?.lexema ?? entidadeChamada?.simboloFuncao?.lexema;
    let variavelEntidade: VariavelEscopo | undefined;
    if (nomeEntidadeValor) {
        try {
            variavelEntidade = this.pilhaVariaveisEscopo.obterValor(nomeEntidadeValor);
        } catch {
            variavelEntidade = undefined;
        }
    }
    const entidadeEhFuncaoConhecida = variavelEntidade?.variavelLlvm?.constructor === llvm.Function;
    if (!entidadeEhFuncaoConhecida && (variavelEntidade?.variavelLlvm || !nomeEntidadeValor)) {
        this.registrarUsoGlobal(variavelEntidade);
        const valorFuncao = variavelEntidade
            ? this.operandoComoQualquer(variavelEntidade, variavelEntidade.tipo ?? 'qualquer')
            : this.operandoComoQualquer(await entidadeChamada.aceitar(this), this.resolverTipoConstruto(entidadeChamada));
        return this.chamarValorFuncao(valorFuncao, expressao.argumentos);
    }

    const entidadeChamadaResolvida = await expressao.entidadeChamada.aceitar(this);
    const variavelEscopoCorrespondente = this.pilhaVariaveisEscopo.obterValor(
        (expressao.entidadeChamada as Variavel).simbolo.lexema
    );
    const argumentos: llvm.Value[] = [];
    // Vetores convertidos para a disposição de um parâmetro `T[]` (original, convertido).
    const vetoresARestaurar: [llvm.Value, llvm.Value][] = [];

    if (variavelEscopoCorrespondente.construtoVariavel) {
        const construtoCorrespondente = (
            variavelEscopoCorrespondente.construtoVariavel as unknown as FuncaoDeclaracao
        ).funcao;

        const tiposParametros = [];
        for (const parametro of construtoCorrespondente.parametros) {
            tiposParametros.push(parametro.tipoDado);
        }

        // Parâmetro variádico (`funcao f(a, ...resto)`): os argumentos excedentes num vetor.
        // Argumentos omitidos: valor padrão do parâmetro (`funcao f(a, b = 2)`), ou nulo.
        const argumentosChamada: ConstrutoInterface[] = this.agruparArgumentosVariadicos(
            expressao.argumentos,
            construtoCorrespondente.parametros,
            expressao.hashArquivo,
            expressao.linha
        );
        for (let indice = argumentosChamada.length; indice < construtoCorrespondente.parametros.length; indice++) {
            const padrao = construtoCorrespondente.parametros[indice].valorPadrao;
            argumentosChamada.push(
                padrao?.aceitar
                    ? substituirParametrosAnteriores(padrao, construtoCorrespondente.parametros, argumentosChamada)
                    : new Literal(expressao.hashArquivo, expressao.linha, padrao ?? null)
            );
        }

        for (const [indice, argumento] of argumentosChamada.entries()) {
            // Parâmetros texto/dicionário seguem a convenção ptr* (dupla indireção): o corpo
            // da função faz `load ptr, ptr %arg` antes de usar o valor — a mesma convenção
            // das chamadas de método. O valor vai numa caixa temporária própria, para que
            // uma reatribuição do parâmetro dentro da função não altere a variável de quem chamou.
            const tipoParamDeclarado = tiposParametros[indice];
            // Parâmetro de tipo composto (`v: inteiro[]`): argumento com elemento incompatível
            // lança a exceção do núcleo, com o nome do parâmetro.
            const nomeParametro = tipoEhVetor(tipoParamDeclarado)
                ? construtoCorrespondente.parametros[indice]?.nome?.lexema
                : undefined;
            if (nomeParametro) {
                const incompatibilidade = this.descreverIncompatibilidadeLiteral(
                    nomeParametro,
                    tipoParamDeclarado,
                    argumento
                );
                if (incompatibilidade) this.lancarMensagemFixa(incompatibilidade);
            }
            // Literal de vetor passado a parâmetro tipado (ex.: f([3, 8]) com
            // `numeros: inteiro[]`): usa o tipo do elemento do parâmetro, como na
            // declaração de variável — sem isso o literal vira número[] (double).
            if (tipoEhVetor(tipoParamDeclarado) && argumento instanceof Vetor) {
                (argumento as Vetor).tipo = `${tipoElementoVetor(tipoParamDeclarado)}[]`;
                this.tiparLiteralVetor(argumento, tipoParamDeclarado);
            }
            if (tipoParamDeclarado === 'texto' || tipoEhDicionario(tipoParamDeclarado)) {
                const valorPonteiro =
                    tipoParamDeclarado === 'texto'
                        ? await this.carregarArgumentoTexto(argumento)
                        : this.resolverPonteiroDireto(await argumento.aceitar(this));
                const caixa = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'arg_ptr_caixa');
                this.montador.CreateStore(valorPonteiro, caixa);
                argumentos.push(caixa);
                continue;
            }

            if (!tipoParamDeclarado || tipoParamDeclarado === 'qualquer') {
                // Parâmetro `qualquer`: mesma convenção ptr*, com escalares em caixas
                // etiquetadas (qualquer.ts) para o corpo saber o tipo em tempo de execução.
                const valorQualquer = this.operandoComoQualquer(
                    await argumento.aceitar(this),
                    this.resolverTipoConstruto(argumento)
                );
                const caixa = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'arg_qualquer_caixa');
                this.montador.CreateStore(valorQualquer, caixa);
                argumentos.push(caixa);
                continue;
            }

            const argumentoAjustado = this.resolverArgumentoChamada(argumento, tiposParametros[indice]);
            let argumentoResolvido = await argumentoAjustado.aceitar(this);
            const funcaoChamada = entidadeChamadaResolvida.variavelLlvm;
            const escalar = this.converterArgumentoParaEscalar(
                argumentoResolvido,
                tipoParamDeclarado,
                funcaoChamada?.constructor === llvm.Function && indice < funcaoChamada.arg_size()
                    ? funcaoChamada.getArg(indice).getType()
                    : undefined
            );
            if (escalar) {
                argumentos.push(escalar);
                continue;
            }
            if (tipoEhVetor(tipoParamDeclarado)) {
                // Parâmetro vetor recebe ptr para o %Vetor (ver declararPrototipoFuncao).
                // Vetor convertido para a disposição do parâmetro: os elementos voltam ao
                // original depois da chamada (a função pode modificá-los).
                argumentos.push(
                    this.vetorParaTipo(
                        argumentoResolvido,
                        this.resolverTipoConstruto(argumentoAjustado),
                        tipoParamDeclarado,
                        nomeParametro,
                        (original, convertido) => vetoresARestaurar.push([original, convertido])
                    ) ?? this.ponteiroParaVetor(argumentoResolvido)
                );
                continue;
            }
            if (argumentoResolvido instanceof VariavelEscopo && this.ehInstanciaDeClasse(argumentoResolvido, tiposParametros[indice])) {
                // Instância de classe: o valor é o ponteiro do objeto. Só uma variável local
                // (alloca) precisa de load; um parâmetro de método já é o ponteiro.
                argumentoResolvido = this.carregarPtrClasseSePreciso(argumentoResolvido);
            } else if (argumentoResolvido instanceof VariavelEscopo) {
                const tipoParam = tiposParametros[indice] || argumentoResolvido.tipo || 'número';
                const tipoLlvm = this.obterTipoLlvm(tipoParam);
                if (tipoEhPonteiro(argumentoResolvido.variavelLlvm.getType())) {
                    // Variável escalar de outro tipo (ex.: `var i = 3`, que é número, passada a
                    // um parâmetro inteiro): carrega com o tipo da variável e converte. Carregar
                    // um i32 do slot de um double lia os bits baixos do número.
                    const tipoVariavel = argumentoResolvido.tipo;
                    const escalares = ['inteiro', 'longo', 'número', 'numero', 'lógico', 'logico'];
                    const converter =
                        escalares.includes(tipoVariavel) && escalares.includes(tipoParam) && tipoVariavel !== tipoParam;
                    argumentoResolvido = this.montador.CreateLoad(
                        converter ? this.obterTipoLlvm(tipoVariavel) : tipoLlvm,
                        argumentoResolvido.variavelLlvm,
                        'load_arg'
                    );
                    if (converter) argumentoResolvido = this.coagirEscalar(argumentoResolvido, tipoLlvm, 'conv_arg');
                } else {
                    argumentoResolvido = argumentoResolvido.variavelLlvm;
                }
            }
            argumentos.push(argumentoResolvido);
        }
    } else {
        for (const argumento of expressao.argumentos) {
            const argumentoAjustado = this.resolverArgumentoChamada(argumento, argumento.tipo || 'texto');
            let argumentoResolvido = await argumentoAjustado.aceitar(this);
            if (argumentoResolvido instanceof VariavelEscopo && this.ehInstanciaDeClasse(argumentoResolvido)) {
                argumentoResolvido = this.carregarPtrClasseSePreciso(argumentoResolvido);
            } else if (argumentoResolvido instanceof VariavelEscopo) {
                const tipoParam = argumentoResolvido.tipo || argumento.tipo || 'número';
                const tipoLlvm = this.obterTipoLlvm(tipoParam);
                if (tipoEhPonteiro(argumentoResolvido.variavelLlvm.getType())) {
                    argumentoResolvido = this.montador.CreateLoad(
                        tipoLlvm,
                        argumentoResolvido.variavelLlvm,
                        'load_arg'
                    );
                } else {
                    argumentoResolvido = argumentoResolvido.variavelLlvm;
                }
            }
            argumentos.push(argumentoResolvido);
        }
    }

    const resultadoChamada = this.montador.CreateCall(entidadeChamadaResolvida.variavelLlvm, argumentos);
    this.restaurarVetoresConvertidos(vetoresARestaurar);
    return resultadoChamada;
}

/**
 * Com um parâmetro variádico no fim (`...resto`), agrupa os argumentos a partir dele num
 * literal de vetor de `qualquer`; sem ele, devolve os argumentos como estão.
 */
export function agruparArgumentosVariadicos(
    this: CompiladorLLVM,
    argumentos: ConstrutoInterface[],
    parametros: ParametroInterface[],
    hashArquivo: number,
    linha: number
): ConstrutoInterface[] {
    const ultimo = parametros?.[parametros.length - 1];
    if (ultimo?.abrangencia !== 'multiplo') return [...argumentos];
    const fixos = argumentos.slice(0, parametros.length - 1);
    const restantes = argumentos.slice(parametros.length - 1);
    return [...fixos, new Vetor(hashArquivo, linha, restantes, 'qualquer[]')];
}

// Resolve o ponteiro LLVM de uma função passada como argumento.
// Se for FuncaoConstruto (lambda), compila-a primeiro.
// Se for referência a função nomeada, carrega da pilha de escopo.
export async function resolverPonteiroDeFuncao(
    this: CompiladorLLVM,
    argumento: ConstrutoInterface,
    tiposParametrosEsperados: string[],
    tipoRetornoEsperado: string
): Promise<llvm.Value> {
    const nomeConstruct = argumento.constructor;
    if (nomeConstruct === FuncaoConstruto) {
        return await this.compilarLambda(
            argumento as FuncaoConstruto,
            tiposParametrosEsperados,
            tipoRetornoEsperado
        );
    }
    // Referência a função nomeada ou variável
    const resolvido = await argumento.aceitar(this);
    if (resolvido instanceof VariavelEscopo) {
        return resolvido.variavelLlvm;
    }
    return resolvido as llvm.Value;
}

// Compila uma função anônima (FuncaoConstruto) como função LLVM com nome único.
// Parâmetros sem tipo recebem o tipo esperado de tiposParametrosEsperados.
// O tipo de retorno esperado é usado para selecionar o tipo LLVM correto.
export async function compilarLambda(
    this: CompiladorLLVM,
    construto: FuncaoConstruto,
    tiposParametrosEsperados: string[],
    tipoRetornoEsperado: string
): Promise<llvm.Function> {
    const nomeLambda = `__lambda_${this.contadorLambda++}`;

    // Monta tipos dos parâmetros: usa a anotação do parâmetro ou o tipo esperado.
    const tiposParamStr: string[] = construto.parametros.map((p, i) => {
        const tipo =
            p.tipoDado && p.tipoDado !== 'qualquer' ? p.tipoDado : (tiposParametrosEsperados[i] ?? 'número');
        return tipo;
    });
    const tiposParamLlvm = tiposParamStr.map((t) => this.obterTipoLlvm(t));

    // Tipo de retorno: usa o declarado ou o esperado.
    // Sem tipo declarado, o avaliador marca a função anônima como 'qualquer' ou 'vazio':
    // nesses casos vale o tipo esperado por quem recebe a função.
    const tipoRetornoStr =
        construto.tipo && construto.tipo !== 'qualquer' && construto.tipo !== 'vazio'
            ? construto.tipo
            : tipoRetornoEsperado;
    const tipoRetornoLlvm = this.obterTipoLlvm(tipoRetornoStr);

    const tipoFuncao = llvm.FunctionType.get(tipoRetornoLlvm, tiposParamLlvm, false);
    const funcaoLlvm = llvm.Function.Create(
        tipoFuncao,
        llvm.Function.LinkageTypes.ExternalLinkage,
        nomeLambda,
        this.modulo
    );
    this.registrarFuncaoDeleguaArc(funcaoLlvm, nomeLambda, tipoRetornoStr);

    // Metadados de depuração: cria DISubprogram para este lambda.
    const linhaLambda = construto.linha ?? 0;
    this.criarSubprogramaDebug(funcaoLlvm, nomeLambda, linhaLambda);

    // Escopo: mapeia parâmetros para os argumentos LLVM da função.
    const mapaVariaveis: Map<string, VariavelEscopo> = new Map();
    for (const [i, param] of construto.parametros.entries()) {
        const argLlvm = funcaoLlvm.getArg(i);
        mapaVariaveis.set(param.nome.lexema, VariavelEscopo.deParametro(argLlvm, param, tiposParamStr[i]));
    }

    // Salva e restaura ponto de inserção e tipo de retorno corrente.
    const blocoAnterior = this.montador.GetInsertBlock();
    const tipoRetornoAnterior = this.tipoRetornoFuncaoAtual;
    this.tipoRetornoFuncaoAtual = tipoRetornoStr;

    this.pilhaVariaveisEscopo.empilhar(mapaVariaveis);
    await this.visitarCorpoFuncao(construto, funcaoLlvm);
    this.encerrarQuadroArc();
    this.pilhaVariaveisEscopo.removerUltimo();

    this.finalizarSubprogramaDebug();
    this.tipoRetornoFuncaoAtual = tipoRetornoAnterior;
    this.montador.SetInsertPoint(blocoAnterior);

    return funcaoLlvm;
}

export async function carregarArgumentoTexto(this: CompiladorLLVM, argumento: ConstrutoInterface): Promise<llvm.Value> {
    const resolvido = await argumento.aceitar(this);
    if (resolvido instanceof VariavelEscopo) {
        return this.montador.CreateLoad(this.montador.getPtrTy(), resolvido.variavelLlvm, 'load_arg_texto');
    }
    return resolvido as llvm.Value;
}

export async function carregarArgumentoInteiro(this: CompiladorLLVM, argumento: ConstrutoInterface): Promise<llvm.Value> {
    const resolvido = await argumento.aceitar(this);
    let valor: llvm.Value;
    if (resolvido instanceof VariavelEscopo) {
        const tipoLlvm = this.obterTipoLlvm(resolvido.tipo ?? argumento.tipo ?? 'inteiro');
        // Parâmetros escalares chegam por valor (Argument não é ponteiro) — só carrega se
        // variavelLlvm realmente for ponteiro (alloca local).
        valor = tipoEhPonteiro(resolvido.variavelLlvm.getType())
            ? this.montador.CreateLoad(tipoLlvm, resolvido.variavelLlvm, 'load_arg_int')
            : resolvido.variavelLlvm;
    } else {
        valor = resolvido as llvm.Value;
    }
    // Converte double → i32 se necessário (literais inteiros chegam como double no Delégua).
    // Compara o construtor em vez de usar isDoubleTy() para evitar "Illegal invocation"
    // em subclasses Napi.
    if (valor.getType()?.constructor === llvm.Type) {
        return this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), 'double_para_int');
    }
    // `qualquer` (ponteiro): convertido pela etiqueta em tempo de execução.
    if (valor.getType()?.constructor === llvm.PointerType) {
        return this.converterQualquerPara(valor, 'inteiro');
    }
    return valor;
}

export async function chamarAleatorioEntre(this: CompiladorLLVM, argumentos: ConstrutoInterface[]): Promise<llvm.Value> {
    const a = await this.carregarArgumentoNumero(argumentos[0]);
    const b = await this.carregarArgumentoNumero(argumentos[1]);
    return this.montador.CreateCall(this.funcaoAleatorioEntre, [a, b]);
}

export async function carregarArgumentoNumero(this: CompiladorLLVM, argumento: ConstrutoInterface): Promise<llvm.Value> {
    const resolvido = await argumento.aceitar(this);
    let valor: llvm.Value;
    if (resolvido instanceof VariavelEscopo) {
        const tipoLlvm = this.obterTipoLlvm(resolvido.tipo ?? argumento.tipo ?? 'número');
        // Parâmetros escalares chegam por valor (Argument não é ponteiro) — só carrega se
        // variavelLlvm realmente for ponteiro (alloca local).
        valor = tipoEhPonteiro(resolvido.variavelLlvm.getType())
            ? this.montador.CreateLoad(tipoLlvm, resolvido.variavelLlvm, 'load_arg_num')
            : resolvido.variavelLlvm;
    } else {
        valor = resolvido as llvm.Value;
    }
    // `qualquer` (ponteiro): convertido pela etiqueta em tempo de execução.
    if (valor.getType()?.constructor === llvm.PointerType) {
        return this.converterQualquerPara(valor, 'número');
    }
    // Converte i32 → double se necessário
    if ((resolvido instanceof VariavelEscopo ? resolvido.tipo : argumento.tipo) === 'inteiro') {
        return this.montador.CreateSIToFP(valor, this.montador.getDoubleTy(), 'int_para_double');
    }
    return valor;
}

// Carrega um argumento lógico como int C de 32 bits (0/1).
export async function carregarArgumentoLogicoComoInteiro(this: CompiladorLLVM, argumento: ConstrutoInterface): Promise<llvm.Value> {
    const resolvido = await argumento.aceitar(this);
    let valor: llvm.Value;
    if (resolvido instanceof VariavelEscopo) {
        const tipoLlvm = this.obterTipoLlvm(resolvido.tipo || 'lógico');
        valor = tipoEhPonteiro(resolvido.variavelLlvm.getType())
            ? this.montador.CreateLoad(tipoLlvm, resolvido.variavelLlvm, 'load_arg_logico')
            : resolvido.variavelLlvm;
    } else {
        valor = resolvido as llvm.Value;
    }
    const tipo = valor.getType();
    if (tipo.isIntegerTy(32)) return valor;
    if (tipo.isIntegerTy(1) || tipo.isIntegerTy(8)) {
        return this.montador.CreateZExt(valor, this.montador.getInt32Ty(), 'logico_para_int');
    }
    if (tipo.isIntegerTy(64)) return this.montador.CreateTrunc(valor, this.montador.getInt32Ty(), 'longo_para_int');
    // double: compara o construtor em vez de isDoubleTy() (ver carregarArgumentoInteiro).
    if (tipo?.constructor === llvm.Type) {
        return this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), 'numero_para_int');
    }
    return valor;
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarExpressaoDeChamada: typeof compilarExpressaoDeChamada;
        visitarExpressaoDeChamada: typeof compilarExpressaoDeChamada;
        agruparArgumentosVariadicos: typeof agruparArgumentosVariadicos;
        resolverPonteiroDeFuncao: typeof resolverPonteiroDeFuncao;
        compilarLambda: typeof compilarLambda;
        carregarArgumentoTexto: typeof carregarArgumentoTexto;
        carregarArgumentoInteiro: typeof carregarArgumentoInteiro;
        chamarAleatorioEntre: typeof chamarAleatorioEntre;
        carregarArgumentoNumero: typeof carregarArgumentoNumero;
        carregarArgumentoLogicoComoInteiro: typeof carregarArgumentoLogicoComoInteiro;
    }
}

export const membrosChamadas = {
    compilarExpressaoDeChamada,
    visitarExpressaoDeChamada: compilarExpressaoDeChamada,
    agruparArgumentosVariadicos,
    resolverPonteiroDeFuncao,
    compilarLambda,
    carregarArgumentoTexto,
    carregarArgumentoInteiro,
    chamarAleatorioEntre,
    carregarArgumentoNumero,
    carregarArgumentoLogicoComoInteiro,
};
