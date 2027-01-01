const express=require('express');
const mongoose=require('mongoose');
const multer=require('multer');
const {randomBytes}=require('node:crypto');
const sharp=require('sharp');
const Campaign=require('../models/Campaign');
const User=require('../models/User');
const {authorize}=require('../src/session');
const {policy,audit}=require('../src/operations');
const {limit}=require('../src/security');
const {notify}=require('../src/updates');
const {normalize,encrypt,decrypt}=require('../src/privateFiles');
const {textKeys}=require('../src/campaignChecks');
const id=mongoose.Schema.Types.ObjectId;
const kinds=['update','milestone','expense','outcome','extension','edit'];
const postSchema=new mongoose.Schema({
  campaign:{type:id,ref:'Campaign'},creator:id,kind:{type:String,enum:kinds},body:String,
  status:{type:String,enum:['pending','approved','rejected'],default:'pending'},
  amount:Number,date:Date,previous:String,note:String,reviewedAt:Date,
  expiresAt:{type:Date,expires:0},photo:{type:Buffer,select:false},hasPhoto:Boolean,proof:{type:Buffer,select:false},proofType:String
},{timestamps:true});
postSchema.index({campaign:1,status:1,reviewedAt:-1});
postSchema.index({status:1,createdAt:1});
postSchema.index({campaign:1,kind:1},{unique:true,partialFilterExpression:{status:'pending',kind:{$in:['extension','edit']}}});
const Post=mongoose.model('CampaignPost',postSchema);
const followSchema=new mongoose.Schema({user:id,campaign:id,since:{type:Date,default:Date.now}});
followSchema.index({user:1,campaign:1},{unique:true});
const Follow=mongoose.model('CampaignFollow',followSchema);
const Question=mongoose.model('CampaignQuestion',new mongoose.Schema({
  campaign:{type:id,index:true},creator:id,user:id,body:String,answer:String,
  thread:[{sender:String,text:String,at:{type:Date,default:Date.now}}]
},{timestamps:true}));
const blockSchema=new mongoose.Schema({owner:id,other:id});
blockSchema.index({owner:1,other:1},{unique:true});
const Block=mongoose.model('MessageBlock',blockSchema);
const blocked=(a,b)=>Block.exists({$or:[{owner:a,other:b},{owner:b,other:a}]});
const publicStatus=['active','completed','expired'];
const publicFields='kind body amount date reviewedAt hasPhoto campaign';
const safe=fn=>(req,res,next)=>fn(req,res).catch(e=>e.code===11000?res.sendStatus(409):next(e));
const text=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max;
const reader=multer({storage:multer.memoryStorage(),limits:{files:2,fields:5,fileSize:1500000,fieldSize:80000}})
  .fields([{name:'photo',maxCount:1},{name:'proof',maxCount:1}]);
const accessible=campaign=>Campaign.findOne({_id:campaign,status:{$in:publicStatus}});
const context=p=>'journal:'+p.campaign+':'+p._id;
function journal(demo,practiceKey){
  const router=express.Router();
  // Backfill pre-retention submissions before accessing private evidence.
  let upgraded;
  router.use(async(req,res,next)=>{
    try{
      upgraded??=Post.collection.updateMany({status:'pending',expiresAt:{$exists:false}},
        [{$set:{expiresAt:{$add:['$createdAt',604800000]}}}]).catch(e=>{upgraded=undefined;throw e;});
      await upgraded;
      next();
    }catch(error){next(error);}
  });
  const secret=process.env.VERIFICATION_KEY_HEX;
  const key=demo?(practiceKey||randomBytes(32)):/^[a-f0-9]{64}$/i.test(secret||'')?Buffer.from(secret,'hex'):null;
  router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
  router.param('id',(req,res,next,value)=>/^[a-f0-9]{24}$/.test(value)?next():res.sendStatus(404));
  router.get('/public/:id',safe(async(req,res)=>{
    const c=await accessible(req.params.id).select('reportedSpend currentAmount');
    if(!c)return res.sendStatus(404);
    const rows=await Post.find({campaign:c.id,status:'approved'}).select(publicFields).sort({reviewedAt:-1}).lean();
    res.json({rows,spent:c.reportedSpend||0,raised:c.currentAmount||0});
  }));
  router.get('/photo/:id',safe(async(req,res)=>{
    const row=await Post.findOne({_id:req.params.id,status:'approved',hasPhoto:true}).select('campaign +photo');
    if(!row||!await accessible(row.campaign))return res.sendStatus(404);
    res.type('image/jpeg').send(row.photo);
  }));
  router.use(authorize(),express.json({limit:'12kb'}));
  router.get('/queue',authorize('admin'),safe(async(req,res)=>{
    res.json(await Post.find({status:'pending',expiresAt:{$gt:new Date()}}).sort({createdAt:1}).limit(25)
      .populate('campaign','title status endDate currentAmount reportedSpend').lean());
  }));
  router.get('/review-photo/:id',authorize('admin'),safe(async(req,res)=>{
    const row=await Post.findOne({_id:req.params.id,status:'pending',expiresAt:{$gt:new Date()},hasPhoto:true}).select('_id +photo');
    if(!row)return res.sendStatus(404);
    res.type('image/jpeg').send(row.photo);
  }));
  router.get('/proof/:id',authorize('admin'),safe(async(req,res)=>{
    const row=await Post.findOne({_id:req.params.id,status:'pending',expiresAt:{$gt:new Date()}}).select('campaign proofType +proof');
    if(!row?.proof||!key)return res.sendStatus(404);
    res.attachment('proof.'+row.proofType).type('application/octet-stream').send(decrypt(row.proof,key,context(row)));
  }));
  router.get('/following',safe(async(req,res)=>{
    const ids=await Follow.find({user:req.user.id}).distinct('campaign');
    const rows=await Campaign.find({_id:{$in:ids},status:{$in:publicStatus}})
      .select('title status lastPostAt').sort({lastPostAt:-1,createdAt:-1}).lean();
    res.json(rows);
  }));
  router.get('/mine/:id',safe(async(req,res)=>{
    const c=await accessible(req.params.id).select('creator +revisions');
    if(!c)return res.sendStatus(404);
    const owner=c.creator===req.user.id;
    const [following,questions,history]=await Promise.all([
      Follow.exists({campaign:c.id,user:req.user.id}),
      Question.find({campaign:c.id,...(!owner&&{user:req.user.id})}).select('body answer thread createdAt user creator').sort({createdAt:-1}).lean(),
      owner?Post.find({campaign:c.id}).select('kind status body previous createdAt note date amount').sort({createdAt:-1}).lean():[]
    ]);
    const blocks=await Block.find({$or:[{owner:req.user._id},{other:req.user._id}]}).lean();
    const mine=new Set(blocks.filter(b=>String(b.owner)===req.user.id).map(b=>String(b.other)));
    const theirs=new Set(blocks.filter(b=>String(b.other)===req.user.id).map(b=>String(b.owner)));
    for(const q of questions){
      const peer=String(owner?q.user:q.creator);
      q.blocked=mine.has(peer);q.closed=theirs.has(peer);
      delete q.user;delete q.creator;
    }
    res.json({following:!!following,questions,history,...(owner&&{revisions:c.revisions})});
  }));
  router.post('/follow/:id',authorize('donor','creator'),policy,limit('follow',150,90),safe(async(req,res)=>{
    const c=await accessible(req.params.id);
    if(!c||c.creator===req.user.id||typeof req.body?.follow!=='boolean')return res.sendStatus(400);
    const filter={user:req.user._id,campaign:c._id};
    if(req.body.follow)await Follow.updateOne(filter,{$setOnInsert:{since:new Date()}},{upsert:true});
    else await Follow.deleteOne(filter);
    res.sendStatus(204);
  }));
  router.post('/ask/:id',authorize('donor','creator'),policy,limit('question',50,12),safe(async(req,res)=>{
    const c=await accessible(req.params.id);
    if(!c||c.creator===req.user.id||!text(req.body?.body,600))return res.sendStatus(400);
    if(await blocked(req.user.id,c.creator))return res.sendStatus(403);
    await Question.create({campaign:c.id,user:req.user.id,creator:c.creator,body:req.body.body.trim()});
    await notify(req,c.creator);
    res.status(201).json({submitted:true});
  }));
  router.post('/answer/:id',authorize('creator'),policy,limit('answer',100,60),safe(async(req,res)=>{
    if(!text(req.body?.body,1200))return res.sendStatus(400);
    const filter={_id:req.params.id,creator:req.user.id,answer:{$exists:false}};
    const question=await Question.findOne(filter);
    if(!question||!await accessible(question.campaign))return res.sendStatus(404);
    if(await blocked(req.user.id,question.user))return res.sendStatus(403);
    if(!(await Question.updateOne(filter,{$set:{answer:req.body.body.trim()}})).modifiedCount)return res.sendStatus(409);
    await notify(req,question.user);
    res.sendStatus(204);
  }));
  router.post('/thread/:id',authorize('creator','donor'),policy,limit('thread',140,55),safe(async(req,res)=>{
    const filter={_id:req.params.id,$or:[{creator:req.user.id},{user:req.user.id}]};
    const q=await Question.findOne(filter);
    if(!q||!await accessible(q.campaign))return res.sendStatus(404);
    const creator=String(q.creator)===req.user.id;
    const peer=creator?q.user:q.creator;
    if(typeof req.body?.block==='boolean'){
      const link={owner:req.user._id,other:peer};
      if(req.body.block)await Block.updateOne(link,{$setOnInsert:link},{upsert:true});
      else await Block.deleteOne(link);
      return res.status(204).end();
    }
    if(!q.answer||!text(req.body?.body,1200))return res.sendStatus(400);
    if(await blocked(req.user.id,peer))return res.sendStatus(403);
    const message={sender:creator?'creator':'supporter',text:req.body.body.trim()};
    const saved=await Question.updateOne({...filter,'thread.99':{$exists:false}},{$push:{thread:message}});
    if(!saved.modifiedCount)return res.sendStatus(409);
    await notify(req,peer);
    res.status(204).end();
  }));
  router.post('/submit/:id',authorize('creator'),policy,limit('journal',50,18),
    (req,res,next)=>reader(req,res,err=>err?res.sendStatus(err.code==='LIMIT_FILE_SIZE'?413:400):next()),
    safe(async(req,res)=>{
      const c=await accessible(req.params.id);
      if(!c||c.creator!==req.user.id)return res.sendStatus(404);
      const {kind,body,date,amount}=req.body||{};
      if(!kinds.includes(kind)||!text(body,kind==='edit'?20000:2500))return res.sendStatus(400);
      const row=new Post({expiresAt:new Date(Date.now()+7*86400000),campaign:c.id,creator:req.user.id,kind,body:body.trim()});
      if(kind==='outcome'&&c.status==='active')return res.sendStatus(409);
      if(kind==='extension'||kind==='milestone'){
        if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date))return res.sendStatus(400);
        const when=new Date(date+'T23:59:59.999Z');
        if(!Number.isFinite(+when)||when.toISOString().slice(0,10)!==date)return res.sendStatus(400);
        if(kind==='extension'){
          if(c.status!=='active'||c.endDate<=new Date()||when<=c.endDate||
              +when>Date.now()+req.policy.maxDays*86400000)return res.sendStatus(400);
          row.previous=c.endDate.toISOString();
        }
        row.date=when;
      }
      if(kind==='edit'){
        if(c.status!=='active'||c.description===row.body)return res.sendStatus(409);
        row.previous=c.description;
      }
      const photo=req.files?.photo?.[0],proof=req.files?.proof?.[0];
      if(kind==='expense'){
        if(!proof||!Number.isSafeInteger(Number(amount))||Number(amount)<=0||
          Number(amount)>(c.currentAmount||0)-(c.reportedSpend||0))return res.sendStatus(400);
        row.amount=Number(amount);
      }
      try{
        if(photo){
          const image=await normalize(photo);
          if(image.type!=='jpg')return res.sendStatus(422);
          row.photo=await sharp(image.bytes).resize({width:1280,withoutEnlargement:true}).jpeg({quality:82}).toBuffer();
          row.hasPhoto=true;
        }
        if(proof){
          if(!key)return res.sendStatus(503);
          const file=await normalize(proof);
          row.proof=encrypt(file.bytes,key,context(row));
          row.proofType=file.type;
        }
      }catch{return res.sendStatus(422);}
      await row.save();
      await notify(req,'owner','reviews');
      res.status(201).json({submitted:true});
    }));
  router.post('/decide/:id',authorize('admin'),safe(async(req,res)=>{
    const {decision,note=''}=req.body||{};
    if(!['approved','rejected'].includes(decision)||typeof note!=='string'||note.length>500||
      (decision==='rejected'&&!note.trim()))return res.sendStatus(400);
    const row=await mongoose.connection.transaction(async session=>{
      const post=await Post.findOne({_id:req.params.id,status:'pending',expiresAt:{$gt:new Date()}}).session(session);
      if(!post)return null;
      if(decision==='approved'&&post.proofType&&req.body.reviewedProof!==true)return null;
      if(decision==='approved'){
        const c=await accessible(post.campaign).session(session);
        if(!c||c.creator!==String(post.creator)||!await User.exists({_id:post.creator,role:'creator',suspended:{$ne:true},inactive:{$ne:true}}).session(session))return null;
        if(post.kind==='extension'){
          if(c.status!=='active'||c.endDate<=new Date()||c.endDate.toISOString()!==post.previous||post.date<=new Date())return null;
          c.endDate=post.date;
        }
        if(post.kind==='edit'){
          if(c.status!=='active'||c.description!==post.previous)return null;
          c.description=post.body;
          c.set(textKeys({description:post.body}));
        }
        if(post.kind==='expense'){
          if(post.amount>c.currentAmount-(c.reportedSpend||0))return null;
          c.reportedSpend=(c.reportedSpend||0)+post.amount;
        }
        c.lastPostAt=new Date();
        await c.save({session});
      }
      const unset={proof:1,expiresAt:1};
      if(decision==='rejected')Object.assign(unset,{photo:1,hasPhoto:1});
      await Post.updateOne({_id:post.id},{$set:{status:decision,note:note.trim(),reviewedAt:new Date()},$unset:unset},{session});
      await audit(req,'Campaign',String(post.campaign),post.kind+' '+decision,note.trim(),session);
      return post;
    });
    if(!row)return res.sendStatus(409);
    await Promise.all([notify(req,row.creator,'reviews'),notify(req,req.user.id)]);
    if(decision==='approved'){
      // Bound real-time fanout. Larger audiences also refresh from their follow list.
      const followers=await Follow.find({campaign:row.campaign}).select('user').limit(100).lean().catch(()=>[]);
      await Promise.all(followers.map(f=>notify(req,f.user)));
    }
    res.sendStatus(204);
  }));
  return router;
}
module.exports={journal,Follow,Post,Question};
