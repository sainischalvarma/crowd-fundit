const mongoose=require('mongoose');
const Incident=mongoose.model('ServiceIncident',new mongoose.Schema({
  bucket:{type:String,unique:true},area:String,status:Number,count:Number,
  last:{type:Date,expires:'14d'}
}));
function observe(req,res,next){
  const resource=req.path.split('/')[2];
  res.on('finish',()=>{
    if(res.statusCode<500)return;
    const area=['passkeys','identity','users','profile','campaigns','journal','community','verification','admin','support','delivery','assistant'].includes(resource)?resource:'other';
    const bucket=[Math.floor(Date.now()/3600000),area,res.statusCode].join('-');
    console.error('API incident',area,res.statusCode);
    if(mongoose.connection.readyState===1)Incident.updateOne({bucket},{$set:{area,status:res.statusCode,last:new Date()},$inc:{count:1}},
      {upsert:true}).catch(()=>console.warn('Incident storage unavailable'));
  });
  next();
}
module.exports={observe,Incident};
