const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const {authorize,Session,endSession}=require('../src/session');
const {Activity,limit,record,strong,setup,readSetup,step,seal,consume}=require('../src/security');

router.use(authorize());
const safe = handler => (req,res) => handler(req,res).catch(()=>res.sendStatus(503));
const throttle=limit('settings',30,10);
const current=req=>({_id:req.user._id,sessionVersion:req.user.sessionVersion,suspended:{$ne:true}});

router.get('/',safe(async(req,res)=>{
  const [account,sessions,events]=await Promise.all([
    User.findOne(current(req)).select('password +factor'),
    Session.find({user:req.user._id,version:req.user.sessionVersion,expires:{$gt:new Date()}})
      .select('device started expires method lastSeen').sort({started:-1}).limit(50),
    Activity.find({user:req.user._id}).select('device action alert at').sort({at:-1}).limit(30)
  ]);
  if(!account) return res.sendStatus(401);
  res.json({password:!!account.password && req.user.role!=='admin',factor:!!account.factor,
    remaining:account.factor?.backup.length,events,
    sessions:sessions.map(s=>({...s.toObject(),current:s.id===req.sessionId}))});
}));

router.post('/revoke',safe(async(req,res)=>{
  const id=req.body?.id;
  if(typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id)||id===req.sessionId) return res.sendStatus(400);
  const result=await Session.deleteOne({_id:id,user:req.user._id});
  res.sendStatus(result.deletedCount?204:404);
}));

async function rotate(req,res,filter,changes,action) {
  const result=await User.updateOne({...current(req),...filter},{...changes,$inc:{sessionVersion:1}});
  if(!result.modifiedCount) return res.sendStatus(409);
  await record(req,req.user,action,true);
  return endSession(req,res);
}

router.post('/logout-all',safe((req,res)=>rotate(req,res,{}, {},'Signed out everywhere')));
router.post('/password',throttle,safe(async(req,res)=>{
  const {password,previous}=req.body || {};
  if(req.user.role==='admin') return res.sendStatus(403);
  if(!strong(password)||typeof previous!=='string'||Buffer.byteLength(previous)>72||password===previous)
    return res.sendStatus(400);
  const user=await User.findOne(current(req)).select('password');
  if(!user?.password || !await bcrypt.compare(previous,user.password)) return res.sendStatus(401);
  return rotate(req,res,{password:user.password},{$set:{password:await bcrypt.hash(password,12)}},
    'Password changed and all sessions ended');
}));

router.use('/factor',throttle,async(req,res,next)=>{
  try {
    if(req.user.role!=='admin') return res.sendStatus(403);
    const owner=await req.app.locals.owner();
    const password=req.body?.password;
    if(typeof password!=='string'||Buffer.byteLength(password)>72||!await bcrypt.compare(password,owner.hash))
      return res.sendStatus(401);
    next();
  } catch { res.sendStatus(503); }
});
const unset={factor:{$exists:false}};
router.post('/factor/setup',safe(async(req,res)=>{
  if(!await User.exists({...current(req),...unset})) return res.sendStatus(409);
  res.json(setup(req));
}));
router.post('/factor/enable',safe(async(req,res)=>{
  const data=readSetup(req,req.body.ticket);
  if(!data || req.body.saved!==true) return res.sendStatus(400);
  const last=step(req.user,data.secret,req.body.code);
  if(last===null) return res.sendStatus(401);
  const factor={secret:seal(req,data.secret),backup:data.backup,last};
  return rotate(req,res,unset,{$set:{factor}},'Admin two-factor authentication enabled');
}));
router.post('/factor/disable',safe(async(req,res)=>{
  const user=await User.findOne(current(req)).select('+factor');
  if(!user || !await consume(req,user,req.body.code)) return res.sendStatus(401);
  return rotate(req,res,{},{$unset:{factor:1}},'Admin two-factor authentication disabled');
}));

module.exports=router;
