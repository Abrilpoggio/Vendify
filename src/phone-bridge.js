'use strict';
const https = require('https');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

/* ===== Generador X.509 v3 autofirmado en puro Node.js (sin requerir openssl.exe en Windows) ===== */
function derLen(n) {
  if (n < 0x80) return Buffer.from([n]);
  if (n < 0x100) return Buffer.from([0x81, n]);
  return Buffer.from([0x82, (n >> 8) & 0xff, n & 0xff]);
}
function derNode(tag, ...parts) {
  const body = Buffer.concat(parts);
  return Buffer.concat([Buffer.from([tag]), derLen(body.length), body]);
}
const derSeq = (...p) => derNode(0x30, ...p);
const derSet = (...p) => derNode(0x31, ...p);
const derOctet = b => derNode(0x04, b);
const derBitStr = b => derNode(0x03, Buffer.from([0x00]), b);
const derUtf8 = s => derNode(0x0c, Buffer.from(s, 'utf8'));
function derOid(oid) {
  const nums = oid.split('.').map(Number);
  const out = [40 * nums[0] + nums[1]];
  for (let i = 2; i < nums.length; i++) {
    let v = nums[i];
    const tmp = [v & 0x7f];
    v = Math.floor(v / 128);
    while (v > 0) { tmp.push((v & 0x7f) | 0x80); v = Math.floor(v / 128); }
    out.push(...tmp.reverse());
  }
  return derNode(0x06, Buffer.from(out));
}
function derUtcTime(d) {
  const pad = n => String(n).padStart(2, '0');
  const yy = pad(d.getUTCFullYear() % 100);
  const s = yy + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) +
            pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  return derNode(0x17, Buffer.from(s, 'ascii'));
}

function generateSelfSignedCert(ips = []) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const spki = publicKey.export({ type: 'spki', format: 'der' });
  const algId = derSeq(derOid('1.2.840.113549.1.1.11'), Buffer.from([0x05, 0x00])); // sha256WithRSAEncryption
  const name = derSeq(derSet(derSeq(derOid('2.5.4.3'), derUtf8('Vendify Lector Local'))));

  const now = Date.now();
  const notBefore = new Date(now - 24 * 3600 * 1000);
  const notAfter = new Date(now + 3650 * 24 * 3600 * 1000);
  if (notAfter.getUTCFullYear() >= 2050) notAfter.setUTCFullYear(2049);

  const serial = crypto.randomBytes(16);
  serial[0] = (serial[0] & 0x7f) | 0x01;

  const uniqueIps = [...new Set(['127.0.0.1', ...ips.filter(ip => /^\d+\.\d+\.\d+\.\d+$/.test(ip))])];
  const sanItems = [
    derNode(0x82, Buffer.from('localhost', 'ascii')),
    ...uniqueIps.map(ip => derNode(0x87, Buffer.from(ip.split('.').map(Number)))),
  ];

  const boolTrue = Buffer.from([0x01, 0x01, 0xff]);
  const exts = derSeq(
    derSeq(derOid('2.5.29.19'), boolTrue, derOctet(derSeq())), // basicConstraints CA:FALSE
    derSeq(derOid('2.5.29.15'), boolTrue, derOctet(Buffer.from([0x03, 0x02, 0x05, 0xa0]))), // digitalSignature, keyEncipherment
    derSeq(derOid('2.5.29.37'), derOctet(derSeq(derOid('1.3.6.1.5.5.7.3.1')))), // serverAuth
    derSeq(derOid('2.5.29.17'), derOctet(derSeq(...sanItems))) // subjectAltName
  );

  const tbs = derSeq(
    derNode(0xa0, Buffer.from([0x02, 0x01, 0x02])), // v3
    derNode(0x02, serial),
    algId,
    name,
    derSeq(derUtcTime(notBefore), derUtcTime(notAfter)),
    name,
    spki,
    derNode(0xa3, exts)
  );

  const sig = crypto.sign('sha256', tbs, privateKey);
  const certDer = derSeq(tbs, algId, derBitStr(sig));
  const cert = '-----BEGIN CERTIFICATE-----\n' + certDer.toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END CERTIFICATE-----\n';
  const key = privateKey.export({ type: 'pkcs8', format: 'pem' });
  return { key, cert, ips: uniqueIps };
}

/* ===== Detección inteligente de IPs Wi-Fi / LAN reales (priorizando Wi-Fi del local sobre adaptadores virtuales) ===== */
function listLanIps() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, list] of Object.entries(nets)) {
    for (const ni of list || []) {
      const fam = ni.family === 'IPv4' || ni.family === 4;
      if (!fam || ni.internal || !ni.address || ni.address.startsWith('169.254.')) continue;
      const virtual = /virtual|vmware|vbox|wsl|docker|hyper-v|vethernet|tap|tun|loopback/i.test(name) || ni.address.startsWith('192.168.56.');
      const wifi = /wi-?fi|wlan|wireless|inal/i.test(name);
      const priv192 = ni.address.startsWith('192.168.');
      const score = (virtual ? -50 : 0) + (wifi ? 20 : 0) + (priv192 ? 10 : 5);
      candidates.push({ ip: ni.address, name, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const ips = [...new Set(candidates.map(c => c.ip))];
  return ips.length ? ips : ['127.0.0.1'];
}

function parseDeviceLabel(ua = '') {
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Celular Android';
  return 'Celular';
}

/* ===== Puente HTTPS local PC <-> Celular (100% offline en la red Wi-Fi del kiosco) ===== */
function createPhoneBridge({ userDataDir, rendererDir, getStoreData, onScan, onStatusChange }) {
  let server = null;
  let port = 0;
  let token = '';
  let selectedIp = '';
  let connectedAt = 0;
  let lastSeenAt = 0;
  let deviceLabel = '';
  let scanCount = 0;
  let lastCode = '';

  const certCacheFile = userDataDir ? path.join(userDataDir, 'phone-tls.json') : null;

  function loadOrCreateCert(ips) {
    if (certCacheFile) {
      try {
        const cached = JSON.parse(fs.readFileSync(certCacheFile, 'utf8'));
        if (cached.key && cached.cert && ips.every(ip => (cached.ips || []).includes(ip))) {
          new crypto.X509Certificate(cached.cert);
          return cached;
        }
      } catch (e) {}
    }
    const fresh = generateSelfSignedCert(ips);
    if (certCacheFile) {
      try { fs.writeFileSync(certCacheFile, JSON.stringify(fresh)); } catch (e) {}
    }
    return fresh;
  }

  function getStatus() {
    const ips = listLanIps();
    if (!selectedIp || !ips.includes(selectedIp)) selectedIp = ips[0];
    const running = !!server && port > 0;
    const connected = running && lastSeenAt > 0 && (Date.now() - lastSeenAt < 45000);
    const url = running ? `https://${selectedIp}:${port}/?t=${token}` : '';
    return {
      running,
      connected,
      deviceLabel: connected ? deviceLabel : '',
      port,
      ips,
      ip: selectedIp,
      url,
      scanCount,
      lastCode,
      connectedAt,
    };
  }

  function notifyStatus() {
    onStatusChange && onStatusChange(getStatus());
  }

  function buildMobileHtml(shopName) {
    return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'">
<title>Vendify · Lector Celular</title>
</head>
<body>
<script src="/vendor/zbar.min.js"></script>
<script src="/ean-ml.js"></script>
<script src="/phone-scanner.js"></script>
<script>
  window.mountPhoneScannerPage(${JSON.stringify({ mode: 'lan', token, shopName: shopName || 'Vendify' })});
</script>
</body>
</html>`;
  }

  const STATIC_FILES = {
    '/vendor/zbar.min.js': ['vendor/zbar.min.js', 'application/javascript; charset=utf-8'],
    '/ean-ml.js': ['ean-ml.js', 'application/javascript; charset=utf-8'],
    '/phone-scanner.js': ['phone-scanner.js', 'application/javascript; charset=utf-8'],
    '/assets/logo.png': ['assets/logo.png', 'image/png'],
    '/vendor/jakarta.woff2': ['vendor/jakarta.woff2', 'font/woff2'],
  };

  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      let raw = '';
      req.on('data', chunk => {
        raw += chunk;
        if (raw.length > 16384) { req.destroy(); reject(new Error('Payload demasiado grande')); }
      });
      req.on('end', () => {
        try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
      });
      req.on('error', reject);
    });
  }

  function checkAuth(req, urlObj) {
    const qTok = urlObj.searchParams.get('t') || req.headers['x-vendify-token'] || '';
    if (!token || qTok.length !== token.length) return false;
    return crypto.timingSafeEqual(Buffer.from(qTok), Buffer.from(token));
  }

  async function handleRequest(req, res) {
    try {
      const u = new URL(req.url || '/', 'https://localhost');
      const p = u.pathname;

      if (req.method === 'GET' && STATIC_FILES[p]) {
        const [rel, mime] = STATIC_FILES[p];
        const data = fs.readFileSync(path.join(rendererDir, rel));
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
        return res.end(data);
      }

      if (req.method === 'GET' && p === '/') {
        if (!checkAuth(req, u)) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end('Enlace vencido o inválido. Volvé a escanear el código QR en la pantalla de Vendify.');
        }
        lastSeenAt = Date.now();
        if (!connectedAt) connectedAt = lastSeenAt;
        deviceLabel = parseDeviceLabel(req.headers['user-agent']);
        notifyStatus();
        const storeData = getStoreData ? getStoreData() : {};
        const shopName = (storeData.settings && storeData.settings.shopName) || 'Vendify';
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(buildMobileHtml(shopName));
      }

      if (req.method === 'POST' && p === '/api/ping') {
        if (!checkAuth(req, u)) { res.writeHead(403); return res.end('{"ok":false}'); }
        const prevConn = lastSeenAt > 0 && (Date.now() - lastSeenAt < 45000);
        lastSeenAt = Date.now();
        if (!connectedAt) connectedAt = lastSeenAt;
        deviceLabel = parseDeviceLabel(req.headers['user-agent']);
        if (!prevConn) notifyStatus();
        const storeData = getStoreData ? getStoreData() : {};
        const shopName = (storeData.settings && storeData.settings.shopName) || 'Vendify';
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ ok: true, shopName }));
      }

      if (req.method === 'POST' && p === '/api/scan') {
        if (!checkAuth(req, u)) { res.writeHead(403); return res.end('{"ok":false,"error":"Token inválido"}'); }
        const body = await readJsonBody(req);
        const code = String(body.code || '').trim().slice(0, 64);
        if (!code) { res.writeHead(400); return res.end('{"ok":false,"error":"Código vacío"}'); }

        lastSeenAt = Date.now();
        deviceLabel = parseDeviceLabel(req.headers['user-agent']);
        scanCount++;
        lastCode = code;

        const storeData = getStoreData ? getStoreData() : {};
        const prod = (storeData.products || []).find(x => x.code === code) || null;

        onScan && onScan({ code, product: prod ? { id: prod.id, name: prod.name, price: prod.price } : null });
        notifyStatus();

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({
          ok: true,
          code,
          product: prod ? { name: prod.name, price: prod.price, askPrice: !!prod.askPrice } : null,
        }));
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No encontrado');
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  }

  function start(preferredIp) {
    return new Promise((resolve, reject) => {
      if (server) {
        if (preferredIp) selectedIp = preferredIp;
        const st = getStatus();
        notifyStatus();
        return resolve(st);
      }
      const ips = listLanIps();
      selectedIp = preferredIp && ips.includes(preferredIp) ? preferredIp : ips[0];
      token = crypto.randomBytes(8).toString('hex');
      connectedAt = 0; lastSeenAt = 0; deviceLabel = ''; scanCount = 0; lastCode = '';

      const tlsCreds = loadOrCreateCert(ips);
      const srv = https.createServer({ key: tlsCreds.key, cert: tlsCreds.cert }, handleRequest);
      srv.on('error', err => {
        if (!server) reject(err);
      });
      srv.listen(0, '0.0.0.0', () => {
        server = srv;
        port = srv.address().port;
        const st = getStatus();
        notifyStatus();
        resolve(st);
      });
    });
  }

  function setIp(ip) {
    const ips = listLanIps();
    if (ips.includes(ip)) selectedIp = ip;
    const st = getStatus();
    notifyStatus();
    return st;
  }

  function stop() {
    return new Promise(resolve => {
      token = ''; port = 0; connectedAt = 0; lastSeenAt = 0; deviceLabel = '';
      if (!server) { notifyStatus(); return resolve(getStatus()); }
      const s = server;
      server = null;
      try { s.closeAllConnections && s.closeAllConnections(); } catch (e) {}
      s.close(() => { notifyStatus(); resolve(getStatus()); });
    });
  }

  return { start, stop, setIp, getStatus };
}

module.exports = { createPhoneBridge, generateSelfSignedCert, listLanIps };
