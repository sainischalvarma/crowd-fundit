const mongoose=require('mongoose');
const router=require('express').Router();
const Campaign=require('../models/Campaign');
const Donation=require('../models/Donation');
const {authorize}=require('../src/session');
const {policy,audit,Ticket}=require('../src/operations');
const {limit}=require('../src/security');
const id=mongoose.Schema.Types.ObjectId;
const schema=new mongoose.Schema({
  user:id,campaign:id,kind:String,body:String,status:String,reported:Boolean
},{timestamps:true});
schema.index({campaign:1,status:1,createdAt:-1});
schema.index({user:1,campaign:1,kind:1},{unique:true,partialFilterExpression:{kind:'cheer'}});
schema.index({user:1,campaign:1,status:1},{unique:true,partialFilterExpression:{status:'pending'}});
const Entry=mongoose.model('CommunityEntry',schema);
const Case=mongoose.model('RiskReview',new mongoose.Schema({
  campaign:{type:id,unique:true},state:String,note:String,signals:String
},{timestamps:true}));
const safe=fn=>(req,res,next)=>fn(req,res).catch(e=>e.code===11000?res.sendStatus(409):next(e));
const admin=authorize('admin');
const visible=campaign=>Campaign.exists({_id:campaign,status:{$in:['active','completed','expired']}});
router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
router.param('id',(req,res,next,v)=>/^[a-f0-9]{24}$/.test(v)?next():res.sendStatus(404));
router.get('/wall/:id',safe(async(req,res)=>{
  const campaign=req.params.id;
  if(!await visible(campaign))return res.sendStatus(404);
  const [count,posts]=await Promise.all([
    Entry.countDocuments({campaign,kind:'cheer'}),
    Entry.find({campaign,status:'approved'},'body createdAt').sort({createdAt:-1}).limit(30)
  ]);
  res.json({count,posts});
}));
router.use(authorize());
router.post('/wall/:id',authorize('creator','donor'),policy,limit('community',80,15),safe(async(req,res)=>{
  const campaign=req.params.id,user=req.user.id;
  if(!await visible(campaign))return res.sendStatus(404);
  const {body,kind}=req.body||{};
  if(kind==='cheer'){
    await Entry.updateOne({campaign,user,kind},{$setOnInsert:{status:'reaction'}},{upsert:true});
  }else if(kind==='remove'){
    await Entry.deleteOne({campaign,user,kind:'cheer'});
  }else if(kind==='message'&&typeof body==='string'&&body.trim()&&body.length<=400){
    await Entry.create({user,campaign,kind,body:body.trim(),status:'pending'});
  }else return res.sendStatus(400);
  res.status(204).end();
}));
router.post('/report/:id',authorize('creator','donor'),limit('wall-report',60,10),safe(async(req,res)=>{
  const entry=await Entry.findOne({_id:req.params.id,status:'approved'});
  if(!entry||!await visible(entry.campaign))return res.sendStatus(404);
  const subject='Community message '+entry.id;
  const filter={requester:req.user._id,campaign:entry.campaign,subject};
  if(await Ticket.exists({...filter,status:{$ne:'Resolved'}}))return res.sendStatus(409);
  await Ticket.create({...filter,messages:[{owner:false,text:'Please review this public message: '+entry.body}]});
  await Entry.updateOne({_id:entry.id,status:'approved'},{$set:{reported:true}});
  await require('../src/updates').notify(req,'owner');
  res.status(204).end();
}));
router.get('/queue',admin,safe(async(req,res)=>{
  res.json(await Entry.find({$or:[{status:'pending'},{status:'approved',reported:true}]},'campaign body createdAt reported').populate({path:'campaign',model:Campaign,select:'title'}).sort({createdAt:1}).limit(50));
}));
router.post('/moderate/:id',admin,safe(async(req,res)=>{
  const status=req.body?.status;
  if(!['approved','rejected'].includes(status))return res.sendStatus(400);
  const changed=await mongoose.connection.transaction(async session=>{
    const entry=await Entry.findOneAndUpdate({_id:req.params.id,$or:[{status:'pending'},{status:'approved',reported:true}]},{status,reported:false},{session});
    if(!entry)return false;
    await audit(req,'Community',entry.id,status,'',session);
    return true;
  });
  res.status(changed?204:409).end();
}));

async function risks(){
  const [campaigns,reports,cases]=await Promise.all([
    Campaign.find({status:{$in:['active','pending','paused','completed','expired']}},
      'title description creator currentAmount raised reportedSpend +titleKey +storyKey').lean(),
    Ticket.aggregate([{$match:{campaign:{$ne:null},status:{$ne:'Resolved'}}},
      {$group:{_id:'$campaign',n:{$sum:1},last:{$max:'$updatedAt'}}}]),
    Case.find().lean()
  ]);
  const groups=new Map();
  for(const c of campaigns)for(const key of [c.titleKey,c.storyKey]){
    if(key)groups.set(key,(groups.get(key)||new Set()).add(c.creator));
  }
  const reportMap=new Map(reports.map(r=>[String(r._id),r]));
  const reviewMap=new Map(cases.map(r=>[String(r.campaign),r]));
  return campaigns.flatMap(c=>{
    const id=String(c._id),report=reportMap.get(id),review=reviewMap.get(id);
    const reasons=[];
    let score=0;
    if(/guaranteed (?:return|profit)|double your money|wire (?:me|funds)|send (?:crypto|bitcoin)|pay (?:me )?directly/i.test(c.title+' '+c.description)){
      reasons.push('Review financial promises or external payment instructions');score+=35;
    }
    if(report){reasons.push(report.n+' open reports');score+=Math.min(60,30*report.n);}
    if(groups.get(c.storyKey)?.size>1){reasons.push('Same story across creators');score+=40;}
    if(groups.get(c.titleKey)?.size>1){reasons.push('Same title across creators');score+=10;}
    if(c.reportedSpend>Math.max(c.currentAmount,c.raised)){reasons.push('Reported spending exceeds funding');score+=50;}
    if(!score)return [];
    const signals=JSON.stringify([reasons,report?.last]);
    return [{id,title:c.title,score:Math.min(100,score),reasons,signals,
      state:review?.signals===signals?review.state:'New',note:review?.note||''}];
  }).sort((a,b)=>Number(a.state==='Reviewed')-Number(b.state==='Reviewed')||b.score-a.score);
}
router.get('/risks',admin,safe(async(req,res)=>res.json(await risks())));
router.post('/risks/:id',admin,limit('triage',120,60),safe(async(req,res)=>{
  const {note,state,signals}=req.body||{},campaign=req.params.id;
  if(typeof note!=='string'||!note.trim()||note.length>500||!['Investigating','Reviewed'].includes(state))return res.sendStatus(400);
  const row=(await risks()).find(c=>c.id===campaign);
  if(!row||row.signals!==signals)return res.sendStatus(409);
  await mongoose.connection.transaction(async session=>{
    await Case.updateOne({campaign},{note:note.trim(),state,signals},{upsert:true,session});
    await audit(req,'Campaign',campaign,'Risk '+state,note.trim(),session);
  });
  res.status(204).end();
}));

router.get('/insights',authorize('admin','creator'),safe(async(req,res)=>{
  const days=Number(req.query.days);
  if(![7,30,90].includes(days))return res.sendStatus(400);
  const day=86400000,now=new Date(),today=Date.parse(now.toISOString().slice(0,10));
  const start=today-(days-1)*day;
  const rows=await Campaign.find(req.user.role==='admin'?{}:{creator:req.user.id},'title status').lean();
  const ids=rows.map(c=>c._id);
  const [gifts,activity]=await Promise.all([
    Donation.aggregate([{$match:{campaign:{$in:ids},paymentMethod:req.app.locals.demo?'demo':{$ne:'demo'},
      createdAt:{$gte:new Date(start-days*day),$lte:now}}},
      {$group:{_id:{id:'$campaign',date:{$dateToString:{format:'%Y-%m-%d',date:'$createdAt'}}},
        total:{$sum:'$amount'},n:{$sum:1}}}]),
    Entry.aggregate([{$match:{campaign:{$in:ids},createdAt:{$gte:new Date(start)},status:{$in:['reaction','approved']}}},
      {$group:{_id:'$campaign',n:{$sum:1}}}])
  ]);
  const daily=Array(days).fill(0);
  const byId=new Map(rows.map(c=>[String(c._id),{...c,total:0,previous:0,count:0,activity:0}]));
  for(const g of gifts){
    const row=byId.get(String(g._id.id)),i=(Date.parse(g._id.date)-start)/day;
    if(i<0)row.previous+=g.total;
    else{row.total+=g.total;row.count+=g.n;daily[i]+=g.total;}
  }
  for(const a of activity)byId.get(String(a._id)).activity=a.n;
  res.json({demo:req.app.locals.demo,start,daily,rows:[...byId.values()].sort((a,b)=>b.total-a.total)});
}));
module.exports={router,Entry};
