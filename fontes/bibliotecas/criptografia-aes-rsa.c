// Sub-fase F.1c — AES-256-GCM e RSA.
// Compilar com criptografia-cng.c (Windows) ou criptografia-openssl.c (demais sistemas).
#include "criptografia.h"
#include "arc.h"
#include "criptografia-primitivas.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// ── Utilitários internos ─────────────────────────────────────────────────────

// Bytes → hex string (alocado).
static char* bytes_para_hex(const unsigned char* b, size_t n) {
    char* h = delegua_arc_texto_criar(n * 2);
    if (!h) return NULL;
    for (size_t i = 0; i < n; i++) sprintf(h + i * 2, "%02x", b[i]);
    h[n * 2] = '\0';
    return h;
}

// Hex string → bytes (alocado). Retorna número de bytes em *out_len.
static unsigned char* hex_para_bytes(const char* hex, size_t* out_len) {
    size_t hex_len = strlen(hex);
    if (hex_len % 2 != 0) return NULL;
    size_t n = hex_len / 2;
    unsigned char* b = (unsigned char*)malloc(n);
    if (!b) return NULL;
    for (size_t i = 0; i < n; i++) {
        unsigned int byte;
        sscanf(hex + i * 2, "%02x", &byte);
        b[i] = (unsigned char)byte;
    }
    *out_len = n;
    return b;
}

// Deriva 32 bytes de chave AES a partir de uma string (SHA-256).
static int derivar_chave_aes(const char* s, unsigned char out[32]) {
    size_t tamanho = 0;
    return delegua_cript_prim_resumo(RESUMO_SHA256, s, strlen(s), out, &tamanho) && tamanho == 32;
}

// Deriva 12 bytes de nonce GCM a partir de uma string (primeiros 12 bytes de MD5).
static int derivar_nonce_gcm(const char* s, unsigned char out[12]) {
    if (!s || s[0] == '\0') { memset(out, 0, 12); return 1; }
    unsigned char md5[16];
    size_t tamanho = 0;
    if (!delegua_cript_prim_resumo(RESUMO_MD5, s, strlen(s), md5, &tamanho)) return 0;
    memcpy(out, md5, 12);
    return 1;
}

// ── AES-256-GCM ─────────────────────────────────────────────────────────────
//
// Formato do ciphertext: hex(bytes_cifrados) + hex(tag_16_bytes)
// Tamanho da saída: 2*(len(texto) + 16) caracteres.

char* delegua_cript_aes256_cifrar(char* texto, char* chave, char* iv) {
    if (!texto || !chave) return NULL;
    int tam_texto = (int)strlen(texto);

    unsigned char key[32], nonce[12];
    if (!derivar_chave_aes(chave, key)) return NULL;
    if (!derivar_nonce_gcm(iv ? iv : "", nonce)) return NULL;

    unsigned char* cifrado = (unsigned char*)malloc(tam_texto + 1);
    if (!cifrado) return NULL;

    unsigned char tag[16];
    if (!delegua_cript_prim_gcm_cifrar(key, nonce, (const unsigned char*)texto, (size_t)tam_texto, cifrado, tag)) {
        free(cifrado); return NULL;
    }
    int total = tam_texto;
    // resultado = hex(ciphertext) + hex(tag)
    char* resultado = delegua_arc_texto_criar((total + 16) * 2);
    if (!resultado) { free(cifrado); return NULL; }
    for (int i = 0; i < total; i++) sprintf(resultado + i * 2, "%02x", cifrado[i]);
    for (int i = 0; i < 16; i++) sprintf(resultado + (total + i) * 2, "%02x", tag[i]);
    resultado[(total + 16) * 2] = '\0';

    free(cifrado);
    return resultado;
}

char* delegua_cript_aes256_decifrar(char* cifrado_hex, char* chave, char* iv) {
    if (!cifrado_hex || !chave) return NULL;
    int hex_len = (int)strlen(cifrado_hex);
    if (hex_len < 32) return NULL; // mínimo: texto vazio + tag (32 hex chars)

    // Últimos 32 hex chars = tag (16 bytes)
    int texto_hex_len = hex_len - 32;
    int n_texto = texto_hex_len / 2;

    size_t dummy;
    unsigned char* bytes_cifrados = hex_para_bytes(cifrado_hex, &dummy);
    if (!bytes_cifrados) return NULL;
    unsigned char tag[16];
    for (int i = 0; i < 16; i++) {
        unsigned int b;
        sscanf(cifrado_hex + texto_hex_len + i * 2, "%02x", &b);
        tag[i] = (unsigned char)b;
    }

    unsigned char key[32], nonce[12];
    if (!derivar_chave_aes(chave, key) || !derivar_nonce_gcm(iv ? iv : "", nonce)) {
        free(bytes_cifrados); return NULL;
    }

    unsigned char* plain = (unsigned char*)delegua_arc_texto_criar(n_texto);
    if (!plain) { free(bytes_cifrados); return NULL; }

    int ok = delegua_cript_prim_gcm_decifrar(key, nonce, bytes_cifrados, (size_t)n_texto, plain, tag);
    free(bytes_cifrados);

    if (!ok) { delegua_arc_liberar(plain); return NULL; } // falha de autenticação GCM
    plain[n_texto] = '\0';
    return (char*)plain;
}

// ── RSA ──────────────────────────────────────────────────────────────────────

// Gera chave privada RSA com bits bits; retorna PEM alocado.
char* delegua_cript_rsa_gerar_privada(int bits) {
    if (bits < 512) bits = 2048;
    return delegua_cript_prim_rsa_gerar(bits);
}

// Deriva a chave pública PEM a partir da chave privada PEM.
char* delegua_cript_rsa_derivar_publica(char* chave_privada_pem) {
    if (!chave_privada_pem) return NULL;
    return delegua_cript_prim_rsa_publica(chave_privada_pem);
}

// Cifra texto com chave pública RSA-OAEP-SHA256; retorna hex.
char* delegua_cript_rsa_cifrar(char* texto, char* chave_publica_pem) {
    if (!texto || !chave_publica_pem) return NULL;
    size_t tamanho = 0;
    unsigned char* cifrado = delegua_cript_prim_rsa_cifrar(chave_publica_pem, texto, strlen(texto), &tamanho);
    if (!cifrado) return NULL;
    char* hex = bytes_para_hex(cifrado, tamanho);
    free(cifrado);
    return hex;
}

// Decifra ciphertext hex com chave privada RSA-OAEP-SHA256; retorna plaintext.
char* delegua_cript_rsa_decifrar(char* cifrado_hex, char* chave_privada_pem) {
    if (!cifrado_hex || !chave_privada_pem) return NULL;
    size_t n_bytes, tamanho = 0;
    unsigned char* cifrado = hex_para_bytes(cifrado_hex, &n_bytes);
    if (!cifrado) return NULL;
    unsigned char* bytes = delegua_cript_prim_rsa_decifrar(chave_privada_pem, cifrado, n_bytes, &tamanho);
    free(cifrado);
    if (!bytes) return NULL;

    char* texto = delegua_arc_texto_criar(tamanho);
    if (texto) { memcpy(texto, bytes, tamanho); texto[tamanho] = '\0'; }
    free(bytes);
    return texto;
}

// Assina texto com chave privada RSA (SHA-256); retorna assinatura hex.
char* delegua_cript_rsa_assinar(char* texto, char* chave_privada_pem) {
    if (!texto || !chave_privada_pem) return NULL;
    size_t tamanho = 0;
    unsigned char* assinatura = delegua_cript_prim_rsa_assinar(chave_privada_pem, texto, strlen(texto), &tamanho);
    if (!assinatura) return NULL;
    char* hex = bytes_para_hex(assinatura, tamanho);
    free(assinatura);
    return hex;
}

// Verifica assinatura hex com chave pública RSA (SHA-256). Retorna 1=válido, 0=inválido.
int delegua_cript_rsa_verificar(char* texto, char* assinatura_hex, char* chave_publica_pem) {
    if (!texto || !assinatura_hex || !chave_publica_pem) return 0;
    size_t n_bytes;
    unsigned char* assinatura = hex_para_bytes(assinatura_hex, &n_bytes);
    if (!assinatura) return 0;
    int valida = delegua_cript_prim_rsa_verificar(chave_publica_pem, texto, strlen(texto), assinatura, n_bytes);
    free(assinatura);
    return valida;
}
