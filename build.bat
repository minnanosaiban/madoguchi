@echo off
set PYTHONUTF8=1
cd /d %~dp0
..\tomo\.venv\Scripts\zensical.exe build --clean
pause
