@echo off
cd /d "%~dp0"
python -c "import http.server,webbrowser; s=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler); webbrowser.open(f'http://127.0.0.1:{s.server_port}/animation-lab.html'); s.serve_forever()"
if errorlevel 1 pause
