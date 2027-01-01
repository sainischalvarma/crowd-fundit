const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { MongoMemoryReplSet } = require('mongodb-memory-server-core');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const sharp = require('sharp');

test('mobile creator submits, revises and receives approval', async t => {
  let db, server, browser, vite;
  t.after(async () => {
    await browser?.close();
    await vite?.close();
    server?.close();
    await mongoose.disconnect();
    await db?.stop();
  });
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(db.getUri());
  server = require('node:http').createServer();
  server.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  process.chdir(require('node:path').resolve(__dirname, '../..'));
  vite = await (await import('vite')).createServer({
    mode: 'demo', cacheDir: 'node_modules/.vite-test',
    server: { host: '127.0.0.1', port: 5187, proxy: {
      '/api': 'http://127.0.0.1:' + server.address().port
    }}
  });
  await vite.listen();
  const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
  process.env.FRONTEND_ORIGIN = origin;
  const password = require('node:crypto').randomBytes(16).toString('hex');
  const email = 'reviewer@example.test';
  const hash = await require('bcryptjs').hash(password,10);
  server.on('request', createApp({ demo: true, practiceKeys:{verification:require('node:crypto').randomBytes(32)}, owner: async () => ({email,hash}) }));
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const creator = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const admin = await browser.newPage();
  for (const page of [creator, admin]) page.setDefaultTimeout(12000);
  assert.equal((await creator.request.post(origin + '/api/users/register', {
    data: { name: 'Sample Creator', role: 'creator', email: 'creator@example.test', password }
  })).status(), 201);
  const visitor=await browser.newPage({viewport:{width:375,height:812}});
  visitor.setDefaultTimeout(10000);
  visitor.on('pageerror',err=>console.log('Public page failed',err.message.slice(0,150)));
  for(const [route,heading] of [['about','Sai Nischal Varma'],['status','Campaign directory and API responding'],['help','Help centre'],['start','Getting started']]){
    await visitor.goto(origin+'/'+route);
    await visitor.getByRole('heading',{name:heading,exact:true}).first().waitFor();
    assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(route==='help'){
      await visitor.getByPlaceholder('Search help articles').fill('passkey');
      assert.equal(await visitor.locator('.hub details').count(),1);
    }
  }
  await visitor.getByRole('button',{name:'Start a campaign'}).click();
  await visitor.getByText('Next step').click();
  await visitor.getByText(/Prepare evidence/).waitFor();
  await visitor.close();
  await admin.goto(origin + '/admin-dashboard');
  await admin.getByLabel('Admin email').fill(email);
  await admin.getByLabel('Admin password').fill(password);
  await admin.getByRole('button',{name:'Open admin dashboard'}).click();
  await admin.waitForURL(origin + '/admin-dashboard');
  await admin.getByRole('navigation',{name:'Administration'}).waitFor();
  const click = (page, text) => page.getByText(text, { exact: true }).click();
  const visible = (page, text) => page.getByText(text, { exact: true }).waitFor();
  await creator.goto(origin + '/creator-dashboard');
  await creator.locator('.creator-banner').waitFor();
  for (const width of [390, 1024, 1536]) {
    await creator.setViewportSize({width,height:844});
    const box = await creator.locator('.creator-space > div').boundingBox();
    assert.ok(box.x > 10 && Math.abs(width - 2*box.x - box.width)<2);
    assert.ok(await creator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await creator.setViewportSize({width:390,height:844});
  await creator.getByRole('link',{name:'My donations',exact:true}).click();
  await visible(creator,'Donation history');
  await creator.locator('.workspace-toggle').click();
  await click(creator, 'Verification');
  const buffer = await sharp({ create: { width: 100, height: 80, channels: 3, background: '#73e5cd' } }).png().toBuffer();
  for (const first of [true, false]) {
    await creator.getByLabel('Choose verification documents').setInputFiles({
      name: 'fiction.png', mimeType: 'image/png', buffer
    });
    await creator.getByLabel(/fictional documents/).check();
    assert.ok(await creator.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await click(creator, first ? 'Submit for review' : 'Resubmit documents');
    await visible(creator, 'Awaiting review');
    if (first) {
      const visitor=await browser.newPage({viewport:{width:375,height:812}});
  visitor.setDefaultTimeout(10000);
  visitor.on('pageerror',err=>console.log('Public page failed',err.message.slice(0,150)));
  for(const [route,heading] of [['about','Sai Nischal Varma'],['status','Campaign directory and API responding'],['help','Help centre'],['start','Getting started']]){
    await visitor.goto(origin+'/'+route);
    await visitor.getByRole('heading',{name:heading,exact:true}).first().waitFor();
    assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(route==='help'){
      await visitor.getByPlaceholder('Search help articles').fill('passkey');
      assert.equal(await visitor.locator('.hub details').count(),1);
    }
  }
  await visitor.getByRole('button',{name:'Start a campaign'}).click();
  await visitor.getByText('Next step').click();
  await visitor.getByText(/Prepare evidence/).waitFor();
  await visitor.close();
  await admin.goto(origin + '/admin-dashboard');
      await click(admin, 'Creator reviews');
    } else await click(admin, 'Refresh');
    const link = admin.getByRole('link', { name: /Document 1/ });
    const file = await admin.request.get(await link.getAttribute('href').then(href => new URL(href, origin).href));
    assert.equal(file.status(), 200);
    assert.equal((await sharp(await file.body()).metadata()).format, 'jpeg');
    if (first) await admin.getByLabel(/Feedback for the creator/).fill('Please upload a clearer image.');
    await admin.getByLabel(/I reviewed/).check();
    await click(admin, first ? 'Request changes' : 'Approve documents');
    await visible(admin, first ? 'Feedback sent. Documents removed.' : 'Review approved. Documents removed.');
    await click(creator, 'Refresh');
    await visible(creator, first ? 'Changes requested' : 'Documents approved');
  }
  await admin.setViewportSize({width:390,height:844});
  const tab = async text => {
    const toggle = admin.locator('.workspace-toggle');
    if (await toggle.isVisible()) await toggle.click();
    await admin.getByRole('navigation',{name:'Administration'}).getByText(text,{exact:true}).click();
  };
  await tab('Overview');
  await admin.getByLabel('Date range').selectOption('7');
  await admin.locator('.ops-empty').waitFor();
  for (const width of [390, 1024, 1536, 1920]) {
    await admin.setViewportSize({width,height:844});
    const bounds = await admin.locator('.admin-workspace > div').boundingBox();
    assert.ok(bounds.x > 10 && Math.abs(width - 2*bounds.x - bounds.width) < 2);
    assert.ok(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await admin.setViewportSize({width:390,height:844});
  for (const name of ['Campaigns','Transactions','Risk alerts']) {
    await tab(name);
    await visible(admin, 'No records to show.');
  }
  await tab('Accounts');
  await admin.getByLabel('Search records').fill('Sample Creator');
  await visible(admin, 'Sample Creator');
  const download = admin.waitForEvent('download');
  await click(admin, 'Export CSV (1)');
  assert.equal((await download).suggestedFilename(), 'crowdfundit-accounts.csv');
  assert.ok(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const action of ['Suspend','Restore']) {
    await click(admin, action);
    await admin.getByLabel('Reason for access change').fill('Demo ' + action);
    await click(admin, 'Confirm change');
    await visible(admin, action === 'Suspend' ? 'Restore' : 'Suspend');
    assert.equal((await creator.request.get(origin + '/api/users/me')).status(), 401);
  }
  await tab('Admin activity');
  await visible(admin,'Demo Restore');
  await visible(admin,'Demo Suspend');
  await visible(admin,'approved');
  assert.equal((await creator.request.post(origin+'/api/users/login',{
    data:{email:'creator@example.test',password}
  })).status(),200);
  await creator.goto(origin+'/create-campaign');
  await creator.getByPlaceholder(/compelling title/).fill('Community classroom');
  await creator.getByText(/Autosaved on this device/).waitFor();
  await creator.reload();
  await click(creator,'Load saved draft');
  assert.equal(await creator.getByPlaceholder(/compelling title/).inputValue(),'Community classroom');
  await creator.getByPlaceholder(/Briefly describe/).fill('A community space for learners.');
  await creator.getByLabel('Select campaign category').selectOption({index:1});
  await creator.getByPlaceholder('10000').fill('20000');
  await creator.locator('input[type=date]').fill(new Date(Date.now()+10*86400000).toISOString().slice(0,10));
  await click(creator,'Next');
  await creator.getByPlaceholder(/detailed description/).fill('Help us supply classroom desks.');
  await creator.evaluate(()=>Object.defineProperty(window,'LanguageModel',{value:undefined,configurable:true}));
  await click(creator,'Rewrite or translate');
  await click(creator,'Preview on device');
  await click(creator,'Use this version');
  await click(creator,'Undo rewrite');
  assert.equal(await creator.getByPlaceholder(/detailed description/).inputValue(),'Help us supply classroom desks.');
  await click(creator,'Use as summary');
  await visible(creator,'Undo summary');
  if(process.env.JOURNAL_PREVIEW_DIR)await creator.locator('.coach').screenshot({
    path:require('node:path').join(process.env.JOURNAL_PREVIEW_DIR,'assistant.png')});
  await click(creator,'Preview story');
  await click(creator,'Edit story');
  await creator.getByLabel('Upload campaign images').setInputFiles(['one','two'].map(name=>({name:name+'.png',mimeType:'image/png',buffer})));
  await creator.getByLabel('YouTube video link (optional)').fill('https://youtu.be/abcdefghijk');
  assert.ok(await creator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click(creator,'Next');
  await click(creator,'Next');
  for(const [key,value] of Object.entries({city:'Pune',region:'Maharashtra',country:'India',address:'Fictional Street',
    postal:'411001',beneficiary:'Fictional Recipient',relationship:'Sibling'})){
    await creator.locator('input[name='+key+']').fill(value);
  }
  for(const name of ['photo','documents']){
    await creator.locator('input[name='+name+']').setInputFiles({name:'fiction.png',mimeType:'image/png',buffer});
  }
  await click(creator,'Check location');
  await creator.getByText(/City and region match/).waitFor();
  await creator.getByLabel(/permission to submit/).check();
  assert.ok(await creator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click(creator,'Submit for review');
  await creator.getByText(/Evidence expires/).waitFor();
  await tab('Notifications');
  await admin.getByRole('link',{name:/Campaign ready for review/}).click();
  await click(admin,'Review private evidence');
  await admin.getByText(/Fictional Recipient/).waitFor();
  assert.equal(await admin.getByRole('button',{name:'Approve and publish'}).isDisabled(),true);
  await admin.getByLabel(/I reviewed this evidence/).check();
  await visible(admin,'One file fills multiple evidence slots');
  assert.equal(await admin.getByRole('button',{name:'Approve and publish'}).isDisabled(),true);
  await admin.getByLabel(/I checked the flagged details/).check();
  await click(admin,'Approve and publish');
  await visible(admin,'Campaign published.');
  const published=await require('../models/Campaign').findOne({title:'Community classroom'});
  await creator.goto(origin+'/campaign/'+published.id);
  await visible(creator,'Pune, Maharashtra');
  assert.equal(await creator.getByText(/Fictional Recipient/).count(),0);
  const campaign = await require('../models/Campaign').create({
    title:'Practice library', description:'Books', goal:1000, status:'active',
    category:'Education', creator:'other', endDate:new Date(Date.now()+86400000)
  });
  const donor=await browser.newPage({viewport:{width:390,height:844}});
  donor.setDefaultTimeout(10000);
  const credentials={email:'donor@example.test',password};
  const signup=await donor.request.post(origin+'/api/users/register',{
    data:{...credentials,name:'Sample Donor',role:'donor'}
  });
  assert.equal(signup.status(),201);
  const original=(await signup.json())._id;
  const other=await browser.newPage();
  assert.equal((await other.request.post(origin+'/api/users/login',{data:credentials})).status(),200);
  const change=origin+'/api/users/me/become-creator';
  assert.equal((await donor.request.post(change,{data:{role:'admin'}})).status(),400);
  assert.equal((await admin.request.post(change,{data:{confirm:true}})).status(),403);
  await donor.goto(origin+'/donor-dashboard');
  const donorTab=async name=>{
    await donor.locator('.workspace-toggle').click();
    await donor.getByRole('navigation',{name:'Donor workspace'}).getByRole('link',{name,exact:true}).click();
    await donor.locator('.workspace-toggle[aria-expanded=false]').waitFor();
  };
  await donor.getByLabel('Save Practice library').click();
  await donorTab('Saved campaigns');
  await donor.getByLabel('Unsave Practice library').waitFor();
  await donor.goto(origin+'/campaign/'+campaign.id);
  await click(donor,'Back this project');
  assert.ok(await donor.getByLabel('Hide my name from the creator').isChecked());
  await donor.getByRole('button',{name:'₹100',exact:true}).click();
  await click(donor,'Confirm demo contribution');
  await visible(donor,'Contribution recorded');
  await donor.goto(origin+'/donor-dashboard');
  await visible(donor,'Recent donations');
  for (const width of [360, 1024, 1536]) {
    await donor.setViewportSize({width,height:844});
    const box=await donor.locator('.donor-space > div').boundingBox();
    assert.ok(box.x>10 && Math.abs(width-2*box.x-box.width)<2);
    assert.ok(await donor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await donor.setViewportSize({width:390,height:844});
  await donorTab('My donations');
  await donor.getByLabel('Search donations').fill('library');
  const csv=donor.waitForEvent('download');
  await click(donor,'Export CSV');
  assert.equal((await csv).suggestedFilename(),'giving-report.csv');
  await donorTab('My impact');
  await donor.locator('.donor-bar').click();
  await visible(donor,'Clear Education filter ×');
  await donorTab('Campaign updates');
  await visible(donor,'Practice library ↗');
  await donorTab('Notifications');
  await visible(donor,'Messages and reminders');
  await visible(donor,'Contribution recorded');
  await click(donor,'Mark all as read');
  await visible(donor,'Mark unread');
  await donor.reload();
  await visible(donor,'Mark unread');
  await click(donor,'Mark unread');
  await visible(donor,'Mark read');
  await donor.reload();
  await visible(donor,'Mark read');
  await donor.getByRole('link',{name:'Notifications, 1 unread'}).click();
  await donor.getByRole('link',{name:/Contribution recorded/}).click();
  await visible(donor,'Donation history');
  await donorTab('Achievements');
  const badge=donor.waitForEvent('download');
  await click(donor,'Download card');
  assert.equal((await badge).suggestedFilename(),'achievement.svg');
  await donorTab('Settings');
  const privacySaved=donor.waitForResponse(r=>r.url().endsWith('/api/profile')&&r.request().method()==='POST'&&r.ok());
  await donor.getByLabel(/Hide my name from creators/).uncheck();
  await privacySaved;
  await donor.goto(origin+'/campaign/'+campaign.id);
  await click(donor,'Back this project');
  await donor.locator('.checkout-privacy input:enabled:not(:checked)').waitFor();
  assert.equal(await donor.getByLabel('Hide my name from the creator').isChecked(),false);
  await donor.goto(origin+'/donor-dashboard?tab=settings');
  await click(donor,'Sign out other sessions');
  await visible(donor,'Other sessions signed out.');
  assert.equal((await other.request.get(origin+'/api/users/me')).status(),401);
  await click(donor,'Become a creator');
  await donor.getByLabel(/permanent account change/).check();
  await click(donor,'Enable fundraising');
  await donor.waitForURL(origin+'/creator-dashboard');
  const upgraded=await (await donor.request.get(origin+'/api/users/me')).json();
  assert.equal(upgraded._id,original);
  assert.equal(upgraded.role,'creator');
  await donor.goto(origin+'/donor-dashboard?tab=donations');
  await donor.getByRole('link',{name:/Practice library/}).waitFor();
  await creator.goto(origin+'/campaign/'+campaign.id);
  await click(creator,'Back this project');
  await creator.getByRole('button',{name:'₹100',exact:true}).click();
  await click(creator,'Confirm demo contribution');
  await visible(creator,'Contribution recorded');
  await creator.goto(origin+'/creator-dashboard?tab=giving');
  await visible(creator,'Practice library ↗');
  await creator.getByRole('link',{name:'Fundraising',exact:true}).click();
  await creator.locator('.creator-stats').waitFor();
  assert.equal(await creator.locator('.creator-stats strong').first().innerText(),'₹0');
  await require('../models/Donation').create({
    amount: 125, donor: new mongoose.Types.ObjectId(), campaign: new mongoose.Types.ObjectId(),
    paymentMethod:'demo', transactionId:'DEMO-' + require('node:crypto').randomUUID()
  });
  await tab('Overview');
  await admin.getByLabel('Date range').selectOption('7');
  await admin.locator('.ops-bars button').first().waitFor();
  assert.equal(await admin.locator('.ops-bars button').count(), 7);

  if(process.env.ADMIN_PREVIEW_DIR){
    const path=require('node:path');
    await admin.setViewportSize({width:1440,height:1000});
    await admin.screenshot({path:path.join(process.env.ADMIN_PREVIEW_DIR,'owner-overview.png')});
    await admin.setViewportSize({width:390,height:844});
  }
  await tab('Analytics');
  await admin.getByLabel('Performance period').selectOption('7');
  const reportDownload=admin.waitForEvent('download');
  await admin.locator('.pulse-panel').getByRole('button',{name:'Export CSV'}).click();
  assert.match((await reportDownload).suggestedFilename(),/^campaigns-.*csv$/);
  await visible(admin,'New campaigns by category');
  await tab('Security centre');
  await visible(admin,'Owner activity and account alerts');
  await tab('System health');
  await visible(admin,'Database');
  await tab('Platform settings');
  await admin.getByLabel('Announcement banner').fill('Test maintenance notice');
  admin.once('dialog',dialog=>dialog.accept());
  await click(admin,'Save platform settings');
  await visible(admin,'Platform settings saved.');
  await donor.goto(origin+'/campaign/'+campaign.id);
  await visible(donor,'Test maintenance notice');
  await click(donor,'Report this campaign');
  await donor.getByLabel('Subject').fill('Check supporting evidence');
  await donor.getByLabel('Details').fill('Please verify this test case.');
  await click(donor,'Submit report');
  await visible(donor,'Request received. Follow the conversation below.');
  await tab('Risk alerts');
  await admin.locator('.pulse-panel summary').filter({hasText:campaign.title}).click();
  await admin.getByLabel('Review note for '+campaign.title).fill('Checking the supporting evidence');
  await admin.locator('.pulse-panel').getByRole('button',{name:'Investigating'}).click();
  await visible(admin,'Review saved');
  await tab('Reported campaigns');
  await admin.locator('.ops summary').first().click();
  await admin.getByLabel('Reply',{exact:true}).fill('We are investigating this report.');
  await admin.getByLabel('Update status').selectOption('Investigating');
  if(process.env.ADMIN_PREVIEW_DIR)await admin.screenshot({
    path:require('node:path').join(process.env.ADMIN_PREVIEW_DIR,'owner-report.png'),fullPage:true
  });
  const inboxUpdate=donor.waitForResponse(async response=>response.url().endsWith('/api/notifications') &&
    response.ok() && (await response.json()).some(event=>event.title==='Support replied'),{timeout:10000});
  await click(admin,'Send reply');
  await inboxUpdate;
  await visible(admin,'Reply sent.');
  await admin.getByRole('link',{name:/Inspect Practice library/}).click();
  await admin.locator('select[name=action]').selectOption('pause');
  await admin.getByLabel('Note or reason').fill('Paused for review');
  await click(admin,'Confirm action');
  await visible(admin,'Saved to admin activity.');
  await admin.locator('select[name=action] option[value=resume]').waitFor({state:'attached'});
  assert.equal((await donor.request.get(origin+'/api/campaigns/'+campaign.id)).status(),404);
  await admin.locator('select[name=action]').selectOption('resume');
  await admin.getByLabel('Note or reason').fill('Investigation complete');
  await click(admin,'Confirm action');
  await admin.locator('select[name=action] option[value=pause]').waitFor({state:'attached'});
  await donor.reload();
  await donor.locator('.ops summary').first().click();
  await visible(donor,'We are investigating this report.');
  for(const page of [donor,admin]) assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const detail=origin+'/campaign/'+published.id;
  await donor.goto(detail);
  await click(donor,'Follow campaign');
  await visible(donor,'Unfollow campaign');
  await donor.getByLabel('Ask the creator').fill('Will the library be accessible?');
  await click(donor,'Send question');
  await visible(donor,'Question sent privately.');
  await click(donor,'Share campaign & QR code');
  const transparency=donor.waitForEvent('download');
  await click(donor,'Download transparency report');
  assert.equal((await transparency).suggestedFilename(),'campaign-transparency.txt');
  const qr=donor.waitForEvent('download');
  await click(donor,'Download QR');
  assert.equal((await qr).suggestedFilename(),'campaign-qr.svg');
  await creator.goto(detail+'#journal');
  await creator.getByRole('button',{name:'View photo 2'}).click();
  await creator.getByRole('link',{name:/Watch on YouTube/}).waitFor();
  await creator.getByLabel('Private reply').fill('Yes, the room has step-free access.');
  await click(creator,'Reply privately');
  await visible(creator,'Reply sent.');
  await donor.getByLabel('Follow-up message').waitFor();
  await donor.getByLabel('Follow-up message').fill('Will there be large print books?');
  await click(donor,'Send privately');
  await creator.getByText('Will there be large print books?',{exact:true}).waitFor();
  await click(creator,'Block messages');
  await visible(creator,'Messaging paused.');
  await click(creator,'Unblock messages');
  await creator.getByLabel('Follow-up message').waitFor();
  await creator.getByLabel('Public update').fill('Our fictional classroom now has desks.');
  await creator.getByLabel(/Public photo/).setInputFiles({name:'update.png',mimeType:'image/png',buffer});
  await click(creator,'Send for review');
  await creator.getByText(/Submitted for owner review/).waitFor();
  await admin.goto(origin+'/admin-dashboard?tab=review');
  await click(admin,'Community classroom · Progress update');
  await click(admin,'Approve change');
  await visible(admin,'Change published.');
  await donor.reload();
  await visible(donor,'Our fictional classroom now has desks.');
  await donor.getByText(/step-free access/).waitFor();
  if(process.env.JOURNAL_PREVIEW_DIR){
    await donor.setViewportSize({width:1366,height:900});
    await donor.locator('#journal').screenshot({path:require('node:path').join(process.env.JOURNAL_PREVIEW_DIR,'campaign.png')});
    await donor.setViewportSize({width:390,height:844});
  }
  await donor.getByPlaceholder('Leave a message of support').fill('So excited for these students!');
  await click(donor,'Submit encouragement');
  await visible(donor,'Sent for moderation.');
  await admin.goto(origin+'/admin-dashboard?tab=review');
  await click(admin,'Publish message');
  await visible(admin,'Message approved');
  await donor.reload();
  await visible(donor,'So excited for these students!');
  await donor.goto(origin+'/explore');
  await donor.getByLabel('Search campaigns').fill('classrom');
  await donor.locator('.fund-grid').getByRole('link',{name:/Community classroom/}).first().waitFor();
  assert.ok(await donor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await donor.goto(origin+'/donor-dashboard?tab=updates');
  await donor.getByRole('link',{name:/Community classroom · View timeline/}).waitFor();
  for(const page of [donor,creator,admin])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await creator.goto(origin+'/profile');
  await creator.getByLabel('Your story').waitFor();
  await click(creator,'Invite a friend');
  await creator.getByLabel('Invitation link').waitFor();
  assert.match(await creator.getByLabel('Invitation link').inputValue(),/api\/invite\//);
  assert.ok(await creator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await creator.getByLabel('Your story').fill('Our fictional library project');
  await creator.getByRole('button',{name:'Save profile'}).click();
  await creator.getByText('Profile saved.').waitFor();
  await creator.getByLabel('Publish my creator page').check();
  const creatorPreview=creator.getByRole('link',{name:'View public page'});
  await creatorPreview.click();
  await creator.getByText('Our fictional library project').waitFor();
  assert.ok(await creator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await creator.goto(origin+'/profile');
  await creator.getByRole('link',{name:/Account security/}).click();
  await click(creator,'Change password');
  await creator.getByLabel('Current password').fill(password);
  await creator.locator('[name=password]').fill(password+'new');
  await creator.locator('[name=confirm]').fill(password+'new');
  await click(creator,'Save and sign out');
  await creator.waitForURL(origin+'/login');
  await click(creator,'Password');
  await click(creator,'Forgot password?');
  await creator.getByLabel('Email address').fill('creator@example.test');
  await click(creator,'Get reset code');
  const preview=await creator.getByText(/Practice code ·/).innerText();
  await creator.getByLabel('Reset code',{exact:true}).fill(preview.slice(-6));
  await creator.locator('[name=password]').fill(password);
  await creator.locator('[name=confirm]').fill(password);
  await creator.getByRole('button',{name:'Reset password'}).click();
  await visible(creator,'Password updated');

  await admin.goto(origin+'/security');
  await click(admin,'Set up authenticator');
  await admin.getByLabel('Current password').fill(password);
  await click(admin,'Show setup key');
  const {TOTP,Secret}=require('otpauth');
  const secret=Secret.fromBase32(await admin.locator('code').innerText());
  const otp=new TOTP({secret});
  await admin.getByLabel('I saved my recovery codes').check();
  await admin.getByLabel('Authenticator code').fill(otp.generate());
  await click(admin,'Enable and sign out');
  await admin.waitForURL(origin+'/admin');
  await admin.getByLabel('Admin email').fill(email);
  await admin.getByLabel('Admin password').fill(password);
  await click(admin,'Open admin dashboard');
  await admin.getByLabel(/Authenticator or recovery code/).fill(otp.generate({timestamp:Date.now()+30000}));
  await click(admin,'Open admin dashboard');
  await admin.waitForURL(origin+'/admin-dashboard');
  await admin.goto(origin+'/security');
  await click(admin,'Sign out everywhere');
  await click(admin,'Confirm sign out');
  await admin.waitForURL(origin+'/admin');
});
