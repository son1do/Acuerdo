@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting Sonido/Acuerdo Local Gallery Uploader...
start "" /min cmd /c "node scripts/dev-server.mjs"
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:8080/__upload"
