require('dotenv').config();
const mongoose = require('mongoose');
const { createApp } = require('./app');
const { connectDB } = require('./database');

async function start({ demo = false, practiceKeys, beforeListen, onClose } = {}) {
  const app = createApp({ demo, practiceKeys });
  await connectDB();
  await beforeListen?.();
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port, process.env.HOST);
  await require('node:events').once(server,'listening');
  console.log('API listening on port',server.address().port);
  let closing;
  const close = () => {
    if (!closing) closing = new Promise(resolve => server.close(resolve))
      .then(()=>mongoose.disconnect()).finally(()=>onClose?.());
    return closing;
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  server.shutdown = close;
  return server;
}

if (require.main === module) {
  start().catch(async error => {
    console.error('API startup failed. Check configuration, database permissions and indexes.', error.code || error.name);
    await mongoose.disconnect();
    process.exitCode = 1;
  });
}
module.exports = { start };
