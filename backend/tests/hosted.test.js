const {test} = require('node:test');
const assert = require('node:assert/strict');
const {MongoMemoryReplSet} = require('mongodb-memory-server-core');
const mongoose = require('mongoose');
const express = require('express');

test('hosted API checks readiness before enabling login, sessions and role dashboards', async t => {
  const db = await MongoMemoryReplSet.create({replSet:{count:1}});
  let server;
  t.after(async()=>{
    server?.close();
    await mongoose.disconnect();
    await db.stop();
  });
  Object.assign(process.env,{
    NODE_ENV:'production',VERCEL:'1',CROWDFUNDIT_LIVE:'false',
    FRONTEND_ORIGIN:'https://example.test',MONGODB_URI:db.getUri(),
    VERIFICATION_KEY_HEX:require('node:crypto').randomBytes(32).toString('hex'),
    ADMIN_EMAIL:'admin@example.test',
    ADMIN_PASSWORD_HASH:await require('bcryptjs').hash('test-owner-password',10)
  });
  const {default:handler} = await import('../../api/server.js');
  const app = express();
  app.use(handler);
  await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve)});
  const url = 'http://127.0.0.1:'+server.address().port+'/api/';
  assert.equal((await fetch(url+'health/ready')).status,200);
  assert.equal((await fetch(url+'identity/options')).status,503);
  process.env.CROWDFUNDIT_LIVE='true';
  assert.equal((await (await fetch(url+'identity/options')).json()).demo,false);
  for (const [role,path] of [['donor','users/me/donations'],['creator','campaigns/mine'],['admin','admin/overview?days=7']]) {
    const response=await fetch(url+'users/'+(role==='admin'?'admin-login':'register'),{
      method:'POST',headers:{'Content-Type':'application/json',Origin:process.env.FRONTEND_ORIGIN},
      body:JSON.stringify({role,email:role+'@example.test',name:role,password:'test-owner-password'})
    });
    assert.ok(response.ok,role+' '+response.status);
    const cookie=response.headers.get('set-cookie');
    assert.match(cookie,/Secure/);
    assert.match(cookie,/HttpOnly/);
    const headers={Cookie:cookie.split(';')[0]};
    assert.equal((await fetch(url+path,{headers})).status,200);
    if(role!=='admin')assert.equal((await fetch(url+'admin/overview',{headers})).status,403);
  }
});
