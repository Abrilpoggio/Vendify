'use strict';
/* ===== Decodificador ML 1D para EAN-8 / EAN-13 curvos o fuera de foco (webcam fija / contraluz) ===== */
(function () {
  const L_ODD  = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const L_EVEN = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R_CODE = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  const PARITY13 = ['OOOOOO', 'OOEOEE', 'OOEEOE', 'OOEEEO', 'OEOOEE', 'OEEOOE', 'OEEEOO', 'OEOEOE', 'OEOEEO', 'OEEOEO'];

  function buildTemplates(codes, sigma) {
    return codes.map(bits => {
      const pts = new Float32Array(14);
      let sum = 0, ones = 0;
      for (let m = 0; m < 7; m++) if (bits.charCodeAt(m) === 49) ones++;
      for (let k = 0; k < 14; k++) {
        const pos = 0.35 + k * (6.3 / 13);
        let acc = 0, wsum = 0;
        for (let m = 0; m < 7; m++) {
          const b = bits.charCodeAt(m) - 48;
          for (const sub of [0.2, 0.5, 0.8]) {
            const d = (m + sub) - pos;
            const w = Math.exp(-0.5 * (d / sigma) * (d / sigma));
            acc += b * w; wsum += w;
          }
        }
        pts[k] = acc / wsum; sum += pts[k];
      }
      const mean = sum / 14;
      let sq = 0;
      for (let k = 0; k < 14; k++) { pts[k] -= mean; sq += pts[k] * pts[k]; }
      const norm = Math.sqrt(sq) || 1;
      for (let k = 0; k < 14; k++) pts[k] /= norm;
      pts.inkFrac = ones / 7;
      return pts;
    });
  }

  const TPL_LO = buildTemplates(L_ODD, 0.48);
  const TPL_LE = buildTemplates(L_EVEN, 0.48);
  const TPL_R  = buildTemplates(R_CODE, 0.48);
  const BENDS  = [0, 4, -4, 7.5, -7.5, 11, -11];

  function sample(arr, x) {
    const n = arr.length;
    if (x <= 0) return arr[0];
    if (x >= n - 1) return arr[n - 1];
    const i = x | 0, t = x - i;
    return arr[i] * (1 - t) + arr[i + 1] * t;
  }

  function mapMod(m, invTot, x0, w, bend4) {
    const u = m * invTot;
    return x0 + w * u + bend4 * u * (1 - u);
  }

  function blur1d(arr, r) {
    const n = arr.length, out = new Float32Array(n);
    const pref = new Float64Array(n + 1);
    let acc = 0;
    for (let i = 0; i < n; i++) { acc += arr[i]; pref[i + 1] = acc; }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - r), b = Math.min(n - 1, i + r);
      out[i] = (pref[b + 1] - pref[a]) / (b - a + 1);
    }
    return out;
  }

  function matchSlot(sig, x0, w, bend4, invTot, mStart, tpls, obsBuf, lvlW, invSpan) {
    let sum = 0;
    for (let k = 0; k < 14; k++) {
      const u = (mStart + 0.35 + k * (6.3 / 13)) * invTot;
      const v = sample(sig, x0 + w * u + bend4 * u * (1 - u));
      obsBuf[k] = v; sum += v;
    }
    const mean = sum / 14;
    let sq = 0;
    for (let k = 0; k < 14; k++) { obsBuf[k] -= mean; sq += obsBuf[k] * obsBuf[k]; }
    const norm = Math.sqrt(sq);
    if (norm < 10) return { d: -1, c: -1 };
    const invN = 1 / norm;
    for (let k = 0; k < 14; k++) obsBuf[k] *= invN;
    const hasCal = invSpan > 0;
    const obsFrac = hasCal ? Math.max(0, Math.min(1, (mean - lvlW) * invSpan)) : 0.5;
    let bestD = 0, bestC = -2;
    for (let d = 0; d < 10; d++) {
      const tv = tpls[d];
      let c = 0;
      for (let k = 0; k < 14; k++) c += obsBuf[k] * tv[k];
      if (hasCal) c -= 0.28 * Math.abs(obsFrac - tv.inkFrac);
      if (c > bestC) { bestC = c; bestD = d; }
    }
    return { d: bestD, c: bestC };
  }

  function extractSpansAtThr(env, n, margin, thr, out) {
    const raw = [];
    let inSpan = false, s0 = 0;
    for (let i = margin; i < n - margin; i++) {
      if (env[i] >= thr && !inSpan) { inSpan = true; s0 = i; }
      else if ((env[i] < thr || i === n - margin - 1) && inSpan) {
        inSpan = false;
        raw.push([s0, i]);
      }
    }
    const merged = [];
    for (const sp of raw) {
      if (merged.length && sp[0] - merged[merged.length - 1][1] <= 22) {
        merged[merged.length - 1][1] = sp[1];
      } else {
        merged.push([sp[0], sp[1]]);
      }
    }
    for (const [a, b] of merged) {
      if ((b - a) >= 75 && (b - a) <= n * 0.94) {
        if (!out.some(([oa, ob]) => Math.abs(oa - a) <= 8 && Math.abs(ob - b) <= 8)) out.push([a, b]);
      }
    }
  }

  function findBarcodeSpans(rawCols) {
    const n = rawCols.length;
    if (n < 120) return { sig: rawCols, spans: [] };
    const margin = 12;
    const b2 = blur1d(rawCols, 2), b14 = blur1d(rawCols, 14);
    const sig = new Float32Array(n);
    const grad = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      sig[i] = (b14[i] - rawCols[i]) + 1.4 * (b2[i] - rawCols[i]);
      if (i >= margin && i < n - margin) grad[i] = Math.abs(rawCols[i + 2] - rawCols[i - 2]);
    }
    const env = blur1d(grad, 18);
    let maxEnv = 0;
    for (let i = margin; i < n - margin; i++) if (env[i] > maxEnv) maxEnv = env[i];
    if (maxEnv < 4.5) return { sig, spans: [] };
    const spans = [];
    extractSpansAtThr(env, n, margin, maxEnv * 0.40, spans);
    // Si hay una ventana o borde muy brillante al costado (maxEnv alto), extraer también códigos en sombra/contraluz
    if (maxEnv > 14) extractSpansAtThr(env, n, margin, 5.5, spans);
    return { sig, spans };
  }

  function tryDecodeProfile(len, pre) {
    const { sig, spans } = pre;
    if (!spans.length) return null;
    const obsBuf = new Float32Array(14);
    const digs8 = new Array(8), digs13 = new Array(13), par = new Array(6);
    const inv67 = 1 / 67, inv95 = 1 / 95;
    let bestHit = null;

    for (const [s0, s1] of spans) {
      for (let x0 = Math.max(6, s0 - 13); x0 <= s0 + 13; x0 += 1) {
        for (let x1 = Math.max(x0 + 88, s1 - 13); x1 <= Math.min(len - 6, s1 + 13); x1 += 1) {
          const w = x1 - x0;
          if (w < 88 || w > 390) continue;
          for (let bi = 0; bi < 7; bi++) {
            const bend4 = BENDS[bi] * 4;
            if (w >= 88 && w <= 285) {
              const bA = sample(sig, mapMod(0.5, inv67, x0, w, bend4)), wA = sample(sig, mapMod(1.5, inv67, x0, w, bend4)), bB = sample(sig, mapMod(2.5, inv67, x0, w, bend4));
              const g1 = bA - wA + bB;
              if (g1 >= 6) {
                const bC = sample(sig, mapMod(64.5, inv67, x0, w, bend4)), wC = sample(sig, mapMod(65.5, inv67, x0, w, bend4)), bD = sample(sig, mapMod(66.5, inv67, x0, w, bend4));
                const g3 = bC - wC + bD;
                if (g3 >= 6) {
                  const g2 = sample(sig, mapMod(32.5, inv67, x0, w, bend4)) - sample(sig, mapMod(33.5, inv67, x0, w, bend4)) + sample(sig, mapMod(34.5, inv67, x0, w, bend4));
                  if (g1 + g2 + g3 >= 35) {
                    const lvlB = (bA + bB + bC + bD) * 0.25, lvlW = (wA + wC) * 0.5;
                    const invSpan = (lvlB - lvlW) > 8 ? 1 / (lvlB - lvlW) : 0;
                    let sc = 0, minC = 1, ok = true;
                    for (let sl = 0; sl < 8; sl++) {
                      const ms = sl < 4 ? 3 + sl * 7 : 36 + (sl - 4) * 7;
                      const r = matchSlot(sig, x0, w, bend4, inv67, ms, sl < 4 ? TPL_LO : TPL_R, obsBuf, lvlW, invSpan);
                      if (r.c < 0.63) { ok = false; break; }
                      digs8[sl] = r.d; sc += r.c; if (r.c < minC) minC = r.c;
                    }
                    if (ok && minC >= 0.64) {
                      const avg = sc / 8;
                      const chk = (10 - ((3 * (digs8[0] + digs8[2] + digs8[4] + digs8[6]) + digs8[1] + digs8[3] + digs8[5]) % 10)) % 10;
                      if (chk === digs8[7] && avg >= 0.785 && (!bestHit || avg > bestHit.score)) {
                        bestHit = { code: digs8.join(''), format: 'EAN-8', score: avg, minC };
                      }
                    }
                  }
                }
              }
            }
            if (w >= 130 && w <= 390) {
              const bA = sample(sig, mapMod(0.5, inv95, x0, w, bend4)), wA = sample(sig, mapMod(1.5, inv95, x0, w, bend4)), bB = sample(sig, mapMod(2.5, inv95, x0, w, bend4));
              const g1 = bA - wA + bB;
              if (g1 >= 6) {
                const bC = sample(sig, mapMod(92.5, inv95, x0, w, bend4)), wC = sample(sig, mapMod(93.5, inv95, x0, w, bend4)), bD = sample(sig, mapMod(94.5, inv95, x0, w, bend4));
                const g3 = bC - wC + bD;
                if (g3 >= 6) {
                  const g2 = sample(sig, mapMod(46.5, inv95, x0, w, bend4)) - sample(sig, mapMod(47.5, inv95, x0, w, bend4)) + sample(sig, mapMod(48.5, inv95, x0, w, bend4));
                  if (g1 + g2 + g3 >= 35) {
                    const lvlB = (bA + bB + bC + bD) * 0.25, lvlW = (wA + wC) * 0.5;
                    const invSpan = (lvlB - lvlW) > 8 ? 1 / (lvlB - lvlW) : 0;
                    let sc = 0, minC = 1, parMarginSum = 0, ok = true;
                    for (let sl = 0; sl < 6; sl++) {
                      const ms = 3 + sl * 7;
                      const ro = matchSlot(sig, x0, w, bend4, inv95, ms, TPL_LO, obsBuf, lvlW, invSpan);
                      const re = matchSlot(sig, x0, w, bend4, inv95, ms, TPL_LE, obsBuf, lvlW, invSpan);
                      const pick = ro.c >= re.c ? ro : re;
                      if (pick.c < 0.66) { ok = false; break; }
                      parMarginSum += Math.abs(ro.c - re.c);
                      digs13[sl + 1] = pick.d; par[sl] = ro.c >= re.c ? 'O' : 'E'; sc += pick.c;
                      if (pick.c < minC) minC = pick.c;
                    }
                    if (ok && parMarginSum < 0.24) ok = false;
                    if (ok) {
                      const first = PARITY13.indexOf(par.join(''));
                      if (first < 0) ok = false; else digs13[0] = first;
                    }
                    if (ok) {
                      for (let sl = 0; sl < 6; sl++) {
                        const r = matchSlot(sig, x0, w, bend4, inv95, 50 + sl * 7, TPL_R, obsBuf, lvlW, invSpan);
                        if (r.c < 0.66) { ok = false; break; }
                        digs13[sl + 7] = r.d; sc += r.c;
                        if (r.c < minC) minC = r.c;
                      }
                    }
                    if (ok && minC >= 0.67) {
                      const avg = sc / 12;
                      let sOdd = 0, sEven = 0;
                      for (let i = 0; i < 12; i++) { if (i % 2 === 0) sOdd += digs13[i]; else sEven += digs13[i]; }
                      const chk = (10 - ((sOdd + 3 * sEven) % 10)) % 10;
                      if (chk === digs13[12] && avg >= 0.81 && (!bestHit || avg > bestHit.score)) {
                        bestHit = { code: digs13.join(''), format: 'EAN-13', score: avg, minC };
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    return bestHit;
  }

  function evalLineBothDirs(cols, tally) {
    const pre = findBarcodeSpans(cols);
    if (!pre.spans.length) return;
    const n = cols.length;
    const r1 = tryDecodeProfile(n, pre);
    if (r1) recordHit(tally, r1);
    const revSig = new Float32Array(n);
    for (let x = 0; x < n; x++) revSig[x] = pre.sig[n - 1 - x];
    const revSpans = pre.spans.map(([a, b]) => [n - 1 - b, n - 1 - a]);
    const r2 = tryDecodeProfile(n, { sig: revSig, spans: revSpans });
    if (r2) recordHit(tally, r2);
  }

  function recordHit(tally, hit) {
    let e = tally.get(hit.code);
    if (!e) {
      e = { code: hit.code, format: hit.format, score: hit.score, minC: hit.minC, count: 1 };
      tally.set(hit.code, e);
    } else {
      e.count++;
      if (hit.score > e.score) { e.score = hit.score; e.minC = hit.minC; }
    }
    e.rank = e.score + Math.min(4, e.count - 1) * 0.015;
  }

  let sharedCanvas = null;
  function decodeCurvedOrBlurryEan(source) {
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return null;

    const c = sharedCanvas || (sharedCanvas = document.createElement('canvas'));
    const cw = sw * 0.86, ch = sh * 0.86;
    const gw = Math.min(640, Math.round(cw));
    const gh = Math.max(120, Math.round(ch * (gw / cw)));
    c.width = gw; c.height = gh;
    const g = c.getContext('2d', { willReadFrequently: true });

    // Franjas verticales solapadas (sin huecos ciegos entre texto superior y dígitos inferiores)
    const bh = Math.max(14, Math.round(gh * 0.048));
    const yStart = Math.round(gh * 0.08);
    const yEnd = gh - bh - Math.round(gh * 0.06);
    const yStep = Math.max(10, Math.round(gh * 0.038));
    const colPref = new Float32Array((gh + 1) * gw);
    const tally = new Map();

    for (const ang of [0, -0.06, 0.06, -0.12, 0.12]) {
      g.save();
      g.fillStyle = '#808080';
      g.fillRect(0, 0, gw, gh);
      g.translate(gw / 2, gh / 2);
      if (ang) g.rotate(-ang);
      g.drawImage(source, sw * 0.07, sh * 0.07, cw, ch, -gw / 2, -gh / 2, gw, gh);
      g.restore();

      const id = g.getImageData(0, 0, gw, gh).data;
      colPref.fill(0, 0, gw);
      for (let y = 0; y < gh; y++) {
        const pPrev = y * gw, pCur = (y + 1) * gw, rowOff = y * gw * 4;
        for (let x = 0; x < gw; x++) {
          const q = rowOff + x * 4;
          colPref[pCur + x] = colPref[pPrev + x] + (0.299 * id[q] + 0.587 * id[q + 1] + 0.114 * id[q + 2]);
        }
      }

      const cols = new Float32Array(gw);
      const hw = gw >> 1;
      const half = hw >= 180 ? new Float32Array(hw) : null;

      for (let by = yStart; by <= yEnd; by += yStep) {
        const yMax = Math.min(gh, by + bh);
        const cnt = yMax - by;
        if (cnt < 8) continue;
        const invCnt = 1 / cnt;
        const pA = by * gw, pB = yMax * gw;
        for (let x = 0; x < gw; x++) cols[x] = (colPref[pB + x] - colPref[pA + x]) * invCnt;

        evalLineBothDirs(cols, tally);
        if (half) {
          for (let x = 0; x < hw; x++) half[x] = (cols[x * 2] + cols[x * 2 + 1]) * 0.5;
          evalLineBothDirs(half, tally);
        }
      }
      for (const e of tally.values()) {
        if (e.count >= 3 && e.score >= 0.855) return { code: e.code, format: e.format, score: e.rank, minC: e.minC };
      }
    }

    let best = null;
    for (const e of tally.values()) {
      const minBands = e.format === 'EAN-13' ? 3 : 2;
      if (e.count < minBands) continue;
      if (!best || e.rank > best.rank) best = e;
    }
    return best ? { code: best.code, format: best.format, score: best.rank, minC: best.minC } : null;
  }

  window.decodeCurvedOrBlurryEan = decodeCurvedOrBlurryEan;
})();
