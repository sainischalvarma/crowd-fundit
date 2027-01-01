const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  creator: {type: mongoose.Schema.Types.ObjectId, ref:'User', required:true, unique:true},
  revision: { type: String, required:true },
  status: {type:String, enum:['pending','approved','rejected'], required:true},
  kind: {type:String, enum:['identity','organization'], required:true},
  displayName: {type:String, required:true},
  submittedAt: Date,
  expiresAt: { type: Date, expires:0 },
  fingerprints:{type:[String],select:false},
  documents: [{
    type: {type:String, required:true},
    size: Number, warning:String,
    contents: {type:Buffer, select:false}
  }],
  decisions: [{ reviewer:mongoose.Schema.Types.ObjectId, status:String, note:String, at:Date, revision:String }]
});
schema.index({status:1, submittedAt:1});
module.exports = mongoose.model('Verification',schema);
