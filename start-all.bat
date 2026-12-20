@echo off
setlocal
title CourtFlex dev + Cloudflare tunnel
cd /d "%~dp0"

set "WEB_PORT=5174"
set "TUNNEL_CONFIG=%~dp0tmp\cloudflared-start-all.yml"
if not defined BACKEND_DIR set "BACKEND_DIR=%~dp0backend"

rem --- Use the bundled PHP if there is one, then fall back to PATH ---
if exist "%~dp0.php85\php.exe" set "PATH=%~dp0.php85;%PATH%"

where php >nul 2>&1 || (
  echo PHP not found. Put php.exe on PATH, or copy it to .php85\ in this folder.
  pause
  exit /b 1
)
where pnpm >nul 2>&1 || (
  echo pnpm not found. Install Node.js and pnpm, then run this file again.
  pause
  exit /b 1
)
where cloudflared >nul 2>&1 || (
  echo cloudflared not found. Install it, then run this file again.
  pause
  exit /b 1
)
if not exist "%USERPROFILE%\.cloudflared\config.yml" (
  echo No Cloudflare tunnel config found at %USERPROFILE%\.cloudflared\config.yml
  echo Set up a named tunnel first, then run this file again.
  pause
  exit /b 1
)

if not exist "%BACKEND_DIR%\.env" (
  echo backend\.env is missing at %BACKEND_DIR%. Run dev.bat once to create and configure it.
  pause
  exit /b 1
)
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

rem The real tunnel config points at the built preview on 4173. Make a copy
rem for this run that points at the dev server on 5174 instead.
node -e "const fs=require('fs'),os=require('os'),path=require('path');const src=path.join(os.homedir(),'.cloudflared','config.yml');const out=process.argv[1];let text=fs.readFileSync(src,'utf8');text=text.replace(/127\.0\.0\.1:4173/g,'127.0.0.1:5174').replace(/localhost:4173/g,'127.0.0.1:5174');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,text);" "%TUNNEL_CONFIG%" || goto :failed

rem --- Backend ---
start "CourtFlex API" /d "%BACKEND_DIR%" cmd /k "php artisan serve --host=127.0.0.1 --port=8000"
rem Database backups are queued; without this worker "Run now" stays pending forever.
start "CourtFlex Queue" /d "%BACKEND_DIR%" cmd /k "php artisan queue:work database --queue=database-backups --sleep=2 --tries=1 --timeout=3660"
rem Runs the scheduler that dispatches daily, weekly and monthly backups.
start "CourtFlex Scheduler" /d "%BACKEND_DIR%" cmd /k "php artisan schedule:work"

rem --- Frontend: owner/staff, admin, then the player address everyone opens ---
start "CourtFlex Owner" /d "%~dp0" cmd /k "pnpm --filter @courtflex/portal dev"
start "CourtFlex Staff" /d "%~dp0" cmd /k "pnpm --filter @courtflex/portal dev:staff"
start "CourtFlex Admin" /d "%~dp0" cmd /k "pnpm --filter @courtflex/admin dev"
start "CourtFlex Web" /d "%~dp0" cmd /k "pnpm --filter @courtflex/player exec vite --host 127.0.0.1 --port %WEB_PORT% --strictPort"

rem Give the local servers a moment before the tunnel starts forwarding.
timeout /t 4 /nobreak >nul

start "CourtFlex Cloudflare" /d "%~dp0" cmd /k "cloudflared tunnel --config tmp\cloudflared-start-all.yml run"

echo.
echo   Backend dir   %BACKEND_DIR%
echo   API           http://127.0.0.1:8000
echo   Web           http://localhost:%WEB_PORT%
echo   Owner portal  http://localhost:%WEB_PORT%/owner/
echo   Staff portal  http://localhost:%WEB_PORT%/staff/
echo   Admin         http://localhost:%WEB_PORT%/admin/
echo   Cloudflare    Your configured tunnel hostname ^(boardease.online^).
echo.
echo Close each window to stop that service.
pause
exit /b 0

:failed
echo.
echo Setup stopped. See the message above.
pause
exit /b 1
