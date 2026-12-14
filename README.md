# Biblioteca de Compilação Delégua para LLVM

O compilador canônico de Delégua para binário. Converte código Delégua no _assembly_ [LLVM](https://pt.wikipedia.org/wiki/LLVM) (ou representação intermediária de código [LLVM](https://pt.wikipedia.org/wiki/LLVM)), que pode ser usada para gerar executáveis, seja em qualquer sistema operacional, seja em certos dispositivos específicos. 

Funciona apenas com Node.js.

A documentação completa está na [wiki do projeto](https://github.com/DesignLiquido/delegua-llvm/wiki).

## Pré-requisitos

- [Node.js](https://nodejs.org/pt), pelo menos a versão LTS;
- [Yarn](https://yarnpkg.com/);
- [CMake](https://cmake.org/);
- [LLVM](https://llvm.org/) 23.

Recomendamos Linux ou macOS, onde essas dependências são mais fáceis de obter e configurar. Os roteiros de instalação para Linux, macOS e Windows estão na página [Instalação](https://github.com/DesignLiquido/delegua-llvm/wiki/Instala%C3%A7%C3%A3o) da wiki.

## Uso

```sh
npx @designliquido/delegua-llvm <arquivo.delegua>
```

O compilador gera a representação intermediária LLVM, compila a biblioteca de tempo de execução e liga tudo em um binário executável, no mesmo diretório do arquivo de entrada e com o mesmo nome (sem extensão).

| Opção | Descrição |
|-------|-----------|
| `-o <nome>` | Define o nome do binário de saída |
| `-g`, `--debug` | Emite símbolos de depuração DWARF no binário |
| `--alvo <sistema-arquitetura>` (ou `--target`) | Compila para outro sistema/arquitetura |
| `--listar-alvos` | Lista os alvos disponíveis |
| `--compilador-c <comando>` | Compilador C da biblioteca de tempo de execução e da ligação |
| `--sysroot <diretório>` | Cabeçalhos e bibliotecas do alvo, para compilação cruzada com `clang` |

Detalhes sobre compilação cruzada, depuração simbólica e variáveis de ambiente estão em [Uso do compilador](https://github.com/DesignLiquido/delegua-llvm/wiki/Uso-do-compilador).

## Documentação

- [Instalação](https://github.com/DesignLiquido/delegua-llvm/wiki/Instala%C3%A7%C3%A3o)
- [Uso do compilador](https://github.com/DesignLiquido/delegua-llvm/wiki/Uso-do-compilador)
- [Classes estrangeiras (FFI)](https://github.com/DesignLiquido/delegua-llvm/wiki/Classes-estrangeiras)
- [Importação e pacotes](https://github.com/DesignLiquido/delegua-llvm/wiki/Importa%C3%A7%C3%A3o-e-pacotes)
- [Módulos embutidos](https://github.com/DesignLiquido/delegua-llvm/wiki/M%C3%B3dulos-embutidos) (`processo`, `rede`, `tempo`)
- [Exceções](https://github.com/DesignLiquido/delegua-llvm/wiki/Exce%C3%A7%C3%B5es)
- [Gerenciamento de memória (ARC)](https://github.com/DesignLiquido/delegua-llvm/wiki/Gerenciamento-de-mem%C3%B3ria)
- [Benchmarks](https://github.com/DesignLiquido/delegua-llvm/wiki/Benchmarks)

## Contribuindo

- Nomes de variáveis, comentários e documentação devem estar em português, pois o projeto é em português.
- Utilize o Yarn como gerenciador de pacotes. Não utilize o `npm` diretamente.

## Inspiração

- https://mcyoung.xyz/2023/08/01/llvm-ir/ (em inglês)
- https://mukulrathi.com/create-your-own-programming-language/llvm-ir-cpp-api-tutorial/ (em inglês)
