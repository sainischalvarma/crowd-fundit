const express = require('express');
const bcrypt = require('bcryptjs');
const Donation = require('../models/Donation');
const User = require('../models/User');
const router = express.Router();
const {limit,strong,consume,record}=require('../src/security');
router.post(['/login','/admin-login','/register'],limit('password',40,12));

const { authorize, startSession, endSession } = require('../src/session');

router.get('/me', authorize(), (req, res) => res.json(req.user));
router.post('/logout', endSession);
router.get('/', authorize('admin'), async (req, res) => {
  try {
    res.json(await User.find().select('-password'));
  } catch {
    res.sendStatus(500);
  }
});

router.post('/me/become-creator', authorize('donor'), async (req,res)=>{
  if (req.body?.confirm !== true) return res.sendStatus(400);
  try {
    const result = await User.updateOne({
      _id:req.user._id, role:'donor', suspended:{$ne:true}
    },{$set:{role:'creator'}});
    res.sendStatus(result.modifiedCount ? 204 : 409);
  } catch { res.sendStatus(503); }
});

router.post('/me/logout-others', authorize(), require('../src/session').endOtherSessions);

router.get('/me/donations', authorize(), async (req, res) => {
  try {
    const rows = await Donation.find({ donor: req.user._id, paymentMethod: req.app.locals.demo ? 'demo' : {$ne:'demo'} })
      .select('amount createdAt transactionId campaign thanks anonymous').sort({ createdAt: -1 })
      .populate('campaign', 'title category');
    res.json(rows);
  } catch {
    res.sendStatus(500);
  }
});

router.get('/:id', authorize(), async (req, res) => {
  if (req.user.role !== 'admin' && req.user.id !== req.params.id) return res.sendStatus(403);
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.sendStatus(404);
    res.json(user);
  } catch {
    res.sendStatus(400);
  }
});

function validCredentials(email, password) {
  return typeof email === 'string' && /^\S+@\S+\.\S+$/.test(email) &&
    typeof password === 'string' && password.length > 0 && Buffer.byteLength(password) <= 72;
}

router.post('/register', require('../src/operations').policy, async (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!validCredentials(email, password) || !strong(password) ||
      typeof name !== 'string' || !name.trim() || !['donor', 'creator'].includes(role)) {
    return res.sendStatus(400);
  }
  try {
    if ((await req.app.locals.owner())?.email === email.toLowerCase()) return res.sendStatus(409);
    const user = await User.create({ name: name.trim(), email: email.toLowerCase(),
      password: await bcrypt.hash(password, 12), role });
    await require('./growth').credit(req,res);
    res.status(201).json(await startSession(res, user, false));
  } catch (error) {
    res.sendStatus(error.code === 11000 ? 409 : 500);
  }
});

router.post('/admin-login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!validCredentials(email, password)) return res.sendStatus(400);
  try {
    const owner = await req.app.locals.owner();
    if (!owner) return res.sendStatus(503);
    if (email.toLowerCase() !== owner.email) return res.sendStatus(401);
    if (!await bcrypt.compare(password, owner.hash)) {
      const admin=await User.findOne({email:owner.email,role:'admin'});
      if(admin) await record(req,admin,'Password attempt failed');
      return res.sendStatus(401);
    }
    // Never promote an existing donor or creator, even with a matching address.
    const user = await User.findOneAndUpdate({ email: owner.email, role: 'admin' },
      { $setOnInsert: { name: 'Owner', password: owner.hash } },
      { upsert: true, returnDocument: 'after' }).select('+factor');
    if (user.suspended) return res.sendStatus(403);
    if(user.factor) {
      if(!req.body.code) return res.status(401).json({factorRequired:true});
      if(!await consume(req,user,req.body.code)) {
        await record(req,user,'Admin second factor rejected',true);
        return res.sendStatus(401);
      }
    }
    const recovery=user.factor && req.body.code.length===20;
    if(recovery) await record(req,user,'Admin recovery code used',true);
    res.json(await startSession(res,user,false,owner.hash,user.factor?'password and second factor':'owner password'));
  } catch (error) {
    res.sendStatus(error.code === 11000 ? 409 : 503);
  }
});

router.post('/login', async (req, res) => {
  const { email, password, remember } = req.body || {};
  if (!validCredentials(email, password)) return res.sendStatus(400);
  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (user?.role === 'admin' || !user?.password) return res.sendStatus(401);
    if (!await bcrypt.compare(password, user.password)) {
      await record(req,user,'Password attempt failed');
      return res.sendStatus(401);
    }
    if (user.suspended) return res.sendStatus(403);
    res.json(await startSession(res, user, remember === true));
  } catch {
    res.sendStatus(500);
  }
});

router.put('/:id', authorize(), async (req, res) => {
  if (req.user.role !== 'admin' && req.user.id !== req.params.id) return res.sendStatus(403);
  const fields = {};
  for (const key of ['name', 'bio']) {
    if (typeof req.body?.[key] === 'string') {
      const value=req.body[key].trim();
      if(key==='name'?(!value||value.length>80):value.length>1500) return res.sendStatus(400);
      fields[key]=value;
    }
  }
  if (!Object.keys(fields).length) return res.sendStatus(400);
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { $set: fields },
      { returnDocument: 'after', runValidators: true }).select('-password');
    if (!user) return res.sendStatus(404);
    res.json(user);
  } catch {
    res.sendStatus(400);
  }
});

module.exports = router;
