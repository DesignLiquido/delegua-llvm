import { DefinicaoModulo } from './tipos';

export const moduloHttp: DefinicaoModulo = {
    nome: 'http',
    documentacao: `Cliente HTTP. Os métodos de requisição retornam uma resposta, ou \`nulo\` em caso de falha de rede.

\`\`\`delegua
var http = importar("http")
var cliente = http.novoClienteHttp("https://exemplo.com", 0)
var resposta = http.requisicaoGet(cliente, "/api")
escreva(http.codigoStatus(resposta))
\`\`\``,
    membros: {
        novoClienteHttp: {
            funcaoC: 'delegua_http_novo_cliente',
            argumentos: [{ nome: 'urlBase', tipo: 'texto' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:http_cliente',
            documentacao: 'Cria um cliente para a URL base informada. Tempo limite em milissegundos; 0 ou negativo usa 30 000 ms.',
        },
        adicionarCabecalho: {
            funcaoC: 'delegua_http_add_cabecalho',
            argumentos: [{ nome: 'cliente', tipo: 'opaco:http_cliente' }, { nome: 'cabecalho', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Adiciona um cabeçalho às requisições do cliente (ex.: "Authorization: Bearer token").',
        },
        requisicaoGet: {
            funcaoC: 'delegua_http_get',
            argumentos: [{ nome: 'cliente', tipo: 'opaco:http_cliente' }, { nome: 'sufixo', tipo: 'texto' }],
            tipoRetorno: 'opaco:http_resposta',
            documentacao: 'Requisição GET para a URL base seguida de `sufixo`.',
        },
        requisicaoPost: {
            funcaoC: 'delegua_http_post',
            argumentos: [{ nome: 'cliente', tipo: 'opaco:http_cliente' }, { nome: 'sufixo', tipo: 'texto' }, { nome: 'corpo', tipo: 'texto' }],
            tipoRetorno: 'opaco:http_resposta',
            documentacao: 'Requisição POST para a URL base seguida de `sufixo`, com `corpo`.',
        },
        requisicaoPut: {
            funcaoC: 'delegua_http_put',
            argumentos: [{ nome: 'cliente', tipo: 'opaco:http_cliente' }, { nome: 'sufixo', tipo: 'texto' }, { nome: 'corpo', tipo: 'texto' }],
            tipoRetorno: 'opaco:http_resposta',
            documentacao: 'Requisição PUT para a URL base seguida de `sufixo`, com `corpo`.',
        },
        requisicaoDelete: {
            funcaoC: 'delegua_http_delete',
            argumentos: [{ nome: 'cliente', tipo: 'opaco:http_cliente' }, { nome: 'sufixo', tipo: 'texto' }],
            tipoRetorno: 'opaco:http_resposta',
            documentacao: 'Requisição DELETE para a URL base seguida de `sufixo`.',
        },
        requisicaoPatch: {
            funcaoC: 'delegua_http_patch',
            argumentos: [{ nome: 'cliente', tipo: 'opaco:http_cliente' }, { nome: 'sufixo', tipo: 'texto' }, { nome: 'corpo', tipo: 'texto' }],
            tipoRetorno: 'opaco:http_resposta',
            documentacao: 'Requisição PATCH para a URL base seguida de `sufixo`, com `corpo`.',
        },
        codigoStatus: {
            funcaoC: 'delegua_http_codigo_status',
            argumentos: [{ nome: 'resposta', tipo: 'opaco:http_resposta' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Código de status HTTP da resposta.',
        },
        dados: {
            funcaoC: 'delegua_http_dados',
            argumentos: [{ nome: 'resposta', tipo: 'opaco:http_resposta' }],
            tipoRetorno: 'texto',
            documentacao: 'Corpo da resposta.',
        },
        mensagemStatus: {
            funcaoC: 'delegua_http_mensagem',
            argumentos: [{ nome: 'resposta', tipo: 'opaco:http_resposta' }],
            tipoRetorno: 'texto',
            documentacao: 'Mensagem de status da resposta.',
        },
        liberarResposta: {
            funcaoC: 'delegua_http_liberar_resp',
            argumentos: [{ nome: 'resposta', tipo: 'opaco:http_resposta' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera a resposta antes do fim do seu ciclo de vida.',
        },
        liberarCliente: {
            funcaoC: 'delegua_http_liberar_cliente',
            argumentos: [{ nome: 'cliente', tipo: 'opaco:http_cliente' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera o cliente antes do fim do seu ciclo de vida.',
        },
    },
};
