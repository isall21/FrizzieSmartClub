const { authed, configured } = require('./_lib');

// Kita baca isi berkas sendiri, bukan lewat parser bawaan.
module.exports.config = { api: { bodyParser: false } };

const MAX = 4.3 * 1024 * 1024; // batas isi permintaan di Vercel sekitar 4,5 MB
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

async function readBody(req) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > MAX) throw new Error('besar'); chunks.push(c); }
  return Buffer.concat(chunks);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'belum disiapkan' });
  if (!authed(req)) return res.status(401).json({ error: 'masuk dulu' });
  const blob = require('@vercel/blob');
  try {
    if (req.method === 'POST') {
      const type = String(req.headers['content-type'] || '').split(';')[0];
      if (!TYPES.includes(type)) return res.status(415).json({ error: 'jenis' });
      const body = await readBody(req);
      const name = String((req.query && req.query.name) || 'modul').replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 60) || 'modul';
      const out = await blob.put('modul/' + name, body, { access: 'public', contentType: type, addRandomSuffix: true });
      return res.status(200).json({ url: out.url });
    }
    if (req.method === 'DELETE') {
      const u = String((req.query && req.query.url) || '');
      let host = ''; try { host = new URL(u).hostname; } catch (e) { }
      if (!host.endsWith('.blob.vercel-storage.com')) return res.status(400).json({ error: 'url' });
      await blob.del(u);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(e && e.message === 'besar' ? 413 : 500).json({ error: e && e.message === 'besar' ? 'terlalu besar' : 'server' });
  }
};
