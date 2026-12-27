require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Campaign = require('./models/Campaign');

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Campaign.deleteMany({});
    console.log('🗑️ Cleared existing data');

    // Create sample users
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    const users = await User.insertMany([
      {
        name: 'John Donor',
        email: 'donor@example.com',
        password: hashedPassword,
        role: 'donor'
      },
      {
        name: 'Jane Creator',
        email: 'creator@example.com',
        password: hashedPassword,
        role: 'creator'
      },
      {
        name: 'Admin User',
        email: 'admin@example.com',
        password: hashedPassword,
        role: 'admin'
      }
    ]);

    // Create sample campaigns
    await Campaign.insertMany([
      {
        title: 'Clean Water Project',
        description: 'Providing clean water access to rural communities in need. This project aims to build sustainable water systems that will serve thousands of families.',
        goal: 50000,
        goalAmount: 50000,
        raised: 25000,
        currentAmount: 25000,
        creator: users[1].name,
        category: 'Environment',
        image: '/placeholder.svg',
        endDate: new Date('2025-08-31'),
        status: 'active',
        backersCount: 45
      },
      {
        title: 'Education for All',
        description: 'Building schools and providing educational resources in underserved areas. Every child deserves access to quality education.',
        goal: 100000,
        goalAmount: 100000,
        raised: 45000,
        currentAmount: 45000,
        creator: users[1].name,
        category: 'Education',
        image: '/placeholder.svg',
        endDate: new Date('2025-07-30'),
        status: 'active',
        backersCount: 78
      },
      {
        title: 'Tech Innovation Hub',
        description: 'Creating a technology innovation center for young entrepreneurs to develop their ideas and build the future.',
        goal: 75000,
        goalAmount: 75000,
        raised: 32000,
        currentAmount: 32000,
        creator: users[1].name,
        category: 'Technology',
        image: '/placeholder.svg',
        endDate: new Date('2025-09-15'),
        status: 'active',
        backersCount: 56
      },
      {
        title: 'Community Art Center',
        description: 'Establishing a community art center where local artists can showcase their work and teach art to children.',
        goal: 30000,
        goalAmount: 30000,
        raised: 18000,
        currentAmount: 18000,
        creator: users[1].name,
        category: 'Arts & Crafts',
        image: '/placeholder.svg',
        endDate: new Date('2025-06-30'),
        status: 'active',
        backersCount: 34
      },
      {
        title: 'Mobile Health Clinic',
        description: 'Funding a mobile health clinic to provide medical services to remote areas with limited healthcare access.',
        goal: 120000,
        goalAmount: 120000,
        raised: 67000,
        currentAmount: 67000,
        creator: users[1].name,
        category: 'Health & Fitness',
        image: '/placeholder.svg',
        endDate: new Date('2025-10-15'),
        status: 'active',
        backersCount: 89
      }
    ]);

    console.log('✅ Sample data created successfully!');
    console.log('👥 Users created:', users.length);
    console.log('📋 Campaigns created: 5');
    console.log('\n📊 You can now view this data in MongoDB Compass at:');
    console.log('🔗 mongodb://localhost:27017/crowdfund_db');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding data:', error);
    process.exit(1);
  }
};

seedData();