// Run on a trusted host. Never mount this as a web route.
const {MongoClient,BSON}=require('mongoose').mongo;
const {createCipheriv,createDecipheriv,randomBytes}=require('node:crypto');
const fs=require('node:fs/promises');
const {gzipSync,gunzipSync}=require('node:zlib');
const exclude=new Set(['sessions','challenges','passkeyattempts','authcounters','inboxsignals','serviceincidents','pushdevices']);
function secret(hex){
  if(!/^[0-9a-f]{64}$/i.test(hex||''))throw Error('An independent archive key is required');
  return Buffer.from(hex,'hex');
}
async function backup(db,file,hex){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret(hex),iv);
  const session=db.client.startSession({snapshot:true});
  const handle=await fs.open(file,'wx',0o600);
  try{
    await handle.writeFile(Buffer.concat([Buffer.from('CFI1'),iv]));
    const names=await db.listCollections({type:'collection'},{nameOnly:true}).toArray();
    for(const {name} of names){
      if(name.startsWith('system.')||exclude.has(name))continue;
      for await(const row of db.collection(name).find({},{session,batchSize:16,promoteBuffers:false})){
        const bytes=gzipSync(BSON.serialize({name,row}));
        const size=Buffer.alloc(4);
        size.writeUInt32BE(bytes.length);
        await handle.writeFile(cipher.update(Buffer.concat([size,bytes])));
      }
    }
    await handle.writeFile(Buffer.concat([cipher.final(),cipher.getAuthTag()]));
  }finally{await handle.close();await session.endSession();}
}
async function restore(db,file,hex){
  if(!/^crowdfundit_restore_[a-z0-9_]+$/.test(db.databaseName)||await db.listCollections().hasNext())
    throw Error('Restore requires a new empty drill database');
  const bytes=await fs.readFile(file);
  if(bytes.subarray(0,4).toString()!=='CFI1')throw Error('Archive format');
  const cipher=createDecipheriv('aes-256-gcm',secret(hex),bytes.subarray(4,16));
  cipher.setAuthTag(bytes.subarray(-16));
  const data=Buffer.concat([cipher.update(bytes.subarray(16,-16)),cipher.final()]);
  let count=0;
  for(let i=0;i<data.length;){
    const size=data.readUInt32BE(i);i+=4;
    const {name,row}=BSON.deserialize(gunzipSync(data.subarray(i,i+size)),{promoteLongs:false});
    i+=size;
    if(row.expiresAt instanceof Date&&row.expiresAt<=new Date())continue;
    await db.collection(name).insertOne(row);
    count++;
  }
  return count;
}
module.exports={backup,restore};
if(require.main===module)(async()=>{
  const action=process.argv[2],fn=action==='backup'?backup:action==='drill'?restore:null;
  if(!fn||!process.env.ARCHIVE_PATH?.endsWith('.cfi'))throw Error('Missing action or path');
  const client=new MongoClient(action==='backup'?process.env.BACKUP_SOURCE_URI:process.env.DRILL_URI);
  try{
    await client.connect();
    await fn(client.db(),process.env.ARCHIVE_PATH,process.env.ARCHIVE_KEY_HEX);
    console.log('Archive operation complete');
  }finally{await client.close();}
})().catch(()=>{console.error('Archive operation failed. Check configuration and database permissions.');process.exitCode=1;});
