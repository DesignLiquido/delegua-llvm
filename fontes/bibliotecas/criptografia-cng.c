// Primitivas do módulo criptografia no Windows, com a CNG (bcrypt) e a CryptoAPI (crypt32), que
// fazem parte do sistema. Nos demais sistemas: criptografia-openssl.c.

#ifdef _WIN32

#include "criptografia-primitivas.h"
#include "arc.h"
#include <windows.h>
#include <bcrypt.h>
#include <wincrypt.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SUCESSO(estado) ((estado) >= 0)
#define CODIFICACAO (X509_ASN_ENCODING | PKCS_7_ASN_ENCODING)

// ── Resumos, HMAC, aleatórios e PBKDF2 ──────────────────────────────────────

static LPCWSTR nome_algoritmo(AlgoritmoResumo algoritmo) {
    switch (algoritmo) {
        case RESUMO_MD5: return BCRYPT_MD5_ALGORITHM;
        case RESUMO_SHA1: return BCRYPT_SHA1_ALGORITHM;
        case RESUMO_SHA512: return BCRYPT_SHA512_ALGORITHM;
        default: return BCRYPT_SHA256_ALGORITHM;
    }
}

static size_t tamanho_resumo(AlgoritmoResumo algoritmo) {
    switch (algoritmo) {
        case RESUMO_MD5: return 16;
        case RESUMO_SHA1: return 20;
        case RESUMO_SHA512: return 64;
        default: return 32;
    }
}

static int calcular(AlgoritmoResumo algoritmo, int hmac, const void* chave, size_t tam_chave,
                    const void* dados, size_t tam_dados, unsigned char* saida, size_t* tam_saida) {
    BCRYPT_ALG_HANDLE provedor = NULL;
    BCRYPT_HASH_HANDLE resumo = NULL;
    size_t tamanho = tamanho_resumo(algoritmo);
    ULONG opcoes = hmac ? BCRYPT_ALG_HANDLE_HMAC_FLAG : 0;
    int ok = SUCESSO(BCryptOpenAlgorithmProvider(&provedor, nome_algoritmo(algoritmo), NULL, opcoes))
          && SUCESSO(BCryptCreateHash(provedor, &resumo, NULL, 0, (PUCHAR)chave, (ULONG)tam_chave, 0))
          && SUCESSO(BCryptHashData(resumo, (PUCHAR)dados, (ULONG)tam_dados, 0))
          && SUCESSO(BCryptFinishHash(resumo, saida, (ULONG)tamanho, 0));
    if (resumo) BCryptDestroyHash(resumo);
    if (provedor) BCryptCloseAlgorithmProvider(provedor, 0);
    if (ok) *tam_saida = tamanho;
    return ok;
}

int delegua_cript_prim_resumo(AlgoritmoResumo algoritmo, const void* dados, size_t tam_dados,
                              unsigned char* saida, size_t* tam_saida) {
    return calcular(algoritmo, 0, NULL, 0, dados, tam_dados, saida, tam_saida);
}

int delegua_cript_prim_hmac(AlgoritmoResumo algoritmo, const void* chave, size_t tam_chave,
                            const void* dados, size_t tam_dados, unsigned char* saida, size_t* tam_saida) {
    return calcular(algoritmo, 1, chave, tam_chave, dados, tam_dados, saida, tam_saida);
}

int delegua_cript_prim_aleatorio(unsigned char* saida, size_t tamanho) {
    return SUCESSO(BCryptGenRandom(NULL, saida, (ULONG)tamanho, BCRYPT_USE_SYSTEM_PREFERRED_RNG));
}

int delegua_cript_prim_pbkdf2_sha256(const char* senha, const char* sal, int iteracoes,
                                     unsigned char* saida, size_t tamanho) {
    BCRYPT_ALG_HANDLE provedor = NULL;
    int ok = SUCESSO(BCryptOpenAlgorithmProvider(&provedor, BCRYPT_SHA256_ALGORITHM, NULL, BCRYPT_ALG_HANDLE_HMAC_FLAG))
          && SUCESSO(BCryptDeriveKeyPBKDF2(provedor, (PUCHAR)senha, (ULONG)strlen(senha), (PUCHAR)sal,
                                           (ULONG)strlen(sal), (ULONGLONG)iteracoes, saida, (ULONG)tamanho, 0));
    if (provedor) BCryptCloseAlgorithmProvider(provedor, 0);
    return ok;
}

// ── AES-256-GCM ─────────────────────────────────────────────────────────────

static int executar_gcm(int cifrar, const unsigned char chave[32], const unsigned char nonce[12],
                        const unsigned char* entrada, size_t tamanho, unsigned char* saida,
                        unsigned char etiqueta[16]) {
    BCRYPT_ALG_HANDLE provedor = NULL;
    BCRYPT_KEY_HANDLE segredo = NULL;
    BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO modo;
    BCRYPT_INIT_AUTH_MODE_INFO(modo);
    modo.pbNonce = (PUCHAR)nonce;
    modo.cbNonce = 12;
    modo.pbTag = etiqueta;
    modo.cbTag = 16;

    ULONG escritos = 0;
    int ok = SUCESSO(BCryptOpenAlgorithmProvider(&provedor, BCRYPT_AES_ALGORITHM, NULL, 0))
          && SUCESSO(BCryptSetProperty(provedor, BCRYPT_CHAINING_MODE, (PUCHAR)BCRYPT_CHAIN_MODE_GCM,
                                       sizeof(BCRYPT_CHAIN_MODE_GCM), 0))
          && SUCESSO(BCryptGenerateSymmetricKey(provedor, &segredo, NULL, 0, (PUCHAR)chave, 32, 0));
    if (ok) {
        ok = cifrar
            ? SUCESSO(BCryptEncrypt(segredo, (PUCHAR)entrada, (ULONG)tamanho, &modo, NULL, 0, saida, (ULONG)tamanho, &escritos, 0))
            : SUCESSO(BCryptDecrypt(segredo, (PUCHAR)entrada, (ULONG)tamanho, &modo, NULL, 0, saida, (ULONG)tamanho, &escritos, 0));
    }
    if (segredo) BCryptDestroyKey(segredo);
    if (provedor) BCryptCloseAlgorithmProvider(provedor, 0);
    return ok && escritos == tamanho;
}

int delegua_cript_prim_gcm_cifrar(const unsigned char chave[32], const unsigned char nonce[12],
                                  const unsigned char* texto, size_t tamanho, unsigned char* cifrado,
                                  unsigned char etiqueta[16]) {
    return executar_gcm(1, chave, nonce, texto, tamanho, cifrado, etiqueta);
}

int delegua_cript_prim_gcm_decifrar(const unsigned char chave[32], const unsigned char nonce[12],
                                    const unsigned char* cifrado, size_t tamanho, unsigned char* texto,
                                    unsigned char etiqueta[16]) {
    return executar_gcm(0, chave, nonce, cifrado, tamanho, texto, etiqueta);
}

// ── RSA: chaves em PEM ──────────────────────────────────────────────────────
//
// Os formatos são os do OpenSSL: "PRIVATE KEY" (PKCS#8) e "PUBLIC KEY" (SubjectPublicKeyInfo).
// Na leitura, "RSA PRIVATE KEY" (PKCS#1) também é aceito. Entre a CryptoAPI, que codifica o
// ASN.1, e a CNG, as chaves passam no formato de blob da CryptoAPI, que as duas conhecem.

// Codifica uma estrutura da CryptoAPI em DER (liberar com LocalFree).
static BYTE* codificar(LPCSTR tipo, const void* estrutura, DWORD* tamanho) {
    BYTE* der = NULL;
    if (!CryptEncodeObjectEx(CODIFICACAO, tipo, estrutura, CRYPT_ENCODE_ALLOC_FLAG, NULL, &der, tamanho)) return NULL;
    return der;
}

// Decodifica DER numa estrutura da CryptoAPI (liberar com LocalFree).
static void* decodificar(LPCSTR tipo, const BYTE* der, DWORD tamanho, DWORD* tam_estrutura) {
    void* estrutura = NULL;
    if (!CryptDecodeObjectEx(CODIFICACAO, tipo, der, tamanho, CRYPT_DECODE_ALLOC_FLAG, NULL, &estrutura, tam_estrutura)) return NULL;
    return estrutura;
}

static char* der_para_pem(const BYTE* der, DWORD tamanho, const char* rotulo) {
    DWORD formato = CRYPT_STRING_BASE64 | CRYPT_STRING_NOCR;
    DWORD tam_base64 = 0;
    if (!CryptBinaryToStringA(der, tamanho, formato, NULL, &tam_base64)) return NULL;
    char* base64 = (char*)malloc(tam_base64);
    if (!base64) return NULL;
    if (!CryptBinaryToStringA(der, tamanho, formato, base64, &tam_base64)) { free(base64); return NULL; }

    // "-----BEGIN X-----\n" + base64 (com quebra no final) + "-----END X-----\n"
    size_t total = strlen(base64) + 2 * strlen(rotulo) + 34;
    char* pem = delegua_arc_texto_criar(total);
    if (pem) snprintf(pem, total + 1, "-----BEGIN %s-----\n%s-----END %s-----\n", rotulo, base64, rotulo);
    free(base64);
    return pem;
}

// Lê o bloco PEM com o rótulo indicado (liberar com free).
static BYTE* pem_para_der(const char* pem, const char* rotulo, DWORD* tamanho) {
    char inicio[64], fim[64];
    snprintf(inicio, sizeof(inicio), "-----BEGIN %s-----", rotulo);
    snprintf(fim, sizeof(fim), "-----END %s-----", rotulo);
    const char* corpo = strstr(pem, inicio);
    if (!corpo) return NULL;
    corpo += strlen(inicio);
    const char* final = strstr(corpo, fim);
    if (!final) return NULL;

    DWORD tam_texto = (DWORD)(final - corpo);
    if (!CryptStringToBinaryA(corpo, tam_texto, CRYPT_STRING_BASE64, NULL, tamanho, NULL, NULL)) return NULL;
    BYTE* der = (BYTE*)malloc(*tamanho ? *tamanho : 1);
    if (!der) return NULL;
    if (!CryptStringToBinaryA(corpo, tam_texto, CRYPT_STRING_BASE64, der, tamanho, NULL, NULL)) { free(der); return NULL; }
    return der;
}

static BCRYPT_KEY_HANDLE importar_blob_privado(BYTE* blob, DWORD tamanho) {
    BCRYPT_ALG_HANDLE provedor = NULL;
    BCRYPT_KEY_HANDLE chave = NULL;
    if (!SUCESSO(BCryptOpenAlgorithmProvider(&provedor, BCRYPT_RSA_ALGORITHM, NULL, 0))) return NULL;
    if (!SUCESSO(BCryptImportKeyPair(provedor, NULL, LEGACY_RSAPRIVATE_BLOB, &chave, blob, tamanho, 0))) chave = NULL;
    BCryptCloseAlgorithmProvider(provedor, 0);
    return chave;
}

// Exporta a chave no formato de blob indicado (liberar com free).
static BYTE* exportar_blob(BCRYPT_KEY_HANDLE chave, LPCWSTR tipo, ULONG* tamanho) {
    if (!SUCESSO(BCryptExportKey(chave, NULL, tipo, NULL, 0, tamanho, 0))) return NULL;
    BYTE* blob = (BYTE*)malloc(*tamanho);
    if (!blob) return NULL;
    if (!SUCESSO(BCryptExportKey(chave, NULL, tipo, blob, *tamanho, tamanho, 0))) { free(blob); return NULL; }
    return blob;
}

static BCRYPT_KEY_HANDLE ler_chave_privada(const char* pem) {
    DWORD tam_der = 0, tam_blob = 0, tam_info = 0;
    BYTE* blob = NULL;
    BYTE* der = pem_para_der(pem, "PRIVATE KEY", &tam_der);
    if (der) {
        CRYPT_PRIVATE_KEY_INFO* info = (CRYPT_PRIVATE_KEY_INFO*)decodificar(PKCS_PRIVATE_KEY_INFO, der, tam_der, &tam_info);
        if (info && info->Algorithm.pszObjId && strcmp(info->Algorithm.pszObjId, szOID_RSA_RSA) == 0) {
            blob = (BYTE*)decodificar(PKCS_RSA_PRIVATE_KEY, info->PrivateKey.pbData, info->PrivateKey.cbData, &tam_blob);
        }
        if (info) LocalFree(info);
    } else {
        der = pem_para_der(pem, "RSA PRIVATE KEY", &tam_der);
        if (!der) return NULL;
        blob = (BYTE*)decodificar(PKCS_RSA_PRIVATE_KEY, der, tam_der, &tam_blob);
    }
    free(der);
    if (!blob) return NULL;

    BCRYPT_KEY_HANDLE chave = importar_blob_privado(blob, tam_blob);
    SecureZeroMemory(blob, tam_blob);
    LocalFree(blob);
    return chave;
}

static BCRYPT_KEY_HANDLE ler_chave_publica(const char* pem) {
    DWORD tam_der = 0, tam_info = 0;
    BYTE* der = pem_para_der(pem, "PUBLIC KEY", &tam_der);
    if (!der) return NULL;
    CERT_PUBLIC_KEY_INFO* info = (CERT_PUBLIC_KEY_INFO*)decodificar(X509_PUBLIC_KEY_INFO, der, tam_der, &tam_info);
    free(der);
    if (!info) return NULL;

    BCRYPT_KEY_HANDLE chave = NULL;
    if (!info->Algorithm.pszObjId || strcmp(info->Algorithm.pszObjId, szOID_RSA_RSA) != 0
        || !CryptImportPublicKeyInfoEx2(X509_ASN_ENCODING, info, 0, NULL, &chave)) {
        chave = NULL;
    }
    LocalFree(info);
    return chave;
}

// Identificador de algoritmo RSA, com o parâmetro NULL que o ASN.1 exige.
static CRYPT_ALGORITHM_IDENTIFIER algoritmo_rsa(void) {
    static BYTE parametro_nulo[] = { 0x05, 0x00 };
    CRYPT_ALGORITHM_IDENTIFIER algoritmo;
    memset(&algoritmo, 0, sizeof(algoritmo));
    algoritmo.pszObjId = (LPSTR)szOID_RSA_RSA;
    algoritmo.Parameters.cbData = sizeof(parametro_nulo);
    algoritmo.Parameters.pbData = parametro_nulo;
    return algoritmo;
}

static char* escrever_chave_privada(BCRYPT_KEY_HANDLE chave) {
    ULONG tam_blob = 0;
    BYTE* blob = exportar_blob(chave, LEGACY_RSAPRIVATE_BLOB, &tam_blob);
    if (!blob) return NULL;
    DWORD tam_pkcs1 = 0, tam_pkcs8 = 0;
    BYTE* pkcs1 = codificar(PKCS_RSA_PRIVATE_KEY, blob, &tam_pkcs1);
    SecureZeroMemory(blob, tam_blob);
    free(blob);
    if (!pkcs1) return NULL;

    CRYPT_PRIVATE_KEY_INFO info;
    memset(&info, 0, sizeof(info));
    info.Algorithm = algoritmo_rsa();
    info.PrivateKey.cbData = tam_pkcs1;
    info.PrivateKey.pbData = pkcs1;
    BYTE* pkcs8 = codificar(PKCS_PRIVATE_KEY_INFO, &info, &tam_pkcs8);
    SecureZeroMemory(pkcs1, tam_pkcs1);
    LocalFree(pkcs1);
    if (!pkcs8) return NULL;

    char* pem = der_para_pem(pkcs8, tam_pkcs8, "PRIVATE KEY");
    SecureZeroMemory(pkcs8, tam_pkcs8);
    LocalFree(pkcs8);
    return pem;
}

static char* escrever_chave_publica(BCRYPT_KEY_HANDLE chave) {
    ULONG tam_blob = 0;
    BYTE* blob = exportar_blob(chave, LEGACY_RSAPUBLIC_BLOB, &tam_blob);
    if (!blob) return NULL;
    DWORD tam_pkcs1 = 0, tam_spki = 0;
    BYTE* pkcs1 = codificar(RSA_CSP_PUBLICKEYBLOB, blob, &tam_pkcs1);
    free(blob);
    if (!pkcs1) return NULL;

    CERT_PUBLIC_KEY_INFO info;
    memset(&info, 0, sizeof(info));
    info.Algorithm = algoritmo_rsa();
    info.PublicKey.cbData = tam_pkcs1;
    info.PublicKey.pbData = pkcs1;
    BYTE* spki = codificar(X509_PUBLIC_KEY_INFO, &info, &tam_spki);
    LocalFree(pkcs1);
    if (!spki) return NULL;

    char* pem = der_para_pem(spki, tam_spki, "PUBLIC KEY");
    LocalFree(spki);
    return pem;
}

char* delegua_cript_prim_rsa_gerar(int bits) {
    // A CNG só gera chaves com múltiplos de 64 bits.
    ULONG tamanho = ((ULONG)bits + 63) / 64 * 64;
    BCRYPT_ALG_HANDLE provedor = NULL;
    BCRYPT_KEY_HANDLE chave = NULL;
    char* pem = NULL;
    if (!SUCESSO(BCryptOpenAlgorithmProvider(&provedor, BCRYPT_RSA_ALGORITHM, NULL, 0))) return NULL;
    if (SUCESSO(BCryptGenerateKeyPair(provedor, &chave, tamanho, 0)) && SUCESSO(BCryptFinalizeKeyPair(chave, 0))) {
        pem = escrever_chave_privada(chave);
    }
    if (chave) BCryptDestroyKey(chave);
    BCryptCloseAlgorithmProvider(provedor, 0);
    return pem;
}

char* delegua_cript_prim_rsa_publica(const char* pem_privada) {
    BCRYPT_KEY_HANDLE chave = ler_chave_privada(pem_privada);
    if (!chave) return NULL;
    char* pem = escrever_chave_publica(chave);
    BCryptDestroyKey(chave);
    return pem;
}

// ── RSA: operações ──────────────────────────────────────────────────────────

static BCRYPT_OAEP_PADDING_INFO preenchimento_oaep(void) {
    BCRYPT_OAEP_PADDING_INFO preenchimento = { BCRYPT_SHA256_ALGORITHM, NULL, 0 };
    return preenchimento;
}

unsigned char* delegua_cript_prim_rsa_cifrar(const char* pem_publica, const void* dados, size_t tam_dados, size_t* tam_saida) {
    BCRYPT_KEY_HANDLE chave = ler_chave_publica(pem_publica);
    if (!chave) return NULL;
    BCRYPT_OAEP_PADDING_INFO oaep = preenchimento_oaep();
    ULONG tamanho = 0;
    unsigned char* saida = NULL;
    if (SUCESSO(BCryptEncrypt(chave, (PUCHAR)dados, (ULONG)tam_dados, &oaep, NULL, 0, NULL, 0, &tamanho, BCRYPT_PAD_OAEP))
        && (saida = (unsigned char*)malloc(tamanho)) != NULL
        && !SUCESSO(BCryptEncrypt(chave, (PUCHAR)dados, (ULONG)tam_dados, &oaep, NULL, 0, saida, tamanho, &tamanho, BCRYPT_PAD_OAEP))) {
        free(saida);
        saida = NULL;
    }
    BCryptDestroyKey(chave);
    *tam_saida = tamanho;
    return saida;
}

unsigned char* delegua_cript_prim_rsa_decifrar(const char* pem_privada, const void* dados, size_t tam_dados, size_t* tam_saida) {
    BCRYPT_KEY_HANDLE chave = ler_chave_privada(pem_privada);
    if (!chave) return NULL;
    BCRYPT_OAEP_PADDING_INFO oaep = preenchimento_oaep();
    ULONG tamanho = 0;
    unsigned char* saida = NULL;
    if (SUCESSO(BCryptDecrypt(chave, (PUCHAR)dados, (ULONG)tam_dados, &oaep, NULL, 0, NULL, 0, &tamanho, BCRYPT_PAD_OAEP))
        && (saida = (unsigned char*)malloc(tamanho ? tamanho : 1)) != NULL
        && !SUCESSO(BCryptDecrypt(chave, (PUCHAR)dados, (ULONG)tam_dados, &oaep, NULL, 0, saida, tamanho, &tamanho, BCRYPT_PAD_OAEP))) {
        free(saida);
        saida = NULL;
    }
    BCryptDestroyKey(chave);
    *tam_saida = tamanho;
    return saida;
}

unsigned char* delegua_cript_prim_rsa_assinar(const char* pem_privada, const void* dados, size_t tam_dados, size_t* tam_saida) {
    unsigned char resumo[DELEGUA_CRIPT_RESUMO_MAXIMO];
    size_t tam_resumo = 0;
    if (!delegua_cript_prim_resumo(RESUMO_SHA256, dados, tam_dados, resumo, &tam_resumo)) return NULL;
    BCRYPT_KEY_HANDLE chave = ler_chave_privada(pem_privada);
    if (!chave) return NULL;
    BCRYPT_PKCS1_PADDING_INFO pkcs1 = { BCRYPT_SHA256_ALGORITHM };
    ULONG tamanho = 0;
    unsigned char* saida = NULL;
    if (SUCESSO(BCryptSignHash(chave, &pkcs1, resumo, (ULONG)tam_resumo, NULL, 0, &tamanho, BCRYPT_PAD_PKCS1))
        && (saida = (unsigned char*)malloc(tamanho)) != NULL
        && !SUCESSO(BCryptSignHash(chave, &pkcs1, resumo, (ULONG)tam_resumo, saida, tamanho, &tamanho, BCRYPT_PAD_PKCS1))) {
        free(saida);
        saida = NULL;
    }
    BCryptDestroyKey(chave);
    *tam_saida = tamanho;
    return saida;
}

int delegua_cript_prim_rsa_verificar(const char* pem_publica, const void* dados, size_t tam_dados,
                                     const unsigned char* assinatura, size_t tam_assinatura) {
    unsigned char resumo[DELEGUA_CRIPT_RESUMO_MAXIMO];
    size_t tam_resumo = 0;
    if (!delegua_cript_prim_resumo(RESUMO_SHA256, dados, tam_dados, resumo, &tam_resumo)) return 0;
    BCRYPT_KEY_HANDLE chave = ler_chave_publica(pem_publica);
    if (!chave) return 0;
    BCRYPT_PKCS1_PADDING_INFO pkcs1 = { BCRYPT_SHA256_ALGORITHM };
    int valida = SUCESSO(BCryptVerifySignature(chave, &pkcs1, resumo, (ULONG)tam_resumo, (PUCHAR)assinatura,
                                               (ULONG)tam_assinatura, BCRYPT_PAD_PKCS1));
    BCryptDestroyKey(chave);
    return valida;
}

#else

// Uma unidade de tradução em C não pode ser vazia.
typedef int delegua_cript_cng_vazio;

#endif
