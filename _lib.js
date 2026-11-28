// Fungsi bersama untuk semua endpoint: akses Redis (Upstash) dan token login.
const crypto = require('crypto');

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

async function redis(cmd) {
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + REDIS_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const secret = () => process.env.SESSION_SECRET || '';
const b64 = s => Buffer.from(s).toString('base64url');

function sign(payload) {
  const p = b64(JSON.stringify(payload));
  const s = crypto.createHmac('sha256', secret()).update(p).digest('base64url');
  return p + '.' + s;
}

function verify(token) {
  if (!token || !secret()) return null;
  const [p, s] = String(token).split('.');
  if (!p || !s) return null;
  const expect = crypto.createHmac('sha256', secret()).update(p).digest('base64url');
  const a = Buffer.from(s), b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(p, 'base64url').toString());
    return d.exp > Date.now() ? d : null;
  } catch (e) { return null; }
}

const authed = req => verify(String(req.headers.authorization || '').replace(/^Bearer /, ''));
const configured = () => !!(REDIS_URL && REDIS_TOKEN && secret() && process.env.APP_USER && process.env.APP_PASSWORD);
const same = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

module.exports = { redis, sign, verify, authed, configured, same };
