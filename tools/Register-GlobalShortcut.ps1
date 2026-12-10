<#
.SYNOPSIS
  Windows のグローバルショートカット（既定: Ctrl+Alt+K）で PCGuide をアプリウィンドウ起動できるように
  スタートメニューへショートカット (.lnk) を登録します。

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\tools\Register-GlobalShortcut.ps1
  powershell -ExecutionPolicy Bypass -File .\tools\Register-GlobalShortcut.ps1 -Hotkey "Ctrl+Alt+P" -RemoteUrl "https://example.github.io/PCGuide/"
#>
param(
  [string]$Hotkey = "Ctrl+Alt+K",
  [string]$RemoteUrl = ""
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$programsDir = [Environment]::GetFolderPath('Programs')
$shortcutPath = Join-Path $programsDir 'PCGuide.lnk'

$wsh = New-Object -ComObject WScript.Shell
$sc = $wsh.CreateShortcut($shortcutPath)

if ($RemoteUrl) {
  $edge = @(
    "$env:ProgramFiles(x86)\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1

  if ($edge) {
    $sc.TargetPath = $edge
    $sc.Arguments = "--app=$RemoteUrl"
  } else {
    $sc.TargetPath = $RemoteUrl
  }
} else {
  $launcher = Join-Path $projectRoot 'tools\Launch-Quick.cmd'
  $sc.TargetPath = $launcher
  $sc.WorkingDirectory = $projectRoot
  $sc.WindowStyle = 7 # Minimized command window
}

$sc.Hotkey = $Hotkey
$sc.Description = "PCGuide — Windows操作と発見の鍵盤書庫 ($Hotkey)"
$sc.Save()

Write-Host "登録完了: $shortcutPath" -ForegroundColor Green
Write-Host "以後、Windows上のどこからでも [$Hotkey] で PCGuide を呼び出せます。" -ForegroundColor Cyan
Write-Host "解除したい場合は、上記 .lnk ファイルを削除してください。"
