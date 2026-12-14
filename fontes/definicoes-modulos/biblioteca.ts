import { DefinicaoModulo } from './tipos';

export const moduloBiblioteca: DefinicaoModulo = {
    nome: 'biblioteca',
    documentacao: `Carregamento dinâmico em tempo de execução de bibliotecas compiladas com \`delegua-llvm --biblioteca\` (.dll, .so, .dylib).

\`\`\`delegua
var biblioteca = importar("biblioteca")
var id = biblioteca.abrir("pacotes/llvm/matematica/lib/windows-amd64/matematica-windows-amd64.dll")
se id > 0 {
    var r = biblioteca.chamar(id, "seno", [0])
    escreva(r)
    biblioteca.fechar(id)
}
\`\`\``,
    membros: {
        abrir: {
            funcaoC: 'delegua_biblioteca_abrir',
            argumentos: [{ nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Abre a biblioteca dinâmica no caminho informado e executa sua inicialização. Retorna um identificador >= 1 em caso de sucesso, ou 0 se falhar ou não expuser a ABI esperada.',
        },
        simbolos: {
            funcaoC: 'delegua_biblioteca_simbolos',
            argumentos: [{ nome: 'id', tipo: 'inteiro' }],
            tipoRetorno: 'texto[]',
            documentacao: 'Retorna a lista de nomes de funções exportadas pela biblioteca.',
        },
        chamar: {
            funcaoC: 'delegua_biblioteca_chamar',
            argumentos: [
                { nome: 'id', tipo: 'inteiro' },
                { nome: 'nome', tipo: 'texto' },
                { nome: 'argumentos', tipo: 'qualquer[]' },
            ],
            tipoRetorno: 'qualquer',
            documentacao: 'Invoca a função `nome` da biblioteca `id` com os argumentos informados, convertendo valores pela ABI.',
        },
        fechar: {
            funcaoC: 'delegua_biblioteca_fechar',
            argumentos: [{ nome: 'id', tipo: 'inteiro' }],
            tipoRetorno: 'lógico',
            documentacao: 'Descarrega a biblioteca dinâmica associada a `id`.',
        },
    },
};
