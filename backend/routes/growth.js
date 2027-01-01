const router=require('express').Router();
const mongoose=require('mongoose');
const {randomUUID}=require('node:crypto');
const Campaign=require('../models/Campaign');
const {authorize}=require('../src/session');
const {limit}=require('../src/security');
const Invite=mongoose.model('Invite',new mongoose.Schema({
  user:{type:String,unique:true},code:{type:String,unique:true},signups:{type:Number,default:0}
}));
const safe=fn=>(req,res,next)=>fn(req,res).catch(next);
const active={status:{$in:['active','completed','expired']}};
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
router.get('/sitemap.xml',safe(async(req,res)=>{
  const root=req.app.locals.origins[0];
  const campaigns=await Campaign.find(active,'_id').limit(49998).lean();
  const paths=['/','/explore',...campaigns.map(c=>'/campaign/'+c._id)];
  res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    paths.map(path=>'<url><loc>'+escape(root+path)+'</loc></url>').join('')+'</urlset>');
}));
router.get('/share/:id',safe(async(req,res)=>{
  if(!/^[a-f0-9]{24}$/.test(req.params.id))return res.sendStatus(404);
  const c=await Campaign.findOne({...active,_id:req.params.id},'title shortDescription description images').lean();
  if(!c)return res.sendStatus(404);
  const root=req.app.locals.origins[0],url=root+'/campaign/'+c._id;
  const image=root+(c.images?.[0]?.startsWith('data:image/')?'/api/campaigns/'+c._id+'/photo/0?size=card':'/icon-512.png');
  const title=escape(c.title)+' · CrowdFundIt',description=escape((c.shortDescription||c.description).slice(0,180));
  res.type('html').send('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+title+'</title>'+
    '<meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'">'+
    '<meta property="og:type" content="website"><meta property="og:url" content="'+root+'/api/share/'+c._id+'">'+
    '<meta property="og:image" content="'+image+'"><meta name="twitter:card" content="summary_large_image">'+
    '<link rel="canonical" href="'+url+'"><meta http-equiv="refresh" content="0;url='+url+'"></head>'+
    '<body><a href="'+url+'">'+title+'</a></body></html>');
}));
router.post('/referral',authorize('donor','creator'),limit('referral',60,20),safe(async(req,res)=>{
  const row=await Invite.findOneAndUpdate({user:req.user.id},{$setOnInsert:{code:randomUUID()}},{upsert:true,returnDocument:'after'});
  res.json({code:row.code,signups:row.signups});
}));
router.get('/invite/:code',limit('invite',120),safe(async(req,res)=>{
  if(!/^[a-f0-9-]{36}$/.test(req.params.code)||!await Invite.exists({code:req.params.code}))return res.sendStatus(404);
  res.cookie('invite',req.params.code,{httpOnly:true,sameSite:'lax',path:'/api',secure:process.env.NODE_ENV==='production',maxAge:86400000});
  res.redirect('/signup');
}));
async function credit(req,res){
  const code=req.headers.cookie?.match(/(?:^|; *)invite=([a-f0-9-]{36})(?:;|$)/)?.[1];
  if(!code)return;
  res.clearCookie('invite',{path:'/api'});
  await Invite.updateOne({code},{$inc:{signups:1}}).catch(()=>console.warn('Referral count unavailable'));
}
module.exports={router,credit,Invite};
