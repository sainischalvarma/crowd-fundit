const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server-core');
const Campaign = require('../models/Campaign');
let db, server, url, creator, donor, admin;

before(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(db.getUri());
  await require('../models/Donation').init();
  const owner = { email:'reviewer@example.test', hash:await require('bcryptjs').hash('test-password-long', 10) };
  const app = createApp({ demo: true, owner: async () => owner });
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  url = 'http://127.0.0.1:' + server.address().port + '/api/campaigns';
  creator = await register('creator');
  donor = await register('donor');
  const User = require('../models/User');
  const fixture = await User.findOne({role:'creator'});
  await require('../models/Verification').create({creator:fixture._id,revision:'fixture',displayName:fixture.name,kind:'identity',status:'approved'});
  await User.create({ name: 'Reviewer', role: 'admin', email: 'reviewer@example.test',
    password: await require('bcryptjs').hash('test-password-long', 10) });
  const result = await post('/../users/admin-login', { email: 'reviewer@example.test', password: 'test-password-long' }, '');
  admin = result.headers.get('set-cookie').split(';')[0];
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
  await db?.stop();
});

async function register(role) {
  const res = await post('/../users/register', {
    name: role, email: role + '@example.test', password: 'test-password-long', role
  }, '');
  assert.equal(res.status, 201);
  assert.match(res.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await res.json()).password, undefined);
  return res.headers.get('set-cookie').split(';')[0];
}

const revisions=new Map();
const snapshots=new Map();
async function attachEvidence(path,cookie=creator) {
  const form=new FormData();
  for(const [key,value] of Object.entries({city:'Pune',region:'Maharashtra',country:'India',address:'Private Street',postal:'411001',beneficiary:'Sample Recipient',relationship:'Sibling',consent:'yes'})) form.append(key,value);
  const bytes=await require('sharp')({create:{width:8,height:8,channels:3,background:'#abc'}}).png().toBuffer();
  for(const field of ['photo','documents']) form.append(field,new Blob([bytes],{type:'image/png'}),'sample.png');
  const base=new URL('/api/evidence'+path,url);
  const response=await fetch(base,{method:'POST',headers:{cookie},body:form});
  if(response.status===201){
    const details=await (await fetch(base,{headers:{cookie:admin}})).json();
    revisions.set(path+'/review',details.revision);
    snapshots.set(path+'/review',details.screening.snapshot);
  }
  return response.status;
}
const post = (path, data, cookie = donor) => fetch(url + path, {
  method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(path.endsWith('/donate') ? { transactionId: 'DEMO-' + crypto.randomUUID(), ...data } : path.endsWith('/review') ? {revision:revisions.get(path),snapshot:snapshots.get(path),acknowledged:true,...data} : data)
});
async function create(approve = true) {
  const response = await post('/', { title: 'Books', description: 'Library', creator: 'test',
    goal: 100, category: 'Education', endDate: new Date(Date.now() + 86400000) }, creator);
  assert.equal(response.status, 201);
  const path = '/' + (await response.json())._id;
  assert.equal(await attachEvidence(path),201);
  if (approve) assert.equal((await post(path + '/review', { decision: 'approve' }, admin)).status, 200);
  return path;
}

test('concurrent contributions persist and close the campaign at goal', async () => {
  const path = await create();
  const responses = await Promise.all([40,60].map(amount => post(path + '/donate', { amount })));
  assert.deepEqual(responses.map(r => r.status), [200,200]);
  assert.equal((await post(path + '/donate', { amount: 5 })).status, 409);
  const saved = await (await fetch(url + path)).json();
  assert.deepEqual([saved.currentAmount, saved.raised, saved.backersCount, saved.status],
    [100,100,2,'completed']);
});
test('invalid amounts leave the campaign unchanged', async () => {
  const path = await create();
  for (const amount of [0,-5,1.25,'5',null,Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal((await post(path + '/donate', {amount})).status, 400);
  }
  assert.equal((await Campaign.findById(path.slice(1))).backersCount, 0);
});
test('expired campaigns reject contributions', async () => {
  const path = await create();
  await Campaign.updateOne({ _id: path.slice(1) }, { endDate: new Date(Date.now() - 1000) });
  assert.equal((await post(path + '/donate', {amount: 5})).status, 409);
});

test('server enforces roles and campaign ownership', async () => {
  assert.equal((await post('/', {}, '')).status, 401);
  assert.equal((await post('/', {}, donor)).status, 403);
  const path = await create();
  assert.equal((await post(path + '/donate', { amount: 2 }, '')).status, 401);
  const saved = await (await fetch(url + path)).json();
  assert.notEqual(saved.creator, 'test');
  assert.equal((await fetch(url + path, {method: 'DELETE', headers: {cookie: donor}})).status, 403);
  const admin = await post('/../users/register', {
    name: 'admin', email: 'admin@example.test', password: 'test-password-long', role: 'admin'
  }, '');
  assert.equal(admin.status, 400);
});

test('login issues a session that is invalidated by logout', async () => {
  const login = await post('/../users/login', { email: 'donor@example.test', password: 'test-password-long' }, '');
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const me = () => fetch(url + '/../users/me', { headers: { cookie } });
  assert.equal((await (await me()).json()).role, 'donor');
  assert.equal((await post('/../users/logout', {}, cookie)).status, 204);
  assert.equal((await me()).status, 401);
});

test('duplicate receipt rolls back totals and history is private', async () => {
  const path = await create();
  const data = { amount: 5, transactionId: 'DEMO-' + crypto.randomUUID() };
  assert.equal((await post(path + '/donate', data)).status, 200);
  assert.equal((await post(path + '/donate', data)).status, 409);
  assert.equal((await Campaign.findById(path.slice(1))).currentAmount, 5);
  const history = cookie => fetch(url + '/../users/me/donations', { headers: { cookie } }).then(r => r.json());
  assert.equal((await history(donor)).filter(d => d.transactionId === data.transactionId).length, 1);
  assert.deepEqual(await history(creator), []);
});

test('a different creator cannot edit or delete the campaign', async () => {
  const path = await create();
  const account = await post('/../users/register', {
    name: 'Other', email: 'other@example.test', password: 'test-password-long', role: 'creator'
  }, '');
  const cookie = account.headers.get('set-cookie').split(';')[0];
  const result = await fetch(url + path, {
    method: 'PUT', headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Changed' })
  });
  assert.equal(result.status, 404);
  assert.equal((await fetch(url + path, { method: 'DELETE', headers: { cookie } })).status, 404);
  assert.equal((await Campaign.findById(path.slice(1))).title, 'Books');
  assert.equal((await post(path+'/donate',{amount:30},creator)).status,409);
  assert.equal((await post(path+'/donate',{amount:30},admin)).status,403);
  assert.equal((await post(path+'/donate',{amount:30,anonymous:true,message:'Good luck'},cookie)).status,200);
  const received = who => fetch(url+'/received',{headers:{cookie:who}}).then(r=>r.json());
  assert.equal((await received(cookie)).rows.length,0);
  const gift = (await received(creator)).rows.find(row=>row.message==='Good luck');
  assert.equal(gift.name,'Anonymous');
  assert.equal(gift.donor,undefined);
  const thanks = '/received/'+gift._id+'/thanks';
  assert.equal((await post(thanks,{text:'Thanks'},cookie)).status,409);
  assert.equal((await post(thanks,{text:'Thanks'},creator)).status,204);
  const history = await fetch(url+'/../users/me/donations',{headers:{cookie}});
  assert.equal((await history.json())[0].thanks,'Thanks');
});

test('profile updates change the display name only', async () => {
  const headers = { cookie: donor, 'Content-Type': 'application/json' };
  const me = await (await fetch(url + '/../users/me', { headers })).json();
  const saved = await (await fetch(url + '/../users/' + me._id, {
    method: 'PUT', headers, body: JSON.stringify({ name: 'Reader', role: 'admin' })
  })).json();
  assert.equal(saved.name, 'Reader');
  assert.equal(saved.role, 'donor');
  assert.equal(saved.password, undefined);
});

test('pending campaigns are private and moderation decisions cannot be overwritten', async () => {
  const path = await create(false);
  assert.equal((await fetch(url + path)).status, 404);
  assert.equal((await post(path + '/donate', { amount: 50 })).status, 409);
  assert.equal((await post(path + '/review', { decision: 'approve' }, creator)).status, 403);
  assert.equal((await post(path + '/review', { decision: 'reject' }, admin)).status, 400);
  assert.equal((await post(path + '/review', { decision: 'reject', note: 'Clarify goal' }, admin)).status, 200);
  assert.equal((await post(path + '/review', { decision: 'approve' }, admin)).status, 409);
  const mine = await (await fetch(url + '/mine', { headers: { cookie: creator } })).json();
  assert.equal(mine.find(row => '/' + row._id === path).note, 'Clarify goal');
  await Campaign.updateOne({_id:path.slice(1)},{$set:{endDate:new Date(0)}});
  const edited = await fetch(url + path, {method: 'PUT', headers: {cookie: creator, 'Content-Type':'application/json'},
    body: JSON.stringify({description: 'For 100 new books',endDate:new Date(Date.now()+86400000).toISOString()})});
  assert.equal(edited.status, 200);
  assert.equal(await attachEvidence(path),201);
  assert.equal((await post(path + '/review', {decision: 'approve'}, admin)).status, 200);
  const published = await (await fetch(url + path)).json();
  assert.equal(published.reviews, undefined);
  assert.equal(published.description, 'For 100 new books');
  assert.equal(published.revisions,undefined);
  const ownerHistory=await (await fetch(url+'/mine',{headers:{cookie:creator}})).json();
  assert.equal(ownerHistory.find(r=>r._id===published._id).revisions[0].description,'Library');
  assert.equal((await Campaign.findById(path.slice(1)).select('+reviews')).reviews.length, 2);
});

test('regular API refuses demo contributions and reports readiness failures', async t => {
  const app = createApp({ readiness: async () => { throw new Error('unavailable'); } });
  const regular = app.listen(0, '127.0.0.1');
  t.after(() => regular.close());
  await require('node:events').once(regular, 'listening');
  const base = 'http://127.0.0.1:' + regular.address().port;
  assert.equal((await fetch(base + '/health/ready')).status, 503);
  assert.equal((await fetch(base + '/health/live')).status, 200);
  const path = await create();
  const response = await fetch(base + '/api/campaigns' + path + '/donate', {
    method: 'POST', headers: { cookie: donor, 'Content-Type': 'application/json' },
    body: JSON.stringify({amount: 20, transactionId: 'DEMO-' + crypto.randomUUID()})
  });
  assert.equal(response.status, 503);
  assert.equal((await Campaign.findById(path.slice(1))).currentAmount, 0);
});

test('readiness checks application collections and rejects untrusted origins', async () => {
  const base = new URL(url).origin;
  assert.equal((await fetch(base + '/health/ready')).status, 200);
  const response = await fetch(base + '/api/users/logout', {
    method: 'POST', headers: { origin: 'https://untrusted.example', cookie: donor }
  });
  assert.equal(response.status, 403);
  assert.equal((await fetch(base + '/api/users/me', { headers: {cookie: donor} })).status, 200);
});

test('expired files cannot be downloaded or approved and can be replaced', async () => {
  const account = await post('/../users/register', {
    name: 'Sample', email: 'sample@example.test', role: 'creator', password: 'test-password-long'
  }, '');
  const cookie = account.headers.get('set-cookie').split(';')[0];
  const base = new URL('/api/verification', url).href;
  const image = await require('sharp')({
    create: { width: 50, height: 50, channels: 3, background: '#abcdef' }
  }).jpeg().toBuffer();
  const upload = () => {
    const data = new FormData();
    data.append('kind', 'identity');
    data.append('documents', new Blob([image], { type: 'image/jpeg' }), 'sample.jpg');
    return fetch(base + '/mine', { method: 'POST', headers: { cookie }, body: data });
  };
  const result = await upload();
  assert.equal(result.status, 201);
  const { revision } = await result.json();
  await require('../models/Verification').updateOne({ revision }, { expiresAt: new Date(0) });
  const download = await fetch(base + '/' + revision + '/files/0', { headers: { cookie: admin } });
  assert.equal(download.status, 404);
  assert.equal(await (await fetch(base + '/mine', { headers: { cookie } })).json(), null);
  const review = await post('/../verification/' + revision + '/review', { decision: 'approved', note: '' }, admin);
  assert.equal(review.status, 409);
  const replacement = await upload();
  assert.equal(replacement.status, 201);
  const next = await replacement.json();
  assert.notEqual(next.revision, revision);
  await require('../models/Verification').deleteOne({ revision: next.revision });
});

test('only configured owner credentials work at the admin entrance', async () => {
  const email = 'reviewer@example.test';
  assert.equal((await post('/../users/login',{ email,password:'test-password-long' },'')).status,401);
  assert.equal((await post('/../users/admin-login',{ email,password:'wrong' },'')).status,401);
  const other = 'other-admin@example.test';
  await require('../models/User').create({email:other, role:'admin',name:'Other',
    password:await require('bcryptjs').hash('test-password-long',10)});
  assert.equal((await post('/../users/admin-login',{email:other,password:'test-password-long'},'')).status,401);
  assert.equal((await post('/../users/login',{email:other,password:'test-password-long'},'')).status,401);
});

test('repeated unsuccessful login attempts are limited', async () => {
  let response;
  for (let n = 0; n < 13; n++) {
    response = await post('/../users/login', { email: 'unknown@example.test', password: 'invalid' }, '');
  }
  assert.equal(response.status, 429);
});

const identityPost = (action, data, cookie='')=>post('/../identity/'+action,data,cookie);
async function sendCode(destination, cookie='') {
  const response=await identityPost(cookie?'link/send':'send',{
    destination,channel:destination.startsWith('+')?'sms':'email'
  },cookie);
  assert.equal(response.status,200);
  const {challenge,preview}=await response.json();
  assert.match(preview,/^\d{6}$/);
  return {challenge,code:preview};
}

test('email codes normalize existing users, enforce cooldown and prevent reuse', async()=>{
  const data=await sendCode('DONOR@example.test');
  assert.equal((await identityPost('send',{destination:'donor@example.test',channel:'email'})).status,429);
  const results=await Promise.all([identityPost('verify',data),identityPost('verify',data)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
  const success=results.find(r=>r.ok);
  assert.equal((await success.json()).role,'donor');
  assert.match(success.headers.get('set-cookie'),/HttpOnly/);
});

test('phone users can onboard internationally without a password or email',async()=>{
  for (const number of ['+14155550127','+447911123456','+919876543210']) {
    const data=await sendCode(number);
    const {ticket}=await (await identityPost('verify',data)).json();
    const newUser={ticket,name:'Practice user',role:'creator',accepted:true};
    assert.equal((await identityPost('complete',{...newUser,role:'admin'})).status,400);
    const response=await identityPost('complete',newUser);
    assert.equal(response.status,201);
    const user=await response.json();
    assert.equal(user.phone,number);
    assert.equal(user.email,undefined);
    assert.equal((await identityPost('complete',newUser)).status,401);
  }
});

test('phone linking binds the proof to the signed-in account',async()=>{
  const data=await sendCode('+14155550131',creator);
  assert.equal((await identityPost('verify',data)).status,401);
  assert.equal((await identityPost('link/verify',data,donor)).status,401);
  const response=await identityPost('link/verify',data,creator);
  assert.equal(response.status,200);
  assert.equal((await response.json()).email,'creator@example.test');
  const {Challenge}=require('../routes/identity');
  await Challenge.updateOne({target:'+14155550131'},{retryAt:new Date(0)});
  const next=await sendCode('+14155550131');
  const signedIn=await (await identityPost('verify',next)).json();
  assert.equal(signedIn.email,'creator@example.test');
});

test('expired and exhausted codes fail and admin OTP sign-in is blocked',async()=>{
  const data=await sendCode('expiry@example.test');
  await require('../routes/identity').Challenge.updateOne({target:'expiry@example.test'},{expires:new Date(0)});
  assert.equal((await identityPost('verify',data)).status,401);
  const wrong=await sendCode('limit@example.test');
  for(let i=0;i<5;i++) assert.equal((await identityPost('verify',{...wrong,code:'000000'})).status,401);
  assert.equal((await identityPost('verify',wrong)).status,401);
  assert.equal((await identityPost('verify',await sendCode('reviewer@example.test'))).status,403);
});

test('normal API fails closed with missing providers and never returns demo codes',async t=>{
  const providers=require('../src/identity').identityProviders(false,{});
  const api=createApp({providers}).listen(0,'127.0.0.1');
  t.after(()=>api.close());
  await require('node:events').once(api,'listening');
  const base='http://127.0.0.1:'+api.address().port+'/api/identity/';
  assert.deepEqual(await (await fetch(base+'options')).json(),{channels:[],demo:false,googleClientId:''});
  const response=await fetch(base+'send',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({channel:'email',destination:'test@example.test'})});
  assert.equal(response.status,503);
  assert.doesNotMatch(await response.text(),/preview/);
});

test('Google callback requires a matching single-use nonce and verified address',async t=>{
  const profile={email:'practice@gmail.com',sub:'test-subject',email_verified:true};
  const providers={channels:[],clientId:'mock-client',googleUser:async()=>profile};
  const api=createApp({providers}).listen(0,'127.0.0.1');
  t.after(()=>api.close());
  await require('node:events').once(api,'listening');
  const base='http://127.0.0.1:'+api.address().port+'/api/identity/';
  const nonce=await fetch(base+'nonce',{method:'POST'});
  const cookie=nonce.headers.get('set-cookie').split(';')[0];
  const google=()=>fetch(base+'google',{method:'POST',headers:{cookie,'Content-Type':'application/json'},
    body:JSON.stringify({credential:'fake-provider-token'})});
  assert.equal((await google()).status,401);
  profile.nonce=(await nonce.json()).nonce;
  profile.email_verified=false;
  assert.equal((await google()).status,401);
  profile.email_verified=true;
  const ticket=(await (await google()).json()).ticket;
  assert.ok(ticket);
  assert.equal((await google()).status,401);
  assert.equal((await identityPost('complete',{ticket,name:'Test',role:'donor',accepted:true})).status,201);
  const practice=createApp({demo:true}).listen(0,'127.0.0.1');
  t.after(()=>practice.close());
  await require('node:events').once(practice,'listening');
  const submit=(action,data)=>fetch('http://127.0.0.1:'+practice.address().port+'/api/identity/'+action,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  });
  const sent=await submit('send',{channel:'email',destination:profile.email});
  assert.equal(sent.status,200);
  const {challenge,preview:code}=await sent.json();
  const preview=await submit('verify',{challenge,code});
  assert.equal(preview.status,403);
  assert.equal((await preview.json()).reason,'use_google');
});

test('Brevo sends an email code, keeps the code private and fails closed',async t=>{
  const {identityProviders}=require('../src/identity');
  const env={EMAIL_OTP_PROVIDER:'brevo',ENABLE_EMAIL_OTP:'true',LOCAL_LIVE_EMAIL:'true',
    BREVO_FROM:'sender@example.test',BREVO_API_KEY:'example-key'};
  const provider=identityProviders(true,env);
  let code;
  const mock=t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(url,'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.headers['api-key'],env.BREVO_API_KEY);
    const body=JSON.parse(options.body);
    assert.equal(body.sender.email,env.BREVO_FROM);
    assert.equal(body.to[0].email,'reader@example.test');
    code=body.textContent.match(/\d{6}/)[0];
    return Response.json({messageId:'mock'},{status:201});
  });
  const row=await provider.send('email','reader@example.test');
  assert.deepEqual(Object.keys(row),['proof']);
  assert.equal(await provider.check({...row,channel:'email'},code),true);
  assert.equal(await provider.check({...row,channel:'email'},'000000'),false);
  assert.equal(provider.notify,undefined);
  const live=identityProviders(false,env);
  mock.mock.mockImplementation(async(url,options)=>{
    const body=JSON.parse(options.body);
    assert.equal(body.subject,'CrowdFundIt security alert');
    assert.match(body.textContent,/Password changed/);
    assert.equal(body.to[0].email,'reader@example.test');
    assert.doesNotMatch(body.textContent,/example-key/);
    return Response.json({messageId:'mock'},{status:201});
  });
  await live.notify('reader@example.test','Password changed');
  mock.mock.mockImplementation(async()=>new Response(null,{status:401}));
  await assert.rejects(provider.send('email','reader@example.test'));
  assert.ok(!identityProviders(true,{...env,BREVO_API_KEY:''}).channels.includes('email'));
});

test('direct email uses SendGrid without exposing codes or accepting practice challenges',async t=>{
  const {identityProviders}=require('../src/identity');
  const env={LOCAL_LIVE_EMAIL:'true',ENABLE_EMAIL_OTP:'true',EMAIL_OTP_PROVIDER:'sendgrid',
    SENDGRID_FROM:'sender@example.test',SENDGRID_API_KEY:'mock'};
  const provider=identityProviders(true,env);
  const target='recipient@example.test';
  let delivered;
  const mock=t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(url,'https://api.sendgrid.com/v3/mail/send');
    const body=JSON.parse(options.body);
    assert.equal(body.personalizations[0].to[0].email,target);
    assert.equal(body.from.email,env.SENDGRID_FROM);
    delivered=body.content[0].value.match(/\d{6}/)[0];
    return new Response(null,{status:202});
  });
  const row=await provider.send('email',target);
  assert.equal(row.preview,undefined);
  assert.equal(await provider.check({...row,channel:'email'},delivered),true);
  assert.equal(await provider.check({...row,channel:'email'},'000000'),false);
  const practice=await identityProviders(true,{}).send('email',target);
  assert.equal(await provider.check({...practice,channel:'email'},practice.preview),false);
  mock.mock.mockImplementation(async()=>new Response(null,{status:403}));
  await assert.rejects(provider.send('email',target));
  assert.ok(!identityProviders(true,{...env,SENDGRID_API_KEY:''}).channels.includes('email'));
});

test('live adapter sends normalized destinations and verifies the provider SID without revealing codes',async t=>{
  const {identityProviders}=require('../src/identity');
  const provider=identityProviders(false,{
    TWILIO_ACCOUNT_SID:'test',TWILIO_AUTH_TOKEN:'test',TWILIO_VERIFY_SERVICE_SID:'service',
    ENABLE_SMS_OTP:'true',ENABLE_EMAIL_OTP:'true'
  });
  const calls=[];
  const mock=t.mock.method(global,'fetch',async(url,options)=>{
    calls.push([url,Object.fromEntries(options.body)]);
    return Response.json({sid:'VE-test',status:url.endsWith('VerificationCheck')?'approved':'pending'});
  });
  try {
      const local=identityProviders(true,{LOCAL_LIVE_SMS:'true',ENABLE_SMS_OTP:'true',
        TWILIO_ACCOUNT_SID:'test',TWILIO_AUTH_TOKEN:'test',TWILIO_VERIFY_SERVICE_SID:'service'});
      const practice=await local.send('email','reader@example.test');
      assert.ok(practice.preview);
      assert.equal(calls.length,0);
      const sms=await local.send('sms','+14155550128');
      assert.equal(sms.preview,undefined);
      assert.equal(await local.check({...sms,channel:'sms'},'123456'),true);
      assert.equal(await local.check({...practice,channel:'sms'},practice.preview),false);
    for(const [channel,destination] of [['email','reader@example.test'],['sms','+14155550128']]){
      const row=await provider.send(channel,destination);
      assert.deepEqual(row,{proof:'VE-test'});
      assert.deepEqual(calls.at(-1)[1],{Channel:channel,To:destination});
      assert.equal(await provider.check(row,'123456'),true);
      assert.deepEqual(calls.at(-1)[1],{VerificationSid:'VE-test',Code:'123456'});
    }
    mock.mock.mockImplementation(async()=>Response.json({status:'approved',sid:'other'}));
    assert.equal(await provider.check({proof:'VE-test'},'123456'),false);
  } finally {
    mock.mock.restore();
  }
});

test('private creator files, rejection, resubmission, approval and public badge',async()=>{
  const base=new URL('/api/verification',url).href;
  const Verification=require('../models/Verification');
  await Verification.deleteOne({revision:'fixture'});
  const document=await require('pdf-lib').PDFDocument.create();
  document.addPage().drawText('Fictional certificate for testing only');
  const file=await document.save();
  const send=(cookie,bytes=file)=>{
    const form=new FormData();
    form.append('kind','organization');
    form.append('documents',new Blob([bytes],{type:'application/pdf'}),'private.pdf');
    return fetch(base+'/mine',{method:'POST',headers:{cookie},body:form});
  };
  const review=(revision,decision,note='',cookie=admin)=>fetch(base+'/'+revision+'/review',{
    method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({decision,note})
  });
  const get=(path,cookie)=>fetch(base+path,{headers:{cookie}});
  assert.equal((await send(donor)).status,403);
  assert.equal((await send(creator,Buffer.from('not a pdf'))).status,422);
  assert.equal((await send(creator,new Uint8Array(3*1024*1024+1))).status,413);
  const submitted=await send(creator);
  assert.equal(submitted.status,201);
  const first=await submitted.json();
  assert.equal(first.status,'pending');
  assert.equal((await send(creator)).status,409);
  assert.equal((await get('/queue',creator)).status,403);
  const queue=await (await get('/queue',admin)).json();
  assert.equal(queue[0].revision,first.revision);
  assert.equal(queue[0].documents[0].contents,undefined);
  const path='/'+first.revision+'/files/0';
  assert.equal((await get(path,donor)).status,403);
  assert.equal((await get(path,creator)).status,403);
  const download=await get(path,admin);
  assert.equal(download.status,200);
  assert.match(download.headers.get('Content-Disposition'),/attachment/);
  assert.match(download.headers.get('Cache-Control'),/no-store/);
  const raw=Buffer.from(await download.arrayBuffer());
  assert.equal(raw.subarray(0,5).toString(),'%PDF-');
  const stored=await Verification.findOne({revision:first.revision}).select('+documents.contents');
  assert.notDeepEqual(stored.documents[0].contents.subarray(0,5),raw.subarray(0,5));
  assert.equal((await review(first.revision,'approved','',creator)).status,403);
  assert.equal((await review(first.revision,'rejected')).status,400);
  assert.equal((await review(first.revision,'rejected','Provide a complete page')).status,200);
  assert.equal((await get(path,admin)).status,404);
  assert.equal((await (await get('/mine',creator)).json()).feedback,'Provide a complete page');
  const next=await (await send(creator)).json();
  assert.notEqual(next.revision,first.revision);
  assert.equal((await review(first.revision,'approved')).status,409);
  const campaign=await create(false);
  assert.equal((await post(campaign+'/review',{decision:'approve'},admin)).status,409);
  assert.equal((await review(next.revision,'approved')).status,200);
  assert.equal((await review(next.revision,'rejected','Duplicate')).status,409);
  const saved=await Verification.findOne({revision:next.revision}).select('+documents.contents');
  assert.equal(saved.documents.length,0);
  assert.equal(saved.decisions.length,2);
  assert.equal((await post(campaign+'/review',{decision:'approve'},admin)).status,200);
  const published=await (await fetch(url+campaign)).json();
  assert.equal(published.creatorVerified,true);
  assert.equal(published.documents,undefined);
  assert.equal((await send(creator)).status,409);
});

test('admin reporting is private and matches contribution and review records', async () => {
  const get = (view, cookie = admin) => fetch(new URL('/api/admin/' + view, url), { headers: { cookie } });
  for (const view of ['overview','accounts','campaigns','transactions','alerts','activity']) {
    assert.equal((await get(view, donor)).status, 403);
    assert.equal((await get(view, creator)).status, 403);
    assert.equal((await get(view, '')).status, 401);
  }
  assert.equal((await get('overview?days=3')).status, 400);
  const accounts = await (await get('accounts')).json();
  assert.ok(accounts.rows.every(row => !('password' in row) && !('googleId' in row)));
  const reviewer = accounts.rows.find(row => row.role === 'admin');
  const path = '/../admin/accounts/' + reviewer._id;
  const body = { suspended:true, reason:'Test' };
  assert.equal((await post(path, body, admin)).status,409);
  assert.equal((await post(path, body, creator)).status,403);
  const Donation = require('../models/Donation');
  const sample = accounts.rows.find(row => row.role === 'donor');
  await Donation.create({ campaign: new mongoose.Types.ObjectId(), donor: sample._id,
    amount: 100000, transactionId: 'DEMO-' + crypto.randomUUID(), paymentMethod:'demo' });
  const overview = await (await get('overview?days=7')).json();
  assert.equal(overview.daily.length,7);
  const transactions = await (await get('transactions?days=7')).json();
  assert.equal(overview.daily.reduce((n,i)=>n+i.amount,0),transactions.rows.reduce((n,i)=>n+i.amount,0));
  const alerts = await (await get('alerts')).json();
  assert.ok(alerts.rows.some(row=>row.donor === sample._id && row.largest >= 100000));
  const activity = await (await get('activity')).json();
  assert.ok(activity.rows.some(row=>row.target === 'Campaign' && row.action === 'approve'));
});

test('campaign evidence is private, expires, and binds publication to the reviewed files',async()=>{
  const Evidence=require('../models/CampaignEvidence');
  const path=await create(false);
  const base=new URL('/api/evidence'+path,url).href;
  const get=(cookie,extra='')=>fetch(base+extra,{headers:{cookie}});
  const review=path+'/review';
  const old=revisions.get(review);
  assert.equal((await get('')).status,401);
  assert.equal((await get(creator)).status,403);
  assert.equal((await get(donor,'/'+old+'/0')).status,403);
  assert.equal((await get(admin)).status,200);
  assert.equal((await (await get(admin)).json()).beneficiary,'Sample Recipient');
  const file=await get(admin,'/'+old+'/0');
  assert.match(file.headers.get('content-disposition'),/attachment/);
  assert.equal((await require('sharp')(Buffer.from(await file.arrayBuffer())).metadata()).format,'jpeg');
  assert.equal(await attachEvidence(path),409);
  const record=await Evidence.findOne({revision:old}).select('+details +files.contents');
  assert.equal(record.details.includes('Private Street'),false);
  assert.equal(record.files.length,2);
  assert.equal((await post(review,{decision:'approve',revision:''},admin)).status,409);
  await Evidence.updateOne({revision:old},{expiresAt:new Date(0)});
  assert.equal((await get(admin,'/'+old+'/0')).status,404);
  assert.equal((await post(review,{decision:'approve'},admin)).status,409);
  assert.equal(await attachEvidence(path),201);
  assert.equal((await post(review,{decision:'approve',revision:old},admin)).status,409);
  assert.equal((await post(review,{decision:'approve'},admin)).status,200);
  assert.equal((await get(admin)).status,404);
  const published=await (await fetch(url+path)).json();
  assert.equal(published.location,'Pune, Maharashtra');
  assert.equal(published.evidenceReviewed,true);
  assert.doesNotMatch(JSON.stringify(published),/Private Street|Sample Recipient|411001|Sibling|revision|contents/);
});

test('offline place and postal checks flag mismatches without treating them as proof',()=>{
  const {checkLocation}=require('../src/campaignChecks');
  const place={city:'Pune',region:'Maharashtra',country:'India',postal:'411001'};
  assert.deepEqual(checkLocation(place),{place:'City and region match',postal:'Format matches'});
  assert.equal(checkLocation({...place,postal:'bad'}).postal,'Format mismatch');
  assert.equal(checkLocation({...place,region:'Kerala'}).place,'City not found in region');
  assert.equal(checkLocation({...place,country:'Unknown'}).place,'Country not found');
});

test('duplicate campaigns require a fresh review and explicit acknowledgement',async()=>{
  const a=await create(false);
  const b=await create(false);
  const endpoint=new URL('/api/evidence'+a,url);
  const details=await (await fetch(endpoint,{headers:{cookie:admin}})).json();
  assert.ok(details.screening.signals.some(s=>s.reason==='Title and story match'));
  assert.ok(details.screening.signals.some(s=>s.reason.includes('File reused') && s.reference===b.slice(1)));
  assert.equal((await post(a+'/review',{decision:'approve'},admin)).status,409);
  const snapshot=details.screening.snapshot;
  assert.equal((await post(a+'/review',{decision:'approve',snapshot,acknowledged:false},admin)).status,409);
  assert.equal((await post(a+'/review',{decision:'approve',snapshot},admin)).status,200);
  const published=await (await fetch(url+a)).json();
  assert.equal(published.titleKey,undefined);
  assert.equal(published.storyKey,undefined);
  assert.equal(published.screening,undefined);
  assert.equal((await post(b+'/review',{decision:'reject',note:'Please clarify ownership',acknowledged:false},admin)).status,200);
});

test('inbox is account-scoped, hides private evidence and persists read status',async()=>{
  const base=new URL('/api/notifications',url);
  const get=cookie=>fetch(base,{headers:{cookie}});
  const read=(cookie,ids,value=true)=>post('/../notifications/read',{ids,read:value},cookie);
  assert.equal((await get('')).status,401);
  const path=await create(false);
  const queue=await (await get(admin)).json();
  assert.ok(queue.some(r=>r.title==='Campaign ready for review'));
  assert.doesNotMatch(JSON.stringify(queue),/Private Street|Sample Recipient|411001|Sibling|contents/);
  assert.equal((await post(path+'/review',{decision:'approve'},admin)).status,200);
  assert.equal((await post(path+'/donate',{amount:100},donor)).status,200);
  const donorRows=await (await get(donor)).json();
  const gift=donorRows.find(r=>r.title==='Contribution recorded');
  assert.ok(gift && !gift.read);
  assert.ok(donorRows.some(r=>r.title==='Funding goal reached'));
  assert.equal((await read(creator,[gift.id])).status,409);
  assert.equal((await read(donor,[gift.id])).status,204);
  assert.equal((await (await get(donor)).json()).find(r=>r.id===gift.id).read,true);
  assert.equal((await read(donor,[gift.id],false)).status,204);
  assert.equal((await (await get(donor)).json()).find(r=>r.id===gift.id).read,false);
  const creatorRows=await (await get(creator)).json();
  assert.ok(creatorRows.some(r=>r.title==='New contribution'));
  assert.ok(creatorRows.some(r=>r.title==='Campaign published'));
  assert.doesNotMatch(JSON.stringify(creatorRows),/donor@example|Private Street|Sample Recipient/);
});

const opsGet=(path,cookie=admin)=>fetch(new URL('/api/'+path,url),{headers:{cookie}});
test('owner detail, health, audit and settings endpoints keep private fields restricted',async()=>{
  const id=(await (await opsGet('users/me',donor)).json())._id;
  for(const path of ['admin/people/'+id,'admin/security','admin/health','admin/settings','admin/projects/'+id]){
    assert.equal((await opsGet(path,donor)).status,403);
    assert.equal((await opsGet(path,'')).status,401);
  }
  const target='/../admin/people/'+id;
  const payload={action:'note',reason:'Owner only test note'};
  assert.equal((await post(target,payload,creator)).status,403);
  assert.equal((await post(target,payload,admin)).status,204);
  const profile=await (await opsGet('admin/people/'+id)).json();
  assert.equal(profile.notes[0].reason,payload.reason);
  assert.doesNotMatch(JSON.stringify(profile),/"password"|digest|ownerStamp|fingerprint|googleId|sessionVersion|"factor"/);
  assert.doesNotMatch(await (await opsGet('notifications',donor)).text(),/Owner only test note/);
  assert.equal((await (await opsGet('admin/health')).json()).ready,true);
  const activity=await (await opsGet('admin/activity')).json();
  assert.ok(activity.rows.some(r=>r.target==='Campaign evidence'));
  assert.ok(activity.rows.some(r=>r.target==='Creator document'));
  assert.doesNotMatch(await (await opsGet('admin/security')).text(),/backup|fingerprint|secret/);
});

test('reports are private, replies notify the requester and stale actions fail',async()=>{
  const path=await create();
  const campaign=path.slice(1);
  const body={subject:'Suspicious image',message:'Please investigate',campaign};
  const result=await post('/../support',body,donor);
  assert.equal(result.status,201);
  const {id}=await result.json();
  assert.equal((await post('/../support',body,donor)).status,409);
  assert.equal((await (await opsGet('support',creator)).json()).rows.length,0);
  assert.equal((await (await opsGet('support?kind=reports')).json()).rows[0].campaign.title,'Books');
  assert.equal((await (await opsGet('support?kind=support')).json()).rows.length,0);
  const reply={version:0,message:'Owner response',priority:'Urgent',status:'Resolved'};
  assert.equal((await post('/../support/'+id,reply,creator)).status,409);
  assert.equal((await post('/../support/'+id,reply,admin)).status,204);
  assert.equal((await post('/../support/'+id,reply,admin)).status,409);
  assert.match(await (await opsGet('notifications',donor)).text(),/Support replied/);
  assert.equal((await post('/../support/'+id,{...reply,version:1},donor)).status,204);
  assert.equal((await (await opsGet('support',donor)).json()).rows[0].status,'Open');
  const action=(name,cookie=admin)=>post('/../admin/projects/'+campaign,{action:name,reason:'Testing'},cookie);
  assert.equal((await action('pause',creator)).status,403);
  assert.equal((await action('feature')).status,204);
  assert.equal((await (await fetch(url+path)).json()).featured,true);
  assert.equal((await action('investigate')).status,204);
  assert.equal((await action('pause')).status,204);
  assert.equal((await action('pause')).status,409);
  assert.equal((await fetch(url+path)).status,404);
  assert.equal((await post(path+'/donate',{amount:1})).status,409);
  assert.equal((await action('resume')).status,204);
  const publicRow=await (await fetch(url+path)).json();
  assert.equal(publicRow.featured,false);
  assert.equal(publicRow.reviews,undefined);
  assert.equal(publicRow.notes,undefined);
});

test('platform revision enforces registration, maintenance, categories and contribution rules',async t=>{
  const project=await create();
  const base=await (await opsGet('admin/settings')).json();
  const save=(settings,cookie=admin)=>post('/../admin/settings',settings,cookie);
  const custom={...base,minimum:50,maxDays:10,categories:['Education'],registration:false,announcement:'Testing'};
  assert.equal((await save(custom,creator)).status,403);
  assert.equal((await save({...custom,categories:[]})).status,400);
  assert.equal((await save(custom)).status,200);
  assert.equal((await save(custom)).status,409);
  const publicConfig=await (await opsGet('config','')).json();
  assert.equal(publicConfig.announcement,'Testing');
  assert.equal(publicConfig.emailFooter,undefined);
  // The login throttling test intentionally exhausts the original instance.
  const instance=createApp({demo:true}).listen(0,'127.0.0.1');
  t.after(()=>instance.close());
  await require('node:events').once(instance,'listening');
  for(const route of ['users/register','identity/complete']){
    const result=await fetch('http://127.0.0.1:'+instance.address().port+'/api/'+route,{method:'POST'});
    assert.equal(result.status,403);
  }
  assert.equal((await post(project+'/donate',{amount:5})).status,400);
  const submission={title:'Blocked',description:'Test',goal:500,endDate:new Date(Date.now()+86400000),category:'Health'};
  assert.equal((await post('/',submission,creator)).status,400);
  assert.equal((await save({...custom,version:1,maintenance:true})).status,200);
  assert.equal((await post('/',submission,creator)).status,503);
  assert.equal((await save({...custom,version:2,donationsPaused:true})).status,200);
  assert.equal((await post(project+'/donate',{amount:60})).status,503);
  assert.equal((await save({...base,version:3})).status,200);
  assert.equal((await post(project+'/donate',{amount:60})).status,200);
});

test('private settings, sanitized creator page, account lifecycle and live updates',async t=>{
  const outbox=[];
  const google={sub:'profile-test',email_verified:true,hd:'example.test'};
  const providers={channels:['email'],clientId:'test-client',googleUser:async()=>google,
    send:async()=>({proof:'mock'}),check:async(row,code)=>code==='456784',updates:async(...args)=>outbox.push(args)};
  const instance=createApp({providers}).listen(0,'127.0.0.1');
  t.after(()=>instance.close());
  await require('node:events').once(instance,'listening');
  const root='http://127.0.0.1:'+instance.address().port+'/api/';
  let cookie='';
  const send=(path,body)=>fetch(root+path,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const get=path=>fetch(root+path,{headers:{cookie}});
  const details={name:'Sample',password:'long-practice-password',role:'creator',email:'private@example.test'};
  const signup=await send('users/register',details);
  assert.equal(signup.status,201);
  cookie=signup.headers.get('set-cookie').split(';')[0];
  const id=(await signup.json())._id;
  const page='profile/creator/'+id;
  assert.equal((await get(page)).status,404);
  assert.equal((await send('profile',{website:'javascript:alert(1)'})).status,400);
  assert.equal((await send('profile',{publicPage:true,city:'Pune',bio:'Sample story',anonymous:false,language:'te-IN',support:true})).status,200);
  const photo=await require('sharp')({create:{width:16,height:10,channels:3,background:'#abc'}}).png().toBuffer();
  assert.equal((await fetch(root+'profile/avatar',{method:'POST',headers:{cookie,'Content-Type':'image/png'},body:photo})).status,200);
  const visible=await (await get(page)).json();
  assert.match(visible.avatar,/^data:image\/jpeg/);
  assert.equal(visible.bio,'Sample story');
  assert.doesNotMatch(JSON.stringify(visible),/Pune|private@|sessionVersion|password|preferences/);
  assert.equal((await (await get('profile/preferences')).json()).anonymous,false);
  assert.equal((await send('profile',{showLocation:true})).status,200);
  assert.equal((await (await get(page)).json()).location,'Pune');
  assert.doesNotMatch(await (await get('profile/export')).text(),/"password"|sessionVersion|googleId|digest/);
  const req={app:{locals:{providers,demo:false}}};
  const {notify}=require('../src/updates');
  const controller=new AbortController();
  t.after(()=>controller.abort());
  const stream=await fetch(root+'notifications/stream',{headers:{cookie},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)])});
  const reader=stream.body.getReader();
  assert.match(new TextDecoder().decode((await reader.read()).value),/connected\n\n/);
  await notify(req,id,'support');
  assert.match(new TextDecoder().decode((await reader.read()).value),/data: update\n\n/);
  controller.abort();
  assert.equal(outbox.length,0);
  const proof=await send('identity/link/send',{channel:'email',destination:details.email});
  assert.equal(proof.status,200);
  const challenge=(await proof.json()).challenge;
  assert.equal((await send('identity/verify',{challenge,code:'456784'})).status,401);
  assert.equal((await send('identity/link/verify',{challenge,code:'456784'})).status,200);
  assert.ok((await (await get('profile')).json()).emailVerifiedAt);
  async function link(email){
    const nonce=await send('identity/nonce',{});
    google.nonce=(await nonce.json()).nonce;
    google.email=email;
    const previous=cookie;
    cookie+='; '+nonce.headers.get('set-cookie').split(';')[0];
    const result=await send('identity/link/google',{credential:'mock'});
    cookie=previous;
    return result.status;
  }
  assert.equal(await link('other@example.test'),403);
  assert.equal(await link(details.email),200);
  assert.equal((await (await get('profile')).json()).google,true);
  await notify(req,id,'reviews');
  await notify(req,id,'support');
  assert.equal(outbox.length,1);
  assert.match(outbox[0][1],/సహాయ/);
  await send('profile',{support:false});
  await notify(req,id,'support');
  assert.equal(outbox.length,1);
  const close=(action,password)=>send('profile/close',{action,confirm:action,password});
  assert.equal((await close('DELETE','wrong')).status,403);
  assert.equal((await close('DEACTIVATE',details.password)).status,204);
  assert.equal((await get(page)).status,404);
  assert.equal((await get('profile')).status,401);
  const login=await send('users/login',details);
  assert.equal(login.status,200);
  cookie=login.headers.get('set-cookie').split(';')[0];
  assert.equal((await get(page)).status,200);
  assert.equal((await close('DELETE',details.password)).status,204);
  assert.equal((await get('profile')).status,401);
  assert.equal((await get(page)).status,404);
});

test('owner verification cannot replace the admin email or issue a login session',async t=>{
  const email='reviewer@example.test';
  const hash=await require('bcryptjs').hash('owner-password-for-testing',10);
  const providers={channels:['email'],send:async()=>({proof:'mock'}),check:async()=>true};
  const instance=createApp({providers,owner:async()=>({email,hash})}).listen(0,'127.0.0.1');
  t.after(()=>instance.close());
  await require('node:events').once(instance,'listening');
  const root='http://127.0.0.1:'+instance.address().port+'/api/';
  const send=(path,body,cookie='')=>fetch(root+path,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const login=await send('users/admin-login',{email,password:'owner-password-for-testing'});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  assert.equal((await send('profile/close',{action:'DELETE',confirm:'DELETE'},cookie)).status,403);
  assert.equal((await send('identity/link/send',{channel:'email',destination:'other@example.test'},cookie)).status,403);
  await require('../routes/identity').Challenge.updateOne({target:email},{retryAt:new Date(0)});
  const start=await send('identity/link/send',{channel:'email',destination:email},cookie);
  const proof={challenge:(await start.json()).challenge,code:'123456'};
  assert.equal((await send('identity/verify',proof)).status,401);
  const finish=await send('identity/link/verify',proof,cookie);
  assert.equal(finish.status,200);
  assert.equal(finish.headers.get('set-cookie'),null);
});
