require('dotenv').config();
const mongoose = require('mongoose');
const Campaign = require('./models/Campaign');

const sampleCampaigns = [
  {
    title: "Clean Water for Rural Communities",
    description: "Help us build water wells in remote villages to provide clean drinking water for thousands of families.",
    goal: 50000,
    raised: 32500,
    creator: "WaterAid Foundation",
    category: "Environment",
    image: "/placeholder.svg",
    endDate: new Date('2024-06-30'),
    status: "active"
  },
  {
    title: "Solar Power for Schools",
    description: "Bringing renewable energy to schools in developing countries to power computers and lighting.",
    goal: 75000,
    raised: 45000,
    creator: "Green Energy Initiative",
    category: "Education",
    image: "/placeholder.svg",
    endDate: new Date('2024-07-15'),
    status: "active"
  },
  {
    title: "Emergency Medical Supplies",
    description: "Urgent funding needed for medical supplies and equipment for disaster relief efforts.",
    goal: 25000,
    raised: 18750,
    creator: "Global Health Alliance",
    category: "Health",
    image: "/placeholder.svg",
    endDate: new Date('2024-05-20'),
    status: "active"
  }
];

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    await Campaign.deleteMany({});
    console.log('Cleared existing campaigns');
    
    await Campaign.insertMany(sampleCampaigns);
    console.log('Sample campaigns inserted successfully');
    
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}

seedDatabase();