const mongoose=require('mongoose');
const {connectDB}=require('./database');
const {weekly}=require('./delivery');
require('../routes/journal');
(async()=>{
  if(process.env.WEEKLY_ENABLED!=='true')throw Error('Disabled');
  await connectDB();
  const results=await weekly(require('./identity').identityProviders(false).updates);
  console.log('Weekly dispatch',results);
  if(results.failed)process.exitCode=1;
})().catch(()=>{console.error('Weekly delivery unavailable');process.exitCode=1;}).finally(()=>mongoose.disconnect());
