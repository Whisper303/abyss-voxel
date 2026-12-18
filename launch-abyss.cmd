@echo off
setlocal
set "ROOT=%~dp0"
set "URL=http://127.0.0.1:4173/"
set "OPEN=1"
if /I "%~1"=="--no-open" set "OPEN=0"

rem If the local service is already answering, only open the page.
powershell -NoProfile -WindowStyle Hidden -Command "try { $r=Invoke-WebRequest -UseBasicParsing '%URL%api/health' -TimeoutSec 2; if($r.StatusCode -eq 200){exit 0} } catch {}; exit 1" >nul 2>&1
if errorlevel 1 (
  start "ABYSS Server" /min "%ROOT%start-abyss.cmd"
  powershell -NoProfile -WindowStyle Hidden -Command "$ok=$false; for($i=0;$i -lt 20;$i++){ try { $r=Invoke-WebRequest -UseBasicParsing '%URL%api/health' -TimeoutSec 1; if($r.StatusCode -eq 200){$ok=$true;break} } catch {}; Start-Sleep -Milliseconds 500 }; if(-not $ok){exit 1}" >nul 2>&1
)

if "%OPEN%"=="1" start "" "%URL%"
endlocal
exit /b 0
