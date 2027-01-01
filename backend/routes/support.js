const {notify}=require('../src/updates');
const router=require('express').Router();
const mongoose=require('mongoose');
const {authorize}=require('../src/session');
const {limit}=require('../src/security');
const {Ticket,audit}=require('../src/operations');
const Campaign=require('../models/Campaign');
const safe=fn=>(req,res,next)=>fn(req,res).catch(next);
const text=(value,max)=>typeof value==='string' && value.trim() && value.length<=max;
const valid=id=>typeof id==='string' && /^[a-f0-9]{24}$/.test(id);
const owner=req=>req.user.role==='admin';
const scope=req=>owner(req)?{}:{requester:req.user._id};
router.use(authorize());
router.get('/',safe(async(req,res)=>{
  const filter=scope(req);
  if(owner(req)) {
    if(req.query.kind==='reports') filter.campaign={$exists:true};
    if(req.query.kind==='support') filter.campaign={$exists:false};
  }
  if(['Open','Investigating','Resolved'].includes(req.query.status)) filter.status=req.query.status;
  const page=Number(req.query.page || 0);
  if(!Number.isSafeInteger(page)||page<0||page>100000) return res.sendStatus(400);
  const rows=await Ticket.find(filter).sort({updatedAt:-1,_id:-1}).skip(page*15).limit(16)
    .populate({path:'campaign',model:Campaign,select:'title status'}).lean();
  res.json({rows:rows.slice(0,15),more:rows.length>15});
}));
router.post('/',limit('tickets',40,8),safe(async(req,res)=>{
  const {subject,message,campaign}=req.body || {};
  if(owner(req)) return res.sendStatus(403);
  if(!text(subject,100)||!text(message,1200)) return res.sendStatus(400);
  if(campaign!==undefined){
    if(!valid(campaign)||!await Campaign.exists({_id:campaign,status:{$in:['active','completed','expired']}}))
      return res.sendStatus(404);
    if(await Ticket.exists({requester:req.user._id,campaign,status:{$ne:'Resolved'}})) return res.sendStatus(409);
  }
  const row=await Ticket.create({requester:req.user._id,campaign,subject:subject.trim(),
    priority:campaign?'High':'Normal',messages:[{owner:false,text:message.trim()}]});
  await notify(req,'owner','support');
  res.status(201).json({id:row.id});
}));
router.post('/:id',limit('replies',100,50),safe(async(req,res)=>{
  const {message,status,priority,version}=req.body || {};
  const admin=owner(req);
  if(!valid(req.params.id)||!Number.isSafeInteger(version)||!text(message,1200)) return res.sendStatus(400);
  if(admin && (!['Open','Investigating','Resolved'].includes(status)||!['Normal','High','Urgent'].includes(priority)))
    return res.sendStatus(400);
  const changed=await mongoose.connection.transaction(async session=>{
    const row=await Ticket.findOneAndUpdate({_id:req.params.id,...scope(req),__v:version,'messages.99':{$exists:false}},
      {$push:{messages:{owner:admin,text:message.trim()}},$inc:{__v:1},
        $set:admin?{priority,status}:{status:'Open'}},{session});
    if(!row) return false;
    if(admin) await audit(req,row.campaign?'Report':'Support',row.id,'Replied · '+status,priority,session);
    return row;
  });
  if(changed)await Promise.all([notify(req,admin?changed.requester:'owner','support'),notify(req,req.user.id)]);
  res.sendStatus(changed?204:409);
}));
module.exports=router;
