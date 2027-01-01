const mongoose=require('mongoose');
const {randomUUID}=require('node:crypto');
const {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse}=require('@simplewebauthn/server');
const {authorize,startSession}=require('../src/session');
const {limit,record}=require('../src/security');
const User=require('../models/User');
const router=require('express').Router();
const Key=mongoose.model('Passkey',new mongoose.Schema({
  credential:{type:String,unique:true},publicKey:Buffer,counter:Number,user:{type:String,index:true},
  version:Number,rpID:String,created:{type:Date,default:Date.now}
}));
const Attempt=mongoose.model('PasskeyAttempt',new mongoose.Schema({
  _id:String,challenge:String,origin:String,session:String,expires:{type:Date,expires:0}
}));
const member=authorize('donor','creator');
const recent=(req,res,next)=>req.sessionStarted&&Date.now()-req.sessionStarted.getTime()<300000?next():res.sendStatus(403);
const safe=fn=>(req,res,next)=>fn(req,res).catch(next);
const filter=req=>({user:req.user.id,version:req.user.sessionVersion,rpID:req.rpID});
router.use(limit('passkeys',100,35),(req,res,next)=>{
  const origin=req.headers.origin;
  if(!origin||!req.app.locals.origins.includes(origin))return res.sendStatus(403);
  req.rpID=new URL(origin).hostname;
  res.set('Cache-Control','no-store');
  next();
});
router.post('/list',member,safe(async(req,res)=>res.json(await Key.find(filter(req),'created'))));
router.post('/remove',member,recent,safe(async(req,res)=>{
  if(typeof req.body?.id!=='string'||!mongoose.isObjectIdOrHexString(req.body.id))return res.sendStatus(400);
  if(!await Key.findOneAndDelete({...filter(req),_id:req.body.id}))return res.sendStatus(404);
  await record(req,req.user,'Passkey removed',true);
  res.status(204).end();
}));
async function begin(req,res,options){
  const id=randomUUID();
  await Attempt.create({_id:id,origin:req.headers.origin,session:req.sessionId||'',challenge:options.challenge,expires:new Date(Date.now()+120000)});
  res.json({id,options});
}
async function consume(req){
  if(typeof req.body?.id!=='string')return null;
  return Attempt.findOneAndDelete({_id:req.body.id,session:req.sessionId||'',origin:req.headers.origin,expires:{$gt:new Date()}});
}
router.post('/enroll',member,recent,safe(async(req,res)=>{
  const keys=await Key.find(filter(req));
  if(keys.length>=8)return res.sendStatus(409);
  await begin(req,res,await generateRegistrationOptions({rpName:'CrowdFundIt',rpID:req.rpID,
    userID:new TextEncoder().encode(req.user.id),userName:req.user.name+' · '+req.user.id.slice(-6),
    excludeCredentials:keys.map(k=>({id:k.credential})),attestationType:'none',
    authenticatorSelection:{residentKey:'required',userVerification:'required'}}));
}));
router.post('/save',member,recent,safe(async(req,res)=>{
  const attempt=await consume(req);
  if(!attempt)return res.sendStatus(401);
  const check=await verifyRegistrationResponse({response:req.body.response,expectedChallenge:attempt.challenge,
    expectedOrigin:attempt.origin,expectedRPID:req.rpID,requireUserVerification:true}).catch(()=>null);
  if(!check?.verified)return res.sendStatus(401);
  const {credential}=check.registrationInfo;
  await Key.create({...filter(req),credential:credential.id,publicKey:Buffer.from(credential.publicKey),counter:credential.counter});
  await record(req,req.user,'Passkey added',true);
  res.status(204).end();
}));
router.post('/begin',safe(async(req,res)=>begin(req,res,await generateAuthenticationOptions({rpID:req.rpID,userVerification:'required'}))));
router.post('/login',safe(async(req,res)=>{
  const attempt=await consume(req);
  const response=req.body?.response;
  if(!attempt||typeof response?.id!=='string')return res.sendStatus(401);
  const key=await Key.findOne({credential:response.id,rpID:req.rpID});
  if(!key)return res.sendStatus(401);
  const check=await verifyAuthenticationResponse({response,expectedChallenge:attempt.challenge,expectedOrigin:attempt.origin,
    expectedRPID:req.rpID,requireUserVerification:true,credential:{id:key.credential,publicKey:new Uint8Array(key.publicKey),counter:key.counter}}).catch(()=>null);
  if(!check?.verified)return res.sendStatus(401);
  const user=await User.findOne({_id:key.user,sessionVersion:key.version,suspended:{$ne:true},role:{$in:['donor','creator']}});
  if(!user||!(await Key.updateOne({_id:key._id,counter:key.counter},{$set:{counter:check.authenticationInfo.newCounter}})).matchedCount)return res.sendStatus(401);
  res.json(await startSession(res,user,false,undefined,'passkey'));
}));
module.exports={router,Key};
