const mongoose = require('mongoose');

async function checkDatabase(connection = mongoose.connection) {
  if (connection.readyState !== 1) throw new Error('Database unavailable');
  // Authentication can succeed even when the account cannot read application collections.
  await Promise.all(['campaigns', 'users', 'sessions', 'donations', 'challenges', 'verifications', 'campaignevidence'].map(name =>
    connection.db.collection(name).findOne({}, { projection: { _id: 1 }, maxTimeMS: 2500 })
  ));
}

async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error('Missing database configuration');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000, maxPoolSize: 8, maxConnecting: 2, waitQueueTimeoutMS: 5000, maxIdleTimeMS: 60000 });
  await checkDatabase();
  await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()));
}

module.exports = { connectDB, checkDatabase };
