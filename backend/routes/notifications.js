const {notify}=require('../src/updates');
const router = require('express').Router();
const { authorize } = require('../src/session');
const User = require('../models/User');
const Campaign = require('../models/Campaign');
const Donation = require('../models/Donation');
const Evidence = require('../models/CampaignEvidence');
const Verification = require('../models/Verification');

router.use(authorize());
router.get('/stream',require('../src/updates').stream);
const limit = 50;
const latest = query => query.sort({createdAt:-1}).limit(limit).lean();
const rupees = n => '₹'+n.toLocaleString('en-IN');
const workspace = (role,tab)=>'/'+role+'-dashboard?tab='+tab;

// Derive events from authorized source records. A read receipt never stores message contents.
async function events(req) {
  const {id,role} = req.user;
  const result = new Map();
  function add(key,at,category,title,body,to) {
    if(at) result.set(key,{id:key,at,category,title,body,to});
  }
  const owner=role==='admin';
  const {Post,Question,Follow}=require('./journal');
  if(owner){
    const queue=await latest(Post.find({status:'pending'}).select('kind createdAt'));
    for(const p of queue)add('pending-post-'+p._id,p.createdAt,'Reviews','Campaign update awaiting review',p.kind,workspace('admin','review'));
  }else{
    const [followed,decisions,questions]=await Promise.all([
      Follow.find({user:id}).lean(),
      Post.find({creator:id,status:{$ne:'pending'}}).select('kind status reviewedAt campaign').sort({reviewedAt:-1}).limit(30).lean(),
      Question.find({$or:[{creator:id,answer:{$exists:false}},{user:id,answer:{$exists:true}}]}).select('campaign updatedAt answer').sort({updatedAt:-1}).limit(30).lean()
    ]);
    const conversations=await Question.find({$or:[{creator:id},{user:id}],'thread.0':{$exists:true}})
      .select('campaign creator updatedAt thread').slice('thread',-1).sort({updatedAt:-1}).limit(30).lean();
    for(const q of conversations){
      const last=q.thread[0];
      if((String(q.creator)===id)!==(last.sender==='creator'))
        add('thread-'+last._id,q.updatedAt,'Fundraising','New private message','View the campaign conversation.','/campaign/'+q.campaign+'#journal');
    }
    const since=new Map(followed.map(f=>[String(f.campaign),f.since]));
    const updates=followed.length?await Post.find({status:'approved',campaign:{$in:followed.map(f=>f.campaign)}})
      .select('kind reviewedAt campaign').sort({reviewedAt:-1}).limit(50).lean():[];
    const ids=[...updates,...decisions,...questions].map(p=>p.campaign);
    const names=new Map((ids.length?await Campaign.find({_id:{$in:ids},status:{$in:['active','completed','expired']}}).select('title').lean():[])
      .map(c=>[String(c._id),c.title]));
    for(const p of [...updates,...decisions,...questions]){
      const name=names.get(String(p.campaign));
      if(!name||conversations.some(q=>String(q._id)===String(p._id)))continue;
      if(p.kind&&!p.status&&p.reviewedAt<since.get(String(p.campaign)))continue;
      const title=p.status?'Campaign '+p.kind+' '+p.status:p.kind?'New '+p.kind+' on a followed campaign':p.answer?'Creator replied':'New supporter question';
      add('post-'+p._id,p.reviewedAt||p.updatedAt,p.status?'Reviews':'Fundraising',title,name,'/campaign/'+p.campaign+'#journal');
    }
  }
  const cases=await require('../src/operations').Ticket.find(owner?{}:{requester:id})
    .sort({updatedAt:-1}).limit(20).slice('messages',-1).lean();
  for(const ticket of cases){
    const last=ticket.messages.at(-1);
    if(last && last.owner!==owner) add('case-'+last._id,last.at,'Account',
      owner?(ticket.campaign?'Campaign reported':'Support request'):'Support replied',
      ticket.subject,owner?workspace('admin',ticket.campaign?'reports':'support'):'/support');
  }
  const alerts = await require('../src/security').Activity.find({user:id,alert:true}).sort({at:-1}).limit(10);
  for(const row of alerts) add('security-'+row.id,row.at,'Account',row.action,row.device,'/security');
  const now = new Date();
  const current = {expiresAt:{$gt:now}};
  const method = req.app.locals.demo ? 'demo' : {$ne:'demo'};
  if(role==='admin'){
    const [queue,checks] = await Promise.all([
      latest(Evidence.find(current).select('campaign revision createdAt')),
      Verification.find({...current,status:'pending'}).select('submittedAt revision')
        .sort({submittedAt:-1}).limit(limit).lean()
    ]);
    const titles = await Campaign.find({_id:{$in:queue.map(r=>r.campaign)},status:'pending'}).select('title').lean();
    const names = new Map(titles.map(c=>[String(c._id),c.title]));
    for(const e of queue){
      const title = names.get(String(e.campaign));
      if(title) add('evidence-'+e.revision,e.createdAt,'Reviews','Campaign ready for review',title,workspace(role,'review'));
    }
    for(const v of checks) add('identity-'+v.revision,v.submittedAt,'Reviews','Creator review requested',
      'Check the submitted documents in the private review queue.',workspace(role,'verification'));
  } else {
    const history = workspace('donor','donations');
    const gifts = await Donation.find({donor:id,paymentMethod:method})
      .select('amount createdAt updatedAt campaign thanks').populate('campaign','title status updatedAt')
      .sort({updatedAt:-1}).limit(limit).lean();
    for(const gift of gifts){
      const campaign=gift.campaign;
      const title=campaign?.title || 'Unavailable campaign';
      add('given-'+gift._id,gift.createdAt,'Giving','Contribution recorded',rupees(gift.amount)+' · '+title,history);
      if(gift.thanks) add('thanks-'+gift._id,gift.updatedAt,'Giving','Thank-you from '+title,gift.thanks,history);
      if(campaign?.status==='completed') add('funded-'+campaign._id,campaign.updatedAt,'Giving',
        'Funding goal reached',title,'/campaign/'+campaign._id);
    }
    if(role==='creator'){
      const [campaigns,verification] = await Promise.all([
        Campaign.find({creator:id}).select('title status createdAt updatedAt +reviews').lean(),
        Verification.findOne({creator:id}).select('status submittedAt revision decisions').lean()
      ]);
      const names = new Map(campaigns.map(c=>[String(c._id),c.title]));
      const [incoming,evidence] = await Promise.all([
        latest(Donation.find({campaign:{$in:campaigns.map(c=>c._id)},paymentMethod:method}).select('createdAt amount campaign')),
        Evidence.find({...current,creator:id}).select('campaign createdAt revision').lean()
      ]);
      for(const gift of incoming) add('received-'+gift._id,gift.createdAt,'Fundraising','New contribution',
        rupees(gift.amount)+' · '+names.get(String(gift.campaign)),workspace(role,'donors'));
      const uploaded=new Map(evidence.map(e=>[String(e.campaign),e]));
      for(const c of campaigns){
        const to=workspace(role,'campaigns');
        if(c.status==='pending'){
          const file=uploaded.get(String(c._id));
          if(file) add('submitted-'+file.revision,file.createdAt,'Reviews','Campaign submitted',c.title,to);
          else add('missing-'+c._id+'-'+c.updatedAt.getTime(),c.updatedAt,'Reviews','Campaign evidence required',c.title,to);
        }
        for(const review of c.reviews || []) add('review-'+review._id,review.at,'Reviews',
          ({approve:'Campaign published',pause:'Campaign paused',resume:'Campaign resumed',feature:'Campaign featured',unfeature:'Campaign removed from spotlight'})[review.decision]||'Campaign changes requested',c.title,to);
        if(c.status==='completed') add('goal-'+c._id,c.updatedAt,'Fundraising','Your campaign reached its goal',c.title,to);
      }
      if(verification?.status==='pending') add('pending-'+verification.revision,verification.submittedAt,
        'Reviews','Documents submitted','Your creator documents are awaiting review.',workspace(role,'verification'));
      for(const decision of verification?.decisions || []) add('decision-'+decision._id,decision.at,'Reviews',
        decision.status==='approved'?'Creator documents approved':'Document changes requested',
        'Open verification for the decision details.',workspace(role,'verification'));
    }
    const account=await User.findById(id).select('_id +moderation').lean();
    for(const entry of account?.moderation || []) add('access-'+entry._id,entry.at,'Account',
      'Account access changed',entry.action,'/profile');
  }
  return [...result.values()].sort((a,b)=>b.at-a.at || a.id.localeCompare(b.id)).slice(0,limit);
}

router.get('/',async(req,res,next)=>{
  try {
    const [rows,account]=await Promise.all([events(req),User.findById(req.user.id).select('_id +readEvents').lean()]);
    const read=new Set(account?.readEvents);
    res.json(rows.map(row=>({...row,read:read.has(row.id)})));
  } catch(error){next(error);}
});
router.post('/read',async(req,res,next)=>{
  const {ids,read}=req.body || {};
  if(typeof read!=='boolean'||!Array.isArray(ids)||!ids.length||ids.length>limit||
    ids.some(id=>typeof id!=='string'||id.length>100)) return res.sendStatus(400);
  try {
    const valid=new Set((await events(req)).map(e=>e.id));
    if(ids.some(id=>!valid.has(id))) return res.sendStatus(409);
    const keep={$filter:{input:{$ifNull:['$readEvents',[]]},as:'key',cond:{$not:[{$in:['$$key',ids]}]}}};
    const update=read?{$concatArrays:[keep,[...new Set(ids)]]}:keep;
    await User.updateOne({_id:req.user.id},[{$set:{readEvents:{$slice:[update,-500]}}}],{updatePipeline:true,timestamps:false});
    await notify(req,req.user.id);
    res.sendStatus(204);
  } catch(error){next(error);}
});
module.exports=router;
