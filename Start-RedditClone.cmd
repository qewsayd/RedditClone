@echo off
setlocal
cd /d "%~dp0"
title RedditClone
if not defined REDDIT_PORT set "REDDIT_PORT=5173"
set "REDDIT_URL=http://localhost:%REDDIT_PORT%"

rem When the development server is running, just reopen it.
powershell.exe -NoProfile -NonInteractive -Command "try { $page=Invoke-WebRequest -UseBasicParsing -Uri $env:REDDIT_URL -TimeoutSec 2; if ($page.Content -match 'RedditClone') { exit 0 }; exit 2 } catch { exit 1 }"
if errorlevel 2 goto occupied
if not errorlevel 1 (
  echo RedditClone is running at %REDDIT_URL%
  if not defined REDDIT_NO_BROWSER start "" "%REDDIT_URL%/"
  exit /b 0
)

set "ASPNETCORE_ENVIRONMENT=Production"
set "DOTNET_ENVIRONMENT=Production"
if exist "src\RedditClone.API\RedditClone.API.csproj" goto source
if not exist "RedditClone.API.exe" goto incomplete
if not exist "wwwroot\index.html" goto incomplete
call :ready
".\RedditClone.API.exe" --urls "%REDDIT_URL%"
if errorlevel 1 goto failed
exit /b 0

:source
where.exe dotnet.exe >nul 2>nul || goto tools
where.exe npm.cmd >nul 2>nul || goto tools
cd /d "%~dp0src\RedditClone.Client"
if not exist "node_modules\vite\bin\vite.js" goto install
if not exist "node_modules\lucide-react\package.json" goto install
if not exist "node_modules\@fontsource-variable\inter\package.json" goto install
goto client
:install
echo Installing client dependencies...
call npm.cmd install --no-audit --no-fund
if errorlevel 1 goto failed
:client
echo Building the website...
call npm.cmd run build -- --outDir .local-web
if errorlevel 1 goto failed
set "WEBROOT=%CD%\.local-web"
cd /d "%~dp0"
dotnet.exe build "src\RedditClone.API\RedditClone.API.csproj" --configuration Release --artifacts-path "App_Data\run" --nologo
if errorlevel 1 goto failed
cd /d "%~dp0src\RedditClone.API"
call :ready
dotnet.exe "..\..\App_Data\run\bin\RedditClone.API\release\RedditClone.API.dll" --webroot "%WEBROOT%" --urls "%REDDIT_URL%"
if errorlevel 1 goto failed
exit /b 0

:ready
echo.
echo Open %REDDIT_URL%/ in your browser. Keep this window open.
echo Press Ctrl+C to stop the server.
if not defined REDDIT_NO_BROWSER start "" /b powershell.exe -NoProfile -NonInteractive -Command "for ($i=0; $i -lt 30; $i++) { try { $p=Invoke-WebRequest -UseBasicParsing -Uri $env:REDDIT_URL -TimeoutSec 2; if ($p.Content -match 'RedditClone') { Start-Process ($env:REDDIT_URL + '/'); break } } catch {}; Start-Sleep -Milliseconds 500 }"
exit /b 0

:tools
echo Install .NET SDK 8 or newer with ASP.NET Core 8, and Node.js 22.
goto failed
:incomplete
echo Unpack the whole archive into a writable folder and try again.
goto failed
:occupied
echo This port is already in use by another application.
:failed
echo RedditClone could not start. See the messages above.
if not defined REDDIT_NO_BROWSER pause
exit /b 1
