const express=require('express');
const mongoose=require('mongoose');
const sharp=require('sharp');
const {authorize,Session,endSession}=require('../src/session');
const {limit,Activity}=require('../src/security');
const {Ticket}=require('../src/operations');
const Campaign=require('../models/Campaign');
const User=require('../models/User');
const Donation=require('../models/Donation');
const Verification=require('../models/Verification');
const Evidence=require('../models/CampaignEvidence');
const router=express.Router();
const safe=fn=>(req,res,next)=>fn(req,res).catch(next);
const fields='name email phone role bio createdAt +avatar +profile +googleId +emailVerifiedAt +phoneVerifiedAt';
const defaults={language:'en-IN',anonymous:true,live:true,publicPage:false,showLocation:false,
  weekly:false,reviews:false,giving:false,support:false};
const publicFilter={role:'creator',suspended:{$ne:true},inactive:{$ne:true},'profile.publicPage':true};
const photo=user=>user.avatar?.startsWith('data:image/jpeg;base64,')?user.avatar:'';
function own(row){
  const {googleId,profile,avatar,...rest}=row;
  return {...rest,avatar:photo(row),google:!!googleId,preferences:{...defaults,...profile}};
}
router.get('/creator/:id',safe(async(req,res)=>{
  if(!/^[a-f0-9]{24}$/.test(req.params.id))return res.sendStatus(404);
  const row=await User.findOne({...publicFilter,_id:req.params.id}).select('name bio +avatar +profile').lean();
  if(!row)return res.sendStatus(404);
  const {city,region,country,showLocation,website,instagram,linkedin}=row.profile;
  const [campaigns,verified]=await Promise.all([
    Campaign.find({creator:req.params.id,status:{$in:['active','completed','expired']}})
      .select('title currentAmount goal status endDate category').sort({createdAt:-1}).lean(),
    Verification.exists({creator:row._id,status:'approved',displayName:row.name})
  ]);
  res.set('Cache-Control','no-store').json({name:row.name,bio:row.bio,avatar:photo(row),verified:!!verified,
    location:showLocation?[city,region,country].filter(Boolean).join(', '):'',website,instagram,linkedin,campaigns});
}));
router.use(authorize());
router.get('/photo',safe(async(req,res)=>{
  const row=await User.findById(req.user.id).select('_id +avatar').lean();
  res.json({avatar:row?photo(row):''});
}));
router.get('/preferences',safe(async(req,res)=>{
  const user=await User.findById(req.user.id).select('_id +profile').lean();
  const {live,anonymous,language}={...defaults,...user.profile};
  res.json({live,anonymous,language});
}));
router.get('/',safe(async(req,res)=>{
  const row=await User.findById(req.user._id).select(fields).lean();
  const password=!!await User.exists({_id:req.user.id,password:{$exists:true}});
  res.json({...own(row),passwordRequired:password,emailAvailable:!!req.app.locals.providers.updates,practice:req.app.locals.demo});
}));
router.post('/avatar',limit('avatar',60,15),express.raw({type:['image/png','image/jpeg','image/webp'],limit:'3mb'}),safe(async(req,res)=>{
  let avatar;
  try{
    if(!Buffer.isBuffer(req.body))return res.sendStatus(415);
    const source=sharp(req.body,{limitInputPixels:16000000,failOn:'warning'});
    const info=await source.metadata();
    if(!['jpeg','webp','png'].includes(info.format)||info.pages>1)return res.sendStatus(415);
    const bytes=await source.rotate().resize(320,320,{fit:'cover'}).flatten({background:'#ffffff'}).jpeg({quality:84}).toBuffer();
    avatar='data:image/jpeg;base64,'+bytes.toString('base64');
  }catch{return res.sendStatus(422);}
  await User.updateOne({_id:req.user._id},{$set:{avatar}});
  res.json({avatar});
}));
router.delete('/avatar',safe(async(req,res)=>{
  await User.updateOne({_id:req.user._id},{$unset:{avatar:1}});
  res.sendStatus(204);
}));
router.use(express.json({limit:'12kb'}));
router.post('/',safe(async(req,res)=>{
  const data=req.body||{};
  const update={};
  for(const [field,max] of Object.entries({name:80,bio:1500,city:80,region:80,country:80,website:300,instagram:300,linkedin:300})){
    if(data[field]===undefined)continue;
    if(typeof data[field]!=='string'||data[field].length>max)return res.sendStatus(400);
    const value=data[field].trim();
    if(field==='name'&&!value)return res.sendStatus(400);
    if(max===300&&value){
      let url;
      try{url=new URL(value);}catch{return res.sendStatus(400);}
      if(url.protocol!=='https:'||url.username||url.password||
        (field!=='website'&&url.hostname.replace(/^www\./,'')!==field+'.com'))return res.sendStatus(400);
    }
    update[['name','bio'].includes(field)?field:'profile.'+field]=value;
  }
  for(const key of Object.keys(defaults)){
    if(data[key]===undefined)continue;
    if(key==='language'?!['en-IN','te-IN','hi-IN'].includes(data[key]):typeof data[key]!=='boolean')return res.sendStatus(400);
    if(key==='publicPage'&&data[key]&&req.user.role!=='creator')return res.sendStatus(403);
    update['profile.'+key]=data[key];
  }
  if(!Object.keys(update).length)return res.sendStatus(400);
  const result=await User.findOneAndUpdate({_id:req.user._id,sessionVersion:req.user.sessionVersion},{$set:update},
    {returnDocument:'after',runValidators:true}).select(fields).lean();
  if(!result)return res.sendStatus(409);
  res.json(own(result));
}));
router.get('/export',limit('export',30,5),safe(async(req,res)=>{
  const id=req.user.id;
  const {Post,Question,Follow}=require('./journal');
  const [account,campaigns,donations,verification,tickets,activity,following,questions,updates,community]=await Promise.all([
    User.findById(id).select(fields).lean(),Campaign.find({creator:id}).select('-images -image').lean(),
    Donation.find({donor:id}).select('campaign amount anonymous createdAt message thanks transactionId').lean(),
    Verification.findOne({creator:id}).select('status kind submittedAt decisions.status decisions.note decisions.at').lean(),
    Ticket.find({requester:id}).select('subject campaign status messages createdAt').lean(),
    Activity.find({user:id}).select('at device action').lean(),
    Follow.find({user:id}).select('campaign since').lean(),
    Question.find({$or:[{user:id},{creator:id}]}).select('campaign body answer thread createdAt updatedAt').lean(),
    Post.find({creator:id}).select('campaign kind status body previous amount date note createdAt reviewedAt').lean(),
    require('./community').Entry.find({user:id}).select('campaign kind status body createdAt').lean()
  ]);
  res.attachment('crowdfundit-account.json').json({account:own(account),campaigns,donations,verification,tickets,activity,following,questions,updates,community});
}));
router.post('/close',limit('close',12,5),safe(async(req,res)=>{
  const action=req.body?.action;
  if(req.user.role==='admin')return res.sendStatus(403);
  if(!['DELETE','DEACTIVATE'].includes(action)||req.body.confirm!==action)return res.sendStatus(400);
  if(!req.sessionStarted || Date.now()-req.sessionStarted.getTime()>300000)return res.sendStatus(412);
  const id=req.user._id;
  const account=await User.findById(id).select('password').lean();
  if(account?.password && !(typeof req.body.password==='string' && Buffer.byteLength(req.body.password)<=72 && await require('bcryptjs').compare(req.body.password,account.password)))return res.sendStatus(403);
  const done=await mongoose.connection.transaction(async session=>{
    const filter={_id:id,role:{$ne:'admin'},sessionVersion:req.user.sessionVersion};
    if(await Campaign.exists({creator:req.user.id,status:{$in:['active','paused','pending']}}).session(session))return false;
    if(action==='DEACTIVATE'){
      if(!(await User.updateOne(filter,{$set:{inactive:true},$inc:{sessionVersion:1}},{session})).modifiedCount)return false;
    }else{
      if(!(await User.deleteOne(filter,{session})).deletedCount)return false;
      await require('../src/delivery').Device.deleteMany({user:req.user.id},{session});
      await require('./growth').Invite.deleteOne({user:req.user.id},{session});
      await require('./passkeys').Key.deleteMany({user:req.user.id},{session});
      await Verification.deleteOne({creator:id},{session});
      await Evidence.deleteMany({creator:id},{session});
      await Ticket.deleteMany({requester:id},{session});
      const {Post,Question,Follow}=require('./journal');
      await require('./community').Entry.deleteMany({user:id},{session});
      await Follow.deleteMany({user:id},{session});
      await mongoose.model('MessageBlock').deleteMany({$or:[{owner:id},{other:id}]},{session});
      await Question.deleteMany({$or:[{user:id},{creator:id}]},{session});
      await Post.deleteMany({creator:id,status:{$ne:'approved'}},{session});
      await Activity.deleteMany({user:id},{session});
      await Campaign.deleteMany({creator:req.user.id,status:{$in:['cancelled','rejected']}},{session});
      await Campaign.updateMany({creator:req.user.id},{$set:{creatorName:'Former creator'}},{session});
      await Donation.updateMany({donor:id},{$set:{anonymous:true},$unset:{message:1}},{session});
      await mongoose.model('Challenge').deleteMany({$or:[{account:req.user.id},{owner:req.user.id}]},{session});
      await require('../src/updates').Signal.deleteMany({user:id},{session});
    }
    await Session.deleteMany({user:id},{session});
    return true;
  });
  if(!done)return res.sendStatus(409);
  return endSession(req,res);
}));
module.exports=router;
