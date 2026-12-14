import { DefinicaoModulo } from './tipos';
import { moduloArgumentos } from './argumentos';
import { moduloArquivos } from './arquivos';
import { moduloBiblioteca } from './biblioteca';
import { moduloCriptografia } from './criptografia';
import { moduloCsv } from './csv';
import { moduloDados } from './dados';
import { moduloEstatistica } from './estatistica';
import { moduloFisica } from './fisica';
import { moduloHttp } from './http';
import { moduloJson } from './json';
import { moduloMatematica } from './matematica';
import { moduloMemoria } from './memoria';
import { moduloProcesso } from './processo';
import { moduloRede } from './rede';
import { moduloTempo } from './tempo';

export * from './tipos';
export {
    moduloArgumentos,
    moduloArquivos,
    moduloBiblioteca,
    moduloCriptografia,
    moduloCsv,
    moduloDados,
    moduloEstatistica,
    moduloFisica,
    moduloHttp,
    moduloJson,
    moduloMatematica,
    moduloMemoria,
    moduloProcesso,
    moduloRede,
    moduloTempo,
};

/** Módulos embutidos da realização `llvm`, pelo nome usado em `importar(...)`. */
export const definicoesModulos: { [nomeModulo: string]: DefinicaoModulo } = Object.fromEntries(
    [
        moduloArgumentos,
        moduloArquivos,
        moduloBiblioteca,
        moduloCriptografia,
        moduloCsv,
        moduloDados,
        moduloEstatistica,
        moduloFisica,
        moduloHttp,
        moduloJson,
        moduloMatematica,
        moduloMemoria,
        moduloProcesso,
        moduloRede,
        moduloTempo,
    ].map((modulo) => [modulo.nome, modulo])
);
