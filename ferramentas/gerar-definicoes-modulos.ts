// Gera `definicoes-modulos.json` (raiz do repositório) a partir de `fontes/definicoes-modulos/`.
// O arquivo é publicado com o pacote e lido por editores (`delegua-lsp`) para tipos,
// documentação e completude dos módulos embutidos (`importar("rede")`, ...).
// Nunca edite o JSON à mão: um teste unitário compara o arquivo com o gerado.
//
// Uso: yarn gerar-definicoes-modulos   (também executado por `yarn empacotar`)
import * as fs from 'fs';
import * as path from 'path';

import { ARQUIVO_DEFINICOES_MODULOS, gerarDefinicoesModulosJson } from '../fontes/definicoes-modulos/publicacao';

const destino = path.resolve(__dirname, '..', ARQUIVO_DEFINICOES_MODULOS);
fs.writeFileSync(destino, gerarDefinicoesModulosJson());
console.log(`${ARQUIVO_DEFINICOES_MODULOS} gerado.`);
