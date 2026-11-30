[CmdletBinding()]
param(
    [string]$PastaLLVM = (Join-Path $PSScriptRoot '..\.ferramentas\LLVM-23.1.6-win64'),
    [string]$PastaClang = (Join-Path $PSScriptRoot '..\.ferramentas\clang+llvm-23.1.6-x86_64-pc-windows-msvc')
)

$pastaCMakeLLVM = Join-Path $PastaLLVM 'lib\cmake\llvm'
if (-not (Test-Path (Join-Path $pastaCMakeLLVM 'LLVMConfig.cmake') -PathType Leaf)) {
    throw "LLVMConfig.cmake não encontrado em $pastaCMakeLLVM. Informe -PastaLLVM."
}

$pastaBinClang = Join-Path $PastaClang 'bin'
if (-not (Test-Path (Join-Path $pastaBinClang 'clang.exe') -PathType Leaf)) {
    throw "clang.exe não encontrado em $pastaBinClang. Informe -PastaClang."
}

$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (-not (Test-Path $vswhere -PathType Leaf)) {
    throw 'Instale o Visual Studio com Desenvolvimento para desktop com C++ e o Windows SDK.'
}

$visualStudio = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $visualStudio) {
    throw 'Os componentes de C++ x64 do Visual Studio não foram encontrados.'
}

Import-Module (Join-Path $visualStudio 'Common7\Tools\Microsoft.VisualStudio.DevShell.dll') -ErrorAction Stop
Enter-VsDevShell -VsInstallPath $visualStudio -SkipAutomaticLocation -DevCmdArguments '-arch=x64 -host_arch=x64' -ErrorAction Stop

$pastaCMake = Join-Path $visualStudio 'Common7\IDE\CommonExtensions\Microsoft\CMake\CMake\bin'
$pastas = @((Resolve-Path (Join-Path $PastaLLVM 'bin')).Path, (Resolve-Path $pastaBinClang).Path)
if (Test-Path (Join-Path $pastaCMake 'cmake.exe') -PathType Leaf) {
    $pastas += $pastaCMake
}

# O Clang mantém a DLL do AddressSanitizer fora do diretório bin no Windows.
$pastaRuntimeClang = & (Join-Path $pastaBinClang 'clang.exe') --print-runtime-dir
if ($pastaRuntimeClang -and (Test-Path -LiteralPath $pastaRuntimeClang -PathType Container)) {
    $pastas += $pastaRuntimeClang
}

$env:Path = (($pastas + ($env:Path -split ';')) | Select-Object -Unique) -join ';'
$env:LLVM_DIR = (Resolve-Path $pastaCMakeLLVM).Path
