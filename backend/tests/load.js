// Deliberately bound to a fresh loopback server. No target URL or credentials accepted.
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const {MongoMemoryReplSet}=require('mongodb-memory-server-core');
const {createApp}=require('../src/app');
const Campaign=require('../models/Campaign');
async function main(){
  const repl=await MongoMemoryReplSet.create({replSet:{count:1}});
  let server;
  try{
    await mongoose.connect(repl.getUri(),{maxPoolSize:8,waitQueueTimeoutMS:5000});
    await Campaign.insertMany(Array.from({length:80},(_,i)=>({
      title:'Fictional fundraiser '+i,description:'Test campaign',goal:1000,creator:'fictional',category:'Health',
      status:'active',endDate:new Date(Date.now()+86400000)
    })));
    server=createApp({demo:true,owner:async()=>null}).listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    const origin='http://127.0.0.1:'+server.address().port+'/api/';
    const latencies=[];let next=0,errors=0;
    const start=performance.now();
    async function worker(){
      while(next<1000){
        const id=next++;
        const t=performance.now();
        try{
          const config=await fetch(origin+'config',{signal:AbortSignal.timeout(12000)});
          assert.equal((await config.json()).contributions,'demo');
          const page=await fetch(origin+'campaigns?page='+(1+id%2),{signal:AbortSignal.timeout(12000)});
          assert.equal((await page.json()).rows.length,36);
          latencies.push(performance.now()-t);
        }catch{errors++;}
      }
    }
    await Promise.all(Array.from({length:40},worker));
    latencies.sort((a,b)=>a-b);
    console.log(JSON.stringify({visits:latencies.length,concurrency:40,errors,p95ms:Math.round(latencies[949]),elapsedMs:Math.round(performance.now()-start)}));
    assert.equal(errors,0);
  }finally{server?.close();await mongoose.disconnect();await repl.stop();}
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
