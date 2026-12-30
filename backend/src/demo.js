// Practice storage stays outside the frontend's served directory and Git repository.
const path = require('node:path');
const {openPracticeStore,seedPractice} = require('./practiceStore');

async function start() {
  const root = path.resolve(__dirname,'../../../.crowdfundit-practice');
  const store = await openPracticeStore(root,27157);
  Object.assign(process.env,{
    MONGODB_URI:store.uri, DEMO_MODE:'1', PORT:'5012', HOST:'127.0.0.1',
    NODE_ENV:'development', FRONTEND_ORIGIN:'http://127.0.0.1:5175,http://localhost:5175'
  });
  try {
    await require('./server').start({
      demo:true, practiceKeys:store.keys, beforeListen:seedPractice, onClose:store.stop
    });
    console.log('Persistent practice database ready. Use fictional data only.');
    console.log('Practice storage:',root);
  } catch (error) {
    await require('mongoose').disconnect();
    await store.stop();
    throw error;
  }
}
start().catch(error => {
  console.error('Practice startup failed:',error.message);
  process.exitCode=1;
});
