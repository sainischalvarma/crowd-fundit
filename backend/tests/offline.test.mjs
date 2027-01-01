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
});
