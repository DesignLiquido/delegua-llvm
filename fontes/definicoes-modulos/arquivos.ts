import { DefinicaoModulo } from './tipos';

export const moduloArquivos: DefinicaoModulo = {
    nome: 'arquivos',
    documentacao: `Arquivos, diretórios e caminhos. As funções do sistema de arquivos retornam \`verdadeiro\` em caso de sucesso.

\`\`\`delegua
var arquivos = importar("arquivos")
arquivos.escreverTexto("saida.txt", "Olá")
escreva(arquivos.lerTexto("saida.txt"))
\`\`\``,
    membros: {
        abrir: {
            funcaoC: 'delegua_arq_abrir',
            argumentos: [{ nome: 'caminhoArquivo', tipo: 'texto' }],
            tipoRetorno: 'opaco:arquivo',
            documentacao: 'Abre o arquivo no caminho informado e carrega seu conteúdo. Use com `paraTexto`, `escrever`, `sobrescrever` e `recarregar`.',
        },
        diretorioAtual: {
            funcaoC: 'delegua_arq_diretorio_atual',
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Diretório de trabalho atual.',
        },
        diretorioExiste: {
            funcaoC: 'delegua_arq_diretorio_existe',
            argumentos: [{ nome: 'caminhoArquivo', tipo: 'texto' }],
            tipoRetorno: 'inteiro',
            documentacao: '1 se o caminho existe e é um diretório; 0 caso contrário.',
        },
        eArquivo: {
            funcaoC: 'delegua_arq_e_arquivo',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'inteiro',
            documentacao: '1 se o caminho existe e é um arquivo; 0 caso contrário.',
        },
        eDiretorio: {
            funcaoC: 'delegua_arq_e_diretorio',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'inteiro',
            documentacao: '1 se o caminho existe e é um diretório; 0 caso contrário.',
        },
        paraTexto: {
            funcaoC: 'delegua_arq_para_texto',
            argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }],
            tipoRetorno: 'texto',
            documentacao: 'Conteúdo carregado do arquivo aberto.',
        },
        escrever: {
            funcaoC: 'delegua_arq_escrever',
            argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }, { nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Acrescenta `texto` ao final do arquivo aberto.',
        },
        sobrescrever: {
            funcaoC: 'delegua_arq_sobrescrever',
            argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }, { nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Substitui o conteúdo do arquivo aberto por `texto`.',
        },
        recarregar: {
            funcaoC: 'delegua_arq_recarregar',
            argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }],
            tipoRetorno: 'vazio',
            documentacao: 'Lê novamente o conteúdo do arquivo aberto.',
        },
        instanciaEArquivo: {
            funcaoC: 'delegua_arq_instancia_e_arquivo',
            argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }],
            tipoRetorno: 'inteiro',
            documentacao: '1 se o arquivo aberto é um arquivo; 0 caso contrário.',
        },
        instanciaEDiretorio: {
            funcaoC: 'delegua_arq_instancia_e_diretorio',
            argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }],
            tipoRetorno: 'inteiro',
            documentacao: '1 se o arquivo aberto é um diretório; 0 caso contrário.',
        },
        liberar: {
            funcaoC: 'delegua_arq_liberar',
            argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera o arquivo aberto antes do fim do seu ciclo de vida.',
        },
        existe: {
            funcaoC: 'delegua_arq_existe',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Se o caminho existe (arquivo ou diretório).',
        },
        criarDiretorio: {
            funcaoC: 'delegua_arq_criar_diretorio',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Cria o diretório e todos os diretórios pais que faltarem (como `mkdir -p`).',
        },
        remover: {
            funcaoC: 'delegua_arq_remover',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Remove arquivo ou diretório (recursivamente). Caminho inexistente conta como sucesso.',
        },
        renomear: {
            funcaoC: 'delegua_arq_renomear',
            argumentos: [{ nome: 'origem', tipo: 'texto' }, { nome: 'destino', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Renomeia ou move `origem` para `destino`, substituindo o destino se for um arquivo.',
        },
        listarDiretorio: {
            funcaoC: 'delegua_arq_listar_diretorio',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'texto[]',
            documentacao: 'Nomes das entradas do diretório (sem "." e ".."), em ordem alfabética.',
        },
        criarDiretorioTemporario: {
            funcaoC: 'delegua_arq_criar_diretorio_temporario',
            argumentos: [{ nome: 'diretorioPai', tipo: 'texto' }, { nome: 'prefixo', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Cria um diretório novo e exclusivo dentro de `diretorioPai` (texto vazio: diretório temporário do sistema), com nome iniciado por `prefixo`, e retorna seu caminho.',
        },
        diretorioPessoal: {
            funcaoC: 'delegua_arq_diretorio_pessoal',
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Diretório pessoal do usuário.',
        },
        lerTexto: {
            funcaoC: 'delegua_arq_ler_texto',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Conteúdo do arquivo, ou `nulo` se não puder ser lido.',
        },
        escreverTexto: {
            funcaoC: 'delegua_arq_escrever_texto',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }, { nome: 'conteudo', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Cria ou substitui o arquivo com o conteúdo informado.',
        },
        definirPermissoes: {
            funcaoC: 'delegua_arq_definir_permissoes',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }, { nome: 'modo', tipo: 'inteiro' }],
            tipoRetorno: 'lógico',
            documentacao: 'Permissões Unix (ex.: 448 = 0700). No Windows, apenas o bit de somente leitura é aplicado.',
        },
        juntarCaminhos: {
            funcaoC: 'delegua_arq_juntar_caminhos',
            argumentos: [{ nome: 'base', tipo: 'texto' }, { nome: 'parte', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Junta dois trechos de caminho com o separador do sistema.',
        },
        diretorioPai: {
            funcaoC: 'delegua_arq_diretorio_pai',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Diretório que contém o caminho.',
        },
        nomeBase: {
            funcaoC: 'delegua_arq_nome_base',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Último componente do caminho (nome do arquivo ou diretório).',
        },
        caminhoAbsoluto: {
            funcaoC: 'delegua_arq_caminho_absoluto',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Caminho absoluto correspondente ao caminho informado.',
        },
    },
};
