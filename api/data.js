const { redis, authed, configured } = require('./_lib');

const PREFIX = 'fsc:';
const okKey = k => typeof k === 'string' && /^[A-Za-z0-9_\-./]{1,80}$/.test(k) && !k.includes('..');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'belum disiapkan' });
  if (!authed(req)) return res.status(401).json({ error: 'masuk dulu' });
  try {
    if (req.method === 'GET' && req.query.prefix !== undefined) {
      const pre = String(req.query.prefix).replace(/\/+$/, '') + '/';
      if (!okKey(pre.slice(0, -1))) return res.status(400).json({ error: 'kunci' });
      const keys = (await redis(['KEYS', PREFIX + pre + '*'])) || [];
      const docs = [];
      if (keys.length) {
        const vals = await redis(['MGET', ...keys]);
        keys.forEach((k, i) => { if (vals[i]) docs.push({ id: k.slice((PREFIX + pre).length), data: JSON.parse(vals[i]) }); });
      }
      return res.status(200).json({ docs });
    }
    if (req.method === 'GET') {
      if (!okKey(req.query.key)) return res.status(400).json({ error: 'kunci' });
      const v = await redis(['GET', PREFIX + req.query.key]);
      return res.status(200).json(v ? { exists: true, data: JSON.parse(v) } : { exists: false });
    }
    if (req.method === 'PUT') {
      const { key, value } = req.body || {};
      if (!okKey(key) || value === null || typeof value !== 'object') return res.status(400).json({ error: 'data' });
      const s = JSON.stringify(value);
      if (s.length > 900000) return res.status(413).json({ error: 'terlalu besar' });
      await redis(['SET', PREFIX + key, s]);
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      if (!okKey(req.query.key)) return res.status(400).json({ error: 'kunci' });
      await redis(['DEL', PREFIX + req.query.key]);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: 'server' });
  }
};
