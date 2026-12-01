#ifndef DELEGUA_CRIPTOGRAFIA_PRIMITIVAS_H
#define DELEGUA_CRIPTOGRAFIA_PRIMITIVAS_H

// Primitivas usadas por criptografia-hashes.c e criptografia-aes-rsa.c, implementadas com a CNG
// no Windows (criptografia-cng.c) e com o OpenSSL nos demais sistemas (criptografia-openssl.c).
// As funções `int` retornam 1 em sucesso e 0 em falha.

#include <stddef.h>

typedef enum { RESUMO_MD5, RESUMO_SHA1, RESUMO_SHA256, RESUMO_SHA512 } AlgoritmoResumo;

// Tamanho do maior resumo (SHA-512), em bytes.
#define DELEGUA_CRIPT_RESUMO_MAXIMO 64

int delegua_cript_prim_resumo(AlgoritmoResumo algoritmo, const void* dados, size_t tam_dados,
                              unsigned char* saida, size_t* tam_saida);
int delegua_cript_prim_hmac(AlgoritmoResumo algoritmo, const void* chave, size_t tam_chave,
                            const void* dados, size_t tam_dados, unsigned char* saida, size_t* tam_saida);
int delegua_cript_prim_aleatorio(unsigned char* saida, size_t tamanho);
int delegua_cript_prim_pbkdf2_sha256(const char* senha, const char* sal, int iteracoes,
                                     unsigned char* saida, size_t tamanho);

int delegua_cript_prim_gcm_cifrar(const unsigned char chave[32], const unsigned char nonce[12],
                                  const unsigned char* texto, size_t tamanho, unsigned char* cifrado,
                                  unsigned char etiqueta[16]);
int delegua_cript_prim_gcm_decifrar(const unsigned char chave[32], const unsigned char nonce[12],
                                    const unsigned char* cifrado, size_t tamanho, unsigned char* texto,
                                    unsigned char etiqueta[16]);

// Chaves em PEM; textos devolvidos são ARC (+1), e NULL indica falha.
char* delegua_cript_prim_rsa_gerar(int bits);
char* delegua_cript_prim_rsa_publica(const char* pem_privada);

// Resultado alocado com malloc, ou NULL em falha. Cifra: OAEP com SHA-256. Assinatura: PKCS#1
// v1.5 com SHA-256.
unsigned char* delegua_cript_prim_rsa_cifrar(const char* pem_publica, const void* dados, size_t tam_dados, size_t* tam_saida);
unsigned char* delegua_cript_prim_rsa_decifrar(const char* pem_privada, const void* dados, size_t tam_dados, size_t* tam_saida);
unsigned char* delegua_cript_prim_rsa_assinar(const char* pem_privada, const void* dados, size_t tam_dados, size_t* tam_saida);
int delegua_cript_prim_rsa_verificar(const char* pem_publica, const void* dados, size_t tam_dados,
                                     const unsigned char* assinatura, size_t tam_assinatura);

#endif
