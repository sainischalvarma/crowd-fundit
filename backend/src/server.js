require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./database');
const campaignRoutes = require('../routes/campaigns');
const userRoutes = require('../routes/users');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'CrowdFund Backend API' });
});

app.use('/api/campaigns', campaignRoutes);
app.use('/api/users', userRoutes);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});