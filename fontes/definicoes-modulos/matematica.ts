import { DefinicaoModulo } from './tipos';

export const moduloMatematica: DefinicaoModulo = {
    nome: 'matematica',
    documentacao: `Funções matemáticas: álgebra, trigonometria (ângulos em radianos), finanças e geometria plana.

\`\`\`delegua
var matematica = importar("matematica")
escreva(matematica.raizQuadrada(16))     // 4
escreva(matematica.aprox(matematica.pi(), 2))  // 3.14
\`\`\``,
    membros: {
        exp: {
            funcaoC: 'delegua_mat_exp',
            argumentos: [{ nome: 'valor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Número de Euler (_e_) elevado a `valor`.',
        },
        logaritmo: {
            funcaoC: 'delegua_mat_logaritmo',
            argumentos: [{ nome: 'valor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Logaritmo natural (base _e_) de `valor`.',
        },
        potencia: {
            funcaoC: 'delegua_mat_potencia',
            argumentos: [{ nome: 'base', tipo: 'numero' }, { nome: 'expoente', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: '`base` elevada a `expoente`.',
        },
        raizQuadrada: {
            funcaoC: 'delegua_mat_raiz_quadrada',
            argumentos: [{ nome: 'valor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Raiz quadrada de `valor`.',
        },
        arredondarParaBaixo: {
            funcaoC: 'delegua_mat_arredondar_para_baixo',
            argumentos: [{ nome: 'valor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Maior inteiro menor ou igual a `valor`.',
        },
        aprox: {
            funcaoC: 'delegua_mat_aprox',
            argumentos: [{ nome: 'x', tipo: 'numero' }, { nome: 'casasDecimais', tipo: 'inteiro' }],
            tipoRetorno: 'numero',
            documentacao: 'Arredonda `x` para `casasDecimais` casas decimais.',
        },
        pi: {
            funcaoC: 'delegua_mat_pi',
            argumentos: [],
            tipoRetorno: 'numero',
            documentacao: 'A constante π.',
        },
        seno: {
            funcaoC: 'delegua_mat_seno',
            argumentos: [{ nome: 'angulo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Seno de `angulo`, em radianos.',
        },
        cosseno: {
            funcaoC: 'delegua_mat_cosseno',
            argumentos: [{ nome: 'angulo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Cosseno de `angulo`, em radianos.',
        },
        tangente: {
            funcaoC: 'delegua_mat_tangente',
            argumentos: [{ nome: 'angulo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Tangente de `angulo`, em radianos.',
        },
        arcoSeno: {
            funcaoC: 'delegua_mat_arco_seno',
            argumentos: [{ nome: 'valor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Arco seno de `valor`, em radianos.',
        },
        arcoCosseno: {
            funcaoC: 'delegua_mat_arco_cosseno',
            argumentos: [{ nome: 'valor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Arco cosseno de `valor`, em radianos.',
        },
        arcoTangente: {
            funcaoC: 'delegua_mat_arco_tangente',
            argumentos: [{ nome: 'valor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Arco tangente de `valor`, em radianos.',
        },
        graus: {
            funcaoC: 'delegua_mat_graus',
            argumentos: [{ nome: 'angulo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Converte `angulo` de radianos para graus.',
        },
        radiano: {
            funcaoC: 'delegua_mat_radiano',
            argumentos: [{ nome: 'angulo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Converte `angulo` de graus para radianos.',
        },
        limite: {
            funcaoC: 'delegua_mat_limite',
            argumentos: [{ nome: 'valor', tipo: 'numero' }, { nome: 'min', tipo: 'numero' }, { nome: 'max', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Restringe `valor` ao intervalo entre `min` e `max`.',
        },
        jurosSimples: {
            funcaoC: 'delegua_mat_juros_simples',
            argumentos: [{ nome: 'capital', tipo: 'numero' }, { nome: 'taxaDeJuros', tipo: 'numero' }, { nome: 'tempo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Juros simples: `capital × taxaDeJuros × tempo`.',
        },
        jurosCompostos: {
            funcaoC: 'delegua_mat_juros_compostos',
            argumentos: [{ nome: 'capital', tipo: 'numero' }, { nome: 'taxaDeJuros', tipo: 'numero' }, { nome: 'tempo', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Montante com juros compostos: `capital × (1 + taxaDeJuros) ^ tempo`.',
        },
        areaCirculo: {
            funcaoC: 'delegua_mat_area_circulo',
            argumentos: [{ nome: 'raio', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Área do círculo de raio `raio`.',
        },
        areaQuadrado: {
            funcaoC: 'delegua_mat_area_quadrado',
            argumentos: [{ nome: 'lado', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Área do quadrado de lado `lado`.',
        },
        areaRetangulo: {
            funcaoC: 'delegua_mat_area_retangulo',
            argumentos: [{ nome: 'ladoX', tipo: 'numero' }, { nome: 'ladoY', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Área do retângulo de lados `ladoX` e `ladoY`.',
        },
        areaLosango: {
            funcaoC: 'delegua_mat_area_losango',
            argumentos: [{ nome: 'diagonalMaior', tipo: 'numero' }, { nome: 'diagonalMenor', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Área do losango com as diagonais informadas.',
        },
        areaTrapezio: {
            funcaoC: 'delegua_mat_area_trapezio',
            argumentos: [{ nome: 'baseMaior', tipo: 'numero' }, { nome: 'baseMenor', tipo: 'numero' }, { nome: 'altura', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Área do trapézio com as bases e a altura informadas.',
        },
        areaTriangulo: {
            funcaoC: 'delegua_mat_area_triangulo',
            argumentos: [{ nome: 'base', tipo: 'numero' }, { nome: 'altura', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Área do triângulo com a base e a altura informadas.',
        },
        distanciaDoisPontos: {
            funcaoC: 'delegua_mat_distancia_dois_pontos',
            argumentos: [{ nome: 'x1', tipo: 'numero' }, { nome: 'x2', tipo: 'numero' }, { nome: 'y1', tipo: 'numero' }, { nome: 'y2', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Distância entre os pontos (`x1`, `y1`) e (`x2`, `y2`).',
        },
        fun1r: {
            funcaoC: 'delegua_mat_fun1r',
            argumentos: [{ nome: 'a', tipo: 'numero' }, { nome: 'b', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Raiz da função de primeiro grau `a·x + b`.',
        },
        xVertice: {
            funcaoC: 'delegua_mat_x_vertice',
            argumentos: [{ nome: 'a', tipo: 'numero' }, { nome: 'b', tipo: 'numero' }, { nome: 'c', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Abscissa do vértice da parábola `a·x² + b·x + c`.',
        },
        yVertice: {
            funcaoC: 'delegua_mat_y_vertice',
            argumentos: [{ nome: 'a', tipo: 'numero' }, { nome: 'b', tipo: 'numero' }, { nome: 'c', tipo: 'numero' }],
            tipoRetorno: 'numero',
            documentacao: 'Ordenada do vértice da parábola `a·x² + b·x + c`.',
        },
    },
};
