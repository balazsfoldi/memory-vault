@echo off
setlocal
cd /d "%~dp0.."
if not defined PI set /p "PI=SSH destination (user@IPv4): "
if not defined PI goto failed
if not exist "dist\memory-vault-pi.tar.gz" goto failed
scp "dist\memory-vault-pi.tar.gz" "%PI%:memory-vault-pi.tar.gz"
if errorlevel 1 goto failed
ssh -t "%PI%" "mkdir ~/memory-vault && cd ~/memory-vault && tar -xzf ~/memory-vault-pi.tar.gz && bash scripts/pi.sh"
if errorlevel 1 goto failed
scp "%PI%:memory-vault-root.crt" "dist\memory-vault-root.crt"
if errorlevel 1 goto failed
certutil -hashfile "dist\memory-vault-root.crt" SHA256
echo Use the HTTPS address printed above.
pause
exit /b 0
:failed
echo Installation incomplete. Check the messages above.
pause
exit /b 1
