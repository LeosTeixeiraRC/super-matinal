/* Ouro 3D: texto em metal dourado com bisel e reflexos, desenhado em canvas (funciona offline).
   Mesmo "shader" usado para renderizar a logo do vídeo de abertura. */
(function () {
  "use strict";
  const PAL = [[0, [255, 248, 226]], [.16, [246, 214, 140]], [.34, [205, 150, 70]], [.48, [118, 74, 28]], [.58, [190, 138, 64]], [.74, [248, 220, 150]], [.88, [255, 242, 205]], [1, [150, 98, 38]]];
  const LUT = new Float32Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const u = i / 255;
    for (let k = 0; k < PAL.length - 1; k++) {
      const [p0, c0] = PAL[k], [p1, c1] = PAL[k + 1];
      if (u >= p0 && u <= p1) { const f = (u - p0) / (p1 - p0); for (let j = 0; j < 3; j++) LUT[i * 3 + j] = c0[j] * (1 - f) + c1[j] * f; break; }
    }
  }
  const INF = 1e20;
  function edt1d(f, n, d, v, z) {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  function distancia(A, W, H) {               // distância (px) de cada pixel interno até a borda
    const g = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = A[i] > .5 ? INF : 0;
    const n = Math.max(W, H), f = new Float32Array(n), d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; edt1d(f, H, d, v, z); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; edt1d(f, W, d, v, z); for (let x = 0; x < W; x++) g[y * W + x] = Math.sqrt(d[x]); }
    return g;
  }
  function borrar(a, W, H, r) {                // 3 passadas de média móvel ≈ gaussiana
    r = Math.max(1, Math.round(r));
    const t = new Float32Array(W * H);
    for (let p = 0; p < 3; p++) {
      for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -r; x <= r; x++) s += a[o + Math.min(W - 1, Math.max(0, x))];
        for (let x = 0; x < W; x++) { t[o + x] = s / (2 * r + 1); s += a[o + Math.min(W - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x];
        for (let y = 0; y < H; y++) { a[y * W + x] = s / (2 * r + 1); s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
    }
    return a;
  }
  /* aplica o metal dourado sobre um canvas cujo alfa é a forma */
  function metalizar(cv, bw, faixa) {
    const W = cv.width, H = cv.height, g = cv.getContext("2d");
    const im = g.getImageData(0, 0, W, H), px = im.data;
    const A = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) A[i] = px[i * 4 + 3] / 255;
    const d = distancia(A, W, H);
    const h = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) { const t = Math.min(1, d[i] / bw); h[i] = t * t * (3 - 2 * t); d[i] = t; }
    borrar(h, W, H, Math.max(1, bw * .18));
    const k = bw * .85;
    let L = [-.35, -.75, .55]; const nl = Math.hypot(...L); L = L.map(v => v / nl);
    let Hh = [L[0], L[1], L[2] + 1]; const nh = Math.hypot(...Hh); Hh = Hh.map(v => v / nh);
    const y0 = faixa ? faixa[0] : 0, y1 = faixa ? faixa[1] : H;
    for (let y = 0; y < H; y++) {
      const yn = Math.min(1, Math.max(0, (y - y0) / Math.max(1, y1 - y0)));
      for (let x = 0; x < W; x++) {
        const i = y * W + x; if (A[i] <= 0) continue;
        const gx = (h[i + (x < W - 1 ? 1 : 0)] - h[i - (x > 0 ? 1 : 0)]) * .5, gy = (h[i + (y < H - 1 ? W : 0)] - h[i - (y > 0 ? W : 0)]) * .5;
        let nx = -gx * k, ny = -gy * k, nz = 1; const nn = Math.hypot(nx, ny, nz); nx /= nn; ny /= nn; nz /= nn;
        const u = Math.min(255, Math.max(0, Math.round((.12 + .76 * yn + ny * .95) * 255))) * 3;
        const dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        const sp = Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), 45) * .6 * 255;
        const oc = .82 + .18 * Math.min(1, d[i] * 4), m = (.8 + .28 * dif) * oc;
        px[i * 4] = Math.min(255, (LUT[u] * m + sp * oc)); px[i * 4 + 1] = Math.min(255, (LUT[u + 1] * m + sp * oc)); px[i * 4 + 2] = Math.min(255, (LUT[u + 2] * m + sp * oc));
      }
    }
    g.putImageData(im, 0, 0);
    return cv;
  }
  const ESC = 2;                                         // renderiza em 2x para ficar nítido
  /* texto dourado: devolve um <canvas> com tamanho CSS já definido */
  const CACHE = new Map();                               // mesmo texto e tamanho: reaproveita (evita travadinha ao entrar no slide)
  function copia(src) { const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; c.getContext("2d").drawImage(src, 0, 0);
    c.style.width = src.style.width; c.style.height = src.style.height; c.className = src.className; c._pad = src._pad; c._larg = src._larg; return c; }
  function texto(txt, o = {}) {
    const k = JSON.stringify([String(txt || ""), o.tam, o.peso, o.familia, o.track, o.bisel]);
    let c = CACHE.get(k);
    if (!c) { c = texto0(txt, o); if (CACHE.size > 400) CACHE.clear(); CACHE.set(k, c); }
    return copia(c);
  }
  function texto0(txt, { tam = 100, peso = 700, familia = "Montserrat", track = 0, bisel } = {}) {
    txt = String(txt || "");
    const cv = document.createElement("canvas"), g = cv.getContext("2d");
    const fonte = `${peso} ${tam * ESC}px ${familia}`;
    g.font = fonte; if ("letterSpacing" in g) g.letterSpacing = (track * ESC) + "px";
    const larg = Math.ceil(g.measureText(txt).width), pad = Math.ceil(tam * .08 * ESC);
    cv.width = Math.max(2, larg + pad * 2); cv.height = Math.ceil(tam * 1.2 * ESC);
    g.font = fonte; if ("letterSpacing" in g) g.letterSpacing = (track * ESC) + "px";
    g.textBaseline = "alphabetic"; g.fillStyle = "#fff";
    const base = Math.round(tam * .97 * ESC);
    g.fillText(txt, pad, base);
    const capTop = base - tam * .72 * ESC;
    metalizar(cv, Math.max(2, (bisel || tam * .06) * ESC), [capTop, base]);
    cv.style.width = cv.width / ESC + "px"; cv.style.height = cv.height / ESC + "px";
    cv.className = "ouro3d";
    cv._pad = pad / ESC; cv._larg = larg / ESC;
    return cv;
  }
  /* número com contagem: glifos dourados em cache, compostos num canvas */
  function numero(tam, opts = {}) {
    const cache = {}, cv = document.createElement("canvas"), g = cv.getContext("2d");
    cv.className = "ouro3d";
    const glifo = ch => cache[ch] || (cache[ch] = texto(ch, Object.assign({ tam }, opts)));   // texto() já usa o cache global
    function set(txt) {
      txt = String(txt); const gs = [...txt].map(glifo);
      const pad = gs.length ? gs[0]._pad : 0;
      const W = gs.reduce((s, c) => s + c._larg, 0) * ESC + pad * 2 * ESC, H = gs.length ? gs[0].height : 10;
      if (cv.width !== Math.ceil(W) || cv.height !== H) { cv.width = Math.ceil(W); cv.height = H; cv.style.width = cv.width / ESC + "px"; cv.style.height = H / ESC + "px"; }
      g.clearRect(0, 0, cv.width, cv.height);
      let x = 0; gs.forEach(c => { g.drawImage(c, x, 0); x += c._larg * ESC; });
    }
    return { el: cv, set };
  }
  /* largura do texto em px CSS para um tamanho (para ajustar o tamanho antes de renderizar) */
  function medir(txt, { tam = 100, peso = 700, familia = "Montserrat", track = 0 } = {}) {
    const g = (medir._g = medir._g || document.createElement("canvas").getContext("2d"));
    g.font = `${peso} ${tam}px ${familia}`; if ("letterSpacing" in g) g.letterSpacing = track + "px";
    return g.measureText(String(txt || "")).width;
  }
  window.Ouro3D = { texto, numero, medir, metalizar };
})();
