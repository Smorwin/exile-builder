@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 LTS is required. Install it from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing Exile Builder dependencies...
  call npm install --no-audit --no-fund
  if errorlevel 1 goto failed
)
call npm run validate:data
if errorlevel 1 goto failed
call npm start
if errorlevel 1 goto failed
exit /b 0
:failed
echo.
echo Exile Builder could not start. Review the error above.
pause
exit /b 1
