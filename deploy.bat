@echo off
setlocal

rem ============================================================
rem  madoguchi deploy (GitHub Pages, built by GitHub Actions)
rem  Double-click after editing to publish the site.
rem
rem  Steps:
rem    1. Build check with Zensical. Stops here if the build fails.
rem    2. Commit and push to GitHub (main). Skipped when nothing is new;
rem       a failed push is retried up to 3 times.
rem    3. GitHub Actions builds and publishes the site (about 30 seconds).
rem       scripts\wait_deploy.ps1 waits for it and reports the result.
rem  No IndexNow ping: every page of this site is noindex.
rem
rem  Uses the Zensical of the tomo folder (..\tomo\.venv), like build.bat.
rem  Build only: build.bat
rem  Site:    https://minnanosaiban.github.io/madoguchi/
rem  Actions: https://github.com/minnanosaiban/madoguchi/actions
rem ============================================================

set PYTHONUTF8=1
set ZENSICAL=..\tomo\.venv\Scripts\zensical.exe

echo === Deploy madoguchi to GitHub Pages ===
cd /d "%~dp0"
echo Current: %CD%

if not exist "%ZENSICAL%" (
    echo [ERROR] %ZENSICAL% was not found. Set up the tomo folder first.
    pause
    exit /b 1
)

echo === Build check ===
"%ZENSICAL%" build --clean
if %errorlevel% neq 0 (
    echo [ERROR] Build failed. Nothing was pushed.
    pause
    exit /b 1
)

echo === Commit ^& Push to GitHub, main ===
git add .
git commit -m "Update madoguchi" || echo No changes to commit

rem Push only when there is something new: commits that are not on origin/main yet.
set AHEAD=
for /f %%n in ('git rev-list --count origin/main..HEAD 2^>nul') do set AHEAD=%%n
if "%AHEAD%"=="0" (
    echo Nothing new to push.
    goto pushed
)

set TRIES=0
:do_push
set /a TRIES+=1
rem From the 2nd try, use HTTP/1.1 (errors such as Empty reply from server are often HTTP/2 hiccups).
if %TRIES% equ 1 git push -u origin main
if %TRIES% gtr 1 git -c http.version=HTTP/1.1 push -u origin main
if %errorlevel% equ 0 goto pushed
if %TRIES% lss 3 (
    echo [WARN] Push failed on try %TRIES% of 3. Trying again in 5 seconds.
    %SystemRoot%\System32\timeout.exe /t 5 /nobreak >nul
    goto do_push
)
echo [ERROR] Git push failed 3 times. Check the network and sign-in, then run this again.
echo         Your commit is saved on this PC and will be pushed next time.
pause
exit /b 1

:pushed

echo === Wait for GitHub Actions to publish the site ===
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\wait_deploy.ps1"
if %errorlevel% neq 0 (
    echo [ERROR] The deploy was not confirmed. See the message above and:
    echo         https://github.com/minnanosaiban/madoguchi/actions
    pause
    exit /b 1
)

echo === Done ===
pause
