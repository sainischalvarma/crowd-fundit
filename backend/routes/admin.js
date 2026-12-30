const router = require('express').Router();
const User = require('../models/User');
const Campaign = require('../models/Campaign');
const Donation = require('../models/Donation');
const Evidence = require('../models/CampaignEvidence');
const Verification = require('../models/Verification');
const { authorize } = require('../src/session');

router.use(authorize('admin'));
const day = 86400000;
const safe = fn => (req, res, next) => fn(req, res).catch(next);

router.post('/accounts/:id', safe(async (req, res) => {
  const { suspended, reason } = req.body || {};
  if (!/^[a-f\d]{24}$/i.test(req.params.id) || typeof suspended !== 'boolean' ||
      typeof reason !== 'string' || !reason.trim() || reason.length > 300) return res.sendStatus(400);
  // Change access, invalidate existing sessions and record the reason atomically.
  const result = await User.updateOne({
    _id: req.params.id, role: { $in: ['creator', 'donor'] },
    suspended: suspended ? { $ne: true } : true
  }, {
    $set: { suspended }, $inc: { sessionVersion: 1 },
    $push: { moderation: { reviewer: req.user._id, action: suspended ? 'Suspended' : 'Restored',
      reason: reason.trim(), at: new Date() } }
  });
  res.sendStatus(result.modifiedCount ? 204 : 409);
}));

function history(model, field, target, action, since) {
  return model.aggregate([
    { $match: { [field + '.at']: { $gte: since } } },
    { $unwind: '$' + field },
    { $match: { [field + '.at']: { $gte: since } } },
    { $project: { _id: 0, target, record: '$_id', reviewer: '$' + field + '.reviewer',
      action: '$' + field + '.' + action, date: '$' + field + '.at',
      reason: '$' + field + (field === 'moderation' ? '.reason' : '.note') } },
    { $sort: { date: -1 } }, { $limit: 501 }
  ]);
}

router.get('/:view', safe(async (req, res) => {
  const days = Number(req.query.days || 30);
  if (![7, 30, 90].includes(days)) return res.sendStatus(400);
  const now = new Date();
  const since = new Date(Math.floor(now.getTime() / day) * day - (days - 1) * day);
  const period = { createdAt: { $gte: since, $lte: now } };
  const contributions = { ...period, paymentMethod: req.app.locals.demo ? 'demo' : { $ne: 'demo' } };
  const latest = query => query.sort({ createdAt: -1, _id: -1 }).limit(501).lean();
  let rows;
  switch (req.params.view) {
    case 'overview': {
      const [accounts, creators, active, submissions, reviews, series] = await Promise.all([
        User.countDocuments(), User.countDocuments({ role: 'creator' }),
        Campaign.countDocuments({ status: 'active', endDate: { $gt: now } }),
        Evidence.countDocuments({expiresAt:{$gt:now}}),
        Verification.countDocuments({ status: 'pending', expiresAt: { $gt: now } }),
        Donation.aggregate([{ $match: contributions }, { $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          amount: { $sum: '$amount' }, count: { $sum: 1 }
        }}])
      ]);
      const daily = Array.from({ length: days }, (_, i) => {
        const date = new Date(since.getTime() + i * day).toISOString().slice(0, 10);
        const item = series.find(x => x._id === date);
        return { date, amount: item?.amount || 0, count: item?.count || 0 };
      });
      return res.json({ accounts, creators, active, submissions, reviews, daily, demo: req.app.locals.demo });
    }
    case 'accounts':
      rows = await latest(User.find().select('name email phone role suspended createdAt'));
      break;
    case 'campaigns':
      rows = await latest(Campaign.find().select('title creatorName status goal currentAmount endDate'));
      break;
    case 'transactions':
      rows = await latest(Donation.find(contributions).select('createdAt transactionId amount paymentMethod campaign donor'));
      break;
    case 'alerts':
      // Group within fixed UTC hours. Signals are for manual review only.
      rows = await Donation.aggregate([
        { $match: contributions },
        { $group: { _id: { donor: '$donor', hour: { $dateTrunc: { date: '$createdAt', unit: 'hour' } } },
          count: { $sum: 1 }, total: { $sum: '$amount' }, largest: { $max: '$amount' } } },
        { $match: { $or: [{ count: { $gte: 5 } }, { largest: { $gte: 100000 } }] } },
        { $project: { _id: 0, donor: '$_id.donor', hour: '$_id.hour', count: 1, total: 1, largest: 1 } },
        { $sort: { hour: -1 } }, { $limit: 501 }
      ]);
      break;
    case 'activity':
      rows = (await Promise.all([
        history(User, 'moderation', 'Account', 'action', since),
        history(Campaign, 'reviews', 'Campaign', 'decision', since),
        history(Verification, 'decisions', 'Verification', 'status', since)
      ])).flat().sort((a, b) => b.date - a.date);
      break;
    default: return res.sendStatus(404);
  }
  res.json({ rows: rows.slice(0, 500), truncated: rows.length > 500, demo: req.app.locals.demo });
}));

module.exports = router;
