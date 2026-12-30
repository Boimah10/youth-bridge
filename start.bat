@echo off
title Youth Bridge - local server
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org then run this again. & pause & exit /b 1)
if not exist "data\users.json" (echo First run: creating demo data... & node scripts\seed.js)
echo.
echo Youth Bridge is starting. Open http://localhost:3000 in your browser.
echo Press Ctrl+C to stop.
start "" cmd /c "timeout /t 3 >nul & start http://localhost:3000"
node server.js
pause
