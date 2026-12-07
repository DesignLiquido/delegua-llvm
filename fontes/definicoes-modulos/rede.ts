import { DefinicaoModulo } from './tipos';

export const moduloRede: DefinicaoModulo = {
    nome: 'rede',
    documentacao: `Soquetes TCP (IPv4 e IPv6) com tempo limite, em milissegundos (negativo: sem limite). Soquetes são fechados automaticamente ao fim do seu ciclo de vida, ou antes, com \`fechar\`. \`nulo\` indica falha; o motivo fica em \`ultimoErro()\`.

\`\`\`delegua
var rede = importar("rede")
var servidor = rede.escutar("127.0.0.1", 0)
var conexao = rede.aceitar(servidor, 120000)
var requisicao = rede.lerAte(conexao, "\\r\\n\\r\\n", 65536, 5000)
rede.escrever(conexao, "HTTP/1.1 200 OK\\r\\nContent-Length: 2\\r\\nConnection: close\\r\\n\\r\\nok")
rede.fechar(conexao)
\`\`\``,
    membros: {
        escutar: {
            funcaoC: 'delegua_rede_escutar',
            argumentos: [{ nome: 'endereco', tipo: 'texto' }, { nome: 'porta', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:soquete',
            documentacao: 'Escuta conexões em `endereco`:`porta` ("127.0.0.1", "::1", "0.0.0.0", ...). Porta 0: o sistema escolhe.',
        },
        portaLocal: {
            funcaoC: 'delegua_rede_porta_local',
            argumentos: [{ nome: 'soquete', tipo: 'opaco:soquete' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Porta local do soquete (útil após escutar na porta 0), ou -1 em caso de erro.',
        },
        aceitar: {
            funcaoC: 'delegua_rede_aceitar',
            argumentos: [{ nome: 'servidor', tipo: 'opaco:soquete' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:soquete',
            documentacao: 'Espera uma conexão no servidor. `nulo` se o tempo esgotar ou houver erro.',
        },
        conectar: {
            funcaoC: 'delegua_rede_conectar',
            argumentos: [{ nome: 'host', tipo: 'texto' }, { nome: 'porta', tipo: 'inteiro' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:soquete',
            documentacao: 'Conecta a `host`:`porta`. `nulo` se o tempo esgotar ou houver erro.',
        },
        ler: {
            funcaoC: 'delegua_rede_ler',
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'maxBytes', tipo: 'inteiro' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Lê até `maxBytes` bytes já disponíveis (espera por pelo menos um). Texto vazio quando a conexão foi fechada pelo outro lado; `nulo` se o tempo esgotar ou houver erro.',
        },
        lerAte: {
            funcaoC: 'delegua_rede_ler_ate',
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'delimitador', tipo: 'texto' }, { nome: 'maxBytes', tipo: 'inteiro' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Lê até encontrar `delimitador` (incluído no resultado), a conexão fechar ou `maxBytes`. Bytes recebidos depois do delimitador ficam guardados para a próxima leitura. O tempo limite vale para a leitura inteira. `nulo` se o tempo esgotar ou houver erro.',
        },
        escrever: {
            funcaoC: 'delegua_rede_escrever',
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Envia todo o texto.',
        },
        escreverArquivo: {
            funcaoC: 'delegua_rede_escrever_arquivo',
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Envia o conteúdo bruto (bytes) de um arquivo, sem conversão de texto.',
        },
        fechar: {
            funcaoC: 'delegua_rede_fechar',
            argumentos: [{ nome: 'soquete', tipo: 'opaco:soquete' }],
            tipoRetorno: 'vazio',
            documentacao: 'Fecha o soquete.',
        },
        ultimoErro: {
            funcaoC: 'delegua_rede_ultimo_erro',
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Descrição do último erro de rede (ex.: "tempo esgotado").',
        },
        codificarComponenteUrl: {
            funcaoC: 'delegua_rede_codificar_componente_url',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Codificação percentual de um componente de URL (RFC 3986: mantém A-Z, a-z, 0-9, `-`, `_`, `.` e `~`).',
        },
        decodificarComponenteUrl: {
            funcaoC: 'delegua_rede_decodificar_componente_url',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Decodifica `%XX` e `+` (como espaço, ao estilo de formulários e consultas).',
        },
    },
};
