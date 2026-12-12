@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 18 or newer for LAN games.
  echo Open index.html to play offline against the computer.
  pause
  exit /b 1
)
node.exe server.js --open
if errorlevel 1 pause
