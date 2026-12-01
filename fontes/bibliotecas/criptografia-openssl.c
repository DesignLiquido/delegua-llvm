// Primitivas do módulo criptografia com o OpenSSL. No Windows: criptografia-cng.c.

#ifndef _WIN32

#include "criptografia-primitivas.h"
#include "arc.h"
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/pem.h>
#include <openssl/bio.h>
#include <openssl/rand.h>
#include <openssl/rsa.h>
#include <stdlib.h>
#include <string.h>

// ── Resumos, HMAC, aleatórios e PBKDF2 ──────────────────────────────────────

static const EVP_MD* resumo_evp(AlgoritmoResumo algoritmo) {
    switch (algoritmo) {
        case RESUMO_MD5: return EVP_md5();
        case RESUMO_SHA1: return EVP_sha1();
        case RESUMO_SHA512: return EVP_sha512();
        default: return EVP_sha256();
    }
}

int delegua_cript_prim_resumo(AlgoritmoResumo algoritmo, const void* dados, size_t tam_dados,
                              unsigned char* saida, size_t* tam_saida) {
    EVP_MD_CTX* ctx = EVP_MD_CTX_new();
    if (!ctx) return 0;
    unsigned int tamanho = 0;
    int ok = EVP_DigestInit_ex(ctx, resumo_evp(algoritmo), NULL) == 1
          && EVP_DigestUpdate(ctx, dados, tam_dados) == 1
          && EVP_DigestFinal_ex(ctx, saida, &tamanho) == 1;
    EVP_MD_CTX_free(ctx);
    *tam_saida = tamanho;
    return ok;
}

int delegua_cript_prim_hmac(AlgoritmoResumo algoritmo, const void* chave, size_t tam_chave,
                            const void* dados, size_t tam_dados, unsigned char* saida, size_t* tam_saida) {
    unsigned int tamanho = 0;
    int ok = HMAC(resumo_evp(algoritmo), chave, (int)tam_chave, (const unsigned char*)dados, tam_dados, saida, &tamanho) != NULL;
    *tam_saida = tamanho;
    return ok;
}

int delegua_cript_prim_aleatorio(unsigned char* saida, size_t tamanho) {
    return RAND_bytes(saida, (int)tamanho) == 1;
}

int delegua_cript_prim_pbkdf2_sha256(const char* senha, const char* sal, int iteracoes,
                                     unsigned char* saida, size_t tamanho) {
    return PKCS5_PBKDF2_HMAC(senha, (int)strlen(senha), (const unsigned char*)sal, (int)strlen(sal),
                             iteracoes, EVP_sha256(), (int)tamanho, saida) == 1;
}

// ── AES-256-GCM ─────────────────────────────────────────────────────────────

int delegua_cript_prim_gcm_cifrar(const unsigned char chave[32], const unsigned char nonce[12],
                                  const unsigned char* texto, size_t tamanho, unsigned char* cifrado,
                                  unsigned char etiqueta[16]) {
    EVP_CIPHER_CTX* ctx = EVP_CIPHER_CTX_new();
    if (!ctx) return 0;
    int parte1 = 0, parte2 = 0;
    int ok = EVP_EncryptInit_ex(ctx, EVP_aes_256_gcm(), NULL, NULL, NULL) == 1
          && EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_SET_IVLEN, 12, NULL) == 1
          && EVP_EncryptInit_ex(ctx, NULL, NULL, chave, nonce) == 1
          && EVP_EncryptUpdate(ctx, cifrado, &parte1, texto, (int)tamanho) == 1
          && EVP_EncryptFinal_ex(ctx, cifrado + parte1, &parte2) == 1
          && EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_GET_TAG, 16, etiqueta) == 1;
    EVP_CIPHER_CTX_free(ctx);
    return ok && (size_t)(parte1 + parte2) == tamanho;
}

int delegua_cript_prim_gcm_decifrar(const unsigned char chave[32], const unsigned char nonce[12],
                                    const unsigned char* cifrado, size_t tamanho, unsigned char* texto,
                                    unsigned char etiqueta[16]) {
    EVP_CIPHER_CTX* ctx = EVP_CIPHER_CTX_new();
    if (!ctx) return 0;
    int parte1 = 0, parte2 = 0;
    int ok = EVP_DecryptInit_ex(ctx, EVP_aes_256_gcm(), NULL, NULL, NULL) == 1
          && EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_SET_IVLEN, 12, NULL) == 1
          && EVP_DecryptInit_ex(ctx, NULL, NULL, chave, nonce) == 1
          && EVP_DecryptUpdate(ctx, texto, &parte1, cifrado, (int)tamanho) == 1
          && EVP_CIPHER_CTX_ctrl(ctx, EVP_CTRL_GCM_SET_TAG, 16, etiqueta) == 1
          && EVP_DecryptFinal_ex(ctx, texto + parte1, &parte2) == 1;
    EVP_CIPHER_CTX_free(ctx);
    return ok && (size_t)(parte1 + parte2) == tamanho;
}

// ── RSA: chaves em PEM ──────────────────────────────────────────────────────

static EVP_PKEY* ler_chave_privada(const char* pem) {
    BIO* bio = BIO_new_mem_buf(pem, -1);
    if (!bio) return NULL;
    EVP_PKEY* chave = PEM_read_bio_PrivateKey(bio, NULL, NULL, NULL);
    BIO_free(bio);
    return chave;
}

static EVP_PKEY* ler_chave_publica(const char* pem) {
    BIO* bio = BIO_new_mem_buf(pem, -1);
    if (!bio) return NULL;
    EVP_PKEY* chave = PEM_read_bio_PUBKEY(bio, NULL, NULL, NULL);
    BIO_free(bio);
    return chave;
}

static char* escrever_chave(EVP_PKEY* chave, int privada) {
    BIO* bio = BIO_new(BIO_s_mem());
    if (!bio) return NULL;
    int ok = privada ? PEM_write_bio_PrivateKey(bio, chave, NULL, NULL, 0, NULL, NULL) : PEM_write_bio_PUBKEY(bio, chave);
    char* pem = NULL;
    BUF_MEM* memoria = NULL;
    if (ok == 1 && BIO_get_mem_ptr(bio, &memoria) == 1 && (pem = delegua_arc_texto_criar(memoria->length)) != NULL) {
        memcpy(pem, memoria->data, memoria->length);
        pem[memoria->length] = '\0';
    }
    BIO_free(bio);
    return pem;
}

char* delegua_cript_prim_rsa_gerar(int bits) {
    EVP_PKEY_CTX* ctx = EVP_PKEY_CTX_new_id(EVP_PKEY_RSA, NULL);
    if (!ctx) return NULL;
    EVP_PKEY* chave = NULL;
    char* pem = NULL;
    if (EVP_PKEY_keygen_init(ctx) > 0 && EVP_PKEY_CTX_set_rsa_keygen_bits(ctx, bits) > 0 && EVP_PKEY_keygen(ctx, &chave) > 0) {
        pem = escrever_chave(chave, 1);
        EVP_PKEY_free(chave);
    }
    EVP_PKEY_CTX_free(ctx);
    return pem;
}

char* delegua_cript_prim_rsa_publica(const char* pem_privada) {
    EVP_PKEY* chave = ler_chave_privada(pem_privada);
    if (!chave) return NULL;
    char* pem = escrever_chave(chave, 0);
    EVP_PKEY_free(chave);
    return pem;
}

// ── RSA: operações ──────────────────────────────────────────────────────────

typedef int (*OperacaoRsa)(EVP_PKEY_CTX*, unsigned char*, size_t*, const unsigned char*, size_t);

// Cifra ou decifra com OAEP-SHA256. Consome `chave`.
static unsigned char* executar_oaep(EVP_PKEY* chave, int (*iniciar)(EVP_PKEY_CTX*), OperacaoRsa operar,
                                    const void* dados, size_t tam_dados, size_t* tam_saida) {
    if (!chave) return NULL;
    EVP_PKEY_CTX* ctx = EVP_PKEY_CTX_new(chave, NULL);
    EVP_PKEY_free(chave);
    if (!ctx) return NULL;
    unsigned char* saida = NULL;
    size_t tamanho = 0;
    if (iniciar(ctx) > 0
        && EVP_PKEY_CTX_set_rsa_padding(ctx, RSA_PKCS1_OAEP_PADDING) > 0
        && EVP_PKEY_CTX_set_rsa_oaep_md(ctx, EVP_sha256()) > 0
        && operar(ctx, NULL, &tamanho, (const unsigned char*)dados, tam_dados) > 0
        && (saida = (unsigned char*)malloc(tamanho ? tamanho : 1)) != NULL
        && operar(ctx, saida, &tamanho, (const unsigned char*)dados, tam_dados) <= 0) {
        free(saida);
        saida = NULL;
    }
    EVP_PKEY_CTX_free(ctx);
    *tam_saida = tamanho;
    return saida;
}

unsigned char* delegua_cript_prim_rsa_cifrar(const char* pem_publica, const void* dados, size_t tam_dados, size_t* tam_saida) {
    return executar_oaep(ler_chave_publica(pem_publica), EVP_PKEY_encrypt_init, EVP_PKEY_encrypt, dados, tam_dados, tam_saida);
}

unsigned char* delegua_cript_prim_rsa_decifrar(const char* pem_privada, const void* dados, size_t tam_dados, size_t* tam_saida) {
    return executar_oaep(ler_chave_privada(pem_privada), EVP_PKEY_decrypt_init, EVP_PKEY_decrypt, dados, tam_dados, tam_saida);
}

unsigned char* delegua_cript_prim_rsa_assinar(const char* pem_privada, const void* dados, size_t tam_dados, size_t* tam_saida) {
    EVP_PKEY* chave = ler_chave_privada(pem_privada);
    if (!chave) return NULL;
    EVP_MD_CTX* ctx = EVP_MD_CTX_new();
    unsigned char* saida = NULL;
    size_t tamanho = 0;
    if (ctx
        && EVP_DigestSignInit(ctx, NULL, EVP_sha256(), NULL, chave) == 1
        && EVP_DigestSignUpdate(ctx, dados, tam_dados) == 1
        && EVP_DigestSignFinal(ctx, NULL, &tamanho) == 1
        && (saida = (unsigned char*)malloc(tamanho)) != NULL
        && EVP_DigestSignFinal(ctx, saida, &tamanho) != 1) {
        free(saida);
        saida = NULL;
    }
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(chave);
    *tam_saida = tamanho;
    return saida;
}

int delegua_cript_prim_rsa_verificar(const char* pem_publica, const void* dados, size_t tam_dados,
                                     const unsigned char* assinatura, size_t tam_assinatura) {
    EVP_PKEY* chave = ler_chave_publica(pem_publica);
    if (!chave) return 0;
    EVP_MD_CTX* ctx = EVP_MD_CTX_new();
    int valida = ctx
        && EVP_DigestVerifyInit(ctx, NULL, EVP_sha256(), NULL, chave) == 1
        && EVP_DigestVerifyUpdate(ctx, dados, tam_dados) == 1
        && EVP_DigestVerifyFinal(ctx, assinatura, tam_assinatura) == 1;
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(chave);
    return valida;
}

#else

// Uma unidade de tradução em C não pode ser vazia.
typedef int delegua_cript_openssl_vazio;

#endif
