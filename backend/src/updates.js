const mongoose = require('mongoose');
const User = require('../models/User');
const schema = new mongoose.Schema({
  user: mongoose.Schema.Types.ObjectId,
  at: {type: Date, default: Date.now, expires: 86400},
  topic: String, mailed: Boolean
});
schema.index({user:1,at:-1});
const Signal = mongoose.model('InboxSignal',schema);
const clients = new Map();
const localSignals = new Set();
let timer;
function wake(id) {
  for(const stream of clients.get(String(id)) || []) stream.write('data: update\n\n');
}
// One shared query per process catches writes from other serverless instances.
let since;
async function poll(){
  const next=new Date();
  try{
    const rows=await Signal.find({user:{$in:[...clients.keys()]},at:{$gte:since,$lt:next}}).select('user').lean();
    const remote=rows.filter(row=>!localSignals.has(String(row._id)));
    new Set(remote.map(row=>String(row.user))).forEach(wake);
    since=next;
  }catch{ /* Clients also refresh their authorized inbox periodically. */ }
}
function stream(req,res){
  const id=req.user.id;
  const group=clients.get(id)||new Set();
  if(group.size>=6)return res.sendStatus(429);
  clients.set(id,group);
  group.add(res);
  res.set({'Content-Type':'text/event-stream','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no'});
  res.write('retry: 2000\n: connected\n\n');
  if(!timer){since=new Date();timer=setInterval(poll,4000);}
  const end=setTimeout(()=>res.end(),25000);
  res.on('close',()=>{
    clearTimeout(end);
    group.delete(res);
    if(!group.size)clients.delete(id);
    if(!clients.size){clearInterval(timer);timer=null;}
  });
}
const messages={
  'en-IN':['Review update','Contribution update','Support update','Sign in to CrowdFundIt to read your update. Manage optional emails in Profile.'],
  'hi-IN':['समीक्षा का अपडेट','योगदान का अपडेट','सहायता का अपडेट','अपडेट पढ़ने के लिए CrowdFundIt में साइन इन करें। ईमेल विकल्प प्रोफ़ाइल में बदलें।'],
  'te-IN':['సమీక్ష సమాచారం','విరాళం సమాచారం','సహాయ సమాచారం','వివరాలకు CrowdFundIt లో సైన్ ఇన్ చేయండి. ప్రొఫైల్‌లో ఈమెయిల్ ఎంపికలను మార్చండి.']
};
async function notify(req,user,topic){
  try{
    if(user==='owner'){
      const email=(await req.app.locals.owner())?.email;
      if(!email)return;
      user=(await User.findOne({role:'admin',email}).select('_id'))?._id;
    }
    if(!mongoose.isObjectIdOrHexString(user))return;
    wake(user);
    const event=new Signal({user,topic});
    if(clients.has(String(user))){
      const id=event.id;
      localSignals.add(id);
      setTimeout(()=>localSignals.delete(id),30000).unref();
    }
    await event.save();
    const {demo,providers}=req.app.locals;
    if(!demo)await require('./delivery').push(user).catch(()=>console.warn('Push delivery unavailable'));
    if(!topic||demo||!providers.updates)return;
    const recipient=await User.findOne({_id:user,inactive:{$ne:true},suspended:{$ne:true},
      emailVerifiedAt:{$ne:null},['profile.'+topic]:true}).select('email +profile').lean();
    if(!recipient?.email)return;
    if(await Signal.countDocuments({user,mailed:true,at:{$gt:new Date(Date.now()-3600000)}})>=10)return;
    const copy=messages[recipient.profile.language]||messages['en-IN'];
    const title=copy[['reviews','giving','support'].indexOf(topic)];
    await providers.updates(recipient.email,'CrowdFundIt · '+title,title+'\n\n'+copy[3]);
    await Signal.updateOne({_id:event._id},{$set:{mailed:true}});
  }catch{console.warn('Optional inbox update unavailable');}
}
module.exports={Signal,stream,notify};
