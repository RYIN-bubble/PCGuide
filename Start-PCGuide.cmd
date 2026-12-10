@echo off
setlocal
cd /d "%~dp0"
title PCGuide Local Server

set "NODE_BIN="
for %%I in (node.exe) do if not "%%~$PATH:I"=="" set "NODE_BIN=%%~$PATH:I"
if "%NODE_BIN%"=="" if exist "C:\Users\cool1\.lmstudio\.internal\utils\node.exe" set "NODE_BIN=C:\Users\cool1\.lmstudio\.internal\utils\node.exe"

if "%NODE_BIN%"=="" (
  echo [ERROR] node.exe was not found.
  echo Please install Node.js or serve index.html on static hosting.
  pause
  exit /b 1
)

set "PORT=4173"
set "OPEN_ARG=--open"
if /i "%~1"=="--no-open" set "OPEN_ARG="

chcp 65001 >nul
echo Starting PCGuide on http://127.0.0.1:%PORT%/ ...
"%NODE_BIN%" "%~dp0tools\serve.mjs" --port %PORT% %OPEN_ARG%
if errorlevel 1 (
  echo.
  echo [ERROR] Server exited unexpectedly.
  pause
)
endlocal
