@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-signing-key.ps1" %*
echo.
pause
