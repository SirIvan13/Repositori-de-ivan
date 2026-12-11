@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "PORT=3000"
set "URL=http://localhost:%PORT%"
set "DATA_DIR=%~dp0data"
set "TOKEN_FILE=%DATA_DIR%\.sync_token"
set "PID_FILE=%DATA_DIR%\.server.pid"

if not exist "%DATA_DIR%" mkdir "%DATA_DIR%"

if not exist "%TOKEN_FILE%" (
  powershell -NoProfile -Command "[guid]::NewGuid().ToString('N')" > "%TOKEN_FILE%"
)
set /p SYNC_TOKEN=<"%TOKEN_FILE%"

rem Verifica si el servidor ya esta escuchando en el puerto
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 '%URL%/api/health'; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel%==0 (
  echo Planificador 12S ya esta corriendo en %URL%
  start "" "%URL%"
  exit /b 0
)

echo Iniciando Planificador 12S en %URL% ...
powershell -NoProfile -Command "$env:SYNC_TOKEN='%SYNC_TOKEN%'; $env:PORT='%PORT%'; $p = Start-Process -FilePath 'node' -ArgumentList 'src/server.js' -WorkingDirectory '%~dp0' -WindowStyle Hidden -PassThru; Set-Content -Path '%PID_FILE%' -Value $p.Id"

rem Espera hasta que responda /api/health (max 8 segundos)
for /L %%i in (1,1,16) do (
  powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 '%URL%/api/health'; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
  if !errorlevel!==0 (
    echo Listo! Abriendo %URL%
    echo Codigo de sincronizacion local guardado en: data\.sync_token
    echo Tu codigo: %SYNC_TOKEN%
    start "" "%URL%"
    exit /b 0
  )
  ping -n 1 127.0.0.1 >nul
)

echo No se pudo confirmar el arranque del servidor. Revisa que Node.js este instalado.
pause
exit /b 1
