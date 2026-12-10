'use strict';
// Prueba de lógica (sin Electron): licencias, ventas, cierre de caja.
const assert = require('assert'); const os = require('os'); const path = require('path'); const fs = require('fs');
const L = require('../src/license'); const { Store } = require('../src/db'); const { createApi } = require('../src/api');
const secret = 'test-secret';
const id = L.getMachineId(); assert(/^KSC-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(id), 'formato ID');
const key = L.generateKey(id, secret);
assert(/^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(key));
assert(L.verifyKey(id, key.toLowerCase().replace(/-/g, ' '), secret), 'clave válida (normalizada)');
assert(!L.verifyKey('KSC-AAAA-BBBB', key, secret), 'clave de otra PC');
assert(!L.verifyKey(id, key, 'otro-secreto'), 'otro secreto');

// 1) Instalación limpia real: solo los 5 accesos rápidos editables y 0 ventas falsas
const fClean = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vf-clean-')), 'd.json');
const cleanStore = new Store(fClean);
assert.strictEqual(cleanStore.data.products.length, 5, 'instalación limpia: 5 accesos rápidos');
assert(cleanStore.data.products.every(p => p.quick), 'todos accesos rápidos');
assert.strictEqual(cleanStore.data.sales.length, 0, 'sin ventas ficticias');
assert.strictEqual(cleanStore.data.settings.shopName, 'Mi Comercio');

// 2) Modo Demo completo (con productos y ventas de ejemplo)
const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vf-')), 'd.json');
const api = createApi(new Store(f, { demo: true }), { machineId: id, isActivated: () => true, activate: () => true });
const call = (c, a) => api.handle(c, a);
const prods = call('products:list'); assert(prods.length > 30 && prods[0].cost !== undefined);
const coca = prods.find(p => p.name === 'Coca-Cola 500ml'); const before = coca.stock;
const base = call('shift:summary');
const s = call('sale:create', { items: [{ pid: coca.id, qty: 2, price: 1 }, { pid: null, name: 'Varios', qty: 1, price: 500 }], method: 'cash', paid: 5000 });
assert.strictEqual(s.total, 2 * coca.price + 500, 'precio de catálogo, no el enviado'); assert.strictEqual(s.change, 5000 - s.total);
assert.throws(() => call('sale:create', { items: [{ pid: coca.id, qty: 1 }], method: 'cash', paid: 10 }), /menor/);
assert.strictEqual(call('products:list').find(p => p.id === coca.id).stock, before - 2, 'descuenta stock');
call('sale:create', { items: [{ pid: coca.id, qty: 1 }], method: 'mp' });
const sum = call('shift:summary'); assert.strictEqual(sum.count, base.count + 2); assert.strictEqual(Math.round((sum.cash - base.cash) * 100), Math.round(s.total * 100));
const c = call('shift:close', { openingFloat: 1000, counted: 1000 + sum.cash, note: '' }); assert.strictEqual(c.status, 'perfect');
assert.strictEqual(call('shift:summary').count, 0, 'caja lista para el próximo turno');
assert.strictEqual(call('shift:close', { openingFloat: 100, counted: 5 }).status, 'short');
assert.strictEqual(call('shift:close', { openingFloat: 100, counted: '' }).status, 'unchecked');
const price = call('products:list').find(p => p.id === coca.id).price;
call('products:bulkPrice', { category: 'Bebidas', percent: 10, roundTo: 10 });
assert.strictEqual(call('products:list').find(p => p.id === coca.id).price, Math.round(price * 1.1 / 10) * 10);
call('products:save', { name: 'Nuevo', price: 100, cost: 50, stock: 3, minStock: 5 });
assert(call('products:list').some(p => /^KSC\d+/.test(p.code) && p.name === 'Nuevo'), 'código autogenerado');
assert.throws(() => call('products:save', { name: 'Dup', price: 1, code: coca.code }), /código/);
call('settings:save', { shopName: 'Kiosco Test', defaultFloat: 100 }); assert.strictEqual(call('config:get').shopName, 'Kiosco Test');
assert(new Store(f).data.sales.length > 100, 'persistencia');

// Prueba de puente HTTPS local para lector celular Wi-Fi
(async () => {
  const https = require('https');
  const crypto = require('crypto');
  const { createPhoneBridge, generateSelfSignedCert } = require('../src/phone-bridge');
  const certPair = generateSelfSignedCert(['192.168.1.50']);
  const parsed = new crypto.X509Certificate(certPair.cert);
  assert(parsed.verify(parsed.publicKey), 'certificado X.509 v3 válido');

  const scans = [];
  const storeInstance = new Store(f);
  const bridge = createPhoneBridge({
    userDataDir: path.dirname(f),
    rendererDir: path.join(__dirname, '..', 'src', 'renderer'),
    getStoreData: () => storeInstance.data,
    onScan: p => scans.push(p),
  });
  const st = await bridge.start('127.0.0.1');
  assert(st.running && st.port > 0 && st.url.includes('https://'), 'puente Wi-Fi iniciado');
  const u = new URL(st.url);
  const tok = u.searchParams.get('t');

  const req = (method, pth, body, headers = {}) => new Promise((resolve, reject) => {
    const r = https.request({
      hostname: '127.0.0.1', port: st.port, path: pth, method, rejectUnauthorized: false,
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    }, res => {
      let buf = ''; res.on('data', d => { buf += d; }); res.on('end', () => resolve({ status: res.statusCode, body: buf }));
    });
    r.on('error', reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });

  const forbidden = await req('POST', '/api/scan', { code: coca.code });
  assert.strictEqual(forbidden.status, 403, 'rechaza escaneos sin token');

  const page = await req('GET', '/?t=' + tok);
  assert.strictEqual(page.status, 200);
  assert(page.body.includes('mountPhoneScannerPage'), 'sirve interfaz móvil');

  const scanRes = await req('POST', '/api/scan?t=' + tok, { code: coca.code });
  assert.strictEqual(scanRes.status, 200);
  const scanJson = JSON.parse(scanRes.body);
  assert.strictEqual(scanJson.product.name, 'Coca-Cola 500ml', 'devuelve nombre y precio al celular');
  assert.strictEqual(scans.length, 1);
  assert.strictEqual(scans[0].code, coca.code, 'envía código escaneado a la Caja');
  assert.strictEqual(bridge.getStatus().deviceLabel, 'iPhone');

  await bridge.stop();
  assert(!bridge.getStatus().running, 'puente detenido limpiamente');
  console.log('OK - todas las pruebas pasaron (incluyendo Lector Celular Wi-Fi). ID de esta PC:', id);
})().catch(err => { console.error(err); process.exit(1); });
