@echo off
title Call of Schiet
cd /d "%~dp0"
set "PY=python"
where py >nul 2>nul && set "PY=py -3"
%PY% --version >nul 2>nul || goto geenpython
%PY% -m pip install --quiet --disable-pip-version-check -r requirements.txt || goto fout
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:8080"
%PY% server.py %*
pause
exit /b
:geenpython
echo Python is niet gevonden. Installeer het via https://www.python.org/downloads/
echo Vink tijdens het installeren "Add python.exe to PATH" aan.
pause
exit /b
:fout
echo Het installeren van aiohttp is mislukt. Heb je internet?
pause
