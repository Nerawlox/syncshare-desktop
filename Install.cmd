@echo off
powershell.exe -NoProfile -File "%~dp0register.ps1"
if errorlevel 1 pause
