import { Continua, Enquanto, Fazer, Literal, Para, ParaCada, Sustar, Var, Variavel, Declaracao } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import { ContinuarQuebra } from '@designliquido/delegua/quebras';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { tipoEhVetor, tipoEhDicionario, tipoElementoVetor, ehValorLlvm, tipoEhPonteiro, incrementoEhPositivo } from '../ajudantes';
import { instanciarClasse } from '../classes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Laços: `enquanto`, `fazer ... enquanto`, `para`, `para cada`, e as saídas `sustar` e `continua`.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarDeclaracaoEnquanto(this: CompiladorLLVM, declaracao: Enquanto): Promise<any> {
    this.definirLocalizacaoDebug(declaracao.linha ?? 0, 0);
    const funcaoAtual = this.montador.GetInsertBlock().getParent();

    const blocoCond = llvm.BasicBlock.Create(this.contexto, 'enquanto_condicao', funcaoAtual);
    const blocoCorpo = llvm.BasicBlock.Create(this.contexto, 'enquanto_corpo', funcaoAtual);
    const blocoApos = llvm.BasicBlock.Create(this.contexto, 'enquanto_apos', funcaoAtual);

    this.montador.CreateBr(blocoCond);
    this.montador.SetInsertPoint(blocoCond);

    const condRaw = await declaracao.condicao.aceitar(this);
    const cond = this.carregarCondicao(condRaw, declaracao.condicao.tipo, 'enquanto_condicao_carga');

    this.montador.CreateCondBr(cond, blocoCorpo, blocoApos);

    this.montador.SetInsertPoint(blocoCorpo);
    this.pilhaBlocosLoop.push({ blocoSaida: blocoApos, blocoRetorno: blocoCond, tentesAtivos: this.pilhaTentes.length });
    await this.aceitarListaDeclaracoes(declaracao.corpo.declaracoes);
    this.pilhaBlocosLoop.pop();
    // O corpo pode terminar em `retorna`, `sustar` ou `continua` (bloco já terminado).
    if (!this.montador.GetInsertBlock().getTerminator()) {
        this.montador.CreateBr(blocoCond);
    }

    this.montador.SetInsertPoint(blocoApos);
    return Promise.resolve();
}

export async function compilarDeclaracaoFazer(this: CompiladorLLVM, declaracao: Fazer): Promise<any> {
    // Guarda: se o compilador não estiver inicializado (sem montador ativo),
    // percorre corpo e condição sem emitir CFG — compatível com testes de visitantes isolados.
    if (!this.montador) {
        await this.aceitarListaDeclaracoes(
            declaracao.caminhoFazer?.declaracoes
        );

        if (declaracao.condicaoEnquanto?.aceitar) {
            await declaracao.condicaoEnquanto.aceitar(this);
        } 

        return Promise.resolve();
    }

    const funcaoAtual = this.montador.GetInsertBlock().getParent();

    const blocoCorpo = llvm.BasicBlock.Create(this.contexto, 'fazer_corpo', funcaoAtual);
    const blocoCondicao = llvm.BasicBlock.Create(this.contexto, 'fazer_condicao', funcaoAtual);
    const blocoApos = llvm.BasicBlock.Create(this.contexto, 'fazer_apos', funcaoAtual);

    // Salta incondicionalmente para o corpo (executa pelo menos uma vez).
    this.montador.CreateBr(blocoCorpo);

    // Corpo do laço.
    this.montador.SetInsertPoint(blocoCorpo);
    this.pilhaBlocosLoop.push({ blocoSaida: blocoApos, blocoRetorno: blocoCondicao, tentesAtivos: this.pilhaTentes.length });
    await this.aceitarListaDeclaracoes(
        declaracao.caminhoFazer?.declaracoes
    );
    this.pilhaBlocosLoop.pop();
    // O corpo pode terminar em `retorna`, `sustar` ou `continua` (bloco já terminado).
    if (!this.montador.GetInsertBlock().getTerminator()) {
        this.montador.CreateBr(blocoCondicao);
    }

    // Avaliação da condição de continuação.
    this.montador.SetInsertPoint(blocoCondicao);
    const condicaoBruta = declaracao.condicaoEnquanto?.aceitar
        ? await declaracao.condicaoEnquanto.aceitar(this) : null;

    if (condicaoBruta !== null) {
        const tipoCond = declaracao.condicaoEnquanto?.tipo ?? 'lógico';
        const condicao = this.carregarCondicao(condicaoBruta, tipoCond, 'fazer_condicao_carga');
        this.montador.CreateCondBr(condicao, blocoCorpo, blocoApos);
    } else {
        // Condição ausente: laço infinito (improvável em Delégua, mas seguro).
        this.montador.CreateBr(blocoCorpo);
    }

    this.montador.SetInsertPoint(blocoApos);
    return Promise.resolve();
}

export async function compilarDeclaracaoPara(this: CompiladorLLVM, declaracao: Para): Promise<Promise<any> | void> {
    this.definirLocalizacaoDebug(declaracao.condicao?.linha ?? declaracao.linha ?? 0, 0);
    const funcaoAtual = this.montador.GetInsertBlock().getParent();

    // Detecta contadores garantidamente não-negativos para habilitar flags GEP nuw/nusw.
    const nomesContadoresAdicionados: string[] = [];
    for (const init of [].concat(declaracao.inicializador ?? [])) {
        if (init instanceof Var && init.inicializador instanceof Literal) {
            const valor = (init.inicializador as Literal).valor;
            if (
                typeof valor === 'number' &&
                valor >= 0 &&
                incrementoEhPositivo(declaracao.incrementar, init.simbolo.lexema)
            ) {
                this.contadoresNaoNegativos.add(init.simbolo.lexema);
                nomesContadoresAdicionados.push(init.simbolo.lexema);
            }
        }
    }

    for (const inicializador of [].concat(declaracao.inicializador ?? [])) {
        await inicializador.aceitar(this);
    }

    const blocoCabecaLoop = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_CABECA, funcaoAtual);
    const blocoCorpoLoop = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_CORPO, funcaoAtual);
    const blocoIncremento = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_INCREMENTO, funcaoAtual);
    const blocoAposLoop = llvm.BasicBlock.Create(this.contexto, this.NOMES_BLOCOS.PARA_APOS, funcaoAtual);

    this.montador.CreateBr(blocoCabecaLoop);
    this.montador.SetInsertPoint(blocoCabecaLoop);

    if (declaracao.condicao) {
        const condicaoRaw = await declaracao.condicao.aceitar(this);
        const condicao = this.carregarCondicao(
            condicaoRaw,
            declaracao.condicao.tipo,
            this.NOMES_BLOCOS.LOAD_CONDICAO_PARA
        );
        this.montador.CreateCondBr(condicao, blocoCorpoLoop, blocoAposLoop);
    } else {
        // Sem condição: só `sustar`, `retorna` ou uma exceção encerram o laço.
        this.montador.CreateBr(blocoCorpoLoop);
    }

    this.montador.SetInsertPoint(blocoCorpoLoop);
    this.pilhaBlocosLoop.push({ blocoSaida: blocoAposLoop, blocoRetorno: blocoIncremento, tentesAtivos: this.pilhaTentes.length });
    await this.processarDeclaracoesBloco(declaracao.corpo.declaracoes);
    this.pilhaBlocosLoop.pop();

    // O corpo pode terminar em `retorna`, `sustar` ou `continua` (bloco já terminado).
    if (!this.montador.GetInsertBlock().getTerminator()) {
        this.montador.CreateBr(blocoIncremento);
    }
    this.montador.SetInsertPoint(blocoIncremento);

    if (declaracao.incrementar) {
        await declaracao.incrementar.aceitar(this);
    }

    this.montador.CreateBr(blocoCabecaLoop);
    this.montador.SetInsertPoint(blocoAposLoop);

    // Remove contadores do conjunto ao sair do laço.
    for (const nome of nomesContadoresAdicionados) {
        this.contadoresNaoNegativos.delete(nome);
    }

    return Promise.resolve();
}

export async function compilarDeclaracaoParaCada(this: CompiladorLLVM, declaracao: ParaCada): Promise<any> {
    const variavelIteracao = declaracao.variavelIteracao;
    const corpo = declaracao.corpo?.declaracoes || [];
    const nomeElemento = this.extrairNomesVariaveisIteracao(variavelIteracao)[0] ?? 'elemento';

    let iteravelResolvido = declaracao.vetorOuDicionario?.aceitar ? await declaracao.vetorOuDicionario.aceitar(this) : declaracao.vetorOuDicionario;

    // Quando o iterável resolve para um llvm.Value bruto (ex.: acesso a propriedade de classe),
    // tenta inferir o tipo via AST. O gepPtr já é o struct-ptr direto — armazena sem indireção extra.
    if (!(iteravelResolvido instanceof VariavelEscopo) && ehValorLlvm(iteravelResolvido)) {
        const tipoInferido = declaracao.vetorOuDicionario ? this.resolverTipoConstruto(declaracao.vetorOuDicionario as ConstrutoInterface) : null;
        if (tipoInferido && tipoEhVetor(tipoInferido)) {
            iteravelResolvido = new VariavelEscopo(iteravelResolvido as llvm.Value, undefined, tipoInferido);
        } else if (tipoInferido === 'texto' && tipoEhPonteiro((iteravelResolvido as llvm.Value).getType())) {
            // Texto bruto (literal ou retorno de chamada) é o próprio char*: guarda-o num
            // slot para seguir a mesma convenção de dupla indireção das variáveis de texto.
            const slotTexto = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'para_cada_texto', true);
            this.montador.CreateStore(iteravelResolvido as llvm.Value, slotTexto);
            iteravelResolvido = new VariavelEscopo(slotTexto, undefined, 'texto');
        }
    }

    // `qualquer`: vetor, dicionário (chaves) ou texto (caracteres), escolhido pela etiqueta.
    let iteravelEhQualquer = false;
    const tipoIteravelQualquer =
        iteravelResolvido instanceof VariavelEscopo
            ? iteravelResolvido.variavelLlvm
                ? iteravelResolvido.tipo
                : undefined
            : ehValorLlvm(iteravelResolvido)
              ? this.resolverTipoConstruto(declaracao.vetorOuDicionario as ConstrutoInterface)
              : undefined;
    if (tipoIteravelQualquer === 'qualquer') {
        const ptr = this.montador.getPtrTy();
        const funcaoIteravel = this.obterFuncaoRuntime('delegua_qualquer_iteravel', ptr, [ptr]);
        const elementos = this.montador.CreateCall(
            funcaoIteravel,
            [this.operandoComoQualquer(iteravelResolvido, 'qualquer')],
            'para_cada_elementos'
        );
        iteravelResolvido = new VariavelEscopo(elementos, undefined, 'qualquer[]');
        iteravelEhQualquer = true;
    }

    // Fallback para iteráveis JS (caso não seja VariavelEscopo LLVM com variavelLlvm válida).
    if (!(iteravelResolvido instanceof VariavelEscopo) || !iteravelResolvido.variavelLlvm) {
        await this.executarCorpoParaCada(variavelIteracao, declaracao.vetorOuDicionario, corpo);
        return Promise.resolve();
    }

    // Dicionário: itera sobre as chaves, em ordem de inserção.
    if (tipoEhDicionario(iteravelResolvido.tipo)) {
        const dicionarioPtr = this.resolverPonteiroDireto(iteravelResolvido);
        const chaves = this.coletarDicionarioEmVetor('chaves', dicionarioPtr);
        iteravelResolvido = new VariavelEscopo(chaves, undefined, 'vetor<texto>');
    }

    const tipoIterable = iteravelResolvido.tipo ?? 'vetor';
    const ehTexto = tipoIterable === 'texto';
    const ehVetor = tipoEhVetor(tipoIterable);

    if (!ehTexto && !ehVetor) {
        // Tipo desconhecido: fallback.
        await this.executarCorpoParaCada(variavelIteracao, declaracao.vetorOuDicionario, corpo);
        return Promise.resolve();
    }

    const funcaoAtual = this.montador.GetInsertBlock().getParent();

    // Índice i = 0 na entrada da função.
    const alocIndice = this.criarAllocaNoBlocoEntrada(this.montador.getInt32Ty(), 'para_cada_i');
    this.montador.CreateStore(ConstantInt.get(this.contexto, new APInt(32, 0)), alocIndice);
    this.contadoresNaoNegativos.add(nomeElemento + '_i');

    // Tamanho do iterável.
    let tamanho: llvm.Value;
    let vetorPtr: llvm.Value;
    // O iterável fica retido num slot dono durante o laço: um temporário (`para cada x em
    // v.fatiar(1)`) seria liberado pela primeira instrução do corpo, e uma reatribuição da
    // variável iterada no corpo não deve liberar o vetor/texto que ainda está sendo percorrido.
    const slotIteravel = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), 'para_cada_iteravel', true);
    if (ehVetor) {
        vetorPtr = this.ponteiroParaVetor(iteravelResolvido);
        this.armazenarVariavelArc(slotIteravel, vetorPtr, tipoIterable);
        tamanho = this.montador.CreateCall(this.funcaoVetorTamanho, [vetorPtr], 'para_cada_tam');
    } else {
        // texto: strlen retorna i64; trunca para i32.
        // O slot (alloca, global, célula, campo ou parâmetro, que também é ptr*) guarda o texto.
        const textoPtr = this.montador.CreateLoad(
            this.montador.getPtrTy(),
            iteravelResolvido.variavelLlvm,
            'texto_ptr'
        );
        this.armazenarVariavelArc(slotIteravel, textoPtr, 'texto');
        // Em caracteres (pontos de código), como no interpretador.
        tamanho = this.tamanhoDeTexto(textoPtr);
    }

    // Blocos.
    const blocoCabeca = llvm.BasicBlock.Create(this.contexto, 'para_cada_cab', funcaoAtual);
    const blocoCorpo = llvm.BasicBlock.Create(this.contexto, 'para_cada_corpo', funcaoAtual);
    const blocoInc = llvm.BasicBlock.Create(this.contexto, 'para_cada_inc', funcaoAtual);
    const blocoApos = llvm.BasicBlock.Create(this.contexto, 'para_cada_apos', funcaoAtual);

    this.montador.CreateBr(blocoCabeca);

    // Cabeça: i < tamanho.
    this.montador.SetInsertPoint(blocoCabeca);
    const iAtual = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_atual');
    const condicao = this.montador.CreateICmpSLT(iAtual, tamanho, 'para_cada_cond');
    this.montador.CreateCondBr(condicao, blocoCorpo, blocoApos);

    // Corpo: declara variável de elemento no escopo.
    this.montador.SetInsertPoint(blocoCorpo);

    let alocElemento: llvm.AllocaInst;
    let tipoElementoStr: string;

    if (ehVetor) {
        tipoElementoStr = tipoElementoVetor(tipoIterable);
        const tipoElemLlvm = this.obterTipoLlvm(tipoElementoStr);
        alocElemento = this.criarAllocaNoBlocoEntrada(tipoElemLlvm, nomeElemento + '_val', true);

        const iCorpo = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_corpo');
        // TODO: Como obter o nome do vetor aqui?
        // (Um `qualquer` é iterado sobre outro vetor a cada laço: sem o cache da variável.)
        const nomeVetor = iteravelEhQualquer
            ? `__iteravel_${this.contadorIteraveis++}`
            : declaracao.vetorOuDicionario instanceof Variavel
                ? declaracao.vetorOuDicionario.simbolo.lexema
                : nomeElemento + '_vec';
        const ponteiroElementos = this.carregarPonteiroElementosVetor(nomeVetor, vetorPtr);
        const gepElem = this.montador.CreateInBoundsGEP(tipoElemLlvm, ponteiroElementos, [iCorpo], 'ptr_elem', true);
        const valorElementos = this.montador.CreateLoad(tipoElemLlvm, gepElem, nomeElemento + '_carregado');
        // Elemento gerenciado: a variável do laço retém o seu (o corpo pode remover o
        // elemento do vetor enquanto ainda o usa).
        this.armazenarVariavelArc(alocElemento, valorElementos, tipoElementoStr);
    } else {
        // texto: cada elemento é uma string alocada via tempo de execução (segura caso escape do laço).
        tipoElementoStr = 'texto';
        alocElemento = this.criarAllocaNoBlocoEntrada(this.montador.getPtrTy(), nomeElemento + '_ptr', true);

        const iCorpo = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_corpo');
        // Lê o texto retido antes do laço (mesmo texto cujo tamanho foi medido).
        const textoPtr2 = this.montador.CreateLoad(this.montador.getPtrTy(), slotIteravel, 'texto_ptr2');
        // Caractere `i` (em caracteres) como texto gerenciado próprio; o índice de
        // caracteres do texto fica em cache entre as iterações (texto.c).
        const charTexto = this.caractereDeTexto(textoPtr2, iCorpo);
        this.armazenarVariavelArc(alocElemento, charTexto, 'texto');
    }

    const escopoIteracao = new Map<string, VariavelEscopo>();
    if (ehVetor && this.ehTipoObjeto(tipoElementoStr)) {
        // Elementos de classe são ponteiros no vetor; carrega o ptr do alloca
        // para que variavelLlvm seja o object ptr direto, igual a instanciarClasse.
        const objPtr = this.montador.CreateLoad(
            this.montador.getPtrTy(),
            alocElemento as unknown as llvm.Value,
            nomeElemento + '_obj'
        );
        escopoIteracao.set(nomeElemento, new VariavelEscopo(objPtr, undefined, tipoElementoStr));
    } else {
        escopoIteracao.set(
            nomeElemento,
            new VariavelEscopo(alocElemento as unknown as llvm.Value, undefined, tipoElementoStr)
        );
    }
    this.pilhaVariaveisEscopo.empilhar(escopoIteracao);
    this.pilhaBlocosLoop.push({ blocoSaida: blocoApos, blocoRetorno: blocoInc, tentesAtivos: this.pilhaTentes.length });

    await this.processarDeclaracoesBloco(corpo);

    this.pilhaBlocosLoop.pop();
    this.pilhaVariaveisEscopo.removerUltimo();

    // O corpo pode terminar em `retorna` (bloco já terminado).
    if (!this.montador.GetInsertBlock().getTerminator()) this.montador.CreateBr(blocoInc);

    // Incremento: i++.
    this.montador.SetInsertPoint(blocoInc);
    const iInc = this.montador.CreateLoad(this.montador.getInt32Ty(), alocIndice, 'i_inc');
    const iMais1 = this.montador.CreateAdd(iInc, ConstantInt.get(this.contexto, new APInt(32, 1)), 'i_prox');
    this.montador.CreateStore(iMais1, alocIndice);
    this.montador.CreateBr(blocoCabeca);

    this.montador.SetInsertPoint(blocoApos);
    this.contadoresNaoNegativos.delete(nomeElemento + '_i');

    return Promise.resolve();
}

export function extrairNomesVariaveisIteracao(this: CompiladorLLVM, variavelIteracao: any): string[] {
    if (!variavelIteracao) {
        return [];
    }

    if (variavelIteracao.simbolo?.lexema) {
        return [variavelIteracao.simbolo.lexema];
    }

    if (variavelIteracao.primeiro && variavelIteracao.segundo) {
        return [variavelIteracao.primeiro?.valor, variavelIteracao.segundo?.valor].filter(Boolean);
    }

    return [];
}

export function criarVariavelEscopoIteracao(this: CompiladorLLVM, valor: any): VariavelEscopo {
    if (valor instanceof VariavelEscopo) {
        return valor;
    }

    if (valor?.variavelLlvm) {
        return valor as VariavelEscopo;
    }

    if (valor?.getType) {
        return new VariavelEscopo(valor as llvm.Value, undefined, 'qualquer');
    }

    return new VariavelEscopo(null as unknown as llvm.Value, undefined, 'qualquer');
}

export async function executarCorpoParaCada(
    this: CompiladorLLVM,
    variavelIteracao: any,
    vetorOuDicionario: any,
    corpo: Declaracao[] = []
): Promise<void> {
    const iteravelResolvido = vetorOuDicionario?.aceitar
        ? await vetorOuDicionario.aceitar(this)
        : vetorOuDicionario;
    const nomesIteracao = this.extrairNomesVariaveisIteracao(variavelIteracao);
    const iteracoes =
        Array.isArray(iteravelResolvido) && iteravelResolvido.length > 0 ? iteravelResolvido : [iteravelResolvido];

    for (const item of iteracoes) {
        const escopoIteracao = new Map<string, VariavelEscopo>();

        if (nomesIteracao.length >= 1) {
            escopoIteracao.set(nomesIteracao[0], this.criarVariavelEscopoIteracao(item));
        }

        if (nomesIteracao.length >= 2) {
            escopoIteracao.set(nomesIteracao[1], this.criarVariavelEscopoIteracao(item));
        }

        this.pilhaVariaveisEscopo.empilhar(escopoIteracao);

        try {
            await this.aceitarListaDeclaracoes(corpo);
        } finally {
            this.pilhaVariaveisEscopo.removerUltimo();
        }
    }
}

// Assíncrona (a interface é síncrona) porque a saída pode executar blocos `finalmente`.
export async function compilarExpressaoSustar(this: CompiladorLLVM, declaracao?: Sustar): Promise<any> {
    if (this.montador && this.pilhaBlocosLoop.length > 0) {
        const { blocoSaida, tentesAtivos } = this.pilhaBlocosLoop[this.pilhaBlocosLoop.length - 1];
        if (await this.emitirSaidaDeTentes(tentesAtivos ?? 0)) this.montador.CreateBr(blocoSaida);
        // Cria bloco morto para absorver instruções subsequentes no mesmo bloco (nunca alcançado).
        const funcaoAtual = this.montador.GetInsertBlock().getParent();
        const blocoMorto = llvm.BasicBlock.Create(this.contexto, 'sustar_morto', funcaoAtual);
        this.montador.SetInsertPoint(blocoMorto);
    }
}

// Assíncrona pelo mesmo motivo de visitarExpressaoSustar.
export async function compilarExpressaoContinua(this: CompiladorLLVM, _: Continua): Promise<any> {
    if (this.montador && this.pilhaBlocosLoop.length > 0) {
        const { blocoRetorno, tentesAtivos } = this.pilhaBlocosLoop[this.pilhaBlocosLoop.length - 1];
        if (await this.emitirSaidaDeTentes(tentesAtivos ?? 0)) this.montador.CreateBr(blocoRetorno);
        // Cria bloco morto para absorver instruções subsequentes no mesmo bloco (nunca alcançado).
        const funcaoAtual = this.montador.GetInsertBlock().getParent();
        const blocoMorto = llvm.BasicBlock.Create(this.contexto, 'continua_morto', funcaoAtual);
        this.montador.SetInsertPoint(blocoMorto);
    }
    return new ContinuarQuebra();
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoEnquanto: typeof compilarDeclaracaoEnquanto;
        visitarDeclaracaoEnquanto: typeof compilarDeclaracaoEnquanto;
        compilarDeclaracaoFazer: typeof compilarDeclaracaoFazer;
        visitarDeclaracaoFazer: typeof compilarDeclaracaoFazer;
        compilarDeclaracaoPara: typeof compilarDeclaracaoPara;
        visitarDeclaracaoPara: typeof compilarDeclaracaoPara;
        compilarDeclaracaoParaCada: typeof compilarDeclaracaoParaCada;
        visitarDeclaracaoParaCada: typeof compilarDeclaracaoParaCada;
        extrairNomesVariaveisIteracao: typeof extrairNomesVariaveisIteracao;
        criarVariavelEscopoIteracao: typeof criarVariavelEscopoIteracao;
        executarCorpoParaCada: typeof executarCorpoParaCada;
        compilarExpressaoSustar: typeof compilarExpressaoSustar;
        visitarExpressaoSustar: typeof compilarExpressaoSustar;
        compilarExpressaoContinua: typeof compilarExpressaoContinua;
        visitarExpressaoContinua: typeof compilarExpressaoContinua;
    }
}

export const membrosLacos = {
    compilarDeclaracaoEnquanto,
    visitarDeclaracaoEnquanto: compilarDeclaracaoEnquanto,
    compilarDeclaracaoFazer,
    visitarDeclaracaoFazer: compilarDeclaracaoFazer,
    compilarDeclaracaoPara,
    visitarDeclaracaoPara: compilarDeclaracaoPara,
    compilarDeclaracaoParaCada,
    visitarDeclaracaoParaCada: compilarDeclaracaoParaCada,
    extrairNomesVariaveisIteracao,
    criarVariavelEscopoIteracao,
    executarCorpoParaCada,
    compilarExpressaoSustar,
    visitarExpressaoSustar: compilarExpressaoSustar,
    compilarExpressaoContinua,
    visitarExpressaoContinua: compilarExpressaoContinua,
};
