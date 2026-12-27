@echo off
echo Starting CrowdFund Backend with MongoDB...
echo.

cd backend

echo Installing dependencies...
call npm install

echo.
echo Seeding database with sample data...
call node seed-data.js

echo.
echo Starting backend server...
call npm start