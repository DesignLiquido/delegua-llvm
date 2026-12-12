import { AcessoIndiceVariavel, AcessoMetodoOuPropriedade, AtribuicaoMultipla, AtribuicaoPorIndice, Atribuir, Binario, Chamada, DefinirValor, FuncaoConstruto, Isto, Literal, Unario, Var, Variavel, AcessoPropriedade, Simbolo } from '@designliquido/delegua';
import { ConstrutoInterface, SimboloInterface } from '@designliquido/delegua/interfaces';
import llvm, { APInt, ConstantInt } from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { ErroCompilador } from '../erros/erro-compilador';
import { podeSerCaractere, tipoEhInteiroDelegua, tipoEhDicionario, ehValorLlvm, tipoEhPonteiro } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * Atribuições: simples (`x = v`), compostas (`x += v`, `v[i] **= 2`), múltiplas (`a, b = b, a`),
 * em propriedades (`obj.campo = v`), e `++`/`--` em membros, com avaliação única do objeto e do índice.
 * Implementado como mixin de CompiladorLLVM.
 */

export const OPERADORES_COMPOSTOS: ReadonlyMap<string, string> = new Map([
    ['MAIS_IGUAL', 'ADICAO'],
    ['MENOS_IGUAL', 'SUBTRACAO'],
    ['MULTIPLICACAO_IGUAL', 'MULTIPLICACAO'],
    ['DIVISAO_IGUAL', 'DIVISAO'],
    ['DIVISAO_INTEIRA_IGUAL', 'DIVISAO_INTEIRA'],
    ['MODULO_IGUAL', 'MODULO'],
    ['EXPONENCIACAO_IGUAL', 'EXPONENCIACAO'],
]);

/**
 * Declara uma variável temporária (oculta) com o valor do construto, e devolve a variável.
 * Usada quando um construto precisa ser avaliado uma única vez, mas usado mais de uma.
 */
export async function declararTemporaria(this: CompiladorLLVM, valor: ConstrutoInterface, rotulo: string): Promise<Variavel> {
    const simbolo = new Simbolo(
        'IDENTIFICADOR',
        `__${rotulo}_${this.contadorTemporarias++}`,
        null,
        Number(valor.linha ?? 0),
        valor.hashArquivo
    );
    const declaracao = new Var(simbolo, valor);
    await declaracao.aceitar(this);
    return new Variavel(valor.hashArquivo, simbolo, declaracao.tipo);
}

/**
 * Verdadeiro se avaliar o construto pode ter efeitos (chamadas, atribuições, `++`/`--`).
 * Funções anônimas não são percorridas: criá-las não executa o corpo.
 */
export function construtoTemEfeitos(this: CompiladorLLVM, construto: unknown): boolean {
    const visitados = new WeakSet<object>();
    const pendentes: unknown[] = [construto];
    while (pendentes.length > 0) {
        const atual = pendentes.pop();
        if (!atual || typeof atual !== 'object' || visitados.has(atual)) continue;
        visitados.add(atual);
        if (atual instanceof FuncaoConstruto) continue;
        if (
            atual instanceof Chamada ||
            atual instanceof Atribuir ||
            atual instanceof AtribuicaoPorIndice ||
            atual instanceof AtribuicaoMultipla ||
            atual instanceof DefinirValor
        ) {
            return true;
        }
        if (
            atual instanceof Unario &&
            ['INCREMENTAR', 'DECREMENTAR'].includes(atual.operador?.tipo)
        ) {
            return true;
        }
        for (const valor of Object.values(atual)) {
            if (valor && typeof valor === 'object') pendentes.push(valor);
        }
    }
    return false;
}

/** O próprio construto, se não tiver efeitos; senão uma temporária com o valor dele. */
export async function avaliarUmaVez(this: CompiladorLLVM, construto: ConstrutoInterface, rotulo: string): Promise<ConstrutoInterface> {
    return this.construtoTemEfeitos(construto) ? await this.declararTemporaria(construto, rotulo) : construto;
}

/** Operador simples (`ADICAO`...) de um operador composto (`MAIS_IGUAL`...). */
export function operadorSimplesDeComposto(this: CompiladorLLVM, simboloOperador: SimboloInterface): SimboloInterface {
    const operadorSimples = OPERADORES_COMPOSTOS.get(simboloOperador.tipo);
    if (!operadorSimples) {
        const erroOperador = new ErroCompilador(`Operador composto '${simboloOperador.tipo}' não suportado.`);
        erroOperador.linha = simboloOperador.linha;
        throw erroOperador;
    }
    return { ...simboloOperador, tipo: operadorSimples } as SimboloInterface;
}

/**
 * `objeto[indice] = objeto[indice] <operador> direita`, com o objeto e o índice avaliados
 * uma única vez (`v[p()] += 1` chama `p()` uma vez, como no interpretador).
 */
export async function atribuirElementoComOperador(
    this: CompiladorLLVM,
    hashArquivo: number,
    linha: number,
    objeto: ConstrutoInterface,
    indice: ConstrutoInterface,
    operador: SimboloInterface,
    direita: ConstrutoInterface,
    elementoOriginal?: ConstrutoInterface
): Promise<any> {
    const objetoFixo = await this.avaliarUmaVez(objeto, 'objeto_elemento');
    const indiceFixo = await this.avaliarUmaVez(indice, 'indice_elemento');
    const elemento = this.elementoComOperandos(hashArquivo, objetoFixo, indiceFixo, elementoOriginal);
    const valor = new Binario(hashArquivo, elemento, operador as Binario['operador'], direita);
    return await new AtribuicaoPorIndice(hashArquivo, linha, objetoFixo, indiceFixo, valor).aceitar(this);
}

/** `objeto[indice]` como leitura, com o tipo da leitura original quando houver. */
export function elementoComOperandos(
    this: CompiladorLLVM,
    hashArquivo: number,
    objeto: ConstrutoInterface,
    indice: ConstrutoInterface,
    elementoOriginal?: ConstrutoInterface
): AcessoIndiceVariavel {
    const original = elementoOriginal instanceof AcessoIndiceVariavel ? elementoOriginal : undefined;
    return new AcessoIndiceVariavel(
        hashArquivo,
        objeto,
        indice,
        original?.simboloFechamento,
        original?.tipo ?? (elementoOriginal as ConstrutoInterface | undefined)?.tipo
    );
}

/**
 * Atribuição composta (`n += x`, `v[i] -= x`, `o.campo *= x`) como a atribuição simples
 * equivalente (`n = n + x`...), para que valham as mesmas conversões. O avaliador entrega
 * `Atribuir(alvo, Binario(alvo, +=, x))`, com `indice` à parte quando o alvo é indexado.
 */
export async function compilarAtribuicaoComposta(this: CompiladorLLVM, expressao: Atribuir): Promise<any> {
    const { hashArquivo, linha } = expressao;
    const operador = this.operadorSimplesDeComposto(expressao.simboloOperador);
    const composto = expressao.valor as Binario;
    if (expressao.indice) {
        return await this.atribuirElementoComOperador(
            hashArquivo,
            linha,
            expressao.alvo,
            expressao.indice,
            operador,
            composto.direita,
            composto.esquerda
        );
    }
    const valor = new Binario(hashArquivo, composto.esquerda, operador as Binario['operador'], composto.direita);
    const alvo = expressao.alvo;
    if (alvo instanceof AcessoMetodoOuPropriedade) {
        return await new DefinirValor(hashArquivo, linha, alvo.objeto, alvo.simbolo, valor).aceitar(this);
    }
    return await new Atribuir(hashArquivo, alvo, valor).aceitar(this);
}

/**
 * `++`/`--` em elemento (`v[i]++`), propriedade (`p.n--`) ou variável sem tipo numérico
 * escalar (`qualquer`, `longo`): grava o novo valor, como no interpretador (Delégua 1.30),
 * com o objeto e o índice avaliados uma única vez. Com `nulo`, a soma lança o erro do
 * interpretador. A forma posfixada devolve o valor anterior; a prefixada, o novo.
 */
export async function incrementarOuDecrementarMembro(this: CompiladorLLVM, expressao: Unario): Promise<llvm.Value> {
    const { hashArquivo } = expressao;
    const linha = Number(expressao.linha ?? 0);
    const operando = expressao.operando;
    const operador = {
        ...expressao.operador,
        tipo: expressao.operador.tipo === 'INCREMENTAR' ? 'ADICAO' : 'SUBTRACAO',
        lexema: expressao.operador.tipo === 'INCREMENTAR' ? '+' : '-',
    } as Binario['operador'];
    const um = new Literal(hashArquivo, linha, 1, 'inteiro');
    const posfixado = expressao.incidenciaOperador === 'DEPOIS';

    let leitura: ConstrutoInterface;
    let gravar: (valor: ConstrutoInterface) => Promise<unknown>;
    if (operando instanceof AcessoIndiceVariavel) {
        const objetoFixo = await this.avaliarUmaVez(operando.entidadeChamada, 'objeto_elemento');
        const indiceFixo = await this.avaliarUmaVez(operando.indice, 'indice_elemento');
        leitura = this.elementoComOperandos(hashArquivo, objetoFixo, indiceFixo, operando);
        gravar = (valor) =>
            new AtribuicaoPorIndice(hashArquivo, linha, objetoFixo, indiceFixo, valor).aceitar(this);
    } else if (operando instanceof Variavel) {
        leitura = operando;
        gravar = (valor) => new Atribuir(hashArquivo, operando, valor).aceitar(this);
    } else {
        const acesso = operando as AcessoMetodoOuPropriedade;
        const objetoFixo = await this.avaliarUmaVez(acesso.objeto, 'objeto_propriedade');
        leitura = new AcessoMetodoOuPropriedade(hashArquivo, objetoFixo, acesso.simbolo, acesso.tipo);
        gravar = (valor) => new DefinirValor(hashArquivo, linha, objetoFixo, acesso.simbolo, valor).aceitar(this);
    }

    // Valor sem tipo: `nulo` é erro, com o operador `++`/`--` na mensagem (e não o `+` da soma).
    const tipoLeitura = this.resolverTipoConstruto(leitura);
    if (!tipoLeitura || tipoLeitura === 'qualquer' || tipoLeitura === 'nulo') {
        const ptr = this.montador.getPtrTy();
        const valorAtual = this.operandoComoQualquer(await leitura.aceitar(this), tipoLeitura || 'qualquer');
        this.montador.CreateCall(
            this.obterFuncaoRuntime('delegua_qualquer_verificar_operando_aritmetico', llvm.Type.getVoidTy(this.contexto), [ptr, ptr]),
            [valorAtual, this.montador.CreateGlobalStringPtr(expressao.operador.lexema, 'lexema_operador')]
        );
    }
    const anterior = posfixado ? await this.declararTemporaria(leitura, 'valor_anterior') : undefined;
    await gravar(new Binario(hashArquivo, anterior ?? leitura, operador, um));
    const resultado = await (anterior ?? leitura).aceitar(this);
    const tipoResultado = this.resolverTipoConstruto(anterior ?? leitura) || 'qualquer';
    return this.carregarValorSeNecessario(resultado, tipoResultado, 'incremento_membro');
}

/**
 * Atribuição múltipla a variáveis já declaradas (`a, b = b, a`). É simultânea: todos os
 * valores são avaliados antes de qualquer variável receber valor. Cada valor vai para uma
 * variável temporária, e depois cada alvo recebe a sua temporária por atribuição simples,
 * para que valham as mesmas conversões de `a = x`.
 */
export async function compilarExpressaoAtribuicaoMultipla(this: CompiladorLLVM, expressao: AtribuicaoMultipla): Promise<any> {
    this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
    const temporarias: Variavel[] = [];
    for (const valor of expressao.valores) {
        temporarias.push(await this.declararTemporaria(valor, 'atribuicao_multipla'));
    }

    for (const [indice, alvo] of expressao.alvos.entries()) {
        await new Atribuir(expressao.hashArquivo, alvo, temporarias[indice]).aceitar(this);
    }
}

export async function compilarExpressaoDeAtribuicao(this: CompiladorLLVM, expressao: Atribuir): Promise<any> {
    this.definirLocalizacaoDebug(expressao.linha ?? 0, 0);
    if (expressao.simboloOperador) {
        return await this.compilarAtribuicaoComposta(expressao);
    }
    const alvoResolvido = await expressao.alvo.aceitar(this);

    if (alvoResolvido instanceof VariavelEscopo) {
        if (alvoResolvido.ehConstante) {
            const nomeConstante = (expressao.alvo as Variavel).simbolo?.lexema || 'desconhecida';
            const erroConstante = new ErroCompilador(`Não é possível reatribuir a constante '${nomeConstante}'.`);
            erroConstante.linha = expressao.linha;
            erroConstante.tamanhoToken = nomeConstante.length;
            throw erroConstante;
        }
        const tipoAlvo = alvoResolvido.tipo || 'qualquer';

        // Variável de tipo composto anotado: valores incompatíveis lançam a exceção do núcleo.
        const nomeAlvo = alvoResolvido.tipoExplicito ? (expressao.alvo as Variavel).simbolo?.lexema : undefined;
        if (nomeAlvo) {
            const incompatibilidade = this.descreverIncompatibilidadeLiteral(nomeAlvo, tipoAlvo, expressao.valor);
            if (incompatibilidade) this.lancarMensagemFixa(incompatibilidade);
        }
        this.tiparLiteralVetor(expressao.valor, tipoAlvo);
        const valorResolvido = await expressao.valor.aceitar(this);
        const tipoValor = this.resolverTipoConstruto(expressao.valor);
        const vetorTipado = this.vetorParaTipo(valorResolvido, tipoValor, tipoAlvo, nomeAlvo);
        if (vetorTipado) {
            this.armazenarEmVariavel(alvoResolvido, vetorTipado, tipoAlvo, tipoAlvo);
            return Promise.resolve(vetorTipado);
        }
        const valorLlvm = this.carregarValorSeNecessario(
            valorResolvido,
            tipoValor ||
                (valorResolvido instanceof VariavelEscopo ? valorResolvido.tipo : null) ||
                tipoAlvo,
            'load_atrib'
        );
        // `qualquer` × escalar entre o valor e o slot (ex.: `i = texto.tamanho()` com `i`
        // sem tipo): o slot guarda o tipo com que a variável foi criada (qualquer.ts).
        const slotAlvo = alvoResolvido.variavelLlvm;
        const tipoSlot =
            slotAlvo?.constructor === llvm.AllocaInst
                ? (slotAlvo as llvm.AllocaInst).getAllocatedType()
                : slotAlvo?.constructor === llvm.GlobalVariable
                  ? (slotAlvo as llvm.GlobalVariable).getValueType()
                  : tipoAlvo === 'qualquer' && slotAlvo?.constructor === llvm.Argument
                  ? this.montador.getPtrTy()
                  : undefined;
        if (tipoSlot && ehValorLlvm(valorLlvm)) {
            const slotEhPonteiro = tipoEhPonteiro(tipoSlot);
            const valorEhPonteiro = tipoEhPonteiro(valorLlvm.getType());
            if (slotEhPonteiro && !valorEhPonteiro && tipoAlvo === 'qualquer') {
                this.armazenarEmVariavel(alvoResolvido, this.embalarComoQualquer(valorLlvm), 'qualquer', 'qualquer');
                return Promise.resolve(valorResolvido);
            }
            if (!slotEhPonteiro && valorEhPonteiro) {
                const convertido = this.ajustarQualquerAoTipoLlvm(valorLlvm, tipoSlot);
                this.armazenarEmVariavel(alvoResolvido, convertido, tipoAlvo, tipoAlvo);
                return Promise.resolve(valorResolvido);
            }
            // Dois escalares de tipos diferentes (inteiro × número): converte para o slot.
            if (!slotEhPonteiro && !valorEhPonteiro && !this.tiposLlvmIguais(valorLlvm.getType(), tipoSlot)) {
                const convertido = this.coagirEscalar(valorLlvm, tipoSlot, 'ajuste_atrib');
                this.armazenarEmVariavel(alvoResolvido, convertido, tipoAlvo, tipoAlvo);
                return Promise.resolve(valorResolvido);
            }
        }
        // Variável ou parâmetro anotado `texto`: o caractere vira texto, como no interpretador.
        const valorGuardado =
            alvoResolvido.converteCaractere && podeSerCaractere(expressao.valor) && ehValorLlvm(valorLlvm)
                ? this.textoSemCaractere(valorLlvm)
                : valorLlvm;
        this.armazenarEmVariavel(alvoResolvido, valorGuardado, expressao.alvo.tipo, tipoValor);
        return Promise.resolve(valorResolvido);
    }

    // Alvo é acesso a propriedade (isto.campo = valor): resolve GEP e armazena.
    const infoPropriedade = await this.resolverGepPropriedadeAlvo(expressao.alvo as ConstrutoInterface);
    if (infoPropriedade?.objetoQualquer) {
        const valorResolvido = await expressao.valor.aceitar(this);
        const valorQualquer = this.operandoComoQualquer(
            valorResolvido as llvm.Value | VariavelEscopo,
            this.resolverTipoConstruto(expressao.valor)
        );
        this.definirPropriedadeQualquer(infoPropriedade.objetoQualquer, infoPropriedade.nomePropriedade, valorQualquer);
        return Promise.resolve(valorResolvido);
    }
    if (infoPropriedade) {
        this.tiparLiteralVetor(expressao.valor, infoPropriedade.tipoProp);
        const valorResolvido = await expressao.valor.aceitar(this);
        const { gepPtr, tipoProp, nomeClasse, nomePropriedade } = infoPropriedade;
        const valorCarregado =
            tipoProp === 'qualquer' && (valorResolvido instanceof VariavelEscopo || ehValorLlvm(valorResolvido))
                ? this.operandoComoQualquer(valorResolvido, this.resolverTipoConstruto(expressao.valor))
                : this.carregarValorSeNecessario(valorResolvido, tipoProp, 'load_prop_atrib');
        this.armazenarCampoArc(gepPtr, valorCarregado, tipoProp, nomeClasse, nomePropriedade);
        return Promise.resolve(valorResolvido);
    }

    const valorResolvido = await expressao.valor.aceitar(this);
    return Promise.resolve(valorResolvido);
}

export async function resolverGepPropriedadeAlvo(
    this: CompiladorLLVM,
    expressao: ConstrutoInterface
): Promise<{
    gepPtr?: llvm.Value;
    tipoProp?: string;
    nomeClasse?: string;
    nomePropriedade: string;
    // Objeto em `qualquer`: a escrita é feita pela classe real em tempo de execução.
    objetoQualquer?: llvm.Value;
} | null> {
    const construtorExp = expressao.constructor;
    if (construtorExp !== AcessoPropriedade && construtorExp !== AcessoMetodoOuPropriedade) {
        return null;
    }
    const acesso = expressao as any;
    const nomePropriedade: string = acesso.nomePropriedade ?? acesso.simbolo?.lexema;
    if (!nomePropriedade) return null;

    const objetoResolvido = await acesso.objeto.aceitar(this);
    let objetoPtr: llvm.Value;
    let nomeClasse: string;

    if (objetoResolvido instanceof VariavelEscopo) {
        objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
        nomeClasse = objetoResolvido.tipo;
    } else {
        objetoPtr = objetoResolvido as llvm.Value;
        if (acesso.objeto.constructor === Variavel) {
            nomeClasse = this.pilhaVariaveisEscopo.obterValor(acesso.objeto.simbolo?.lexema)?.tipo;
        }
    }
    if (!nomeClasse) {
        const tipoInferido = this.resolverTipoConstruto(acesso.objeto as ConstrutoInterface);
        if (tipoInferido) nomeClasse = tipoInferido;
    }

    const mapaIndices = this.indicesPropriedades.get(nomeClasse);
    const mapaTipos = this.tiposPropriedades.get(nomeClasse);
    const indice = mapaIndices?.get(nomePropriedade);
    const tipoProp = mapaTipos?.get(nomePropriedade);
    if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
        return {
            nomePropriedade,
            objetoQualquer: this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer'),
        };
    }
    if (indice === undefined || !tipoProp) return null;

    const tipoStruct = this.registroClasses.get(nomeClasse);
    const gepPtr = this.montador.CreateInBoundsGEP(
        tipoStruct,
        objetoPtr,
        [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
        `${nomePropriedade}_alvo`
    );
    return { gepPtr, tipoProp, nomeClasse, nomePropriedade };
}

export async function compilarExpressaoDefinirValor(this: CompiladorLLVM, expressao: DefinirValor): Promise<any> {
    const objetoResolvido = await expressao.objeto.aceitar(this);
    let objetoPtr: llvm.Value;
    let nomeClasse: string;

    if (objetoResolvido instanceof VariavelEscopo) {
        objetoPtr = this.carregarPtrClasseSePreciso(objetoResolvido);
        nomeClasse = objetoResolvido.tipo;
    } else {
        objetoPtr = objetoResolvido as llvm.Value;
    }

    if (!nomeClasse) {
        if (expressao.objeto.constructor === Variavel) {
            nomeClasse = this.pilhaVariaveisEscopo.obterValor((expressao.objeto as Variavel).simbolo.lexema)?.tipo;
        } else if (expressao.objeto.constructor === Isto) {
            nomeClasse = this.pilhaVariaveisEscopo.obterValor('isto')?.tipo;
        } else {
            // Acesso encadeado (ex.: `r.origem.x = 1`, com `origem` estrutura aninhada).
            const tipoInferido = this.resolverTipoConstruto(expressao.objeto as ConstrutoInterface);
            if (tipoInferido && tipoInferido !== 'qualquer') nomeClasse = tipoInferido;
        }
    }

    // Açúcar sintático: `obj.propriedade = valor` em um dicionário equivale a
    // `obj["propriedade"] = valor`.
    if (tipoEhDicionario(nomeClasse)) {
        const dictPtr = this.resolverPonteiroDireto(objetoResolvido);
        const chavePtr = this.montador.CreateGlobalStringPtr(expressao.nome.lexema, 'dict_chave', 0, this.modulo);
        const valorResolvido = await expressao.valor.aceitar(this);
        const valorPtr = this.embalarValorParaDicionario(valorResolvido);
        this.montador.CreateCall(this.funcaoDicionarioDefinir, [dictPtr, chavePtr, valorPtr]);
        return Promise.resolve();
    }

    const nomePropriedade = expressao.nome.lexema;
    const mapaIndices = this.indicesPropriedades.get(nomeClasse);
    const mapaTipos = this.tiposPropriedades.get(nomeClasse);
    const indice = mapaIndices?.get(nomePropriedade);
    const tipoProp = mapaTipos?.get(nomePropriedade);

    // Objeto em `qualquer`: campo escolhido pela classe real em tempo de execução.
    if ((indice === undefined || !tipoProp) && (!nomeClasse || nomeClasse === 'qualquer')) {
        const objetoQualquer = this.operandoComoQualquer(objetoResolvido as llvm.Value | VariavelEscopo, 'qualquer');
        const valorResolvido = await expressao.valor.aceitar(this);
        const valorQualquer = this.operandoComoQualquer(
            valorResolvido as llvm.Value | VariavelEscopo,
            this.resolverTipoConstruto(expressao.valor)
        );
        this.definirPropriedadeQualquer(objetoQualquer, nomePropriedade, valorQualquer);
        return Promise.resolve();
    }

    if (indice === undefined || !tipoProp) {
        const erroDefinirValor = new ErroCompilador(`Propriedade '${nomePropriedade}' não encontrada na classe '${nomeClasse}'.`);
        erroDefinirValor.linha = expressao.linha;
        erroDefinirValor.tamanhoToken = nomePropriedade.length;
        erroDefinirValor.arquivo = this.arquivoDeSimbolo(expressao.nome);
        throw erroDefinirValor;
    }

    const tipoStruct = this.registroClasses.get(nomeClasse);
    const gepPtr = this.montador.CreateInBoundsGEP(
        tipoStruct,
        objetoPtr,
        [ConstantInt.get(this.contexto, new APInt(32, 0)), ConstantInt.get(this.contexto, new APInt(32, indice))],
        `${nomePropriedade}_ptr`
    );

    // Campo de estrutura estrangeira: converte para o tipo C do campo (byte, longo,
    // lógico, função via trampolim...).
    const valorCampoEstrangeiro = await this.valorParaCampoEstruturaEstrangeira(
        nomeClasse,
        nomePropriedade,
        expressao.valor,
        expressao.linha
    );
    if (valorCampoEstrangeiro) {
        this.montador.CreateStore(valorCampoEstrangeiro, gepPtr);
        return Promise.resolve();
    }

    this.tiparLiteralVetor(expressao.valor, tipoProp);
    const novoValor = await expressao.valor.aceitar(this);
    let novoValorLlvm: llvm.Value;
    const vetorTipado = this.vetorParaTipo(novoValor, this.resolverTipoConstruto(expressao.valor), tipoProp);
    const valorEhQualquer =
        this.resolverTipoConstruto(expressao.valor) === 'qualquer' &&
        (novoValor instanceof VariavelEscopo || ehValorLlvm(novoValor));
    if (vetorTipado) {
        novoValorLlvm = vetorTipado;
    } else if (tipoProp === 'qualquer' && (novoValor instanceof VariavelEscopo ? novoValor.variavelLlvm : ehValorLlvm(novoValor))) {
        // Campo `qualquer`: escalares vão numa caixa etiquetada.
        novoValorLlvm = this.operandoComoQualquer(
            novoValor as llvm.Value | VariavelEscopo,
            this.resolverTipoConstruto(expressao.valor)
        );
    } else if (valorEhQualquer) {
        // Valor `qualquer` (etiquetado): convertido para o tipo do campo pela etiqueta; campos
        // de ponteiro (texto, vetor, objeto, qualquer) guardam o próprio valor.
        const valorQualquer = this.operandoComoQualquer(novoValor as llvm.Value | VariavelEscopo, 'qualquer');
        const tipoCampoLlvm = this.obterTipoLlvm(tipoProp);
        novoValorLlvm =
            tipoProp === 'texto'
                ? this.converterQualquerPara(valorQualquer, 'texto')
                : tipoEhPonteiro(tipoCampoLlvm)
                  ? valorQualquer
                  : this.ajustarQualquerAoTipoLlvm(valorQualquer, tipoCampoLlvm);
    } else if (novoValor instanceof VariavelEscopo) {
        novoValorLlvm = this.carregarValorSeNecessario(novoValor, tipoProp, 'load_val');
    } else if (!ehValorLlvm(novoValor)) {
        // Dicionários, objetos JS e outros não-LLVM: ponteiro nulo como sentinela.
        novoValorLlvm = llvm.Constant.getNullValue(this.montador.getPtrTy()) as unknown as llvm.Value;
    } else {
        novoValorLlvm = novoValor as llvm.Value;
    }

    // Coerce o valor ao tipo do campo para evitar stores de tamanho errado
    // (ex.: double 0.0 num campo inteiro escreve 8 bytes em vez de 4; i32 num campo
    // `longo` deixa os 4 bytes altos com lixo).
    if (novoValorLlvm && (tipoEhInteiroDelegua(tipoProp) || tipoProp === 'número' || tipoProp === 'numero')) {
        novoValorLlvm = this.coagirEscalar(novoValorLlvm, this.obterTipoLlvm(tipoProp), 'coerce_campo');
    }

    this.armazenarCampoArc(gepPtr, novoValorLlvm, tipoProp, nomeClasse, nomePropriedade);
    return Promise.resolve();
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        declararTemporaria: typeof declararTemporaria;
        construtoTemEfeitos: typeof construtoTemEfeitos;
        avaliarUmaVez: typeof avaliarUmaVez;
        operadorSimplesDeComposto: typeof operadorSimplesDeComposto;
        atribuirElementoComOperador: typeof atribuirElementoComOperador;
        elementoComOperandos: typeof elementoComOperandos;
        compilarAtribuicaoComposta: typeof compilarAtribuicaoComposta;
        incrementarOuDecrementarMembro: typeof incrementarOuDecrementarMembro;
        compilarExpressaoAtribuicaoMultipla: typeof compilarExpressaoAtribuicaoMultipla;
        visitarExpressaoAtribuicaoMultipla: typeof compilarExpressaoAtribuicaoMultipla;
        compilarExpressaoDeAtribuicao: typeof compilarExpressaoDeAtribuicao;
        visitarExpressaoDeAtribuicao: typeof compilarExpressaoDeAtribuicao;
        resolverGepPropriedadeAlvo: typeof resolverGepPropriedadeAlvo;
        compilarExpressaoDefinirValor: typeof compilarExpressaoDefinirValor;
        visitarExpressaoDefinirValor: typeof compilarExpressaoDefinirValor;
    }
}

export const membrosAtribuicoes = {
    declararTemporaria,
    construtoTemEfeitos,
    avaliarUmaVez,
    operadorSimplesDeComposto,
    atribuirElementoComOperador,
    elementoComOperandos,
    compilarAtribuicaoComposta,
    incrementarOuDecrementarMembro,
    compilarExpressaoAtribuicaoMultipla,
    visitarExpressaoAtribuicaoMultipla: compilarExpressaoAtribuicaoMultipla,
    compilarExpressaoDeAtribuicao,
    visitarExpressaoDeAtribuicao: compilarExpressaoDeAtribuicao,
    resolverGepPropriedadeAlvo,
    compilarExpressaoDefinirValor,
    visitarExpressaoDefinirValor: compilarExpressaoDefinirValor,
};
