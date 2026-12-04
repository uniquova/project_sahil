@echo off
cd /d "%~dp0"
echo Starting Carlington local mirror on http://localhost:3000/
node server.js
pause
