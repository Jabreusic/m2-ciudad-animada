@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python 3 no encontrado. Instalalo o abre el editor con un servidor HTTP local.
  pause
  exit /b 1
)
start "Servidor M2" /min python -m http.server 8765 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8765/"