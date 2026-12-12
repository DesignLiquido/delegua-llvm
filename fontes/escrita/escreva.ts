import { AcessoIndiceVariavel, Escreva, EscrevaMesmaLinha, Variavel } from '@designliquido/delegua';
import { ConstrutoInterface } from '@designliquido/delegua/interfaces';
import llvm from '@designliquido/llvm-bindings';
import { VariavelEscopo } from '../variavel-escopo';
import { AcessoNomeavel } from '../interfaces';
import { NOME_CLASSE_EXCECAO } from '../excecoes';
import { ErroCompilador } from '../erros/erro-compilador';
import { tipoEhVetor, tipoEhDicionario, ehValorLlvm, tipoEhPonteiro } from '../ajudantes';
import type { CompiladorLLVM } from '../compilador-llvm';

/**
 * `escreva` e `escrevaMesmaLinha`: formatos de printf por tipo e conversão de valores para texto.
 * Implementado como mixin de CompiladorLLVM.
 */

export async function compilarDeclaracaoEscreva(this: CompiladorLLVM, declaracao: Escreva): Promise<any> {
    this.definirLocalizacaoDebug(declaracao.simboloEscreva?.linha ?? 0, 0);
    const argumentosResolvidos: llvm.Value[] = [];

    const formatosTexto: string[] = [];

    for (const argumento of declaracao.argumentos) {
        const argumentoResolvido = await argumento.aceitar(this);

        if (argumentoResolvido instanceof VariavelEscopo && this.herdaDeExcecao(argumentoResolvido.tipo)) {
            formatosTexto.push('%s');
            const objetoExcecao = this.carregarPtrClasseSePreciso(argumentoResolvido);
            // `Excecao` (variável de `pegue` sem tipo): pode ser um objeto de qualquer classe.
            const textoExcecao =
                argumentoResolvido.tipo === NOME_CLASSE_EXCECAO
                    ? this.textoDeObjetoLancado(objetoExcecao)
                    : this.mensagemDeExcecao(objetoExcecao, argumentoResolvido.tipo);
            argumentosResolvidos.push(
                this.textoParaExibir({ valor: textoExcecao, tipo: 'texto' }, 'escreva_excecao')
            );
            continue;
        }
        const tipoArgumentoQualquer =
            argumentoResolvido instanceof VariavelEscopo
                ? argumentoResolvido.tipo || argumento.tipo
                : this.resolverTipoConstruto(argumento) || argumento.tipo;
        if (
            tipoArgumentoQualquer === 'qualquer' ||
            tipoEhVetor(tipoArgumentoQualquer) ||
            tipoEhDicionario(tipoArgumentoQualquer) ||
            // Instância de classe: o seu `paraTexto()`, se houver (descritor ARC).
            this.ehTipoObjeto(tipoArgumentoQualquer)
        ) {
            // `qualquer` (e vetores/dicionários, que também têm descritor ARC): a
            // representação textual depende da etiqueta em tempo de execução.
            formatosTexto.push('%s');
            argumentosResolvidos.push(
                this.converterQualquerPara(
                    this.operandoComoQualquer(argumentoResolvido as llvm.Value | VariavelEscopo, tipoArgumentoQualquer),
                    'texto'
                )
            );
            continue;
        }
        if (argumentoResolvido instanceof VariavelEscopo) {
            const tipoArgumento = argumentoResolvido.tipo || argumento.tipo;
            const formatoArgumento =
                this.printfFormatos.get(tipoArgumento) ||
                (this.tipoEhOpaco(tipoArgumento) ? '%s' : undefined);
            formatosTexto.push(formatoArgumento);
            const tipoLlvm = this.obterTipoLlvm(tipoArgumento);
            // Parâmetro escalar: o próprio argumento é o valor.
            let valorCarregado: llvm.Value = tipoEhPonteiro(argumentoResolvido.variavelLlvm.getType())
                ? this.montador.CreateLoad(tipoLlvm, argumentoResolvido.variavelLlvm, 'load_var')
                : argumentoResolvido.variavelLlvm;
            if ((formatoArgumento || '').includes('%s')) {
                valorCarregado = this.textoParaExibir(
                    { valor: valorCarregado, tipo: tipoArgumento || 'texto' },
                    'escreva_var'
                );
            }
            argumentosResolvidos.push(valorCarregado);
        } else {
            const tipoArgumento = this.resolverTipoConstruto(argumento) || argumento.tipo;
            let formatoArgumento =
                this.printfFormatos.get(tipoArgumento) ||
                (this.tipoEhOpaco(tipoArgumento) ? '%s' : undefined);
            // O tipo inferido de uma expressão pode divergir do valor gerado (ex.: campo
            // `longo` + literal, inferido como `número`): para números, vale o tipo LLVM.
            const formatoPeloValor = ehValorLlvm(argumentoResolvido)
                ? this.formatoNumericoPeloTipoLlvm((argumentoResolvido as llvm.Value).getType())
                : undefined;
            if (formatoPeloValor && !(formatoArgumento || '').includes('%s')) {
                formatoArgumento = formatoPeloValor;
            }
            if (!formatoArgumento && this.ehLeituraDeDicionario(argumento)) {
                // Valores de dicionário são ponteiros opacos, sem o tipo em tempo de
                // execução: sem um tipo declarado, não há como escolher o formato.
                const erroTipo = new ErroCompilador(
                    `Não é possível escrever um valor de dicionário sem tipo conhecido. ` +
                        `Atribua-o antes a uma variável com tipo declarado (ex.: \`var valor: texto = dicionario["chave"]\`).`
                );
                erroTipo.linha = argumento.linha;
                throw erroTipo;
            }
            formatosTexto.push(formatoArgumento);
            if ((formatoArgumento || '').includes('%s')) {
                argumentosResolvidos.push(
                    this.textoParaExibir(
                        { valor: argumentoResolvido as llvm.Value, tipo: tipoArgumento || 'texto' },
                        'escreva_val'
                    )
                );
            } else {
                argumentosResolvidos.push(argumentoResolvido);
            }
        }
    }

    const formatoResolvido = this.montador.CreateGlobalStringPtr(
        // Argumentos separados por espaço, sem espaço antes da quebra de linha (ex.: "%s %i\n").
        formatosTexto.join(' ') + '\n',
        'fmt',
        0,
        this.modulo
    );

    argumentosResolvidos.unshift(formatoResolvido);

    this.montador.CreateCall(this.funcaoEscreva, argumentosResolvidos);
    return Promise.resolve();
}

export async function compilarDeclaracaoEscrevaMesmaLinha(this: CompiladorLLVM, declaracao: EscrevaMesmaLinha): Promise<any> {
    // Semelhante ao escrever com quebra, mas sem símbolo de nova linha: ajusta formato para não usar \n.
    const tipoPrimeiroArgumento = declaracao.argumentos[0].tipo;
    // Reutiliza o formato do printf, removendo o símbolo de nova linha final.
    let formato = this.printfFormatos.get(tipoPrimeiroArgumento) || '%s\n';
    formato = formato.replace(/\n$/, '');

    const argumentosResolvidos: llvm.Value[] = [];
    for (const argumento of declaracao.argumentos) {
        const arg = await argumento.aceitar(this);
        if (arg instanceof VariavelEscopo) {
            const tipoArg = this.obterTipoLlvm(argumento.tipo);
            let carregado: llvm.Value = this.montador.CreateLoad(tipoArg, arg.variavelLlvm, 'load_var');
            if (formato.includes('%s')) {
                carregado = this.normalizarOperandoParaTextoSeguro(
                    { valor: carregado, tipo: argumento.tipo || 'texto' },
                    'escreva_sem_linha'
                );
            }
            argumentosResolvidos.push(carregado);
        } else {
            if (formato.includes('%s')) {
                argumentosResolvidos.push(
                    this.normalizarOperandoParaTextoSeguro(
                        { valor: arg as llvm.Value, tipo: argumento.tipo || 'texto' },
                        'escreva_sem_linha_val'
                    )
                );
            } else {
                argumentosResolvidos.push(arg);
            }
        }
    }
    const formatoPtr = this.montador.CreateGlobalStringPtr(
        formato,
        `formato_printf_${tipoPrimeiroArgumento}_sem_nl`,
        0,
        this.modulo
    );

    argumentosResolvidos.unshift(formatoPtr);
    this.montador.CreateCall(this.funcaoEscreva, argumentosResolvidos);
    return Promise.resolve();
}

/** O construto é `alvo[chave]` com `alvo` do tipo dicionário. */
export function ehLeituraDeDicionario(this: CompiladorLLVM, construto: ConstrutoInterface): boolean {
    if (construto?.constructor !== AcessoIndiceVariavel) return false;
    const acesso = construto as unknown as AcessoNomeavel;
    const alvo = acesso.entidadeChamada ?? acesso.entidade ?? acesso.variavel ?? acesso.objeto;
    if (!alvo) return false;
    if (alvo.constructor === Variavel) {
        try {
            return tipoEhDicionario(this.pilhaVariaveisEscopo.obterValor((alvo as Variavel).simbolo.lexema)?.tipo);
        } catch {
            return false;
        }
    }
    return tipoEhDicionario(this.resolverTipoConstruto(alvo as ConstrutoInterface));
}

/** Formato do printf para um valor numérico pelo tipo LLVM (i32, i64, double); undefined nos demais. */
export function formatoNumericoPeloTipoLlvm(this: CompiladorLLVM, tipo: llvm.Type): string | undefined {
    if (!tipo) return undefined;
    if (tipo.getTypeID() === llvm.Type.TypeID.DoubleTyID) return this.printfFormatos.get('número');
    const largura = this.larguraTipoInteiro(tipo);
    if (largura === 64) return this.printfFormatos.get('longo');
    if (largura === 32) return this.printfFormatos.get('inteiro');
    if (largura === 1) return this.printfFormatos.get('lógico');
    return undefined;
}

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        compilarDeclaracaoEscreva: typeof compilarDeclaracaoEscreva;
        visitarDeclaracaoEscreva: typeof compilarDeclaracaoEscreva;
        compilarDeclaracaoEscrevaMesmaLinha: typeof compilarDeclaracaoEscrevaMesmaLinha;
        visitarDeclaracaoEscrevaMesmaLinha: typeof compilarDeclaracaoEscrevaMesmaLinha;
        ehLeituraDeDicionario: typeof ehLeituraDeDicionario;
        formatoNumericoPeloTipoLlvm: typeof formatoNumericoPeloTipoLlvm;
    }
}

export const membrosEscreva = {
    compilarDeclaracaoEscreva,
    visitarDeclaracaoEscreva: compilarDeclaracaoEscreva,
    compilarDeclaracaoEscrevaMesmaLinha,
    visitarDeclaracaoEscrevaMesmaLinha: compilarDeclaracaoEscrevaMesmaLinha,
    ehLeituraDeDicionario,
    formatoNumericoPeloTipoLlvm,
};
