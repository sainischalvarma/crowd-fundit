const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true, sparse: true, required() { return !this.phone; } },
  phone: { type: String, unique: true, sparse: true },
  emailVerifiedAt: {type:Date,select:false}, phoneVerifiedAt: {type:Date,select:false},
  googleId: { type: String, unique: true, sparse: true, select: false },
  password: { type: String, required() { return this.role === 'admin'; } },
  role: { type: String, enum: ['donor', 'creator', 'admin'], default: 'donor' },
  suspended: { type: Boolean, default: false },
  factor: { select:false, type:new mongoose.Schema({
    secret:String, last:Number, backup:[String]
  },{_id:false}) },
  sessionVersion: { type: Number, default: 0 },
  readEvents: {type:[String],select:false},
  moderation: { select: false, type: [{
    reviewer: mongoose.Schema.Types.ObjectId, action: String, reason: String, at: Date
  }] },
  avatar: { type:String,select:false },
  inactive:{type:Boolean,default:false},
  profile:{select:false,type:new mongoose.Schema({
    city:String,region:String,country:String,website:String,instagram:String,linkedin:String,
    language:String,publicPage:Boolean,showLocation:Boolean,anonymous:Boolean,
    weekly:Boolean,reviews:Boolean,giving:Boolean,support:Boolean,live:Boolean
  },{_id:false})},
  bio: { type: String },
  totalDonated: { type: Number, default: 0 },
  totalRaised: { type: Number, default: 0 },
  campaigns: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Campaign' }],
  donations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Donation' }]
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);