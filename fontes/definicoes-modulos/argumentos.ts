import { DefinicaoModulo } from './tipos';

export const moduloArgumentos: DefinicaoModulo = {
    nome: 'argumentos',
    documentacao: `Argumentos da linha de comando do programa, sem o caminho do próprio executável. Opções podem ser escritas como \`--nome valor\`, \`--nome=valor\` ou \`-n valor\`.

\`\`\`delegua
var argumentos = importar("argumentos")
escreva(argumentos.quantidade)
escreva(argumentos.obterArgumento("saida", "padrao.txt"))
\`\`\``,
    membros: {
        quantidadeArgumentos: {
            funcaoC: 'delegua_arg_quantidade_argumentos',
            argumentos: [],
            tipoRetorno: 'inteiro',
            documentacao: 'Quantidade de argumentos informados ao programa.',
        },
        argumento: {
            funcaoC: 'delegua_arg_argumento',
            argumentos: [{ nome: 'indice', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Argumento de índice `indice` (a partir de 0), ou texto vazio fora do intervalo.',
        },
        quantidade: {
            funcaoC: 'delegua_arg_quantidade_argumentos',
            argumentos: [],
            tipoRetorno: 'inteiro',
            ehValor: true,
            documentacao: 'Quantidade de argumentos informados ao programa.',
        },
        argumentos: {
            funcaoC: 'delegua_arg_argumentos',
            argumentos: [],
            tipoRetorno: 'texto[]',
            ehValor: true,
            documentacao: 'Todos os argumentos, como vetor de textos.',
        },
        argumentosNomeados: {
            funcaoC: 'delegua_arg_nomeados',
            argumentos: [],
            tipoRetorno: 'dicionário',
            ehValor: true,
            documentacao: 'Opções da linha de comando, por nome: `--nome=valor`, `--nome valor`, `-n valor`, ou `verdadeiro` para uma opção sem valor. O valor seguinte só é da opção se não começar com `-`.',
        },
        temArgumento: {
            funcaoC: 'delegua_arg_tem_argumento',
            argumentos: [{ nome: 'nome', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Se a opção `nome` foi informada.',
        },
        obterArgumento: {
            funcaoC: 'delegua_arg_obter_argumento',
            argumentos: [{ nome: 'nome', tipo: 'texto' }, { nome: 'padrao', tipo: 'qualquer' }],
            tipoRetorno: 'qualquer',
            documentacao: 'Valor da opção `nome`, ou `padrao` se ela não foi informada.',
        },
    },
};
