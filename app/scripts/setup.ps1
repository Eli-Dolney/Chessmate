$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $taskRoot
$taskRuntime = Join-Path $taskRoot '.runtime'
$taskNodeDir = Join-Path $taskRuntime 'node-v22.23.4-win-x64'
if (!(Test-Path -LiteralPath (Join-Path $taskNodeDir 'node.exe'))) {
 New-Item -ItemType Directory -Path $taskRuntime -Force | Out-Null
 if (Test-Path -LiteralPath $taskNodeDir) {throw 'Incomplete Node runtime. Move its folder out of app\.runtime and run Setup again.'}
 # Use built-in .NET APIs even if Windows PowerShell cannot load utility modules.
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $taskDownload = Join-Path $taskRuntime ('setup-' + [guid]::NewGuid().ToString('N').Substring(0,12))
 New-Item -ItemType Directory -Path $taskDownload | Out-Null
 $taskZip = Join-Path $taskDownload 'node.zip'
 $ProgressPreference = 'SilentlyContinue'
 Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/v22.23.4/node-v22.23.4-win-x64.zip' -OutFile $taskZip
 $taskAlgorithm = [Security.Cryptography.SHA256]::Create()
 $taskInput = [IO.File]::OpenRead($taskZip)
 try { $taskHash = [BitConverter]::ToString($taskAlgorithm.ComputeHash($taskInput)).Replace('-', '') }
 finally { $taskInput.Dispose(); $taskAlgorithm.Dispose() }
 if ($taskHash -ne 'cbc74b5e0982c9dbb41525fd8fb5dcd32fbee237863f7829072f4639a1ce5f20') {throw 'Node download checksum mismatch.'}
 [IO.Compression.ZipFile]::ExtractToDirectory($taskZip, $taskDownload)
 $taskExtracted = Join-Path $taskDownload 'node-v22.23.4-win-x64'
 if (!(Test-Path -LiteralPath (Join-Path $taskExtracted 'node.exe'))) {throw 'Missing Node executable.'}
 if ((Split-Path -Parent ([IO.Path]::GetFullPath($taskExtracted))) -ne $taskDownload -or
     (Split-Path -Parent ([IO.Path]::GetFullPath($taskNodeDir))) -ne $taskRuntime) {throw 'Unexpected runtime path.'}
 [IO.Directory]::Move($taskExtracted, $taskNodeDir)
 Remove-Item -LiteralPath $taskZip
 [IO.Directory]::Delete($taskDownload)
}
$env:PATH = "$taskNodeDir;$env:PATH"
& (Join-Path $taskNodeDir 'npm.cmd') ci --include=dev --no-fund --no-audit
if($LASTEXITCODE -ne 0){throw 'Dependency installation failed.'}
& (Join-Path $taskNodeDir 'npm.cmd') run build
if($LASTEXITCODE -ne 0){throw 'Build failed.'}
Write-Output 'Ready! Double-click Launch Chessmate.cmd in Launchers\Windows. No internet is needed to play.'
