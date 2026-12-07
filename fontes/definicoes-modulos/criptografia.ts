import { DefinicaoModulo } from './tipos';

export const moduloCriptografia: DefinicaoModulo = {
    nome: 'criptografia',
    documentacao: `Dispersões (_hashes_), codificações, cifras educacionais, AES-256-GCM e RSA. Resultados binários são retornados em hexadecimal; chaves RSA, em formato PEM.

\`\`\`delegua
var criptografia = importar("criptografia")
escreva(criptografia.sha256("Olá Mundo"))
\`\`\``,
    membros: {
        cifrarXor: {
            funcaoC: 'delegua_cript_cifrar_xor',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'chave', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Cifra o texto com XOR usando `chave` (repetida); resultado em hexadecimal.',
        },
        decifrarXor: {
            funcaoC: 'delegua_cript_decifrar_xor',
            argumentos: [{ nome: 'textoHex', tipo: 'texto' }, { nome: 'chave', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Decifra o texto em hexadecimal produzido por `cifrarXor` com a mesma chave.',
        },
        rot13: {
            funcaoC: 'delegua_cript_rot13',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Cifra ROT13 (cada letra avança 13 posições no alfabeto).',
        },
        rotN: {
            funcaoC: 'delegua_cript_rot_n',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'deslocamento', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Cifra de César: cada letra avança `deslocamento` posições no alfabeto.',
        },
        decifrarRotN: {
            funcaoC: 'delegua_cript_decifrar_rot_n',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'deslocamento', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Desfaz a cifra de César com o mesmo `deslocamento`.',
        },
        codificarBase64: {
            funcaoC: 'delegua_cript_base64_codificar',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Codifica o texto em Base64.',
        },
        decodificarBase64: {
            funcaoC: 'delegua_cript_base64_decodificar',
            argumentos: [{ nome: 'textoBase64', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Decodifica o texto em Base64.',
        },
        criptografarEmMeninoDoAcre: {
            funcaoC: 'delegua_cript_menino_do_acre_cif',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Codifica o texto na cifra "Menino do Acre".',
        },
        descriptografarDeMeninoDoAcre: {
            funcaoC: 'delegua_cript_menino_do_acre_dec',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Decodifica o texto na cifra "Menino do Acre".',
        },
        md5: {
            funcaoC: 'delegua_cript_md5',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Dispersão MD5 do texto, em hexadecimal.',
        },
        sha1: {
            funcaoC: 'delegua_cript_sha1',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Dispersão SHA-1 do texto, em hexadecimal.',
        },
        sha256: {
            funcaoC: 'delegua_cript_sha256',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Dispersão SHA-256 do texto, em hexadecimal.',
        },
        sha512: {
            funcaoC: 'delegua_cript_sha512',
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Dispersão SHA-512 do texto, em hexadecimal.',
        },
        hmacSha256: {
            funcaoC: 'delegua_cript_hmac_sha256',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'chave', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'HMAC-SHA256 do texto com `chave`, em hexadecimal.',
        },
        hmacSha512: {
            funcaoC: 'delegua_cript_hmac_sha512',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'chave', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'HMAC-SHA512 do texto com `chave`, em hexadecimal.',
        },
        gerarBytesAleatorios: {
            funcaoC: 'delegua_cript_bytes_aleatorios',
            argumentos: [{ nome: 'tamanho', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: '`tamanho` bytes aleatórios criptograficamente seguros, em hexadecimal.',
        },
        gerarTextoAleatorio: {
            funcaoC: 'delegua_cript_texto_aleatorio',
            argumentos: [{ nome: 'tamanho', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Texto alfanumérico aleatório com `tamanho` caracteres.',
        },
        gerarUuid: {
            funcaoC: 'delegua_cript_uuid',
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Novo UUID aleatório (versão 4).',
        },
        derivarChavePbkdf2: {
            funcaoC: 'delegua_cript_pbkdf2',
            argumentos: [{ nome: 'senha', tipo: 'texto' }, { nome: 'sal', tipo: 'texto' }, { nome: 'iteracoes', tipo: 'inteiro' }, { nome: 'tamanhoChave', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Deriva uma chave com PBKDF2 a partir de `senha` e `sal`, com o número de iterações e o tamanho (em bytes) informados; resultado em hexadecimal.',
        },
        criptografarAes256: {
            funcaoC: 'delegua_cript_aes256_cifrar',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'chave', tipo: 'texto' }, { nome: 'iv', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Cifra o texto com AES-256-GCM. Chave e vetor de inicialização são derivados de `chave` e `iv`. Resultado em hexadecimal (texto cifrado seguido da etiqueta de 16 bytes).',
        },
        descriptografarAes256: {
            funcaoC: 'delegua_cript_aes256_decifrar',
            argumentos: [{ nome: 'textoCriptografado', tipo: 'texto' }, { nome: 'chave', tipo: 'texto' }, { nome: 'iv', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Decifra o resultado de `criptografarAes256` com a mesma chave e vetor de inicialização.',
        },
        gerarChavePrivadaRsa: {
            funcaoC: 'delegua_cript_rsa_gerar_privada',
            argumentos: [{ nome: 'bits', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Gera uma chave privada RSA com o número de bits informado, em formato PEM.',
        },
        derivarChavePublicaRsa: {
            funcaoC: 'delegua_cript_rsa_derivar_publica',
            argumentos: [{ nome: 'chavePrivada', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Chave pública RSA (PEM) correspondente à chave privada.',
        },
        criptografarRsa: {
            funcaoC: 'delegua_cript_rsa_cifrar',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'chavePublica', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Cifra o texto com a chave pública RSA; resultado em hexadecimal.',
        },
        descriptografarRsa: {
            funcaoC: 'delegua_cript_rsa_decifrar',
            argumentos: [{ nome: 'textoCriptografado', tipo: 'texto' }, { nome: 'chavePrivada', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Decifra, com a chave privada RSA, o texto em hexadecimal produzido por `criptografarRsa`.',
        },
        assinarRsa: {
            funcaoC: 'delegua_cript_rsa_assinar',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'chavePrivada', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Assina o texto com a chave privada RSA; assinatura em hexadecimal.',
        },
        verificarAssinaturaRsa: {
            funcaoC: 'delegua_cript_rsa_verificar',
            argumentos: [{ nome: 'texto', tipo: 'texto' }, { nome: 'assinatura', tipo: 'texto' }, { nome: 'chavePublica', tipo: 'texto' }],
            tipoRetorno: 'inteiro',
            documentacao: '1 se a assinatura (hexadecimal) do texto é válida para a chave pública RSA; 0 caso contrário.',
        },
    },
};
