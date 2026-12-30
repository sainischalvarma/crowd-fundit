const fs = require('node:fs/promises');
const path = require('node:path');
const {createInterface} = require('node:readline/promises');
const {Writable} = require('node:stream');

async function setup() {
  const brevo=process.argv.includes('--brevo');
  const provider=brevo?'Brevo':'SendGrid';
  if (!process.stdin.isTTY) throw new Error('Run this in an interactive terminal.');
  const file = path.join(__dirname,'..','.env');
  const original = await fs.readFile(file,'utf8');
  const output = new Writable({write(chunk,encoding,done){done();}});
  const rl = createInterface({input:process.stdin,output,terminal:true,historySize:0});
  async function ask(prompt) {
    process.stdout.write(prompt);
    const answer = await rl.question('');
    process.stdout.write('\n');
    return answer.trim();
  }
  let sender,key;
  try {
    sender=await ask('Verified '+provider+' sender email (hidden): ');
    if(!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(sender)) throw new Error('Invalid sender address.');
    key=await ask(provider+' API key (hidden): ');
    const format=brevo?/^[\w.-]{20,256}$/:/^SG\.[\w-]+\.[\w-]+$/;
    if(!format.test(key)) throw new Error('Unexpected key format.');
  } finally {rl.close();}
  let updated=original;
  const prefix=provider.toUpperCase();
  const settings={[prefix+'_FROM']:sender,[prefix+'_API_KEY']:key,EMAIL_OTP_PROVIDER:provider.toLowerCase(),
    ENABLE_EMAIL_OTP:'true',LOCAL_LIVE_EMAIL:'true'};
  for(const [name,value] of Object.entries(settings)){
    const line=new RegExp('^[ \\t]*(?:export\\s+)?'+name+'\\s*=.*$','gm');
    updated=line.test(updated)?updated.replace(line,name+'='+value):updated+'\n'+name+'='+value+'\n';
  }
  if(await fs.readFile(file,'utf8')!==original) throw new Error('Configuration changed. Run setup again.');
  await fs.writeFile(file,updated);
  console.log('Email settings saved. Restart the backend to apply. No email sent or delivery verified.');
}
setup().catch(error=>{console.error(error.message);process.exitCode=1;});
