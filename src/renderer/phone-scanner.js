'use strict';
/* ===== Interfaz móvil "Vendify Lector Celular" (corre en el navegador del teléfono vía Wi-Fi local o vista previa Demo) ===== */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nfmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
  const money = n => '$ ' + nfmt.format(n || 0);

  let audioCtx = null;
  function unlockAudio() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }
  function mobileBeep(freq = 1040, dur = 0.085) {
    try {
      unlockAudio();
      if (!audioCtx) return;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = freq; g.gain.value = 0.12;
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }

  let zbarProm = null;
  function getZbar() {
    if (!window.zbarWasm) return Promise.resolve(null);
    if (!zbarProm) {
      zbarProm = window.zbarWasm.getDefaultScanner().then(sc => {
        const { ZBarSymbolType: S, ZBarConfigType: C } = window.zbarWasm;
        sc.setConfig(S.ZBAR_I25, C.ZBAR_CFG_ENABLE, 0);
        sc.setConfig(S.ZBAR_CODABAR, C.ZBAR_CFG_ENABLE, 0);
        return sc;
      }).catch(() => null);
    }
    return zbarProm;
  }

  async function decodeSource(source, work, useMl) {
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return null;

    if ('BarcodeDetector' in window) {
      try {
        window._mbd = window._mbd || new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
        const hits = await window._mbd.detect(source);
        if (hits && hits.length && hits[0].rawValue) return { code: hits[0].rawValue, reliable: true };
      } catch (e) {}
    }

    const g = work.getContext('2d', { willReadFrequently: true });
    const scale = sw > 960 ? 960 / sw : 1;
    const cw = Math.round(sw * scale), ch = Math.round(sh * scale);
    work.width = cw; work.height = ch;

    const sc = await getZbar();
    if (sc) {
      for (const flt of ['none', 'contrast(2.5) brightness(1.05) grayscale(1)']) {
        g.save(); g.filter = flt; g.drawImage(source, 0, 0, cw, ch); g.restore();
        const syms = await window.zbarWasm.scanImageData(g.getImageData(0, 0, cw, ch), sc);
        const valid = syms.find(s => s.decode());
        if (valid) return { code: valid.decode(), reliable: true };
      }
      // Recorte central en resolución nativa 1080p: permite leer a 22–30 cm donde el lente del celular enfoca al instante sin verse borroso
      if (sw >= 1100) {
        const rx = Math.round(sw * 0.16), ry = Math.round(sh * 0.2), rw = Math.round(sw * 0.68), rh = Math.round(sh * 0.6);
        const tw = Math.min(960, rw), th = Math.round(rh * (tw / rw));
        work.width = tw; work.height = th;
        g.save(); g.filter = 'contrast(2.2) grayscale(1)'; g.drawImage(source, rx, ry, rw, rh, 0, 0, tw, th); g.restore();
        const syms2 = await window.zbarWasm.scanImageData(g.getImageData(0, 0, tw, th), sc);
        const valid2 = syms2.find(s => s.decode());
        if (valid2) return { code: valid2.decode(), reliable: true };
      }
    }

    if (useMl && window.decodeCurvedOrBlurryEan) {
      try {
        const ml = window.decodeCurvedOrBlurryEan(source);
        if (ml && ml.code) return { code: ml.code, reliable: false };
      } catch (e) {}
    }
    return null;
  }

  function mountPhoneScannerPage({ mode = 'lan', token = '', relayTopic = '', shopName = 'Vendify', demoProducts = [] } = {}) {
    const isLive = mode === 'lan' || mode === 'relay';
    const deviceName = /iPhone/i.test(navigator.userAgent) ? 'iPhone' : /iPad/i.test(navigator.userAgent) ? 'iPad' : /Android/i.test(navigator.userAgent) ? 'Celular Android' : 'Celular';
    document.title = `${shopName} · Lector Celular`;
    let vp = document.querySelector('meta[name="viewport"]');
    if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; document.head.appendChild(vp); }
    vp.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
    document.body.className = '';
    document.body.innerHTML = `
      <style>
        @font-face{font-family:Jakarta;font-weight:400 800;font-display:swap;src:url(vendor/jakarta.woff2) format('woff2')}
        *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
        html,body{margin:0;padding:0;width:100%;background:#0b1431;color:#f4f7ff;font-family:Jakarta,system-ui,-apple-system,sans-serif;min-height:100dvh}
        .m-app{width:100%;max-width:560px;min-height:100dvh;margin:0 auto;padding:max(12px,env(safe-area-inset-top)) 14px max(22px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}
        .m-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 2px}
        .m-brand{display:flex;align-items:center;gap:10px;min-width:0}
        .m-brand img{height:40px;width:auto;display:block}
        .m-shop{font-size:15px;font-weight:700;color:#b7c9ec;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .m-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:99px;font-size:13px;font-weight:700;background:#13254e;border:1px solid #253d73;color:#d6e4ff;white-space:nowrap}
        .m-pill .dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 8px #22c55e}
        .m-pill.off .dot{background:#f59e0b;box-shadow:none}
        .m-cam{position:relative;width:100%;height:40dvh;min-height:255px;max-height:390px;flex:0 0 auto;background:#060c1f;border-radius:20px;overflow:hidden;border:2px solid #243b70;box-shadow:0 12px 30px rgba(0,0,0,.38);transition:border-color .18s,box-shadow .18s}
        .m-cam.flash{border-color:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.32),0 12px 30px rgba(0,0,0,.4)}
        .m-cam video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;transition:transform .2s ease}
        .m-guide{position:absolute;inset:14% 9%;border:2.5px solid rgba(253,124,26,.9);border-radius:16px;box-shadow:0 0 0 999px rgba(6,12,31,.34);pointer-events:none;transition:transform .18s}
        .m-guide.pulse{transform:scale(.96);border-color:#4ade80}
        .m-guide::after{content:'';position:absolute;left:6%;right:6%;top:50%;height:2px;background:linear-gradient(90deg,transparent,#fd7c1a,transparent);box-shadow:0 0 10px #fd7c1a}
        .m-torch,.m-zoom{position:absolute;top:10px;background:rgba(11,20,49,.82);color:#fff;border:1px solid rgba(141,180,240,.35);border-radius:99px;padding:8px 13px;font:700 13px inherit;cursor:pointer;backdrop-filter:blur(6px);z-index:3}
        .m-torch{right:10px}
        .m-zoom{left:10px}
        .m-torch.on,.m-zoom.on{background:#fd7c1a;border-color:#fd7c1a;color:#fff}
        .m-focus-tip{position:absolute;bottom:8px;left:0;right:0;text-align:center;font-size:12px;font-weight:700;color:rgba(238,243,255,.88);text-shadow:0 1px 4px rgba(0,0,0,.85);pointer-events:none}
        .m-start{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;background:rgba(8,15,38,.88);z-index:4}
        .m-btn{border:0;border-radius:14px;padding:14px 18px;font:700 16px inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;color:#fff;background:#1a3166;border:1px solid #2c4a8c}
        .m-btn.pri{background:#fd7c1a;border-color:#fd7c1a;color:#fff;box-shadow:0 6px 18px rgba(253,124,26,.32)}
        .m-btn:active{transform:scale(.98)}
        .m-hit{background:#112046;border:1.5px solid #243b70;border-radius:16px;padding:14px 15px;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:74px}
        .m-hit.ok{background:linear-gradient(135deg,#0f2e28,#11244a);border-color:#22c55e}
        .m-hit-main{min-width:0;flex:1}
        .m-hit-lbl{font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#8db4f0}
        .m-hit.ok .m-hit-lbl{color:#4ade80}
        .m-hit-nm{font-size:18.5px;font-weight:800;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .m-hit-sub{font-size:14px;color:#b8caec;margin-top:2px}
        .m-again{background:#22c55e;color:#062214;border:0;border-radius:12px;padding:11px 14px;font:800 14.5px inherit;white-space:nowrap;cursor:pointer}
        .m-tools{display:grid;grid-template-columns:1fr;gap:10px}
        .m-manual{display:flex;gap:8px}
        .m-manual input{flex:1;min-width:0;background:#112046;border:1.5px solid #253d73;border-radius:14px;padding:13px 14px;color:#fff;font:600 16px inherit;outline:none}
        .m-manual input:focus{border-color:#fd7c1a}
        .m-photo-lbl{width:100%;position:relative;overflow:hidden}
        .m-photo-lbl input{position:absolute;inset:0;opacity:0;cursor:pointer}
        .m-hist{background:#0f1c3f;border:1px solid #1e3364;border-radius:15px;padding:12px 14px}
        .m-hist h4{margin:0 0 8px;font-size:12.5px;text-transform:uppercase;letter-spacing:.05em;color:#8db4f0}
        .m-hlist{display:flex;flex-direction:column;gap:6px;font-size:14px}
        .m-hrow{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid rgba(141,180,240,.12)}
        .m-hrow:first-child{border-top:0;padding-top:2px}
        .m-note{font-size:13px;color:#93aad6;text-align:center;line-height:1.4;padding:2px 6px}
      </style>
      <div class="m-app">
        <div class="m-top">
          <div class="m-brand"><img src="assets/logo.png" alt="Vendify"><span class="m-shop" id="mShop">${esc(shopName)}</span></div>
          <div class="m-pill" id="mPill"><span class="dot"></span><span id="mPillTxt">${isLive ? 'Conectado a Caja' : 'Vista previa Demo'}</span></div>
        </div>

        <div class="m-cam" id="mCamBox">
          <video id="mVid" autoplay muted playsinline></video>
          <div class="m-guide" id="mGuide"></div>
          <button type="button" class="m-zoom" id="mZoom">🔍 1.8× Nitidez</button>
          <button type="button" class="m-torch" id="mTorch" style="display:none"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><path d="M13 2.5 5.5 13h5.8L10.5 21.5 18.5 11h-5.8z"/></svg>Luz</button>
          <div class="m-focus-tip">Alejá 20–25 cm para foco instantáneo · Tocá para enfocar</div>
          <div class="m-start" id="mOverlay" style="display:none">
            <div style="font-weight:700;font-size:15px" id="mOvMsg">Tocá para activar la cámara trasera</div>
            <button type="button" class="m-btn pri" id="mRetryCam">Activar cámara</button>
          </div>
        </div>

        <div class="m-hit" id="mHit">
          <div class="m-hit-main">
            <div class="m-hit-lbl" id="mHitLbl">${isLive ? 'Listo para escanear' : 'Modo prueba en celular'}</div>
            <div class="m-hit-nm" id="mHitNm">Apuntá al código de barras</div>
            <div class="m-hit-sub" id="mHitSub">${isLive ? 'Cada lectura se suma al instante en la PC' : 'En Windows envía cada código directo a tu PC'}</div>
          </div>
          <button type="button" class="m-again" id="mAgain" style="display:none">+1 unidad</button>
        </div>

        <div class="m-tools">
          <form class="m-manual" id="mForm">
            <input id="mInp" inputmode="numeric" autocomplete="off" placeholder="O escribí el código manual…">
            <button class="m-btn pri" type="submit">Enviar</button>
          </form>
          <label class="m-btn m-photo-lbl">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></svg>
            Escanear sacando una foto
            <input type="file" id="mFile" accept="image/*" capture="environment">
          </label>
        </div>

        <div class="m-hist">
          <h4>Últimos escaneos (<span id="mCnt">0</span>)</h4>
          <div class="m-hlist" id="mHist"><div style="color:#7e96c4">Todavía no escaneaste productos en esta sesión.</div></div>
        </div>

        ${mode === 'demo' ? '<div class="m-note">Estás probando el lector móvil desde la Demo web. En Vendify instalado en Windows, cada código leído acá cae automáticamente en el ticket de tu computadora usando el Wi-Fi del local.</div>' : ''}
      </div>
    `;

    document.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    document.addEventListener('click', unlockAudio, { once: true });

    const vid = document.getElementById('mVid');
    const camBox = document.getElementById('mCamBox');
    const overlay = document.getElementById('mOverlay');
    const ovMsg = document.getElementById('mOvMsg');
    const torchBtn = document.getElementById('mTorch');
    const pill = document.getElementById('mPill');
    const pillTxt = document.getElementById('mPillTxt');
    const hitBox = document.getElementById('mHit');
    const hitLbl = document.getElementById('mHitLbl');
    const hitNm = document.getElementById('mHitNm');
    const hitSub = document.getElementById('mHitSub');
    const againBtn = document.getElementById('mAgain');
    const histEl = document.getElementById('mHist');
    const cntEl = document.getElementById('mCnt');
    const work = document.createElement('canvas');

    let stream = null, torchOn = false, totalSent = 0;
    let lastCode = '', lastAt = 0, lockedCode = '', missFrames = 0, pendingCode = '', pendingAt = 0, pass = 0, sending = false;
    const history = [];

    function renderHist() {
      cntEl.textContent = String(totalSent);
      histEl.innerHTML = history.map(h =>
        `<div class="m-hrow"><span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.title)}</span><span style="color:#8db4f0;white-space:nowrap">${esc(h.right)}</span></div>`
      ).join('');
    }

    async function sendBarcode(code, { force = false } = {}) {
      const clean = String(code || '').trim();
      if (!clean || sending) return;
      const now = Date.now();
      // Nunca volver a leer el mismo código mientras siga frente a la cámara (salvo tocando +1 unidad)
      if (!force && clean === lockedCode) return;
      if (!force && now - lastAt < 1400) return;
      lastCode = clean; lastAt = now; lockedCode = clean; missFrames = 0;
      sending = true;

      mobileBeep(1040, 0.085);
      try { navigator.vibrate && navigator.vibrate(45); } catch (e) {}
      camBox.classList.add('flash');
      setTimeout(() => camBox.classList.remove('flash'), 260);

      try {
        let prod = null;
        if (mode === 'lan') {
          const r = await fetch('/api/scan?t=' + encodeURIComponent(token), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Vendify-Token': token },
            body: JSON.stringify({ code: clean }),
          });
          if (!r.ok) throw new Error('Conexión perdida con la PC');
          const data = await r.json();
          prod = data.product || null;
          pill.classList.remove('off');
          pillTxt.textContent = 'Conectado a Caja';
        } else if (mode === 'relay' && relayTopic) {
          const r = await fetch('https://ntfy.sh/' + encodeURIComponent(relayTopic), {
            method: 'POST',
            body: JSON.stringify({ type: 'scan', code: clean, device: deviceName }),
          });
          if (!r.ok) throw new Error(r.status === 429 ? 'Límite diario alcanzado' : 'Sin conexión con la PC');
          prod = demoProducts.find(p => p.code === clean) || null;
          pill.classList.remove('off');
          pillTxt.textContent = 'Conectado a Caja';
        } else {
          prod = demoProducts.find(p => p.code === clean) || null;
          try { new BroadcastChannel('vendify-demo-phone').postMessage({ type: 'scan', code: clean }); } catch (e) {}
        }

        totalSent++;
        hitBox.classList.add('ok');
        hitLbl.textContent = isLive ? '✔ Enviado a la Caja' : '✔ Código leído con éxito';
        hitNm.textContent = prod ? prod.name : 'Código ' + clean;
        hitSub.textContent = prod
          ? (prod.askPrice ? 'Monto libre' : money(prod.price)) + ' · ' + clean
          : (isLive ? 'Enviado a la PC para sumar o cargar' : 'Leído perfectamente por la cámara');
        againBtn.style.display = 'inline-block';
        againBtn.onclick = () => sendBarcode(clean, { force: true });

        const time = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        history.unshift({ title: prod ? prod.name : clean, right: (prod && !prod.askPrice ? money(prod.price) + ' · ' : '') + time });
        if (history.length > 6) history.pop();
        renderHist();
      } catch (err) {
        mobileBeep(240, 0.22);
        pill.classList.add('off');
        pillTxt.textContent = 'Sin conexión';
        hitBox.classList.remove('ok');
        hitLbl.textContent = '⚠ No se pudo enviar';
        hitNm.textContent = err.message || 'Error de red local';
        hitSub.textContent = 'Verificá que el celular siga en el mismo Wi-Fi que la PC.';
      } finally {
        sending = false;
      }
    }

    const zoomBtn = document.getElementById('mZoom');
    const guideEl = document.getElementById('mGuide');
    let zoomed = false, activeTrack = null, hwZoomRange = null;

    async function applyZoom(on) {
      zoomed = on;
      zoomBtn.classList.toggle('on', zoomed);
      zoomBtn.textContent = zoomed ? '🔍 1.8× Activo' : '🔍 1.8× Nitidez';
      if (activeTrack && hwZoomRange) {
        const target = zoomed ? Math.min(hwZoomRange.max, Math.max(hwZoomRange.min, 1.8)) : Math.max(hwZoomRange.min, 1);
        try { await activeTrack.applyConstraints({ advanced: [{ zoom: target }] }); vid.style.transform = ''; return; } catch (e) {}
      }
      vid.style.transform = zoomed ? 'scale(1.65)' : '';
    }
    zoomBtn.addEventListener('click', e => { e.stopPropagation(); applyZoom(!zoomed); });

    vid.addEventListener('click', async () => {
      guideEl.classList.add('pulse');
      setTimeout(() => guideEl.classList.remove('pulse'), 240);
      if (!activeTrack) return;
      try {
        const caps = activeTrack.getCapabilities && activeTrack.getCapabilities();
        if (caps && caps.focusMode) {
          if (caps.focusMode.includes('single-shot')) await activeTrack.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] }).catch(() => {});
          if (caps.focusMode.includes('continuous')) await activeTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
      } catch (e) {}
    });

    let startingCam = false, wakeLock = null, lastVidTime = -1, stallTicks = 0;

    async function requestWakeLock() {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) {
          wakeLock = await navigator.wakeLock.request('screen');
          wakeLock.addEventListener('release', () => { wakeLock = null; });
        }
      } catch (e) {}
    }
    document.addEventListener('touchstart', requestWakeLock, { passive: true });
    document.addEventListener('click', requestWakeLock, { passive: true });

    async function startCamera() {
      if (startingCam) return;
      startingCam = true;
      overlay.style.display = 'none';
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Usá el botón «Escanear sacando una foto» abajo');
        }
        if (stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (e) {} stream = null; }
        vid.srcObject = null;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, focusMode: 'continuous' },
          audio: false,
        });
        vid.srcObject = stream;
        const track = stream.getVideoTracks()[0];
        activeTrack = track;
        hwZoomRange = null;
        track.addEventListener('ended', () => {
          if (document.visibilityState === 'visible') setTimeout(ensureCameraAlive, 250);
        });
        try {
          const caps = track.getCapabilities && track.getCapabilities();
          if (caps && caps.focusMode && caps.focusMode.includes('continuous')) {
            await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
          }
          if (caps && caps.zoom && caps.zoom.max > 1.2) {
            hwZoomRange = { min: caps.zoom.min || 1, max: caps.zoom.max };
          }
          if (caps && caps.torch) {
            torchBtn.style.display = 'block';
            torchBtn.onclick = async e => {
              e.stopPropagation();
              torchOn = !torchOn;
              torchBtn.classList.toggle('on', torchOn);
              try { await track.applyConstraints({ advanced: [{ torch: torchOn }] }); } catch (e2) {}
            };
          }
        } catch (e) {}
        if (zoomed) applyZoom(true);
        await vid.play();
        lastVidTime = vid.currentTime;
        stallTicks = 0;
        requestWakeLock();
      } catch (err) {
        overlay.style.display = 'flex';
        ovMsg.textContent = 'La cámara entró en reposo. Tocá abajo para reactivarla al instante.';
      } finally {
        startingCam = false;
      }
    }

    function ensureCameraAlive() {
      if (document.visibilityState !== 'visible' || startingCam) return;
      requestWakeLock();
      const deadTrack = !activeTrack || activeTrack.readyState !== 'live' || !stream || !stream.active;
      if (deadTrack) { startCamera(); return; }
      if (vid.paused || vid.ended) {
        vid.play().catch(() => startCamera());
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') setTimeout(ensureCameraAlive, 200);
    });
    window.addEventListener('pageshow', () => setTimeout(ensureCameraAlive, 200));
    window.addEventListener('focus', () => setTimeout(ensureCameraAlive, 200));

    document.getElementById('mRetryCam').addEventListener('click', startCamera);

    let streak = 0;
    function isLikelyBlurGhost(code, prev, elapsed) {
      if (!prev || code === prev || elapsed > 4500 || code.length !== prev.length || code.length < 8) return false;
      let eq = 0;
      for (let i = 0; i < code.length; i++) if (code[i] === prev[i]) eq++;
      return (eq / code.length) >= 0.5;
    }

    async function scanLoop() {
      try {
        // Watchdog anti-pantalla negra: si la cámara se congeló tras bloquear/dejar quieto el celu, la revive sola
        if (document.visibilityState === 'visible' && !startingCam && overlay.style.display === 'none') {
          const dead = !activeTrack || activeTrack.readyState !== 'live' || vid.ended;
          if (dead) {
            startCamera();
          } else if (vid.paused) {
            vid.play().catch(() => startCamera());
          } else if (vid.readyState >= 2) {
            if (vid.currentTime === lastVidTime) {
              if (++stallTicks >= 32) { stallTicks = 0; startCamera(); }
            } else {
              lastVidTime = vid.currentTime;
              stallTicks = 0;
            }
          }
        }

        if (vid.readyState >= 2 && !sending && Date.now() - lastAt >= 1300) {
          const p = pass++;
          const hit = await decodeSource(vid, work, p % 2 === 1);
          if (hit && hit.code) {
            missFrames = 0;
            const t = Date.now();
            if (hit.code === pendingCode && t - pendingAt < 1400) streak++;
            else streak = 1;
            pendingCode = hit.code; pendingAt = t;

            const is1dNumeric = /^\d{8,14}$/.test(hit.code);
            const ghost = isLikelyBlurGhost(hit.code, lastCode, t - lastAt);
            const needed = ghost ? 6 : (!is1dNumeric && hit.reliable ? 1 : (hit.reliable ? 2 : 3));

            if (streak >= needed) {
              pendingCode = ''; streak = 0;
              await sendBarcode(hit.code);
            }
          } else {
            if (Date.now() - pendingAt > 450) streak = 0;
            if (lockedCode) {
              missFrames++;
              if (missFrames >= 10) { lockedCode = ''; missFrames = 0; }
            }
          }
        }
      } catch (e) {}
      setTimeout(scanLoop, 95);
    }

    document.getElementById('mForm').addEventListener('submit', e => {
      e.preventDefault();
      const inp = document.getElementById('mInp');
      const v = inp.value.trim();
      if (v) { sendBarcode(v, { force: true }); inp.value = ''; }
    });

    document.getElementById('mFile').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const hit = await decodeSource(img, work, true);
        if (hit && hit.code) await sendBarcode(hit.code, { force: true });
        else {
          mobileBeep(240, 0.2);
          hitBox.classList.remove('ok');
          hitLbl.textContent = 'No se detectó el código en la foto';
          hitNm.textContent = 'Intentá a 15–20 cm con buena luz';
          hitSub.textContent = 'O ingresalo manualmente abajo.';
        }
      } catch (err) {} finally {
        URL.revokeObjectURL(url);
        e.target.value = '';
      }
    });

    if (mode === 'lan') {
      const ping = async () => {
        try {
          const r = await fetch('/api/ping?t=' + encodeURIComponent(token), {
            method: 'POST',
            headers: { 'X-Vendify-Token': token },
          });
          if (!r.ok) throw new Error();
          const d = await r.json();
          if (d.shopName) document.getElementById('mShop').textContent = d.shopName;
          pill.classList.remove('off');
          pillTxt.textContent = 'Conectado a Caja';
        } catch (e) {
          pill.classList.add('off');
          pillTxt.textContent = 'Reconectando…';
        }
      };
      ping();
      setInterval(ping, 8000);
    } else if (mode === 'relay' && relayTopic) {
      fetch('https://ntfy.sh/' + encodeURIComponent(relayTopic), {
        method: 'POST',
        body: JSON.stringify({ type: 'connected', device: deviceName }),
      }).catch(() => {});
    }

    startCamera().then(scanLoop);
  }

  window.mountPhoneScannerPage = mountPhoneScannerPage;
})();
