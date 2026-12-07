import { DefinicaoModulo } from './tipos';

export const moduloJson: DefinicaoModulo = {
    nome: 'json',
    documentacao: `Leitura, inspeção e construção de documentos JSON. Valores JSON são objetos opacos.

\`\`\`delegua
var json = importar("json")
var documento = json.textoParaJson("{\\"nome\\": \\"Delégua\\"}")
escreva(json.valorTexto(json.obterCampo(documento, "nome")))
\`\`\``,
    membros: {
        textoParaJson: {
            funcaoC: 'delegua_json_texto_para_objeto',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'opaco:json',
            documentacao: 'Converte texto JSON em valor JSON, ou `nulo` se o texto for inválido.',
        },
        objetoParaTextoJson: {
            funcaoC: 'delegua_json_objeto_para_texto',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }],
            tipoRetorno: 'texto',
            documentacao: 'Converte o valor JSON em texto JSON compacto.',
        },
        importarArquivoJson: {
            funcaoC: 'delegua_json_importar_arquivo',
            argumentos: [{ nome: 'caminhoArquivo', tipo: 'texto' }],
            tipoRetorno: 'opaco:json',
            documentacao: 'Lê o arquivo e interpreta seu conteúdo como JSON, ou `nulo` em caso de falha.',
        },
        exportarObjetoParaArquivoJson: {
            funcaoC: 'delegua_json_exportar_arquivo',
            argumentos: [{ nome: 'conteudoJson', tipo: 'opaco:json' }, { nome: 'caminhoArquivo', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Escreve o valor JSON no arquivo do caminho informado.',
        },
        obterCampo: {
            funcaoC: 'delegua_json_obter_campo',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }, { nome: 'chave', tipo: 'texto' }],
            tipoRetorno: 'opaco:json',
            documentacao: 'Campo `chave` do objeto JSON, ou `nulo` se não existir.',
        },
        obterItem: {
            funcaoC: 'delegua_json_obter_item',
            argumentos: [{ nome: 'vetor', tipo: 'opaco:json' }, { nome: 'indice', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:json',
            documentacao: 'Item de índice `indice` (a partir de 0) do vetor JSON.',
        },
        tamanho: {
            funcaoC: 'delegua_json_tamanho',
            argumentos: [{ nome: 'vetor', tipo: 'opaco:json' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Número de itens do vetor (ou campos do objeto) JSON.',
        },
        valorTexto: {
            funcaoC: 'delegua_json_valor_texto',
            argumentos: [{ nome: 'valor', tipo: 'opaco:json' }],
            tipoRetorno: 'texto',
            documentacao: 'Texto contido no valor JSON, ou `nulo` se não for texto.',
        },
        valorNumero: {
            funcaoC: 'delegua_json_valor_numero',
            argumentos: [{ nome: 'valor', tipo: 'opaco:json' }],
            tipoRetorno: 'numero',
            documentacao: 'Número contido no valor JSON.',
        },
        liberar: {
            funcaoC: 'delegua_json_liberar',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera o valor JSON antes do fim do seu ciclo de vida.',
        },
        tipo: {
            funcaoC: 'delegua_json_tipo',
            argumentos: [{ nome: 'valor', tipo: 'opaco:json' }],
            tipoRetorno: 'texto',
            documentacao: 'Tipo do valor: "objeto", "vetor", "texto", "numero", "logico", "nulo" ou "invalido".',
        },
        valorLogico: {
            funcaoC: 'delegua_json_valor_logico',
            argumentos: [{ nome: 'valor', tipo: 'opaco:json' }],
            tipoRetorno: 'lógico',
            documentacao: 'Se o valor JSON é `true`.',
        },
        contemCampo: {
            funcaoC: 'delegua_json_contem_campo',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }, { nome: 'chave', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Se o objeto JSON contém o campo `chave`.',
        },
        chaves: {
            funcaoC: 'delegua_json_chaves',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }],
            tipoRetorno: 'texto[]',
            documentacao: 'Chaves do objeto JSON, na ordem do documento.',
        },
        objetoParaTextoJsonFormatado: {
            funcaoC: 'delegua_json_objeto_para_texto_formatado',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }],
            tipoRetorno: 'texto',
            documentacao: 'Converte o valor JSON em texto JSON com indentação.',
        },
        criarObjeto: {
            funcaoC: 'delegua_json_criar_objeto',
            argumentos: [],
            tipoRetorno: 'opaco:json',
            documentacao: 'Novo objeto JSON vazio.',
        },
        criarVetor: {
            funcaoC: 'delegua_json_criar_vetor',
            argumentos: [],
            tipoRetorno: 'opaco:json',
            documentacao: 'Novo vetor JSON vazio.',
        },
        criarTexto: {
            funcaoC: 'delegua_json_criar_texto',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'opaco:json',
            documentacao: 'Novo texto JSON.',
        },
        criarNumero: {
            funcaoC: 'delegua_json_criar_numero',
            argumentos: [{ nome: 'valor', tipo: 'número' }],
            tipoRetorno: 'opaco:json',
            documentacao: 'Novo número JSON.',
        },
        criarLogico: {
            funcaoC: 'delegua_json_criar_logico',
            argumentos: [{ nome: 'valor', tipo: 'lógico' }],
            tipoRetorno: 'opaco:json',
            documentacao: 'Novo valor lógico JSON.',
        },
        criarNulo: {
            funcaoC: 'delegua_json_criar_nulo',
            argumentos: [],
            tipoRetorno: 'opaco:json',
            documentacao: 'Novo valor JSON `null`.',
        },
        definirCampo: {
            funcaoC: 'delegua_json_definir_campo',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }, { nome: 'chave', tipo: 'texto' }, { nome: 'valor', tipo: 'opaco:json' }],
            tipoRetorno: 'lógico',
            documentacao: 'Define o campo `chave` do objeto com uma cópia de `valor`.',
        },
        removerCampo: {
            funcaoC: 'delegua_json_remover_campo',
            argumentos: [{ nome: 'objeto', tipo: 'opaco:json' }, { nome: 'chave', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Remove o campo `chave` do objeto.',
        },
        adicionarItem: {
            funcaoC: 'delegua_json_adicionar_item',
            argumentos: [{ nome: 'vetor', tipo: 'opaco:json' }, { nome: 'valor', tipo: 'opaco:json' }],
            tipoRetorno: 'lógico',
            documentacao: 'Acrescenta uma cópia de `valor` ao final do vetor JSON.',
        },
    },
};
