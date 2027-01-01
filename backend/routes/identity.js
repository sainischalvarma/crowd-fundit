const express = require('express');
const mongoose = require('mongoose');
const { rateLimit } = require('express-rate-limit');
const { randomBytes, createHash } = require('node:crypto');
const { parsePhoneNumberFromString } = require('libphonenumber-js/max');
const User = require('../models/User');
const { startSession, authorize } = require('../src/session');
const {limit:sharedLimit,strong,record}=require('../src/security');
const { identityProviders } = require('../src/identity');

const Challenge = mongoose.model('Challenge', new mongoose.Schema({
  key: {type: String, required:true, unique:true},
  token: {type:String, required:true, unique:true},
  channel: String, target: String, proof: String, googleId: String, owner: String,
  account:String, version:Number, attempts: Number, retryAt: Date, expires: { type:Date, expires:0 }
}));
const token = () => randomBytes(32).toString('hex');
const digest = value => createHash('sha256').update(value).digest('hex');
const expires = () => new Date(Date.now()+300000);
const valid = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const emailAddress = value => typeof value==='string' && value.length<=254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim().toLowerCase() : null;
function normalize(channel, value) {
  if (channel==='email') return emailAddress(value);
  if (channel!=='sms' || typeof value!=='string' || !/^\+[1-9]\d{6,14}$/.test(value)) return null;
  const parsed = parsePhoneNumberFromString(value);
  return parsed?.isValid() ? parsed.number : null;
}

function identityRouter(demo, providers=identityProviders(demo)) {
  const router = express.Router();
  const safe = handler => (req,res) => Promise.resolve(handler(req,res)).catch(err=>{
    res.sendStatus(err.code===11000 ? 409 : 503);
  });
  const limit = count => rateLimit({windowMs:900000,limit:count,standardHeaders:true,legacyHeaders:false});
  router.use((req,res,next)=>{res.set('Cache-Control','no-store');next();});
  router.get('/options', (req,res)=>res.json({demo, liveSms:providers.liveSms || undefined, liveEmail:providers.liveEmail || undefined, channels:providers.channels, googleClientId:providers.clientId}));
  const deliveryLimit=limit(10);
  const verifyLimit=limit(40);

  const delivery=sharedLimit('delivery',15,5);
  const verifyShared=sharedLimit('verify',50);
  async function send(req,res) {
    const reset=/^\/forgot\/?$/i.test(req.path);
    if(reset && req.body?.channel!=='email') return res.sendStatus(400);
    const {channel,destination}=req.body || {};
    const target=normalize(channel,destination);
    if (!target) return res.sendStatus(400);
    if (!providers.channels.includes(channel)) return res.sendStatus(503);
    if (demo && channel==='sms' && (req.body.liveSms===true)!==Boolean(providers.liveSms)) return res.sendStatus(409);
    if (demo && channel==='email' && (req.body.liveEmail===true)!==Boolean(providers.liveEmail)) return res.sendStatus(409);
    if (req.user) {
      const existing=channel==='sms'?req.user.phone:req.user.email;
      if(req.user.role==='admin' ? channel!=='email'||target!==req.user.email : channel==='email'&&target===(await req.app.locals.owner())?.email)return res.sendStatus(403);
      if(existing && existing!==target)return res.sendStatus(409);
    }
    const current=await User.findOne(channel==='email'?{email:target}:{phone:target}).select('sessionVersion');
    const id=token();
    const now=new Date();
    try {
      await Challenge.findOneAndUpdate({ key:'otp:'+target, retryAt:{$lte:now} },
        { $set:{ token:digest(id),channel,target,owner:reset?'reset':req.user?.id || '',attempts:0,
          account:current?.id || '',version:req.user?.sessionVersion ?? (current?.sessionVersion || 0),
          expires:expires(),retryAt:new Date(Date.now()+60000) },$unset:{proof:1} },
        {upsert:true});
    } catch(error) {
      if(error.code===11000) return res.status(429).set('Retry-After','60').end();
      throw error;
    }
    const {emailFooter}=channel==='email'?await require('../src/operations').settings():{};
    const result=await providers.send(channel,target,reset?'password reset':req.user?'contact verification':'sign-in',emailFooter);
    await Challenge.updateOne({token:digest(id)},{$set:{proof:result.proof}});
    const live=channel==='sms'?providers.liveSms:providers.liveEmail;
    res.json({challenge:id, expiresIn:300, retryAfter:60, ...(demo && !live ? {preview:result.preview}: {})});
  }

  async function finish(res, identity, row) {
    const { email,phone,googleId }=identity;
    let user=googleId ? await User.findOne({googleId}) : null;
    if (!user) {
      user=await User.findOne(phone ? {phone} : {email}).select('+googleId');
      // Visible practice codes cannot establish ownership of a real Google identity.
      if (demo && user && !googleId && user.googleId) return res.status(403).json({reason:'use_google'});
      if (demo && user && googleId) return res.status(409).json({reason:'practice_conflict'});
      if (user && googleId) {
        if (user.suspended || user.role==='admin' || user.googleId) return res.sendStatus(403);
        user=await User.findOneAndUpdate({_id:user._id,googleId:{$exists:false},role:{$ne:'admin'}},
          {$set:{googleId}}, {returnDocument:'after'});
        if (!user) return res.sendStatus(409);
      }
    }
    if (user) {
      if(row && (row.account!==user.id || row.version!==user.sessionVersion)) return res.sendStatus(401);
      if (user.suspended || user.role==='admin') return res.sendStatus(403);
      if(!demo && (!googleId || user.email===email)){
        const field=phone?'phoneVerifiedAt':'emailVerifiedAt';
        await User.updateOne({_id:user._id},{$set:{[field]:new Date()}});
      }
      return res.json(await startSession(res,user,false,undefined,googleId?'Google':phone?'phone OTP':'email OTP'));
    }
    const ticket=token();
    await Challenge.create({key:'signup:'+digest(ticket),token:digest(ticket),channel:phone?'sms':'email',
      target:phone || email,googleId,expires:expires()});
    res.json({ticket});
  }

  async function verify(req,res) {
    const reset=/^\/reset\/?$/i.test(req.path);
    const {challenge,code,password}=req.body || {};
    if(reset && !strong(password)) return res.sendStatus(400);
    if (!valid(challenge) || typeof code!=='string' || !/^\d{6}$/.test(code)) return res.sendStatus(400);
    const filter={token:digest(challenge),owner:reset?'reset':req.user?.id || '',proof:{$exists:true},expires:{$gt:new Date()}};
    const row=await Challenge.findOneAndUpdate({...filter,attempts:{$lt:5}},{$inc:{attempts:1}},{returnDocument:'after'});
    if (!row || !await providers.check(row,code)) return res.sendStatus(401);
    // Atomically consume the proof. Keep the destination cooldown until the next send.
    const used=await Challenge.findOneAndUpdate({...filter,expires:{$gt:new Date()}},{$unset:{proof:1}});
    if (!used) return res.sendStatus(401);
    if(reset) {
      if(!row.account || row.channel!=='email') return res.sendStatus(403);
      const filter={_id:row.account,email:row.target,sessionVersion:row.version,
        suspended:{$ne:true},role:{$ne:'admin'},password:{$type:'string'}};
      if(demo) filter.googleId={$exists:false};
      const user=await User.findOneAndUpdate(filter,{
        $set:{password:await require('bcryptjs').hash(password,12),...(!demo && {emailVerifiedAt:new Date()})},$inc:{sessionVersion:1}
      });
      if(!user) return res.sendStatus(403);
      await record(req,user,'Password reset and all sessions ended',true);
      return res.sendStatus(204);
    }
    if (req.user) {
      const field=row.channel==='sms'?'phone':'email';
      if(req.user.role==='admin' ? field!=='email'||row.target!==req.user.email : field==='email'&&row.target===(await req.app.locals.owner())?.email)return res.sendStatus(403);
      if(row.account && row.account!==req.user.id)return res.sendStatus(409);
      const updated=await User.findOneAndUpdate({_id:req.user._id,sessionVersion:row.version,
        $or:[{[field]:{$exists:false}},{[field]:row.target}]},
        {$set:{[field]:row.target,...(!demo && {[field+'VerifiedAt']:new Date()})}},{returnDocument:'after'}).select('name email phone role');
      if(updated&&!demo)await record(req,updated,'Verified '+field,true);
      if (!updated) return res.sendStatus(409);
      return res.json(updated);
    }
    return finish(res,row.channel==='sms'?{phone:row.target}:{email:row.target},row);
  }
  router.post(['/send','/forgot'],deliveryLimit,delivery,safe(send));
  router.post(['/verify','/reset'],verifyLimit,verifyShared,safe(verify));
  router.post('/link/send',authorize(),deliveryLimit,delivery,safe(send));
  router.post('/link/verify',authorize(),verifyLimit,verifyShared,safe(verify));
  router.post('/complete',require('../src/operations').policy,verifyLimit,verifyShared,safe(async(req,res)=>{
    const {ticket,name,role,accepted}=req.body || {};
    if (!valid(ticket) || typeof name!=='string' || !name.trim() || name.length>80 ||
        accepted!==true || !['creator','donor'].includes(role)) return res.sendStatus(400);
    const row=await Challenge.findOneAndDelete({key:'signup:'+digest(ticket),expires:{$gt:new Date()}});
    if (!row) return res.sendStatus(401);
    const contact=row.channel==='sms'?{phone:row.target}:{email:row.target};
    if (contact.email && contact.email === (await req.app.locals.owner())?.email) return res.sendStatus(403);
    const verified=demo?{}:row.channel==='sms'?{phoneVerifiedAt:new Date()}:{emailVerifiedAt:new Date()};
    const user=await User.create({...contact,...verified,name:name.trim(),role,googleId:row.googleId});
    await require('./growth').credit(req,res);
    res.status(201).json(await startSession(res,user,false,undefined,row.googleId?'Google':row.channel+' OTP'));
  }));

  const cookie='crowdfund_google_nonce';
  router.post('/nonce',verifyLimit,verifyShared,safe(async(req,res)=>{
    if (!providers.clientId) return res.sendStatus(503);
    const nonce=token();
    await Challenge.create({key:'google:'+digest(nonce),token:digest(nonce),expires:expires()});
    res.cookie(cookie,nonce,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/identity',maxAge:300000});
    res.json({nonce});
  }));
  const google=safe(async(req,res)=>{
    if (!providers.clientId) return res.sendStatus(503);
    const nonce=req.headers.cookie?.split(';').map(p=>p.trim()).find(p=>p.startsWith(cookie+'='))?.slice(cookie.length+1);
    const credential=req.body?.credential;
    if (!valid(nonce)||typeof credential!=='string') return res.sendStatus(400);
    let profile;
    try { profile=await providers.googleUser(credential); } catch { return res.sendStatus(401); }
    const email=emailAddress(profile?.email);
    if (!profile?.sub || !email || profile.email_verified!==true || profile.nonce!==nonce) return res.sendStatus(401);
    if (!await Challenge.findOneAndDelete({key:'google:'+digest(nonce),expires:{$gt:new Date()}})) return res.sendStatus(401);
    // Third-party addresses may have changed owners since Google first verified them.
    if (!email.endsWith('@gmail.com') && !profile.hd) return res.status(403).json({reason:'use_email'});
    if(req.user){
      if(demo||req.user.role==='admin'||req.user.email!==email)return res.sendStatus(403);
      const linked=await User.findOneAndUpdate({_id:req.user._id,email,sessionVersion:req.user.sessionVersion,
        googleId:{$exists:false}},{$set:{googleId:profile.sub,emailVerifiedAt:new Date()}});
      if(!linked)return res.sendStatus(409);
      await record(req,linked,'Connected Google',true);
      return res.json({linked:true});
    }
    return finish(res,{googleId:profile.sub,email});
  });
  router.post('/google',verifyLimit,verifyShared,google);
  router.post('/link/google',authorize(),verifyLimit,verifyShared,google);
  return router;
}

module.exports={identityRouter,Challenge};
