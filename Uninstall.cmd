@echo off
powershell.exe -NoProfile -File "%~dp0register.ps1" -Remove
if errorlevel 1 pause
