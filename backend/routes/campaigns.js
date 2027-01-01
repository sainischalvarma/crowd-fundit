const {notify}=require('../src/updates');
const {textKeys,screen}=require('../src/campaignChecks');
const Evidence = require('../models/CampaignEvidence');
const Verification = require('../models/Verification');
const express = require('express');
const Donation = require('../models/Donation');
const Campaign = require('../models/Campaign');
const { authorize } = require('../src/session');
const manage = authorize('creator', 'admin');
function owned(req) {
  const filter = { _id: req.params.id };
  if (req.user.role !== 'admin') filter.creator = req.user.id;
  return filter;
}
const router = express.Router();
const {policy}=require('../src/operations');
// Keep gallery bytes out of list and dashboard responses. Only public campaigns
// serve anonymous requests. Unpublished media requires the owner or reviewer.
const imageData=/^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+={0,2})$/;
function gallery(row){
  const record=row.toObject();
  delete record.photoKeys;
  const link=(value,slot)=>value?.startsWith('data:image/')?
    '/api/campaigns/'+row.id+'/photo/'+slot:value;
  record.images=record.images?.map(link);
  record.image=link(record.image,'cover');
  return record;
}
async function normalizePhotos(images){
  if(!Array.isArray(images)||images.length>8)throw Error('Invalid gallery');
  const values=[];
  let size=0;
  for(const src of images){
    if(typeof src!=='string')throw Error('Invalid photo');
    if(/^https:\/\//.test(src)&&src.length<=1500){values.push(src);continue;}
    const match=imageData.exec(src);
    if(!match)throw Error('Invalid photo');
    const bytes=Buffer.from(match[2],'base64');
    size+=bytes.length;
    if(size>2*1024*1024)throw Error('Image total too large');
    const photo=require('sharp')(bytes,{limitInputPixels:16000000,failOn:'warning'});
    const meta=await photo.metadata();
    if(meta.format!==match[1]||meta.pages>1)throw Error('Invalid photo');
    const jpeg=await photo.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true})
      .flatten({background:'#ffffff'}).jpeg({quality:84}).toBuffer();
    values.push('data:image/jpeg;base64,'+jpeg.toString('base64'));
  }
  return values;
}
const published = { status: { $in: ['active', 'completed','expired'] } };
router.param('id', (req, res, next, value) => {
  if (!/^[a-f0-9]{24}$/i.test(value)) return res.sendStatus(400);
  next();
});

router.get('/:id/photo/:slot',async(req,res,next)=>{
  try{
    const {id,slot}=req.params;
    if(!/^(cover|[0-7])$/.test(slot))return res.sendStatus(404);
    const row=await Campaign.findById(id).select('status creator images image').lean();
    if(!row)return res.sendStatus(404);
    const send=async()=>{
      const src=slot==='cover'?row.image:row.images?.[Number(slot)];
      const match=imageData.exec(src||'');
      if(!match)return res.sendStatus(404);
      const bytes=Buffer.from(match[2],'base64');
      if(req.query.size==='card'&&published.status.$in.includes(row.status)){
        const thumb=await require('../src/thumbnails').thumbnail(bytes,req.app.locals.demo?{}:undefined);
        return res.set('Cache-Control','public, max-age=60, s-maxage=120').type('image/webp').send(thumb);
      }
      res.set('Cache-Control','private, no-store').type('image/'+match[1]).send(bytes);
    };
    if(published.status.$in.includes(row.status))return await send();
    return authorize('admin','creator')(req,res,()=>{
      if(req.user.role!=='admin'&&row.creator!==req.user.id)return res.sendStatus(404);
      send().catch(next);
    });
  }catch(error){next(error);}
});

router.get('/received', authorize('creator'), async (req, res) => {
  try {
    const ids = await Campaign.find({creator:req.user.id}).distinct('_id');
    const rows = await Donation.find({
      campaign:{$in:ids}, paymentMethod:req.app.locals.demo ? 'demo' : {$ne:'demo'}
    }).select('campaign amount createdAt anonymous donor message thanks').sort({createdAt:-1})
      .populate('donor','name').lean();
    const donors = new Map();
    for (const row of rows) {
      const key = String(row.donor?._id || row._id);
      donors.set(key, (donors.get(key) || 0) + 1);
    }
    res.json({
      unique: donors.size,
      repeat: [...donors.values()].filter(n=>n>1).length,
      rows: rows.map(({donor,anonymous,...row})=>({
        ...row, name: anonymous === false && donor ? donor.name : 'Anonymous'
      }))
    });
  } catch { res.sendStatus(500); }
});

router.post('/received/:id/thanks', authorize('creator'), async (req,res)=>{
  const text = req.body?.text;
  if (typeof text !== 'string' || !text.trim() || text.length > 300) return res.sendStatus(400);
  try {
    const ids = await Campaign.find({creator:req.user.id}).distinct('_id');
    const result = await Donation.findOneAndUpdate({_id:req.params.id,campaign:{$in:ids},thanks:{$exists:false}},
      {$set:{thanks:text.trim()}});
    if(result)await notify(req,result.donor,'giving');
    res.sendStatus(result ? 204 : 409);
  } catch { res.sendStatus(500); }
});

router.get('/mine', manage, async (req, res) => {
  try {
    const rows = await Campaign.find({ creator: req.user.id }).select('+reviews +revisions').sort({ createdAt: -1 });
    const active = await Evidence.find({creator:req.user._id,expiresAt:{$gt:new Date()}}).select('campaign expiresAt').lean();
    const deadlines = new Map(active.map(e=>[String(e.campaign),e.expiresAt]));
    res.json(rows.map(row => {
      const { reviews, ...campaign } = gallery(row);
      return { ...campaign, evidenceUntil:deadlines.get(row.id), note: reviews?.at(-1)?.note || '' };
    }));
  } catch {
    res.sendStatus(500);
  }
});

router.get('/queue', authorize('admin'), async (req, res) => {
  try {
    const ids=await Evidence.find({expiresAt:{$gt:new Date()}}).distinct('campaign');
    res.json(await withVerification(await Campaign.find({status:'pending',_id:{$in:ids}}).sort({createdAt:1}).limit(25)));
  } catch {
    res.sendStatus(500);
  }
});

router.post('/:id/review', authorize('admin'), async (req, res) => {
  const { decision, note = '' } = req.body || {};
  if (!['approve', 'reject'].includes(decision) || typeof note !== 'string' ||
      note.length > 500 || (decision === 'reject' && !note.trim())) return res.sendStatus(400);
  try {
    const filter = { _id: req.params.id, status: 'pending', creator: { $ne: req.user.id } };
    if (decision === 'approve') {
      filter.endDate = { $gt: new Date() };
      const candidate = await Campaign.findOne(filter).select('creator creatorName');
      if (!candidate || !(await withVerification([candidate]))[0].creatorVerified) return res.sendStatus(409);
      filter.creatorName = candidate.creatorName;
      filter.creator = candidate.creator;
    }
    const revision=req.body?.revision;
    if(typeof revision!=='string' || !revision) return res.sendStatus(409);
    const row = await Campaign.db.transaction(async session=>{
      const evidence=await Evidence.findOne({campaign:req.params.id,revision,expiresAt:{$gt:new Date()}})
        .select('location creator revision campaign +fingerprints +checks').session(session);
      if(!evidence || String(evidence.creator)===req.user.id) return null;
      const checks=await screen(evidence,session);
      if(decision==='approve' && (req.body.snapshot!==checks.snapshot ||
        (checks.attention && req.body.acknowledged!==true))) return null;
      const update=decision==='approve'
        ? {status:'active',location:evidence.location,evidenceReviewed:true}
        : {status:'rejected'};
      const updated=await Campaign.findOneAndUpdate({...filter,creator:String(evidence.creator)}, {
      $set: update,
      $push: { reviews: { reviewer: req.user._id, decision, flagged: checks.attention, note: note.trim(), at: new Date() } }
      }, { session,returnDocument:'after',runValidators:true });
      if(updated) await Evidence.deleteOne({_id:evidence._id,revision},{session});
      return updated;
    });
    if (!row) return res.sendStatus(409);
    await Promise.all([notify(req,row.creator,'reviews'),notify(req,req.user.id)]);
    res.json({ id: row.id, status: row.status });
  } catch {
    res.sendStatus(500);
  }
});

// Public responses disclose only the approval flag for the reviewed display name.
async function withVerification(campaigns) {
  const ids=campaigns.map(c=>c.creator).filter(id=>/^[a-f0-9]{24}$/i.test(id));
  const approvals=ids.length ? await Verification.find({creator:{$in:ids},status:'approved'})
    .select('creator displayName').lean() : [];
  const names=new Map(approvals.map(row=>[String(row.creator),row.displayName]));
  const published=new Set((await require('../models/User').find({_id:{$in:ids},role:'creator',
    inactive:{$ne:true},suspended:{$ne:true},'profile.publicPage':true}).distinct('_id')).map(String));
  return campaigns.map(row=>({...gallery(row),creatorPublic:published.has(row.creator),creatorVerified:names.has(row.creator) && names.get(row.creator)===row.creatorName}));
}

// Get all campaigns
router.get('/', async (req, res) => {
  try {
    const paged=req.query.page!==undefined;
    const page=Number(req.query.page||1);
    if(!Number.isSafeInteger(page)||page<1||page>10000)return res.sendStatus(400);
    // Replace inline photos in MongoDB before transferring the directory to Node.
    const compact=value=>({$cond:[{$eq:[{$substrCP:[{$ifNull:[value,'']},0,11]},'data:image/']},'data:image/',value]});
    const result=await Campaign.aggregate([
      {$match:published},{$sort:{featured:-1,createdAt:-1,_id:-1}},
      ...(paged?[{$skip:(page-1)*36},{$limit:37}]:[]),
      {$project:{photoKeys:0,titleKey:0,storyKey:0,reviews:0,revisions:0}},
      {$set:{images:{$map:{input:{$ifNull:['$images',[]]},as:'src',in:compact('$$src')}},image:compact('$image')}}
    ]);
    const campaigns=result.map(row=>Campaign.hydrate(row));
    const rows=await withVerification(paged?campaigns.slice(0,36):campaigns);
    res.json(paged?{rows,more:campaigns.length>36}:rows);
  } catch (error) {
    res.status(500).json({ error: 'Campaign request failed' });
  }
});

// Get campaign by ID
router.get('/:id', async (req, res) => {
  try {
    const campaign = await Campaign.findOne({ ...published, _id: req.params.id });
    if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
    res.json((await withVerification([campaign]))[0]);
  } catch (error) {
    res.status(500).json({ error: 'Campaign request failed' });
  }
});

// Create new campaign
router.post('/', authorize('creator'), policy, async (req, res) => {
  try {
    const { title, description, shortDescription, goal, category, endDate, image, images, tags, rewards } = req.body;
    if(!req.policy.categories.includes(category) || Date.parse(endDate)>Date.now()+req.policy.maxDays*86400000) return res.sendStatus(400);
    if (!Number.isSafeInteger(goal) || goal <= 0 || !(new Date(endDate) > new Date())) return res.sendStatus(400);
    if (![title, description, category].every(value => typeof value === 'string' && value.trim()) ||
        title.length > 160 || description.length > 20000 || category.length > 80) return res.sendStatus(400);
    const video=req.body.video||'';
    if(typeof video!=='string'||(video&&!/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}$/.test(video)))return res.sendStatus(400);
    const photos=await normalizePhotos(images??(image?[image]:[]));
    const photoKeys=photos.map(src=>require('node:crypto').createHash('sha256').update(src).digest('hex'));
    const campaign = new Campaign({ photoKeys,video,...textKeys({title,description}), status: 'pending', title: title.trim(), description, shortDescription, goal, goalAmount: goal,
      category, endDate, image:photos[0]?.startsWith('https:')?photos[0]:undefined, images:photos, tags, rewards, creator: req.user.id, creatorName: req.user.name });
    await campaign.save();
    await notify(req,req.user.id);
    const result=gallery(campaign);
    delete result.photoKeys;
    delete result.titleKey;
    delete result.storyKey;
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: 'Campaign request failed' });
  }
});

// Update campaign
router.put('/:id', manage, policy, async (req, res) => {
  try {
    const data = {};
    for (const field of ['title', 'description', 'shortDescription', 'category', 'image']) {
      if (typeof req.body?.[field] === 'string') data[field] = req.body[field];
    }
    if(data.category!==undefined && !req.policy.categories.includes(data.category)) return res.sendStatus(400);
    if (req.body?.endDate !== undefined) {
      if (typeof req.body.endDate !== 'string' || !(Date.parse(req.body.endDate)>Date.now())) return res.sendStatus(400);
      if(Date.parse(req.body.endDate)>Date.now()+req.policy.maxDays*86400000) return res.sendStatus(400);
      data.endDate = req.body.endDate;
    }
    if (!Object.keys(data).length) return res.sendStatus(400);
    Object.assign(data,textKeys(data));
    const filter = { ...owned(req), status:'rejected' };
    if (!data.endDate) filter.endDate = { $gt:new Date() };
    if (req.user.role === 'creator') data.creatorName = req.user.name;
    const prior=await Campaign.findOne(filter).select('title description endDate').lean();
    if(!prior)return res.sendStatus(404);
    if(data.description!==undefined&&(!data.description.trim()||data.description.length>20000))return res.sendStatus(400);
    if(data.title!==undefined&&(!data.title.trim()||data.title.length>160))return res.sendStatus(400);
    const campaign = await Campaign.findOneAndUpdate(filter, {
      $push:{revisions:{$each:[{title:prior.title,description:prior.description,endDate:prior.endDate,at:new Date()}],$slice:-10}},
      $set: { ...data, status: 'pending' } },
      { returnDocument: 'after', runValidators: true });
    if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
    await notify(req,campaign.creator);
    res.json(gallery(campaign));
  } catch (error) {
    res.status(400).json({ error: 'Campaign request failed' });
  }
});

// Delete campaign
router.delete('/:id', manage, async (req, res) => {
  try {
    const campaign = await Campaign.db.transaction(async session=>{
      const removed=await Campaign.findOneAndDelete({ ...owned(req), status: 'pending', backersCount: 0, 'reviews.0': { $exists: false } },{session});
      if(removed) await Evidence.deleteOne({campaign:removed._id},{session});
      return removed;
    });
    if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
    res.json({ message: 'Campaign deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Campaign request failed' });
  }
});

// A single conditional write keeps simultaneous demo contributions in sync.
router.post('/:id/donate', authorize('creator','donor'), policy, async (req, res) => {
  if (!req.app.locals.demo || req.policy.donationsPaused) return res.status(503).json({ error: 'Contributions are disabled' });
  const { amount, transactionId, anonymous = true, message = '' } = req.body || {};
  if (typeof anonymous !== 'boolean' || typeof message !== 'string' || message.length > 300) return res.sendStatus(400);
  if (typeof transactionId !== 'string' || !/^DEMO-[a-f0-9-]{36}$/i.test(transactionId)) {
    return res.sendStatus(400);
  }
  if (!Number.isSafeInteger(amount) || amount < req.policy.minimum || !/^[a-f0-9]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid campaign or whole-rupee amount' });
  }
  const goal = { $ifNull: ['$goalAmount', '$goal'] };
  const total = { $max: ['$currentAmount', '$raised', 0] };
  try {
    const campaign = await Campaign.db.transaction(async session => {
      const saved = await Campaign.findOneAndUpdate({
        _id: req.params.id,
        creator: { $ne: req.user.id },
        status: 'active',
        endDate: { $gt: new Date() },
        $expr: { $and: [
          { $lt: [total, goal] },
          { $lte: [total, Number.MAX_SAFE_INTEGER - amount] }
        ] }
      }, [
        { $set: {
          currentAmount: { $add: [total, amount] },
          backersCount: { $add: [{ $ifNull: ['$backersCount', 0] }, 1] }
        } },
        { $set: {
          raised: '$currentAmount',
          status: { $cond: [{ $gte: ['$currentAmount', goal] }, 'completed', 'active'] }
        } }
      ], { returnDocument: 'after', updatePipeline: true, session });
      if (!saved) return null;
      await Donation.create([{
        amount, transactionId, anonymous, message: message.trim(), campaign: saved._id, donor: req.user._id, paymentMethod: 'demo'
      }], { session });
      return saved;
    });
    if (!campaign) return res.status(409).json({ error: 'Campaign unavailable or closed' });
    await Promise.all([notify(req,campaign.creator,'giving'),notify(req,req.user.id,'giving')]);
    res.json(gallery(campaign));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Duplicate contribution' });
    res.status(500).json({ error: 'Unable to confirm contribution' });
  }
});

module.exports = router;
