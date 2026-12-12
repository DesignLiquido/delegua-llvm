import { AcessoElementoMatriz, AcessoIndiceVariavel, AtribuicaoPorIndice, AtribuicaoPorIndicesMatriz, Binario, Literal, Para, Variavel, Vetor } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { AcessoIndiceOuMatrizDialeto } from '../interfaces';
import { ErroCompilador } from '../erros/erro-compilador';
import { tipoEhVetor, tipoEhDicionario, tipoElementoVetor, ehValorLlvm, tipoEhPonteiro } from '../ajudantes';
import { ELEMENTOS_ESCALARES, chamarMetodoVetor } from '../colecoes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Acesso e escrita por índice (`v[i]`, `d["k"]`, `t[i]`, `m[i, j]`) e a verificação de limites.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarExpressaoAcessoIndiceVariavel(this: CompiladorLLVM, expressao: AcessoIndiceVariavel): Promise<any> {
    const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
    const alvoBruto =
        expressaoTipada.entidadeChamada ??
        expressaoTipada.entidade ??
        expressaoTipada.variavel ??
        expressaoTipada.objeto;
    const indiceBruto = expressaoTipada.indice ?? expressaoTipada.índice;

    const alvoResolvido = alvoBruto?.aceitar ? await alvoBruto.aceitar(this) : alvoBruto;
    const indiceResolvido = indiceBruto?.aceitar ? await indiceBruto.aceitar(this) : indiceBruto;

    // Quando alvoResolvido é llvm.Value bruto (ex.: acesso encadeado isto.simbolos[i]),
    // infere o tipo via AST e encapsula diretamente em VariavelEscopo sem alloca temporária.
    // O valor bruto já é %Vetor* — não deve ser armazenado em alloca antes de passar para GEP.
    let alvoParaIndice: any = alvoResolvido;
    if (!(alvoResolvido instanceof VariavelEscopo) && ehValorLlvm(alvoResolvido)) {
        const tipoInferido = alvoBruto ? this.resolverTipoConstruto(alvoBruto as ConstrutoInterface) : null;
        if (tipoInferido && (tipoInferido === 'texto' || tipoEhDicionario(tipoInferido) || tipoEhVetor(tipoInferido))) {
            // Um vetor devolvido por função ou método (`fonte.versoes()[0]`) chega como
            // %Vetor por valor: o GEP precisa do endereço.
            const valorAlvo = tipoEhVetor(tipoInferido)
                ? this.ponteiroParaVetor(alvoResolvido)
                : (alvoResolvido as llvm.Value);
            alvoParaIndice = new VariavelEscopo(valorAlvo, undefined, tipoInferido);
        }
    }

    // Caminho LLVM IR: texto[inteiro] → char exposto como ptr para buffer [2 x i8].
    if (alvoParaIndice instanceof VariavelEscopo && alvoParaIndice.tipo === 'texto') {
        const varLlvmTexto = alvoParaIndice.variavelLlvm as llvm.Value;
        const construtorInstTexto = varLlvmTexto.constructor;
        // AllocaInst/GEPInst/Argument são ptr* → precisa de load (parâmetros texto usam a
        // mesma convenção de dupla indireção). LoadInst/CallInst já são o ptr direto.
        const ehPtrDiretoTexto =
            construtorInstTexto !== llvm.GetElementPtrInst &&
            (construtorInstTexto !== llvm.AllocaInst && construtorInstTexto !== llvm.GlobalVariable) &&
            construtorInstTexto !== llvm.Argument;
        const textoPtr = ehPtrDiretoTexto
            ? varLlvmTexto
            : this.montador.CreateLoad(this.montador.getPtrTy(), varLlvmTexto, 'txt_ptr');

        let indiceValor: llvm.Value;
        if (indiceBruto instanceof Literal && typeof indiceBruto.valor === 'number') {
            indiceValor = ConstantInt.get(this.contexto, new APInt(32, Math.trunc(indiceBruto.valor)));
        } else if (indiceResolvido instanceof VariavelEscopo) {
            const tipoIdx = indiceResolvido.tipo ?? 'inteiro';
            const tipoIdxLlvm = this.obterTipoLlvm(tipoIdx);
            const idxCarregado = this.montador.CreateLoad(tipoIdxLlvm, indiceResolvido.variavelLlvm, 'txt_idx');
            indiceValor =
                tipoIdx === 'número'
                    ? this.montador.CreateFPToSI(idxCarregado, this.montador.getInt32Ty(), 'txt_idx_i')
                    : this.indiceComoInteiro(idxCarregado, 'txt');
        } else {
            // Expressões como `i + 1` podem chegar como double.
            indiceValor = this.indiceComoInteiro(indiceResolvido as llvm.Value, 'txt');
        }

        // Texto gerenciado com o caractere `indiceValor` (em caracteres, não bytes):
        // sobrevive ao retorno da função e é liberado pelo ARC.
        const heapBuf = this.caractereDeTexto(textoPtr, indiceValor);

        const alocPtr = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'txt_char_ptr_alloca');
        this.montador.CreateStore(heapBuf, alocPtr);
        return Promise.resolve(new VariavelEscopo(alocPtr, undefined, 'texto'));
    }

    // Caminho LLVM IR: dicionário (literal {} ou campo `qualquer` populado com {})
    // acessado por chave texto — delega para o tempo de execução de hash.
    if (alvoParaIndice instanceof VariavelEscopo && tipoEhDicionario(alvoParaIndice.tipo)) {
        const dictPtr = this.resolverPonteiroDireto(alvoParaIndice);
        const chavePtr = this.resolverPonteiroDireto(indiceResolvido);
        const valorObtido = this.montador.CreateCall(
            this.funcaoDicionarioObter,
            [dictPtr, chavePtr],
            'dict_obtido'
        );
        return Promise.resolve(valorObtido);
    }

    // Caminho LLVM IR: vetor com struct %Vetor na memória.
    if (alvoParaIndice instanceof VariavelEscopo && tipoEhVetor(alvoParaIndice.tipo)) {
        const alvoResolvido = alvoParaIndice;
        const tipoElementoStr = tipoElementoVetor(alvoResolvido.tipo);
        const tipoElemento = this.obterTipoLlvm(tipoElementoStr);

        // Verifica se o índice é um contador não-negativo (habilita flag nuw).
        const nomeIndice = indiceBruto instanceof Variavel ? indiceBruto.simbolo?.lexema : undefined;
        const indiceNaoNegativo = nomeIndice ? this.contadoresNaoNegativos.has(nomeIndice) : false;

        // Resolve o índice como valor LLVM i32 (GEP exige índice inteiro).
        const indiceBrutoI32 = this.resolverIndiceVetorComoI32(indiceBruto, indiceResolvido, 'f');

        // Carrega o ponteiro de elementos (com cache para evitar loads redundantes).
        const nomeVetorBase = alvoBruto instanceof Variavel ? alvoBruto.simbolo?.lexema : undefined;
        const nomeVetor =
            nomeVetorBase && nomeVetorBase.length > 0
                ? nomeVetorBase
                : this.extrairNomeValorLlvm(alvoResolvido.variavelLlvm);
        const vetorPtr = this.ponteiroParaVetor(alvoResolvido);
        // Literal não negativo: a verificação de limite continua, mas a correção de negativos não.
        const literalNaoNegativo =
            indiceBruto instanceof Literal && typeof indiceBruto.valor === 'number' && indiceBruto.valor >= 0;
        const indiceValor = this.verificarIndiceLeituraVetor(
            vetorPtr,
            indiceBrutoI32,
            indiceNaoNegativo || literalNaoNegativo
        );
        const ptrElementos = this.carregarPonteiroElementosVetor(nomeVetor, vetorPtr);

        // GEP para o elemento, com flag nuw quando o índice é garantidamente não-negativo.
        const gepElemento = this.montador.CreateInBoundsGEP(
            tipoElemento,
            ptrElementos,
            [indiceValor],
            'ptr_elemento',
            indiceNaoNegativo
        );

        const elementoCarregado = this.montador.CreateLoad(tipoElemento, gepElemento, 'elemento');
        return Promise.resolve(elementoCarregado);
    }

    // Caminho JS (interpretador): alvo já é array ou string.
    const alvoFinal = alvoResolvido instanceof VariavelEscopo ? alvoResolvido.variavelLlvm : alvoResolvido;

    if (Array.isArray(alvoFinal) || typeof alvoFinal === 'string') {
        return Promise.resolve(alvoFinal[indiceResolvido]);
    }

    // Alvo `qualquer` (ex.: parâmetro sem tipo): vetor, dicionário ou texto, conforme a
    // etiqueta em tempo de execução (qualquer.ts).
    if (ehValorLlvm(alvoFinal) && (indiceResolvido instanceof VariavelEscopo || ehValorLlvm(indiceResolvido))) {
        return this.obterIndiceQualquer(
            this.operandoComoQualquer(alvoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
            this.operandoComoQualquer(indiceResolvido as llvm.Value | VariavelEscopo, this.resolverTipoConstruto(indiceBruto))
        );
    }

    const erroIndice = new ErroCompilador(`visitarExpressaoAcessoIndiceVariavel: tipo de alvo não suportado (${typeof alvoFinal}).`);
    erroIndice.linha = expressao.linha;
    erroIndice.arquivo = this.arquivoDeSimbolo((alvoBruto as any)?.simbolo);
    throw erroIndice;
}

export async function compilarExpressaoAcessoElementoMatriz(this: CompiladorLLVM, expressao: AcessoElementoMatriz): Promise<any> {
    const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
    const matrizBruta =
        expressaoTipada.entidadeChamada ??
        expressaoTipada.entidade ??
        expressaoTipada.variavel ??
        expressaoTipada.objeto;
    const indiceLinhaBruto = expressaoTipada.indicePrimario ?? expressaoTipada.indiceLinha ?? expressaoTipada.linha;
    const indiceColunaBruto =
        expressaoTipada.indiceSecundario ?? expressaoTipada.indiceColuna ?? expressaoTipada.coluna;

    const matrizResolvida = matrizBruta?.aceitar ? await matrizBruta.aceitar(this) : matrizBruta;
    const linhaResolvida = indiceLinhaBruto?.aceitar ? await indiceLinhaBruto.aceitar(this) : indiceLinhaBruto;
    const colunaResolvida = indiceColunaBruto?.aceitar ? await indiceColunaBruto.aceitar(this) : indiceColunaBruto;

    const matrizFinal = matrizResolvida instanceof VariavelEscopo ? matrizResolvida.variavelLlvm : matrizResolvida;

    if (Array.isArray(matrizFinal) && Array.isArray(matrizFinal[linhaResolvida])) {
        return Promise.resolve(matrizFinal[linhaResolvida][colunaResolvida]);
    }

    return Promise.resolve(undefined);
}

export async function compilarExpressaoAtribuicaoPorIndice(this: CompiladorLLVM, expressao: AtribuicaoPorIndice): Promise<any> {
    // Atribuição composta em elemento de elemento ou de propriedade (`d["a"][0] += 1`,
    // `p.v[0] += 1`): desde Delégua 1.30, o avaliador entrega `AtribuicaoPorIndice` com o
    // operador, e o valor é `Binario(elemento, +=, x)`. Vira a atribuição simples equivalente.
    if (expressao.simboloOperador) {
        const composto = expressao.valor as Binario;
        return await this.atribuirElementoComOperador(
            expressao.hashArquivo,
            expressao.linha,
            expressao.objeto,
            expressao.indice,
            this.operadorSimplesDeComposto(expressao.simboloOperador),
            composto.direita,
            composto.esquerda
        );
    }

    const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
    const alvoBruto =
        expressaoTipada.entidadeChamada ??
        expressaoTipada.entidade ??
        expressaoTipada.variavel ??
        expressaoTipada.objeto;
    const indiceBruto = expressaoTipada.indice ?? expressaoTipada.índice;
    const valorBruto = expressaoTipada.valor;

    const alvoResolvido = alvoBruto?.aceitar ? await alvoBruto.aceitar(this) : alvoBruto;
    const indiceResolvido = indiceBruto?.aceitar ? await indiceBruto.aceitar(this) : indiceBruto;
    const valorResolvido = valorBruto?.aceitar ? await valorBruto.aceitar(this) : valorBruto;

    // Mesma inferência de tipo usada na leitura (visitarExpressaoAcessoIndiceVariavel):
    // um alvo bruto (ex.: campo de struct `qualquer` já carregado) não vem com tipo
    // anexado, então precisa ser encapsulado em VariavelEscopo para cair nos caminhos
    // de vetor/dicionário abaixo.
    let alvoParaIndiceEscrita: any = alvoResolvido;
    if (!(alvoResolvido instanceof VariavelEscopo) && ehValorLlvm(alvoResolvido)) {
        const tipoInferido = alvoBruto ? this.resolverTipoConstruto(alvoBruto as ConstrutoInterface) : null;
        if (tipoInferido && (tipoEhDicionario(tipoInferido) || tipoEhVetor(tipoInferido))) {
            alvoParaIndiceEscrita = new VariavelEscopo(alvoResolvido as llvm.Value, undefined, tipoInferido);
        }
    }

    // Caminho LLVM IR: escrita por chave texto em dicionário (literal {} ou campo `qualquer`).
    if (alvoParaIndiceEscrita instanceof VariavelEscopo && tipoEhDicionario(alvoParaIndiceEscrita.tipo)) {
        const dictPtr = this.resolverPonteiroDireto(alvoParaIndiceEscrita);
        const chavePtr = this.resolverPonteiroDireto(indiceResolvido);
        const valorPtr = this.embalarValorParaDicionario(valorResolvido);
        this.montador.CreateCall(this.funcaoDicionarioDefinir, [dictPtr, chavePtr, valorPtr]);
        return Promise.resolve(valorPtr);
    }

    // Caminho LLVM IR: escrita por índice em vetor com struct %Vetor.
    if (alvoParaIndiceEscrita instanceof VariavelEscopo && tipoEhVetor(alvoParaIndiceEscrita.tipo)) {
        const alvoResolvidoVetor = alvoParaIndiceEscrita;
        const tipoElementoStr = tipoElementoVetor(alvoResolvidoVetor.tipo);
        const tipoElemento = this.obterTipoLlvm(tipoElementoStr);

        // Variável de tipo composto anotado (`var v: inteiro[]`): elemento incompatível
        // lança a exceção do núcleo em vez de ser convertido.
        if (alvoResolvidoVetor.tipoExplicito && alvoBruto instanceof Variavel) {
            this.verificarElementoVetorTipado(
                alvoBruto.simbolo.lexema,
                alvoResolvidoVetor.tipo,
                valorResolvido,
                this.resolverTipoConstruto(valorBruto as ConstrutoInterface)
            );
        }

        // Resolve o índice como valor LLVM i32.
        const indiceValor = this.resolverIndiceVetorComoI32(indiceBruto, indiceResolvido, 'store');

        // Escreve via tempo de execução em vez de um GEP cru sobre o ponteiro de elementos
        // atual: `delegua_vetor_definir_indice` cresce (realoca) o vetor quando
        // `indiceValor` está além do tamanho atual, e devolve o endereço de destino
        // já válido. Sem isso, atribuição por índice além da capacidade (ex.: usar
        // `vetor[indice] = valor` para empilhar, como em PilhaEscoposExecucao no
        // MVP autointerpretador de `delegua-delegua`) escreve fora dos limites do
        // buffer alocado — corrompendo o heap silenciosamente em vez de crescer.
        const tamElemento = this.constTamElem(tipoElementoStr);
        const vetorPtr = this.ponteiroParaVetor(alvoResolvidoVetor);
        const gepElemento = this.montador.CreateCall(
            this.funcaoVetorDefinirIndice,
            [vetorPtr, indiceValor, tamElemento],
            'ptr_elem_store'
        );
        // Invalida o cache de ponteiro de elementos (mesma convenção de `.adicionar()`
        // em chamarMetodoVetor): uma realocação pode ter movido o buffer.
        this.cachePointerVetor.clear();

        // Resolve o valor a armazenar. Para elementos de instância de classe e vetores,
        // só carrega se a origem for AllocaInst/GEP (ptr* que aponta PARA o valor);
        // Argument/CallInst/LoadInst já SÃO o ponteiro direto.
        let valorFinal: llvm.Value;
        if (tipoElementoStr === 'qualquer') {
            // Vetor de `qualquer`: o elemento é um valor etiquetado (escalares em caixa).
            valorFinal = this.operandoComoQualquer(
                valorResolvido as llvm.Value | VariavelEscopo,
                this.resolverTipoConstruto(valorBruto as ConstrutoInterface)
            );
        } else if (
            ELEMENTOS_ESCALARES.has(tipoElementoStr) &&
            (valorResolvido instanceof VariavelEscopo || ehValorLlvm(valorResolvido))
        ) {
            valorFinal = this.escalarParaElemento(
                valorResolvido as llvm.Value | VariavelEscopo,
                this.resolverTipoConstruto(valorBruto as ConstrutoInterface),
                tipoElementoStr
            );
        } else if (valorResolvido instanceof VariavelEscopo) {
            const construtorInstValor = valorResolvido.variavelLlvm?.constructor;
            const ehPonteiroDiretoUnico =
                this.ehTipoObjeto(valorResolvido.tipo) || tipoEhVetor(valorResolvido.tipo);
            const origemPrecisaCarregar = ehPonteiroDiretoUnico
                ? (construtorInstValor === llvm.AllocaInst || construtorInstValor === llvm.GlobalVariable) || construtorInstValor === llvm.GetElementPtrInst
                : (construtorInstValor === llvm.AllocaInst || construtorInstValor === llvm.GlobalVariable) ||
                  construtorInstValor === llvm.GetElementPtrInst ||
                  construtorInstValor === llvm.Argument;
            valorFinal =
                !tipoEhPonteiro(tipoElemento) || origemPrecisaCarregar
                    ? this.montador.CreateLoad(tipoElemento, valorResolvido.variavelLlvm, 'val_store')
                    : valorResolvido.variavelLlvm;
        } else {
            valorFinal = valorResolvido as llvm.Value;
        }

        // Converte o tipo do valor para o tipo do elemento do vetor, se necessário.
        const construtorTipoValor = valorFinal.getType()?.constructor;
        const construtorTipoElemento = tipoElemento?.constructor;
        if (construtorTipoValor !== construtorTipoElemento) {
            if (construtorTipoValor === llvm.Type && construtorTipoElemento === llvm.IntegerType) {
                // double → inteiro (ex.: literal numérico em vetor de inteiros).
                valorFinal = this.montador.CreateFPToSI(valorFinal, tipoElemento, 'val_fptosi');
            } else if (construtorTipoValor === llvm.IntegerType && construtorTipoElemento === llvm.Type) {
                // inteiro → double (ex.: literal inteiro em vetor de números).
                valorFinal = this.montador.CreateSIToFP(valorFinal, tipoElemento, 'val_sitofp');
            }
        } else {
            // Inteiros de larguras diferentes (`inteiro` num vetor de `longo`).
            valorFinal = this.coagirEscalar(valorFinal, tipoElemento, 'val_elem');
        }

        if (this.elementoVetorGerenciado(tipoElementoStr)) {
            // Vetor gerenciado: retém o novo elemento e libera o sobrescrito (buracos
            // criados por definir_indice já vêm zerados).
            this.emitirArcAtribuir(gepElemento, valorFinal);
        } else {
            this.montador.CreateStore(valorFinal, gepElemento);
        }
        return Promise.resolve(valorFinal);
    }

    // Caminho JS (interpretador).
    const alvoFinal = alvoResolvido instanceof VariavelEscopo ? alvoResolvido.variavelLlvm : alvoResolvido;

    if (Array.isArray(alvoFinal)) {
        alvoFinal[indiceResolvido] = valorResolvido;
        return Promise.resolve(valorResolvido);
    }

    // Alvo `qualquer` (ex.: parâmetro sem tipo): vetor ou dicionário, conforme a etiqueta
    // em tempo de execução (qualquer.ts).
    if (
        ehValorLlvm(alvoFinal) &&
        (indiceResolvido instanceof VariavelEscopo || ehValorLlvm(indiceResolvido)) &&
        (valorResolvido instanceof VariavelEscopo || ehValorLlvm(valorResolvido))
    ) {
        const valorQualquer = this.operandoComoQualquer(
            valorResolvido as llvm.Value | VariavelEscopo,
            this.resolverTipoConstruto(valorBruto as ConstrutoInterface)
        );
        this.definirIndiceQualquer(
            this.operandoComoQualquer(alvoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
            this.operandoComoQualquer(
                indiceResolvido as llvm.Value | VariavelEscopo,
                this.resolverTipoConstruto(indiceBruto as ConstrutoInterface)
            ),
            valorQualquer
        );
        return Promise.resolve(valorQualquer);
    }

    return Promise.resolve(valorResolvido);
}

export async function compilarExpressaoAtribuicaoPorIndicesMatriz(this: CompiladorLLVM, expressao: AtribuicaoPorIndicesMatriz): Promise<any> {
    const expressaoTipada = expressao as unknown as AcessoIndiceOuMatrizDialeto;
    const matrizBruta =
        expressaoTipada.entidadeChamada ??
        expressaoTipada.entidade ??
        expressaoTipada.variavel ??
        expressaoTipada.objeto;
    const indiceLinhaBruto = expressaoTipada.indicePrimario ?? expressaoTipada.indiceLinha ?? expressaoTipada.linha;
    const indiceColunaBruto =
        expressaoTipada.indiceSecundario ?? expressaoTipada.indiceColuna ?? expressaoTipada.coluna;
    const valorBruto = expressaoTipada.valor;

    const matrizResolvida = matrizBruta?.aceitar ? await matrizBruta.aceitar(this) : matrizBruta;
    const linhaResolvida = indiceLinhaBruto?.aceitar ? await indiceLinhaBruto.aceitar(this) : indiceLinhaBruto;
    const colunaResolvida = indiceColunaBruto?.aceitar ? await indiceColunaBruto.aceitar(this) : indiceColunaBruto;
    const valorResolvido = valorBruto?.aceitar ? await valorBruto.aceitar(this) : valorBruto;

    const matrizFinal = matrizResolvida instanceof VariavelEscopo ? matrizResolvida.variavelLlvm : matrizResolvida;

    if (Array.isArray(matrizFinal) && Array.isArray(matrizFinal[linhaResolvida])) {
        matrizFinal[linhaResolvida][colunaResolvida] = valorResolvido;
    }

    return Promise.resolve(valorResolvido);
}

/**
 * Leitura por índice com as regras do interpretador: índices negativos contam a partir do
 * fim, e uma posição inexistente lança "Índice do vetor fora do intervalo." (em vez de ler
 * fora do buffer). Devolve o índice normalizado, já verificado.
 */
export function verificarIndiceLeituraVetor(
    this: CompiladorLLVM,
    vetorPtr: llvm.Value,
    indice: llvm.Value,
    indiceNaoNegativo: boolean
): llvm.Value {
    const i32 = this.montador.getInt32Ty();
    const campoTamanho = this.montador.CreateInBoundsGEP(
        this.tipoEstruturaVetor,
        vetorPtr,
        [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, 1))],
        'ptr_campo_tamanho'
    );
    const tamanho = this.montador.CreateLoad(i32, campoTamanho, 'tamanho_vetor');
    let indiceNormalizado = indice;
    if (!indiceNaoNegativo) {
        const ehNegativo = this.montador.CreateICmpSLT(indice, ConstantInt.get(this.contexto, new APInt(32, 0)), 'indice_negativo');
        indiceNormalizado = this.montador.CreateSelect(
            ehNegativo,
            this.montador.CreateAdd(indice, tamanho, 'indice_do_fim'),
            indice,
            'indice_normalizado'
        );
    }
    // Comparação sem sinal: um índice ainda negativo vira um número grande e também falha.
    const dentro = this.montador.CreateICmpULT(indiceNormalizado, tamanho, 'indice_dentro');
    const funcao = this.montador.GetInsertBlock().getParent();
    const blocoFalha = llvm.BasicBlock.Create(this.contexto, 'indice_fora', funcao);
    const blocoContinua = llvm.BasicBlock.Create(this.contexto, 'indice_ok', funcao);
    this.montador.CreateCondBr(dentro, blocoContinua, blocoFalha);
    this.montador.SetInsertPoint(blocoFalha);
    this.montador.CreateCall(
        this.obterFuncaoRuntime('delegua_vetor_indice_fora_do_intervalo', llvm.Type.getVoidTy(this.contexto), []),
        []
    );
    this.montador.CreateUnreachable();
    this.montador.SetInsertPoint(blocoContinua);
    return indiceNormalizado;
}

// Carrega o ponteiro de elementos de um vetor, usando cache para evitar loads redundantes.
export function carregarPonteiroElementosVetor(this: CompiladorLLVM, nomeVetor: string, vetorPtr: llvm.Value): llvm.Value {
    const blocoAtual = this.montador.GetInsertBlock();
    if (this.cacheBlocoAtual !== blocoAtual) {
        this.cachePointerVetor.clear();
        this.cacheBlocoAtual = blocoAtual;
    }
    const cached = this.cachePointerVetor.get(nomeVetor);
    if (cached) return cached;

    const idx0 = ConstantInt.get(this.contexto, new APInt(32, 0));
    const tipoPonteiro = llvm.PointerType.get(this.contexto, 0);
    const gepCampoPtr = this.montador.CreateInBoundsGEP(
        this.tipoEstruturaVetor,
        vetorPtr,
        [idx0, ConstantInt.get(this.contexto, new APInt(32, 0))],
        'ptr_campo_elementos'
    );
    const ptrElementos = this.montador.CreateLoad(tipoPonteiro, gepCampoPtr, 'ptr_elementos');
    this.cachePointerVetor.set(nomeVetor, ptrElementos);
    return ptrElementos;
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarExpressaoAcessoIndiceVariavel: typeof compilarExpressaoAcessoIndiceVariavel;
        visitarExpressaoAcessoIndiceVariavel: typeof compilarExpressaoAcessoIndiceVariavel;
        compilarExpressaoAcessoElementoMatriz: typeof compilarExpressaoAcessoElementoMatriz;
        visitarExpressaoAcessoElementoMatriz: typeof compilarExpressaoAcessoElementoMatriz;
        compilarExpressaoAtribuicaoPorIndice: typeof compilarExpressaoAtribuicaoPorIndice;
        visitarExpressaoAtribuicaoPorIndice: typeof compilarExpressaoAtribuicaoPorIndice;
        compilarExpressaoAtribuicaoPorIndicesMatriz: typeof compilarExpressaoAtribuicaoPorIndicesMatriz;
        visitarExpressaoAtribuicaoPorIndicesMatriz: typeof compilarExpressaoAtribuicaoPorIndicesMatriz;
        verificarIndiceLeituraVetor: typeof verificarIndiceLeituraVetor;
        carregarPonteiroElementosVetor: typeof carregarPonteiroElementosVetor;
    }
}

export const membrosIndices = {
    compilarExpressaoAcessoIndiceVariavel,
    visitarExpressaoAcessoIndiceVariavel: compilarExpressaoAcessoIndiceVariavel,
    compilarExpressaoAcessoElementoMatriz,
    visitarExpressaoAcessoElementoMatriz: compilarExpressaoAcessoElementoMatriz,
    compilarExpressaoAtribuicaoPorIndice,
    visitarExpressaoAtribuicaoPorIndice: compilarExpressaoAtribuicaoPorIndice,
    compilarExpressaoAtribuicaoPorIndicesMatriz,
    visitarExpressaoAtribuicaoPorIndicesMatriz: compilarExpressaoAtribuicaoPorIndicesMatriz,
    verificarIndiceLeituraVetor,
    carregarPonteiroElementosVetor,
};
