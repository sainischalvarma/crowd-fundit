const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['donor', 'creator', 'admin'], default: 'donor' },
  avatar: { type: String },
  bio: { type: String },
  totalDonated: { type: Number, default: 0 },
  totalRaised: { type: Number, default: 0 },
  campaigns: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Campaign' }],
  donations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Donation' }]
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);