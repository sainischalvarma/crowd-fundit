import { createApp } from '../backend/src/app.js';
import { connectDB, checkDatabase } from '../backend/src/database.js';

const configured = Boolean(process.env.MONGODB_URI && process.env.FRONTEND_ORIGIN &&
  /^[a-f0-9]{64}$/i.test(process.env.VERIFICATION_KEY_HEX || ''));
const app = configured ? createApp() : null;
let connecting;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const path = new URL(req.url, 'https://localhost').pathname;
  if (path === '/api/health/live') return res.status(200).json({ status: 'ok' });
  if (!app) {
    return res.status(503).json({ status: 'unavailable' });
  }
  try {
    connecting ??= connectDB().catch(error => {
      connecting = undefined;
      throw error;
    });
    await connecting;
    if (path === '/api/health/ready') {
      await checkDatabase();
      return res.status(200).json({ status: 'ready' });
    }
    if (process.env.CROWDFUNDIT_LIVE !== 'true') return res.status(503).json({ status:'maintenance' });
    return app(req, res);
  } catch (error) {
    console.error('API initialization failed', error.name, error.code);
    return res.status(503).json({ status: 'unavailable' });
  }
}
