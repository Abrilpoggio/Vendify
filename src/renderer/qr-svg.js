'use strict';
/* ===== Generador QR SVG minimalista 100% offline (ISO/IEC 18004, Modo Byte, Nivel L, Versiones 1–6) ===== */
(function () {
  // [version, size, dataCodewords, ecPerBlock, numBlocks, alignCenters]
  const VERSIONS = [
    [1, 21, 19,  7,  1, []],
    [2, 25, 34, 10,  1, [6, 18]],
    [3, 29, 55, 15,  1, [6, 22]],
    [4, 33, 80, 20,  1, [6, 26]],
    [5, 37, 108, 26, 1, [6, 30]],
    [6, 41, 136, 18, 2, [6, 34]],
  ];

  // GF(256) con polinomio primitivo 0x11d
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = EXP[i + 255] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function rsEncode(data, ecLen) {
    let gen = new Uint8Array([1]);
    for (let i = 0; i < ecLen; i++) {
      const next = new Uint8Array(gen.length + 1);
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= gfMul(gen[j], EXP[i]);
      }
      gen = next;
    }
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
      rem[ecLen - 1] = gfMul(gen[ecLen], factor);
    }
    return rem;
  }

  function formatBits(eclBits, mask) {
    const data = (eclBits << 3) | mask;
    let rem = data << 10;
    for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
    return ((data << 10) | rem) ^ 0x5412;
  }

  function makeQrSvg(text, { margin = 3, dark = '#13254e', light = '#ffffff' } = {}) {
    const bytes = new TextEncoder().encode(String(text));
    const spec = VERSIONS.find(v => bytes.length + 2 <= v[2]);
    if (!spec) throw new Error('Texto demasiado largo para QR local');
    const [, size, dataCap, ecLen, numBlocks, align] = spec;

    // Armar bitstream: modo Byte (0100) + longitud (8 bits en v1..9) + bytes + terminador + relleno 0xEC/0x11
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const maxBits = dataCap * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    while (bits.length & 7) bits.push(0);
    const dataCw = new Uint8Array(dataCap);
    for (let i = 0; i < bits.length >> 3; i++) {
      let v = 0;
      for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
      dataCw[i] = v;
    }
    for (let i = bits.length >> 3, p = 0; i < dataCap; i++, p ^= 1) dataCw[i] = p ? 0x11 : 0xec;

    // Bloques + Reed-Solomon + entrelazado
    const blockLen = dataCap / numBlocks;
    const dBlocks = [], eBlocks = [];
    for (let b = 0; b < numBlocks; b++) {
      const slice = dataCw.subarray(b * blockLen, (b + 1) * blockLen);
      dBlocks.push(slice);
      eBlocks.push(rsEncode(slice, ecLen));
    }
    const allCw = [];
    for (let i = 0; i < blockLen; i++) for (let b = 0; b < numBlocks; b++) allCw.push(dBlocks[b][i]);
    for (let i = 0; i < ecLen; i++) for (let b = 0; b < numBlocks; b++) allCw.push(eBlocks[b][i]);

    const stream = [];
    for (const cw of allCw) for (let i = 7; i >= 0; i--) stream.push((cw >> i) & 1);

    // Matriz base y máscara de módulos de función
    const base = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    const setF = (r, c, v) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      base[r][c] = v ? 1 : 0;
      isFunc[r][c] = 1;
    };
    const placeFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setF(r0 + dr, c0 + dc, on);
        }
      }
    };
    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setF(6, i, i % 2 === 0);
      setF(i, 6, i % 2 === 0);
    }
    for (const ar of align) {
      for (const ac of align) {
        if (isFunc[ar][ac]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setF(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }
    // Reservar áreas de formato + módulo oscuro fijo
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) isFunc[8][i] = 1;
      if (!isFunc[i][8]) isFunc[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }
    setF(size - 8, 8, 1);

    // Colocar bits en zigzag
    let bi = 0, upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[r][c]) {
            base[r][c] = bi < stream.length ? stream[bi++] : 0;
          }
        }
      }
      upward = !upward;
    }

    const maskFn = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (((r >> 1) + ((c / 3) | 0)) % 2) === 0,
      (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
      (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
      (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0,
    ];

    function writeFormat(grid, mask) {
      const fb = formatBits(0b01, mask); // 01 = Nivel L
      const bit = i => (fb >> i) & 1;
      for (let i = 0; i <= 5; i++) grid[8][i] = bit(14 - i);
      grid[8][7] = bit(8);
      grid[8][8] = bit(7);
      grid[7][8] = bit(6);
      for (let i = 9; i < 15; i++) grid[14 - i][8] = bit(14 - i);
      for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = bit(i);
      for (let i = 0; i < 7; i++) grid[size - 7 + i][8] = bit(14 - i);
      grid[size - 8][8] = 1;
    }

    function penalty(g) {
      let p = 0, darkCnt = 0;
      for (let r = 0; r < size; r++) {
        let runR = 1, runC = 1;
        for (let c = 0; c < size; c++) {
          if (g[r][c]) darkCnt++;
          if (c > 0) {
            if (g[r][c] === g[r][c - 1]) { if (++runR === 5) p += 3; else if (runR > 5) p++; } else runR = 1;
            if (g[c][r] === g[c - 1][r]) { if (++runC === 5) p += 3; else if (runC > 5) p++; } else runC = 1;
          }
          if (r < size - 1 && c < size - 1 && g[r][c] === g[r][c + 1] && g[r][c] === g[r + 1][c] && g[r][c] === g[r + 1][c + 1]) p += 3;
        }
      }
      p += Math.abs(Math.round((darkCnt * 100) / (size * size) - 50) / 5 | 0) * 10;
      return p;
    }

    let bestGrid = null, bestP = Infinity;
    for (let m = 0; m < 8; m++) {
      const g = base.map(row => new Uint8Array(row));
      const fn = maskFn[m];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && fn(r, c)) g[r][c] ^= 1;
        }
      }
      writeFormat(g, m);
      const pen = penalty(g);
      if (pen < bestP) { bestP = pen; bestGrid = g; }
    }

    const tot = size + margin * 2;
    let d = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (bestGrid[r][c]) d += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
    return `<svg viewBox="0 0 ${tot} ${tot}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="${tot}" height="${tot}" rx="2" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
  }

  window.makeQrSvg = makeQrSvg;
})();
