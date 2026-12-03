@echo off
REM Double-click to start Forma Takeoff Studio on this computer.
cd /d "%~dp0"
start "" http://localhost:5180
node local\server.mjs
pause
