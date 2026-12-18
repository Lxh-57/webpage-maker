param(
  [string]$ExePath = '',
  [ValidateSet('pin', 'unpin')]
  [string]$Action = 'pin'
)

$ErrorActionPreference = 'SilentlyContinue'

if (-not $ExePath) { exit 0 }
$exe = [System.IO.Path]::GetFullPath($ExePath)
$exeDir = Split-Path -Parent $exe
$tempLnk = Join-Path $env:TEMP 'WebCraft-taskbar.lnk'

function Get-TaskbarPinnedFolder {
  return (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar')
}

function Test-LinkTargetsExe([string]$linkPath, [string]$targetExe) {
  try {
    $wsh = New-Object -ComObject WScript.Shell
    $sc = $wsh.CreateShortcut($linkPath)
    if (-not $sc.TargetPath) { return $false }
    return ([System.IO.Path]::GetFullPath($sc.TargetPath) -ieq $targetExe)
  } catch {
    return $false
  }
}

function New-TempShortcut {
  param([string]$linkPath, [string]$targetExe)
  $wsh = New-Object -ComObject WScript.Shell
  $sc = $wsh.CreateShortcut($linkPath)
  $sc.TargetPath = $targetExe
  $sc.WorkingDirectory = Split-Path -Parent $targetExe
  $sc.IconLocation = "$targetExe,0"
  $sc.Save()
}

try {
  if ($Action -eq 'pin') {
    if (-not (Test-Path -LiteralPath $exe)) { exit 0 }
    Remove-Item -LiteralPath $tempLnk -Force -ErrorAction SilentlyContinue
    New-TempShortcut -linkPath $tempLnk -targetExe $exe
    $shell = New-Object -ComObject Shell.Application
    $folder = $shell.Namespace((Split-Path -Parent $tempLnk))
    if ($folder) {
      $item = $folder.ParseName((Split-Path -Leaf $tempLnk))
      if ($item) { $item.InvokeVerb('taskbarpin') }
    }
    Start-Sleep -Milliseconds 800
    Remove-Item -LiteralPath $tempLnk -Force -ErrorAction SilentlyContinue
  } else {
    $shell = New-Object -ComObject Shell.Application

    # Try the shell verb on a matching temporary shortcut first.
    Remove-Item -LiteralPath $tempLnk -Force -ErrorAction SilentlyContinue
    New-TempShortcut -linkPath $tempLnk -targetExe $exe
    $folder = $shell.Namespace((Split-Path -Parent $tempLnk))
    if ($folder) {
      $item = $folder.ParseName((Split-Path -Leaf $tempLnk))
      if ($item) { $item.InvokeVerb('taskbarunpin') }
    }
    Start-Sleep -Milliseconds 300
    Remove-Item -LiteralPath $tempLnk -Force -ErrorAction SilentlyContinue

    # Remove any pinned taskbar shortcuts that point to this application.
    $barFolder = Get-TaskbarPinnedFolder
    if (Test-Path -LiteralPath $barFolder) {
      $pinnedFolderNs = $shell.Namespace($barFolder)
      Get-ChildItem -LiteralPath $barFolder -Filter '*.lnk' -File | ForEach-Object {
        if (Test-LinkTargetsExe $_.FullName $exe) {
          if ($pinnedFolderNs) {
            $pinnedItem = $pinnedFolderNs.ParseName($_.Name)
            if ($pinnedItem) { $pinnedItem.InvokeVerb('taskbarunpin') }
          }
          Start-Sleep -Milliseconds 250
          Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
        }
      }
    }
  }
} catch {
  # Taskbar pinning is best effort and must never fail the installer/uninstaller.
}

exit 0
