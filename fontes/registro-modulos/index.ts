import {
    moduloArgumentos,
    moduloArquivos,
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
} from '../definicoes-modulos/index';
import { registradorDeModulo } from './registrador';

// Cada módulo é declarado a partir de sua definição em `definicoes-modulos/`.
export const registrarModuloMatematica = registradorDeModulo(moduloMatematica);
export const registrarModuloFisica = registradorDeModulo(moduloFisica);
export const registrarModuloEstatistica = registradorDeModulo(moduloEstatistica);
export const registrarModuloArquivos = registradorDeModulo(moduloArquivos);
export const registrarModuloCsv = registradorDeModulo(moduloCsv);
export const registrarModuloJson = registradorDeModulo(moduloJson);
export const registrarModuloHttp = registradorDeModulo(moduloHttp);
export const registrarModuloCriptografia = registradorDeModulo(moduloCriptografia);
export const registrarModuloDados = registradorDeModulo(moduloDados);
export const registrarModuloArgumentos = registradorDeModulo(moduloArgumentos);
export const registrarModuloProcesso = registradorDeModulo(moduloProcesso);
export const registrarModuloMemoria = registradorDeModulo(moduloMemoria);
export const registrarModuloRede = registradorDeModulo(moduloRede);
export const registrarModuloTempo = registradorDeModulo(moduloTempo);
