import { Literal, Se } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import { MicroAvaliadorSintatico } from '@designliquido/delegua/avaliador-sintatico';
import { MicroLexador } from '@designliquido/delegua/lexador';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { tipoEhDicionario, tipoEhPonteiro, tipoEhVetor } from './ajudantes';
import { ErroCompilador } from './erros/erro-compilador';
import { OperandoInterface } from './interfaces';
import { VariavelEscopo } from './variavel-escopo';
import type { CompiladorLLVM } from './compilador-llvm';

/**
 * Texto: métodos embutidos (`maiusculo`, `dividir`...), a função `texto()`, interpolação
 * (`"${nome}"`), formatos de `leia` e ponteiros de texto nunca nulos. Implementado como mixin
 * de CompiladorLLVM.
 */

// Magia do cabeçalho ARC (ver bibliotecas/arc.h: DELEGUA_ARC_MAGIA).
const ARC_MAGIA = 0xa4c0de1a;

/**
 * Literal de texto imortal: global constante `{ i32 -1, i32 magia, ptr null, [N x i8] }` com o
 * mesmo layout de `ArcCabecalho` + bytes, devolvendo o endereço dos bytes. Assim todo `texto`
 * literal tem cabeçalho ARC válido (rc < 0: reter/liberar não fazem nada) e continua sendo um
 * `char*` comum para printf e FFI. Deduplicado por conteúdo no módulo.
 */
export function literalTextoArc(
    this: CompiladorLLVM,
    valor: string,
    descritor: 'delegua_descritor_texto' | 'delegua_descritor_caractere' = 'delegua_descritor_texto'
): llvm.Value {
    // Caracteres (`'a'`) e textos (`"a"`) iguais são globais diferentes: o descritor os distingue.
    const chaveCache = descritor === 'delegua_descritor_texto' ? valor : `\u0000caractere:${valor}`;
    const existente = this.cacheLiteraisTextoArc.get(chaveCache);
    if (existente) return existente;

    const i32 = llvm.Type.getInt32Ty(this.contexto);
    const ptr = llvm.PointerType.get(this.contexto, 0);
    const bytes = llvm.ConstantDataArray.getString(this.contexto, valor, true);
    const tipo = llvm.StructType.get(this.contexto, [i32, i32, ptr, bytes.getType()]);
    const inicial = llvm.ConstantStruct.get(tipo, [
        ConstantInt.get(this.contexto, new APInt(32, -1, true)),
        ConstantInt.get(this.contexto, new APInt(32, ARC_MAGIA)),
        // Descritor de texto: identifica o literal quando guardado como `qualquer`.
        this.obterDescritorQualquer(descritor) as unknown as llvm.Constant,
        bytes,
    ]);
    const global = new llvm.GlobalVariable(
        this.modulo,
        tipo,
        true,
        llvm.GlobalValue.LinkageTypes.PrivateLinkage,
        inicial,
        `texto_arc_${this.cacheLiteraisTextoArc.size}`
    );
    const zero = ConstantInt.get(this.contexto, new APInt(32, 0));
    // GEP de constantes: o IRBuilder dobra em expressão constante, sem emitir instrução.
    const endereco = this.montador.CreateInBoundsGEP(
        tipo,
        global,
        [zero, ConstantInt.get(this.contexto, new APInt(32, 3)), zero],
        'texto_arc'
    );
    this.cacheLiteraisTextoArc.set(chaveCache, endereco);
    return endereco;
}

export function obterLiteralTextoSeguro(this: CompiladorLLVM, valor: string, _sufixoNome: string): llvm.Value {
    return this.literalTextoArc(valor);
}

export function garantirPonteiroTextoNaoNulo(
    this: CompiladorLLVM,
    textoPtr: llvm.Value,
    sufixoNome: string
): llvm.Value {
    const nuloPtr = llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value;
    const vazio = this.obterLiteralTextoSeguro('', `texto_vazio_${sufixoNome}`);
    const ehNulo = this.montador.CreateICmpEQ(textoPtr, nuloPtr, `texto_nulo_${sufixoNome}`);
    return this.montador.CreateSelect(ehNulo, vazio, textoPtr, `texto_seguro_${sufixoNome}`);
}

/** `verdadeiro` ou `falso`, como no interpretador. O valor é um lógico (i1) ou um int C (0/1). */
export function textoDeLogico(this: CompiladorLLVM, valor: llvm.Value): llvm.Value {
    const condicao = valor.getType().isIntegerTy(1) ? valor : this.inteiroParaLogico(valor, 'texto_logico_cond');
    return this.montador.CreateSelect(
        condicao,
        this.literalTextoArc('verdadeiro'),
        this.literalTextoArc('falso'),
        'texto_logico'
    );
}

/**
 * Operando de uma concatenação, de `escreva` ou de uma interpolação como texto, com a mesma
 * representação do interpretador (um texto nulo aparece como `nulo`).
 */
export function textoParaExibir(this: CompiladorLLVM, operando: OperandoInterface, sufixoNome: string): llvm.Value {
    const tipoLlvm = operando.valor?.getType?.();
    if (tipoLlvm && !tipoEhPonteiro(tipoLlvm)) {
        if (tipoLlvm.isIntegerTy(1)) return this.textoDeLogico(operando.valor);
        if (tipoLlvm.isIntegerTy(32)) return this.montador.CreateCall(this.funcaoTextoDeInteiro, [operando.valor]);
        if (tipoLlvm.isIntegerTy(64)) {
            const funcao = this.obterFuncaoRuntime('texto_de_longo', this.montador.getPtrTy(), [
                llvm.Type.getInt64Ty(this.contexto),
            ]);
            return this.montador.CreateCall(funcao, [operando.valor]);
        }
        if (tipoLlvm.constructor === llvm.Type && tipoLlvm.isDoubleTy()) {
            return this.montador.CreateCall(this.funcaoTextoDeNumero, [operando.valor]);
        }
    }
    const temDescritor =
        tipoEhVetor(operando.tipo) || tipoEhDicionario(operando.tipo) || this.ehTipoObjeto(operando.tipo);
    if (tipoLlvm && temDescritor) return this.converterQualquerPara(operando.valor, 'texto');
    if (operando.tipo === 'nulo') return this.literalTextoArc('nulo');
    if (tipoLlvm && (operando.tipo === 'texto' || operando.tipo === 'qualquer')) {
        const nulo = llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value;
        const ehNulo = this.montador.CreateICmpEQ(operando.valor, nulo, `texto_nulo_${sufixoNome}`);
        return this.montador.CreateSelect(
            ehNulo,
            this.literalTextoArc('nulo'),
            operando.valor,
            `texto_seguro_${sufixoNome}`
        );
    }
    return this.normalizarOperandoParaTextoSeguro(operando, sufixoNome);
}

export function normalizarOperandoParaTextoSeguro(
    this: CompiladorLLVM,
    operando: OperandoInterface,
    sufixoNome: string
): llvm.Value {
    if (operando.tipo === 'nulo') {
        return this.obterLiteralTextoSeguro('', `texto_nulo_${sufixoNome}`);
    }

    const tipoLlvm = operando.valor?.getType?.();
    const ehLogico = operando.tipo === 'lógico' || operando.tipo === 'logico';
    if (tipoLlvm?.isIntegerTy?.(1) || (ehLogico && tipoLlvm?.constructor === llvm.IntegerType)) {
        return this.textoDeLogico(operando.valor);
    }

    if (!tipoEhPonteiro(tipoLlvm)) {
        return this.obterLiteralTextoSeguro('<nao-texto>', `texto_nao_texto_${sufixoNome}`);
    }

    if (operando.tipo === 'texto' || operando.tipo === 'qualquer') {
        return this.garantirPonteiroTextoNaoNulo(operando.valor, sufixoNome);
    }

    // Ponteiro não textual (objeto, vetor etc.): evita uso como C-string e crash de %s/strcmp.
    return this.obterLiteralTextoSeguro(`<${operando.tipo || 'ponteiro'}>`, `texto_tipo_${sufixoNome}`);
}

export async function chamarMetodoTexto(
    this: CompiladorLLVM,
    nomeMetodo: string,
    objetoPtr: llvm.Value,
    argumentos: ConstrutoInterface[],
    linha?: number
): Promise<llvm.Value> {
    // Carrega o char* real a partir do ponteiro da variável
    const strPtr = this.montador.CreateLoad(this.montador.getPtrTy(), objetoPtr, 'load_texto');
    const ptr = this.montador.getPtrTy();
    const i32 = this.montador.getInt32Ty();

    switch (nomeMetodo) {
        case 'maiusculo':
            return this.montador.CreateCall(this.funcaoTextoMaiusculo, [strPtr]);

        case 'minusculo':
            return this.montador.CreateCall(this.funcaoTextoMinusculo, [strPtr]);

        case 'inclui': {
            const sub = await this.carregarArgumentoTexto(argumentos[0]);
            const encontrado = this.montador.CreateCall(this.funcaoTextoInclui, [strPtr, sub]);
            return this.inteiroParaLogico(encontrado, 'texto_inclui');
        }

        case 'subtexto': {
            const inicio = await this.carregarArgumentoInteiro(argumentos[0]);
            // Sem o fim: até o final do texto (em caracteres).
            const fim = argumentos[1]
                ? await this.carregarArgumentoInteiro(argumentos[1])
                : this.tamanhoDeTexto(strPtr);
            return this.montador.CreateCall(this.funcaoTextoSubtexto, [strPtr, inicio, fim]);
        }

        case 'substituir': {
            const de = await this.carregarArgumentoTexto(argumentos[0]);
            const para = await this.carregarArgumentoTexto(argumentos[1]);
            return this.montador.CreateCall(this.funcaoTextoSubstituir, [strPtr, de, para]);
        }

        case 'tamanho': {
            return this.tamanhoDeTexto(strPtr);
        }

        case 'aparar':
        case 'apararInicio':
        case 'apararInício':
        case 'apararFim':
        case 'inverter': {
            const nomesC: { [metodo: string]: string } = {
                aparar: 'delegua_texto_aparar',
                apararInicio: 'delegua_texto_aparar_inicio',
                apararInício: 'delegua_texto_aparar_inicio',
                apararFim: 'delegua_texto_aparar_fim',
                inverter: 'delegua_texto_inverter',
            };
            const funcao = this.obterFuncaoRuntime(nomesC[nomeMetodo], ptr, [ptr]);
            return this.montador.CreateCall(funcao, [strPtr]);
        }

        case 'concatenar': {
            const outro = await this.carregarArgumentoTexto(argumentos[0]);
            const funcao = this.obterFuncaoRuntime('delegua_texto_concatenar', ptr, [ptr, ptr]);
            return this.montador.CreateCall(funcao, [strPtr, outro]);
        }

        case 'dividir': {
            // dividir(delimitador = "", limite = 0) → texto[]
            const delimitador = argumentos[0]
                ? await this.carregarArgumentoTexto(argumentos[0])
                : this.literalTextoArc('');
            const limite = argumentos[1]
                ? await this.carregarArgumentoInteiro(argumentos[1])
                : ConstantInt.get(this.contexto, new APInt(32, 0));
            const funcao = this.obterFuncaoRuntime('delegua_texto_dividir', ptr, [ptr, ptr, i32]);
            return this.montador.CreateCall(funcao, [strPtr, delimitador, limite], 'texto_dividido');
        }

        case 'encontrar': {
            // encontrar(subtexto, inicio = 0) → inteiro (-1 se não encontrar)
            const sub = await this.carregarArgumentoTexto(argumentos[0]);
            const inicio = argumentos[1]
                ? await this.carregarArgumentoInteiro(argumentos[1])
                : ConstantInt.get(this.contexto, new APInt(32, 0));
            const funcao = this.obterFuncaoRuntime('delegua_texto_encontrar', i32, [ptr, ptr, i32]);
            return this.montador.CreateCall(funcao, [strPtr, sub, inicio]);
        }

        case 'fatiar': {
            // fatiar(inicio, fim?) → texto; limites negativos contam a partir do fim.
            const inicio = argumentos[0]
                ? await this.carregarArgumentoInteiro(argumentos[0])
                : ConstantInt.get(this.contexto, new APInt(32, 0));
            const fim = argumentos[1]
                ? await this.carregarArgumentoInteiro(argumentos[1])
                : ConstantInt.get(this.contexto, new APInt(32, 0x7fffffff));
            const funcao = this.obterFuncaoRuntime('delegua_texto_fatiar', ptr, [ptr, i32, i32]);
            return this.montador.CreateCall(funcao, [strPtr, inicio, fim], 'texto_fatia');
        }

        case 'encontrarUltimo':
        case 'encontrarÚltimo': {
            // encontrarUltimo(subtexto, indiceFim?) → inteiro (-1 se não encontrar)
            const sub = await this.carregarArgumentoTexto(argumentos[0]);
            const limite = argumentos[1]
                ? await this.carregarArgumentoInteiro(argumentos[1])
                : ConstantInt.get(this.contexto, new APInt(32, 0x7fffffff));
            const funcao = this.obterFuncaoRuntime('delegua_texto_encontrar_ultimo', i32, [ptr, ptr, i32]);
            return this.montador.CreateCall(funcao, [strPtr, sub, limite]);
        }

        case 'comecaCom':
        case 'começaCom':
        case 'terminaCom': {
            const nomeC = nomeMetodo === 'terminaCom' ? 'delegua_texto_termina_com' : 'delegua_texto_comeca_com';
            const afixo = await this.carregarArgumentoTexto(argumentos[0]);
            const funcao = this.obterFuncaoRuntime(nomeC, i32, [ptr, ptr]);
            const resultado = this.montador.CreateCall(funcao, [strPtr, afixo]);
            return this.inteiroParaLogico(resultado, nomeMetodo);
        }

        default: {
            const erroTexto = new ErroCompilador(`Método de texto '${nomeMetodo}' não implementado.`);
            erroTexto.linha = linha;
            erroTexto.tamanhoToken = nomeMetodo.length;
            throw erroTexto;
        }
    }
}

export async function chamarFuncaoTexto(this: CompiladorLLVM, argumentos: ConstrutoInterface[]): Promise<llvm.Value> {
    const argumento = argumentos[0];
    const resolvido = await argumento.aceitar(this);

    let valor: llvm.Value;
    let tipo: string;

    if (resolvido instanceof VariavelEscopo && this.herdaDeExcecao(resolvido.tipo)) {
        return this.mensagemDeExcecao(this.carregarPtrClasseSePreciso(resolvido), resolvido.tipo);
    }
    if (this.ehOperandoQualquer(argumento, resolvido)) {
        // `qualquer`: a conversão depende da etiqueta em tempo de execução (qualquer.ts).
        return this.converterQualquerPara(this.operandoComoQualquer(resolvido as llvm.Value | VariavelEscopo, 'qualquer'), 'texto');
    }
    if (resolvido instanceof VariavelEscopo) {
        tipo = resolvido.tipo ?? argumento.tipo ?? 'número';
        // Parâmetros escalares (inteiro/número/lógico) chegam por valor (Argument não é
        // ponteiro) — só carrega se variavelLlvm realmente for um ponteiro (alloca local
        // ou parâmetro texto/qualquer/dicionário de dupla indireção).
        valor = tipoEhPonteiro(resolvido.variavelLlvm.getType())
            ? this.montador.CreateLoad(this.obterTipoLlvm(tipo), resolvido.variavelLlvm, 'load_texto_arg')
            : resolvido.variavelLlvm;
    } else {
        valor = resolvido as llvm.Value;
        tipo = argumento.tipo ?? 'número';
    }

    // Se já é texto, retorna o ponteiro diretamente
    if (tipo === 'texto') {
        return valor;
    }

    // O tipo LLVM do valor decide a conversão quando ele contradiz o tipo inferido (ex.:
    // retorno de método ou campo de estrutura cujo tipo o avaliador não conhece, que
    // chega aqui como 'número' por padrão).
    const tipoLlvmValor = valor.getType();
    if (tipoLlvmValor.isIntegerTy(64)) {
        const funcao = this.obterFuncaoRuntime('texto_de_longo', this.montador.getPtrTy(), [
            llvm.Type.getInt64Ty(this.contexto),
        ]);
        return this.montador.CreateCall(funcao, [valor]);
    }
    if (tipoLlvmValor.isIntegerTy(1)) {
        return this.textoDeLogico(valor);
    }
    if (tipoLlvmValor.isIntegerTy(8)) {
        valor = this.montador.CreateZExt(valor, this.montador.getInt32Ty(), 'byte_para_int');
        return this.montador.CreateCall(this.funcaoTextoDeInteiro, [valor]);
    }
    if (tipoLlvmValor.isIntegerTy(32)) {
        return this.montador.CreateCall(this.funcaoTextoDeInteiro, [valor]);
    }
    if (tipoEhPonteiro(tipoLlvmValor)) {
        return valor;
    }

    // inteiro → texto (usa %d para evitar notação científica)
    if (tipo === 'inteiro') {
        // Literal inteiro sem tipo explícito chega como double do parser do Delégua
        if (tipo !== 'inteiro' || argumento.tipo === 'número') {
            valor = this.montador.CreateFPToSI(valor, this.montador.getInt32Ty(), 'double_para_int_texto');
        }
        return this.montador.CreateCall(this.funcaoTextoDeInteiro, [valor]);
    }

    // número (double) → texto
    // Se a variável era inteiro mas não temos conversão ainda, eleva para double
    if (tipo === 'inteiro') {
        valor = this.montador.CreateSIToFP(valor, this.montador.getDoubleTy(), 'int_para_double_texto');
    }
    return this.montador.CreateCall(this.funcaoTextoDeNumero, [valor]);
}

export function parsearTemplateString(
    this: CompiladorLLVM,
    modelo: string
): Array<string | { nomeVar: string } | { expressao: string }> {
    const partes: Array<string | { nomeVar: string } | { expressao: string }> = [];
    const regex = /\$\{(.*?)\}/g;
    let ultimaPos = 0;
    let correspondencia: RegExpExecArray;

    while ((correspondencia = regex.exec(modelo)) !== null) {
        if (correspondencia.index > ultimaPos) {
            partes.push(modelo.slice(ultimaPos, correspondencia.index));
        }
        const conteudo = correspondencia[1].trim();
        // Só um nome, ou uma expressão (`${pessoa.nome}`, `${a + 1}`).
        partes.push(/^[a-zA-Z_À-ÿ][\wÀ-ÿ]*$/.test(conteudo) ? { nomeVar: conteudo } : { expressao: conteudo });
        ultimaPos = correspondencia.index + correspondencia[0].length;
    }

    if (ultimaPos < modelo.length) {
        partes.push(modelo.slice(ultimaPos));
    }

    return partes;
}

/** O analisador de interpolações não dá tipo aos literais: o tipo sai do valor. */
function tiparLiterais(no: unknown): void {
    if (!no || typeof no !== 'object') return;
    if (no instanceof Literal && (!no.tipo || no.tipo === 'qualquer')) {
        const tipos: { [tipo: string]: string } = { string: 'texto', number: 'número', boolean: 'lógico' };
        no.tipo = (tipos[typeof no.valor] ?? 'nulo') as typeof no.tipo;
        return;
    }
    Object.values(no).forEach(tiparLiterais);
}

/** Construto de uma expressão interpolada, pelo mesmo analisador do interpretador. */
function analisarExpressaoInterpolada(expressao: string): ConstrutoInterface {
    const resultado = new MicroAvaliadorSintatico().analisar(new MicroLexador().mapear(expressao), -1);
    const construto = resultado.declaracoes[0] as unknown as ConstrutoInterface | undefined;
    if (resultado.erros.length > 0 || !construto) {
        const detalhe = resultado.erros[0]?.message;
        throw new ErroCompilador(
            `Expressão interpolada inválida: '\${${expressao}}'.${detalhe ? ` ${detalhe}` : ''}`
        );
    }
    tiparLiterais(construto);
    return construto;
}

export async function resolverTextoInterpolado(this: CompiladorLLVM, modelo: string): Promise<llvm.Value> {
    const partes = this.parsearTemplateString(modelo);
    const segmentosFormato: string[] = [];
    const argumentos: llvm.Value[] = [];

    for (const parte of partes) {
        if (typeof parte === 'string') {
            // Escapa '%' em trechos estáticos para que não seja interpretado pelo printf
            segmentosFormato.push(parte.replace(/%/g, '%%'));
        } else if ('expressao' in parte) {
            const construto = analisarExpressaoInterpolada(parte.expressao);
            segmentosFormato.push('%s');
            argumentos.push(
                this.converterQualquerPara(
                    this.operandoComoQualquer(await construto.aceitar(this), this.resolverTipoConstruto(construto)),
                    'texto'
                )
            );
        } else {
            const varEscopo = this.pilhaVariaveisEscopo.obterValor(parte.nomeVar);
            this.registrarUsoGlobal(varEscopo);
            const tipo = varEscopo.tipo ?? 'número';
            const formato = this.printfFormatos.get(tipo);
            if (!formato && !this.tipoEhOpaco(tipo)) {
                // `qualquer`, vetores, dicionários e objetos: a representação depende da etiqueta.
                segmentosFormato.push('%s');
                argumentos.push(this.converterQualquerPara(this.operandoComoQualquer(varEscopo, tipo), 'texto'));
                continue;
            }
            segmentosFormato.push(formato ?? '%s');

            const tipoLlvm = this.obterTipoLlvm(tipo);
            // Parâmetro escalar: o próprio argumento é o valor.
            let valor: llvm.Value = tipoEhPonteiro(varEscopo.variavelLlvm.getType())
                ? this.montador.CreateLoad(tipoLlvm, varEscopo.variavelLlvm, `load_interp_${parte.nomeVar}`)
                : varEscopo.variavelLlvm;
            if (!formato || formato.includes('%s')) {
                valor = this.textoParaExibir(
                    { valor, tipo: tipo || 'texto' },
                    `interp_${parte.nomeVar}`
                );
            }
            argumentos.push(valor);
        }
    }

    const formatoFinal = segmentosFormato.join('');
    const formatoPtr = this.montador.CreateGlobalStringPtr(formatoFinal, 'fmt_interp', 0, this.modulo);

    return this.montador.CreateCall(this.funcaoFormatar, [formatoPtr, ...argumentos]);
}

export function buscarFormatoLeia(this: CompiladorLLVM, tipoDelegua: string): llvm.Constant {
    let formatoScanf = this.scanfFormatosCarregados.get(tipoDelegua);

    if (!formatoScanf) {
        const formatoString = this.scanfFormatos.get(tipoDelegua);
        formatoScanf = this.montador.CreateGlobalStringPtr(
            formatoString,
            `formato_leia_${tipoDelegua}`,
            0,
            this.modulo
        );
        this.scanfFormatosCarregados.set(tipoDelegua, formatoScanf);
    }

    return formatoScanf;
}

/** Tamanho de um texto em caracteres (pontos de código UTF-8), como no interpretador. */
export function tamanhoDeTexto(this: CompiladorLLVM, textoPtr: llvm.Value): llvm.Value {
    const funcao = this.obterFuncaoRuntime('delegua_texto_tamanho', this.montador.getInt32Ty(), [this.montador.getPtrTy()]);
    return this.montador.CreateCall(funcao, [textoPtr], 'texto_tamanho');
}

/** Caractere na posição `indice` (em caracteres) como texto gerenciado (+1). */
export function caractereDeTexto(this: CompiladorLLVM, textoPtr: llvm.Value, indice: llvm.Value): llvm.Value {
    const ptr = this.montador.getPtrTy();
    const funcao = this.obterFuncaoRuntime('delegua_texto_caractere_em', ptr, [ptr, this.montador.getInt32Ty()]);
    return this.montador.CreateCall(funcao, [textoPtr, indice], 'texto_caractere');
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module './compilador-llvm' {
    interface CompiladorLLVM {
        obterLiteralTextoSeguro: typeof obterLiteralTextoSeguro;
        literalTextoArc: typeof literalTextoArc;
        garantirPonteiroTextoNaoNulo: typeof garantirPonteiroTextoNaoNulo;
        textoDeLogico: typeof textoDeLogico;
        textoParaExibir: typeof textoParaExibir;
        normalizarOperandoParaTextoSeguro: typeof normalizarOperandoParaTextoSeguro;
        chamarMetodoTexto: typeof chamarMetodoTexto;
        chamarFuncaoTexto: typeof chamarFuncaoTexto;
        caractereDeTexto: typeof caractereDeTexto;
        tamanhoDeTexto: typeof tamanhoDeTexto;
        parsearTemplateString: typeof parsearTemplateString;
        resolverTextoInterpolado: typeof resolverTextoInterpolado;
        buscarFormatoLeia: typeof buscarFormatoLeia;
    }
}

export const membrosTexto = {
    obterLiteralTextoSeguro,
    literalTextoArc,
    garantirPonteiroTextoNaoNulo,
    textoDeLogico,
    textoParaExibir,
    normalizarOperandoParaTextoSeguro,
    chamarMetodoTexto,
    chamarFuncaoTexto,
    caractereDeTexto,
    tamanhoDeTexto,
    parsearTemplateString,
    resolverTextoInterpolado,
    buscarFormatoLeia,
};
