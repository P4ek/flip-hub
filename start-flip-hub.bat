@echo off
rem Uruchamia Flip Hub na http://localhost:8090 i otwiera przegladarke.
rem Serwer startuje tylko raz - kolejne klikniecia otwieraja sama strone.
cd /d "%~dp0"

netstat -ano | findstr "127.0.0.1:8090" | findstr "LISTENING" >nul
if errorlevel 1 (
  start "Flip Hub - serwer" /min python -m http.server 8090 --bind 127.0.0.1
  timeout /t 1 /nobreak >nul
)

start "" "http://localhost:8090/"
