@echo off
cd /d "%~dp0"
start "" msedge http://localhost:3000
node server.js
pause
