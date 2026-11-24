@echo off
echo ====================================================
echo Starting All 4 Role-Specific Frontends
echo ====================================================

start "Customer Web App (Port 5173)" cmd /k "cd frontends\customer && npm run dev"
start "Restaurant Owner Portal (Port 5174)" cmd /k "cd frontends\owner && npm run dev"
start "Delivery Boy App (Port 5175)" cmd /k "cd frontends\delivery && npm run dev"
start "Vingo Main Owner (Port 5176)" cmd /k "cd frontends\admin && npm run dev"

echo.
echo All frontends launched successfully!
echo Customer App: http://localhost:5173
echo Restaurant Owner: http://localhost:5174
echo Delivery Boy: http://localhost:5175
echo Vingo Main Owner: http://localhost:5176
