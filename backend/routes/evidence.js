const {notify}=require('../src/updates');
const {checkLocation,evidenceKey,screen}=require('../src/campaignChecks');
const express = require('express');
const multer = require('multer');
const {rateLimit} = require('express-rate-limit');
const {randomBytes,randomUUID} = require('node:crypto');
const {normalize,encrypt,decrypt,maxSize} = require('../src/privateFiles');
const {authorize} = require('../src/session');
const Campaign = require('../models/Campaign');
const Evidence = require('../models/CampaignEvidence');

const upload = multer({storage:multer.memoryStorage(),limits:{
  files:3,fields:8,parts:12,fileSize:maxSize+1,fieldSize:1600
}}).fields([{name:'photo',maxCount:1},{name:'documents',maxCount:2}]);

const context = (row,slot)=>['campaign',row.campaign,row.creator,row.revision,slot].join(':');
const safe = fn=>(req,res,next)=>fn(req,res).catch(next);
function evidenceRouter(demo,practiceKey) {
  const router=express.Router();
  const secret=process.env.VERIFICATION_KEY_HEX;
  const key=demo ? (practiceKey ?? randomBytes(32)) : /^[a-f0-9]{64}$/i.test(secret||'') ? Buffer.from(secret,'hex') : null;
  router.use((req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    if(!key) return res.sendStatus(503);
    next();
  });
  router.param('id',(req,res,next,id)=>/^[a-f0-9]{24}$/i.test(id)?next():res.sendStatus(404));
  router.post('/check/location',authorize('creator'),rateLimit({windowMs:60000,limit:40}),
    express.json({limit:'2kb'}),(req,res)=>{
      if(!['country','region','city','postal'].every(k=>typeof req.body?.[k]==='string' &&
        req.body[k].trim() && req.body[k].length<=80)) return res.sendStatus(400);
      res.json(checkLocation(req.body));
    });
  router.post('/:id',authorize('creator'),require('../src/operations').policy,rateLimit({windowMs:900000,limit:30}),
    (req,res,next)=>upload(req,res,error=>error?res.sendStatus(error.code==='LIMIT_FILE_SIZE'?413:400):next()),
    safe(async(req,res)=>{
      const fields={};
      for(const [name,max] of Object.entries({city:80,region:80,country:80,address:300,postal:20,beneficiary:120,relationship:100})){
        const value=req.body?.[name];
        if(typeof value!=='string'||!value.trim()||value.length>max) return res.sendStatus(400);
        fields[name]=value.trim();
      }
      const {city,region,...privateFields}=fields;
      if(![city,region].every(v=>/^[\p{L}\p{M} .’'-]+$/u.test(v)&&/\p{L}/u.test(v))) return res.sendStatus(400);
      const photo=req.files?.photo?.[0];
      const docs=req.files?.documents;
      if(req.body.consent!=='yes'||!photo?.mimetype.startsWith('image/')||!docs?.length) return res.sendStatus(400);
      const campaign=await Campaign.findOne({_id:req.params.id,creator:req.user.id,status:'pending'}).select('_id');
      if(!campaign) return res.sendStatus(404);
      const row={campaign:campaign._id,creator:req.user._id,revision:randomUUID(),
        expiresAt:new Date(Date.now()+7*86400000),location:city+', '+region,checks:{...checkLocation(fields),quality:[]},fingerprints:[],files:[]};
      row.details=encrypt(Buffer.from(JSON.stringify(privateFields)),key,context(row,'details'));
      for(const file of [photo,...docs]){
        if(file.size>maxSize) return res.sendStatus(413);
        let normalized;
        try { normalized=await normalize(file); } catch {return res.sendStatus(422);}
        if(normalized.warning)row.checks.quality.push("File "+(row.files.length+1)+" · "+normalized.warning);
        row.fingerprints.push(evidenceKey(key,normalized.bytes));
        row.files.push({type:normalized.type,contents:encrypt(normalized.bytes,key,context(row,row.files.length))});
      }
      try {
        const saved=await Campaign.db.transaction(async session=>{
          const owned=await Campaign.findOneAndUpdate({_id:campaign._id,creator:req.user.id,status:'pending'},
            {$set:{updatedAt:new Date()}},{session}).select('_id');
          if(!owned) return false;
          await Evidence.findOneAndUpdate({campaign:campaign._id,expiresAt:{$lte:new Date()}},
            {$set:row},{upsert:true,runValidators:true,session});
          return true;
        });
        if(!saved) return res.sendStatus(409);
        await Promise.all([notify(req,'owner','reviews'),notify(req,req.user.id,'reviews')]);
        res.sendStatus(201);
      } catch(error) {
        if(error.code===11000) return res.sendStatus(409);
        throw error;
      }
    }));
  const current=req=>({campaign:req.params.id,expiresAt:{$gt:new Date()}});
  router.get('/:id',authorize('admin'),safe(async(req,res)=>{
    const row=await Evidence.findOne(current(req)).select('+details +checks +fingerprints');
    if(!row) return res.sendStatus(404);
    const details=JSON.parse(decrypt(row.details,key,context(row,'details')).toString());
    await require('../src/operations').audit(req,'Campaign evidence',row.campaign,'Viewed beneficiary details',row.revision);
    res.json({...details,screening:await screen(row),location:row.location,revision:row.revision,files:row.files.map(f=>f.type)});
  }));
  router.get('/:id/:revision/:index',authorize('admin'),safe(async(req,res)=>{
    const {revision,index}=req.params;
    if(!/^[0-2]$/.test(index)) return res.sendStatus(404);
    const row=await Evidence.findOne({...current(req),revision}).select('+files.contents');
    const file=row?.files[Number(index)];
    if(!file) return res.sendStatus(404);
    await require('../src/operations').audit(req,'Campaign evidence',row.campaign,'Opened file '+(Number(index)+1),row.revision);
    res.attachment('evidence-'+index+'.'+file.type).type('application/octet-stream')
      .send(decrypt(file.contents,key,context(row,index)));
  }));
  return router;
}
module.exports={evidenceRouter};
