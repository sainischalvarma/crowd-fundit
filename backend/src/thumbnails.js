// Called only after the campaign visibility check. Never store private evidence here.
const {createHash}=require('node:crypto');
let redis,storage;
const pending=new Map();
async function cache(){
  if(!process.env.THUMBNAIL_REDIS_URL?.startsWith('rediss://'))return;
  if(!redis){
    const client=require('redis').createClient({url:process.env.THUMBNAIL_REDIS_URL,disableOfflineQueue:true,
      socket:{connectTimeout:1000,reconnectStrategy:false}});
    client.on('error',()=>{redis=undefined;});
    redis=client.connect().then(()=>client).catch(()=>{redis=undefined;});
  }
  return redis;
}
function bucket(){
  if(!process.env.THUMBNAIL_BUCKET||!process.env.AWS_REGION)return;
  if(!storage){
    const {S3Client,GetObjectCommand,PutObjectCommand}=require('@aws-sdk/client-s3');
    const s3=new S3Client({region:process.env.AWS_REGION,maxAttempts:1});
    const Bucket=process.env.THUMBNAIL_BUCKET;
    storage={
      async get(Key){
        const obj=await s3.send(new GetObjectCommand({Key,Bucket}),{abortSignal:AbortSignal.timeout(2000)});
        if(obj.ContentLength>2000000||obj.ContentType!=='image/webp')return;
        return Buffer.from(await obj.Body.transformToByteArray());
      },
      async put(Key,Body){
        await s3.send(new PutObjectCommand({Bucket,Key,Body,ContentType:'image/webp',ServerSideEncryption:'AES256'}),
          {abortSignal:AbortSignal.timeout(2000)});
      }
    };
  }
  return storage;
}
async function render(bytes,key,services){
  const client=services?services.cache:await cache();
  const store=services?services.store:bucket();
  const saved=await client?.get(key).catch(()=>null);
  if(saved)return Buffer.from(saved,'base64');
  let result=await store?.get(key).catch(()=>null);
  if(!result){
    result=await require('sharp')(bytes).resize({width:640,withoutEnlargement:true}).webp({quality:78}).toBuffer();
    await store?.put(key,result).catch(()=>console.warn('Thumbnail storage unavailable'));
  }
  await client?.set(key,result.toString('base64'),{EX:300}).catch(()=>{});
  return result;
}
function thumbnail(bytes,services){
  const key='campaign-cards/v1/'+createHash('sha256').update(bytes).digest('hex')+'.webp';
  if(!pending.has(key))pending.set(key,render(bytes,key,services).finally(()=>pending.delete(key)));
  return pending.get(key);
}
module.exports={thumbnail};
