const {notify}=require('../src/updates');
const express = require('express');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const { randomBytes, randomUUID, createHmac } = require('node:crypto');
const {normalize, encrypt, decrypt, maxSize} = require('../src/privateFiles');
const { authorize } = require('../src/session');
const Verification = require('../models/Verification');


const upload = multer({
  storage:multer.memoryStorage(),
  limits:{files:3, fileSize:maxSize+1, fields:1, fieldSize:32, parts:5}
}).array('documents',3);

function summary(row) {
  if(!row) return null;
  return {
    revision:row.revision, name:row.displayName, kind:row.kind, status:row.status,
    history:row.decisions.map(({at,status})=>({at,status})),
    submittedAt:row.submittedAt, expiresAt:row.expiresAt,
    documents:row.documents.map(({type,size,warning})=>({type,size,warning})),
    feedback:row.status==='rejected'?row.decisions.at(-1)?.note:undefined,
    reviewedAt:row.status==='pending'?undefined:row.decisions.at(-1)?.at
  };
}

function verificationRouter(demo,practiceKey) {
  const router=express.Router();
  const secret=process.env.VERIFICATION_KEY_HEX;
  const key=demo ? (practiceKey ?? randomBytes(32)) : /^[a-f0-9]{64}$/i.test(secret || '') ? Buffer.from(secret,'hex') : null;
  const creator=authorize('creator');
  const admin=authorize('admin');
  const limit=rateLimit({windowMs:15*60000,limit:10,standardHeaders:true,legacyHeaders:false});
  const safe=handler=>(req,res)=>Promise.resolve(handler(req,res)).catch(err=>res.sendStatus(err.code===11000?409:500));
  const current={status:'pending'};
  const pending=()=>({...current,expiresAt:{$gt:new Date()}});
  router.use((req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    if(!key) return res.status(503).json({error:'Private file storage is not configured.'});
    next();
  });
  router.get('/mine',creator,safe(async(req,res)=>{
    const row=await Verification.findOne({creator:req.user._id}).select('-documents.contents');
    res.json(row?.expiresAt<=new Date()?null:summary(row));
  }));
  router.post('/mine',creator,limit,(req,res,next)=>upload(req,res,error=>{
    if(error)return res.sendStatus(error.code==='LIMIT_FILE_SIZE'?413:400);
    next();
  }),safe(async(req,res)=>{
    const kind=req.body?.kind;
    if(!['identity','organization'].includes(kind) || !req.files?.length) return res.sendStatus(400);
    if(req.files.some(file=>file.size>maxSize))return res.sendStatus(413);
    const revision=randomUUID();
    const documents=[],fingerprints=[];
    try {
      for(const file of req.files) {
        const {type,bytes,warning}=await normalize(file);
        fingerprints.push(createHmac('sha256',key).update('creator-review-v1').update(bytes).digest('hex'));
        documents.push({type,warning,size:bytes.length,contents:encrypt(bytes,key,req.user.id+':'+revision+':'+documents.length)});
      }
    } catch {
      return res.status(422).json({error:'Choose readable JPEG, PNG or non-interactive PDF files of up to 12 pages.'});
    }
    const row=await Verification.findOneAndUpdate({
      creator:req.user._id, $or:[{status:'rejected'},{status:'pending',expiresAt:{$lte:new Date()}}]
    },{$set:{
      revision,kind,documents,fingerprints,status:'pending',displayName:req.user.name,
      submittedAt:new Date(),expiresAt:new Date(Date.now()+7*86400000)
    }},{upsert:true,runValidators:true,returnDocument:'after'});
    await Promise.all([notify(req,'owner','reviews'),notify(req,req.user.id,'reviews')]);
    res.status(201).json(summary(row));
  }));
  router.get('/queue',admin,safe(async(req,res)=>{
    const rows=await Verification.find(pending()).select('-documents.contents +fingerprints').sort({submittedAt:1}).limit(30);
    const matches=await Verification.find({...pending(),fingerprints:{$in:rows.flatMap(r=>r.fingerprints||[])}})
      .select('_id +fingerprints').lean();
    const seen=new Map();
    for(const match of matches) for(const item of match.fingerprints) seen.set(item,(seen.get(item)||0)+1);
    res.json(rows.map(row=>({...summary(row),creator:row.creator,duplicate:row.fingerprints?.some(f=>seen.get(f)>1)})));
  }));
  router.get('/:revision/files/:index',admin,safe(async(req,res)=>{
    if(!/^[0-2]$/.test(req.params.index))return res.sendStatus(404);
    const row=await Verification.findOne({...pending(),revision:req.params.revision}).select('+documents.contents');
    const file=row?.documents[Number(req.params.index)];
    if(!file?.contents)return res.sendStatus(404);
    const bytes=decrypt(file.contents,key,row.creator+':'+row.revision+':'+req.params.index);
    await require('../src/operations').audit(req,'Creator document',row.creator,'Opened document '+(Number(req.params.index)+1),row.revision);
    res.attachment('verification-'+(Number(req.params.index)+1)+'.'+file.type);
    res.type('application/octet-stream').send(bytes);
  }));
  router.post('/:revision/review',admin,safe(async(req,res)=>{
    const {decision,note=''}=req.body || {};
    if(!['approved','rejected'].includes(decision) || typeof note!=='string' ||
       note.length>500 || (decision==='rejected'&&!note.trim()))return res.sendStatus(400);
    const row=await Verification.findOneAndUpdate({
      ...pending(),revision:req.params.revision,creator:{$ne:req.user._id}
    },{
      $set:{status:decision,documents:[]},$unset:{expiresAt:1,fingerprints:1},
      $push:{decisions:{reviewer:req.user._id,at:new Date(),status:decision,note:note.trim(),revision:req.params.revision}}
    },{returnDocument:'after',runValidators:true});
    if (!row)return res.sendStatus(409);
    await Promise.all([notify(req,row.creator,'reviews'),notify(req,req.user.id)]);
    res.json(summary(row));
  }));
  return router;
}
module.exports = {verificationRouter};
