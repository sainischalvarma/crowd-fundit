const fs = require('node:fs/promises');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const file = path.join(__dirname, '..', '.env.owner.local');

async function readOwner(demo) {
  if (!demo) {
    const { ADMIN_EMAIL, ADMIN_PASSWORD_HASH } = process.env;
    return ADMIN_EMAIL && ADMIN_PASSWORD_HASH
      ? { email: ADMIN_EMAIL.trim().toLowerCase(), hash: ADMIN_PASSWORD_HASH } : null;
  }
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function setup() {
  if (!process.stdin.isTTY) throw new Error('Run this command in an interactive terminal.');
  const { createInterface } = require('node:readline/promises');
  const { Writable } = require('node:stream');
  let secret = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!secret) process.stdout.write(chunk);
      done();
    }
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  try {
    const previous = await readOwner(true);
    const email = previous?.email || (await rl.question('Your practice admin email: ')).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email.');
    secret = true;
    async function ask(prompt) {
      process.stdout.write(prompt);
      const answer = await rl.question('');
      process.stdout.write('\n');
      return answer;
    }
    if (previous && !await bcrypt.compare(await ask('Current password: '),previous.hash)) {
      throw new Error('Current password did not match.');
    }
    const password = await ask('Choose a password (hidden, 15+ characters): ');
    if (password.trim().length < 15 || Buffer.byteLength(password) > 72) {
      throw new Error('Use at least 15 characters and at most 72 UTF-8 bytes.');
    }
    if (password !== await ask('Confirm password: ')) throw new Error('Passwords did not match.');
    const hash = await bcrypt.hash(password,12);
    await fs.writeFile(file, JSON.stringify({email,hash}), {flag:previous?'w':'wx', mode:0o600});
    console.log('Practice admin saved. Open http://127.0.0.1:5175/admin');
  } finally {
    rl.close();
  }
}

if (require.main === module) setup().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = { readOwner };
