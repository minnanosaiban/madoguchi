@echo off
rem Preview at http://localhost:8000/madoguchi/ with Zensical (uses ..\tomo\.venv, like build.bat).
set PYTHONUTF8=1
cd /d %~dp0
..\tomo\.venv\Scripts\zensical.exe serve
pause
