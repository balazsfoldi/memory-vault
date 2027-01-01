@echo off
setlocal
cd /d "%~dp0.."
docker compose -f infra/compose.yaml up -d --build
if errorlevel 1 goto failed
docker compose -f infra/compose.yaml exec api node scripts/owner.ts
if errorlevel 1 goto failed
start "" http://localhost:4000
exit /b 0
:failed
echo Check Docker Desktop and the messages above.
pause
exit /b 1
