@echo off
setlocal
set "ROOT=%~dp0.."
set "PORT=4173"
set "URL=http://127.0.0.1:%PORT%/"

set "NODE_BIN="
for %%I in (node.exe) do if not "%%~$PATH:I"=="" set "NODE_BIN=%%~$PATH:I"
if "%NODE_BIN%"=="" if exist "C:\Users\cool1\.lmstudio\.internal\utils\node.exe" set "NODE_BIN=C:\Users\cool1\.lmstudio\.internal\utils\node.exe"

powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
  if not "%NODE_BIN%"=="" (
    start "" /min "%NODE_BIN%" "%ROOT%\tools\serve.mjs" --port %PORT%
    powershell -NoProfile -Command "Start-Sleep -Milliseconds 700"
  )
)

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL%
  exit /b 0
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL%
  exit /b 0
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL%
  exit /b 0
)
start "" "%URL%"
endlocal
