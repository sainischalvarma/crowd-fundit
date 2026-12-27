@echo off
echo ========================================
echo   CrowdFund MongoDB Setup Script
echo ========================================
echo.

echo Step 1: Installing backend dependencies...
cd backend
call npm install
echo ✅ Backend dependencies installed
echo.

echo Step 2: Seeding MongoDB with sample data...
call node seed-data.js
echo ✅ Database seeded with sample data
echo.

echo Step 3: Installing frontend dependencies...
cd ..
call npm install
echo ✅ Frontend dependencies installed
echo.

echo ========================================
echo   Setup Complete!
echo ========================================
echo.
echo Your MongoDB connection: mongodb://localhost:27017/crowdfund_db
echo.
echo To start the application:
echo 1. Run: npm run dev (for frontend)
echo 2. Run: cd backend && npm start (for backend)
echo.
echo Or use the provided scripts:
echo - start-backend.bat (starts backend server)
echo - Frontend will be available at http://localhost:5173
echo - Backend API at http://localhost:5000
echo.
pause