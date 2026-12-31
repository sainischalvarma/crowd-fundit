const mongoose = require('mongoose');
const { createHash, createHmac, randomBytes } = require('node:crypto');
const { ipKeyGenerator } = require('express-rate-limit');
const { TOTP, Secret } = require('otpauth');
const { encrypt, decrypt } = require('./privateFiles');
const User = require('../models/User');

const hash = value => createHash('sha256').update(value).digest('hex');
const Counter = mongoose.model('AuthCounter', new mongoose.Schema({
  _id:String, hits:Number, expires:{type:Date,expires:0}
}));
const Activity = mongoose.model('AuthActivity', new mongoose.Schema({
  user:mongoose.Schema.Types.ObjectId, device:String, fingerprint:String, action:String,
  alert:Boolean, at:{type:Date,default:Date.now,expires:'30d'}
}).index({user:1,at:-1}));

// Independent of function lifetime. TTL only cleans up old windows.
async function count(scope, key, seconds=900) {
  const window = Math.floor(Date.now() / (seconds*1000));
  const _id = hash(scope+'|'+key+'|'+window);
  const row = await Counter.findOneAndUpdate({_id}, {
    $inc:{hits:1}, $setOnInsert:{expires:new Date((window+1)*seconds*1000)}
  }, {upsert:true,returnDocument:'after'});
  return row.hits;
}

function limit(scope, max, targetMax) {
  return async (req,res,next) => {
    try {
      const target = scope==='delivery' ? req.body?.destination :
        scope==='password' ? req.body?.email : req.user?.id;
      const block = await count(scope,ipKeyGenerator(req.ip)) > max ||
        (targetMax && typeof target==='string' &&
          await count(scope+'-target',target.trim().toLowerCase()) > targetMax);
      if (block) return res.set('Retry-After',String(900-Math.floor(Date.now()/1000)%900)).sendStatus(429);
      next();
    } catch { res.sendStatus(503); }
  };
}

function deviceInfo(req) {
  const agent = req.get('user-agent') || '';
  const browser = /Edg/.test(agent)?'Edge':/Firefox|FxiOS/.test(agent)?'Firefox':
    /Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'Browser';
  const os = agent.match(/Android|iPhone|iPad|Windows|Macintosh|Linux/i)?.[0] || 'Unknown OS';
  const device = browser+' · '+os;
  return {device,fingerprint:hash(device+'|'+ipKeyGenerator(req.ip))};
}

async function record(req,user,action,alert=false,login=false) {
  const info = deviceInfo(req);
  if(action==='Password attempt failed' && await count('failures',user.id)===3) {
    alert=true;
    action='Repeated failed password attempts';
  }
  if(login) {
    const prior = await Activity.findOne({user:user._id,action:/^Signed in/}).sort({at:-1});
    if(prior && prior.fingerprint!==info.fingerprint) {
      alert=true;
      action+=' from a different browser or network';
    }
  }
  await Activity.create({user:user._id,action,alert,...info});
  if(alert)await require('./updates').notify(req,user._id);
  if(alert && user.email && !req.app.locals.demo && req.app.locals.providers.notify) {
    try {
      if(await count('alert',user.id,3600)<=5)
        await req.app.locals.providers.notify(user.email,action+' · '+info.device);
    } catch { console.warn('Security email unavailable. In-app alert retained.'); }
  }
}

function strong(value) {
  return typeof value==='string' && [...value.trim()].length>=15 && Buffer.byteLength(value)<=72;
}

function factorKey(req) {
  const hex = process.env.VERIFICATION_KEY_HEX;
  const key = req.app.locals.demo ? req.app.locals.practiceKey :
    /^[0-9a-f]{64}$/i.test(hex || '') && Buffer.from(hex,'hex');
  if(!key) throw new Error('Missing authenticator key');
  return createHmac('sha256',key).update('crowdfundit-owner-totp-v1').digest();
}
function authenticator(user,secret) {
  return new TOTP({issuer:'CrowdFundIt',label:user.email,secret:Secret.fromBase32(secret)});
}
function setup(req) {
  const secret = new Secret({size:20}).base32;
  const codes=Array.from({length:8},()=>randomBytes(10).toString('hex'));
  const expires=Date.now()+600000;
  const payload=JSON.stringify({secret,expires,backup:codes.map(hash)});
  const ticket=encrypt(Buffer.from(payload),factorKey(req),req.user.id+':'+req.user.sessionVersion).toString('base64');
  return {ticket,codes,secret,uri:authenticator(req.user,secret).toString()};
}
function readSetup(req,ticket) {
  const key=factorKey(req);
  try {
    const data=JSON.parse(decrypt(Buffer.from(ticket,'base64'),key,req.user.id+':'+req.user.sessionVersion));
    if(data.expires>Date.now()) return data;
  } catch { /* Invalid or stale setup. */ }
}
function step(user,secret,token) {
  if(typeof token!=='string'||!/^\d{6}$/.test(token)) return null;
  const timestamp=Date.now();
  const delta=authenticator(user,secret).validate({token,window:1,timestamp});
  return delta===null ? null : Math.floor(timestamp/30000)+delta;
}
function seal(req,secret) {
  return encrypt(Buffer.from(secret),factorKey(req),'owner:'+req.user.id).toString('base64');
}
// Accept a time step or recovery code only once across all instances.
async function consume(req,user,code) {
  if(typeof code!=='string' || !user.factor) return false;
  const filter={_id:user._id,sessionVersion:user.sessionVersion,'factor.secret':user.factor.secret};
  let update;
  if(/^[0-9a-f]{20}$/.test(code)) {
    filter['factor.backup']=hash(code);
    update={$pull:{'factor.backup':hash(code)}};
  } else {
    const secret=decrypt(Buffer.from(user.factor.secret,'base64'),factorKey(req),'owner:'+user.id).toString();
    const value=step(user,secret,code);
    if(value===null) return false;
    filter['factor.last']={$lt:value};
    update={$set:{'factor.last':value}};
  }
  return (await User.updateOne(filter,update)).modifiedCount===1;
}
module.exports={Activity,limit,record,deviceInfo,strong,setup,readSetup,seal,step,consume};
