@echo off
cd /d "%~dp0"
if not defined M2_VOICE_LAB set "M2_VOICE_LAB=F:\Jabreu-Voice-Lab"
if not exist "%M2_VOICE_LAB%\venv\Scripts\python.exe" (
 echo Falta Jabreu Voice Lab. Configura M2_VOICE_LAB a su carpeta instalada.
 pause
 exit /b 1
)
start "M2 Voice Engine (local)" /min "%M2_VOICE_LAB%\venv\Scripts\python.exe" -X utf8 "%~dp0voice_server.py" --port 8767
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8767/"
