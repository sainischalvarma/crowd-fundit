const {notify}=require('../src/updates');
// Mounted after the owner guard in admin.js.
const router=require('express').Router();
const mongoose=require('mongoose');
const User=require('../models/User');
const Campaign=require('../models/Campaign');
const Donation=require('../models/Donation');
const Verification=require('../models/Verification');
const {Session}=require('../src/session');
const {Activity}=require('../src/security');
const {Settings,Audit,Ticket,audit,settings}=require('../src/operations');
const safe=fn=>(req,res,next)=>fn(req,res).catch(next);
const payment=req=>req.app.locals.demo?'demo':{$ne:'demo'};
router.param('id',(req,res,next,id)=>/^[a-f0-9]{24}$/.test(id)?next():res.sendStatus(400));
const reason=(req,res,next)=>{
  const text=req.body?.reason;
  if(typeof text!=='string'||!text.trim()||text.length>300) return res.sendStatus(400);
  req.reason=text.trim();
  next();
};
router.get('/people/:id',safe(async(req,res)=>{
  const user=await User.findById(req.params.id).select('name role email phone bio createdAt suspended sessionVersion +googleId +emailVerifiedAt +phoneVerifiedAt');
  if(!user) return res.sendStatus(404);
  const [checks,projects,gifts,events,sessions,notes]=await Promise.all([
    Verification.findOne({creator:user._id}).select('kind status submittedAt decisions expiresAt'),
    Campaign.find({creator:user.id}).select('title status currentAmount').sort({createdAt:-1}).limit(30),
    Donation.find({donor:user._id,paymentMethod:payment(req)}).select('createdAt campaign amount')
      .populate('campaign','title').sort({createdAt:-1}).limit(30),
    Activity.find({user:user._id}).select('device at action').sort({at:-1}).limit(20),
    Session.find({user:user._id,version:user.sessionVersion,expires:{$gt:new Date()}}).select('device started expires').limit(50),
    Audit.find({target:'Account',record:user.id,action:'Private note'}).sort({date:-1}).limit(20)
  ]);
  res.json({name:user.name,role:user.role,contact:[user.email,user.phone].filter(Boolean).join(' · '),
    email:user.email?user.emailVerifiedAt||null:undefined,phone:user.phone?user.phoneVerifiedAt||null:undefined,
    google:Boolean(user.googleId),bio:user.bio,createdAt:user.createdAt,suspended:user.suspended,
    checks,projects,gifts,events,sessions,notes});
}));
router.post('/people/:id',reason,safe(async(req,res)=>{
  const {action}=req.body;
  if(!['note','logout'].includes(action)) return res.sendStatus(400);
  const ok=await mongoose.connection.transaction(async session=>{
    const filter={_id:req.params.id,role:{$in:['creator','donor']}};
    const user=action==='logout'?await User.findOneAndUpdate(filter,{$inc:{sessionVersion:1}},{session}):
      await User.exists(filter).session(session);
    if(!user) return false;
    await audit(req,'Account',req.params.id,action==='logout'?'Revoked sessions':'Private note',req.reason,session);
    return true;
  });
  res.sendStatus(ok?204:409);
}));
router.get('/projects/:id',safe(async(req,res)=>{
  const row=await Campaign.findById(req.params.id).select('title creator creatorName description location category status currentAmount goal featured endDate backersCount evidenceReviewed +reviews');
  if(!row) return res.sendStatus(404);
  const [reports,notes]=await Promise.all([
    Ticket.countDocuments({campaign:row._id,status:{$ne:'Resolved'}}),
    Audit.find({target:'Investigation',record:row.id}).sort({date:-1}).limit(30)
  ]);
  res.json({...row.toObject(),reports,notes});
}));
router.post('/projects/:id',reason,safe(async(req,res)=>{
  const {action}=req.body;
  if(!['pause','resume','feature','unfeature','investigate'].includes(action)) return res.sendStatus(400);
  const filter={_id:req.params.id};
  if(action==='investigate'){
    if(!await Campaign.exists(filter)) return res.sendStatus(404);
    await audit(req,'Investigation',req.params.id,'Private note',req.reason);
    return res.sendStatus(204);
  }
  filter.status=action==='resume'?'paused':'active';
  if(action==='feature'||action==='resume') filter.endDate={$gt:new Date()};
  if(action==='feature') filter.featured={$ne:true};
  if(action==='unfeature') filter.featured=true;
  const update=action==='pause'?{status:'paused',featured:false}:action==='resume'?{status:'active'}:{featured:action==='feature'};
  const changed=await Campaign.findOneAndUpdate(filter,{$set:update,
    $push:{reviews:{decision:action,reviewer:req.user._id,note:req.reason,at:new Date()}}});
  if(changed)await notify(req,changed.creator,'reviews');
  res.sendStatus(changed?204:409);
}));
router.get('/settings',safe(async(req,res)=>res.json(await settings())));
router.post('/settings',safe(async(req,res)=>{
  const {version,registration,maintenance,donationsPaused,minimum,maxDays,categories,announcement,emailFooter}=req.body||{};
  if(!Number.isSafeInteger(version)||version<0||[registration,maintenance,donationsPaused].some(v=>typeof v!=='boolean')||
    !Number.isSafeInteger(minimum)||minimum<1||minimum>100000||!Number.isInteger(maxDays)||maxDays<1||maxDays>730||
    typeof announcement!=='string'||announcement.length>200||typeof emailFooter!=='string'||emailFooter.length>120||
    !Array.isArray(categories)||!categories.length||categories.length>30||
    categories.some(c=>typeof c!=='string'||!c.trim()||c!==c.trim()||c.length>35)||
    new Set(categories.map(c=>c.toLowerCase())).size!==categories.length) return res.sendStatus(400);
  const values={registration,maintenance,donationsPaused,minimum,maxDays,categories,announcement,emailFooter};
  try{
    const saved=await mongoose.connection.transaction(async session=>{
      const prior=await Settings.findById('site').session(session).lean()||require('../src/operations').defaults;
      if(prior.version!==version) return false;
      const keys=Object.keys(values).filter(k=>JSON.stringify(values[k])!==JSON.stringify(prior[k]));
      if(!keys.length) return {version};
      await Settings.updateOne({_id:'site',version},{$set:values,$inc:{version:1}},{upsert:version===0,session});
      await audit(req,'Platform','site','Updated settings',keys.join(', '),session);
      return {version:version+1};
    });
    if(!saved) return res.sendStatus(409);
    res.json(saved);
  }catch(error){if(error.code===11000) return res.sendStatus(409);throw error;}
}));
router.get('/health',safe(async(req,res)=>{
  const start=Date.now();
  let ready=true;
  try{await req.app.locals.readiness();}catch{ready=false;}
  const providers=req.app.locals.providers;
  const latency=Date.now()-start;
  const since=new Date(start-86400000);
  const incidents=ready?await require('../src/monitor').Incident.find({last:{$gte:since}},'area status count last').sort({last:-1}).limit(40).lean():[];
  const overdue=ready?await Ticket.countDocuments({updatedAt:{$lt:since},status:{$ne:'Resolved'}}):null;
  res.json({ready,latency,incidents,overdue,demo:req.app.locals.demo,
    channels:providers.channels,google:!!providers.clientId,mail:!!providers.notify,
    documents:req.app.locals.demo||/^[0-9a-f]{64}$/i.test(process.env.VERIFICATION_KEY_HEX||''),
    checked:new Date()});
}));
router.get('/security',safe(async(req,res)=>{
  const [owner,events]=await Promise.all([
    User.findById(req.user.id).select('_id +factor'),
    Activity.find({$or:[{alert:true},{user:req.user._id}]}).sort({at:-1}).limit(100).select('user device action alert at')
  ]);
  res.json({factor:!!owner.factor,events});
}));
module.exports=router;
