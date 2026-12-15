@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 or newer from https://nodejs.org/ then try again.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:8000/ in Edge or Chrome. Press Ctrl+C to stop.
node tools\serve.cjs 8000
if errorlevel 1 pause
