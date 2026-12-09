'use strict';
// Genera una DEMO de un solo archivo HTML (corre en el navegador, datos en memoria/localStorage).
// Reutiliza el código real (db.js, api.js, app.js, admin.js). Uso: node tools/build-demo.js salida.html
const fs = require('fs'); const path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const font = 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, '..', 'src/renderer/vendor/jakarta.woff2')).toString('base64');
const logoUri = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', 'src/renderer/assets/logo.png')).toString('base64');
const logoNavUri = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', 'src/renderer/assets/logo-nav.png')).toString('base64');
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const out = process.argv[2] || path.join(__dirname, '..', 'dist', 'demo.html');

const shim = `
(function(){
  try { localStorage.setItem('_t','1'); } catch (e) {
    const m = {}; Object.defineProperty(window, 'localStorage', { value: { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } } });
  }
  const mem = {}; const ls = window.localStorage;
  const get = k => ls.getItem('demo:' + k), set = (k, v) => ls.setItem('demo:' + k, v);
  const fakeFs = {
    mkdirSync() {}, existsSync: p => get(p) != null,
    readFileSync: p => get(p), writeFileSync: (p, d) => set(p, d),
    copyFileSync: (a, b) => set(b, get(a)), renameSync: (a, b) => { set(b, get(a)); ls.removeItem('demo:' + a); },
  };
  const fnv = s => { let h1 = 0x811c9dc5, h2 = 0x1b873593; for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619); h2 = Math.imul(h2 + s.charCodeAt(i), 2246822519) ^ (h2 >>> 13); } return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'); };
  const fakeCrypto = {
    createHash: () => { let s = ''; return { update(x) { s += x; return this; }, digest: () => fnv(s) + fnv(s + '#') + fnv('#' + s) + fnv(s + '##') }; },
    randomBytes: n => ({ toString: () => Array.from({ length: n }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('') }),
  };
  const defs = {}, cache = {};
  const req = n => {
    if (n === 'fs') return fakeFs; if (n === 'path') return { dirname: p => p }; if (n === 'crypto') return fakeCrypto;
    const k = n.replace('./', ''); if (cache[k]) return cache[k].exports;
    const m = cache[k] = { exports: {} }; defs[k](m, m.exports, req); return m.exports;
  };
  window.__def = (n, f) => { defs[n] = f; };
  window.__boot = () => {
    const { Store } = req('db'); const { createApi } = req('api');
    const api = createApi(new Store('vendify-data.json', { demo: true }), { machineId: 'KSC-DEMO-0000', isActivated: () => true, activate: () => true });
    window.native = {
      call: async (c, a) => api.handle(c, JSON.parse(JSON.stringify(a ?? null))),
      saveCsv: async (name, content) => { const u = URL.createObjectURL(new Blob(['\\uFEFF' + content], { type: 'text/csv' })); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); return { ok: true, path: name + ' (descargado)' }; },
    };
  };
})();`;
const wrap = (n, code) => `__def(${JSON.stringify(n)}, function(module, exports, require){\n${code}\n});`;
let html = R('renderer/index.html').split('assets/logo-nav.png').join(logoNavUri).split('assets/logo.png').join(logoUri)
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
  .replace('<link rel="stylesheet" href="styles.css">', `<style>${R('renderer/styles.css').replace('vendor/jakarta.woff2', font)}</style>`)
  .replace(/<body([^>]*)>/, `<body$1><div style="background:#fd7c1a;color:#fff;text-align:center;font:600 12.5px Jakarta,sans-serif;padding:5px 12px;display:flex;justify-content:center;align-items:center;gap:14px;flex-wrap:wrap"><span>DEMO interactiva — los datos quedan solo en tu navegador.</span><a href="./" style="color:#13254e;background:#fff;padding:2px 10px;border-radius:99px;font-weight:800;text-decoration:none">← Volver a la web / Comprar licencia</a></div>`)
  .replace(/<script src="vendor\/zbar\.min\.js"><\/script>\s*<script src="vendor\/zxing\.min\.js"><\/script>\s*<script src="ean-ml\.js"><\/script>\s*<script src="qr-svg\.js"><\/script>\s*<script src="phone-scanner\.js"><\/script>\s*<script src="icons\.js"><\/script>\s*<script src="app\.js"><\/script>\s*<script src="admin\.js"><\/script>/, () =>
    `<script>${safe(shim)}${safe(wrap('db', R('db.js')))}${safe(wrap('api', R('api.js')))}__boot();</script>
<script>${safe(fs.readFileSync(path.join(__dirname, '..', 'src/renderer/vendor/zbar.min.js'), 'utf8'))}</script>
<script>${safe(fs.readFileSync(path.join(__dirname, '..', 'src/renderer/vendor/zxing.min.js'), 'utf8'))}</script>
<script>${safe(R('renderer/ean-ml.js'))}</script>
<script>${safe(R('renderer/qr-svg.js'))}</script>
<script>${safe(R('renderer/phone-scanner.js').split('assets/logo.png').join(logoUri).replace('url(vendor/jakarta.woff2)', `url(${font})`))}</script>
<script>${safe(R('renderer/icons.js'))}</script>
<script>${safe(R('renderer/app.js').split('assets/logo.png').join(logoUri))}</script>
<script>${safe(R('renderer/admin.js'))}</script>`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('Demo escrita en', out, (html.length / 1024).toFixed(0) + ' KB');
