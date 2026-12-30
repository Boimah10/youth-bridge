@echo off
cd /d "%~dp0"
node scripts\smoke-test.js
pause
