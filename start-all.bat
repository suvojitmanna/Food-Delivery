@echo off
echo ====================================================
echo Starting Full Vingo Food-Delivery Microservices Ecosystem
echo ====================================================

call start-all-backends.bat
timeout /t 3 /nobreak > nul
call start-all-frontends.bat

echo.
echo ====================================================
echo Full System Running!
echo ====================================================
