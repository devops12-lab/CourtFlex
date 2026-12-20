@echo off
setlocal
title CourtFlex dev
cd /d "%~dp0"

rem --- Backend checkout: .\backend by default, or set BACKEND_DIR to another clone ---
if not defined BACKEND_DIR set "BACKEND_DIR=%~dp0backend"

rem --- Use the bundled PHP if there is one, then fall back to PATH ---
if exist "%~dp0.php85\php.exe" set "PATH=%~dp0.php85;%PATH%"
where php >nul 2>&1 || (
  echo PHP not found. Put php.exe on PATH, or copy it to .php85\ in this folder.
  pause
  exit /b 1
)

rem --- First-run setup ---
if not exist "node_modules" (
  echo Installing frontend dependencies...
  call pnpm install || goto :failed
)
if not exist "%BACKEND_DIR%\vendor\autoload.php" (
  echo Installing backend dependencies...
  pushd "%BACKEND_DIR%"
  call composer install || (popd & goto :failed)
  popd
)
if not exist "%BACKEND_DIR%\.env" (
  if exist "%BACKEND_DIR%\.env.example" (
    echo Creating backend\.env from .env.example...
    copy /y "%BACKEND_DIR%\.env.example" "%BACKEND_DIR%\.env" >nul
    pushd "%BACKEND_DIR%"
    php artisan key:generate
    popd
    echo.
    echo Set the database details in backend\.env, then run this file again.
    goto :failed
  )
)

rem --- Start the API and the web apps in their own windows ---
start "CourtFlex API" /d "%BACKEND_DIR%" cmd /k "php artisan serve --host=127.0.0.1 --port=8000"
rem Database backups are queued; without this worker "Run now" stays pending forever.
start "CourtFlex Queue" /d "%BACKEND_DIR%" cmd /k "php artisan queue:work database --queue=database-backups --sleep=2 --tries=1 --timeout=3660"
rem Runs the scheduler that dispatches daily, weekly and monthly backups.
start "CourtFlex Scheduler" /d "%BACKEND_DIR%" cmd /k "php artisan schedule:work"
start "CourtFlex Web" /d "%~dp0" cmd /k "pnpm dev"

echo.
echo   Backend dir   %BACKEND_DIR%
echo   API           http://127.0.0.1:8000
echo   Player        http://localhost:5174
echo   Owner portal  http://localhost:5174/owner/
echo   Staff portal  http://localhost:5174/staff/
echo   Admin         http://localhost:5174/admin/
echo.
echo Two windows opened. Press Ctrl+C in each one to stop that half.
echo.
pause
exit /b 0

:failed
echo.
echo Setup stopped. See the message above.
pause
exit /b 1
