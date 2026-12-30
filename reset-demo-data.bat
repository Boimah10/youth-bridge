@echo off
cd /d "%~dp0"
echo This erases all local data and recreates the demo accounts.
pause
node scripts\seed.js --force
pause
