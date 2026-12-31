require('dotenv').config();
const mongoose = require('mongoose');
const { checkDatabase } = require('./src/database');

async function testConnection() {
  if (!process.env.MONGODB_URI) throw new Error('Missing configuration');
  await mongoose.connect(process.env.MONGODB_URI, {serverSelectionTimeoutMS:6000});
  await checkDatabase();
  console.log('Connected and verified application collection access.');
}
testConnection().catch(error => {
  console.error('Database access check failed.', error.name, error.code || '');
  process.exitCode = 1;
}).finally(()=>mongoose.disconnect());
