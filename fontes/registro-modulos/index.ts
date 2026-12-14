import {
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
} from '../definicoes-modulos/index';
import { registradorDeModulo } from './registrador';

// Cada módulo é declarado a partir de sua definição em `definicoes-modulos/`.
export const registrarModuloMatematica = registradorDeModulo(moduloMatematica);
export const registrarModuloFisica = registradorDeModulo(moduloFisica);
export const registrarModuloEstatistica = registradorDeModulo(moduloEstatistica);
export const registrarModuloArquivos = registradorDeModulo(moduloArquivos);
export const registrarModuloBiblioteca = registradorDeModulo(moduloBiblioteca);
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

// Membros deste arquivo em CompiladorLLVM: tipos (abaixo) e instalação no protótipo
// (Object.assign no fim de compilador-llvm.ts).
declare module '../compilador-llvm' {
    interface CompiladorLLVM {
        registrarModuloMatematica: typeof registrarModuloMatematica;
        registrarModuloFisica: typeof registrarModuloFisica;
        registrarModuloEstatistica: typeof registrarModuloEstatistica;
        registrarModuloArquivos: typeof registrarModuloArquivos;
        registrarModuloBiblioteca: typeof registrarModuloBiblioteca;
        registrarModuloCsv: typeof registrarModuloCsv;
        registrarModuloJson: typeof registrarModuloJson;
        registrarModuloHttp: typeof registrarModuloHttp;
        registrarModuloCriptografia: typeof registrarModuloCriptografia;
        registrarModuloDados: typeof registrarModuloDados;
        registrarModuloArgumentos: typeof registrarModuloArgumentos;
        registrarModuloProcesso: typeof registrarModuloProcesso;
        registrarModuloMemoria: typeof registrarModuloMemoria;
        registrarModuloRede: typeof registrarModuloRede;
        registrarModuloTempo: typeof registrarModuloTempo;
    }
}

export const membrosRegistroModulos = {
    registrarModuloMatematica,
    registrarModuloFisica,
    registrarModuloEstatistica,
    registrarModuloArquivos,
    registrarModuloBiblioteca,
    registrarModuloCsv,
    registrarModuloJson,
    registrarModuloHttp,
    registrarModuloCriptografia,
    registrarModuloDados,
    registrarModuloArgumentos,
    registrarModuloProcesso,
    registrarModuloMemoria,
    registrarModuloRede,
    registrarModuloTempo,
};
