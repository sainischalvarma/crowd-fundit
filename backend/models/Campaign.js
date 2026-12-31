const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
  featured:{type:Boolean,default:false},
  titleKey: {type:String,select:false,index:true},
  storyKey: {type:String,select:false,index:true},
  title: { type: String, required: true },
  description: { type: String, required: true },
  goal: { type: Number, required: true },
  goalAmount: { type: Number }, // Alternative field name for consistency
  raised: { type: Number, default: 0 },
  currentAmount: { type: Number, default: 0 }, // Alternative field name
  creator: { type: String, required: true },
  creatorName: String,
  location: String,
  evidenceReviewed: Boolean,
  shortDescription: String,
  images: [String],
  tags: [String],
  rewards: [mongoose.Schema.Types.Mixed],
  category: { type: String, required: true },
  image: { type: String },
  endDate: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'rejected', 'active', 'paused', 'completed', 'cancelled'], default: 'pending' },
  reviews: {
    type: [{ reviewer: mongoose.Schema.Types.ObjectId, decision: String, flagged: Boolean, note: String, at: Date }],
    select: false, default: []
  },
  backersCount: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Campaign', campaignSchema);