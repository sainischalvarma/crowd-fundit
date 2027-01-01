const { randomBytes, createHash } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');

const Session = mongoose.model('Session', new mongoose.Schema({
  device:String, method:String, started:Date,lastSeen:Date,
  ownerStamp: String,
  version: { type: Number, default: 0 },
  digest: { type: String, unique: true, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, required: true },
  expires: { type: Date, expires: 0, required: true }
}));
const hash = token => createHash('sha256').update(token).digest('hex');
const cookieName = process.env.DEMO_MODE === '1' ? 'crowdfund_demo' : 'crowdfund_session';
const options = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api' };

async function startSession(res, user, remember, ownerHash, method='password') {
  if(user.inactive) await User.updateOne({_id:user._id,sessionVersion:user.sessionVersion},{$set:{inactive:false}});
  const token = randomBytes(32).toString('hex');
  const maxAge = (remember ? 7 * 24 : 8) * 3600000;
  const {record,deviceInfo}=require('./security');
  await record(res.req,user,'Signed in with '+method,false,true);
  await Session.create({ method,started:new Date(),lastSeen:new Date(), device:deviceInfo(res.req).device, ownerStamp: ownerHash && hash(ownerHash), version: user.sessionVersion, digest: hash(token), user: user._id, expires: new Date(Date.now() + maxAge) });
  res.cookie(cookieName, token, remember ? { ...options, maxAge } : options);
  res.set('Cache-Control', 'no-store');
  return { _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role };
}

function digest(req) {
  const token = req.headers.cookie?.split(';').map(value => value.trim())
    .find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? hash(token) : null;
}

async function endSession(req, res) {
  res.clearCookie(cookieName, options);
  try {
    const key = digest(req);
    if (key) await Session.deleteOne({ digest: key });
    res.sendStatus(204);
  } catch {
    res.sendStatus(503);
  }
}

const authorize = (...roles) => async (req, res, next) => {
  try {
    const key = digest(req);
    const session = key && await Session.findOne({ digest: key, expires: { $gt: new Date() } });
    const user = session && await User.findById(session.user).select('name email phone role suspended sessionVersion inactive');
    if (!user || user.inactive || user.suspended || user.sessionVersion !== session.version) return res.sendStatus(401);
    if (user.role === 'admin') {
      const owner = await req.app.locals.owner();
      if (!owner || user.email !== owner.email || session.ownerStamp !== hash(owner.hash)) return res.sendStatus(401);
    }
    if (roles.length && !roles.includes(user.role)) return res.sendStatus(403);
    if(!session.lastSeen||Date.now()-session.lastSeen.getTime()>300000){
      await Session.updateOne({_id:session._id},{$max:{lastSeen:new Date()}});
    }
    req.sessionStarted=session.started;
    req.sessionId = session.id;
    req.user = user;
    res.set('Cache-Control', 'no-store');
    next();
  } catch {
    res.sendStatus(503);
  }
};

async function endOtherSessions(req,res) {
  try {
    await Session.deleteMany({user:req.user._id,digest:{$ne:digest(req)}});
    res.sendStatus(204);
  } catch { res.sendStatus(503); }
}

module.exports = { Session, endOtherSessions, authorize, startSession, endSession };
