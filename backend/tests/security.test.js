const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const {MongoMemoryReplSet}=require('mongodb-memory-server-core');
const {createApp}=require('../src/app');
const {randomBytes}=require('node:crypto');
const {URI}=require('otpauth');
const email='security@example.test',password='test-only-password';
const owner={email:'owner@example.test',password};
const servers=[];
let db;
before(async()=>{
  db=await MongoMemoryReplSet.create({replSet:{count:1}});
  await mongoose.connect(db.getUri());
  await Promise.all(mongoose.modelNames().map(n=>mongoose.model(n).init()));
  const hash=await require('bcryptjs').hash(password,10);
  const options={demo:true,owner:async()=>({email:owner.email,hash}),practiceKeys:{verification:randomBytes(32)}};
  for(let i=0;i<2;i++){
    const server=createApp(options).listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    servers.push(server);
  }
});
after(async()=>{
  for(const server of servers) server.close();
  await mongoose.disconnect();
  await db?.stop();
});
const call=(route,data,cookie='',index=0,agent='Chrome')=>fetch(
  'http://127.0.0.1:'+servers[index].address().port+'/api/'+route,{
    method:data?'POST':'GET',headers:{cookie,'Content-Type':'application/json','user-agent':agent},
    body:JSON.stringify(data)
  });
const session=res=>res.headers.get('set-cookie').split(';')[0];

test('recovery is purpose bound, version bound, single use and revokes sessions',async()=>{
  const first=session(await call('users/register',{email,password,role:'creator',name:'Creator'}));
  const {challenge,preview:code}=await (await call('identity/forgot',{channel:'email',destination:email})).json();
  assert.ok(code);
  assert.equal((await call('identity/verify',{challenge,code})).status,401);
  const reset={challenge,code,password:'new test password'};
  assert.equal((await call('identity/reset',{...reset,password:'short'})).status,400);
  const results=await Promise.all([0,1].map(i=>call('identity/reset',reset,'',i)));
  assert.deepEqual(results.map(r=>r.status).sort(),[204,401]);
  assert.equal((await call('users/me',undefined,first)).status,401);
  assert.equal((await call('users/login',{email,password})).status,401);
  const second=session(await call('users/login',{email,password:reset.password}));
  assert.equal((await call('security/password',{previous:'wrong',password},second)).status,401);
  assert.equal((await call('security/password',{previous:reset.password,password},second)).status,204);
  assert.equal((await call('users/me',undefined,second)).status,401);
});

test('alerts, scoped sessions, individual and global revocation',async()=>{
  const first=session(await call('users/login',{email,password}));
  const other=session(await call('users/login',{email,password},'',1,'Firefox'));
  const info=await (await call('security',undefined,first)).json();
  assert.equal(info.sessions.length,2);
  assert.equal(info.password,true);
  assert.ok(info.events.some(row=>row.alert && row.action.includes('different browser')));
  assert.ok((await (await call('notifications',undefined,first)).json()).some(row=>row.to==='/security'));
  assert.doesNotMatch(JSON.stringify(info),/digest|fingerprint|ownerStamp/);
  assert.equal((await call('security/factor/setup',{password},first)).status,403);
  const id=info.sessions.find(s=>!s.current)._id;
  assert.equal((await call('security/revoke',{id},first)).status,204);
  assert.equal((await call('users/me',undefined,other)).status,401);
  assert.equal((await call('security/logout-all',{},first)).status,204);
  assert.equal((await call('users/me',undefined,first)).status,401);
});

test('owner setup requires proof and blocks password-only access, factor replay and reset bypass',async()=>{
  const login=(code,index=0)=>call('users/admin-login',{...owner,code},'',index);
  const cookie=session(await login());
  const data=await (await call('security/factor/setup',{password},cookie)).json();
  const totp=URI.parse(data.uri);
  const code=totp.generate();
  const enable={ticket:data.ticket,saved:true,password,code};
  assert.equal((await call('security/factor/enable',{...enable,code:'invalid'},cookie)).status,401);
  assert.equal((await call('security/factor/enable',enable,cookie)).status,204);
  assert.equal((await call('users/me',undefined,cookie)).status,401);
  const required=await login();
  assert.equal(required.status,401);
  assert.equal(required.headers.get('set-cookie'),null);
  assert.equal((await required.json()).factorRequired,true);
  assert.equal((await login(code)).status,401);
  const next=totp.generate({timestamp:Date.now()+30000});
  const first=session(await login(next,1));
  assert.equal((await login(next)).status,401);
  const settings=await (await call('security',undefined,first)).json();
  assert.equal(settings.factor,true);
  assert.equal(settings.remaining,8);
  const details=await (await call('users/me',undefined,first)).json();
  assert.equal(details.factor,undefined);
  const {challenge,preview}=await (await call('identity/forgot',{channel:'email',destination:owner.email})).json();
  assert.equal((await call('identity/reset',{challenge,code:preview,password})).status,403);
  const results=await Promise.all([0,1].map(i=>login(data.codes[0],i)));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
  assert.equal((await call('security/factor/disable',{password,code:data.codes[1]},first)).status,204);
  assert.equal((await login()).status,200);
});

test('OTP delivery cap is shared by instances and recovery',async()=>{
  const destination='quota@example.test';
  for(let i=0;i<5;i++){
    assert.equal((await call('identity/send',{channel:'email',destination},'',i%2)).status,200);
    await mongoose.model('Challenge').updateOne({target:destination},{retryAt:new Date(0)});
  }
  assert.equal((await call('identity/forgot',{channel:'email',destination},'',1)).status,429);
});
