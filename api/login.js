const { sign, configured, same } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!configured()) return res.status(503).json({ error: 'belum disiapkan' });
  const b = req.body || {};
  const userOk = same(String(b.user || '').trim().toLowerCase(), String(process.env.APP_USER).trim().toLowerCase());
  const pwOk = same(b.pw || '', process.env.APP_PASSWORD);
  if (!(userOk && pwOk)) {
    await new Promise(r => setTimeout(r, 800)); // memperlambat tebak-tebakan password
    return res.status(401).json({ error: 'salah' });
  }
  const days = 30;
  res.status(200).json({ token: sign({ exp: Date.now() + days * 864e5 }) });
};
