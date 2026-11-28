'use strict';
/* ===== helpers ===== */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const rp = n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const pad = n => String(n).padStart(2, '0');
const iso = d => { const x = new Date(d); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
const today = () => iso(new Date());
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const fdate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return d + ' ' + MONTHS[m - 1].slice(0, 3) + ' ' + y; };
const fmonth = s => { const [y, m] = s.split('-').map(Number); return MONTHS[m - 1] + ' ' + y; };
const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const num = v => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;

const ICON = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  receipt: '<path d="M4 2v20l3-2 2 2 3-2 3 2 2-2 3 2V2l-3 2-2-2-3 2-3-2-2 2z"/><path d="M8 8h8M8 12h8"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  wa: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l2-5.2a8.4 8.4 0 1 1 15.9-4.3z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

/* ===== state ===== */
const DEFAULT_SETTINGS = {
  name: 'Frizzie Smart Club', wa: '', bank: '', tutorFee: 12500,
  template: 'Halo {ortu}, berikut laporan les {nama} bulan {bulan} dari {lembaga}.\n\nKehadiran:\n{kehadiran}\n\nMateri yang dipelajari:\n{materi}\n\nCapaian nilai:\n{nilai}\n\nCatatan guru:\n{catatan}\n\nTagihan: {nominal}\n{rincian}\n\nPembayaran ke:\n{rekening}\n\nTerima kasih 🙏'
};
let S = { core: { settings: { ...DEFAULT_SETTINGS }, students: [], tutors: [], holidays: [] }, att: {}, pay: {} };
let db = null, downloads = null, assetsCap = null, mode = 'local';
let dbHadStudents = false, allowEmpty = false; // pengaman: jangan timpa data siswa di penyimpanan dengan data kosong
const LS = 'frizzie-smart-club-v1';
const ui = { q: '', absenDate: today(), extra: [], month: today().slice(0, 7), gs: '' };

const C = () => S.core;
const settings = () => S.core.settings;
const studentById = id => C().students.find(s => s.id === id);
const tutorById = id => C().tutors.find(t => t.id === id);
const allAtt = () => Object.values(S.att).flat();
const allPay = () => Object.values(S.pay).flatMap(p => p.pay || []);
const allExp = () => Object.values(S.pay).flatMap(p => p.exp || []);
const fileUrl = f => /^https?:/.test(f) ? f : '/_blob/' + f;
const DSHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const hasScore = x => x.score !== null && x.score !== undefined && x.score !== '';
// Nilai dan modul datang dari dua sumber: catatan pertemuan (absensi) dan entri nilai lepas.
const allGrades = () => [
  ...Object.values(S.pay).flatMap(p => p.grades || []),
  ...allAtt().filter(a => hasScore(a) || a.file).map(a => ({ id: 'att:' + a.id, studentId: a.studentId, date: a.date, subject: a.subject || '', topic: a.materi || '', score: hasScore(a) ? a.score : null, note: a.note || '', file: a.file || '', fromAtt: true }))
];
const allNotes = () => Object.values(S.pay).flatMap(p => p.notes || []);
const noteOf = (sid, ym) => allNotes().find(n => n.studentId === sid && n.ym === ym);
function pyear(y) { return (S.pay[y] ||= { pay: [], exp: [] }); }


/* ===== mode server (Vercel): data disimpan lewat /api, bukan penyimpanan halaman Claude ===== */
let SERVER = false;
const API = { token: '' };
async function ping() {
  try { const r = await fetch('/api/ping', { cache: 'no-store' }); if (!r.ok) return false; const j = await r.json(); return !!(j && j.ok && j.configured); } catch (e) { return false; }
}
async function apiCall(method, url, body, raw) {
  const r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + API.token, ...(raw ? { 'Content-Type': raw.type } : body ? { 'Content-Type': 'application/json' } : {}) }, body: raw ? raw.data : body ? JSON.stringify(body) : undefined });
  if (r.status === 401) { store.del('fsc-token'); API.token = ''; authed = false; showLogin('Sesi berakhir. Silakan masuk lagi.'); const e = new Error('401'); e.code = 'auth'; throw e; }
  if (!r.ok) { const e = new Error(String(r.status)); e.status = r.status; throw e; }
  return r.json();
}
function makeServerDb() {
  const snap = (path, d) => ({ id: path.split('/').pop(), exists: d !== undefined && d !== null, data: () => d, metadata: { fromCache: false } });
  const docRef = path => ({
    onSnapshot(next, err) { apiCall('GET', '/api/data?key=' + encodeURIComponent(path)).then(j => next(snap(path, j.exists ? j.data : undefined))).catch(e => err && err(e)); return () => { }; },
    set: d => apiCall('PUT', '/api/data', { key: path, value: d }),
    delete: () => apiCall('DELETE', '/api/data?key=' + encodeURIComponent(path))
  });
  return {
    doc: docRef,
    collection: c => ({
      onSnapshot(next, err) { apiCall('GET', '/api/data?prefix=' + encodeURIComponent(c)).then(j => next({ docs: j.docs.map(x => ({ id: x.id, exists: true, data: () => x.data })), metadata: { fromCache: false } })).catch(e => err && err(e)); return () => { }; }
    })
  };
}
async function shrinkImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5 * 1024 * 1024) return file;
  const bmp = await createImageBitmap(file), k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.82));
  return blob || file;
}
const serverAssets = {
  async upload(file) {
    const f = await shrinkImage(file);
    if (f.size > 4.3 * 1024 * 1024) { const e = new Error('besar'); e.code = 'too_large'; throw e; }
    const type = f.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '');
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(type)) { const e = new Error('jenis'); e.code = 'unsupported_type'; throw e; }
    const j = await apiCall('POST', '/api/upload?name=' + encodeURIComponent(file.name || 'modul'), null, { type, data: f });
    return { id: j.url };
  },
  async delete(ref) { if (/^https?:/.test(ref)) await apiCall('DELETE', '/api/upload?url=' + encodeURIComponent(ref)); return { deleted: true }; }
};
// Unduh berkas biasa (di luar halaman Claude, unduhan lewat tautan berfungsi normal)
const fileDownloads = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } };

/* ===== persistence ===== */
// Baca data yang sudah dikonfirmasi penyimpanan (bukan salinan cache yang mungkin kosong).
function fresh(ref, ms = 10000) {
  return new Promise(res => {
    let done = false, un = null;
    const stop = () => { if (un) un(); else queueMicrotask(() => un && un()); };
    const t = setTimeout(() => { if (!done) { done = true; stop(); res(null); } }, ms);
    un = ref.onSnapshot(snap => {
      if (done || (snap.metadata && snap.metadata.fromCache)) return;
      done = true; clearTimeout(t); stop(); res(snap);
    }, () => { if (!done) { done = true; clearTimeout(t); res(null); } });
  });
}
const timers = {}, chains = {};
let pending = 0;
function setSync(state) {
  const map = {
    ok: ['', 'Tersimpan'], saving: ['saving', 'Menyimpan…'], err: ['err', 'Gagal menyimpan, coba lagi'],
    local: ['local', 'Data hanya tersimpan di browser ini']
  };
  const [cls, txt] = map[mode === 'local' && state !== 'err' ? 'local' : state];
  const html = `<span class="dot ${cls}"></span><span>${txt}</span>`;
  ['sync', 'sync2'].forEach(id => { const e = document.getElementById(id); if (e) e.innerHTML = html; });
}
function lsSave() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { } }
function saveDoc(path, get) {
  lsSave();
  if (!db) { setSync('ok'); return; }
  if (path === 'd/core' && dbHadStudents && !allowEmpty && !get().students.length) { setSync('err'); toast('Penyimpanan dibatalkan karena daftar siswa kosong. Muat ulang halaman.'); return; }
  setSync('saving'); pending++;
  clearTimeout(timers[path]);
  timers[path] = setTimeout(() => {
    chains[path] = (chains[path] || Promise.resolve())
      .then(() => db.doc(path).set(JSON.parse(JSON.stringify(get()))))
      .then(() => { pending--; if (!pending) setSync('ok'); })
      .catch(() => { pending--; setSync('err'); });
  }, 400);
}
const saveCore = () => saveDoc('d/core', () => S.core);
const saveAtt = m => saveDoc('a/' + m, () => ({ items: S.att[m] || [] }));
const savePay = y => saveDoc('p/' + y, () => pyear(y));
function saveAll() {
  saveCore(); Object.keys(S.att).forEach(saveAtt); Object.keys(S.pay).forEach(savePay);
}
function normalizeCore() {
  const c = S.core;
  c.settings = { ...DEFAULT_SETTINGS, ...(c.settings || {}) };
  c.students ||= []; c.tutors ||= []; c.holidays ||= [];
  delete c.settings.packages;
}
async function load() {
  let ls = null;
  try { ls = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { }
  const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  if (SERVER) { db = makeServerDb(); downloads = fileDownloads; assetsCap = serverAssets; }
  else {
    try { db = window.claude?.use ? await withTimeout(window.claude.use('db'), 6000) : null; } catch (e) { db = null; }
    try { downloads = window.claude?.use ? await withTimeout(window.claude.use('downloads'), 3000) : (window.claude ? null : fileDownloads); } catch (e) { downloads = null; }
    try { assetsCap = window.claude?.use ? await withTimeout(window.claude.use('assets'), 3000) : null; } catch (e) { assetsCap = null; }
  }
  if (db) {
    try {
      const c = await fresh(db.doc('d/core')); if (!c) throw 0;
      if (c.exists) {
        const clone = o => JSON.parse(JSON.stringify(o));
        S.core = clone(c.data()); dbHadStudents = (S.core.students || []).length > 0;
        const a = await fresh(db.collection('a')); if (!a) throw 0;
        a.docs.forEach(d => S.att[d.id] = clone(d.data()).items || []);
        const p = await fresh(db.collection('p')); if (!p) throw 0;
        p.docs.forEach(d => S.pay[d.id] = clone(d.data()));
      } else if (ls && ls.core && ls.core.students && ls.core.students.length) {
        S = ls; normalizeCore(); saveAll();
      }
      mode = 'db';
    } catch (e) { db = null; }
  }
  if (!db && ls && ls.core) S = ls;
  normalizeCore();
  setSync('ok');
}

/* ===== derived data ===== */
const ymOf = d => d.slice(0, 7);
const isHoliday = d => C().holidays.some(h => h.date === d);
/* Hitung pertemuan & tagihan satu siswa untuk satu bulan.
   Tagihan = biaya bulanan x (pertemuan terlaksana / pertemuan terjadwal), dibulatkan ke Rp1.000.
   Libur (tanggal merah atau libur siswa) tidak ditagih. Pengganti, izin, dan alpa tetap dihitung penuh. */
function calcMonth(st, ym) {
  const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate();
  const recs = (S.att[ym] || []).filter(a => a.studentId === st.id);
  const rows = []; let libur = 0, hadir = 0, ganti = 0, izin = 0, alpa = 0;
  for (let d = 1; d <= n; d++) {
    const dt = new Date(y, m - 1, d), day = dt.getDay(), key = iso(dt);
    if (!(st.slots || []).some(x => x.day === day)) continue;
    if (st.start && key < st.start) continue;
    const r = recs.find(a => a.date === key);
    let status = r ? r.status : '';
    if (isHoliday(key)) status = 'libur';
    rows.push({ date: key, status });
    if (status === 'libur') libur++; else if (status === 'hadir') hadir++; else if (status === 'pengganti') { hadir++; ganti++; } else if (status === 'izin') izin++; else if (status === 'alpa') alpa++;
  }
  const total = rows.length, held = total - libur, fee = num(st.fee);
  const amount = total ? Math.round(fee * held / total / 1000) * 1000 : 0;
  return { total, held, libur, hadir, ganti, izin, alpa, fee, amount, rows };
}
const monthTitle = ym => fmonth(ym);
function monthBadge(st, ym) {
  const c = calcMonth(st, ym);
  if (!c.total) return '<span class="badge">Belum ada jadwal</span>';
  return `<span class="badge ${c.libur ? 'warn' : 'ok'}">${c.held}/${c.total} pertemuan</span>`;
}
function slotsOn(day) {
  const out = [];
  C().students.filter(s => s.active !== false).forEach(s => (s.slots || []).forEach(sl => { if (sl.day === day) out.push({ st: s, time: sl.time || '' }); }));
  return out.sort((a, b) => a.time.localeCompare(b.time));
}
function waLink(num_, text) {
  let n = String(num_ || '').replace(/\D/g, '');
  if (!n) return '';
  if (n.startsWith('0')) n = '62' + n.slice(1);
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text || '');
}
function gradeLines(sid, ym) {
  const g = allGrades().filter(x => x.studentId === sid && x.date.startsWith(ym) && x.score !== null && x.score !== undefined && x.score !== '').sort((a, b) => a.date.localeCompare(b.date));
  if (!g.length) return 'Belum ada nilai bulan ini.';
  const avg = Math.round(g.reduce((a, x) => a + num(x.score), 0) / g.length);
  return g.map(x => `- ${fdate(x.date)}, ${x.subject}${x.topic ? ' (' + x.topic + ')' : ''}: ${x.score}${x.note ? ' - ' + x.note : ''}`).join('\n') + `\nRata-rata: ${avg}`;
}
function noteLines(sid, ym) {
  const n = noteOf(sid, ym); if (!n) return 'Belum ada catatan bulan ini.';
  const l = [];
  if (n.progress) l.push('Perkembangan: ' + n.progress);
  if (n.strength) l.push('Kelebihan: ' + n.strength);
  if (n.improve) l.push('Perlu ditingkatkan: ' + n.improve);
  if (n.advice) l.push('Saran di rumah: ' + n.advice);
  return l.length ? l.join('\n') : 'Belum ada catatan bulan ini.';
}
function monthMeetings(st, ym) {
  const c = calcMonth(st, ym), recs = (S.att[ym] || []).filter(a => a.studentId === st.id);
  const out = c.rows.map(r => ({ date: r.date, status: r.status, rec: recs.find(a => a.date === r.date) }));
  recs.forEach(r => { if (!out.some(o => o.date === r.date)) out.push({ date: r.date, status: r.status, rec: r }); });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
function materiLines(st, ym) {
  const l = monthMeetings(st, ym).filter(o => (o.status === 'hadir' || o.status === 'pengganti')).map(o => {
    const r = o.rec || {}; const d = new Date(o.date + 'T00:00:00');
    return `- ${DSHORT[d.getDay()]}, ${fdate(o.date)}: ${r.materi || 'materi belum dicatat'}${hasScore(r) ? ' (nilai ' + r.score + ')' : ''}`;
  });
  return l.length ? l.join('\n') : 'Belum ada pertemuan tercatat.';
}
function attendanceLines(c) {
  const l = [`- Jadwal bulan ini: ${c.total} pertemuan`, `- Hadir: ${c.hadir}${c.ganti ? ` (termasuk ${c.ganti} pertemuan pengganti)` : ''}`];
  if (c.izin) l.push(`- Izin: ${c.izin}`);
  if (c.alpa) l.push(`- Tanpa kabar: ${c.alpa}`);
  if (c.libur) l.push(`- Libur: ${c.libur} (tidak ditagih)`);
  return l.join('\n');
}
function invoiceText(p) {
  const st = studentById(p.studentId) || {}; const s = settings();
  if (!p.ym) return `Halo ${st.parent || 'Orang tua'}, tagihan ${p.desc} untuk ${st.name || ''} sebesar ${rp(p.amount)}.\n\nPembayaran ke:\n${s.bank || '(isi rekening di Pengaturan)'}\n\nTerima kasih 🙏`;
  const c = calcMonth(st, p.ym);
  const rincian = c.libur ? `Rincian: ${rp(c.fee)} x ${c.held}/${c.total} pertemuan = ${rp(p.amount)}` : `Rincian: biaya bulanan ${rp(c.fee)} (pertemuan lengkap)`;
  return s.template
    .replaceAll('{ortu}', st.parent || 'Orang tua').replaceAll('{nama}', st.name || '').replaceAll('{bulan}', fmonth(p.ym))
    .replaceAll('{lembaga}', s.name).replaceAll('{kehadiran}', attendanceLines(c)).replaceAll('{materi}', materiLines(st, p.ym)).replaceAll('{nilai}', gradeLines(st.id, p.ym)).replaceAll('{catatan}', noteLines(st.id, p.ym))
    .replaceAll('{nominal}', rp(p.amount)).replaceAll('{rincian}', rincian).replaceAll('{rekening}', s.bank || '(isi rekening di Pengaturan)');
}
function ensureInvoices(ym) {
  let n = 0;
  C().students.filter(s => s.active !== false && num(s.fee) > 0).forEach(st => {
    const c = calcMonth(st, ym); if (!c.total) return;
    const y = ym.slice(0, 4), ex = allPay().find(p => p.studentId === st.id && p.ym === ym);
    if (ex) { if (ex.status === 'belum' && ex.amount !== c.amount) { ex.amount = c.amount; ex.sessions = c.held; n++; } return; }
    pyear(y).pay.push({ id: uid(), studentId: st.id, ym, desc: 'Les ' + fmonth(ym), sessions: c.held, amount: c.amount, created: today(), status: 'belum', paidDate: '' }); n++;
  });
  Object.keys(S.pay).forEach(savePay); return n;
}

/* ===== ui plumbing ===== */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600);
}
function openModal(title, body, wide) {
  $('#modal').innerHTML = `<div class="ov" data-act="ovclose"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="x" data-act="close" aria-label="Tutup">×</button></header>${body}</div></div>`;
  const f = $('#modal input,#modal select,#modal textarea'); if (f && !f.matches('[type=checkbox]')) f.focus();
}
function closeModal() { $('#modal').innerHTML = ''; }
function ask(msg, yes, label = 'Ya, hapus') {
  openModal('Konfirmasi', `<p style="margin-bottom:18px">${esc(msg)}</p><div class="row"><button class="btn danger" data-act="askyes">${esc(label)}</button><button class="btn ghost" data-act="close">Batal</button></div>`);
  ask.fn = yes;
}
const field = (label, input, hint) => `<div class="field"><label>${label}</label>${input}${hint ? `<small>${hint}</small>` : ''}</div>`;
const opts = (arr, sel, empty) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : '') + arr.map(([v, l]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`).join('');


/* ===== login ===== */
// Catatan: pemeriksaan ini berjalan di browser. Ia menutup tampilan aplikasi, tetapi perlindungan sesungguhnya
// adalah akses ke halaman ini yang hanya terbuka untuk pemilik akun.
const DEFAULT_AUTH = { user: 'frizziesmartclub', hash: 'bfb2ca5f10291e4b31555eb3848a947054dcb0160b4e23ffdf5bb512abf2a87c' };
let authed = false, fails = 0;
const authOf = () => settings().auth && settings().auth.hash ? settings().auth : DEFAULT_AUTH;
async function sha(user, pw) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('frizzie|' + user.trim().toLowerCase() + '|' + pw));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const store = {
  get: k => { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } },
  remembered: k => { try { return !!localStorage.getItem(k); } catch (e) { return false; } },
  set: (k, v, keep) => { try { sessionStorage.setItem(k, v); if (keep) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { } },
  del: k => { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) { } }
};
function showLogin(msg) {
  $('#login').innerHTML = `<div class="loginwrap"><form class="logincard" data-form="login" autocomplete="on"><img src="logo-brown.png" alt="Frizzie Smart Club"><h1>Masuk</h1><p class="muted" style="margin-bottom:18px">Frizzie Smart Club</p>
  ${field('Username', '<input type="text" name="user" autocomplete="username" autocapitalize="none" required>')}
  ${field('Password', '<input type="password" name="pw" autocomplete="current-password" required>')}
  <label class="row" style="gap:8px;margin-bottom:14px"><input type="checkbox" name="keep" style="width:20px;height:20px;accent-color:var(--brand)"> Ingat saya di perangkat ini</label>
  <p id="lerr" role="alert" style="color:var(--bad);font-weight:700;min-height:22px;margin-bottom:8px">${msg ? esc(msg) : ''}</p>
  <button class="btn" type="submit" style="width:100%">Masuk</button></form></div>`;
  document.body.classList.add('locked');
  const f = $('#login input'); if (f) f.focus();
}
function hideLogin() { $('#login').innerHTML = ''; document.body.classList.remove('locked'); }
async function serverLogin(f) {
  const user = (f.get('user') || '').toString(), pw = (f.get('pw') || '').toString();
  let r;
  try { r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user, pw }) }); }
  catch (e) { showLogin('Tidak bisa terhubung ke server. Periksa internet kamu.'); return; }
  if (r.status === 401) { showLogin('Username atau password salah.'); return; }
  if (!r.ok) { showLogin('Server belum siap. Coba lagi sebentar.'); return; }
  API.token = (await r.json()).token; authed = true; store.set('fsc-token', API.token, !!f.get('keep'));
  hideLogin(); setSync('saving'); await loadSafe(); render();
}
async function doLogin(f) {
  if (SERVER) return serverLogin(f);
  const user = (f.get('user') || '').toString(), pw = (f.get('pw') || '').toString(), a = authOf();
  if (fails >= 3) await new Promise(r => setTimeout(r, Math.min(fails, 8) * 700));
  let ok = false;
  try { ok = user.trim().toLowerCase() === a.user.toLowerCase() && (await sha(user, pw)) === a.hash; }
  catch (e) { showLogin('Browser ini tidak mendukung login. Gunakan Chrome, Safari, atau Edge terbaru.'); return; }
  if (!ok) { fails++; showLogin('Username atau password salah.'); return; }
  fails = 0; authed = true; store.set('fsc-auth', a.hash, !!f.get('keep')); hideLogin(); render();
}
const checkSession = () => store.get('fsc-auth') === authOf().hash;

/* ===== router ===== */
const NAV = [['beranda', 'Beranda', 'home'], ['siswa', 'Siswa', 'users'], ['absensi', 'Absensi', 'check'], ['tagihan', 'Tagihan', 'receipt'], ['jadwal', 'Jadwal', 'cal'], ['rapor', 'Laporan siswa', 'file'], ['nilai', 'Nilai & modul', 'star'], ['tutor', 'Tutor', 'user'], ['laporan', 'Keuangan', 'chart'], ['pengaturan', 'Pengaturan', 'gear']];
const VIEWS = {};
const route = () => { const r = location.hash.slice(1); return NAV.some(n => n[0] === r) ? r : 'beranda'; };
function render() {
  if (!authed) { showLogin(); return; }
  const r = route();
  $('#nav').innerHTML = NAV.map(([k, l, i]) => `<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}>${ico(i)}${l}</a>`).join('');
  const prim = NAV.slice(0, 4);
  $('#bottom').innerHTML = prim.map(([k, l, i]) => `<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}>${ico(i)}${l}</a>`).join('') +
    `<button data-act="more" ${NAV.slice(4).some(n => n[0] === r) ? 'aria-current="page"' : ''}>${ico('more')}Lainnya</button>`;
  $('#view').innerHTML = VIEWS[r]();
  setSync('ok');
}
window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });

/* ===== views ===== */
function pageHead(title, sub, actions) {
  return `<div class="page-h"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="row">${actions || ''}</div></div>`;
}
function emptyState(title, text, btn) {
  return `<div class="card empty"><img src="mark-brown.png" alt=""><h3>${title}</h3><p style="margin-bottom:14px">${text}</p>${btn || ''}</div>`;
}

VIEWS.beranda = () => {
  const s = settings(), now = new Date(), h = now.getHours();
  const hi = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  const m = today().slice(0, 7);
  const active = C().students.filter(x => x.active !== false);
  const sesiBulan = allAtt().filter(a => (a.status === 'hadir' || a.status === 'pengganti') && a.date.startsWith(m)).length;
  const belum = allPay().filter(p => p.status === 'belum');
  const masuk = allPay().filter(p => p.status === 'lunas' && (p.paidDate || '').startsWith(m)).reduce((a, p) => a + num(p.amount), 0);
  const todaySlots = isHoliday(today()) ? [] : slotsOn(now.getDay());
  const noInv = active.filter(x => num(x.fee) > 0 && !allPay().some(p => p.studentId === x.id && p.ym === m));
  const steps = [
    [C().students.length > 0, 'Tambah siswa dan jadwalnya', '#siswa'],
    [!!s.bank, 'Isi rekening pembayaran', '#pengaturan']
  ];
  const onboard = steps.some(x => !x[0]) ? `<div class="card" style="margin-bottom:18px"><h3 style="margin-bottom:10px">Mulai dari sini</h3><div class="list">${steps.map(([ok, t, href]) => `<a class="item" href="${href}" style="text-decoration:none;color:inherit"><span class="badge ${ok ? 'ok' : ''}">${ok ? 'Selesai' : 'Belum'}</span><b>${t}</b></a>`).join('')}</div></div>` : '';
  return `<section class="hero"><div><h1>${hi}!</h1><p>${DAYS[now.getDay()]}, ${fdate(today())}. ${isHoliday(today()) ? 'Hari ini libur, tidak ada les.' : todaySlots.length ? `Hari ini ada ${todaySlots.length} jadwal les.` : 'Belum ada jadwal les hari ini.'}</p><div class="row"><a class="btn" href="#absensi">Isi absensi hari ini</a><a class="btn ghost" href="#tagihan">Tagihan bulanan</a></div></div><img src="logo-brown.png" alt=""></section>
  ${onboard}
  <div class="grid g4" style="margin-bottom:18px">
    <div class="card stat"><b>${active.length}</b><span>Siswa aktif</span></div>
    <div class="card stat"><b>${sesiBulan}</b><span>Pertemuan terlaksana bulan ini</span></div>
    <div class="card stat"><b>${rp(masuk)}</b><span>Pemasukan bulan ini</span></div>
    <div class="card stat"><b>${rp(belum.reduce((a, p) => a + num(p.amount), 0))}</b><span>${belum.length} tagihan belum dibayar</span></div>
  </div>
  <div class="grid g2">
    <div class="card"><h2 style="margin-bottom:12px">Jadwal hari ini</h2>${todaySlots.length ? `<div class="list">${todaySlots.map(x => `<div class="item"><div class="av">${esc(initials(x.st.name))}</div><div class="meta"><b>${esc(x.st.name)}</b><span class="muted small">${esc(x.time || 'Jam belum diisi')}${tutorById(x.st.tutorId) ? ' · ' + esc(tutorById(x.st.tutorId).name) : ''}</span></div></div>`).join('')}</div>` : '<p class="muted">Tidak ada jadwal hari ini.</p>'}</div>
    <div class="card"><h2 style="margin-bottom:12px">Tagihan ${fmonth(m)}</h2>${noInv.length ? `<p class="muted" style="margin-bottom:12px">${noInv.length} siswa belum dibuatkan tagihan bulan ini.</p><a class="btn" href="#tagihan">Buka tagihan bulanan</a>` : '<p class="muted">Semua tagihan bulan ini sudah dibuat.</p>'}</div>
  </div>`;
};

VIEWS.siswa = () => {
  const list = C().students.slice().sort((a, b) => a.name.localeCompare(b.name));
  const head = pageHead('Siswa', `${list.length} siswa terdaftar`, `<button class="btn" data-act="editStudent">${ico('plus')}Tambah siswa</button>`);
  if (!list.length) return head + emptyState('Belum ada siswa', 'Tambahkan siswa pertama. Nama, orang tua, WhatsApp, jadwal, dan biaya bulanan diketik langsung di sini.', `<button class="btn" data-act="editStudent">${ico('plus')}Tambah siswa</button>`);
  const m = today().slice(0, 7);
  return head + `<div class="search"><input type="text" id="q" placeholder="Cari nama siswa atau orang tua" aria-label="Cari siswa" value="${esc(ui.q)}"></div>
  <div class="list" id="slist">${list.map(s => `<button class="item" data-act="detail" data-id="${s.id}" data-n="${esc((s.name + ' ' + (s.parent || '')).toLowerCase())}"><div class="av">${esc(initials(s.name))}</div><div class="meta"><b>${esc(s.name)}</b><span class="muted small">${esc(s.parent || 'Orang tua belum diisi')} · ${(s.slots || []).map(x => DAYS[x.day].slice(0, 3)).join(', ') || 'Belum ada jadwal'} · ${rp(s.fee)}/bulan</span></div>${s.active === false ? '<span class="badge">Nonaktif</span>' : monthBadge(s, m)}</button>`).join('')}</div>`;
};

VIEWS.absensi = () => {
  const d = ui.absenDate, day = new Date(d + 'T00:00:00').getDay(), hol = C().holidays.find(h => h.date === d);
  const recs = allAtt().filter(a => a.date === d);
  const ids = new Set(slotsOn(day).map(x => x.st.id));
  recs.forEach(r => ids.add(r.studentId)); ui.extra.forEach(i => ids.add(i));
  const rows = [...ids].map(id => studentById(id)).filter(Boolean);
  const times = Object.fromEntries(slotsOn(day).map(x => [x.st.id, x.time]));
  rows.sort((a, b) => (times[a.id] || '99').localeCompare(times[b.id] || '99') || a.name.localeCompare(b.name));
  const others = C().students.filter(s => s.active !== false && !ids.has(s.id)).sort((a, b) => a.name.localeCompare(b.name));
  const head = pageHead('Absensi', `${DAYS[day]}, ${fdate(d)}`, `<input type="date" id="adate" value="${d}" aria-label="Tanggal absensi" style="width:auto">`);
  if (!C().students.length) return head + emptyState('Belum ada siswa', 'Tambahkan siswa dulu agar absensi bisa diisi.', '<a class="btn" href="#siswa">Ke halaman Siswa</a>');
  const holBar = `<div class="card row" style="margin-bottom:14px;${hol ? 'background:var(--warn-bg);border-color:#EBCB8B' : ''}"><div class="sp">${hol ? `<b>Libur semua siswa${hol.note ? ': ' + esc(hol.note) : ''}</b><div class="small">Pertemuan hari ini tidak ditagih.</div>` : '<b>Hari ini libur untuk semua siswa?</b><div class="small muted">Contoh: tanggal merah. Pertemuan yang libur tidak ditagih.</div>'}</div><button class="btn sm ${hol ? 'ghost' : ''}" data-act="${hol ? 'unholiday' : 'holiday'}">${hol ? 'Batalkan libur' : 'Tandai libur'}</button></div>`;
  return head + holBar + `<div class="list">${rows.length ? rows.map(s => {
    const r = recs.find(x => x.studentId === s.id), st = r?.status;
    const b = (k, l) => `<button class="${k[0]}" aria-pressed="${st === k}" data-act="att" data-id="${s.id}" data-s="${k}">${l}</button>`;
    const held = st === 'hadir' || st === 'pengganti';
    const info = held && r && (r.materi || hasScore(r) || r.file) ? `<div class="small" style="flex-basis:100%;padding-left:58px"><strong>${esc(r.materi || 'Materi belum diisi')}</strong>${hasScore(r) ? ` · nilai <strong>${esc(r.score)}</strong>` : ''}${r.file ? ` · <a href="${esc(fileUrl(r.file))}" target="_blank" rel="noopener">buka modul</a>` : ''}</div>` : '';
    return `<div class="item" style="flex-wrap:wrap${hol ? ';opacity:.55' : ''}"><div class="av">${esc(initials(s.name))}</div><div class="meta"><b>${esc(s.name)}</b><span class="muted small">${esc(times[s.id] || 'Di luar jadwal')}${tutorById(s.tutorId) ? ' · ' + esc(tutorById(s.tutorId).name) : ''}</span></div>${held ? `<button class="btn ${r && (r.materi || hasScore(r) || r.file) ? 'ghost' : ''} sm" data-act="meet" data-id="${s.id}">${r && (r.materi || hasScore(r) || r.file) ? 'Ubah materi & nilai' : 'Isi materi & nilai'}</button>` : ''}
    <div class="seg" role="group" aria-label="Status ${esc(s.name)}">${b('hadir', 'Hadir')}${b('pengganti', 'Pengganti')}${b('izin', 'Izin')}${b('alpa', 'Alpa')}${b('libur', 'Libur')}</div>${info}</div>`;
  }).join('') : '<div class="card empty"><p>Tidak ada jadwal di hari ini. Tambahkan siswa dari daftar di bawah bila ada les pengganti.</p></div>'}</div>
  ${others.length ? `<div class="card" style="margin-top:16px"><div class="field" style="margin:0"><label for="addst">Tambah siswa di luar jadwal (les pengganti)</label><select id="addst">${opts(others.map(s => [s.id, s.name]), '', 'Pilih siswa…')}</select></div></div>` : ''}
  <div class="card" style="margin-top:16px"><h3 style="margin-bottom:6px">Cara hitung tagihan</h3><p class="muted small"><b>Hadir</b> dan <b>Pengganti</b> (les di hari lain, jadi pertemuan tetap lengkap), <b>Izin</b>, dan <b>Alpa</b> tetap ditagih penuh. <b>Libur</b> (tanggal merah, tutor berhalangan tanpa pengganti) tidak ditagih: biaya bulanan dikurangi sesuai jumlah pertemuan yang libur.</p></div>`;
};

VIEWS.tagihan = () => {
  const m = ui.month;
  const sts = C().students.filter(s => s.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const rows = sts.map(st => ({ st, c: calcMonth(st, m), inv: allPay().find(p => p.studentId === st.id && p.ym === m) }));
  const manual = allPay().filter(p => !p.ym).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  const total = rows.reduce((a, r) => a + (r.inv ? num(r.inv.amount) : r.c.amount), 0);
  const head = pageHead('Tagihan bulanan', 'Dihitung otomatis dari jadwal, libur, dan kehadiran', `<div class="row"><button class="btn ghost sm" data-act="mprev">‹ Sebelumnya</button><input type="month" id="mon" value="${m}" aria-label="Bulan" style="width:auto"><button class="btn ghost sm" data-act="mnext">Berikutnya ›</button></div>`);
  if (!sts.length) return head + emptyState('Belum ada siswa', 'Tambahkan siswa dan biaya bulanannya dulu.', '<a class="btn" href="#siswa">Ke halaman Siswa</a>');
  return head + `<div class="card row" style="margin-bottom:14px"><div class="sp"><b>${fmonth(m)}</b><div class="muted small">Total tagihan ${rp(total)} · ${rows.filter(r => r.inv?.status === 'lunas').length} dari ${rows.length} sudah lunas</div></div><button class="btn" data-act="genInv">Buat / perbarui semua tagihan</button></div>
  <div class="list">${rows.map(({ st, c, inv }) => {
    const amt = inv ? inv.amount : c.amount; const link = inv ? waLink(st.wa, invoiceText(inv)) : '';
    const detail = !c.total ? 'Belum ada jadwal' : `${c.held} dari ${c.total} pertemuan${c.libur ? ' · ' + c.libur + ' libur' : ''}${c.ganti ? ' · ' + c.ganti + ' pengganti' : ''}${c.izin ? ' · ' + c.izin + ' izin' : ''}${c.alpa ? ' · ' + c.alpa + ' alpa' : ''}`;
    return `<div class="item" style="flex-wrap:wrap"><div class="meta"><b>${esc(st.name)}</b><span class="muted small">${esc(detail)}</span></div><div style="text-align:right"><b>${rp(amt)}</b>${c.libur ? `<div class="small muted">dari ${rp(c.fee)}</div>` : ''}</div>
    <div class="row">${!inv ? '<span class="badge">Belum dibuat</span>' : inv.status === 'lunas' ? `<span class="badge ok">Lunas ${fdate(inv.paidDate)}</span><button class="btn ghost sm" data-act="unpaid" data-id="${inv.id}">Batalkan</button>` : `${link ? `<a class="btn wa sm" href="${esc(link)}" target="_blank" rel="noopener">${ico('wa')}Kirim WA</a>` : '<span class="badge warn">Nomor WA kosong</span>'}<button class="btn sm" data-act="markpaid" data-id="${inv.id}">Tandai lunas</button>`}<button class="btn ghost sm" data-act="preview" data-id="${st.id}">Lihat pesan</button></div></div>`;
  }).join('')}</div>
  <div class="card" style="margin-top:18px"><div class="row" style="margin-bottom:8px"><h2>Tagihan lain</h2><span class="sp"></span><button class="btn sm" data-act="newpay">${ico('plus')}Tambah</button></div>${manual.length ? `<div class="list">${manual.map(p => `<div class="item" style="flex-wrap:wrap"><div class="meta"><b>${esc(studentById(p.studentId)?.name || 'Siswa dihapus')}</b><span class="muted small">${esc(p.desc)} · ${p.status === 'lunas' ? 'Lunas ' + fdate(p.paidDate) : 'Dibuat ' + fdate(p.created)}</span></div><b>${rp(p.amount)}</b><div class="row">${p.status === 'belum' ? `${waLink(studentById(p.studentId)?.wa, invoiceText(p)) ? `<a class="btn wa sm" href="${esc(waLink(studentById(p.studentId)?.wa, invoiceText(p)))}" target="_blank" rel="noopener">${ico('wa')}Kirim WA</a>` : ''}<button class="btn sm" data-act="markpaid" data-id="${p.id}">Tandai lunas</button>` : `<button class="btn ghost sm" data-act="unpaid" data-id="${p.id}">Batalkan</button>`}<button class="btn danger sm" data-act="delpay" data-id="${p.id}">Hapus</button></div></div>`).join('')}</div>` : '<p class="muted">Untuk biaya di luar bulanan, misalnya pendaftaran atau buku.</p>'}</div>`;
};

VIEWS.nilai = () => {
  const m = ui.month;
  const sts = C().students.filter(s => s.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const all = allGrades().filter(g => !ui.gs || g.studentId === ui.gs).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 120);
  const head = pageHead('Nilai, modul, dan catatan', 'Semua ini ikut masuk ke laporan orang tua', `<div class="row"><button class="btn ghost sm" data-act="mprev">‹</button><input type="month" id="mon" value="${m}" aria-label="Bulan" style="width:auto"><button class="btn ghost sm" data-act="mnext">›</button><button class="btn" data-act="newGrade">${ico('plus')}Tambah nilai / modul</button></div>`);
  if (!sts.length) return head + emptyState('Belum ada siswa', 'Tambahkan siswa dulu sebelum mencatat nilai.', '<a class="btn" href="#siswa">Ke halaman Siswa</a>');
  const hasS = g => g.score !== null && g.score !== undefined && g.score !== '';
  const tone = v => v >= 80 ? 'ok' : v >= 65 ? 'warn' : 'bad';
  const rows = sts.map(s => { const g = allGrades().filter(x => x.studentId === s.id && hasS(x)); const gm = g.filter(x => x.date.startsWith(m)); const avg = a => a.length ? Math.round(a.reduce((t, x) => t + num(x.score), 0) / a.length) : null; return { s, n: g.length, all: avg(g), mo: avg(gm), note: noteOf(s.id, m) }; });
  return head + `<div class="card" style="margin-bottom:16px"><h2 style="margin-bottom:8px">Ringkasan ${fmonth(m)}</h2><div style="overflow:auto"><table><thead><tr><th>Siswa</th><th class="r">Rata-rata bulan ini</th><th class="r">Keseluruhan</th><th>Catatan guru</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.s.name)}</td><td class="r">${r.mo === null ? '-' : `<span class="badge ${tone(r.mo)}">${r.mo}</span>`}</td><td class="r">${r.all === null ? '-' : r.all}</td><td><button class="btn ${r.note ? 'ghost' : ''} sm" data-act="editNote" data-id="${r.s.id}">${r.note ? 'Ubah catatan' : 'Isi catatan'}</button></td></tr>`).join('')}</tbody></table></div></div>
  <div class="field" style="max-width:340px"><label for="gsel">Tampilkan nilai dan modul</label><select id="gsel">${opts(sts.map(s => [s.id, s.name]), ui.gs, 'Semua siswa')}</select></div>
  <div class="list">${all.length ? all.map(g => `<div class="item" style="flex-wrap:wrap">${hasS(g) ? `<span class="badge ${tone(num(g.score))}" style="font-size:1rem;min-width:44px;justify-content:center">${esc(g.score)}</span>` : '<span class="badge" style="min-width:44px;justify-content:center">Modul</span>'}<div class="meta"><b>${esc(studentById(g.studentId)?.name || 'Siswa dihapus')}</b><span class="muted small">${fdate(g.date)} · ${esc(g.subject)}${g.topic ? ' · ' + esc(g.topic) : ''}${g.note ? ' · ' + esc(g.note) : ''}</span></div>${g.file ? `<a class="btn ghost sm" href="${esc(fileUrl(g.file))}" target="_blank" rel="noopener">Buka modul</a>` : ''}<button class="btn danger sm" data-act="delGrade" data-id="${g.id}" aria-label="Hapus">Hapus</button></div>`).join('') : '<div class="card empty"><p>Belum ada nilai atau modul tercatat.</p></div>'}</div>`;
};

VIEWS.rapor = () => {
  const m = ui.month;
  const sts = C().students.filter(s => s.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const head = pageHead('Laporan perkembangan siswa', 'Kehadiran, nilai, catatan guru, dan tagihan dalam satu laporan per anak', `<div class="row"><button class="btn ghost sm" data-act="mprev">‹ Sebelumnya</button><input type="month" id="mon" value="${m}" aria-label="Bulan" style="width:auto"><button class="btn ghost sm" data-act="mnext">Berikutnya ›</button></div>`);
  if (!sts.length) return head + emptyState('Belum ada siswa', 'Tambahkan siswa dulu.', '<a class="btn" href="#siswa">Ke halaman Siswa</a>');
  return head + `<div class="list">${sts.map(st => {
    const c = calcMonth(st, m), g = allGrades().filter(x => x.studentId === st.id && x.date.startsWith(m) && x.score !== null && x.score !== undefined && x.score !== '');
    const avg = g.length ? Math.round(g.reduce((a, x) => a + num(x.score), 0) / g.length) : null;
    const n = noteOf(st.id, m);
    return `<button class="item" data-act="report" data-id="${st.id}" style="flex-wrap:wrap"><div class="av">${esc(initials(st.name))}</div><div class="meta"><b>${esc(st.name)}</b><span class="muted small">Hadir ${c.hadir} dari ${c.total} jadwal${c.libur ? ' · ' + c.libur + ' libur' : ''} · ${avg === null ? 'belum ada nilai' : 'rata-rata ' + avg} · ${n ? 'catatan terisi' : 'catatan kosong'}</span></div><span class="badge ${n && avg !== null ? 'ok' : 'warn'}">${n && avg !== null ? 'Siap dikirim' : 'Belum lengkap'}</span></button>`;
  }).join('')}</div>`;
};

VIEWS.jadwal = () => {
  const t = new Date().getDay();
  const order = [1, 2, 3, 4, 5, 6, 0];
  const any = C().students.some(s => (s.slots || []).length);
  return pageHead('Jadwal', 'Jadwal mingguan semua siswa aktif') + (any ? `<div class="week">${order.map(d => `<section class="col ${d === t ? 'today' : ''}"><h3>${DAYS[d]}${d === t ? ' <span class="badge ok">Hari ini</span>' : ''}</h3>${slotsOn(d).map(x => `<div class="slot"><b>${esc(x.time ? x.time + ' ' : '')}${esc(x.st.name)}</b>${tutorById(x.st.tutorId) ? `<span class="muted">${esc(tutorById(x.st.tutorId).name)}</span>` : ''}</div>`).join('') || '<p class="muted small">Kosong</p>'}</section>`).join('')}</div>` : emptyState('Jadwal masih kosong', 'Pilih hari les saat menambah atau mengubah data siswa.', '<a class="btn" href="#siswa">Ke halaman Siswa</a>'));
};

VIEWS.tutor = () => {
  const m = today().slice(0, 7);
  const head = pageHead('Tutor', `${C().tutors.length} tutor`, `<button class="btn" data-act="editTutor">${ico('plus')}Tambah tutor</button>`);
  if (!C().tutors.length) return head + emptyState('Belum ada tutor', 'Opsional. Tambahkan tutor dan fee per sesi bila ingin menghitung honor di laporan bulanan.', `<button class="btn" data-act="editTutor">${ico('plus')}Tambah tutor</button>`);
  return head + `<div class="list">${C().tutors.map(t => {
    const n = allAtt().filter(a => a.tutorId === t.id && (a.status === 'hadir' || a.status === 'pengganti') && a.date.startsWith(m)).length;
    const ns = C().students.filter(s => s.tutorId === t.id && s.active !== false).length;
    return `<button class="item" data-act="editTutor" data-id="${t.id}"><div class="av">${esc(initials(t.name))}</div><div class="meta"><b>${esc(t.name)}</b><span class="muted small">${rp(t.fee)} per sesi · ${ns} siswa · ${n} sesi bulan ini</span></div>${t.active === false ? '<span class="badge">Nonaktif</span>' : ''}</button>`;
  }).join('')}</div>`;
};

VIEWS.laporan = () => {
  const m = ui.month;
  const att = allAtt().filter(a => (a.status === 'hadir' || a.status === 'pengganti') && a.date.startsWith(m));
  const pays = allPay().filter(p => p.status === 'lunas' && (p.paidDate || '').startsWith(m));
  const exps = allExp().filter(e => (e.date || '').startsWith(m)).sort((a, b) => a.date.localeCompare(b.date));
  const income = pays.reduce((a, p) => a + num(p.amount), 0);
  const billed = C().students.filter(s => s.active !== false).reduce((a, s) => { const inv = allPay().find(p => p.studentId === s.id && p.ym === m); return a + (inv ? num(inv.amount) : 0); }, 0);
  const byT = {};
  att.forEach(a => { const k = a.tutorId || '-'; (byT[k] ||= { n: 0, fee: 0 }); byT[k].n++; byT[k].fee += num(a.fee); });
  const fees = Object.values(byT).reduce((a, x) => a + x.fee, 0);
  const other = exps.reduce((a, e) => a + num(e.amount), 0);
  const profit = income - fees - other;
  const head = pageHead('Laporan bulanan', 'Pemasukan, fee tutor, dan laba bersih', `<div class="row"><button class="btn ghost sm" data-act="mprev">‹ Sebelumnya</button><input type="month" id="mon" value="${m}" aria-label="Bulan" style="width:auto"><button class="btn ghost sm" data-act="mnext">Berikutnya ›</button></div>`);
  return head + `<div class="grid g4" style="margin-bottom:16px">
    <div class="card stat"><b>${rp(income)}</b><span>Pemasukan (${pays.length} pembayaran)</span></div>
    <div class="card stat"><b>${rp(billed)}</b><span>Total ditagihkan bulan ini</span></div>
    <div class="card stat"><b>${rp(fees + other)}</b><span>Fee tutor ${rp(fees)} + lain ${rp(other)}</span></div>
    <div class="card stat"><b class="${profit >= 0 ? 'pos' : 'neg'}">${rp(profit)}</b><span>Laba bersih ${fmonth(m)}</span></div></div>
  <div class="grid g2">
    <div class="card"><h2 style="margin-bottom:8px">Fee tutor</h2>${Object.keys(byT).length ? `<table><thead><tr><th>Tutor</th><th class="r">Sesi</th><th class="r">Fee</th></tr></thead><tbody>${Object.entries(byT).map(([k, x]) => `<tr><td>${esc(k === '-' ? 'Tutor (fee standar)' : tutorById(k)?.name || 'Tutor dihapus')}</td><td class="r">${x.n}</td><td class="r">${rp(x.fee)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Belum ada pertemuan hadir bulan ini.</p>'}</div>
    <div class="card"><div class="row" style="margin-bottom:8px"><h2>Pengeluaran lain</h2><span class="sp"></span><button class="btn sm" data-act="newExp">${ico('plus')}Tambah</button></div>${exps.length ? `<table><tbody>${exps.map(e => `<tr><td>${fdate(e.date)}</td><td>${esc(e.name)}</td><td class="r">${rp(e.amount)}</td><td class="r"><button class="btn danger sm" data-act="delExp" data-id="${e.id}" aria-label="Hapus ${esc(e.name)}">Hapus</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Sewa, listrik, ATK, dan lainnya bisa dicatat di sini.</p>'}</div>
  </div>
  <div class="row" style="margin-top:16px"><button class="btn ghost" data-act="copyReport">Salin ringkasan</button></div>`;
};

VIEWS.pengaturan = () => {
  const s = settings();
  return pageHead('Pengaturan', 'Data lembaga, pesan tagihan, dan cadangan data') + `
  <div class="grid g2">
  <form class="card" data-form="settings"><h2 style="margin-bottom:14px">Data lembaga</h2>
    ${field('Nama lembaga', `<input type="text" name="name" value="${esc(s.name)}">`)}
    ${field('Nomor WhatsApp lembaga', `<input type="tel" name="wa" value="${esc(s.wa)}" placeholder="08xxxxxxxxxx">`)}
    ${field('Fee tutor per pertemuan (Rp)', `<input type="number" name="tutorFee" min="0" step="500" value="${esc(s.tutorFee)}">`, 'Dipakai bila siswa tidak punya tutor khusus. Fee yang sudah tercatat di absensi tidak berubah.')}
    ${field('Rekening pembayaran', `<textarea name="bank" placeholder="BCA 1234567890 a.n. ...">${esc(s.bank)}</textarea>`, 'Muncul di pesan tagihan.')}
    ${field('Template pesan laporan dan tagihan', `<textarea name="template" style="min-height:230px">${esc(s.template)}</textarea>`, 'Kata kunci: {ortu} {nama} {bulan} {lembaga} {kehadiran} {materi} {nilai} {catatan} {nominal} {rincian} {rekening}')}
    <div class="row"><button class="btn" type="submit">Simpan pengaturan</button><button class="btn ghost" type="button" data-act="resetTpl">Kembalikan template awal</button></div></form>
  <div class="grid" style="align-content:start">
    <div class="card"><h2 style="margin-bottom:6px">Keamanan</h2>${SERVER ? '<p class="muted small" style="margin-bottom:12px">Login dikelola di server. Untuk mengganti username atau password, ubah <b>APP_USER</b> dan <b>APP_PASSWORD</b> di pengaturan Vercel, lalu deploy ulang.</p>' : `<p class="muted small" style="margin-bottom:12px">Username saat ini: <b>${esc(authOf().user)}</b></p>`}<div class="row">${SERVER ? '' : '<button class="btn ghost" data-act="changePw">Ganti username / password</button>'}<button class="btn ghost" data-act="logout">Keluar</button></div></div>
    <div class="card"><h2 style="margin-bottom:6px">Cadangan data</h2><p class="muted small" style="margin-bottom:12px">Simpan salinan data siswa, absensi, nilai, dan tagihan secara berkala.</p>
      <div class="row">${downloads ? '<button class="btn" data-act="backup">Unduh cadangan</button>' : ''}<button class="btn ghost" data-act="copyBackup">Salin data</button><button class="btn ghost" data-act="restore">Pulihkan</button></div></div>
    <div class="card"><h2 style="margin-bottom:6px">Hapus semua data</h2><p class="muted small" style="margin-bottom:12px">Menghapus seluruh siswa, tutor, absensi, nilai, dan tagihan. Tidak bisa dibatalkan.</p><button class="btn danger" data-act="wipe">Hapus semua data</button></div>
  </div></div>`;
};

/* ===== forms (modals) ===== */
function studentForm(id) {
  const s = id ? studentById(id) : { active: true, slots: [] };
  const days = [1, 2, 3, 4, 5, 6, 0].map(d => {
    const sl = (s.slots || []).find(x => x.day === d);
    return `<div class="dayrow"><label><input type="checkbox" name="d${d}" ${sl ? 'checked' : ''}>${DAYS[d]}</label><input type="time" name="t${d}" value="${esc(sl?.time || '')}" aria-label="Jam ${DAYS[d]}"></div>`;
  }).join('');
  openModal(id ? 'Ubah data siswa' : 'Tambah siswa', `<form data-form="student" data-id="${id || ''}">
    ${field('Nama siswa', `<input type="text" name="name" required value="${esc(s.name)}">`)}
    <div class="two">${field('Kelas / jenjang', `<input type="text" name="level" value="${esc(s.level)}" placeholder="Contoh: Kelas 4 SD">`)}${field('Mata pelajaran', `<input type="text" name="subject" value="${esc(s.subject)}" placeholder="Contoh: Calistung">`)}</div>
    <div class="two">${field('Nama orang tua', `<input type="text" name="parent" value="${esc(s.parent)}" placeholder="Contoh: Ibu Marlis">`)}${field('WhatsApp orang tua', `<input type="tel" name="wa" value="${esc(s.wa)}" placeholder="08xxxxxxxxxx">`)}</div>
    ${field('Biaya les per bulan (Rp)', `<input type="number" name="fee" min="0" step="1000" required value="${esc(s.fee ?? '')}">`, 'Ditagih penuh bila semua pertemuan terlaksana. Bila ada libur, dikurangi otomatis.')}
    <div class="field"><span class="lbl">Hari les mingguan</span><div class="days">${days}</div><small>Jam boleh dikosongkan.</small></div>
    <div class="two">${field('Mulai les (opsional)', `<input type="date" name="start" value="${esc(s.start)}">`)}${field('Tutor (opsional)', `<select name="tutorId">${opts(C().tutors.map(t => [t.id, t.name]), s.tutorId, 'Belum dipilih')}</select>`)}</div>
    ${field('Catatan', `<textarea name="notes">${esc(s.notes)}</textarea>`)}
    <div class="field"><label class="row" style="gap:8px"><input type="checkbox" name="active" ${s.active !== false ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--brand)"> Siswa aktif</label></div>
    <div class="row"><button class="btn" type="submit">Simpan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`);
}
function tutorForm(id) {
  const t = id ? tutorById(id) : { active: true, fee: '' };
  openModal(id ? 'Ubah tutor' : 'Tambah tutor', `<form data-form="tutor" data-id="${id || ''}">
    ${field('Nama tutor', `<input type="text" name="name" required value="${esc(t.name)}">`)}
    ${field('WhatsApp', `<input type="tel" name="wa" value="${esc(t.wa)}">`)}
    ${field('Fee per sesi (Rp)', `<input type="number" name="fee" min="0" step="1000" required value="${esc(t.fee)}">`, 'Dipakai untuk laporan bulanan. Absensi yang sudah tercatat memakai fee saat itu.')}
    <div class="field"><label class="row" style="gap:8px"><input type="checkbox" name="active" ${t.active !== false ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--brand)"> Tutor aktif</label></div>
    <div class="row"><button class="btn" type="submit">Simpan</button>${id ? '<button class="btn danger" type="button" data-act="delTutor" data-id="' + id + '">Hapus</button>' : ''}<button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`);
}
function payForm() {
  const sts = C().students.filter(s => s.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  if (!sts.length) { toast('Tambahkan siswa dulu'); return; }
  openModal('Tambah tagihan lain', `<form data-form="pay">
    ${field('Siswa', `<select name="studentId">${opts(sts.map(s => [s.id, s.name]), sts[0].id)}</select>`)}
    ${field('Keterangan', `<input type="text" name="desc" required placeholder="Contoh: Pendaftaran">`)}
    ${field('Total (Rp)', `<input type="number" name="amount" min="0" required>`)}
    <div class="row"><button class="btn" type="submit">Simpan tagihan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`);
}
function gradeForm() {
  const sts = C().students.filter(s => s.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  if (!sts.length) { toast('Tambahkan siswa dulu'); return; }
  openModal('Tambah nilai / modul', `<form data-form="grade">
    ${field('Siswa', `<select name="studentId">${opts(sts.map(s => [s.id, s.name]), ui.gs || sts[0].id)}</select>`)}
    <div class="two">${field('Tanggal', `<input type="date" name="date" value="${today()}" required>`)}${field('Nilai (0-100)', `<input type="number" name="score" min="0" max="100">`, 'Kosongkan bila hanya mengunggah modul.')}</div>
    <div class="two">${field('Mata pelajaran', `<input type="text" name="subject" required placeholder="Contoh: Matematika">`)}${field('Materi (opsional)', `<input type="text" name="topic" placeholder="Contoh: Pecahan">`)}</div>
    ${field('Catatan (opsional)', `<input type="text" name="note" placeholder="Contoh: Sudah lancar perkalian">`)}
    ${assetsCap ? field('Berkas modul (opsional)', `<input type="file" name="file" accept="image/png,image/jpeg,image/webp,application/pdf">`, 'PDF atau foto (JPG, PNG), maksimal 20 MB.') : '<p class="muted small" style="margin-bottom:14px">Unggah modul hanya tersedia saat kamu membuka aplikasi sebagai pemilik.</p>'}
    <div class="row"><button class="btn" type="submit" id="gsave">Simpan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`);
}
function meetForm(sid) {
  const st = studentById(sid), r = (S.att[ui.absenDate.slice(0, 7)] || []).find(a => a.studentId === sid && a.date === ui.absenDate) || {};
  openModal(`Pertemuan ${st.name}`, `<form data-form="meet" data-id="${sid}">
    <p class="muted small" style="margin-bottom:12px">${DAYS[new Date(ui.absenDate + 'T00:00:00').getDay()]}, ${fdate(ui.absenDate)}</p>
    ${field('Materi yang dipelajari', `<textarea name="materi" style="min-height:80px" placeholder="Contoh: Perkalian 2 dan 3, latihan membaca suku kata">${esc(r.materi)}</textarea>`)}
    <div class="two">${field('Mata pelajaran (opsional)', `<input type="text" name="subject" value="${esc(r.subject || st.subject)}" placeholder="Contoh: Matematika">`)}${field('Nilai hari ini (0-100)', `<input type="number" name="score" min="0" max="100" value="${hasScore(r) ? esc(r.score) : ''}">`, 'Kosongkan bila tidak ada penilaian.')}</div>
    ${field('Catatan pertemuan (opsional)', `<input type="text" name="note" value="${esc(r.note)}" placeholder="Contoh: Fokus dan aktif bertanya">`)}
    ${assetsCap ? field('Modul hari ini (opsional)', `<input type="file" name="file" accept="image/png,image/jpeg,image/webp,application/pdf">`, r.file ? 'Sudah ada modul terlampir. Pilih berkas baru untuk menggantinya.' : 'PDF atau foto (JPG, PNG), maksimal 20 MB.') : ''}
    <div class="row"><button class="btn" type="submit" id="gsave">Simpan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`);
}
function noteForm(sid) {
  const st = studentById(sid), n = noteOf(sid, ui.month) || {};
  openModal('Catatan ' + st.name, `<form data-form="note" data-id="${sid}">
    <p class="muted small" style="margin-bottom:12px">Bulan ${fmonth(ui.month)}. Isi yang perlu saja, baris kosong tidak ikut dikirim.</p>
    ${field('Perkembangan bulan ini', `<textarea name="progress">${esc(n.progress)}</textarea>`)}
    ${field('Kelebihan', `<textarea name="strength" style="min-height:70px">${esc(n.strength)}</textarea>`)}
    ${field('Perlu ditingkatkan', `<textarea name="improve" style="min-height:70px">${esc(n.improve)}</textarea>`)}
    ${field('Saran untuk dilatih di rumah', `<textarea name="advice" style="min-height:70px">${esc(n.advice)}</textarea>`)}
    <div class="row"><button class="btn" type="submit">Simpan catatan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`);
}
function reportModal(id) {
  const st = studentById(id); if (!st) return;
  const m = ui.month, c = calcMonth(st, m);
  const g = allGrades().filter(x => x.studentId === id && x.date.startsWith(m)).sort((a, b) => a.date.localeCompare(b.date));
  const gs = g.filter(x => x.score !== null && x.score !== undefined && x.score !== '');
  const avg = gs.length ? Math.round(gs.reduce((a, x) => a + num(x.score), 0) / gs.length) : null;
  const n = noteOf(id, m) || {}, inv = allPay().find(p => p.studentId === id && p.ym === m);
  const stat = { hadir: ['ok', 'Hadir'], pengganti: ['ok', 'Pengganti'], izin: ['warn', 'Izin'], alpa: ['bad', 'Alpa'], libur: ['warn', 'Libur'], '': ['', 'Belum diisi'] };
  const text = invoiceText(inv || { studentId: id, ym: m, desc: 'Les ' + fmonth(m), amount: c.amount });
  const link = waLink(st.wa, text);
  openModal(`Laporan ${st.name}`, `<p class="muted" style="margin-bottom:12px">${fmonth(m)} · ${esc(st.parent || 'Orang tua belum diisi')}</p>
  <div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:8px">Kehadiran</h3><p class="small muted" style="margin-bottom:8px">${c.hadir} hadir dari ${c.total} jadwal${c.ganti ? ', ' + c.ganti + ' pengganti' : ''}${c.izin ? ', ' + c.izin + ' izin' : ''}${c.alpa ? ', ' + c.alpa + ' alpa' : ''}${c.libur ? ', ' + c.libur + ' libur' : ''}</p><div class="row">${c.rows.length ? c.rows.map(r => `<span class="badge ${stat[r.status][0]}">${fdate(r.date).slice(0, -5)} · ${stat[r.status][1]}</span>`).join('') : '<span class="muted small">Belum ada jadwal.</span>'}</div></div>
  <div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:8px">Materi per pertemuan</h3>${monthMeetings(st, m).filter(o => o.status === 'hadir' || o.status === 'pengganti').map(o => { const r = o.rec || {}; return `<div class="row small" style="padding:4px 0;align-items:flex-start"><span style="min-width:74px">${fdate(o.date).slice(0, -5)}</span><span class="sp">${esc(r.materi || 'Materi belum diisi')}${r.file ? ` · <a href="${esc(fileUrl(r.file))}" target="_blank" rel="noopener">modul</a>` : ''}</span><b>${hasScore(r) ? esc(r.score) : ''}</b></div>`; }).join('') || '<p class="muted small">Belum ada pertemuan hadir. Isi materi dari menu Absensi.</p>'}</div>
  <div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:8px">Capaian nilai${avg !== null ? ` · rata-rata ${avg}` : ''}</h3>${g.length ? g.map(x => `<div class="row small" style="padding:3px 0"><span class="sp">${fdate(x.date)} · ${esc(x.subject)}${x.topic ? ' (' + esc(x.topic) + ')' : ''}</span><b>${x.score === null || x.score === undefined || x.score === '' ? 'Modul' : esc(x.score)}</b></div>`).join('') : '<p class="muted small">Belum ada nilai bulan ini.</p>'}</div>
  <div class="card" style="margin-bottom:12px"><div class="row" style="margin-bottom:6px"><h3>Catatan guru</h3><span class="sp"></span><button class="btn ghost sm" data-act="editNote" data-id="${id}">${noteOf(id, m) ? 'Ubah' : 'Isi catatan'}</button></div>${[['Perkembangan', n.progress], ['Kelebihan', n.strength], ['Perlu ditingkatkan', n.improve], ['Saran di rumah', n.advice]].filter(x => x[1]).map(x => `<p class="small"><b>${x[0]}:</b> ${esc(x[1])}</p>`).join('') || '<p class="muted small">Belum ada catatan bulan ini.</p>'}</div>
  <div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:6px">Tagihan</h3><p><b>${rp(inv ? inv.amount : c.amount)}</b> ${inv ? (inv.status === 'lunas' ? '<span class="badge ok">Lunas</span>' : '<span class="badge warn">Belum bayar</span>') : '<span class="badge">Belum dibuat</span>'}</p>${c.libur ? `<p class="small muted">${rp(c.fee)} x ${c.held}/${c.total} pertemuan</p>` : ''}</div>
  <div class="row">${downloads ? `<button class="btn" data-act="pdf" data-id="${id}">Unduh laporan PDF</button>` : ''}${st.wa ? `<button class="btn wa" data-act="waPdf" data-id="${id}">${ico('wa')}Buka WhatsApp ortu</button>` : '<span class="badge warn">Nomor WA kosong</span>'}</div>
  <p class="muted small" style="margin:10px 0 12px">Unduh PDF, buka WhatsApp ortu, lalu lampirkan file PDF-nya di chat. WhatsApp tidak bisa menerima file otomatis dari aplikasi.</p>
  <div class="row"><a class="btn ghost sm" ${link ? `href="${esc(link)}" target="_blank" rel="noopener"` : 'hidden'}>Kirim laporan versi teks</a><button class="btn ghost sm" data-act="copyRpt">Salin pesan teks</button></div>`);
  ACT.copyRpt = async () => { if (!await copyText(text)) toast('Salin manual dari tombol Kirim WA'); };
}
function detail(id) {
  const s = studentById(id); if (!s) return;
  const m = ui.month, c = calcMonth(s, m);
  const recs = allAtt().filter(a => a.studentId === id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const gr = allGrades().filter(g => g.studentId === id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const link = waLink(s.wa, `Halo ${s.parent || 'Bapak/Ibu'}, kami dari ${settings().name}. `);
  openModal(s.name, `<div class="row" style="margin-bottom:14px">${s.active === false ? '<span class="badge">Nonaktif</span>' : monthBadge(s, m)}<span class="muted small">${esc(s.level || '')}${s.subject ? ' · ' + esc(s.subject) : ''}</span></div>
  <div class="card" style="margin-bottom:12px"><p><b>Orang tua:</b> ${esc(s.parent || '-')}</p><p><b>WhatsApp:</b> ${esc(s.wa || '-')}</p><p><b>Jadwal:</b> ${(s.slots || []).length ? s.slots.map(x => DAYS[x.day] + (x.time ? ' ' + x.time : '')).join(', ') : '-'}</p><p><b>Biaya:</b> ${rp(s.fee)} per bulan</p><p><b>Tagihan ${fmonth(m)}:</b> ${rp(c.amount)}${c.libur ? ` (${c.held} dari ${c.total} pertemuan)` : ''}</p>${tutorById(s.tutorId) ? `<p><b>Tutor:</b> ${esc(tutorById(s.tutorId).name)}</p>` : ''}${s.notes ? `<p><b>Catatan:</b> ${esc(s.notes)}</p>` : ''}</div>
  <div class="card" style="margin-bottom:12px"><h3 style="margin-bottom:8px">Riwayat absensi</h3>${recs.length ? recs.map(r => `<div class="row small" style="padding:3px 0"><span class="sp">${fdate(r.date)}</span><span class="badge ${r.status === 'hadir' || r.status === 'pengganti' ? 'ok' : r.status === 'izin' || r.status === 'libur' ? 'warn' : 'bad'}">${r.status}</span></div>`).join('') : '<p class="muted small">Belum ada absensi.</p>'}</div>
  <div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:8px">Nilai terakhir</h3>${gr.length ? gr.map(g => `<div class="row small" style="padding:3px 0"><span class="sp">${fdate(g.date)} · ${esc(g.subject)}${g.topic ? ' (' + esc(g.topic) + ')' : ''}</span><b>${g.score === null || g.score === undefined || g.score === '' ? 'Modul' : esc(g.score)}</b></div>`).join('') : '<p class="muted small">Belum ada nilai.</p>'}</div>
  <div class="row"><button class="btn" data-act="editStudent" data-id="${id}">Ubah data</button>${link ? `<a class="btn wa" href="${esc(link)}" target="_blank" rel="noopener">${ico('wa')}Chat orang tua</a>` : ''}<button class="btn danger" data-act="delStudent" data-id="${id}">Hapus</button></div>`);
}

/* ===== actions ===== */
function setAtt(sid, date, status) {
  const m = date.slice(0, 7), arr = (S.att[m] ||= []);
  const st = studentById(sid), tu = tutorById(st.tutorId);
  const paid = status === 'hadir' || status === 'pengganti';
  const i = arr.findIndex(a => a.studentId === sid && a.date === date);
  const fields = { status, tutorId: st.tutorId || '', fee: paid ? (tu ? num(tu.fee) : num(settings().tutorFee)) : 0 };
  if (i >= 0 && arr[i].status === status) arr.splice(i, 1);
  else if (i >= 0) Object.assign(arr[i], fields);
  else arr.push({ id: uid(), date, studentId: sid, ...fields });
  saveAtt(m); render();
}
function removeStudent(id) {
  allowEmpty = true;
  C().students = C().students.filter(s => s.id !== id); saveCore();
  Object.keys(S.att).forEach(m => { S.att[m] = S.att[m].filter(a => a.studentId !== id); saveAtt(m); });
  Object.keys(S.pay).forEach(y => { S.pay[y].pay = S.pay[y].pay.filter(p => p.studentId !== id); S.pay[y].grades = (S.pay[y].grades || []).filter(g => g.studentId !== id); S.pay[y].notes = (S.pay[y].notes || []).filter(n => n.studentId !== id); savePay(y); });
}
function reportText() {
  const m = ui.month;
  const att = allAtt().filter(a => (a.status === 'hadir' || a.status === 'pengganti') && a.date.startsWith(m));
  const income = allPay().filter(p => p.status === 'lunas' && (p.paidDate || '').startsWith(m)).reduce((a, p) => a + num(p.amount), 0);
  const fees = att.reduce((a, x) => a + num(x.fee), 0);
  const other = allExp().filter(e => (e.date || '').startsWith(m)).reduce((a, e) => a + num(e.amount), 0);
  return `Laporan ${settings().name} - ${fmonth(m)}\nPemasukan: ${rp(income)}\nFee tutor (${att.length} sesi): ${rp(fees)}\nPengeluaran lain: ${rp(other)}\nLaba bersih: ${rp(income - fees - other)}`;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Tersalin'); return true; } catch (e) { return false; }
}
function backupJSON() { return JSON.stringify({ app: 'frizzie-smart-club', version: 2, exported: today(), data: S }, null, 1); }
function shiftMonth(d) { const [y, m] = ui.month.split('-').map(Number); const x = new Date(y, m - 1 + d, 1); ui.month = x.getFullYear() + '-' + pad(x.getMonth() + 1); render(); }

const ACT = {
  close: closeModal,
  logout: () => { store.del('fsc-auth'); store.del('fsc-token'); API.token = ''; authed = false; closeModal(); render(); },
  changePw: () => openModal('Ganti username dan password', `<form data-form="password">${field('Password saat ini', '<input type="password" name="cur" required autocomplete="current-password">')}${field('Username baru', `<input type="text" name="user" required autocapitalize="none" value="${esc(authOf().user)}">`)}${field('Password baru', '<input type="password" name="pw" required minlength="6" autocomplete="new-password">', 'Minimal 6 karakter.')}<div class="row"><button class="btn" type="submit">Simpan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`),
  ovclose: (e) => { if (e.target.classList.contains('ov')) closeModal(); },
  askyes: () => { const f = ask.fn; closeModal(); f && f(); },
  more: () => openModal('Menu lainnya', `<div class="list">${NAV.slice(4).map(([k, l, i]) => `<a class="item" href="#${k}" style="text-decoration:none;color:inherit"><span style="color:var(--brand);display:flex;width:22px">${ico(i)}</span><b>${l}</b></a>`).join('')}</div>`),
  editStudent: (e, el) => studentForm(el.dataset.id),
  detail: (e, el) => detail(el.dataset.id),
  report: (e, el) => reportModal(el.dataset.id),
  delStudent: (e, el) => ask('Hapus siswa ini beserta absensi, nilai, dan tagihannya?', () => { removeStudent(el.dataset.id); render(); toast('Siswa dihapus'); }),
  editTutor: (e, el) => tutorForm(el.dataset.id),
  delTutor: (e, el) => ask('Hapus tutor ini?', () => { C().tutors = C().tutors.filter(t => t.id !== el.dataset.id); C().students.forEach(s => { if (s.tutorId === el.dataset.id) s.tutorId = ''; }); saveCore(); render(); toast('Tutor dihapus'); }),
  att: (e, el) => setAtt(el.dataset.id, ui.absenDate, el.dataset.s),
  holiday: () => openModal('Tandai libur', `<form data-form="holiday">${field('Tanggal', `<input type="date" name="date" value="${ui.absenDate}" required>`)}${field('Alasan (opsional)', `<input type="text" name="note" placeholder="Contoh: Tanggal merah">`)}<p class="muted small" style="margin-bottom:14px">Semua siswa yang terjadwal di tanggal ini tidak ditagih untuk pertemuan tersebut.</p><div class="row"><button class="btn" type="submit">Tandai libur</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`),
  unholiday: () => { C().holidays = C().holidays.filter(h => h.date !== ui.absenDate); saveCore(); render(); toast('Libur dibatalkan'); },
  genInv: () => { const n = ensureInvoices(ui.month); render(); toast(n ? `${n} tagihan dibuat atau diperbarui` : 'Semua tagihan sudah terbaru'); },
  preview: (e, el) => { const st = studentById(el.dataset.id); const inv = allPay().find(p => p.studentId === st.id && p.ym === ui.month); const c = calcMonth(st, ui.month); const text = invoiceText(inv || { studentId: st.id, ym: ui.month, desc: 'Les ' + fmonth(ui.month), amount: c.amount }); openModal('Pesan untuk ' + st.name, `<textarea readonly style="min-height:300px">${esc(text)}</textarea><div class="row" style="margin-top:12px"><button class="btn" data-act="copyMsg">Salin pesan</button></div>`); ACT.copyMsg = () => copyText(text); },
  newpay: () => payForm(),
  markpaid: (e, el) => { const p = allPay().find(x => x.id === el.dataset.id); openModal('Tandai lunas', `<form data-form="paid" data-id="${p.id}">${field('Tanggal dibayar', `<input type="date" name="date" value="${today()}" required>`, `${rp(p.amount)} · ${esc(p.desc)}`)}<div class="row"><button class="btn" type="submit">Simpan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`); },
  unpaid: (e, el) => { const p = allPay().find(x => x.id === el.dataset.id); p.status = 'belum'; p.paidDate = ''; Object.keys(S.pay).forEach(savePay); render(); toast('Status dikembalikan ke belum bayar'); },
  delpay: (e, el) => ask('Hapus tagihan ini?', () => { Object.keys(S.pay).forEach(y => { S.pay[y].pay = S.pay[y].pay.filter(p => p.id !== el.dataset.id); savePay(y); }); render(); toast('Tagihan dihapus'); }),
  newGrade: gradeForm,
  editNote: (e, el) => noteForm(el.dataset.id),
  meet: (e, el) => meetForm(el.dataset.id),
  pdf: async (e, el) => { const b = el.textContent; el.disabled = true; el.textContent = 'Membuat PDF…'; try { await savePDF(el.dataset.id); } catch (err) { toast('PDF gagal dibuat, coba lagi'); } el.disabled = false; el.textContent = b; },
  waPdf: (e, el) => { const st = studentById(el.dataset.id); const l = waLink(st.wa, pdfMessage(st, ui.month)); if (l) window.open(l, '_blank', 'noopener'); },
  delGrade: (e, el) => ask('Hapus nilai dan modul ini?', async () => { const g = allGrades().find(x => x.id === el.dataset.id);
    if (g && g.fromAtt) { const rec = allAtt().find(a => 'att:' + a.id === g.id); if (rec) { rec.score = null; rec.file = ''; saveAtt(rec.date.slice(0, 7)); } if (g.file && assetsCap) { try { await assetsCap.delete(g.file); } catch (e) { } } render(); return; } Object.keys(S.pay).forEach(y => { S.pay[y].grades = (S.pay[y].grades || []).filter(x => x.id !== el.dataset.id); savePay(y); }); if (g?.file && assetsCap) { try { await assetsCap.delete(g.file); } catch (e) { } } render(); }),
  mprev: () => shiftMonth(-1), mnext: () => shiftMonth(1),
  newExp: () => openModal('Tambah pengeluaran', `<form data-form="exp">${field('Tanggal', `<input type="date" name="date" value="${ui.month === today().slice(0, 7) ? today() : ui.month + '-01'}" required>`)}${field('Keterangan', `<input type="text" name="name" required placeholder="Contoh: Listrik">`)}${field('Jumlah (Rp)', `<input type="number" name="amount" min="0" required>`)}<div class="row"><button class="btn" type="submit">Simpan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`),
  delExp: (e, el) => { Object.keys(S.pay).forEach(y => { S.pay[y].exp = (S.pay[y].exp || []).filter(x => x.id !== el.dataset.id); savePay(y); }); render(); },
  resetTpl: () => { settings().template = DEFAULT_SETTINGS.template; saveCore(); render(); toast('Template dikembalikan'); },
  copyReport: async () => { if (!await copyText(reportText())) openModal('Ringkasan laporan', `<textarea readonly style="min-height:150px">${esc(reportText())}</textarea>`); },
  backup: async () => { try { await downloads.save({ filename: 'frizzie-cadangan-' + today() + '.json', data: new Blob([backupJSON()], { type: 'application/json' }) }); toast('Cadangan disimpan'); } catch (e) { toast('Pengunduhan dibatalkan'); } },
  copyBackup: async () => { if (!await copyText(backupJSON())) openModal('Salin data cadangan', `<textarea readonly style="min-height:240px">${esc(backupJSON())}</textarea>`); },
  restore: () => openModal('Pulihkan data', `<form data-form="restore"><p class="muted small" style="margin-bottom:10px">Tempel isi cadangan di bawah. Data saat ini akan diganti.</p>${field('Data cadangan', '<textarea name="json" style="min-height:200px" required></textarea>')}<div class="row"><button class="btn" type="submit">Pulihkan</button><button class="btn ghost" type="button" data-act="close">Batal</button></div></form>`),
  wipe: () => ask('Hapus SEMUA data siswa, tutor, absensi, nilai, dan tagihan?', () => { allowEmpty = true; S = { core: { settings: { ...settings() }, students: [], tutors: [], holidays: [] }, att: {}, pay: {} }; wipeRemote(); render(); toast('Semua data dihapus'); }, 'Ya, hapus semua')
};
async function wipeRemote() {
  lsSave();
  if (!db) return;
  try {
    const a = await db.collection('a').get(); for (const d of a.docs) await db.doc('a/' + d.id).delete();
    const p = await db.collection('p').get(); for (const d of p.docs) await db.doc('p/' + d.id).delete();
    await db.doc('d/core').set(JSON.parse(JSON.stringify(S.core)));
  } catch (e) { setSync('err'); }
}

const FORMS = {
  login(f) { return doLogin(f); },
  async password(f) {
    const a = authOf(), cur = (f.get('cur') || '').toString(), nu = (f.get('user') || '').toString().trim(), np = (f.get('pw') || '').toString();
    if ((await sha(a.user, cur)) !== a.hash) { toast('Password saat ini salah'); return; }
    if (!nu || np.length < 6) { toast('Username wajib diisi dan password minimal 6 karakter'); return; }
    const keep = store.remembered('fsc-auth');
    settings().auth = { user: nu, hash: await sha(nu, np) }; saveCore(); store.set('fsc-auth', settings().auth.hash, keep);
    closeModal(); toast('Username dan password diperbarui');
  },
  student(f, id) {
    const g = n => (f.get(n) || '').toString().trim();
    const slots = [1, 2, 3, 4, 5, 6, 0].filter(d => f.get('d' + d)).map(d => ({ day: d, time: g('t' + d) }));
    const o = { name: g('name'), level: g('level'), subject: g('subject'), parent: g('parent'), wa: g('wa'), fee: num(g('fee')), tutorId: g('tutorId'), start: g('start'), slots, notes: g('notes'), active: !!f.get('active') };
    if (id) Object.assign(studentById(id), o); else C().students.push({ id: uid(), ...o });
    saveCore(); closeModal(); render(); toast('Data siswa tersimpan');
  },
  tutor(f, id) {
    const o = { name: f.get('name').trim(), wa: f.get('wa').trim(), fee: num(f.get('fee')), active: !!f.get('active') };
    if (id) Object.assign(tutorById(id), o); else C().tutors.push({ id: uid(), ...o });
    saveCore(); closeModal(); render(); toast('Data tutor tersimpan');
  },
  settings(f) {
    Object.assign(settings(), { name: f.get('name').trim() || 'Frizzie Smart Club', wa: f.get('wa').trim(), bank: f.get('bank').trim(), tutorFee: num(f.get('tutorFee')), template: f.get('template') });
    saveCore(); toast('Pengaturan tersimpan');
  },
  holiday(f) {
    const d = f.get('date'); C().holidays = C().holidays.filter(h => h.date !== d); C().holidays.push({ date: d, note: f.get('note').trim() });
    saveCore(); closeModal(); render(); toast('Libur dicatat. Tagihan dihitung ulang saat dibuat / diperbarui.');
  },
  pay(f) {
    const y = today().slice(0, 4);
    pyear(y).pay.push({ id: uid(), studentId: f.get('studentId'), desc: f.get('desc').trim(), amount: num(f.get('amount')), created: today(), status: 'belum', paidDate: '' });
    savePay(y); closeModal(); render(); toast('Tagihan dibuat');
  },
  async meet(f, sid) {
    const date = ui.absenDate, m = date.slice(0, 7), rec = (S.att[m] || []).find(a => a.studentId === sid && a.date === date);
    if (!rec) { toast('Tandai Hadir atau Pengganti dulu'); return; }
    const file = f.get('file'), raw = (f.get('score') || '').toString().trim(); let fileId = rec.file || '';
    if (file && file.size && assetsCap) {
      const btn = $('#gsave'); if (btn) { btn.disabled = true; btn.textContent = 'Mengunggah…'; }
      try { const up = await assetsCap.upload(file); if (fileId) { try { await assetsCap.delete(fileId); } catch (e) { } } fileId = up.id; }
      catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Simpan'; } toast(e && e.code === 'too_large' ? 'Berkas lebih dari 20 MB' : e && e.code === 'unsupported_type' ? 'Gunakan PDF, JPG, atau PNG' : 'Berkas gagal diunggah, coba lagi'); return; }
    }
    Object.assign(rec, { materi: f.get('materi').trim(), subject: f.get('subject').trim(), score: raw === '' ? null : num(raw), note: f.get('note').trim(), file: fileId });
    saveAtt(m); closeModal(); render(); toast('Materi dan nilai tersimpan');
  },
  async grade(f) {
    const d = f.get('date'), y = d.slice(0, 4), raw = (f.get('score') || '').toString().trim();
    const file = f.get('file'); let fileId = '';
    if (raw === '' && !(file && file.size)) { toast('Isi nilai atau pilih berkas modul'); return; }
    if (file && file.size && assetsCap) {
      const btn = $('#gsave'); if (btn) { btn.disabled = true; btn.textContent = 'Mengunggah…'; }
      try { fileId = (await assetsCap.upload(file, file.type ? undefined : { type: file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : undefined })).id; }
      catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Simpan'; } toast(e && e.code === 'too_large' ? 'Berkas lebih dari 20 MB' : e && e.code === 'unsupported_type' ? 'Gunakan PDF, JPG, atau PNG' : 'Berkas gagal diunggah, coba lagi'); return; }
    }
    (pyear(y).grades ||= []).push({ id: uid(), studentId: f.get('studentId'), date: d, subject: f.get('subject').trim(), topic: f.get('topic').trim(), score: raw === '' ? null : num(raw), note: f.get('note').trim(), file: fileId });
    ui.gs = f.get('studentId'); savePay(y); closeModal(); render(); toast('Tersimpan');
  },
  note(f, id) {
    const y = ui.month.slice(0, 4), arr = (pyear(y).notes ||= []);
    const o = { studentId: id, ym: ui.month, progress: f.get('progress').trim(), strength: f.get('strength').trim(), improve: f.get('improve').trim(), advice: f.get('advice').trim() };
    const ex = arr.find(n => n.studentId === id && n.ym === ui.month);
    if (ex) Object.assign(ex, o); else arr.push({ id: uid(), ...o });
    savePay(y); closeModal(); render(); toast('Catatan tersimpan');
  },
  paid(f, id) {
    const p = allPay().find(x => x.id === id); p.status = 'lunas'; p.paidDate = f.get('date');
    Object.keys(S.pay).forEach(savePay); closeModal(); render(); toast('Pembayaran dicatat');
  },
  exp(f) {
    const d = f.get('date'), y = d.slice(0, 4);
    (pyear(y).exp ||= []).push({ id: uid(), date: d, name: f.get('name').trim(), amount: num(f.get('amount')) });
    savePay(y); closeModal(); render();
  },
  restore(f) {
    try {
      const j = JSON.parse(f.get('json')); const d = j.data || j;
      if (!d.core || !Array.isArray(d.core.students)) throw 0;
      allowEmpty = true; S = { core: d.core, att: d.att || {}, pay: d.pay || {} }; normalizeCore();
      wipeRemote().then(saveAll); closeModal(); render(); toast('Data dipulihkan');
    } catch (e) { toast('Data cadangan tidak valid'); }
  }
};


/* ===== PDF laporan bulanan ===== */
let logoData = null;
async function loadLogo() {
  if (logoData) return logoData;
  const b = await (await fetch('logo-brown.png')).blob();
  logoData = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
  return logoData;
}
function pdfMessage(st, ym) {
  const c = calcMonth(st, ym), inv = allPay().find(p => p.studentId === st.id && p.ym === ym), amt = inv ? inv.amount : c.amount;
  return `Halo ${st.parent || 'Bapak/Ibu'}, berikut laporan perkembangan belajar ${st.name} bulan ${fmonth(ym)} dari ${settings().name} (file PDF terlampir).\n\nTagihan bulan ini: ${rp(amt)}${c.libur ? `\nRincian: ${rp(c.fee)} x ${c.held}/${c.total} pertemuan` : ''}\n\nPembayaran ke:\n${settings().bank || '-'}\n\nTerima kasih 🙏`;
}
async function buildPDF(sid, ym) {
  const st = studentById(sid), c = calcMonth(st, ym), S_ = settings();
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16, CO = [79, 59, 45], BR = [122, 92, 72], BE = [233, 218, 205], LI = [248, 242, 236], MU = [125, 104, 88];
  let y = 0;
  const logo = await loadLogo().catch(() => null);
  doc.setFillColor(...BE); doc.rect(0, 0, W, 40, 'F');
  if (logo) doc.addImage(logo, 'PNG', M, 5, 20, 29.6);
  doc.setTextColor(...CO); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('Laporan Perkembangan Belajar', 42, 18);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(...BR); doc.text(`${S_.name}  |  ${fmonth(ym)}`, 42, 26);
  y = 50;
  const ensure = h => { if (y + h > 280) { doc.addPage(); y = M; } };
  const text = (t, o = {}) => { doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size || 10); doc.setTextColor(...(o.color || CO)); const w = o.w || (W - 2 * M); const lines = doc.splitTextToSize(String(t), w); ensure(lines.length * 5 + 1); doc.text(lines, o.x || M, y); y += lines.length * (o.lh || 5); };
  const h2 = t => { ensure(14); y += 3; doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...BR); doc.text(t, M, y); y += 2; doc.setDrawColor(...BE); doc.setLineWidth(0.5); doc.line(M, y, W - M, y); y += 6; };
  text(st.name, { bold: true, size: 15 }); y += 1;
  text(`${st.level ? st.level + '  |  ' : ''}${st.subject ? st.subject + '  |  ' : ''}Orang tua: ${st.parent || '-'}`, { color: MU });
  h2('Ringkasan kehadiran');
  const boxes = [['Jadwal', c.total], ['Hadir', c.hadir], ['Pengganti', c.ganti], ['Izin', c.izin], ['Libur', c.libur]];
  const bw = (W - 2 * M - 4 * 3) / 5; ensure(20);
  boxes.forEach((b, i) => { const x = M + i * (bw + 3); doc.setFillColor(...LI); doc.roundedRect(x, y, bw, 16, 2, 2, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...CO); doc.text(String(b[1]), x + bw / 2, y + 8, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MU); doc.text(b[0], x + bw / 2, y + 13, { align: 'center' }); });
  y += 22;
  h2('Materi dan nilai tiap pertemuan');
  const label = { hadir: 'Hadir', pengganti: 'Pengganti', izin: 'Izin', alpa: 'Alpa', libur: 'Libur', '': 'Belum diisi' };
  const cols = [[M, 'Tanggal'], [M + 30, 'Status'], [M + 52, 'Materi'], [W - M - 14, 'Nilai']];
  const head = () => { ensure(10); doc.setFillColor(...BE); doc.rect(M, y - 4.5, W - 2 * M, 7, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...CO); cols.forEach(([x, t]) => doc.text(t, x + 1.5, y)); y += 6; };
  head();
  const meets = monthMeetings(st, ym);
  if (!meets.length) text('Belum ada jadwal pertemuan.', { color: MU });
  meets.forEach((o, i) => {
    const r = o.rec || {}, held = o.status === 'hadir' || o.status === 'pengganti';
    const mat = held ? (r.materi || '-') + (r.file ? '  (modul terlampir di arsip)' : '') + (r.note ? '\nCatatan: ' + r.note : '') : (o.status === 'libur' ? 'Libur, tidak ditagih' : '-');
    doc.setFontSize(9); const lines = doc.splitTextToSize(mat, W - 2 * M - 52 - 16); const h = Math.max(6, lines.length * 4.2 + 2);
    if (y + h > 280) { doc.addPage(); y = M + 4; head(); }
    if (i % 2 === 0) { doc.setFillColor(...LI); doc.rect(M, y - 4, W - 2 * M, h, 'F'); }
    const d = new Date(o.date + 'T00:00:00');
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...CO);
    doc.text(`${DSHORT[d.getDay()]}, ${fdate(o.date)}`, M + 1.5, y); doc.text(label[o.status] || '-', M + 31.5, y); doc.text(lines, M + 53.5, y);
    doc.setFont('helvetica', 'bold'); doc.text(hasScore(r) && held ? String(r.score) : '-', W - M - 12.5, y);
    y += h;
  });
  const gs = allGrades().filter(x => x.studentId === sid && x.date.startsWith(ym) && !x.fromAtt);
  const sc = [...meets.filter(o => o.rec && hasScore(o.rec)).map(o => num(o.rec.score)), ...gs.filter(hasScore).map(x => num(x.score))];
  if (sc.length) { y += 2; text(`Rata-rata nilai bulan ini: ${Math.round(sc.reduce((a, b) => a + b, 0) / sc.length)}`, { bold: true, size: 11 }); }
  if (gs.length) { h2('Nilai tambahan'); gs.forEach(x => text(`${fdate(x.date)}  |  ${x.subject}${x.topic ? ' (' + x.topic + ')' : ''}: ${hasScore(x) ? x.score : 'modul'}${x.note ? ' - ' + x.note : ''}`)); }
  const n = noteOf(sid, ym);
  h2('Catatan guru');
  const rows = n ? [['Perkembangan', n.progress], ['Kelebihan', n.strength], ['Perlu ditingkatkan', n.improve], ['Saran dilatih di rumah', n.advice]].filter(x => x[1]) : [];
  if (!rows.length) text('Belum ada catatan bulan ini.', { color: MU });
  rows.forEach(([k, v]) => { text(k, { bold: true, size: 9, color: BR }); text(v, { lh: 5 }); y += 2; });
  const inv = allPay().find(p => p.studentId === sid && p.ym === ym), amt = inv ? inv.amount : c.amount;
  h2('Tagihan');
  ensure(30);
  text(rp(amt), { bold: true, size: 14 });
  text(c.libur ? `Biaya bulanan ${rp(c.fee)} x ${c.held} dari ${c.total} pertemuan (${c.libur} libur tidak ditagih)` : `Biaya bulanan ${rp(c.fee)} (pertemuan lengkap)`, { color: MU });
  if (inv && inv.status === 'lunas') text('Status: Lunas', { bold: true, color: [79, 122, 87] });
  else if (S_.bank) { y += 2; text('Pembayaran ke:', { bold: true, size: 9, color: BR }); text(S_.bank); }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MU); doc.text(`${S_.name}  |  ${st.name}  |  ${fmonth(ym)}`, M, 290); doc.text(`Halaman ${i} dari ${pages}`, W - M, 290, { align: 'right' }); }
  return doc;
}
async function savePDF(sid) {
  if (!window.jspdf) { toast('Pustaka PDF belum termuat, coba lagi sebentar'); return; }
  const st = studentById(sid), doc = await buildPDF(sid, ui.month);
  const name = `Laporan-${st.name.replace(/[^A-Za-z0-9]+/g, '-')}-${ui.month}.pdf`;
  try { await downloads.save({ filename: name, data: doc.output('blob') }); toast('PDF disimpan'); }
  catch (e) { toast('Pengunduhan dibatalkan'); }
}

/* ===== events ===== */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (fn) { if (el.dataset.act !== 'ovclose') e.preventDefault?.(); fn(e, el); }
});
document.addEventListener('submit', e => {
  const form = e.target.closest('form[data-form]'); if (!form) return;
  e.preventDefault();
  const r = FORMS[form.dataset.form](new FormData(form), form.dataset.id || ''); if (r && r.catch) r.catch(() => toast('Terjadi kesalahan, coba lagi'));
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') {
    ui.q = e.target.value; const q = ui.q.toLowerCase();
    document.querySelectorAll('#slist [data-n]').forEach(b => b.style.display = b.dataset.n.includes(q) ? '' : 'none');
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'adate' && t.value) { ui.absenDate = t.value; ui.extra = []; render(); }
  if (t.id === 'addst' && t.value) { ui.extra.push(t.value); render(); }
  if (t.id === 'mon' && t.value) { ui.month = t.value; render(); }
  if (t.id === 'gsel') { ui.gs = t.value; render(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

async function loadSafe() {
  try { await load(); } catch (e) { try { normalizeCore(); } catch (e2) { } mode = db ? 'db' : 'local'; setSync('ok'); }
}
(async function init() {
  $('#view').innerHTML = '<div class="empty"><img src="mark-brown.png" alt=""><p>Memuat data…</p></div>';
  setSync('saving');
  if (!window.claude) SERVER = await ping();
  if (SERVER) {
    API.token = store.get('fsc-token') || ''; authed = !!API.token;
    if (authed) await loadSafe(); else setSync('ok');
  } else { await loadSafe(); authed = checkSession(); }
  if (!location.hash) location.hash = '#beranda';
  render();
  if (ui.q && $('#q')) $('#q').dispatchEvent(new Event('input', { bubbles: true }));
})();
