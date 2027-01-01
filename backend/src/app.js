const { verificationRouter } = require('../routes/verification');
const { identityRouter } = require('../routes/identity');
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const cors = require('cors');
const { checkDatabase } = require('./database');
const campaignRoutes = require('../routes/campaigns');
const userRoutes = require('../routes/users');

function createApp({ demo = false, practiceKeys, assistantFixture, readiness = checkDatabase, providers, owner = require('./owner').readOwner } = {}) {
  const production = process.env.NODE_ENV === 'production';
  if (production && demo) throw new Error('Demo mode is unavailable in production');
  const origins = (process.env.FRONTEND_ORIGIN || (production ? '' :
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174'))
    .split(',').map(value => value.trim()).filter(Boolean);
  if (!origins.length || origins.some(value => {
    const url = new URL(value);
    return value !== url.origin || (production && url.protocol !== 'https:');
  })) throw new Error('Configure exact frontend origins');

  const app = express();
  if (process.env.VERCEL === '1') app.set('trust proxy', 1);
  app.locals.demo = demo;
  app.locals.origins=origins;
  app.locals.practiceKey = practiceKeys?.verification;
  app.locals.providers = providers || require('./identity').identityProviders(demo);
  app.locals.owner = () => owner(demo);
  app.use(require('./monitor').observe);
  app.use(helmet({ strictTransportSecurity: production ? undefined : false }));
  app.use(cors({ origin: origins, credentials: true }));
  app.get('/health/live', (req, res) => res.json({ status: 'ok' }));
  app.get('/health/ready', async (req, res) => {
    try {
      await readiness();
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.locals.readiness=readiness;
  app.get('/api/config', async (req,res,next)=>{
    try {
      const {maintenance,registration,announcement,minimum,maxDays,categories,donationsPaused}=await require('./operations').settings();
      res.set('Cache-Control','no-store').json({maintenance,registration,announcement,minimum,maxDays,categories,
        contributions:demo && !maintenance && !donationsPaused?'demo':'disabled'});
    } catch(error){next(error);}
  });
  app.use((req, res, next) => {
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.origin &&
        !origins.includes(req.headers.origin)) return res.sendStatus(403);
    next();
  });
  app.use(['/api/users/admin-login', '/api/users/login', '/api/users/register'], rateLimit({
    windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: true,
    legacyHeaders: false, skipSuccessfulRequests: true
  }));
  // Lazy expiration works on serverless hosts even when no worker is running.
  app.use(['/api/campaigns','/api/journal','/api/admin','/api/profile/close','/api/profile/creator'],async(req,res,next)=>{
    try{
      await require('../models/Campaign').updateMany({status:'active',endDate:{$lte:new Date()}},
        {$set:{status:'expired',featured:false}});
      next();
    }catch(error){next(error);}
  });
  app.use('/api/journal',require('../routes/journal').journal(demo,practiceKeys?.evidence));
  app.use('/api/community',express.json({limit:'4kb'}),require('../routes/community').router);
  app.use('/api/profile',require('../routes/profile'));
  app.use('/api/notifications',express.json({limit:'8kb'}),require('../routes/notifications'));
  app.use('/api/support',express.json({limit:'8kb'}),require('../routes/support'));
  app.use('/api/admin', express.json({limit:'12kb'}), require('../routes/admin'));
  app.use('/api/evidence', require('../routes/evidence').evidenceRouter(demo,practiceKeys?.evidence));
  app.use('/api/campaigns', express.json({ limit: '3mb' }), campaignRoutes);
  app.use('/api/verification',express.json({limit:'4kb'}),verificationRouter(demo,practiceKeys?.verification));
  app.use('/api/identity', express.json({limit:'16kb'}), identityRouter(demo, app.locals.providers));
  app.use('/api',require('../routes/growth').router);
  app.use('/api/delivery',express.json({limit:'5kb'}),require('./delivery').router);
  app.use('/api/assistant',express.json({limit:'28kb'}),require('../routes/assistant')(demo,assistantFixture));
  app.use('/api/passkeys',express.json({limit:'32kb'}),require('../routes/passkeys').router);
  app.use('/api/security', express.json({limit:'8kb'}), require('../routes/security'));
  app.use('/api/users', express.json({ limit: '16kb' }), userRoutes);
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    res.sendStatus([400, 413, 415].includes(err.status) ? err.status : 500);
  });
  return app;
}

module.exports = { createApp };
