@echo off
cd /d "%~dp0"
where cloudflared >nul 2>nul && goto klaar
if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" goto klaar
if exist "%ProgramFiles%\cloudflared\cloudflared.exe" goto klaar
echo Eenmalig: cloudflared installeren. Dat maakt de link voor je vrienden.
winget install --id Cloudflare.cloudflared --exact
:klaar
call start.bat --online
