const { MongoMemoryServer } = require('mongodb-memory-server-core');
const { randomBytes, createHmac } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const net = require('node:net');

async function available(port) {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
  });
}

async function openPracticeStore(root, port) {
  // The replica set records its member address on disk. Reuse that port every time.
  await available(port);
  const dbPath = path.join(root, 'mongo');
  const keyPath = path.join(root, '.env.practice-key');
  await fs.mkdir(dbPath, {recursive:true, mode:0o700});
  let master;
  try {
    master = await fs.readFile(keyPath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    if ((await fs.readdir(dbPath)).length) {
      throw new Error('Missing practice key. Restore the original key before opening this database.');
    }
    master = randomBytes(32);
    await fs.writeFile(keyPath, master, {flag:'wx', mode:0o600});
  }
  if (master.length !== 32) throw new Error('Invalid practice key. Restore the original key.');
  const derive = label => createHmac('sha256',master).update(label).digest();
  const name = 'crowdfundPractice';
  const host = '127.0.0.1:'+port;
  const db = await MongoMemoryServer.create({
    instance:{dbPath,port,portGeneration:false,ip:'127.0.0.1',replSet:name,storageEngine:'wiredTiger'}
  });
  const { MongoClient } = require('mongoose').mongo;
  const client = new MongoClient('mongodb://'+host,{directConnection:true,serverSelectionTimeoutMS:10000});
  try {
    await client.connect();
    const admin = client.db('admin');
    try {
      const {config}=await admin.command({replSetGetConfig:1});
      if(config._id!==name || config.members.length!==1 || config.members[0].host!==host)
        throw new Error('Practice database member address has changed. Restore its original port.');
    } catch(error) {
      if(error.code!==94) throw error;
      await admin.command({replSetInitiate:{_id:name,members:[{_id:0,host}]}});
    }
    const deadline=Date.now()+30000;
    while(!(await admin.command({hello:1})).isWritablePrimary){
      if(Date.now()>deadline) throw new Error('Practice database did not become writable.');
      await new Promise(resolve=>setTimeout(resolve,150));
    }
  } catch(error) {
    await db.stop({doCleanup:false,force:false});
    throw error;
  } finally {
    await client.close();
  }
  return {
    uri:'mongodb://'+host+'/crowdfund_demo?replicaSet='+name,
    keys:{verification:derive('verification-v1'),evidence:derive('evidence-v1')},
    stop:()=>db.stop({doCleanup:false,force:false})
  };
}

async function seedPractice() {
  const Campaign = require('../models/Campaign');
  await Campaign.updateOne({creator:'demo',title:'Community reading room'},{$setOnInsert:{
    description:'Help equip a neighbourhood reading room with books and study desks.',
    status:'active',goal:25000,category:'Education',creatorName:'Demo Library',
    createdAt:new Date(),updatedAt:new Date(),endDate:new Date(Date.now()+30*86400000)
  }},{upsert:true,timestamps:false});
}

module.exports={openPracticeStore,seedPractice};
