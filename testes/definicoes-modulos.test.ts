import * as fs from 'fs';
import * as path from 'path';

import { definicoesModulos } from '../fontes/definicoes-modulos';
import { ARQUIVO_DEFINICOES_MODULOS, gerarDefinicoesModulosJson } from '../fontes/definicoes-modulos/publicacao';

const raiz = path.resolve(__dirname, '..');
const semRetornoDeCarro = (texto: string) => texto.replace(/\r\n/g, '\n');

describe('Definições de módulos embutidos', () => {
    it('definicoes-modulos.json está atualizado (gere com `yarn gerar-definicoes-modulos`)', () => {
        const publicado = fs.readFileSync(path.join(raiz, ARQUIVO_DEFINICOES_MODULOS), 'utf-8');
        expect(semRetornoDeCarro(publicado)).toBe(gerarDefinicoesModulosJson());
    });

    it('package.json referencia o arquivo publicado', () => {
        const pacote = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf-8'));
        expect(pacote.delegua?.definicoesModulos).toBe(`./${ARQUIVO_DEFINICOES_MODULOS}`);
    });

    it('publica os módulos registrados pelo compilador', () => {
        const publicado = JSON.parse(gerarDefinicoesModulosJson());
        expect(publicado.versaoFormato).toBe(1);
        expect(publicado.realizacao).toBe('llvm');
        expect(Object.keys(publicado.modulos)).toEqual(Object.keys(definicoesModulos).sort());
        expect(publicado.modulos.rede.membros.codificarComponenteUrl).toEqual({
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: expect.stringContaining('componente de URL'),
        });
        // Detalhes da realização não são publicados; tipos usam os nomes de Delégua.
        expect(JSON.stringify(publicado)).not.toContain('funcaoC');
        expect(publicado.modulos.matematica.membros.potencia.tipoRetorno).toBe('número');
        expect(publicado.modulos.argumentos.membros.quantidade.ehValor).toBe(true);
    });

    describe.each(Object.values(definicoesModulos))('módulo $nome', (modulo) => {
        it('tem documentação', () => {
            expect(modulo.documentacao?.trim()).toBeTruthy();
        });

        it.each(Object.entries(modulo.membros))('%s tem argumentos nomeados e documentação', (_nome, membro) => {
            const nomes = membro.argumentos.map((argumento) => argumento.nome);
            for (const nome of nomes) {
                expect(nome).toMatch(/^[a-z][a-zA-Z0-9]*$/);
            }
            expect(new Set(nomes).size).toBe(nomes.length);
            expect(membro.documentacao?.trim()).toBeTruthy();
            expect(membro.funcaoC).toMatch(/^delegua_\w+$/);
            if (membro.ehValor) {
                expect(membro.argumentos).toEqual([]);
            }
        });
    });
});
