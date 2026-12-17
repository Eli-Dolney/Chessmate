@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0..\..\app" || exit /b 1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%CD%\scripts\launch.ps1"
set "result=%errorlevel%"
popd
if not "%result%"=="0" pause
exit /b %result%
