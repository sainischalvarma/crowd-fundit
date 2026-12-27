const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
  message: { type: String },
  anonymous: { type: Boolean, default: false },
  paymentMethod: { type: String, required: true },
  transactionId: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Donation', donationSchema);