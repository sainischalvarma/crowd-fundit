const fs = require('node:fs/promises');
const path = require('node:path');
const { createInterface } = require('node:readline/promises');
const { Writable } = require('node:stream');

async function setup() {
  if (!process.stdin.isTTY) throw new Error('Use an interactive terminal.');
  const file = path.join(__dirname, '..', '.env');
  const original = await fs.readFile(file, 'utf8');
  const env = require('dotenv').parse(original);
  const account = env.TWILIO_ACCOUNT_SID;
  const service = env.TWILIO_VERIFY_SERVICE_SID;
  if (!/^AC[a-f0-9]{32}$/i.test(account) || !/^VA[a-f0-9]{32}$/i.test(service)) {
    throw new Error('Check the Twilio account and service IDs in backend/.env.');
  }
  const output = new Writable({write(chunk, encoding, done) { done(); }});
  const rl = createInterface({input:process.stdin, output, terminal:true, historySize:0});
  let token;
  try {
    process.stdout.write('Newly rotated Twilio Auth Token (hidden): ');
    token = (await rl.question('')).trim();
  } finally {
    rl.close();
    process.stdout.write('\n');
  }
  if (!/^[a-f0-9]{32}$/i.test(token)) throw new Error('Unexpected token format. Nothing saved.');
  const auth = Buffer.from(account + ':' + token).toString('base64');
  const res = await fetch('https://verify.twilio.com/v2/Services/' + service, {
    headers:{Authorization:'Basic ' + auth}, redirect:'error', signal:AbortSignal.timeout(10000)
  });
  if (!res.ok || (await res.json()).sid !== service) {
    throw new Error('Twilio could not confirm access to this service. Nothing saved.');
  }
  let updated = original;
  for (const [key,value] of Object.entries({TWILIO_AUTH_TOKEN:token,ENABLE_SMS_OTP:'true'})) {
    const line = new RegExp('^[ \\t]*(?:export\\s+)?'+key+'\\s*=.*$', 'gm');
    updated = line.test(updated) ? updated.replace(line,key+'='+value) : updated+'\n'+key+'='+value+'\n';
  }
  if (await fs.readFile(file,'utf8') !== original) throw new Error('Configuration changed. Try again.');
  await fs.writeFile(file,updated);
  console.log('Verify service confirmed. SMS enabled for the regular API. Practice mode still simulates codes. No SMS sent.');
}
setup().catch(error=>{ console.error(error.message); process.exitCode=1; });
