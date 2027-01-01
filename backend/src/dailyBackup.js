// Optional dedicated background process. Supply an external, access-controlled directory.
const {MongoClient}=require('mongoose').mongo;
const path=require('node:path');
const {backup}=require('./archive');
async function run(){
  const dir=process.env.ARCHIVE_DIRECTORY;
  if(!dir||!path.isAbsolute(dir)||!process.env.BACKUP_SOURCE_URI)throw Error('Missing configuration');
  const client=new MongoClient(process.env.BACKUP_SOURCE_URI);
  try{
    await client.connect();
    const file=path.join(dir,'crowdfundit-'+new Date().toISOString().replaceAll(':','-')+'.cfi');
    await backup(client.db(),file,process.env.ARCHIVE_KEY_HEX);
    console.log('Daily encrypted backup complete');
  }finally{await client.close();}
}
async function cycle(){
  try{await run();setTimeout(cycle,86400000);}
  catch{console.error('Daily backup failed. Check directory, database and key configuration.');process.exitCode=1;}
}
cycle();
