/**
 * Definições dos módulos embutidos na realização `llvm` (`importar("rede")`, `importar("json")`, ...).
 *
 * São dados puros, sem dependência do LLVM: o compilador os usa para declarar as funções C
 * (`registro-modulos/`), e `ferramentas/gerar-definicoes-modulos.ts` os publica em
 * `definicoes-modulos.json`, que editores usam para tipos, documentação e completude.
 *
 * Tipos usam os nomes de Delégua (`texto`, `inteiro`, `número`, `lógico`, `vazio`, `qualquer`,
 * `dicionário`, `T[]`), mais `longo`, `ponteiro` e `opaco:<nome>` para objetos opacos
 * (ex.: `opaco:soquete`), que seguem a ABI descrita em `registro-modulos/registrador.ts`.
 */

export interface DefinicaoArgumentoModulo {
    nome: string;
    tipo: string;
    documentacao?: string;
    /** Falso para argumentos opcionais. Padrão: verdadeiro. */
    obrigatorio?: boolean;
}

export interface DefinicaoMembroModulo {
    /** Função C da biblioteca de tempo de execução que realiza o membro. */
    funcaoC: string;
    argumentos: DefinicaoArgumentoModulo[];
    tipoRetorno: string;
    documentacao?: string;
    /** Membro que é um valor (`argumentos.quantidade`), e não uma função: lido sem chamada. */
    ehValor?: boolean;
}

export interface DefinicaoModulo {
    nome: string;
    documentacao?: string;
    membros: { [nomeMembro: string]: DefinicaoMembroModulo };
}
