import {test} from 'node:test';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {preview} from 'vite';

test('mobile showcase can reconnect without caching account data',async t=>{
  const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4248,strictPort:true}});
  t.after(()=>server.httpServer.close());
  const browser=await chromium.launch({channel:'chrome'});
  t.after(()=>browser.close());
  const p=await browser.newPage({baseURL:'http://127.0.0.1:4248',viewport:{width:375,height:820}});
  p.setDefaultTimeout(12000);
  await p.goto('/explore');
  const menu=p.getByRole('button',{name:'Menu'});
  await menu.click();
  await p.getByLabel('Language',{exact:true}).selectOption('te');
  await p.getByRole('heading',{name:'ప్రచారాలను చూడండి'}).waitFor();
  await menu.click();
  await p.getByRole('button',{name:'Use dark theme'}).click();
  await p.reload();
  await p.getByRole('heading',{name:'ప్రచారాలను చూడండి'}).waitFor();
  await p.getByRole('button',{name:'Use light theme'}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.setViewportSize({width:1440,height:900});
  await p.getByLabel('Language',{exact:true}).selectOption('hi');
  await p.getByRole('heading',{name:'अभियान देखें'}).waitFor();
  await p.getByLabel('Language',{exact:true}).selectOption('en');
  await p.setViewportSize({width:375,height:820});
  t.diagnostic(await p.evaluate(async()=>JSON.stringify({
    rewrite:await window.LanguageModel?.availability?.()||'unsupported',
    hindi:await window.Translator?.availability?.({sourceLanguage:'en',targetLanguage:'hi'})||'unsupported',
    telugu:await window.Translator?.availability?.({sourceLanguage:'en',targetLanguage:'te'})||'unsupported'
  })));
  await p.getByLabel('Search campaigns').fill('readign');
  await p.locator('.fund-grid').getByText(/Community reading room/).first().waitFor();
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const paths=await p.evaluate(async()=>Promise.all((await caches.keys()).map(async key=>
    (await (await caches.open(key)).keys()).map(r=>new URL(r.url).pathname))));
  assert.deepEqual(paths,[['/offline.html']]);
  await p.context().setOffline(true);
  await p.reload();
  await p.getByText(/You’re offline/).waitFor();
  await p.context().setOffline(false);
  await p.reload();
  await p.getByLabel('Search campaigns').waitFor();
  await p.goto('/campaign/reading-room');
  await p.getByText('Translate English story').click();
  await p.evaluate(()=>{
    Object.defineProperty(window,'Translator',{configurable:true,value:{
      availability:async()=>'available',
      create:async()=>({translate:async()=>new Promise(()=>{}),destroy(){}})
    }});
  });
  await p.clock.install();
  await p.getByText('Preview on device').click();
  await p.clock.fastForward(61000);
  await p.getByText(/Translation took too long/).waitFor();
  assert.equal(await p.getByText('Preview on device').isEnabled(),true);
  await p.evaluate(()=>Object.defineProperty(window,'Translator',{value:undefined}));
  await p.getByText('Preview on device').click();
  await p.getByText(/Translation unavailable/).waitFor();
});
