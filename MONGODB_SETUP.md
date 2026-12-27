# MongoDB Setup Guide

## Prerequisites
- MongoDB installed and running on your system
- Node.js installed

## Quick Setup

1. **Run the setup script:**
   ```bash
   setup-mongodb.bat
   ```

2. **Start the backend server:**
   ```bash
   start-backend.bat
   ```

3. **Start the frontend:**
   ```bash
   npm run dev
   ```

## Manual Setup

### 1. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ..
npm install
```

### 2. Seed Database
```bash
cd backend
node seed-data.js
```

### 3. Start Services
```bash
# Backend (Terminal 1)
cd backend
npm start

# Frontend (Terminal 2)
npm run dev
```

## Database Connection
- **URL:** `mongodb://localhost:27017/crowdfund_db`
- **Database:** `crowdfund_db`
- **Collections:** `users`, `campaigns`

## Sample Data
The seed script creates:
- 3 sample users (donor, creator, admin)
- 5 sample campaigns across different categories
- All with realistic data for testing

## Accessing Data
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api
- **MongoDB Compass:** mongodb://localhost:27017/crowdfund_db

## Troubleshooting
- Ensure MongoDB is running: `mongod`
- Check if ports 5000 and 5173 are available
- Verify .env files are configured correctly