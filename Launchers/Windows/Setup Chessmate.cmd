@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0..\..\app" || exit /b 1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%CD%\scripts\setup.ps1"
set "result=%errorlevel%"
popd
pause
exit /b %result%
