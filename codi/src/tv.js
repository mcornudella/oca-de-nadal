/* ===== L'OCA DE NADAL: THE TV ===== */
const CONFIG = {
  PUNTS: [3, 2, 1, 0],        // points for 1st, 2nd, 3rd, 4th in a minigame (the running total shows on the board)
  // the public address of the game (GitHub Pages) when it isn't opened from there itself, e.g. 'https://usuari.github.io/oca-de-nadal/'
  URL_WEB: '',
  BONUS_META: 5,              // stars for reaching the Pessebre (which ends the game)
};
const W = 320, H = 180;
const QS = new URLSearchParams(location.search);
const VEL = +QS.get('vel') || 1;          // tests run the game faster
const cv = document.getElementById('c'); let ctx = cv.getContext('2d');
cv.width = 640; cv.height = 360; ctx.imageSmoothingEnabled = false;

/* ---------- time ---------- */
const G = { nMJ: 0, nTorns: 0, time: 0, scene: 'titol', banner: null, dau: null, mj: null, actiu: null, torn: 0, guanyador: null, snow: [], log: [] };
const waiters = [];
function wait(ms) { return new Promise(r => waiters.push({ at: G.time + ms / 1000, r })); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function art(k) { return { ernest: "l'Ernest", paula: 'la Paula', nico: 'el Nico', violeta: 'la Violeta' }[k]; }
function de(k) { return { ernest: "de l'Ernest", paula: 'de la Paula', nico: 'del Nico', violeta: 'de la Violeta' }[k]; }
function Art(k) { const s = art(k); return s[0].toUpperCase() + s.slice(1); }

/* ---------- players ---------- */
const P = {};
ORDRE.forEach(k => P[k] = { k, pid: null, on: false, last: 0, pos: 0, tapq: 0, x: 0.5, dau: false, total: 0, hop: 0, tx: 0, ty: 0, bq: {}, punts: 0, nivell: 'nen' });
const known = {};    // pid -> last seen (phones that said hello)
const screens = {};  // k -> last screen sent
function isHuman(k) { return !!(P[k].pid && P[k].on); }
function owner(pid) { return ORDRE.find(k => P[k].pid === pid); }
function humans() { return ORDRE.filter(isHuman); }
// the cousins in this game: only those who joined with a phone (2, 3 or 4), fixed when the game starts.
// If a phone drops out mid-game, the computer keeps that cousin going until it comes back.
let JUG = ORDRE.slice();
function colX(i, step) { step = step || 80; return 160 + (i - (JUG.length - 1) / 2) * step; }   // centred columns
function laneY(i, base, step) { return base + (i + (4 - JUG.length) / 2) * step; }                  // centred lanes
// stars for a minigame by place: everyone gets at least one, the winner the most
function estrellesPer(place) { return Math.max(1, JUG.length - place); }

/* ---------- network ---------- */
const LET = 'BCDFGHJKLMNPRSTVXZ';
let SALA = '', NET = null, netState = 'connecting';
function newSala() {
  SALA = Array.from({ length: 4 }, () => LET[Math.floor(Math.random() * LET.length)]).join('');
  if (NET) NET.close();
  NET = netHost(SALA, { onMsg, onStatus: s => { netState = s; }, onTaken: () => setTimeout(newSala, 300) });
  QRC = null;
}
function sendPant(pid, mode, extra) { NET.send(pid, Object.assign({ t: 'pant', mode }, extra || {})); }
function setScreen(k, mode, extra) {
  screens[k] = Object.assign({ mode }, extra || {});
  if (P[k].pid) sendPant(P[k].pid, mode, Object.assign({ who: k }, extra || {}));
}
function setAll(mode, extraFn) { ORDRE.forEach(k => setScreen(k, mode, extraFn ? extraFn(k) : {})); }
function ocupats() { return ORDRE.filter(k => P[k].pid && P[k].on); }
function sendTria(pid) { sendPant(pid, 'tria', { who: null, ocupats: ocupats() }); }
function refreshTria() { for (const pid in known) if (!owner(pid)) sendTria(pid); }
// the phone flashes (good / bad / win) and shows the player's stars
const _fxT = {};
function fx(k, kind, n) {
  const now = performance.now(); if (kind !== 'win' && _fxT[k] && now - _fxT[k] < 150) return; _fxT[k] = now;
  if (kind === 'bad' && G.scene === 'mj') sfx.bad();
  if (P[k].pid) NET.send(P[k].pid, { t: 'fx', kind, n });
}
function lobbyScreen(k) {
  const n = humans().length;
  setScreen(k, 'lobby', { nivell: P[k].nivell, text: n < 2 ? 'Esperant els cosins...' : n + ' cosins a punt!', jocs: LLISTA.map(id => [id, MINIJOCS[id].emoji || '🎲', MINIJOCS[id].curt || MINIJOCS[id].titol]) });
}
function onMsg(pid, m) {
  const now = performance.now();
  known[pid] = now;
  const k = owner(pid);
  if (k) { P[k].last = now; if (!P[k].on && m.t !== 'adeu') { P[k].on = true; refreshTria(); } }
  switch (m.t) {
    case 'hola':
      if (k) { const s = screens[k] || { mode: 'espera' }; sendPant(pid, s.mode, Object.assign({ who: k }, s)); }
      else sendTria(pid);
      break;
    case 'tria': {
      const w = m.who; if (!CHARS[w]) return;
      if (P[w].pid && P[w].on && P[w].pid !== pid) { sendTria(pid); return; }
      if (k) P[k].pid = null;
      P[w].pid = pid; P[w].on = true; P[w].last = now; if (P[w].lastPid !== pid) P[w].nivell = 'nen'; P[w].lastPid = pid;
      sfx.join();
      if (G.scene === 'titol') ORDRE.forEach(x => { if (P[x].pid) lobbyScreen(x); });
      else { const s = screens[w] || { mode: 'espera', text: 'Mira la tele!' }; sendPant(pid, s.mode, Object.assign({ who: w }, s)); }
      refreshTria();
      break;
    }
    case 'canvi': if (k) { P[k].pid = null; P[k].on = false; sendTria(pid); refreshTria(); if (G.scene === 'titol') ORDRE.forEach(x => { if (P[x].pid) lobbyScreen(x); }); } break;
    case 'comenca': if (k && G.scene === 'titol') comencar(); break;
    case 'nivell': if (k && (m.v === 'nen' || m.v === 'adult')) { P[k].nivell = m.v; if (G.scene === 'titol') lobbyScreen(k); } break;
    case 'practica': if (k && G.scene === 'titol' && MINIJOCS[m.joc]) practicar(m.joc); break;
    case 'altra': if (G.scene === 'final' && G.finalReady) tornarAlTitol(); break;
    case 'dau': if (k) P[k].dau = true; break;
    case 'tap': if (k) P[k].tapq++; break;
    case 'b': if (k && typeof m.id === 'string') { P[k].bq[m.id] = Math.min(4, (P[k].bq[m.id] || 0) + 1); if (m.id === 'a') P[k].tapq++; } break;
    case 'm': if (k && typeof m.x === 'number') { P[k].tx = clamp(m.x, -1, 1); P[k].ty = clamp(+m.y || 0, -1, 1); } break;
    case 'x': if (k && typeof m.x === 'number') P[k].x = clamp(m.x, 0, 1); break;
    case 'adeu': if (k) { P[k].on = false; refreshTria(); } break;
  }
}
setInterval(() => {
  const now = performance.now();
  for (const pid in known) NET && NET.send(pid, { t: 'ping' });
  ORDRE.forEach(k => { if (P[k].pid && P[k].on && now - P[k].last > 7000) { P[k].on = false; refreshTria(); } });
  for (const pid in known) if (now - known[pid] > 60000 && !owner(pid)) delete known[pid];
}, 2000);
function urlMando() {
  const base = CONFIG.URL_WEB || (location.protocol === 'https:' ? location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '') : '');
  return base ? base + 'mando.html?sala=' + SALA : '';
}
function obrirMandoLocal() { window.open('mando.html?sala=' + SALA + '&local=1', '_blank'); }

/* ---------- drawing helpers ----------
   The screen is 640x360 real pixels (exactly 3x on a 1080p TV) and the game is laid out in 320x180 units:
   everything is drawn with a x2 transform, so positions can land on half units (one real pixel).
   No antialiasing anywhere: text is made pixel-exact, circles and lines are drawn pixel by pixel,
   backgrounds are painted at 320x180 and enlarged with Scale2x (crisp edges, smoother diagonals). */
const S2 = 2;
function snap(v) { return Math.round(v * S2) / S2; }
// pixel-exact text: rendered once at real resolution, the soft edge pixels made solid or clear, then cached
const _tc = new Map();
function textCanvas(s, f, sz, col) {
  const key = s + '\u0001' + f + sz + col; let c = _tc.get(key);
  if (c) { _tc.delete(key); _tc.set(key, c); return c; }
  c = document.createElement('canvas'); const g = c.getContext('2d'); const px = sz * S2;
  g.font = px + 'px ' + f; const w = Math.max(1, Math.ceil(g.measureText(s).width) + 2);
  c.width = w; c.height = Math.ceil(px * 1.35) + 2;
  g.font = px + 'px ' + f; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, 1, 0);
  const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
  if (col.includes('|')) {
    const [ca, cb] = col.split('|'); let top = c.height, bot = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 110) { const y = (i / 4 / c.width) | 0; top = Math.min(top, y); bot = Math.max(bot, y); }
    const hh = Math.max(1, bot - top);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
      const y = (i / 4 / c.width) | 0, t = Math.floor((y - top) / hh * 5) / 4; let rgb = hexRGB(mix(ca, cb, Math.min(1, t)));
      if (y - top === Math.round(hh * 0.18)) rgb = hexRGB(mix(ca, '#ffffff', 0.6));
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
    }
  } else {
    const [r, gg, b] = hexRGB(col);
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 110) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; } else d[i + 3] = 0; }
  }
  g.putImageData(id, 0, 0); c.lw = (w - 2) / S2;
  _tc.set(key, c); if (_tc.size > 900) _tc.delete(_tc.keys().next().value);
  return c;
}
function solidCol(c) { if (c && /^#[0-9a-f]{3}$/i.test(c)) return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; if (!c || c[0] === '#') return c; const m = c.match(/[\d.]+/g); return m ? '#' + m.slice(0, 3).map(v => (+v | 0).toString(16).padStart(2, '0')).join('') : c; }
function txtOn(g, s, x, y, o) {
  o = o || {}; s = String(s); const f = o.f || 'T'; const sz = o.sz || (f === 'T' ? 8 : 20);
  const main = textCanvas(s, f, sz, (o.c || '').includes('|') ? o.c : solidCol(o.c || '#ffffff'));
  const w = main.lw, h = main.height / S2;
  const xx = snap(o.al === 'c' ? x - w / 2 : o.al === 'r' ? x - w : x) - 0.5, yy = snap(y);
  if (o.deep) { const dc = textCanvas(s, f, sz, solidCol(o.deep)); for (let k = 1; k <= 3; k++) g.drawImage(dc, xx + k * 0.5, yy + k, dc.width / S2, h); }
  const alpha = (o.c && o.c.startsWith('rgba')) ? +o.c.match(/[\d.]+/g)[3] : 1;
  const ga = g.globalAlpha; if (alpha < 1) g.globalAlpha = ga * alpha;
  if (o.o) { const oc = textCanvas(s, f, sz, solidCol(o.o)); const k = f === 'J' ? 1 : 0.5; for (const [dx, dy] of [[-k, 0], [k, 0], [0, -k], [0, k], [k, k], [-k, k], [k, -k], [-k, -k], [0, k * 2], [k, k * 2], [-k, k * 2]]) g.drawImage(oc, xx + dx, yy + dy, oc.width / S2, oc.height / S2); }
  if (o.sh) { const sc = textCanvas(s, f, sz, solidCol(o.sh)); g.drawImage(sc, xx + 0.5, yy + 0.5, sc.width / S2, h); g.drawImage(sc, xx + 1, yy + 1, sc.width / S2, h); }
  g.drawImage(main, xx, yy, main.width / S2, h);
  g.globalAlpha = ga;
  return w;
}
function txt(s, x, y, o) { return txtOn(ctx, s, x, y, o); }
// a points total: a little star and the number, right-aligned at x (or centred with al: 'c')
function puntsTxt(text, x, y, al, col) {
  ctx.font = '8px T'; const w = Math.ceil(ctx.measureText(text).width) + 8;
  const x0 = Math.round(al === 'c' ? x - w / 2 : x - w);
  icon(ctx, 'estrelleta', x0 + 3, y + 4, 1); txt(text, x0 + 8, y, { c: col || '#ffd84a', sh: '#000' });
}
function rect(x, y, w, h, c) { ctx.fillStyle = c; const sn = ctx.canvas.isLo ? Math.round : snap; const X = sn(x), Y = sn(y); ctx.fillRect(X, Y, sn(x + w) - X, sn(y + h) - Y); }
// a 16-bit style box: dark border with rounded corners, a light bevel on top and left, a darker one at the bottom
function panel(x, y, w, h, fill, edge) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  rect(x + 1, y, w - 2, h, edge || '#1a1020'); rect(x, y + 1, w, h - 2, edge || '#1a1020');
  rect(x + 1, y + 1, w - 2, h - 2, fill);
  if (fill[0] === '#' || fill.startsWith('rgb(')) {
    const f = solidCol(fill);
    rect(x + 1.5, y + 1, w - 3, 0.5, mix(f, '#ffffff', 0.45)); rect(x + 1, y + 1.5, 0.5, h - 3, mix(f, '#ffffff', 0.3));
    rect(x + 1.5, y + h - 1.5, w - 3, 0.5, mix(f, '#000000', 0.3)); rect(x + w - 1.5, y + 1.5, 0.5, h - 3, mix(f, '#000000', 0.2));
  }
}
function hexRGB(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
function mix(a, b, t) { a = solidCol(a); b = solidCol(b); const A = hexRGB(a), B = hexRGB(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function shade(h, f) { h = solidCol(h); const A = hexRGB(h); return '#' + A.map(v => clamp(Math.round(v * f), 0, 255).toString(16).padStart(2, '0')).join(''); }
// a vertical gradient in clean colour bands (like the SNES sky gradients): no dithering noise
function dgrad(g, x, y, w, h, stops, steps) {
  const n = Math.max(2, (steps || 8) * 3);
  const colAt = t => { let j = 0; while (j < stops.length - 2 && t > stops[j + 1][0]) j++; const a = stops[j], b = stops[j + 1]; return mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); };
  let prev = null, start = 0;
  for (let yy = 0; yy <= h; yy++) {
    const band = yy < h ? Math.min(n - 1, Math.floor(yy / h * n)) : -1;
    if (band !== prev) { if (prev != null) { g.fillStyle = colAt(prev / (n - 1)); g.fillRect(x, y + start, w, yy - start); } prev = band; start = yy; }
  }
}
function pixmap(g, rows, pal, x, y, s) {
  s = s || 1;
  rows.forEach((r, yy) => { for (let xx = 0; xx < r.length; xx++) { const c = pal[r[xx]]; if (!c) continue; g.fillStyle = c; g.fillRect(x + xx * s, y + yy * s, s, s); } });
}
// Scale2x (EPX): doubles pixel art, keeping it crisp and rounding the staircase diagonals
function scale2x(src) {
  const w = src.width, h = src.height; const si = src.getContext('2d').getImageData(0, 0, w, h); const a = new Uint32Array(si.data.buffer);
  const out = document.createElement('canvas'); out.width = w * 2; out.height = h * 2; const og = out.getContext('2d'); const oi = og.createImageData(w * 2, h * 2); const o = new Uint32Array(oi.data.buffer);
  const W2 = w * 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P0 = a[y * w + x], A = y > 0 ? a[(y - 1) * w + x] : P0, B = x < w - 1 ? a[y * w + x + 1] : P0, C = x > 0 ? a[y * w + x - 1] : P0, D = y < h - 1 ? a[(y + 1) * w + x] : P0;
    let e0 = P0, e1 = P0, e2 = P0, e3 = P0;
    if (C === A && C !== D && A !== B) e0 = A;
    if (A === B && A !== C && B !== D) e1 = B;
    if (D === C && D !== B && C !== A) e2 = C;
    if (B === D && B !== A && D !== C) e3 = D;
    const i = y * 2 * W2 + x * 2; o[i] = e0; o[i + 1] = e1; o[i + W2] = e2; o[i + W2 + 1] = e3;
  }
  og.putImageData(oi, 0, 0); return out;
}
// make the soft edges of shapes painted on a low canvas solid (keeps it pixel art)
function crispen(c) {
  const g = c.getContext('2d'); const id = g.getImageData(0, 0, c.width, c.height); const d = id.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 128 ? 255 : 0;
  g.putImageData(id, 0, 0);
}
// fill a path without antialiasing: build(t) makes the path on a scratch canvas the size of g's canvas
function cfill(g, col, build) {
  const c = document.createElement('canvas'); c.width = g.canvas.width; c.height = g.canvas.height; const t = c.getContext('2d');
  t.setTransform(g.getTransform()); t.fillStyle = col; t.beginPath(); build(t); t.fill(); t.setTransform(1, 0, 0, 1, 0, 0);
  crispen(c); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); g.restore();
}
// an offscreen picture: painted at w x h game units on a low canvas, then enlarged with Scale2x; text and icons
// asked for while painting are drawn afterwards at full resolution; hi(g) can add real-pixel details
function off(w, h, fn, hi) {
  const lo = document.createElement('canvas'); lo.width = w; lo.height = h; const g = lo.getContext('2d'); g.imageSmoothingEnabled = false;
  lo.isLo = true; const later = []; g.later = later; g.txt = (s, x, y, o) => later.push(hg => txtOn(hg, s, x, y, o));
  fn(g);
  const hiC = scale2x(lo); const hg = hiC.getContext('2d'); hg.imageSmoothingEnabled = false; hg.setTransform(S2, 0, 0, S2, 0, 0);
  later.forEach(f => f(hg)); if (hi) hi(hg);
  hiC.lw = w; hiC.lh = h; hiC.lo = lo;
  return hiC;
}
// pictures made by off() know their size in game units: drawImage(img, x, y) puts them at that size,
// and on a low canvas the low version is used
(function () {
  const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
    if (img && img.lw && a.length === 2) {
      if (this.canvas.isLo && img.lo) return di.call(this, img.lo, a[0], a[1]);
      return di.call(this, img, a[0], a[1], img.lw, img.lh);
    }
    return di.call(this, img, ...a);
  };
})();
// props (the Tió, presents, floats, snowmen...): the drawing code runs once on a small low canvas, which is then
// enlarged with Scale2x and given a dark outline, like a 16-bit sprite; cached by key. fn draws with its anchor at (0, 0).
const _pc = new Map();
function outline2(c, col) {
  const g = c.getContext('2d'); const W2 = c.width, H2 = c.height; const id = g.getImageData(0, 0, W2, H2), d = id.data; const out = new Uint8ClampedArray(d);
  const [r, gg, b] = hexRGB(col || '#1a1020');
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const i = (y * W2 + x) * 4; if (d[i + 3]) continue;
    if ((x > 0 && d[i - 1]) || (x < W2 - 1 && d[i + 7]) || (y > 0 && d[i - W2 * 4 + 3]) || (y < H2 - 1 && d[i + W2 * 4 + 3])) { out[i] = r; out[i + 1] = gg; out[i + 2] = b; out[i + 3] = 255; }
  }
  g.putImageData(new ImageData(out, W2, H2), 0, 0); return c;
}
function drawProp(key, w, h, ax, ay, x, y, fn, noOutline) {
  let c = _pc.get(key);
  if (!c) {
    const lo = document.createElement('canvas'); lo.width = w + 2; lo.height = h + 2; lo.isLo = true; const g = lo.getContext('2d'); g.imageSmoothingEnabled = false;
    const keep = ctx; ctx = g; g.translate(ax + 1, ay + 1);
    try { fn(); } finally { ctx = keep; }
    c = scale2x(lo); if (!noOutline) outline2(c); c.lw = w + 2; c.lh = h + 2;
    _pc.set(key, c); if (_pc.size > 600) _pc.delete(_pc.keys().next().value);
  }
  ctx.drawImage(c, snap(x - ax - 1), snap(y - ay - 1), c.lw, c.lh);
}
// a filled circle made of rows (for props painted on low canvases)
function pdisc(x, y, r, col) { for (let dy = -Math.floor(r); dy <= Math.floor(r); dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.3); rect(x - hw, y + dy, hw * 2 + 1, 1, col); } }
// a basket, shared by the Cavalcada and Caramels o carbó
function basket(x, y, half, col, flash) {
  drawProp('bask' + half + col + (flash ? 1 : 0), half * 2 + 4, 12, half + 2, 2, x, y, () => {
    rect(-half, 1, half * 2, 9, '#6a3a18'); rect(-half + 1, 2, half * 2 - 2, 7, flash ? '#fff6b0' : '#c8904a');
    for (let i = -half + 2; i < half - 1; i += 3) { rect(i, 2, 1, 7, '#8a5a2a'); }
    for (let j = 3; j < 9; j += 3) rect(-half + 1, j, half * 2 - 2, 1, '#a8743a');
    rect(-half - 1, 0, half * 2 + 2, 2, col); rect(-half - 1, 0, half * 2 + 2, 1, mix(col, '#ffffff', 0.4));
  });
}
// pixel-exact circles and lines at real resolution
const _cc = new Map();
function circleCanvas(r, col, ring, lw) {
  const R = Math.round(r * S2 * 2) / 2, key = R + col + (ring ? 'r' + lw : ''); let c = _cc.get(key); if (c) return c;
  const n = Math.ceil(R * 2) + 2; c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = col;
  const m = n / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x + 0.5 - m, y + 0.5 - m); if (ring ? (d <= R + 0.5 && d > R + 0.5 - lw) : d <= R + 0.25) g.fillRect(x, y, 1, 1); }
  _cc.set(key, c); return c;
}
function disc(x, y, r, col) { const c = circleCanvas(r, solidCol(col), false); ctx.drawImage(c, snap(x + 0.5) - c.width / 4, snap(y + 0.5) - c.height / 4, c.width / 2, c.height / 2); }
function ring(x, y, r, col, w) { const c = circleCanvas(r, solidCol(col), true, Math.max(1, Math.round(w || 1))); ctx.drawImage(c, snap(x + 0.5) - c.width / 4, snap(y + 0.5) - c.height / 4, c.width / 2, c.height / 2); }
function pline(x0, y0, x1, y1, col, w) {
  w = w || 1; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * S2)); ctx.fillStyle = col;
  for (let i = 0; i <= n; i++) { const t = i / n; ctx.fillRect(snap(x0 + (x1 - x0) * t - w / 4), snap(y0 + (y1 - y0) * t - w / 4), w / 2, w / 2); }
}
// a circle of picture: draws inside(g) clipped to a hard-edged circle of radius r at (x, y)
function lens(x, y, r, inside) {
  const n = Math.ceil(r * 2 * S2) + 2; const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const x0 = snap(x) - n / 4, y0 = snap(y) - n / 4;
  g.setTransform(S2, 0, 0, S2, -x0 * S2, -y0 * S2); inside(g);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; const m = circleCanvas(r, '#000', false); g.drawImage(m, (n - m.width) / 2, (n - m.height) / 2);
  ctx.drawImage(c, x0, y0, n / 2, n / 2);
}

/* ---------- icons (pixel maps) ---------- */
const ICONS = {
  tio: { r: ['....rr........', '...rrrw.......', '..fffff.bbbbb.', '.fkfffkbbBbbbb', '.fffffffbbbbBb', '.fkkkkffbbbbbb', '..fffff.bbbbb.', '...ll.....ll..', '...ll.....ll..'],
    p: { r: '#d8343a', w: '#f4f0e8', f: '#e8c48a', k: '#3a2216', b: '#8a5a30', B: '#5e3a1c', l: '#6a4424' } },
  cav: { r: ['..y.y.y.y...', '..yyyyyyy...', '..yrybyry...', '..yyyyyyy...', '............', 'rr..ppp..gg.', 'rrrpppppggg.', 'rr..ppp..gg.'],
    p: { y: '#f4c430', r: '#e8403a', b: '#3a7ad8', p: '#ff7fb0', g: '#3fae4a' } },
  salt: { r: ['.rr....bb.', '..rr..bb..', '...rrbb...', '....rb....', '...yyyy...', '..yyYyyy..', '..yYyyyy..', '..yyyyyy..', '...yyyy...'],
    p: { r: '#e8403a', b: '#3a7ad8', y: '#f4c430', Y: '#fff2a0' } },
  oca: { r: ['......ww....', '.....wwkw...', '.....wwwoo..', '......ww....', '......ww....', '.wwwwwww....', 'wwwwwwwww...', 'wgwwgwwww...', '.wwwwwwww...', '..wwwwww....', '....o.o.....', '...oo.oo....'],
    p: { w: '#f8f8f4', k: '#1a1a1a', o: '#f08a20', g: '#c8c8d0' } },
  trineu: { r: ['..............', '..rrrrrrrrrr..', '..rRrRrRrRrr..', '..rrrrrrrrrr..', '...g......g...', 'g..g......g...', '.gggggggggggg.'],
    p: { r: '#d83a3a', R: '#a02020', g: '#9aa0b0' } },
  pou: { r: ['....bbbb....', '..bbbbbbbb..', '.b........b.', '.l........l.', '.l...ll...l.', '.l...l....l.', 'sssssssssss.', 'sSssSssSsss.', 'sssssssssss.', 'sSssSssSsss.'],
    p: { b: '#8a4a2a', l: '#6a4424', s: '#9a9aa8', S: '#6a6a7a' } },
  bandera: { r: ['.k.........', '.kgggggg...', '.kgwgwggg..', '.kggggggg..', '.kgwgwggg..', '.kgggggg...', '.k.........', '.k.........', 'kkk........'], p: { k: '#3a2a1a', g: '#2a9a3a', w: '#f4f4f4' } },
  sacs: { r: ['....hh....', '...hffh...', '...ffff...', '..bbbbbb..', '..bBbbBb..', '.bbbbbbbb.', '.bbBbbbBb.', '.bbbbbbbb.', '..bbbbbb..'], p: { h: '#f2cf68', f: '#f0c8a0', b: '#c09858', B: '#8a6a3a' } },
  silvestre: { r: ['........ww', '.......rr.', '......rrr.', '.....rrrr.', '....rrrrr.', '...rrrrrr.', '..rrrrrrr.', '.wwwwwwwww', '.wwwwwwwww'], p: { r: '#d8343a', w: '#f4f4f4' } },
  patinatge: { r: ['..bbb.....', '..bbb.....', '..bbbb....', '..bbbbbbb.', '..bbbbbbbb', '..ggggggg.', '...g...g..', 'ssssssssss'], p: { b: '#d83a3a', g: '#6a6a7a', s: '#c8d0e0' } },
  baixada: { r: ['.....g.....', '....gwg....', '...ggggg...', '..gwggwgg..', '...ggggg...', '..ggwgggg..', '.gggggwggg.', '....tt.....', '....tt.....'], p: { g: '#2a6a3a', w: '#f4f6ff', t: '#6a4424' } },
  boles: { r: ['...kkk...', '..kkkkk..', '...www...', '..wkwkw..', '..wwoow..', '...www...', '..wwwww..', '.wwwkwww.', '.wwwwwww.', '..wwwww..'], p: { k: '#1a1a1a', w: '#f8f8fc', o: '#f08a20' } },
  canelons: { r: ['............', '..cc.cc.cc..', '.crrcrrcrrc.', '..cc.cc.cc..', 'ssssssssssss', '.s........s.'], p: { c: '#f0e0b0', r: '#d8443a', s: '#9aa0b0' } },
  pilota: { r: ['....pp....', '...pPpp...', '....pp....', '.kkkkkkkk.', 'kkkkkkkkkk', '.kKkkkkkk.', '.kkkkkkkk.', '..kkkkkk..'], p: { p: '#7a4a2a', P: '#c88a5a', k: '#4a4a54', K: '#8a8a94' } },
  castell: { r: ['....h.....', '...www....', '..hh.hh...', '.wwwwwww..', '.kkkkkkk..', 'hh.hh.hh..', 'wwwwwwwww.', 'kkkkkkkkk.'], p: { h: '#f0c8a0', w: '#f4f4f4', k: '#1a1a1a' } },
  regals: { r: ['...r..r...', '....rr....', '.yyyryyyy.', '.yyyryyyy.', '.yyyryyyy.', '.rrrrrrrr.', '.yyyryyyy.', '.yyyryyyy.'], p: { r: '#d8343a', y: '#3aa88a' } },
  caganer: { r: ['..rr....', '.rrrr...', '.ffff...', '.wwww...', 'wwwww...', '.bbbbb..', '..bb.bb.', '....nn..'], p: { r: '#d8243a', f: '#f0c8a0', w: '#f4f4f4', b: '#2a2a4a', n: '#7a4a1a' } },
  campanades: { r: ['....kk....', '...yyyy...', '..yyyyyy..', '..yyYyyy..', '..yyYyyy..', '.yyyyyyyy.', 'yyyyyyyyyy', '....bb....'], p: { k: '#6a4a10', y: '#d8a830', Y: '#f8e070', b: '#6a4a10' } },
  tortell: { r: ['...gggg...', '..gGrgGg..', '.gg....gg.', '.gr....og.', '.gg....gg.', '..gGogrg..', '...gggg...'], p: { g: '#d89a4a', G: '#f0d080', r: '#e8403a', o: '#3fae4a' } },
  carta: { r: ['..........kk..', 'rr.rrr.rr.kkk.', 'rrrrrrrrrkkkkk', 'rr.rrr.rr.kkk.'], p: { r: '#e8403a', k: '#1a1a1e' } },
  pastorets: { r: ['..wwwww...', '.wwwwwwwk.', 'wwwwwwwwkk', 'wwwwwwwwk.', '.wwwwwww..', '..k.k.k...', '..k.k.k...'], p: { w: '#f8f8f4', k: '#2a2a2a' } },
  estrelleta: { r: ['..y..', '.yyy.', 'yyYyy', '.yyy.', '.y.y.'], p: { y: '#f4c430', Y: '#fff2a0' } },
  estrella: { r: ['....y....', '....y....', '...yyy...', 'yyyyYyyyy', '.yyyYyyy.', '..yyyyy..', '..yy.yy..', '.yy...yy.'],
    p: { y: '#f4c430', Y: '#fff2a0' } },
};
const _ic = {};
function iconCanvas(name) {
  if (_ic[name]) return _ic[name];
  const ic = ICONS[name]; const w = ic.r[0].length, h = ic.r.length;
  const lo = document.createElement('canvas'); lo.width = w + 2; lo.height = h + 2; pixmap(lo.getContext('2d'), ic.r, ic.p, 1, 1, 1);
  const c = scale2x(lo); const g = c.getContext('2d'); const id = g.getImageData(0, 0, c.width, c.height), d = id.data; const W2 = c.width;
  const out = new Uint8ClampedArray(d);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < W2; x++) {   // a dark outline round the shape (16-bit look)
    const i = (y * W2 + x) * 4; if (d[i + 3]) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W2 && Y < c.height && d[(Y * W2 + X) * 4 + 3]; });
    if (near) { out[i] = 26; out[i + 1] = 16; out[i + 2] = 32; out[i + 3] = 255; }
  }
  g.putImageData(new ImageData(out, W2, c.height), 0, 0);
  c.lw = w + 2; c.lh = h + 2; return (_ic[name] = c);
}
function icon(g, name, cx, cy, s) {
  s = s || 1;
  if (g.canvas && g.canvas.isLo) { g.later.push(hg => iconOn(hg, name, cx, cy, s)); return; }
  iconOn(g, name, cx, cy, s);
}
function iconOn(g, name, cx, cy, s) { const c = iconCanvas(name); const w = c.lw * s, h = c.lh * s; g.drawImage(c, snap(cx - w / 2), snap(cy - h / 2), w, h); }

/* ---------- the board ---------- */
// 24 squares around a 9x5 ring, then the Pessebre in the middle (square 24 = META)
const META = 48;
const CW = 25, CH = 20, BX = 10, BY = 32;
// a spiral like the real oca: the outer ring (34 squares), then the inner one, ending at the Pessebre in the middle
const RING = [];
for (let c = 0; c < 12; c++) RING.push([c, 6]);
for (let r = 5; r >= 0; r--) RING.push([11, r]);
for (let c = 10; c >= 0; c--) RING.push([c, 0]);
for (let r = 1; r <= 5; r++) RING.push([0, r]);
for (let c = 1; c <= 10; c++) RING.push([c, 5]);
for (let r = 4; r >= 1; r--) RING.push([10, r]);
const OCAS = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45];
const TRINEU = 6, TRINEU_FINS = 12, POU = 31;
// the order the minigames appear on the board (all 17 come round about twice); the practice list uses the same order
const LLISTA = ['cav', 'sacs', 'tio', 'regals', 'salt', 'canelons', 'patinatge', 'campanades', 'caganer', 'pilota', 'tortell', 'baixada', 'boles', 'castell', 'pastorets'];
let T = [];
function buildBoard() {
  const cyc = LLISTA.filter(id => MINIJOCS[id]); let n = 0; T = [];
  for (let i = 0; i < META; i++) T.push(i === 0 ? 'sortida' : OCAS.includes(i) ? 'oca' : i === TRINEU ? 'trineu' : i === POU ? 'pou' : cyc[n++ % cyc.length]);
}
const TCOL = { sortida: '#3fae4a', oca: '#e8e8f0', trineu: '#d83a3a', pou: '#6a6a7a' };
function tcol(t) { return TCOL[t] || (MINIJOCS[t] && MINIJOCS[t].col) || '#888'; }
const PX = BX + CW + 1, PY = BY + CH + 1, PW = CW * 9 - 2, PH = CH * 4 - 2;   // the Pessebre (the goal) inside the spiral
function cellXY(i) {
  if (i >= META) return [PX + 112, PY + PH - 6];
  const [c, r] = RING[i]; return [BX + c * CW + CW / 2, BY + r * CH + CH / 2];
}

/* ---------- backgrounds (painted once) ---------- */
function skyline(g, base, col, seedv) {
  let s = seedv; const R = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  // the Guinardó hills with the Turó de la Rovira (and its old bunkers on top), a lighter ridge line and little pines
  const hill = x => base - 24 - 14 * Math.sin(x / 50) - (x > 210 && x < 280 ? 14 * Math.sin((x - 210) / 70 * Math.PI) : 0);
  cfill(g, shade(col, 0.75), t => { t.moveTo(0, base); for (let x = 0; x <= W; x += 2) t.lineTo(x, hill(x)); t.lineTo(W, base); });
  for (let x = 0; x < W; x++) { g.fillStyle = shade(col, 1.25); g.fillRect(x, Math.round(hill(x)), 1, 1); }
  for (let i = 0; i < 40; i++) { const x = Math.floor(R() * W), y = Math.round(hill(x)) + 1 + Math.floor(R() * 6); g.fillStyle = shade(col, 0.55); g.fillRect(x, y - 2, 1, 2); g.fillRect(x - 1, y - 1, 3, 1); }
  g.fillStyle = shade(col, 1.15); g.fillRect(240, Math.round(hill(240)) - 3, 10, 3); g.fillRect(254, Math.round(hill(254)) - 2, 6, 2);
  const block = (x, w, h, c, near) => {
    const top = base - h;
    g.fillStyle = c; g.fillRect(x, top, w, h);
    g.fillStyle = shade(c, 0.72); g.fillRect(x + w - 2, top, 2, h);                 // the shady side
    g.fillStyle = shade(c, 1.35); g.fillRect(x, top, w, 1);                          // the roof ledge, lit
    g.fillStyle = shade(c, 0.6); g.fillRect(x, top + 1, w, 1);
    if (R() < 0.35) { g.fillStyle = shade(c, 0.9); g.fillRect(x + 3, top - 4, 5, 4); g.fillStyle = shade(c, 1.3); g.fillRect(x + 3, top - 4, 5, 1); }   // a water tank
    if (R() < 0.4) { g.fillStyle = shade(c, 1.2); g.fillRect(x + w - 6, top - 6, 1, 6); g.fillRect(x + w - 8, top - 5, 5, 1); }                       // an aerial
    const fl = near ? 6 : 5;
    for (let yy = top + 4; yy < base - 3; yy += fl) {
      if (near && R() < 0.5) { g.fillStyle = shade(c, 0.55); g.fillRect(x + 1, yy + 3, w - 3, 1); }   // balconies
      for (let xx = x + 2; xx < x + w - 3; xx += 4) {
        const lit = R() < (near ? 0.4 : 0.3);
        g.fillStyle = lit ? (R() < 0.5 ? '#f4c86a' : '#e8a04a') : shade(c, 0.62); g.fillRect(xx, yy, 2, near ? 3 : 2);
        if (lit && near) { g.fillStyle = '#fff2b0'; g.fillRect(xx, yy, 2, 1); if (R() < 0.25) { g.fillStyle = '#8a4a2a'; g.fillRect(xx + 1, yy + 1, 1, 2); } }
      }
    }
  };
  let x = -6; while (x < W) { const w = 10 + Math.floor(R() * 14); block(x, w, 18 + Math.floor(R() * 26), shade(col, 0.85), false); x += w + 1; }
  x = -4; while (x < W) { const w = 14 + Math.floor(R() * 18); block(x, w, 10 + Math.floor(R() * 22), col, true); x += w + (R() < 0.3 ? 2 : 0); }
}
const BG_NIT = off(W, H, g => {
  dgrad(g, 0, 0, W, H, [[0, '#0e1236'], [0.55, '#2a2a6a'], [1, '#5a3a78']], 10);
  let s = 7; const R = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 70; i++) { g.fillStyle = R() < 0.2 ? '#fff8d0' : '#b8c0f0'; g.fillRect(Math.floor(R() * W), Math.floor(R() * 110), 1, 1); }
  skyline(g, 168, '#1c1a3a', 3);
  dgrad(g, 0, 168, W, 12, [[0, '#d8dcf0'], [1, '#a8aed0']], 4);   // snow on the ground
});
let BOARD = null;
function paintBoard() {
  BOARD = off(W, H, g => {
    g.drawImage(BG_NIT, 0, 0);
    // the path between the squares
    g.fillStyle = 'rgba(10,8,30,.45)';
    g.fillRect(BX - 3, BY - 3, CW * 9 + 6, CH * 5 + 6);
    for (let i = 0; i < META; i++) {
      const [c, r] = RING[i]; const x = BX + c * CW, y = BY + r * CH; const t = T[i];
      g.fillStyle = '#1a1020'; g.fillRect(x, y, CW, CH);
      g.fillStyle = tcol(t); g.fillRect(x + 1, y + 1, CW - 2, CH - 2);
      const inner = t === 'oca' ? '#fdf6e4' : '#f2e6c8';
      dgrad(g, x + 3, y + 3, CW - 6, CH - 6, [[0, inner], [1, shade(inner, 0.86)]], 3);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 2, y + 1, CW - 4, 1);
      icon(g, t === 'sortida' ? 'bandera' : (MINIJOCS[t] && MINIJOCS[t].icona) || t, x + CW / 2, y + CH / 2);
    }
    // the sled track from 6 to 12 (a dotted line along the top)
    // the Pessebre in the middle (the goal)
    const px = PX, py = PY, pw = PW, ph = PH;
    g.fillStyle = '#1a1020'; g.fillRect(px - 1, py - 1, pw + 2, ph + 2);
    dgrad(g, px, py, pw, ph, [[0, '#101040'], [0.7, '#2a2068'], [1, '#4a3070']], 6);
    let s = 11; const R = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 30; i++) { g.fillStyle = '#c8d0ff'; g.fillRect(px + Math.floor(R() * pw), py + Math.floor(R() * 40), 1, 1); }
    // the star of Bethlehem with its tail
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(255,236,160,${0.5 - i / 40})`; g.fillRect(px + 196 - i * 2, py + 12 + i, 2, 1); }
    icon(g, 'estrella', px + 198, py + 12, 1);
    // the stable
    const sx = px + 64, sy = py + ph - 5;
    cfill(g, '#3a2416', t => { t.moveTo(sx - 6, sy - 34); t.lineTo(sx + 44, sy - 50); t.lineTo(sx + 94, sy - 34); t.lineTo(sx + 94, sy - 30); t.lineTo(sx - 6, sy - 30); });
    g.fillStyle = '#6a4424'; g.fillRect(sx, sy - 31, 4, 31); g.fillRect(sx + 84, sy - 31, 4, 31);
    g.fillStyle = '#e8a04a'; g.fillRect(sx + 4, sy - 30, 80, 30);
    dgrad(g, sx + 4, sy - 30, 80, 30, [[0, '#f4c86a'], [1, '#b86a2a']], 5);
    // the holy family as small warm silhouettes, the crib, the ox and the mule
    g.fillStyle = '#5a3a8a'; g.fillRect(sx + 22, sy - 18, 8, 18); g.fillStyle = '#f0d0b0'; g.fillRect(sx + 23, sy - 23, 6, 6); g.fillStyle = '#3a5aa8'; g.fillRect(sx + 22, sy - 24, 8, 4);
    g.fillStyle = '#7a4a2a'; g.fillRect(sx + 58, sy - 20, 8, 20); g.fillStyle = '#f0d0b0'; g.fillRect(sx + 59, sy - 25, 6, 6); g.fillStyle = '#5a3a22'; g.fillRect(sx + 59, sy - 26, 6, 2);
    g.fillStyle = '#8a5a30'; g.fillRect(sx + 36, sy - 8, 16, 8); g.fillStyle = '#f4d47a'; g.fillRect(sx + 37, sy - 10, 14, 3); g.fillStyle = '#f0d0b0'; g.fillRect(sx + 42, sy - 12, 4, 3);
    g.fillStyle = '#5a4030'; g.fillRect(sx + 6, sy - 12, 12, 8); g.fillRect(sx + 4, sy - 14, 5, 5);
    g.fillStyle = '#6a6a72'; g.fillRect(sx + 70, sy - 12, 12, 8); g.fillRect(sx + 80, sy - 15, 5, 5);
    // a caganer hiding in a corner, of course
    g.fillStyle = '#e8403a'; g.fillRect(px + 196, py + ph - 14, 4, 2); g.fillStyle = '#f0d0b0'; g.fillRect(px + 196, py + ph - 12, 4, 3); g.fillStyle = '#f2f2f2'; g.fillRect(px + 195, py + ph - 9, 6, 4); g.fillStyle = '#3a3a5a'; g.fillRect(px + 195, py + ph - 5, 6, 3);
    g.fillStyle = '#e8eaf8'; g.fillRect(px, py + ph - 4, pw, 4);
    g.txt('PESSEBRE', px + 112, py + 2, { f: 'J', al: 'c', c: '#ffd84a', o: '#1a1020' });
    g.txt('Arribeu aquí!', px + 112, py + 22, { al: 'c', c: '#fff6b0', sh: '#1a1020' });
  });
}

/* ---------- QR ---------- */
let QRC = null;
function qrCanvas(url) {
  const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); const s = n <= 33 ? 2 : 2; const pad = 3;
  const qc = document.createElement('canvas'); qc.width = qc.height = n * s + pad * 2; ((g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, n * s + pad * 2, n * s + pad * 2); g.fillStyle = '#111'; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(pad + c * s, pad + r * s, s, s); })(qc.getContext('2d'));
  return qc;
}

/* ---------- snow ---------- */
for (let i = 0; i < 70; i++) G.snow.push({ x: rnd(0, W), y: rnd(0, H), v: rnd(6, 16), w: rnd(0, 6), s: Math.random() < 0.2 ? 2 : 1 });
function drawSnow(dt) {
  for (const f of G.snow) {
    f.y += f.v * dt; f.x += Math.sin(G.time * 0.8 + f.w) * 4 * dt; if (f.y > H) { f.y = -2; f.x = rnd(0, W); }
    ctx.fillStyle = f.s > 1 ? '#ffffff' : '#dfe6ff'; ctx.fillRect(snap(f.x), snap(f.y), f.s > 1 ? 1 : 0.5, f.s > 1 ? 1 : 0.5);
  }
}

/* ---------- people on screen ---------- */
function pieceSpr(k) { return P[k].hop > 0 ? k + '_jump' : (G.time % 3 < 0.15 ? k + '_blink' : k + '_stand'); }
function headChip(k, x, y) {   // the top of the sprite (the face) for the HUD
  const c = sprFrame(k + '_stand', 0); ctx.drawImage(c, 7 * SPR_K, 0, 16 * SPR_K, 11 * SPR_K, x, y, 16, 11);
}

/* ---------- TITLE / LOBBY ---------- */
function drawTitol() {
  ctx.drawImage(BG_NIT, 0, 0);
  drawSnow(G.dt);
  txt("L'Oca", 12, 4, { f: 'J', sz: 40, c: '#fff2a0|#e07818', o: '#2a1430', deep: '#5a1e3a' });
  txt('de Nadal', 18, 36, { f: 'J', sz: 40, c: '#ffffff|#a8c8f0', o: '#2a1430', deep: '#5a1e3a' });
  txt('de la família Martín Mestre', 20, 74, { c: '#d8d0ff', sh: '#1a1030' });
  // the QR to join
  const url = urlMando();
  panel(220, 6, 94, 112, '#f4ecd8');
  txt('Escaneja', 267, 9, { al: 'c', c: '#3a2416' });
  if (url) {
    if (!QRC) QRC = qrCanvas(url);
    const s = QRC.width > 84 ? 84 / QRC.width : 1;
    ctx.drawImage(QRC, Math.round(267 - QRC.width * s / 2), 19, Math.round(QRC.width * s), Math.round(QRC.height * s));
  } else {
    txt('(encara no', 267, 40, { al: 'c', c: '#7a5a3a' }); txt('és a internet)', 267, 50, { al: 'c', c: '#7a5a3a' });
    txt('Prova en aquest', 267, 70, { al: 'c', c: '#3a2416' }); txt('ordinador:', 267, 80, { al: 'c', c: '#3a2416' }); txt('prem P', 267, 92, { al: 'c', c: '#c8342c' });
  }
  txt('Sala ' + SALA, 267, 106, { al: 'c', c: '#3a2416' });
  if (netState !== 'ok' && url) txt(netState === 'error' ? 'sense connexió' : 'connectant...', 267, 120, { al: 'c', c: '#ffb0a0', sh: '#000' });
  // the four cousins
  ORDRE.forEach((k, i) => {
    const x = 14 + i * 50, y = 96; const hum = isHuman(k);
    panel(x, y, 46, 70, hum ? CHARS[k].col : '#3a3a5a', '#120a1a');
    sprC(ctx, hum ? (Math.floor(G.time * 2) % 2 ? k + '_wave' : k + '_stand') : k + '_stand', hum ? Math.floor(G.time * 3) : 0, x + 23, y + 50, false);
    txt(CHARS[k].nom, x + 23, y + 52, { al: 'c', c: '#fff', sh: '#000' });
    txt(hum ? (P[k].nivell === 'adult' ? 'Adult' : 'Nen/a') : (P[k].pid ? '...' : 'lliure'), x + 23, y + 61, { al: 'c', c: hum ? '#fff6b0' : '#9a9ab8' });
  });
  const n = humans().length;
  txt(n ? 'Premeu COMENÇAR al mòbil' : 'De 2 a 4 cosins: agafeu els mòbils!', 107, 168, { al: 'c', c: '#ffd84a', o: '#1a1030' });
  panel(220, 132, 94, 42, 'rgba(20,14,48,.85)', '#120a1a');
  const pj = MINIJOCS[LLISTA[G.prIdx || 0]];
  txt('Practicar un joc:', 267, 134, { al: 'c', c: '#ffd84a' });
  txt('< ' + (pj.curt || pj.titol) + ' >', 267, 144, { al: 'c', c: '#fff' });
  txt('fletxes i J', 267, 154, { al: 'c', c: '#c8c0f0' });
  txt('(o des del mòbil)', 267, 163, { al: 'c', c: '#9a9ab8' });
}

/* ---------- BOARD scene ---------- */
function drawHUD() {
  JUG.forEach((k, i) => {
    const x = Math.round(colX(i, 79) - 37.5), y = 3, act = G.actiu === k;
    panel(x, y, 75, 22, act ? CHARS[k].col : shade(CHARS[k].col, 0.55), act ? '#ffffff' : '#120a1a');
    headChip(k, x + 3, y + 6);
    txt(CHARS[k].nom, x + 21, y + 3, { c: '#fff', sh: '#000' });
    const p = P[k].pos;
    txt(p >= META ? 'Pessebre!' : (p ? 'casella ' + p : 'sortida'), x + 21, y + 12, { c: '#fff6d0', sh: '#000' });
    puntsTxt(String(P[k].punts), x + 73, y + 12);
    if (!isHuman(k)) txt('sense mòbil', x + 72, y + 3, { al: 'r', c: 'rgba(255,255,255,.6)' });
  });
}
function token(k, x, y, big) {
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 6, y + 6, 13, 2);
  disc(x, y, 8.5, '#1a1020'); disc(x, y, 7.5, big ? '#ffffff' : CHARS[k].fosc); disc(x, y, 6.5, CHARS[k].col);
  disc(x - 0.5, y - 0.5, 5.5, mix(CHARS[k].col, '#ffffff', 0.25)); disc(x, y, 5, CHARS[k].col);
  const c = sprFrame(k + '_stand', 0); ctx.drawImage(c, 8 * SPR_K, 0, 14 * SPR_K, 11 * SPR_K, x - 6, y - 6, 14, 11);
}
function drawPieces() {
  const groups = {};
  JUG.forEach(k => { const p = Math.min(META, P[k].pos); (groups[p] = groups[p] || []).push(k); });
  // the active one in big, on the left of the Pessebre
  if (G.actiu && G.scene === 'tauler') { const k = G.actiu; sprC(ctx, P[k].hop > 0 ? k + '_jump' : k + '_wave', Math.floor(G.time * 2) % 2, PX + 26, PY + PH - 3, false, 2); }
  const order = JUG.filter(k => k !== G.actiu).concat(G.actiu ? [G.actiu] : []);
  const OFF = { 1: [[0, 0]], 2: [[-4, 0], [4, 0]], 3: [[-5, -3], [5, -3], [0, 3]], 4: [[-5, -3], [5, -3], [-5, 3], [5, 3]] };
  order.forEach(k => {
    const p = Math.min(META, P[k].pos); const grp = groups[p]; const idx = grp.indexOf(k); const n = grp.length;
    const hop = P[k].hop > 0 ? Math.sin(P[k].hop * Math.PI) * 7 : 0;
    if (p >= META) { sprC(ctx, k + '_wave', Math.floor(G.time * 2 + idx) % 2, PX + 150 + idx * 16, PY + PH - 3 - hop, false); return; }
    let [x, y] = cellXY(p); const o = OFF[n][idx]; x += o[0]; y += o[1] - 1;
    token(k, x, y - hop, G.actiu === k);
    if (G.actiu === k && G.scene === 'tauler') {
      const by = y - 17 - hop - Math.abs(Math.sin(G.time * 4)) * 3; ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x - 3), Math.round(by), 7, 2); ctx.fillRect(Math.round(x - 2), Math.round(by + 2), 5, 1); ctx.fillRect(Math.round(x - 1), Math.round(by + 3), 3, 1); ctx.fillRect(Math.round(x), Math.round(by + 4), 1, 1);
    }
  });
}
function drawDau() {
  const d = G.dau; if (!d) return;
  const v = d.final ? d.v : 1 + Math.floor(G.time * 14) % 6; const s = 34; const x = 200 - s / 2, y = 60 + (d.final ? 0 : -Math.abs(Math.sin(G.time * 9)) * 6);
  panel(x, y, s, s, '#fbf6ea', '#3a2a1a');
  const pip = (px, py) => { ctx.fillStyle = '#2a1a14'; ctx.fillRect(Math.round(x + px * s - 2.5), Math.round(y + py * s - 2.5), 5, 5); };
  const L = { 1: [[.5, .5]], 2: [[.27, .27], [.73, .73]], 3: [[.27, .27], [.5, .5], [.73, .73]], 4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], 5: [[.27, .27], [.73, .27], [.5, .5], [.27, .73], [.73, .73]], 6: [[.27, .25], [.73, .25], [.27, .5], [.73, .5], [.27, .75], [.73, .75]] }[v];
  L.forEach(([a, b]) => pip(a, b));
  if (d.final) txt(String(d.v), 200, y + s + 2, { f: 'J', c: '#ffd84a', o: '#1a1030', al: 'c' });
}
function drawBanner() {
  const b = G.banner; if (!b) return;
  const age = G.time - b.t0; const k = Math.min(1, age * 5);
  const h = b.sub ? 40 : 30, w = 228, y = 72 - h / 2;
  ctx.globalAlpha = k;
  panel(160 - w / 2, y, w, h, b.col || '#2a1a48', '#ffffff');
  txt(b.text, 160, y + 4, { f: 'J', al: 'c', c: '#ffd84a', o: '#1a0a20' });
  if (b.sub) txt(b.sub, 160, y + 27, { al: 'c', c: '#ffffff' });
  ctx.globalAlpha = 1;
}
async function bannerMsg(text, sub, ms, col) { G.banner = { text, sub, t0: G.time, col }; await wait(ms || 1800); G.banner = null; }
function drawTauler() {
  if (!BOARD) paintBoard();
  ctx.drawImage(BOARD, 0, 0);
  drawSnow(G.dt);
  drawHUD(); drawPieces(); drawDau(); drawBanner();
}

/* ---------- game flow ---------- */
let running = false;
function comencar() {
  if (running) return; running = true; audioOn(); music(false);
  JUG = humans().length ? humans() : ORDRE.slice();
  ORDRE.forEach(k => { P[k].pos = 0; P[k].total = 0; P[k].punts = 0; P[k].hop = 0; });
  G.guanyador = null; G.arribat = null; G.torn = 0; G.finalReady = false; G.vistos = new Set();
  partida().catch(e => { console.error(e); G.log.push(String(e && e.stack || e)); });
}
async function partida() {
  G.scene = 'tauler';
  setAll('espera', () => ({ text: 'Mira la tele!' }));
  await bannerMsg('Som-hi, cosins!', 'Guanyeu estrelles als jocs!', 2400);
  while (!G.guanyador) {
    const k = JUG[G.torn % JUG.length];
    await torn(k);
    G.torn++;
  }
  await final();
}
async function torn(k) {
  G.actiu = k; G.nTorns++;
  setAll('espera', x => ({ text: x === k ? 'Ara et toca!' : 'Torn ' + de(k) }));
  await bannerMsg('Torn ' + de(k) + '!', null, 1300, CHARS[k].fosc);
  let again = true;
  while (again && !G.guanyador) {
    again = false;
    const n = await tirarDau(k);
    await moure(k, n);
    if (P[k].pos >= META) { await arribar(k); break; }
    const t = T[P[k].pos];
    await wait(250);
    if (t === 'oca') {
      sfx.oca();
      const next = OCAS.find(i => i > P[k].pos);
      await bannerMsg("D'oca a oca", 'i tiro perquè em toca!', 2000, '#3a3a5a');
      if (next !== undefined) await saltar(k, next);
      again = true;
    } else if (t === 'trineu') {
      sfx.slide();
      await bannerMsg('Trineu!', 'Baixes pel Turó de la Rovira!', 2000, '#7a1a1a');
      await saltar(k, TRINEU_FINS);
      again = true;
    } else if (t === 'pou') {
      const r = await pouDesitjos(k);
      if (r === 'tira') again = true;
      if (P[k].pos >= META) { await arribar(k); break; }
    } else if (MINIJOCS[t]) {
      await minijoc(t, k);
    }
    if (again && !G.guanyador) { setScreen(k, 'espera', { text: 'Tornes a tirar!' }); await bannerMsg('Tornes a tirar, ' + CHARS[k].nom + '!', null, 1300, CHARS[k].fosc); }
  }
}
// reaching the Pessebre: bonus stars, and the game ends (whoever has most stars wins)
async function arribar(k) {
  G.arribat = k; P[k].punts += CONFIG.BONUS_META; sfx.win(); fx(k, 'win', P[k].punts);
  await bannerMsg(Art(k) + ' arriba al Pessebre!', '+' + CONFIG.BONUS_META + ' estrelles', 2600, CHARS[k].fosc);
  G.guanyador = k;
}
/* ---- the wishing well: a wheel of surprises; the player stops it from the phone. Every result helps. ---- */
const DESITJOS = [
  { id: 'dues', txt: 'Dues estrelles!', col: '#f4c430', ic: 'estrella' },
  { id: 'tothom', txt: 'Una estrella per a tothom!', col: '#3fae4a', ic: 'regals' },
  { id: 'roba', txt: 'Robes una estrella al primer!', col: '#c8342c', ic: 'caganer' },
  { id: 'tira', txt: 'Tornes a tirar!', col: '#3a7ad8', ic: 'oca' },
  { id: 'avanca', txt: 'Avances 3 caselles!', col: '#9a5ae8', ic: 'trineu' },
  { id: 'una', txt: 'Una estrella!', col: '#e07818', ic: 'estrelleta' },
];
async function pouDesitjos(k) {
  G.scene = 'pou'; G.pou = { k, ang: Math.random() * 6.28, vel: 9, stop: false, res: null };
  setAll('espera', x => ({ text: x === k ? '' : 'El pou dels desitjos!' }));
  setScreen(k, 'pad', { text: 'Atura la roda!', botons: [{ id: 'a', label: 'ATURA!', color: 'verd' }] }); P[k].bq = {};
  sfx.oca(); await wait(1400); P[k].bq = {};
  const t0 = G.time;
  while (!(pr(k, 'a') || G.keyDau || (!isHuman(k) && G.time - t0 > 1.5) || G.time - t0 > 7)) await wait(40);
  G.keyDau = false; G.pou.stop = true; setScreen(k, 'espera', { text: 'Mira la tele!' });
  while (G.pou.vel > 0.05) await wait(40);
  const n = DESITJOS.length, seg = Math.floor((((-G.pou.ang - Math.PI / 2) % 6.2832) + 6.2832) % 6.2832 / (6.2832 / n));
  const d = DESITJOS[seg]; G.pou.res = d; sfx.win(); sfx.star();
  let msg = d.txt;
  if (d.id === 'dues') P[k].punts += 2;
  if (d.id === 'una') P[k].punts += 1;
  if (d.id === 'tothom') JUG.forEach(x => P[x].punts++);
  if (d.id === 'roba') {
    const top = JUG.filter(x => x !== k).sort((a, b) => P[b].punts - P[a].punts)[0];
    if (top && P[top].punts > 0 && P[top].punts >= P[k].punts) { P[top].punts--; P[k].punts++; msg = 'Robes una estrella ' + (top === 'ernest' ? "a l'Ernest" : 'a ' + art(top)) + '!'; }
    else { P[k].punts += 2; msg = 'Ja vas primer: dues estrelles!'; }
  }
  fx(k, 'win', P[k].punts);
  await wait(900); await bannerMsg(msg, null, 2200, d.col);
  G.scene = 'tauler'; G.pou = null;
  if (d.id === 'avanca') await moure(k, 3);
  return d.id;
}
function drawPou() {
  ctx.drawImage(BG_NIT, 0, 0); drawSnow(G.dt);
  const p = G.pou; if (!p) return;
  if (p.stop) p.vel *= Math.pow(0.35, G.dt); p.ang += p.vel * G.dt;
  { const sg = Math.floor(p.ang / (6.2832 / DESITJOS.length)); if (sg !== p.lastSg && !p.res && p.vel > 0.05) { p.lastSg = sg; sfx.wheel(); } }
  // the well, with the player looking in
  const wx = 84, wy = 150;
  sprC(ctx, p.k + '_wave', Math.floor(G.time * 2) % 2, wx + 30, wy + 4, true, 1.3);
  rect(wx - 22, wy - 16, 44, 18, '#3a3a48'); for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) rect(wx - 21 + x * 9 + (y % 2) * 4, wy - 15 + y * 6, 7, 4, y % 2 ? '#8a8a9a' : '#a0a0b0');
  rect(wx - 20, wy - 50, 3, 34, '#6a4424'); rect(wx + 17, wy - 50, 3, 34, '#6a4424');
  rect(wx - 26, wy - 56, 52, 6, '#8a4a2a'); rect(wx - 22, wy - 60, 44, 4, '#a85a32'); rect(wx - 26, wy - 53, 52, 2, '#e8eaf8');
  for (let i = 0; i < 6; i++) { const a = G.time * 2 + i; rect(wx - 14 + i * 5, wy - 22 - Math.abs(Math.sin(a)) * 8, 1.5, 1.5, '#fff6b0'); }
  txt('El pou dels desitjos', 84, 22, { f: 'J', al: 'c', c: '#fff2a0|#e07818', o: '#1a1020' });
  // the wheel: drawn pixel by pixel, segments of colour with their picture
  const cx = 222, cy = 98, R = 54, n = DESITJOS.length;
  const key = Math.round(p.ang * 40);
  if (p._k !== key) {
    p._k = key; const c = p._c || (p._c = document.createElement('canvas')); c.width = c.height = R * 4 + 4; const g = c.getContext('2d'); const id = g.createImageData(c.width, c.height), dd = id.data;
    const cols = DESITJOS.map(d => hexRGB(d.col));
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const dx = (x - c.width / 2 + 0.5) / 2, dy = (y - c.height / 2 + 0.5) / 2, rr = Math.hypot(dx, dy); if (rr > R + 1) continue;
      const i4 = (y * c.width + x) * 4; let rgb;
      if (rr > R - 1) rgb = [26, 16, 32];
      else if (rr < 6) rgb = rr < 5 ? [244, 236, 216] : [26, 16, 32];
      else { let a = Math.atan2(dy, dx) - p.ang; a = ((a % 6.2832) + 6.2832) % 6.2832; const sgi = Math.floor(a / (6.2832 / n)); const edge = (a / (6.2832 / n)) % 1; rgb = cols[sgi]; if (edge < 0.03 || edge > 0.97) rgb = [26, 16, 32]; else if (rr > R - 5) rgb = rgb.map(v => Math.min(255, v + 40)); }
      dd[i4] = rgb[0]; dd[i4 + 1] = rgb[1]; dd[i4 + 2] = rgb[2]; dd[i4 + 3] = 255;
    }
    g.putImageData(id, 0, 0);
  }
  ctx.drawImage(p._c, cx - R - 1, cy - R - 1, R * 2 + 2, R * 2 + 2);
  DESITJOS.forEach((d, i) => { const a = p.ang + (i + 0.5) * 6.2832 / n; icon(ctx, d.ic, cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62, 1); });
  rect(cx - 4, cy - R - 8, 9, 3, '#ffffff'); rect(cx - 2, cy - R - 5, 5, 3, '#ffffff'); rect(cx - 1, cy - R - 2, 3, 2, '#ffffff');   // the pointer
  if (!p.res) { const cur = DESITJOS[Math.floor((((-p.ang - Math.PI / 2) % 6.2832) + 6.2832) % 6.2832 / (6.2832 / n)) % n]; txt(cur.txt, cx, cy + R + 6, { al: 'c', c: '#ffffff', o: '#1a1020' }); }
  else txt(p.res.txt, cx, cy + R + 6, { al: 'c', c: '#fff2a0', o: '#1a1020' });
  if (!p.stop) txt('Atura la roda des del mòbil!', 160, 168, { al: 'c', c: '#d8d0ff', sh: '#000' });
  drawBanner();
}
async function tirarDau(k) {
  P[k].dau = false;
  setScreen(k, 'dau');
  G.dau = { final: false };
  sfx.dice();
  let t0 = G.time, wasHuman = isHuman(k);
  for (;;) {
    await wait(50);
    if (P[k].dau || G.keyDau) break;
    if (isHuman(k) !== wasHuman) { wasHuman = isHuman(k); t0 = G.time; }
    if (!isHuman(k) && G.time - t0 > 1.3) break;
    if (Math.floor(G.time * 4) !== Math.floor((G.time - 0.05) * 4)) sfx.tick && Math.random() < 0.0 && sfx.tick();
  }
  G.keyDau = false; P[k].dau = false;
  setScreen(k, 'espera', { text: 'Mira la tele!' });
  sfx.dice(); await wait(700);
  const v = 1 + Math.floor(Math.random() * 6);
  G.dau = { final: true, v }; sfx.land();
  await wait(900);
  G.dau = null;
  return v;
}
async function moure(k, n) {
  for (let i = 0; i < n && P[k].pos < META; i++) {
    P[k].pos++; P[k].hop = 1; sfx.step();
    const t0 = G.time; while (G.time - t0 < 0.26) { P[k].hop = 1 - (G.time - t0) / 0.26; await wait(16); }
    P[k].hop = 0;
  }
}
async function saltar(k, to) {   // a big jump straight to a square (oca, sled)
  P[k].hop = 1; await wait(200); P[k].pos = to; sfx.land(); await wait(250); P[k].hop = 0; await wait(300);
}

/* ---------- minigames ---------- */
// what each phone shows during a minigame: a fixed screen, or a function (k, state) for games played in turns
function refreshMando(st) {
  const MG = G.mj && G.mj.MG; if (!MG) return;
  ORDRE.forEach(x => { if (!JUG.includes(x)) { setScreen(x, 'espera', { text: 'Mira la tele!' }); return; } const sc = typeof MG.mando === 'function' ? MG.mando(x, st) : MG.mando; setScreen(x, sc.mode, Object.assign({ punts: P[x].punts }, sc)); });
}
async function minijoc(id, k, practica) {
  const MG = MINIJOCS[id]; G.nMJ++;
  let st = MG.init(k);
  G.mj = { id, MG, st, phase: 'intro', t0: G.time, who: k };
  G.scene = 'mj';
  setAll('espera', () => ({ text: MG.titol + '!' }));
  ORDRE.forEach(x => { P[x].tapq = 0; P[x].x = 0.5; P[x].tx = 0; P[x].ty = 0; P[x].bq = {}; });
  await wait(3600);
  // the first time a minigame appears in a game: a short practice round that doesn't count
  if (!practica && G.vistos && !G.vistos.has(id) && !MG.noProva) {
    G.vistos.add(id);
    const pst = MG.init(k); G.mj.st = pst; G.mj.prova = true;
    G.mj.phase = 'joc'; G.mj.t0 = G.time; ORDRE.forEach(x => { P[x].tapq = 0; P[x].bq = {}; }); refreshMando(pst);
    const t0 = G.time; while (!pst.done && G.time - t0 < (MG.prova || 9)) await wait(50);
    G.mj.prova = false; setAll('espera', () => ({ text: 'Ara de veritat!' }));
    G.mj.phase = 'intro2'; G.mj.t0 = G.time; await wait(1800);
    st = MG.init(k); G.mj.st = st; G.mj.pops = []; ORDRE.forEach(x => { P[x].tapq = 0; P[x].bq = {}; });
  }
  G.mj.phase = 'compte'; G.mj.t0 = G.time;
  for (let i = 0; i < 3; i++) { sfx.tick(); await wait(700); }
  sfx.go();
  ORDRE.forEach(x => { P[x].tapq = 0; P[x].bq = {}; });
  G.mj.phase = 'joc'; G.mj.t0 = G.time;
  refreshMando(st);
  while (!st.done) await wait(50);
  setAll('espera', () => ({ text: 'Mira la tele!' }));
  G.mj.phase = 'temps'; G.mj.t0 = G.time; sfx.win();
  await wait(1400);
  if (MG.noPremis) { G.scene = practica ? 'titol' : 'tauler'; G.mj = null; return; }
  // results: rank by score, ties share the better place; stars by place (nobody moves: only the player whose turn it is moves)
  const sc = MG.scores(st);
  const ranked = JUG.slice().sort((a, b) => sc[b] - sc[a]);
  const place = {}, punts = {};
  ranked.forEach(x => { place[x] = ranked.findIndex(y => sc[y] === sc[x]); punts[x] = sc[x] > 0 ? estrellesPer(place[x]) : 1; if (!practica) { P[x].total += sc[x]; P[x].punts += punts[x]; } });
  ranked.forEach(x => fx(x, place[x] === 0 ? 'win' : 'ok', P[x].punts));
  G.mj.res = { ranked, sc, place, punts, practica }; G.mj.phase = 'res'; G.mj.t0 = G.time; sfx.cheer();
  await wait(4800);
  G.scene = practica ? 'titol' : 'tauler'; G.mj = null;
}
// taps from a phone, at most ~12 per second (so nobody breaks the game)
function takeTaps(k, dt, st) {
  st.bucket = st.bucket || {}; st.bucket[k] = Math.min(3, (st.bucket[k] == null ? 3 : st.bucket[k]) + dt * 12);
  let n = 0; while (P[k].tapq > 0 && st.bucket[k] >= 1) { P[k].tapq--; st.bucket[k]--; n++; }
  if (P[k].tapq > 6) P[k].tapq = 6;
  return n;
}
function cpuTaps(k, dt, rate) { return Math.random() < rate * dt ? 1 : 0; }

const MINIJOCS = {};

function drawTio(cx, fy, hit) { const j = hit > 0.5 ? 1 : 0; drawProp('tio' + j, 34, 26, 17, 24, cx, fy, () => drawTioRaw(0, 0, hit)); }
function drawTioRaw(cx, fy, hit) {
  const j = hit > 0.5 ? 1 : 0;
  // the log on its two stick legs, with a red barretina, a blanket and a big smile
  rect(cx - 8, fy - 5, 2, 5, '#5a3a1c'); rect(cx + 8, fy - 5, 2, 5, '#5a3a1c');
  rect(cx - 10, fy - 17 + j, 26, 13, '#1a1008'); rect(cx - 9, fy - 16 + j, 24, 11, '#8a5a30');
  for (let x = cx - 8; x < cx + 14; x += 4) rect(x, fy - 15 + j, 2, 1, '#6a4020');
  rect(cx + 2, fy - 18 + j, 14, 9, '#c8342c'); for (let x = cx + 3; x < cx + 16; x += 3) rect(x, fy - 17 + j, 1, 7, '#e8c040');   // blanket
  rect(cx - 13, fy - 17 + j, 7, 13, '#1a1008'); rect(cx - 12, fy - 16 + j, 5, 11, '#e8c48a');
  rect(cx - 11, fy - 13 + j, 1, 1, '#1a1008'); rect(cx - 8, fy - 13 + j, 1, 1, '#1a1008'); rect(cx - 11, fy - 9 + j, 4, 1, '#7a1a1a');
  rect(cx - 13, fy - 21 + j, 7, 4, '#d8343a'); rect(cx - 15, fy - 19 + j, 3, 2, '#d8343a');
}
function timeBar(f) {
  rect(60, 172, 200, 5, '#1a1020'); rect(61, 173, Math.round(198 * (1 - clamp(f, 0, 1))), 3, f > 0.75 ? '#e8403a' : '#ffd84a');
}

/* ---- 2. LA CAVALCADA DE REIS: catch the sweets with your basket ---- */
MINIJOCS.cav = {
  col: '#d4a52a', emoji: '👑', curt: 'Cavalcada',
  titol: 'La Cavalcada', instr: ['Mou el dit pel mòbil: agafa caramels', 'amb la cistella, però no el carbó!'], icona: 'cav', durada: 20,
  mando: { mode: 'lliscar', text: 'Agafa caramels!' },
  init() {
    const s = { t: 0, done: false, fx: 30, fdir: 1, rei: Math.floor(Math.random() * 3), sweets: [], spawn: 0, k: {} };
    JUG.forEach((k, i) => s.k[k] = { bx: colX(i), n: 0, tgt: colX(i), react: rnd(0.25, 0.5), rt: 0, soot: 0 });
    return s;
  },
  update(s, dt) {
    s.t += dt; if (s.t >= this.durada) { s.done = true; return; }
    s.fx += s.fdir * 42 * dt; if (s.fx > 300) s.fdir = -1; if (s.fx < 20 && s.t > 3) s.fdir = 1;
    s.spawn -= dt;
    if (s.spawn <= 0 && s.fx > 0 && s.fx < W) { s.spawn = rnd(0.28, 0.5); s.sweets.push({ x: s.fx + rnd(-6, 6), y: 52, vx: rnd(-55, 55), vy: rnd(-70, -35), coal: s.t > 2 && Math.random() < 0.22, c: ['#e8403a', '#3a7ad8', '#3fae4a', '#f4c430', '#ff7fb0', '#ffffff'][Math.floor(Math.random() * 6)] }); }
    JUG.forEach(k => {
      const q = s.k[k];
      if (isHuman(k)) q.tgt = 16 + P[k].x * 288;
      else { q.rt -= dt; if (q.rt <= 0) { q.rt = q.react; const c = s.sweets.filter(w => !w.coal && (w.vy > 0 || w.y < 120)).sort((a, b) => b.y - a.y)[Math.floor(Math.random() * 2)]; if (c) q.tgt = c.x + c.vx * 0.8; } }
      const sp = isHuman(k) ? 400 : 75;
      q.bx += clamp(q.tgt - q.bx, -sp * dt, sp * dt); q.bx = clamp(q.bx, 12, 308);
    });
    for (const w of s.sweets) {
      w.vy += 95 * dt; w.x += w.vx * dt; w.y += w.vy * dt; if (w.x < 4 || w.x > 316) w.vx *= -1;
      if (!w.gone && w.vy > 0 && w.y >= 150 && w.y < 160) {
        let best = null, bd = 1e9;
        JUG.forEach(k => { const q = s.k[k]; const half = 10 * (1 + 0.9 * aj(k)); const d = Math.abs(w.x - q.bx); if (d < half && d < bd) { bd = d; best = k; } });
        if (best && w.coal) { w.gone = true; const q = s.k[best]; q.n = Math.max(0, q.n - 1); q.soot = 1.2; sfx.ploof(); fx(best, 'bad', q.n); pop(q.bx, 120, 'Carbó!', '#1a1a1a', '#ffffff'); }
        else if (best) { w.gone = true; s.k[best].n++; s.k[best].flash = 0.3; sfx.pop(); fx(best, 'good', s.k[best].n); pop(s.k[best].bx, 140, '+1', CHARS[best].col); }
      }
    }
    s.sweets = s.sweets.filter(w => !w.gone && w.y < 190);
    JUG.forEach(k => { s.k[k].flash = Math.max(0, (s.k[k].flash || 0) - dt); s.k[k].soot = Math.max(0, s.k[k].soot - dt); });
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  draw(s) {
    if (!this.bg) this.bg = off(W, H, g => {
      dgrad(g, 0, 0, W, 120, [[0, '#0e1236'], [1, '#3a2a6a']], 8);
      skyline(g, 96, '#24204a', 21);
      // Christmas lights hanging across the street
      for (let r = 0; r < 2; r++) for (let x = 0; x < W; x += 6) { const y = 20 + r * 18 + Math.round(Math.sin(x / 40 * Math.PI) * 5); g.fillStyle = r ? '#ffd84a' : '#a8e0ff'; g.fillRect(x, y, 2, 2); }
      dgrad(g, 0, 96, W, 30, [[0, '#4a4a5a'], [1, '#2a2a34']], 4);   // the road, with its markings
      for (let x = 6; x < W; x += 28) { g.fillStyle = '#d8d8e0'; g.fillRect(x, 110, 14, 1); }
      kerb(g, 124); panot(g, 0, 128, W, 52, '#8a8094');                 // the pavement: panot de flor
      for (let x = 20; x < W; x += 96) lamp(g, x, 126, 52);
      for (let x = 0; x < W; x += 5) { const h = 3 + (x * 7) % 4; g.fillStyle = ['#3a2a3a', '#2a3a5a', '#5a2a2a', '#3a4a2a'][x % 4]; g.fillRect(x, 92 - h, 4, h); g.fillStyle = '#d8b090'; g.fillRect(x + 1, 92 - h - 2, 2, 2); }   // the crowd across the street
    });
    ctx.drawImage(this.bg, 0, 0);
    drawFloat(s.fx, 96, s.rei, s.fdir < 0);
    s.sweets.forEach(w => { if (w.coal) { rect(w.x - 3, w.y - 2, 6, 5, '#1a1a1e'); rect(w.x - 2, w.y - 3, 3, 1, '#1a1a1e'); rect(w.x - 1, w.y - 2, 2, 1, '#5a5a6a'); return; } rect(w.x - 2, w.y - 1, 4, 3, w.c); rect(w.x - 3, w.y, 1, 1, w.c); rect(w.x + 2, w.y, 1, 1, w.c); rect(w.x - 1, w.y - 1, 1, 1, '#fff'); });
    JUG.forEach((k, i) => {
      const q = s.k[k]; const half = Math.round(10 * (1 + 0.9 * aj(k)));
      sprC(ctx, k + '_jump', 0, q.bx, 178, false);
      basket(q.bx, 155, half, CHARS[k].col, q.flash > 0);
      if (q.soot > 0) { const h = sprLH(k + '_jump'); rect(q.bx - 3, 178 - h + 3, 7, 3, '#1a1a1a'); }
    });
    chips(k => s.k[k].n);
    timeBar(s.t / this.durada);
  },
};
function drawFloat(x, y, rei, flip) { const a = Math.sin(G.time * 6) > 0; drawProp('float' + rei + (flip ? 'f' : '') + (a ? 'a' : ''), 60, 62, 30, 58, x, y, () => drawFloatRaw(0, 0, rei, flip, a)); }
function drawFloatRaw(x, y, rei, flip, armUp) {
  // a carrossa: a golden wagon with a king (Melcior, Gaspar or Baltasar) throwing sweets
  const robe = ['#c8342c', '#3a7ad8', '#3fae4a'][rei], face = rei === 2 ? '#7a4a30' : '#f0c8a0', beard = ['#f4f4f4', '#c87a3a', '#2a1a10'][rei];
  rect(x - 26, y - 22, 52, 20, '#1a1008'); rect(x - 25, y - 21, 50, 18, '#d4a52a'); for (let i = -22; i < 24; i += 6) rect(x + i, y - 19, 3, 14, '#f4d46a');
  rect(x - 27, y - 24, 54, 3, '#f4c430');
  rect(x - 19, y - 4, 8, 8, '#2a1a10'); rect(x + 11, y - 4, 8, 8, '#2a1a10'); rect(x - 17, y - 2, 4, 4, '#8a6a3a'); rect(x + 13, y - 2, 4, 4, '#8a6a3a');
  rect(x - 7, y - 42, 14, 20, robe); rect(x - 5, y - 50, 10, 9, face); rect(x - 5, y - 44, 10, 5, beard);
  rect(x - 6, y - 54, 12, 4, '#f4c430'); rect(x - 6, y - 56, 2, 2, '#f4c430'); rect(x - 1, y - 57, 2, 3, '#f4c430'); rect(x + 4, y - 56, 2, 2, '#f4c430');
  rect(x - 3, y - 48, 1, 1, '#1a1010'); rect(x + 2, y - 48, 1, 1, '#1a1010');
  const a = armUp; rect(flip ? x - 13 : x + 7, a ? y - 46 : y - 40, 6, 3, robe); rect(flip ? x - 15 : x + 12, a ? y - 48 : y - 40, 3, 3, face);
}

/* ---- 3. SALT DE LLARGADA (Olympic): press when you reach the white line ---- */
MINIJOCS.salt = {
  col: '#3a7ad8', emoji: '🏅', curt: 'Salt',
  titol: 'Salt de llargada', instr: ['Corre sol! Toca SALTA', 'quan arribis a la ratlla blanca!'], icona: 'salt', durada: 99,
  mando: { mode: 'boto', label: 'SALTA!', text: 'A la ratlla!', color: 'blau' },
  LINE: 160,
  init() { const s = { t: 0, done: false, ronda: 0, pause: 0, k: {} }; JUG.forEach(k => s.k[k] = { best: 0, marks: [] }); this.reset(s); return s; },
  reset(s) {
    s.ronda++; s.pause = 0;
    JUG.forEach(k => { const q = s.k[k]; Object.assign(q, { tumble: 0, x: 58, st: 'run', v: rnd(48, 52), air: 0, from: 0, to: 0, dist: 0, cpuOff: rnd(-18, 14) }); P[k].tapq = 0; });
  },
  jump(q, k) {
    const win = 26 * (1 + 1.6 * aj(k));
    const d = Math.abs(q.x - this.LINE); const qual = Math.max(0.18, 1 - d / win);
    q.st = 'air'; q.air = 0; q.from = q.x; q.dist = 20 + 130 * qual; q.to = this.LINE + q.dist; q.qual = qual; sfx.go();
  },
  update(s, dt) {
    s.t += dt;
    if (s.pause > 0) { s.pause -= dt; if (s.pause <= 0) { if (s.ronda >= 2) s.done = true; else this.reset(s); } return; }
    let alldone = true;
    JUG.forEach(k => {
      const q = s.k[k];
      if (q.st === 'run') {
        alldone = false; q.x += q.v * dt;
        const pressed = isHuman(k) ? (P[k].tapq > 0) : (q.x >= this.LINE + q.cpuOff);
        if (pressed && q.x > 80) { P[k].tapq = 0; this.jump(q, k); }
        else if (q.x > this.LINE + 30) this.jump(q, k);
        if (q.x <= 80) P[k].tapq = 0;
      } else if (q.st === 'air') {
        alldone = false; q.air += dt / 0.85;
        if (q.air >= 1) { q.st = 'done'; const m = Math.round(q.dist / 21 * 10) / 10; q.m = m; q.best = Math.max(q.best, m); q.marks.push(m); sfx.ploof(); const fy = laneY(JUG.indexOf(k), 75, 28);
          if (q.qual < 0.35) { q.tumble = 1; pop(q.to, fy - 34, ['Patapam!', 'Ups!', 'Al sorral!'][Math.floor(Math.random() * 3)], '#ffffff', CHARS[k].fosc); fx(k, 'bad', 0); }
          else if (q.qual > 0.85) { pop(q.to, fy - 34, 'Superbo!', '#fff2a0', CHARS[k].fosc); fx(k, 'good', 1); } }
      }
    });
    if (alldone) s.pause = 1.6;
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].best); return o; },
  draw(s) {
    if (this.bgN !== JUG.length) { this.bg = null; this.bgN = JUG.length; }
    if (!this.bg) this.bg = off(W, H, g => {
      dgrad(g, 0, 0, W, 50, [[0, '#7ab0e8'], [1, '#d0e0f4']], 5);
      // the stands, snowy, with a crowd
      dgrad(g, 0, 22, W, 28, [[0, '#5a6a8a'], [1, '#3a4a6a']], 4);
      let sd = 5; const R = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
      for (let y = 24; y < 46; y += 4) for (let x = (y % 8) / 2; x < W; x += 4) { g.fillStyle = ['#e8403a', '#f4c430', '#3a7ad8', '#f0f0f0', '#3fae4a', '#d090f0'][Math.floor(R() * 6)]; g.fillRect(x, y, 2, 2); g.fillStyle = '#f0c8a0'; g.fillRect(x, y - 1, 2, 1); }
      g.fillStyle = '#f4f6ff'; g.fillRect(0, 20, W, 3);
      g.txt('OLIMPÍADES DE NADAL', 4, 8, { c: '#ffffff', sh: '#1a2a4a' });
      dgrad(g, 0, 50, W, 130, [[0, '#3a8a3a'], [1, '#2a6a2a']], 4);
      for (let i = 0; i < JUG.length; i++) {
        const y = laneY(i, 58, 28);
        dgrad(g, 44, y, 116, 20, [[0, '#c8583a'], [1, '#a8442a']], 3);
        g.fillStyle = '#f4f0e8'; g.fillRect(44, y, 116, 1); g.fillRect(44, y + 19, 116, 1);
        dgrad(g, 162, y, 158, 20, [[0, '#f0d890'], [1, '#d8b868']], 3);
        for (let x = 181; x < W; x += 21) { g.fillStyle = 'rgba(120,90,40,.5)'; g.fillRect(x, y + 17, 1, 3); }
        g.fillStyle = '#ffffff'; g.fillRect(158, y, 3, 20);
      }
    });
    ctx.drawImage(this.bg, 0, 0);
    txt('Ronda ' + s.ronda + ' de 2', 316, 8, { al: 'r', c: '#1a2a4a' });
    JUG.forEach((k, i) => {
      const q = s.k[k]; const fy = laneY(i, 75, 28);
      q.marks.forEach(m => { const mx = this.LINE + m * 21; rect(mx, fy - 6, 1, 6, '#7a5a2a'); });
      let x = q.x, y = fy, spr = k + '_walk', fr = Math.floor(s.t * 10) % 4;
      if (q.st === 'air') { x = q.from + (q.to - q.from) * q.air; y = fy - Math.sin(q.air * Math.PI) * (14 + 14 * q.qual); spr = k + '_jump'; fr = 0; }
      if (q.st === 'done') { x = q.to; spr = k + '_sit'; fr = 0; }
      sprC(ctx, spr, fr, x, y + 1, false);
      if (q.st === 'done' && q.tumble) dazed(x, y - 16);
      panel(2, fy - 16, 40, 13, CHARS[k].col, '#1a1020'); txt(CHARS[k].nom, 22, fy - 14, { al: 'c', c: '#fff', sh: '#000' });
      if (q.st === 'done') txt(String(q.m).replace('.', ',') + ' m', Math.min(296, q.to - 10), fy - 30, { c: '#fff', o: '#1a1020' });
    });
  },
};

/* ---- funny reactions: words that pop up and float away ("+1", "Ai!", "Carbó!", "Ooh!") ---- */
function pop(x, y, text, col, out) { if (!G.mj) return; (G.mj.pops = G.mj.pops || []).push({ x, y, text, col, out: out || '#1a1020', t: 0 }); if (G.mj.pops.length > 40) G.mj.pops.shift(); }
function drawPops() {
  const m = G.mj; if (!m || !m.pops) return;
  m.pops.forEach(p => { p.t += G.dt; const k = Math.min(1, p.t * 6); const y = p.y - p.t * 18; txt(p.text, p.x, y, { al: 'c', c: p.col, o: p.out, sz: 8 }); if (k < 1) {} });
  m.pops = m.pops.filter(p => p.t < 0.9);
}
function confettiMJ(x, y) { for (let i = 0; i < 24; i++) pop(x + rnd(-40, 40), y + rnd(-20, 20), '*', ['#ffd84a', '#ff7fb0', '#7ad8ff', '#8af07a'][i % 4]); }
// little stars going round a dazed head
function dazed(x, y) { for (let i = 0; i < 3; i++) { const a = G.time * 6 + i * 2.1; rect(x + Math.cos(a) * 6 - 0.5, y + Math.sin(a) * 2 - 0.5, 1.5, 1.5, '#ffe060'); } }

/* ---- minigame screens: intro card, 3-2-1, play, results ---- */
function drawMJ() {
  const m = G.mj; const MG = m.MG;
  MG.draw(m.st);
  drawPops();
  drawSnow(G.dt);
  if (m.prova && m.phase === 'joc') { panel(90, 150, 140, 18, '#2a6ac8', '#ffffff'); txt('RONDA DE PROVA: no compta!', 160, 154, { al: 'c', c: '#ffffff', sh: '#0a1a40' }); }
  if (m.phase === 'intro2') { ctx.fillStyle = 'rgba(10,6,30,.55)'; ctx.fillRect(0, 0, W, H); txt('Ara de veritat!', 160, 70, { f: 'J', sz: 40, al: 'c', c: '#fff2a0|#e07818', o: '#1a1020', deep: '#5a1e3a' }); }
  if (m.phase === 'intro') {
    ctx.fillStyle = 'rgba(10,6,30,.6)'; ctx.fillRect(0, 0, W, H);
    panel(50, 28, 220, 120, '#f4ecd8', '#1a1020');
    rect(51, 29, 218, 26, MG.col || '#a8642a');
    txt(MG.titol, 160, 31, { f: 'J', al: 'c', c: '#fff', o: '#1a1020' });
    icon(ctx, MG.icona, 160, 78, 3);
    txt(MG.instr[0], 160, 104, { al: 'c', c: '#3a2416' }); txt(MG.instr[1], 160, 114, { al: 'c', c: '#3a2416' });
    txt(G.vistos && !G.vistos.has(m.id) && !MG.noProva ? 'Primer, una ronda de prova!' : 'Guanya estrelles!', 160, 130, { al: 'c', c: '#c8342c' });
  }
  if (m.phase === 'compte') {
    const n = 3 - Math.floor((G.time - m.t0) / 0.7);
    txt(n > 0 ? String(n) : 'JA!', 160, 60, { f: 'J', sz: 40, al: 'c', c: '#ffd84a', o: '#1a1020' });
  }
  if (m.phase === 'joc' && G.time - m.t0 < 0.8) txt('JA!', 160, 60, { f: 'J', sz: 40, al: 'c', c: '#ffd84a', o: '#1a1020' });
  if (m.phase === 'temps') txt(m.id === 'pou' ? 'Visca!' : 'Temps!', 160, 60, { f: 'J', sz: 40, al: 'c', c: '#ffffff', o: '#1a1020' });
  if (m.phase === 'res') {
    ctx.fillStyle = 'rgba(10,6,30,.65)'; ctx.fillRect(0, 0, W, H);
    panel(60, 16, 200, 150, '#f4ecd8', '#1a1020');
    txt('Resultats', 160, 18, { f: 'J', al: 'c', c: '#3a2416' });
    const r = m.res; const fmt = v => MG.fmt ? MG.fmt(v, m.st) : m.id === 'salt' ? String(v).replace('.', ',') + ' m' : String(v);
    r.ranked.forEach((k, i) => {
      const y = 44 + i * 30; const show = G.time - m.t0 > 0.3 + i * 0.35;
      if (!show) return;
      rect(68, y, 184, 26, CHARS[k].col);
      txt(['1r', '2n', '3r', '4t'][r.place[k]], 74, y + 3, { f: 'J', c: '#fff', o: '#1a1020' });
      const win = r.place[k] === 0, last = r.place[k] === r.ranked.length - 1 && r.ranked.length > 1 && !win;
      const dance = win ? Math.abs(Math.sin(G.time * 8)) * 3 : 0;
      sprC(ctx, win ? (dance > 1.5 ? k + '_jump' : k + '_wave') : last ? k + '_sit' : k + '_stand', Math.floor(G.time * 4) % 2, 112, y + 26 - dance, win && Math.floor(G.time * 2) % 2 === 1);
      if (last && Math.floor(G.time * 1.5) % 2 === 0) txt('Ooh!', 100, y + 2, { al: 'c', c: '#fff', o: '#1a1020' });
      if (win) { rect(108, y - 1 - dance, 9, 2, '#f4c430'); rect(108, y - 3 - dance, 2, 2, '#f4c430'); rect(111.5, y - 4 - dance, 2, 3, '#f4c430'); rect(115, y - 3 - dance, 2, 2, '#f4c430'); }
      txt(CHARS[k].nom, 128, y + 4, { c: '#fff', sh: '#000' }); txt(fmt(r.sc[k]), 128, y + 14, { c: '#fff6d0', sh: '#000' });
      txt('+' + r.punts[k], 228, y + 3, { f: 'J', al: 'r', c: '#fff6b0', o: '#1a1020' }); icon(ctx, 'estrella', 238, y + 11, 1);
      if (!r.practica) txt('total ' + P[k].punts, 249, y + 17, { al: 'r', c: '#fff', sh: '#000' });
    });
  }
}

/* ---------- FINAL: the podium ---------- */
async function final() {
  G.scene = 'final'; G.finalT0 = G.time; G.actiu = null; music(false); G.conf = []; G.boom = false;
  const rank = JUG.slice().sort((a, b) => (P[b].punts - P[a].punts) || (P[b].pos - P[a].pos));
  G.rank = rank;
  const meds = JUG.length === 4 ? ['or', 'plata', 'bronze', 'xocolata'] : ['or', 'plata', 'bronze'];
  rank.forEach((k, i) => setScreen(k, 'final', { medalla: meds[i] || 'xocolata', punts: P[k].punts }));
  ORDRE.forEach(k => { if (!JUG.includes(k) && P[k].pid) setScreen(k, 'espera', { text: 'Mira la tele!' }); });
  // the drumroll, the dice, the celebration
  sfx.roll(2.4); await wait(1100);
  await wait(1300); sfx.dice();
  await wait(1700); G.boom = true; sfx.crash(); sfx.cheer(); confetti(160, 70, 120);
  await wait(500); music(true);
  await wait(4300); G.finalPodi = true; G.finalReady = true;
}
function confetti(x, y, n) { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(30, 120); G.conf.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, c: ['#ffd84a', '#ff7fb0', '#7ad8ff', '#8af07a', '#ffffff', '#e8403a'][i % 6], t: 0, s: Math.random() < 0.3 ? 1 : 0.5 }); } }
// practice one minigame from the title (no board, no prizes), then back to the title
async function practicar(id) {
  if (running) return; running = true; audioOn(); music(false);
  JUG = humans().length ? humans() : ORDRE.slice(); const who = JUG[0];
  try { await minijoc(id, who, true); } catch (e) { console.error(e); G.log.push(String(e && e.stack || e)); }
  running = false; G.scene = 'titol'; G.mj = null; music(true);
  ORDRE.forEach(k => { if (P[k].pid) lobbyScreen(k); });
}
function tornarAlTitol() {
  running = false; G.scene = 'titol'; G.guanyador = null; G.finalPodi = false; G.boom = false; music(true);
  ORDRE.forEach(k => { P[k].pos = 0; if (P[k].pid) lobbyScreen(k); });
}
function drawFinal() {
  const t = G.time - G.finalT0, r = G.rank, w = r[0];
  ctx.drawImage(BG_NIT, 0, 0);
  if (G.boom) for (let i = 0; i < 3; i++) {   // fireworks
    const tt = (G.time * 0.7 + i * 0.37) % 1, x = 60 + i * 100, y = 40 + i * 8;
    for (let a = 0; a < 14; a++) { const rr = tt * 32; ctx.globalAlpha = 1 - tt; rect(x + Math.cos(a / 14 * Math.PI * 2) * rr, y + Math.sin(a / 14 * Math.PI * 2) * rr, 1.5, 1.5, ['#ffd84a', '#ff7fb0', '#7ad8ff'][i]); }
  }
  ctx.globalAlpha = 1;
  drawSnow(G.dt);
  if (!G.finalPodi) {
    // the stage: a spotlight on the winner
    for (let y = 0; y < 170; y += 2) { const hw = 10 + y * 0.18; ctx.globalAlpha = 0.10 + 0.08 * (y / 170); rect(160 - hw, y, hw * 2, 2, '#fff6c0'); ctx.globalAlpha = 0.08; rect(160 - hw * 0.6, y, hw * 1.2, 2, '#ffffff'); }
    ctx.globalAlpha = 1;
    disc(160, 168, 30, '#3a3060'); disc(160, 167, 28, '#5a4a88');
    const others = r.slice(1); const pos = [[100, 0], [220, 0], [54, 1], [266, 1]];
    others.forEach((k, i) => {
      const [x] = pos[i]; const hop = G.boom ? Math.abs(Math.sin(G.time * 7 + i)) * 8 : 0;
      sprC(ctx, G.boom ? (hop > 4 ? k + '_jump' : k + '_wave') : k + '_stand', Math.floor(G.time * 4) % 2, x, 168 - hop, x > 160, 1.4);
      if (G.boom && Math.floor(G.time * 2 + i) % 3 === 0) txt(['Visca!', 'Bravo!', 'Iupi!', 'Oleee!'][i % 4], x, 108 - hop, { al: 'c', c: '#ffffff', o: CHARS[k].fosc });
    });
    // the winner throws the giant dice
    const thr = t > 1.2 && t < 1.6;
    const wh = G.boom ? Math.abs(Math.sin(G.time * 6)) * 10 : 0;
    sprC(ctx, G.boom ? (wh > 5 ? w + '_jump' : w + '_wave') : (thr ? w + '_hit' : w + '_stand'), Math.floor(G.time * 4) % 2, 160, 168 - wh, false, 2);
    if (t < 1.2) txt('I qui guanya...?', 160, 30, { f: 'J', al: 'c', c: '#ffffff', o: '#1a1020' });
    if (t > 1.3) {
      const u = clamp((t - 1.3) / 1.7, 0, 1); const dx = 160 + 20 * Math.sin(u * 3), dy = 110 - Math.sin(u * Math.PI) * 90 - (G.boom ? 40 : 0) + (u >= 1 && !G.boom ? 0 : 0);
      const sz = 16 + u * 18; const x = dx - sz / 2, y = (G.boom ? 30 : dy - sz / 2);
      panel(x, y, sz, sz, '#fbf6ea', '#3a2a1a');
      if (G.boom) { icon(ctx, 'estrella', x + sz / 2, y + sz / 2, 2); }
      else { const v = 1 + Math.floor(G.time * 16) % 6; for (let j = 0; j < v; j++) rect(x + sz * (0.2 + (j % 3) * 0.3) - 1.5, y + sz * (0.25 + Math.floor(j / 3) * 0.45) - 1.5, 3, 3, '#2a1a14'); }
    }
    if (G.boom) {
      txt('Ha guanyat ' + art(w) + '!', 160, 72, { f: 'J', al: 'c', c: '#fff2a0|#e07818', o: '#2a1430', deep: '#5a1e3a' });
      puntsTxt(P[w].punts + ' estrelles', 160, 94, 'c');
    }
  } else {
    // the podium: 1st in the middle, 2nd left, 3rd right, the 4th beside it with the chocolate medal
    txt('Ha guanyat ' + art(w) + '!', 160, 4, { f: 'J', al: 'c', c: '#fff2a0|#e07818', o: '#1a1020' });
    const spots = [[150, 128, '#f4c430'], [110, 140, '#c8c8d8'], [190, 148, '#c87a3a']];
    const base = 166;
    spots.slice(0, Math.min(3, r.length)).forEach(([x, top, col], i) => { panel(x - 20, top, 40, base - top + 2, '#e8e0f4', '#1a1020'); txt(String(i + 1), x, top + 2, { f: 'J', al: 'c', c: col, o: '#1a1020' }); });
    r.slice(0, 3).forEach((k, i) => {
      const [x, top] = spots[i];
      sprC(ctx, i === 0 ? k + (Math.floor(G.time * 2) % 2 ? '_jump' : '_wave') : k + '_wave', Math.floor(G.time * 2 + i) % 2, x, top, false);
      medal(x + 6, top - 17, spots[i][2]);
      txt(CHARS[k].nom, x, top - 48, { al: 'c', c: '#fff', o: '#1a1020' }); puntsTxt(String(P[k].punts), x, top - 39, 'c');
    });
    if (r[3]) {
      const k4 = r[3];
      sprC(ctx, k4 + '_wave', Math.floor(G.time * 2) % 2, 250, 166, false); medal(256, 149, '#7a4a22');
      txt(CHARS[k4].nom, 250, 120, { al: 'c', c: '#fff', o: '#1a1020' }); puntsTxt(String(P[k4].punts), 250, 129, 'c'); txt('xocolata!', 250, 169, { al: 'c', c: '#f4d0a0', o: '#3a1a0a' });
    }
    txt('Tothom té medalla!', 50, 60, { al: 'c', c: '#fff6b0', sh: '#000' });
    if (G.finalReady) txt('Una altra? (al mòbil)', 50, 72, { al: 'c', c: '#d8d0ff', sh: '#000' });
  }
  // confetti
  G.conf.forEach(c => { c.t += G.dt; c.vy += 90 * G.dt; c.vx *= 1 - 0.6 * G.dt; c.x += c.vx * G.dt; c.y += c.vy * G.dt; if (c.y < H) rect(c.x, c.y, c.s * 2, c.s + (Math.floor(c.t * 10) % 2) * 0.5, c.c); });
  G.conf = G.conf.filter(c => c.y < H + 4);
  if (G.boom && Math.random() < G.dt * 2) confetti(rnd(40, 280), rnd(10, 50), 20);
}
// a filled quad without antialiasing, straight on the screen (the spotlight)
function cfillNow(col, x0, y0, x1, y1, x2, y2, x3, y3) { cfill(ctx, col, t => { t.moveTo(x0, y0); t.lineTo(x1, y1); t.lineTo(x2, y2); t.lineTo(x3, y3); }); }
function medal(x, y, col) { rect(x - 1, y - 4, 1, 4, '#e8403a'); rect(x + 1, y - 4, 1, 4, '#3a7ad8'); rect(x - 2, y, 5, 5, '#1a1020'); rect(x - 1, y + 1, 3, 3, col); }

/* ---------- main loop ---------- */
let lastT = performance.now();
function frame(now) {
  musicAuto();
  const real = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  const dt = real * VEL; G.dt = dt; G.time += dt;
  for (let i = waiters.length - 1; i >= 0; i--) if (G.time >= waiters[i].at) { const w = waiters.splice(i, 1)[0]; w.r(); }
  if (G.scene === 'mj' && G.mj && G.mj.phase === 'joc' && !G.mj.st.done) G.mj.MG.update(G.mj.st, dt);
  ctx.setTransform(S2, 0, 0, S2, 0, 0); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  if (G.scene === 'titol') drawTitol();
  else if (G.scene === 'tauler') drawTauler();
  else if (G.scene === 'mj') drawMJ();
  else if (G.scene === 'final') drawFinal();
  else if (G.scene === 'pou') drawPou();
  if (mute) txt('so apagat (M)', 316, 172, { al: 'r', c: 'rgba(255,255,255,.6)' });
  requestAnimationFrame(frame);
}
// whole-number scaling on the real screen pixels whenever it fills most of the screen: every pixel the same size, sharp
function fit() {
  const dpr = window.devicePixelRatio || 1, fw = innerWidth * dpr / cv.width, fh = innerHeight * dpr / cv.height;
  let s = Math.min(fw, fh); const si = Math.floor(s); if (si >= 1 && si / s > 0.82) s = si;
  cv.style.width = (cv.width * s / dpr) + 'px'; cv.style.height = (cv.height * s / dpr) + 'px';
}
addEventListener('resize', fit);
addEventListener('keydown', e => {
  audioOn(); if (G.scene === 'titol' && !musicOn) music(true);
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (G.scene === 'titol') comencar(); else if (G.scene === 'tauler') G.keyDau = true; else if (G.scene === 'final' && G.finalReady) tornarAlTitol(); }
  if (G.scene === 'titol' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) G.prIdx = ((G.prIdx || 0) + (e.key === 'ArrowRight' ? 1 : -1) + LLISTA.length) % LLISTA.length;
  if (G.scene === 'titol' && (e.key === 'j' || e.key === 'J')) practicar(LLISTA[G.prIdx || 0]);
  if (e.key === 'm' || e.key === 'M') setMute(!mute);
  if (e.key === 'p' || e.key === 'P') obrirMandoLocal();
  if (e.key === 'f' || e.key === 'F') { if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); else document.exitFullscreen(); }
});
addEventListener('mousedown', () => { audioOn(); if (G.scene === 'titol' && !musicOn) music(true); });

