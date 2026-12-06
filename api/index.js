const express = require('express');
const { home, classify, detail } = require('../lib/flickreels');

const app = express();
const BASE = 'https://www.flickreels.net';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Cegah SSRF: hanya izinkan path relatif atau domain flickreels.net
function safeTarget(u) {
  if (!u) return null;
  if (u.startsWith('/') && !u.startsWith('//')) return u;
  try {
    const x = new URL(u);
    if (x.protocol === 'https:' && /(^|\.)flickreels\.net$/.test(x.hostname)) return x.href;
  } catch (_) {}
  return null;
}

const wrap = (fn) => async (req, res) => {
  try {
    res.set('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    await fn(req, res);
  } catch (e) {
    const msg = e.message || 'Terjadi kesalahan';
    if (req.path.startsWith('/api/')) return res.status(500).json({ status: false, error: msg });
    res.status(500).send(layout('Error', `<p class="err">${esc(msg)}</p><a class="btn" href="/">Kembali</a>`));
  }
};

function layout(title, body) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${esc(title)} · FlickReels</title>
<style>
:root{--bg:#0e0e12;--card:#1a1a22;--tx:#f2f2f5;--mut:#9a9aa8;--ac:#ff4d6d}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.5 system-ui,sans-serif}
header{position:sticky;top:0;background:#0e0e12ee;backdrop-filter:blur(8px);padding:12px 16px;border-bottom:1px solid #26262f;z-index:5}
header a{color:var(--tx);text-decoration:none;font-weight:700;font-size:18px}header span{color:var(--ac)}
main{max-width:1000px;margin:0 auto;padding:16px}
h2{margin:20px 0 10px;font-size:17px}
.chips{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}
.chip{flex:none;padding:6px 14px;background:var(--card);border-radius:20px;color:var(--tx);text-decoration:none;font-size:13px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}
.item{background:var(--card);border-radius:10px;overflow:hidden;text-decoration:none;color:var(--tx)}
.item img{width:100%;aspect-ratio:3/4;object-fit:cover;background:#26262f;display:block}
.item p{margin:0;padding:8px;font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
video{width:100%;max-height:75vh;background:#000;border-radius:10px}
.mut{color:var(--mut)}.err{color:var(--ac)}
.btn{display:inline-block;margin-top:12px;padding:8px 16px;background:var(--ac);color:#fff;border-radius:8px;text-decoration:none}
footer{text-align:center;color:var(--mut);font-size:12px;padding:24px}
</style></head><body>
<header><a href="/">Flick<span>Reels</span></a></header>
<main>${body}</main>
<footer>Scraper by IzzXd</footer>
</body></html>`;
}

const grid = (items) => items.length
  ? `<div class="grid">${items.map((d) => `
<a class="item" href="/drama?u=${encodeURIComponent(d.url)}">
  <img loading="lazy" src="${esc(d.cover || '')}" alt="">
  <p>${esc(d.title)}</p>
</a>`).join('')}</div>`
  : '<p class="mut">Tidak ada data.</p>';

const uniq = (arr) => {
  const seen = new Set();
  return arr.filter((x) => !seen.has(x.url) && seen.add(x.url));
};

/* ---------- Halaman ---------- */
app.get('/', wrap(async (req, res) => {
  const { categories, dramas } = await home();
  const cats = uniq(categories);
  res.send(layout('Beranda', `
    <div class="chips">${cats.map((c) =>
      `<a class="chip" href="/category?u=${encodeURIComponent(c.url)}">${esc(c.name)}</a>`).join('')}</div>
    <h2>Drama Terbaru</h2>${grid(uniq(dramas))}`));
}));

app.get('/category', wrap(async (req, res) => {
  const target = safeTarget(req.query.u) || '/id/classify';
  const items = await classify(target);
  res.send(layout('Kategori', `<h2>Kategori</h2>${grid(uniq(items))}`));
}));

app.get('/drama', wrap(async (req, res) => {
  const target = safeTarget(req.query.u);
  if (!target) return res.status(400).send(layout('Error', '<p class="err">URL tidak valid.</p>'));
  const d = await detail(target);
  const isHls = d.video && /\.m3u8(\?|$)/.test(d.video);
  const player = d.video
    ? `<video id="v" controls playsinline poster="${esc(d.cover || '')}" ${isHls ? '' : `src="${esc(d.video)}"`}></video>
       ${isHls ? `<script src="https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js"></script>
       <script>var v=document.getElementById('v'),s=${JSON.stringify(d.video)};
       if(v.canPlayType('application/vnd.apple.mpegurl'))v.src=s;
       else if(window.Hls){var h=new Hls();h.loadSource(s);h.attachMedia(v);}</script>` : ''}`
    : `<img style="width:100%;max-width:320px;border-radius:10px" src="${esc(d.cover || '')}" alt="">
       <p class="mut">Video tidak ditemukan di halaman ini (mungkin dimuat lewat JS/butuh login).</p>`;
  res.send(layout(d.title, `<h2>${esc(d.title)}</h2>${player}
    <p class="mut">${esc(d.description)}</p>
    <a class="btn" href="javascript:history.back()">Kembali</a>`));
}));

/* ---------- API JSON ---------- */
const ok = (data) => ({ Creator: 'IzzXd', status: true, data });

app.get('/api/home', wrap(async (req, res) => res.json(ok(await home()))));

app.get('/api/classify', wrap(async (req, res) => {
  const t = safeTarget(req.query.url) || '/id/classify';
  res.json(ok(await classify(t)));
}));

app.get('/api/detail', wrap(async (req, res) => {
  const t = safeTarget(req.query.url);
  if (!t) return res.status(400).json({ status: false, error: 'Parameter url tidak valid' });
  res.json(ok(await detail(t)));
}));

module.exports = app;
