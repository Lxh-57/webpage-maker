param(
  [string]$IsccPath = $env:INNO_SETUP_ISCC
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$iss = Join-Path $PSScriptRoot 'installer.iss'

if (-not $IsccPath) {
  $candidates = @(
    'C:\Users\lxh\.webcraft-tools\InnoSetup7\ISCC.exe',
    'C:\Program Files\Inno Setup 7\ISCC.exe',
    'C:\Program Files (x86)\Inno Setup 7\ISCC.exe',
    'C:\Program Files (x86)\Inno Setup 6\ISCC.exe',
    'C:\Program Files\Inno Setup 6\ISCC.exe'
  )
  foreach ($c in $candidates) {
    if (Test-Path -LiteralPath $c) { $IsccPath = $c; break }
  }
}
if (-not $IsccPath -or -not (Test-Path -LiteralPath $IsccPath)) {
  throw '未找到 Inno Setup 编译器 ISCC.exe，请设置环境变量 INNO_SETUP_ISCC 指向 ISCC.exe。'
}

$dist = Join-Path $PSScriptRoot 'dist\网页工坊-win32-x64'
if (-not (Test-Path -LiteralPath (Join-Path $dist '网页工坊.exe'))) {
  throw "未找到打包后的应用目录：$dist。请先运行 npm run package。"
}

# Ensure the script is UTF-8 with BOM so Chinese literals are parsed correctly.
$text = [System.IO.File]::ReadAllText($iss, [System.Text.Encoding]::UTF8)
[System.IO.File]::WriteAllText($iss, $text, (New-Object System.Text.UTF8Encoding($true)))

Write-Host "使用编译器：$IsccPath"
$logFile = Join-Path $env:TEMP 'webcraft-iscc.log'
& $IsccPath "/Q" "/O+" $iss
$code = $LASTEXITCODE
if ($code -ne 0) {
  throw "Inno Setup 编译失败，退出码 $code"
}

$outDir = Join-Path (Split-Path -Parent (Split-Path -Parent $root)) '安装包'
$setup = Join-Path $outDir '网页工坊-Setup-0.2.1.exe'
if (-not (Test-Path -LiteralPath $setup)) {
  throw "安装包未生成：$setup"
}
$sizeMb = [math]::Round((Get-Item -LiteralPath $setup).Length / 1MB, 1)
Write-Host "安装包已生成：$setup ($sizeMb MB)"

$signScript = Join-Path (Split-Path -Parent (Split-Path -Parent $root)) '签名\自动签名.ps1'
if (Test-Path -LiteralPath $signScript) {
  Write-Host '正在为 EXE 写入签名...'
  & powershell -NoProfile -ExecutionPolicy Bypass -File $signScript -Target Exe
  if ($LASTEXITCODE -ne 0) {
    throw "EXE 自动签名失败，退出码 $LASTEXITCODE"
  }
}
