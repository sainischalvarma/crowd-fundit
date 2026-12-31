const mongoose = require('mongoose');
const id = mongoose.Schema.Types.ObjectId;
const categories = 'Education Health Environment Community Technology Arts Film Music Games Publishing Food Crafts Fashion Theater Comics Dance Photography Journalism Design Architecture'.split(' ');
const defaults = {
  version:0, registration:true, maintenance:false, donationsPaused:false,
  minimum:1, maxDays:365, announcement:'', categories, emailFooter:''
};
const Settings = mongoose.model('PlatformSettings',new mongoose.Schema({
  _id:String, version:Number, registration:Boolean, maintenance:Boolean, donationsPaused:Boolean,
  minimum:Number, maxDays:Number, announcement:String, categories:[String], emailFooter:String
},{versionKey:false}));
const Audit = mongoose.model('OwnerAudit',new mongoose.Schema({
  reviewer:id, target:String, record:String, action:String, reason:String,
  date:{type:Date,default:Date.now,index:true}
}));
const ticketSchema=new mongoose.Schema({
  requester:{type:id,index:true},campaign:{type:id,index:true},subject:String,
  status:{type:String,default:'Open'}, priority:{type:String,default:'Normal'},
  messages:[{owner:Boolean,text:String,at:{type:Date,default:Date.now}}]
},{timestamps:true});
ticketSchema.index({updatedAt:-1});
const Ticket=mongoose.model('SupportTicket',ticketSchema);
async function settings(){
  return await Settings.findById('site').select('-_id').lean() || defaults;
}
function audit(req,target,record,action,reason='',session){
  return new Audit({reviewer:req.user._id,target,record,action,reason}).save({session});
}
async function policy(req,res,next){
  try{
    const cfg=await settings();
    if(cfg.maintenance) return res.status(503).json({error:'Maintenance in progress'});
    if(!cfg.registration && /^\/(register|complete)\/?$/i.test(req.path)) return res.sendStatus(403);
    req.policy=cfg;
    next();
  }catch{res.sendStatus(503);}
}
module.exports={defaults,Settings,Audit,Ticket,settings,audit,policy};
