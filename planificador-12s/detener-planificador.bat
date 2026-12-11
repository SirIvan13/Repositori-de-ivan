@echo off
setlocal
cd /d "%~dp0"
set "PID_FILE=%~dp0data\.server.pid"

if exist "%PID_FILE%" (
  set /p SRV_PID=<"%PID_FILE%"
  taskkill /PID %SRV_PID% /F >nul 2>&1
  del /q "%PID_FILE%" >nul 2>&1
  echo Planificador 12S detenido.
) else (
  echo No se encontro un servidor activo iniciado por este lanzador.
)
pause
