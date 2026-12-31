const {test} = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {once} = require('node:events');
const {openPracticeStore,seedPractice} = require('../src/practiceStore');

test('practice records and encrypted uploads survive a database and API restart',async t=>{
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'crowdfund-restart-'));
  const probe = require('node:net').createServer().listen(0,'127.0.0.1');
  await once(probe,'listening');
  const port = probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  Object.assign(process.env,{DEMO_MODE:'1',NODE_ENV:'development',PORT:'0',HOST:'127.0.0.1'});
  const {start} = require('../src/server');
  let store,server;
  async function boot(){
    store=await openPracticeStore(root,port);
    process.env.MONGODB_URI=store.uri;
    server=await start({demo:true,practiceKeys:store.keys,beforeListen:seedPractice,onClose:store.stop});
    return 'http://127.0.0.1:'+server.address().port+'/api';
  }
  t.after(async()=>{
    if(server) await server.shutdown();
    else {await mongoose.disconnect(); await store?.stop();}
    // Only the isolated directory created by this test.
    if(path.dirname(root)===os.tmpdir() && path.basename(root).startsWith('crowdfund-restart-'))
      await fs.rm(root,{recursive:true,force:true,maxRetries:3});
  });
  let base=await boot();
  const register=await fetch(base+'/users/register',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'Practice',role:'creator',email:'practice@example.test',password:'test-password-long'})});
  assert.equal(register.status,201);
  const cookie=register.headers.get('set-cookie').split(';')[0];
  const campaign=(await (await fetch(base+'/campaigns')).json())[0];
  const gift=await fetch(base+'/campaigns/'+campaign._id+'/donate',{method:'POST',
    headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({amount:125,transactionId:'DEMO-'+crypto.randomUUID()})});
  assert.equal(gift.status,200);
  const data=new FormData();
  data.append('kind','identity');
  const image=await require('sharp')({create:{width:10,height:8,channels:3,background:'green'}}).png().toBuffer();
  data.append('documents',new Blob([image],{type:'image/png'}),'fiction.png');
  const upload=await fetch(base+'/verification/mine',{method:'POST',headers:{cookie},body:data});
  assert.equal(upload.status,201);
  const previous=store.keys;
  await server.shutdown();
  server=null;
  base=await boot();
  assert.ok(previous.evidence.equals(store.keys.evidence));
  const rows=await (await fetch(base+'/campaigns')).json();
  assert.equal(rows.length,1);
  assert.equal(rows[0]._id,campaign._id);
  assert.equal(rows[0].currentAmount,125);
  const history=await (await fetch(base+'/users/me/donations',{headers:{cookie}})).json();
  assert.equal(history[0].amount,125);
  const doc=await require('../models/Verification').findOne().select('+documents.contents');
  const file=require('../src/privateFiles').decrypt(doc.documents[0].contents,store.keys.verification,doc.creator+':'+doc.revision+':0');
  assert.equal((await require('sharp')(file).metadata()).format,'jpeg');
});
