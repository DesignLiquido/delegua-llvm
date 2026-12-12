import { AcessoMetodo, Variavel } from '@designliquido/delegua';

import { tipoEhDicionario, TIPOS_RETORNO_METODOS_DICIONARIO, TIPOS_RETORNO_METODOS_TEXTO } from '../ajudantes';
import { AvaliadorSintaticoComTipagem } from '../interfaces';

/**
 * Ajusta o avaliador sintático do núcleo para o compilador (uma vez por avaliador): tipos de
 * primitivas ambíguas em `qualquer` e métodos que só o compilador implementa.
 */
export function ajustarAvaliadorSintatico(avaliador: unknown): void {
    const avaliadorSintaticoComTipagem = avaliador as unknown as AvaliadorSintaticoComTipagem;
    if (!avaliadorSintaticoComTipagem.tiposDefinidosPorBibliotecas) {
        avaliadorSintaticoComTipagem.tiposDefinidosPorBibliotecas = {};
    }

    if (!avaliadorSintaticoComTipagem.__ajusteInferenciaMembroAplicado) {
        const inferenciaOriginal =
            avaliadorSintaticoComTipagem.logicaComumInferenciaTiposAcessoMetodoOuPropriedade?.bind(
                avaliadorSintaticoComTipagem
            );
        if (inferenciaOriginal) {
            avaliadorSintaticoComTipagem.logicaComumInferenciaTiposAcessoMetodoOuPropriedade = (
                entidadeChamada: any
            ) => {
                // Objeto `qualquer` e primitiva com tipos de retorno diferentes em mais de
                // um tipo (ex.: `fatiar` de texto e de vetor): o avaliador escolheria o
                // primeiro tipo registrado (texto), e desde Delégua 1.30 rejeitaria depois
                // métodos de vetor no resultado. O tipo só é conhecido em execução.
                const tipoObjeto = entidadeChamada?.objeto?.tipo;
                if (!tipoObjeto || tipoObjeto === 'qualquer') {
                    const nomePrimitiva = entidadeChamada?.simbolo?.lexema;
                    const primitivasConhecidas = avaliadorSintaticoComTipagem.primitivasConhecidas || {};
                    const tiposRetorno = new Set<string>();
                    for (const tipoPrimitiva of Object.keys(primitivasConhecidas)) {
                        const informacao = primitivasConhecidas[tipoPrimitiva]?.[nomePrimitiva];
                        if (informacao) tiposRetorno.add(informacao.tipo);
                    }
                    if (tiposRetorno.size > 1) return 'qualquer';
                }

                try {
                    return inferenciaOriginal(entidadeChamada);
                } catch (erro) {
                    const nomeTipoObjeto = entidadeChamada?.objeto?.tipo;
                    if (typeof nomeTipoObjeto === 'string' && nomeTipoObjeto.match(/^[A-Z]/)) {
                        return 'qualquer';
                    }
                    // Variável `qualquer` (ex.: `var json = importar("json")`): o avaliador
                    // não conhece as funções do módulo. O compilador valida a chamada
                    // depois (função inexistente no módulo gera erro de compilação).
                    if (nomeTipoObjeto === 'qualquer' && entidadeChamada?.objeto?.constructor === Variavel) {
                        return 'qualquer';
                    }
                    // Métodos embutidos que o compilador implementa além das primitivas
                    // conhecidas pelo avaliador (ex.: texto.encontrarUltimo, texto.comecaCom).
                    const nomeMembro = entidadeChamada?.simbolo?.lexema;
                    const tipoEmbutido =
                        nomeTipoObjeto === 'texto'
                            ? TIPOS_RETORNO_METODOS_TEXTO[nomeMembro]
                            : tipoEhDicionario(nomeTipoObjeto)
                              ? TIPOS_RETORNO_METODOS_DICIONARIO[nomeMembro]
                              : undefined;
                    if (tipoEmbutido) return tipoEmbutido;

                    throw erro;
                }
            };
        }

        // Desde Delégua 1.30, o avaliador também rejeita primitivas inexistentes ao
        // resolver a chamada (não só ao inferir o tipo de variáveis). Os métodos de
        // texto que só o compilador implementa viram `AcessoMetodo` com o tipo de retorno.
        const resolucaoOriginal =
            avaliadorSintaticoComTipagem.resolverEntidadeChamadaAcessoMetodoOuPropriedade?.bind(
                avaliadorSintaticoComTipagem
            );
        if (resolucaoOriginal) {
            avaliadorSintaticoComTipagem.resolverEntidadeChamadaAcessoMetodoOuPropriedade = (
                entidadeChamada: any
            ) => {
                try {
                    return resolucaoOriginal(entidadeChamada);
                } catch (erro) {
                    const nomeMembro = entidadeChamada?.simbolo?.lexema;
                    const tipoEmbutido =
                        entidadeChamada?.tipo === 'texto'
                            ? TIPOS_RETORNO_METODOS_TEXTO[nomeMembro]
                            : undefined;
                    if (tipoEmbutido) {
                        return new AcessoMetodo(
                            entidadeChamada.hashArquivo,
                            entidadeChamada.objeto,
                            nomeMembro,
                            tipoEmbutido
                        );
                    }
                    throw erro;
                }
            };
        }

        avaliadorSintaticoComTipagem.__ajusteInferenciaMembroAplicado = true;
    }
}
