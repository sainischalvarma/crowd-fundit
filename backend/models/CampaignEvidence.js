const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  campaign: {type:mongoose.Schema.Types.ObjectId,required:true,unique:true},
  creator: {type:mongoose.Schema.Types.ObjectId,required:true},
  revision: {type:String,required:true},
  expiresAt: {type:Date,expires:0,required:true},
  location: {type:String,required:true},
  details: {type:Buffer,select:false,required:true},
  checks: {type:{place:String,postal:String,quality:[String]},select:false},
  fingerprints: {type:[String],select:false,index:true},
  files: [{type:{type:String,required:true},contents:{type:Buffer,select:false,required:true}}]
},{collection:'campaignevidence',timestamps:true});
module.exports = mongoose.model('CampaignEvidence',schema);
