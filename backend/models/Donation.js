const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
  thanks: String,
  message: { type: String },
  anonymous: { type: Boolean, default: true },
  paymentMethod: { type: String, required: true },
  transactionId: { type: String, required: true }
}, { timestamps: true });

donationSchema.index({ transactionId: 1 }, {
  unique: true, partialFilterExpression: { paymentMethod: 'demo' }
});
donationSchema.index({ campaign: 1, createdAt: -1 });
donationSchema.index({ donor: 1, createdAt: -1 });

module.exports = mongoose.model('Donation', donationSchema);