@echo off
echo ====================================================
echo Starting All Backend Microservices & Socket Gateway
echo ====================================================

start "Backend Gateway (Port 8000)" cmd /k "cd backends\gateway && npm run dev"
timeout /t 2 /nobreak > nul

start "Customer Service (Port 8001)" cmd /k "cd backends\customer && npm run dev"
start "Restaurant Owner Service (Port 8002)" cmd /k "cd backends\owner && npm run dev"
start "Delivery Service (Port 8003)" cmd /k "cd backends\delivery && npm run dev"
start "Vingo Admin Service (Port 8004)" cmd /k "cd backends\admin && npm run dev"

echo.
echo All backend microservices launched successfully!
echo Gateway: http://localhost:8000
echo Customer API: http://localhost:8001
echo Owner API: http://localhost:8002
echo Delivery API: http://localhost:8003
echo Admin API: http://localhost:8004
