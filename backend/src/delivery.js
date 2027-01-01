const mongoose=require('mongoose');
const {authorize,Session}=require('./session');
const {limit}=require('./security');
const User=require('../models/User');
const Campaign=require('../models/Campaign');
const router=require('express').Router();
const Device=mongoose.model('PushDevice',new mongoose.Schema({
  session:String,user:{type:String,index:true},endpoint:{type:String,unique:true},
  keys:{auth:String,p256dh:String},expires:{type:Date,expires:0}
}));
const Dispatch=mongoose.model('DigestDispatch',new mongoose.Schema({
  _id:String,expires:{type:Date,expires:0},sent:Boolean
}));
const safe=fn=>(req,res,next)=>fn(req,res).catch(next);
const enabled=()=>!!(process.env.PUSH_PUBLIC_KEY&&process.env.PUSH_PRIVATE_KEY&&process.env.PUSH_CONTACT);
function validSubscription(s){
  if(typeof s?.endpoint!=='string'||s.endpoint.length>2048||!/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com)\/[a-zA-Z0-9_:/=%?-]+$/.test(s.endpoint))return false;
  return ['auth','p256dh'].every(k=>typeof s.keys?.[k]==='string'&&/^[\w-]{16,160}$/.test(s.keys[k]));
}
router.use(authorize());
router.get('/',safe(async(req,res)=>{
  res.json({publicKey:!req.app.locals.demo&&enabled()?process.env.PUSH_PUBLIC_KEY:null,
    active:!!await Device.exists({session:req.sessionId,user:req.user.id})});
}));
router.post('/',limit('push',50,10),safe(async(req,res)=>{
  const filter={session:req.sessionId,user:req.user.id};
  if(req.body?.disable===true){
    await Device.deleteMany(filter);
    return res.status(204).end();
  }
  if(req.app.locals.demo||!enabled())return res.sendStatus(409);
  if(!validSubscription(req.body))return res.sendStatus(400);
  const {endpoint,keys}=req.body;
  const session=await Session.findById(req.sessionId);
  if(!session)return res.sendStatus(401);
  await Device.updateOne({endpoint},{$set:{...filter,keys,expires:session.expires}},{upsert:true});
  res.status(204).end();
}));
async function push(user){
  if(!enabled())return;
  const sessions=await Session.find({user,expires:{$gt:new Date()}}).distinct('_id');
  const devices=await Device.find({user,session:{$in:sessions.map(String)}}).limit(5).lean();
  const vapidDetails={subject:process.env.PUSH_CONTACT,privateKey:process.env.PUSH_PRIVATE_KEY,publicKey:process.env.PUSH_PUBLIC_KEY};
  await Promise.all(devices.map(async d=>{
    if(!validSubscription(d))return;
    try{await require('web-push').sendNotification({endpoint:d.endpoint,keys:d.keys},'update',{vapidDetails,TTL:120,timeout:3500});}
    catch(e){if([404,410].includes(e.statusCode))await Device.deleteOne({_id:d._id});}
  }));
}
async function digest(id,now=new Date()){
  const {Post,Follow}=require('../routes/journal');
  const since=new Date(now.getTime()-7*86400000);
  const followed=await Follow.find({user:id}).distinct('campaign');
  const visible=await Campaign.find({_id:{$in:followed},status:{$in:['active','completed','expired']}}).distinct('_id');
  const [updates,ending,quiet]=await Promise.all([
    Post.countDocuments({campaign:{$in:visible},status:'approved',reviewedAt:{$gte:since,$lte:now}}),
    Campaign.countDocuments({_id:{$in:visible},status:'active',endDate:{$gt:now,$lte:new Date(+now+7*86400000)}}),
    Campaign.countDocuments({creator:String(id),status:'active',createdAt:{$lt:since},endDate:{$gt:now},
      $or:[{lastPostAt:null},{lastPostAt:{$lt:since}}]})
  ]);
  return {updates,ending,quiet};
}
router.get('/week',safe(async(req,res)=>res.json(await digest(req.user.id))));
async function weekly(send,now=new Date()){
  if(!send)throw Error('Email provider unavailable');
  const week=Math.floor((+now-4*86400000)/(7*86400000));
  let sent=0,failed=0;
  const filter={'profile.weekly':true,emailVerifiedAt:{$ne:null},suspended:{$ne:true},inactive:{$ne:true}};
  for await(const u of User.find(filter).select('_id').cursor()){
    const _id=week+'-'+u.id;
    if(await Dispatch.exists({_id}))continue;
    const {updates,ending,quiet}=await digest(u.id,now);
    if(!updates&&!ending&&!quiet)continue;
    const recipient=await User.findOne({...filter,_id:u._id}).select('email');
    if(!recipient?.email)continue;
    try{
      await Dispatch.create({_id,expires:new Date(+now+15*86400000)});
      await send(recipient.email,'Your week on CrowdFundIt',
        'Updates on followed campaigns · '+updates+'\nEnding this week · '+ending+'\nYour campaigns due for an update · '+quiet+'\nManage weekly emails in Profile.');
      await Dispatch.updateOne({_id},{sent:true});
      sent++;
    }catch(error){if(error.code!==11000)failed++;}
  }
  return {sent,failed};
}
module.exports={router,Device,digest,weekly,push,validSubscription};
