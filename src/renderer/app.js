'use strict';
/* ===== Utilidades ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const call = (c, a) => window.native.call(c, a);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nfmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
const money = n => '$ ' + nfmt.format(n || 0);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const METHOD = { cash: 'Efectivo', mp: 'Mercado Pago / QR', card: 'Transferencia / Tarjeta' };
const fdate = iso => new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
const pnum = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

function toast(msg, kind = '', ms = 2200) {
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms);
}
let beepCtx;
function ensureAudio() {
  try {
    beepCtx = beepCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (beepCtx.state === 'suspended') beepCtx.resume();
  } catch (e) {}
  return beepCtx;
}
document.addEventListener('pointerdown', ensureAudio, { passive: true });
document.addEventListener('keydown', ensureAudio, { passive: true });

function beep(freq = 880, dur = 0.08) {
  try {
    const ctx = ensureAudio(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; g.gain.value = 0.12; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch (e) { /* sin audio */ }
}

function saleChime() {
  try {
    const ctx = ensureAudio(); if (!ctx) return;
    const now = ctx.currentTime;
    [[880, 0, 0.11], [1318.5, 0.09, 0.22]].forEach(([freq, delay, dur]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(0.22, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + delay); o.stop(now + delay + dur + 0.02);
    });
  } catch (e) {}
}

/** Modal genérico. Devuelve {el, close}. onClose se llama siempre al cerrar. */
const modalStack = [];
function openModal(html, { wide = false, onClose } = {}) {
  const back = document.createElement('div'); back.className = 'back';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog">${html}</div>`;
  $('#modalRoot').appendChild(back);
  const m = { el: back.firstElementChild, close() { const i = modalStack.indexOf(m); if (i >= 0) modalStack.splice(i, 1); back.remove(); onClose && onClose(); } };
  modalStack.push(m);
  back.addEventListener('mousedown', e => { if (e.target === back && !m.keepOpenOnBackdrop) m.close(); });
  $$('[data-close]', back).forEach(b => b.addEventListener('click', () => m.close()));
  return m;
}
const modalOpen = () => modalStack.length > 0;

/** Pide un valor (monto, texto) en un modal. */
function promptModal({ title, fields, ok = 'Aceptar' }) {
  return new Promise(res => {
    let done = false;
    const m = openModal(`<h2>${esc(title)}</h2><form>${fields.map(f =>
      `<label class="f">${esc(f.label)}</label><input name="${f.name}" type="${f.type || 'text'}" ${f.step ? `step="${f.step}"` : ''} ${f.big ? 'class="big-input"' : ''} value="${esc(f.value ?? '')}" ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''} autocomplete="off" ${f.required ? 'required' : ''}>`).join('')}
      <div class="row"><button type="button" class="btn" data-close>Cancelar (Esc)</button><button class="btn primary">${esc(ok)}</button></div></form>`,
      { onClose: () => { if (!done) res(null); } });
    const form = $('form', m.el);
    const first = $('input', m.el); first.focus(); first.select();
    form.addEventListener('submit', e => { e.preventDefault(); done = true; const o = {}; $$('input', form).forEach(i => o[i.name] = i.value); m.close(); res(o); });
  });
}
const confirmModal = (title, text, ok = 'Confirmar') => new Promise(res => {
  let done = false;
  const m = openModal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="cfOk">${esc(ok)}</button></div>`, { onClose: () => { if (!done) res(false); } });
  const b = $('#cfOk', m.el); b.focus(); b.addEventListener('click', () => { done = true; m.close(); res(true); });
});

/* ===== Estado ===== */
const S = { products: [], cart: [], view: 'pos', adminTab: 'stats', phone: { running: false, connected: false, scanCount: 0 } };

/* ===== Licencia ===== */
async function boot() {
  const qParams = new URLSearchParams(location.search);
  if (qParams.get('mobile') === '1' && window.mountPhoneScannerPage) {
    const cfg = await call('config:get');
    const prods = await call('products:list');
    const relayTopic = (qParams.get('s') || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const shopParam = qParams.get('shop') || '';
    if (!relayTopic) {
      try { new BroadcastChannel('vendify-demo-phone').postMessage({ type: 'connected' }); } catch (e) {}
    }
    window.mountPhoneScannerPage({
      mode: relayTopic ? 'relay' : 'demo',
      relayTopic,
      shopName: shopParam || cfg.shopName,
      demoProducts: prods,
    });
    return;
  }
  const st = await call('license:status');
  if (st.activated) return startApp();
  const box = $('#license'); box.classList.remove('hidden');
  const waMsg = encodeURIComponent(`¡Hola! Ya instalé Vendify. Mi ID de Máquina para activar la licencia es: ${st.machineId}`);
  const mailSub = encodeURIComponent('Activar licencia Vendify — ' + st.machineId);
  const mailBody = encodeURIComponent(`¡Hola! Ya instalé Vendify.\n\nMi ID de Máquina es: ${st.machineId}\n\nAdjunto mi comprobante de pago.`);
  box.innerHTML = `<div class="box"><img src="assets/logo.png" alt="Vendify" class="biglogo"><h2 style="margin:6px 0 0">Activar el programa</h2>
    <p>Envianos este <b>ID de Máquina</b> para recibir tu clave de activación permanente:</p>
    <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin:10px 0">
      <div class="mid" style="margin:0;flex:1">${esc(st.machineId)}</div>
      <button type="button" class="btn" id="licCopy" style="white-space:nowrap">Copiar</button>
    </div>
    <a class="btn ok" href="https://wa.me/5493447543598?text=${waMsg}" target="_blank" rel="noopener" style="width:100%;margin-bottom:8px;justify-content:center">${UI_ICON.chat} Enviar código por WhatsApp</a>
    <p style="margin:0 0 12px;font-size:13px;color:var(--muted);line-height:1.45">
      WhatsApp: <b>+54 9 3447 543598</b> · Email: <a href="mailto:vendify.desktop.app@gmail.com?subject=${mailSub}&body=${mailBody}" target="_blank" rel="noopener" style="color:var(--accent-t);font-weight:700">vendify.desktop.app@gmail.com</a>
    </p>
    <input id="licKey" placeholder="Pegá tu clave: XXXX-XXXX-XXXX-XXXX" autocomplete="off" maxlength="19" autofocus>
    <div class="err-t" id="licErr"></div>
    <div class="row" style="margin-top:14px"><button class="btn primary" id="licBtn" style="width:100%;font-size:17px">Activar</button></div>
    <div class="credit">¿Necesitás ayuda? <a href="https://wa.me/5493447543598?text=${waMsg}" target="_blank" rel="noopener">Soporte por WhatsApp</a> · Creado por <a href="https://abrilpoggio.github.io/TheWebLab/" target="_blank" rel="noopener">TheWebLab</a></div></div>`;
  $('#licCopy').addEventListener('click', () => {
    try { navigator.clipboard.writeText(st.machineId); } catch (e) {}
    toast('✔ ID de Máquina copiado: ' + st.machineId, 'ok');
  });
  const go = async () => {
    try { const r = await call('license:activate', $('#licKey').value); if (r.ok) { box.classList.add('hidden'); startApp(); } else $('#licErr').textContent = 'Clave incorrecta para este equipo.'; }
    catch (e) { $('#licErr').textContent = e.message; }
  };
  $('#licBtn').addEventListener('click', go);
  $('#licKey').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
}

async function startApp() {
  $('#app').classList.remove('hidden');
  const cfg = await call('config:get'); $('#shopName').textContent = cfg.shopName;
  await loadProducts(); renderCart(); renderResults(); $('#search').focus();
  setInterval(() => $('#clock').textContent = new Date().toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' }), 1000);
  $('#clock').textContent = new Date().toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' });
}
async function loadProducts() { S.products = await call('products:list'); renderQuick(); }

/* ===== Tema (claro <-> noche azul) ===== */
const THEMES = ['theme-vendify', 'theme-dark'];
function applyTheme(t) {
  document.body.classList.remove(...THEMES, 'theme-contrast'); document.body.classList.add(t); localStorage.setItem('theme5', t);
  const bt = $('#btnTheme');
  if (bt) { bt.innerHTML = t === 'theme-dark' ? UI_ICON.sun : UI_ICON.theme; bt.title = t === 'theme-dark' ? 'Cambiar a modo día' : 'Cambiar a modo noche'; }
  if (S.view !== 'pos') renderAdmin();
}
/* ===== Iconos estáticos + confetti ===== */
$$('[data-ic]').forEach(el => { el.outerHTML = UI_ICON[el.dataset.ic] || ''; });
applyTheme(THEMES.includes(localStorage.getItem('theme5')) ? localStorage.getItem('theme5') : 'theme-vendify');
$('#btnTheme').addEventListener('click', () => applyTheme(document.body.classList.contains('theme-dark') ? 'theme-vendify' : 'theme-dark'));
function confetti() {
  const prev = document.getElementById('confetti'); if (prev) prev.remove();
  const c = document.createElement('canvas'); c.id = 'confetti'; c.width = innerWidth; c.height = innerHeight;
  c.style.zIndex = '9999';
  document.body.appendChild(c);
  const g = c.getContext('2d'); const cols = ['#fd7c1a', '#8db4f0', '#35d495', '#ffd166', '#3f6fd8', '#ff6b6b'];
  const ps = Array.from({ length: 120 }, () => ({ x: innerWidth * (0.25 + Math.random() * 0.5), y: innerHeight * 0.58, vx: (Math.random() - .5) * 17, vy: -9 - Math.random() * 14, s: 7 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .42, c: cols[Math.floor(Math.random() * cols.length)] }));
  let f = 0;
  (function tick() {
    g.clearRect(0, 0, c.width, c.height);
    ps.forEach(p => { p.vy += .45; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); });
    if (++f < 115) requestAnimationFrame(tick); else c.remove();
  })();
}

/* ===== Carrito ===== */
const cartTotal = () => S.cart.reduce((s, l) => s + l.qty * l.price, 0);
function addProduct(p, price) {
  if (p.askPrice && !price) return askPriceFor(p);
  const unit = p.askPrice ? price : p.price;
  const ex = S.cart.find(l => l.pid === p.id && l.price === unit);
  if (p.stock != null && p.stock <= 0) toast(`⚠ ${p.name}: sin stock registrado`, 'warn');
  if (ex) ex.qty++; else S.cart.push({ key: Math.random().toString(36).slice(2), pid: p.id, name: p.name, price: unit, qty: 1, askPrice: p.askPrice, fresh: true });
  beep(); renderCart();
}
async function askPriceFor(p) {
  const r = await promptModal({ title: p.name, fields: [{ name: 'price', label: 'Monto ($)', type: 'number', step: 'any', big: true, required: true }], ok: 'Agregar' });
  const v = r && pnum(r.price); if (v > 0) addProduct(p, v);
}
async function addFree() {
  const r = await promptModal({ title: 'Cobrar monto libre', fields: [
    { name: 'price', label: 'Monto ($)', type: 'number', step: 'any', big: true, required: true },
    { name: 'name', label: 'Descripción (opcional)', value: 'Varios' }], ok: 'Agregar al ticket' });
  const v = r && pnum(r.price);
  if (v > 0) { S.cart.push({ key: Math.random().toString(36).slice(2), pid: null, name: (r.name || 'Varios').trim() || 'Varios', price: v, qty: 1, fresh: true }); beep(); renderCart(); }
}
$('#btnFreeAmt').addEventListener('click', addFree);
function renderCart() {
  const el = $('#cart');
  el.innerHTML = S.cart.length ? S.cart.map(l => `<div class="line${l.fresh ? ' new' : ''}" data-k="${l.key}">
    <div><div class="nm">${esc(l.name)}</div><div class="un">${money(l.price)} c/u</div></div>
    <div class="qty"><button data-a="dec">−</button><span>${nfmt.format(l.qty)}</span><button data-a="inc">+</button></div>
    <div style="display:flex;align-items:center;gap:4px"><div class="sub">${money(l.qty * l.price)}</div><button class="del" data-a="del" title="Quitar">✕</button></div></div>`).join('')
    : '<div class="empty">Escaneá un producto o elegí uno para empezar</div>';
  S.cart.forEach(l => delete l.fresh);
  const tt = $('#total'), nt = money(cartTotal());
  if (tt.textContent !== nt) { tt.textContent = nt; tt.classList.remove('bump'); void tt.offsetWidth; tt.classList.add('bump'); }
  el.scrollTop = el.scrollHeight;
}
$('#cart').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const l = S.cart.find(x => x.key === b.closest('.line').dataset.k); if (!l) return;
  if (b.dataset.a === 'inc') l.qty++;
  else if (b.dataset.a === 'dec') { l.qty--; if (l.qty <= 0) S.cart = S.cart.filter(x => x !== l); }
  else S.cart = S.cart.filter(x => x !== l);
  renderCart();
});
$('#btnClear').addEventListener('click', () => { S.cart = []; renderCart(); $('#search').focus(); });

/* ===== Productos: acceso rápido + búsqueda ===== */
function renderQuick() {
  const qlist = S.products.filter(p => p.quick);
  $('#quick').innerHTML = qlist.length
    ? qlist.map(p => `<div class="qcard"><button class="qbtn" type="button" data-id="${p.id}"><span class="em">${prodIcon(p)}</span><span class="ql">${esc(p.name)}</span><small>${p.askPrice ? 'Ingresar monto' : money(p.price)}</small></button><button class="qdel" type="button" data-qdel="${p.id}" title="Quitar de acceso rápido" aria-label="Quitar ${esc(p.name)} de acceso rápido">✕</button></div>`).join('')
    : `<div class="qempty">Todavía no hay botones rápidos. Tocá <b>+ Agregar acceso rápido</b> para crear uno.</div>`;
}
$('#quick').addEventListener('click', async e => {
  const del = e.target.closest('[data-qdel]');
  if (del) {
    e.stopPropagation();
    const p = S.products.find(x => x.id == del.dataset.qdel);
    if (!p) return;
    // Doble confirmación antes de quitar un acceso rápido
    const ok1 = await confirmModal('Quitar acceso rápido', `¿Querés quitar "${p.name}" de tus botones de Acceso Rápido?`, 'Sí, continuar');
    if (!ok1) return;
    const ok2 = await confirmModal('Confirmar eliminación (2/2)', `Confirmá por segunda vez: ¿seguro que querés sacar "${p.name}" de Acceso Rápido?`, 'Quitar definitivamente');
    if (!ok2) return;
    await call('products:unquick', p.id);
    await loadProducts(); renderResults();
    toast(`Se quitó "${p.name}" de Acceso Rápido`);
    return;
  }
  const b = e.target.closest('.qbtn[data-id]');
  if (b) addProduct(S.products.find(p => p.id == b.dataset.id));
});

$('#btnAddQuick').addEventListener('click', () => {
  if (modalOpen()) return;
  const m = openModal(`<h2>${UI_ICON.plus} Nuevo acceso rápido</h2>
    <p style="margin:0 0 12px;color:var(--muted);font-size:14.5px">Creá un botón directo para productos sin código (pan, caramelos, hielo, bolsas, carga virtual, etc.).</p>
    <form id="qf">
      <label class="f">Nombre del botón *</label>
      <input type="text" name="name" placeholder="Ej: Facturas, Hielo, Fotocopia…" required autocomplete="off">
      <label class="f">Tipo de cobro</label>
      <select name="mode" id="qMode">
        <option value="fixed">Precio fijo (se agrega en 1 clic)</option>
        <option value="ask">Pedir el monto al cobrar (ej. Carga Virtual)</option>
      </select>
      <div id="qPriceWrap">
        <label class="f">Precio de venta ($) *</label>
        <input type="number" step="any" min="0" name="price" class="big-input" placeholder="0">
      </div>
      ${renderQuickCatPicker()}
      <div class="row"><button type="button" class="btn" data-close>Cancelar</button><button class="btn primary">Agregar a Acceso Rápido</button></div>
    </form>`, { wide: true });
  bindQuickCatPicker(m.el);
  const nameInp = $('[name=name]', m.el), modeSel = $('#qMode', m.el), pw = $('#qPriceWrap', m.el), priceInp = $('[name=price]', m.el), catInp = $('[name=category]', m.el), iconInp = $('[name=icon]', m.el);
  nameInp.focus();
  modeSel.addEventListener('change', () => { pw.classList.toggle('hidden', modeSel.value === 'ask'); });
  $('#qf', m.el).addEventListener('submit', async ev => {
    ev.preventDefault();
    const ask = modeSel.value === 'ask';
    const price = ask ? 0 : pnum(priceInp.value);
    if (!ask && !(price > 0)) { toast('Ingresá un precio mayor a 0', 'warn'); priceInp.focus(); return; }
    try {
      const chosenCat = (catInp && catInp.value) || (ask ? 'Servicios' : 'Sueltos');
      await call('products:save', { name: nameInp.value.trim(), category: chosenCat, cost: 0, price, stock: null, minStock: 0, quick: true, askPrice: ask, icon: iconInp ? iconInp.value : '' });
      m.close(); await loadProducts(); toast('Acceso rápido agregado', 'ok');
    } catch (er) { toast(er.message, 'err', 4000); }
  });
});
function searchProducts(q) {
  const t = norm(q).trim().split(/\s+/).filter(Boolean);
  if (!t.length) return S.products.filter(p => !p.quick).slice(0, 24);
  return S.products.filter(p => { const h = norm(p.name + ' ' + p.code + ' ' + p.category); return t.every(w => h.includes(w)); }).slice(0, 60);
}
function renderResults() {
  const q = $('#search').value; const list = searchProducts(q);
  $('#resultsTitle').textContent = q.trim() ? `Resultados (${list.length})` : 'Productos';
  $('#results').innerHTML = list.length ? list.map(p => {
    const low = p.stock != null && p.minStock > 0 && p.stock <= p.minStock;
    return `<button class="pcard c${[...p.category].reduce((a, c) => a + c.charCodeAt(0), 0) % 3} ${p.stock === 0 ? 'out' : ''}" data-id="${p.id}"><span class="em">${prodIcon(p)}</span><div class="n">${esc(p.name)}</div><div class="p">${p.askPrice ? 'Monto libre' : money(p.price)}</div>
    <div class="m">${esc(p.category)} · ${esc(p.code)}${p.stock != null ? ` · <span style="color:var(${p.stock === 0 ? '--bad' : low ? '--warn' : '--muted'})">${p.stock === 0 ? 'AGOTADO' : 'Stock ' + nfmt.format(p.stock)}</span>` : ''}</div></button>`;
  }).join('') : `<div class="empty" style="grid-column:1/-1">${q ? 'Sin resultados para esa búsqueda' : 'Todavía no cargaste productos. Escaneá uno con tu celular o pistola, o entrá a <b>Productos → + Nuevo producto</b>.'}</div>`;
}
$('#results').addEventListener('click', e => { const b = e.target.closest('.pcard'); if (b) { addProduct(S.products.find(p => p.id == b.dataset.id)); $('#search').focus(); } });
$('#search').addEventListener('input', renderResults);
$('#search').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const v = e.target.value.trim(); if (!v) return;
  const exact = S.products.find(p => p.code === v);
  const hit = exact || (searchProducts(v).length === 1 ? searchProducts(v)[0] : null);
  if (hit) { addProduct(hit); e.target.value = ''; renderResults(); }
  else if (!searchProducts(v).length) { beep(200, .25); toast('Producto no encontrado: ' + v, 'err'); }
  else toast('Elegí uno de los resultados', 'warn');
});

/* ===== Lector USB (teclado rápido) ===== */
let kbuf = '', klast = 0;
function codeScanned(code, { fromCamModal } = {}) {
  const p = S.products.find(x => x.code === code);
  if (p) { addProduct(p); return true; }
  beep(200, .3);
  if (fromCamModal) fromCamModal.close();
  confirmModal('Código no registrado', `El código "${code}" todavía no está cargado en tus productos. ¿Querés crearlo ahora y sumarlo al ticket?`, '+ Cargar producto').then(ok => {
    if (ok) productForm({ code }, async saved => { await loadProducts(); renderResults(); addProduct(saved); $('#search').focus(); });
    else $('#search').focus();
  });
  return false;
}
document.addEventListener('keydown', e => {
  if (!$('#adminView').classList.contains('hidden') || $('#app').classList.contains('hidden')) return;
  if (modalOpen()) { return; }
  const inField = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ''));
  // Atajos
  const map = { F1: () => $('#search').focus(), F2: () => pay('cash'), F3: () => pay('mp'), F4: () => pay('card'), F8: addFree };
  if (map[e.key]) { e.preventDefault(); map[e.key](); return; }
  if (e.key === 'Delete' && !inField) { S.cart = []; renderCart(); return; }
  if (e.key === 'Escape') { $('#search').value = ''; renderResults(); $('#search').focus(); return; }
  if (inField) return; // en el buscador se maneja aparte
  // Lector de código de barras: ráfaga de teclas rápidas + Enter, sin necesidad de foco
  const now = performance.now();
  if (e.key === 'Enter') {
    const code = kbuf; kbuf = '';
    if (code.length >= 3) { e.preventDefault(); codeScanned(code); }
  } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (now - klast > 120) kbuf = '';
    kbuf += e.key; klast = now;
  }
});

/* ===== Cobro ===== */
function pay(method) {
  if (modalOpen()) return;
  if (!S.cart.length) { toast('El ticket está vacío', 'warn'); return; }
  const total = cartTotal();
  if (method === 'cash') return cashModal(total);
  const m = openModal(`<h2>${METHOD[method]}</h2><div class="bigline"><span>Total a cobrar</span><b>${money(total)}</b></div>
    <div class="row"><button class="btn" data-close>Cancelar (Esc)</button><button class="btn ok" id="okPay" style="font-size:20px">✔ Confirmar cobro (Enter)</button></div>`);
  const b = $('#okPay', m.el); b.focus(); b.addEventListener('click', () => finishSale(method, null, m));
}
function cashModal(total) {
  const m = openModal(`<h2>${UI_ICON.cash} Cobro en Efectivo</h2>
    <div class="bigline"><span>Total</span><b>${money(total)}</b></div>
    <label class="f">El cliente paga con ($) — vacío = justo</label>
    <input id="paid" type="number" step="any" min="0" class="big-input" autocomplete="off">
    <div class="bills"><button class="btn" data-b="0">Justo</button>${[1000, 2000, 5000, 10000, 20000].map(b => `<button class="btn" data-b="${b}">${nfmt.format(b)}</button>`).join('')}</div>
    <div class="change" id="chg"><span>VUELTO</span><strong>$ 0</strong></div>
    <div class="row"><button class="btn" data-close>Cancelar (Esc)</button><button class="btn ok" id="okPay" style="font-size:20px">✔ Cobrar (Enter)</button></div>`);
  const inp = $('#paid', m.el), chg = $('#chg', m.el); inp.focus();
  const upd = () => {
    const raw = inp.value.trim(); const paid = raw === '' ? total : pnum(raw); const diff = paid - total;
    chg.classList.toggle('short', diff < 0);
    chg.innerHTML = diff < 0 ? `<span>FALTAN</span><strong>${money(-diff)}</strong>` : `<span>VUELTO</span><strong>${money(diff)}</strong>`;
    return { paid, diff };
  };
  inp.addEventListener('input', upd);
  $$('[data-b]', m.el).forEach(b => b.addEventListener('click', () => { inp.value = +b.dataset.b || ''; upd(); inp.focus(); }));
  const go = () => { const { paid, diff } = upd(); if (diff < 0) { beep(200, .2); return; } finishSale('cash', paid, m); };
  $('#okPay', m.el).addEventListener('click', go);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
}
let paying = false;
async function finishSale(method, paid, m) {
  if (paying) return; paying = true;
  try {
    const sale = await call('sale:create', { items: S.cart.map(l => ({ pid: l.pid, name: l.name, price: l.price, qty: l.qty })), method, paid: paid == null ? '' : paid });
    m.close(); S.cart = []; renderCart(); saleChime(); confetti();
    toast(`✔ Venta #${sale.id} · ${money(sale.total)}${method === 'cash' && sale.change ? ' · Vuelto ' + money(sale.change) : ''}`, 'ok', 3500);
    await loadProducts(); renderResults(); $('#search').value = ''; $('#search').focus();
  } catch (e) { toast(e.message, 'err', 4000); } finally { paying = false; }
}
$$('.pay-btn').forEach(b => b.addEventListener('click', () => pay(b.dataset.pay)));

/* ===== Cámara (QR + códigos de barras: ZBar WASM + BarcodeDetector + contraste adaptativo) ===== */
let zbarScannerPromise = null;
async function getZbarScanner() {
  if (!window.zbarWasm) return null;
  if (!zbarScannerPromise) {
    zbarScannerPromise = window.zbarWasm.getDefaultScanner().then(sc => {
      const { ZBarSymbolType: S, ZBarConfigType: C } = window.zbarWasm;
      // Desactivar I25 (da falsos positivos en bordes con sombras) y priorizar EAN/UPC/Code128/Code39/QR
      sc.setConfig(S.ZBAR_I25, C.ZBAR_CFG_ENABLE, 0);
      sc.setConfig(S.ZBAR_CODABAR, C.ZBAR_CFG_ENABLE, 0);
      return sc;
    }).catch(() => null);
  }
  return zbarScannerPromise;
}

async function decodeCanvasOrVideo(source, workCanvas, filters = ['none', 'contrast(2.6) brightness(1.06) grayscale(1)'], { detailed = false, useMl = true } = {}) {
  const sw = source.videoWidth || source.naturalWidth || source.width;
  const sh = source.videoHeight || source.naturalHeight || source.height;
  if (!sw || !sh) return null;
  const wrapHit = (code, reliable = true, score = 1) => (detailed ? { code, reliable, score } : code);

  // 1) BarcodeDetector nativo de Chromium/Edge/Windows si existe
  if ('BarcodeDetector' in window) {
    try {
      window._bd = window._bd || new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
      const hits = await window._bd.detect(source);
      if (hits && hits.length && hits[0].rawValue) return wrapHit(hits[0].rawValue);
    } catch (e) {}
  }

  const g = workCanvas.getContext('2d', { willReadFrequently: true });
  workCanvas.width = sw; workCanvas.height = sh;

  // 2) ZBar WASM con pasada normal + alto contraste
  const sc = await getZbarScanner();
  if (sc) {
    for (const flt of filters) {
      g.save(); g.filter = flt; g.drawImage(source, 0, 0, sw, sh); g.restore();
      const syms = await window.zbarWasm.scanImageData(g.getImageData(0, 0, sw, sh), sc);
      const valid = syms.find(s => s.decode());
      if (valid) return wrapHit(valid.decode());
    }
  }

  // 3) Respaldo ZXing
  if (window.ZXing) {
    try {
      window._zx = window._zx || (() => { const h = new Map(); h.set(ZXing.DecodeHintType.TRY_HARDER, true); return new ZXing.BrowserMultiFormatReader(h); })();
      g.filter = 'contrast(2.4) grayscale(1)'; g.drawImage(source, 0, 0, sw, sh);
      const r = await window._zx.decodeFromCanvas(workCanvas);
      if (r && r.getText()) return wrapHit(r.getText());
    } catch (e) {}
  }

  // 4) Decodificador ML 1D para envases cilíndricos (EAN-8 / EAN-13) y webcams sin foco macro / a contraluz
  if (useMl && window.decodeCurvedOrBlurryEan) {
    try {
      const ml = window.decodeCurvedOrBlurryEan(source);
      if (ml && ml.code) return wrapHit(ml.code, false, ml.score);
    } catch (e) {}
  }
  return null;
}

function openCamScanner({ single = false, title = 'Escanear con cámara', onCode, onAfterClose } = {}) {
  let stream = null, alive = true, timer = null;
  const workCanvas = document.createElement('canvas');
  const stop = () => {
    alive = false; if (timer) clearTimeout(timer);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; onAfterClose && onAfterClose();
  };
  const m = openModal(`<h2>${UI_ICON.scan} ${esc(title)}</h2>
    <div id="camBar" class="toolbar hidden" style="margin-bottom:8px"><select id="camSel" style="flex:1"></select></div>
    <div class="camwrap" style="position:relative">
      <video id="camVid" autoplay muted playsinline></video>
      <div class="cam-guide"></div>
      <div id="camFlash" style="position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:18px;text-align:center;background:rgba(15,46,40,.92);color:#fff;z-index:4;backdrop-filter:blur(3px)">
        <div style="font-size:38px;line-height:1">✔</div>
        <div id="camFlashNm" style="font-size:21px;font-weight:800"></div>
        <div id="camFlashSub" style="font-size:15px;color:#bbf7d0;font-weight:700"></div>
      </div>
    </div>
    <p class="cam-msg" style="color:var(--muted);margin:10px 0 0">Iniciando cámara HD…</p>
    <div class="row" style="justify-content:flex-end;gap:8px">
      ${single ? '' : '<button type="button" class="btn hidden" id="camPlusOne">+1 igual</button>'}
      <button class="btn primary" data-close>${single ? 'Cancelar (Esc)' : 'Listo (Esc)'}</button>
    </div>`, { wide: false, onClose: stop });
  const vid = $('#camVid', m.el), msg = $('.cam-msg', m.el), sel = $('#camSel', m.el), bar = $('#camBar', m.el);
  const flash = $('#camFlash', m.el), flashNm = $('#camFlashNm', m.el), flashSub = $('#camFlashSub', m.el);
  const plusBtn = $('#camPlusOne', m.el);
  let last = '', lastAt = 0, lockedCode = '', missFrames = 0, pass = 0, pendingCode = '', pendingAt = 0;
  let flashTimer = null, holdUntil = 0;

  function showCamFeedback(code) {
    const prod = S.products.find(x => x.code === code);
    const nm = prod ? prod.name : code;
    const sub = prod ? (prod.askPrice ? 'Cargado al ticket' : money(prod.price) + ' · Cargado al ticket') : 'Cargado al ticket';
    if (flash && flashNm && flashSub) {
      flashNm.textContent = nm;
      flashSub.textContent = sub;
      flash.style.display = 'flex';
      holdUntil = Date.now() + 1400;
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => { if (flash) flash.style.display = 'none'; }, 1400);
    }
    if (msg) {
      msg.style.color = 'var(--ok)';
      msg.innerHTML = `<b>✔ Cargado:</b> ${esc(nm)} — retirá el producto o pasá el siguiente.`;
    }
    if (plusBtn) plusBtn.classList.remove('hidden');
  }

  if (plusBtn) {
    plusBtn.addEventListener('click', () => {
      if (!last) return;
      if (onCode && onCode(last, m)) showCamFeedback(last);
    });
  }

  async function startStream(deviceId) {
    if (stream) stream.getTracks().forEach(t => t.stop());
    const videoConstraint = deviceId
      ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 }, focusMode: 'continuous' }
      : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, focusMode: 'continuous' };
    stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
    if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
    vid.srcObject = stream;
    // Activar autofoco continuo si la cámara lo soporta
    const track = stream.getVideoTracks()[0];
    try {
      const caps = track.getCapabilities && track.getCapabilities();
      if (caps && caps.focusMode && caps.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
    } catch (e) {}
    await vid.play().catch(() => {});
    if (msg) msg.textContent = single
      ? 'Centrá el código a 15–20 cm con luz de frente (evitá contraluz de ventanas).'
      : 'Apuntá al código a 15–20 cm con luz de frente. Podés pasar varios productos seguidos.';
  }

  let streak = 0;
  function isLikelyBlurGhost(code, prev, elapsed) {
    if (!prev || code === prev || elapsed > 4500 || code.length !== prev.length || code.length < 8) return false;
    let eq = 0;
    for (let i = 0; i < code.length; i++) if (code[i] === prev[i]) eq++;
    return (eq / code.length) >= 0.5;
  }

  async function loop() {
    if (!alive) return;
    try {
      if (vid.readyState >= 2 && Date.now() >= holdUntil) {
        const p = pass++;
        const filters = p % 2 === 0
          ? ['none', 'contrast(2.8) brightness(1.05) grayscale(1)']
          : ['contrast(2.0) grayscale(1)', 'contrast(3.4) brightness(1.08) grayscale(1)'];
        const hit = await decodeCanvasOrVideo(vid, workCanvas, filters, { detailed: true, useMl: p % 2 === 1 });
        if (hit && hit.code && alive) {
          missFrames = 0;
          const t = Date.now();
          if (hit.code === pendingCode && t - pendingAt < 1400) streak++;
          else streak = 1;
          pendingCode = hit.code; pendingAt = t;

          const is1dNumeric = /^\d{8,14}$/.test(hit.code);
          const ghost = isLikelyBlurGhost(hit.code, last, t - lastAt);
          const needed = ghost ? 6 : (!is1dNumeric && hit.reliable ? 1 : (hit.reliable ? 2 : 3));

          // Nunca duplica el mismo código ni acepta 1 solo cuadro borroso/con reflejo
          if (streak >= needed && hit.code !== lockedCode && t - lastAt > 1100) {
            last = hit.code; lastAt = t; lockedCode = hit.code; pendingCode = ''; streak = 0;
            if (single) { beep(1040, .09); m.close(); onCode && onCode(hit.code); return; }
            if (onCode && onCode(hit.code, m)) showCamFeedback(hit.code);
          }
        } else {
          if (Date.now() - pendingAt > 450) streak = 0;
          if (lockedCode) {
            missFrames++;
            if (missFrames >= 8) { lockedCode = ''; missFrames = 0; }
          }
        }
      }
    } catch (e) {}
    if (alive) timer = setTimeout(loop, 90);
  }

  (async () => {
    try {
      await startStream(localStorage.getItem('camDeviceId') || '');
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
      if (devs.length > 1 && alive) {
        bar.classList.remove('hidden');
        const cur = stream.getVideoTracks()[0]?.getSettings()?.deviceId;
        sel.innerHTML = devs.map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === cur ? 'selected' : ''}>${esc(d.label || 'Cámara ' + (i + 1))}</option>`).join('');
        sel.addEventListener('change', () => { localStorage.setItem('camDeviceId', sel.value); startStream(sel.value).catch(() => {}); });
      }
      loop();
    } catch (err) {
      if (localStorage.getItem('camDeviceId')) {
        localStorage.removeItem('camDeviceId');
        try { await startStream(''); loop(); return; } catch (e2) {}
      }
      if (msg) msg.textContent = 'No se pudo abrir la cámara: ' + (err.message || err);
    }
  })();
  return m;
}
$('#btnCam').addEventListener('click', () => {
  if (modalOpen()) return;
  openCamScanner({ onCode: (code, m) => codeScanned(code, { fromCamModal: m }), onAfterClose: () => $('#search').focus() });
});

/* ===== Celular como lector inalámbrico por Wi-Fi (100% local, sin servidores ni instalar apps) ===== */
let activePhoneModal = null;
let demoSimIdx = 0;

function updatePhoneBadge(st) {
  if (!st) return;
  const wasConnected = S.phone && S.phone.connected;
  S.phone = st;
  const btn = $('#btnPhone'), lbl = $('#phoneBtnLbl');
  if (btn && lbl) {
    btn.classList.toggle('phone-on', !!st.connected);
    lbl.innerHTML = st.connected ? `<span class="phone-dot"></span> Celular activo` : (st.running ? 'QR activo' : 'Usar celular');
  }
  if (!wasConnected && st.connected) {
    beep(1180, .1);
    toast(`✔ ${st.deviceLabel || 'Celular'} conectado como lector inalámbrico`, 'ok', 3200);
  }
  if (activePhoneModal && activePhoneModal.refreshStatus) activePhoneModal.refreshStatus(st);
  // Apenas el celular abre la página, cerramos solo el cartel del QR y volvemos a la Caja / formulario
  if (!wasConnected && st.connected && activePhoneModal) closePhoneModalSoon(900);
}

function closePhoneModalSoon(delay = 0) {
  const pm = activePhoneModal;
  if (!pm) return;
  const doClose = () => {
    if (activePhoneModal !== pm) return;
    activePhoneModal = null;
    pm.close();
    if (!modalOpen()) $('#search').focus();
  };
  if (delay > 0) setTimeout(doClose, delay); else doClose();
}

function handleIncomingPhoneScan(code) {
  const clean = String(code || '').trim();
  if (!clean) return;
  // 1) Si está abierto el formulario de Nuevo / Editar producto, completamos su campo Código y saltamos a Nombre
  const pf = $('#modalRoot #pf');
  if (pf) {
    if (activePhoneModal) { const pm = activePhoneModal; activePhoneModal = null; pm.close(); }
    const codeInp = $('[name=code]', pf), nameInp = $('[name=name]', pf);
    if (codeInp) {
      codeInp.value = clean;
      beep(1040, .09);
      toast('✔ Código recibido del celular: ' + clean, 'ok');
      nameInp && nameInp.focus();
      return;
    }
  }
  // 2) En Caja: si el cartel del QR sigue abierto, lo cerramos y el producto cae directo al ticket
  const known = S.products.find(x => x.code === clean);
  if (activePhoneModal) closePhoneModalSoon(0);
  const added = codeScanned(clean);
  if (added && known && !known.askPrice) {
    toast(`✔ Sumado al ticket: ${known.name}`, 'ok');
  }
}

if (window.native && window.native.onPhoneScan) {
  window.native.onPhoneScan(d => d && handleIncomingPhoneScan(d.code));
  window.native.onPhoneStatus(st => updatePhoneBadge(st));
} else {
  try {
    const bc = new BroadcastChannel('vendify-demo-phone');
    bc.onmessage = ev => {
      if (ev.data && ev.data.type === 'connected') updatePhoneBadge({ running: true, connected: true, deviceLabel: 'Celular (Demo)' });
      if (ev.data && ev.data.type === 'scan') handleIncomingPhoneScan(ev.data.code);
    };
  } catch (e) {}
}

let relayEs = null, relayTopic = '', relayScans = 0, relayDevice = '';

function makeRelayTopic() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return 'vf_' + Array.from(b, x => x.toString(36)).join('').slice(0, 12);
}

function stopRelayPhone() {
  if (relayEs) { try { relayEs.close(); } catch (e) {} relayEs = null; }
  relayTopic = ''; relayScans = 0; relayDevice = '';
  updatePhoneBadge({ running: false, connected: false, scanCount: 0 });
}

function ensureRelayPhone() {
  if (!relayTopic) relayTopic = makeRelayTopic();
  if (!relayEs) {
    relayEs = new EventSource('https://ntfy.sh/' + encodeURIComponent(relayTopic) + '/sse');
    relayEs.onmessage = ev => {
      try {
        const outer = JSON.parse(ev.data);
        if (!outer || outer.event !== 'message' || !outer.message) return;
        const msg = JSON.parse(outer.message);
        if (!msg || typeof msg !== 'object') return;
        if (msg.device) relayDevice = String(msg.device).slice(0, 32);
        if (msg.type === 'connected') {
          updatePhoneBadge({ running: true, connected: true, deviceLabel: relayDevice || 'Celular', scanCount: relayScans });
        } else if (msg.type === 'scan' && msg.code) {
          relayScans++;
          updatePhoneBadge({ running: true, connected: true, deviceLabel: relayDevice || 'Celular', scanCount: relayScans });
          handleIncomingPhoneScan(msg.code);
        }
      } catch (e) {}
    };
    updatePhoneBadge({ running: true, connected: false, scanCount: relayScans });
  }
  const baseUrl = /^https?:/i.test(location.protocol)
    ? new URL('?mobile=1', location.href).href
    : 'https://vendify.vendifyapp.workers.dev/demo?mobile=1';
  const u = new URL(baseUrl);
  u.searchParams.set('s', relayTopic);
  return u.href;
}

async function openPhoneScannerModal({ forceLan = false } = {}) {
  if (activePhoneModal) return;
  const hasNativeBridge = !!(window.native && window.native.phoneStart);

  // Modo respaldo 100% offline (Wi-Fi local, solo si el usuario lo elige explícitamente en Windows sin internet)
  if (forceLan && hasNativeBridge) {
    stopRelayPhone();
    let st;
    try {
      st = await window.native.phoneStart();
      updatePhoneBadge(st);
    } catch (err) {
      toast('No se pudo iniciar el lector Wi-Fi: ' + (err.message || err), 'err', 4000);
      return;
    }
    const m = openModal(`<h2>${UI_ICON.phone} Lector celular (Modo Wi-Fi sin internet)</h2>
      <div class="phone-grid">
        <div class="qr-card">
          <div id="phQrBox">${window.makeQrSvg ? window.makeQrSvg(st.url) : ''}</div>
          <div class="qr-url" id="phUrlTxt">${esc(st.url)}</div>
          ${st.ips && st.ips.length > 1 ? `<label class="f" style="text-align:left;margin-top:8px">Adaptador de red Wi-Fi</label>
            <select id="phIpSel">${st.ips.map(ip => `<option value="${esc(ip)}" ${ip === st.ip ? 'selected' : ''}>${esc(ip)}</option>`).join('')}</select>` : ''}
        </div>
        <div>
          <div class="phone-pill ${st.connected ? 'live' : ''}" id="phStatusPill"></div>
          <ol class="phone-steps">
            <li>Conectá tu celular al <b>mismo Wi-Fi</b> que esta PC (funciona sin internet).</li>
            <li>Escaneá el QR con tu teléfono. Si aparece «Conexión no privada», tocá <b>Mostrar detalles / Opciones avanzadas → Continuar</b>.</li>
          </ol>
          <div class="phone-feed" id="phoneLiveFeed">Cada lectura caerá directo en tu ticket.</div>
        </div>
      </div>
      <div class="row">
        <button type="button" class="btn" id="phBackHttps">Volver a conexión directa segura</button>
        <button type="button" class="btn danger" id="phStopBtn">Desconectar</button>
        <button type="button" class="btn primary" data-close>Listo</button>
      </div>`, { wide: true, onClose: () => { activePhoneModal = null; if (!modalOpen()) $('#search').focus(); } });

    activePhoneModal = m;
    m.refreshStatus = cur => {
      const pill = $('#phStatusPill', m.el);
      if (pill) {
        pill.className = 'phone-pill' + (cur.connected ? ' live' : '');
        pill.innerHTML = cur.connected
          ? `<span class="phone-dot"></span> ¡${esc(cur.deviceLabel || 'Celular')} conectado!${cur.scanCount ? ` · ${cur.scanCount} lecturas` : ' · Ya podés escanear'}`
          : '⏳ Esperando que escanees el QR con tu celular…';
      }
      const qrBox = $('#phQrBox', m.el), urlTxt = $('#phUrlTxt', m.el);
      if (qrBox && window.makeQrSvg && cur.url) qrBox.innerHTML = window.makeQrSvg(cur.url);
      if (urlTxt && cur.url) urlTxt.textContent = cur.url;
    };
    m.refreshStatus(st);
    const ipSel = $('#phIpSel', m.el);
    if (ipSel) ipSel.addEventListener('change', async () => updatePhoneBadge(await window.native.phoneSetIp(ipSel.value)));
    $('#phBackHttps', m.el).addEventListener('click', async () => {
      await window.native.phoneStop();
      m.close();
      openPhoneScannerModal({ forceLan: false });
    });
    $('#phStopBtn', m.el).addEventListener('click', async () => {
      updatePhoneBadge(await window.native.phoneStop());
      m.close();
      toast('Lector celular desconectado');
    });
    return;
  }

  // Modo principal: Enlace HTTPS oficial de Vendify (candado seguro, CERO carteles rojos en iPhone/Android, funciona con Wi-Fi o 4G/5G)
  const phoneUrl = ensureRelayPhone();
  const isConn = !!(S.phone && S.phone.connected);
  const m = openModal(`<h2>${UI_ICON.phone} Usar celular como lector inalámbrico</h2>
    <div class="phone-grid">
      <div class="qr-card">
        <div id="phQrBox">${window.makeQrSvg ? window.makeQrSvg(phoneUrl) : ''}</div>
        <div class="qr-url">${esc(phoneUrl)}</div>
      </div>
      <div>
        <div class="phone-pill ${isConn ? 'live' : ''}" id="phStatusPill"></div>
        <ol class="phone-steps">
          <li>Abrí la cámara de tu <b>iPhone o Android</b> y escaneá este código QR <i>(no necesitás instalar ninguna app)</i>.</li>
          <li>Tocá el enlace seguro de Vendify: <b>este cartel se cierra solo</b> apenas se conecta tu celular.</li>
          <li>Apuntá a cualquier producto y cada lectura <b>caerá al instante en tu ticket</b> con sonido.</li>
        </ol>
        <div class="phone-feed" id="phoneLiveFeed">Funciona por Wi-Fi o datos móviles (4G/5G), sin carteles de advertencia.</div>
        ${hasNativeBridge ? '<p style="margin:10px 0 0;font-size:12.5px;color:var(--muted)">¿Se cortó internet en el local? <a href="#" id="phUseLan" style="color:var(--accent-t);font-weight:700">Usar modo Wi-Fi local sin internet</a></p>' : '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn accent" id="phDemoSim">' + UI_ICON.bolt + ' Simular disparo desde el celular</button></div>'}
      </div>
    </div>
    <div class="row">
      <button type="button" class="btn danger" id="phStopBtn">Desconectar lector</button>
      <button type="button" class="btn primary" data-close>Listo (Esc)</button>
    </div>`,
    { wide: true, onClose: () => { activePhoneModal = null; if (!modalOpen()) $('#search').focus(); } });

  activePhoneModal = m;
  m.refreshStatus = cur => {
    const pill = $('#phStatusPill', m.el);
    if (pill) {
      pill.className = 'phone-pill' + (cur.connected ? ' live' : '');
      pill.innerHTML = cur.connected
        ? `<span class="phone-dot"></span> ¡${esc(cur.deviceLabel || 'Celular')} conectado!${cur.scanCount ? ` · ${cur.scanCount} lecturas` : ' · Ya podés escanear'}`
        : '⏳ Esperando que escanees el QR con tu celular…';
    }
  };
  m.refreshStatus(S.phone || { running: true, connected: false });

  $('#phStopBtn', m.el).addEventListener('click', () => {
    stopRelayPhone();
    m.close();
    toast('Lector celular desconectado');
  });
  const lanLink = $('#phUseLan', m.el);
  if (lanLink) {
    lanLink.addEventListener('click', e => {
      e.preventDefault();
      m.close();
      openPhoneScannerModal({ forceLan: true });
    });
  }
  const simBtn = $('#phDemoSim', m.el);
  if (simBtn) {
    simBtn.addEventListener('click', () => {
      const candidates = S.products.filter(p => p.code && !p.quick && !p.askPrice);
      const pick = candidates.length ? candidates[demoSimIdx++ % candidates.length] : S.products[0];
      if (!pick) return;
      updatePhoneBadge({ running: true, connected: true, deviceLabel: 'Celular (Demo)' });
      handleIncomingPhoneScan(pick.code);
    });
  }
}

$('#btnPhone').addEventListener('click', () => {
  if (modalOpen()) return;
  openPhoneScannerModal();
});

/* ===== Cierre de caja ===== */
$('#btnClose').addEventListener('click', async () => {
  if (modalOpen()) return;
  const sum = await call('shift:summary');
  const m = openModal(`<h2>${UI_ICON.receipt} Cierre de Caja / Fin de Turno</h2>
    <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
      <div class="kpi"><span>${UI_ICON.cash} Efectivo</span><strong>${money(sum.cash)}</strong></div>
      <div class="kpi"><span>${UI_ICON.qr} Mercado Pago / QR</span><strong>${money(sum.mp)}</strong></div>
      <div class="kpi"><span>${UI_ICON.card} Transf. / Tarjeta</span><strong>${money(sum.card)}</strong></div></div>
    <div class="bigline"><span>Tickets vendidos: <b>${sum.count}</b></span><span>Total recaudado: <b>${money(sum.total)}</b></span></div>
    <hr style="border-color:var(--line)"><h3>Arqueo de caja</h3>
    <div class="grid2"><div><label class="f">Fondo de caja inicial ($)${sum.fromLastClosure ? ' <span style="font-weight:500;color:var(--muted)">(del último cierre)</span>' : ''}</label><input id="cFund" type="number" step="any" min="0" value="${sum.defaultFloat}"></div>
    <div><label class="f">Efectivo contado en el cajón ($) <span style="font-weight:500;color:var(--muted)">(opcional)</span></label><input id="cCount" type="number" step="any" min="0" autocomplete="off"></div></div>
    <label class="f">Observaciones (opcional)</label><input id="cNote" type="text" maxlength="200">
    <div class="bigline" style="margin-top:12px"><span>Efectivo esperado (fondo + ventas)</span><b id="cExp"></b></div>
    <div class="change" id="cRes"><span>RESULTADO</span><strong style="font-size:26px">Podés cerrar sin contar el efectivo</strong></div>
    <div class="row"><button class="btn" data-close>Cancelar</button><button class="btn ok" id="cOk" disabled>Confirmar cierre</button></div>`, { wide: true });
  const fund = $('#cFund', m.el), cnt = $('#cCount', m.el), res = $('#cRes', m.el), ok = $('#cOk', m.el);
  const upd = () => {
    const exp = pnum(fund.value) + sum.cash; $('#cExp', m.el).textContent = money(exp);
    ok.disabled = false;
    if (cnt.value.trim() === '') { res.classList.remove('short'); res.innerHTML = '<span>RESULTADO</span><strong style="font-size:26px">Podés cerrar sin contar el efectivo</strong>'; return; } const d = Math.round((pnum(cnt.value) - exp) * 100) / 100;
    res.classList.toggle('short', d < 0);
    res.innerHTML = d === 0 ? '<span>RESULTADO</span><strong style="font-size:44px">✔ Caja perfecta</strong>'
      : d > 0 ? `<span>SOBRAN</span><strong style="font-size:56px;color:var(--warn)">${money(d)}</strong>` : `<span>FALTAN</span><strong style="font-size:56px">${money(-d)}</strong>`;
  };
  fund.addEventListener('input', upd); cnt.addEventListener('input', upd); upd(); cnt.focus();
  ok.addEventListener('click', async () => {
    ok.disabled = true;
    try {
      const c = await call('shift:close', { openingFloat: fund.value, counted: cnt.value, note: $('#cNote', m.el).value });
      m.close(); toast(c.status === 'unchecked' ? '✔ Caja cerrada (sin arqueo de efectivo)' : c.status === 'perfect' ? '✔ Caja cerrada: perfecta' : c.status === 'over' ? `Caja cerrada: sobran ${money(c.difference)}` : `Caja cerrada: faltan ${money(-c.difference)}`, c.status === 'perfect' || c.status === 'unchecked' ? 'ok' : 'warn', 5000);
    } catch (e) { toast(e.message, 'err'); ok.disabled = false; }
  });
});

/* ===== Navegación (un solo usuario: el dueño del kiosco) ===== */
async function showView(v) {
  S.view = v;
  $$('#mainNav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  $('#posView').classList.toggle('hidden', v !== 'pos'); $('#adminView').classList.toggle('hidden', v === 'pos');
  await loadProducts();
  if (v === 'pos') { renderResults(); $('#search').focus(); } else { S.adminTab = v; renderAdmin(); }
}
$('#mainNav').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b && !modalOpen()) showView(b.dataset.view); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && modalOpen()) modalStack[modalStack.length - 1].close(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && modalOpen()) { /* los formularios/botones enfocados manejan Enter */ }
});

boot();
