const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  goal: { type: Number, required: true },
  goalAmount: { type: Number }, // Alternative field name for consistency
  raised: { type: Number, default: 0 },
  currentAmount: { type: Number, default: 0 }, // Alternative field name
  creator: { type: String, required: true },
  category: { type: String, required: true },
  image: { type: String },
  endDate: { type: Date, required: true },
  status: { type: String, enum: ['active', 'completed', 'cancelled'], default: 'active' },
  backersCount: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Campaign', campaignSchema);