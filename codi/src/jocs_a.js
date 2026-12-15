/* ===== MINIGAMES A: shared helpers + the races ===== */
// --- helpers for the minigames ---
function pr(k, id) { const q = P[k].bq; if (q[id] > 0) { q[id]--; return true; } return false; }
// help in the minigames: by age for kids (Violeta most, Ernest and Paula the same, Nico none); none for adults
function aj(k) { return P[k].nivell === 'adult' && isHuman(k) ? 0 : CHARS[k].ajuda; }
function tiltOf(k) { return { x: P[k].tx || 0, y: P[k].ty || 0 }; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function chips(val) { JUG.forEach((k, i) => { const cx = colX(i, 79); panel(Math.round(cx - 37.5), 3, 75, 13, CHARS[k].col, '#1a1020'); txt(CHARS[k].nom + ': ' + val(k), cx, 5, { al: 'c', c: '#fff', sh: '#000' }); }); }
function nameTag(k, x, y) { ctx.font = '8px T'; const w = Math.ceil(ctx.measureText(CHARS[k].nom).width) + 6; panel(Math.round(x - w / 2), y, w, 11, CHARS[k].col, '#1a1020'); txt(CHARS[k].nom, x, y + 1, { al: 'c', c: '#fff', sh: '#000' }); }
function bgOnce(MG, key, fn) { MG._bg = MG._bg || {}; key += JUG.length; return MG._bg[key] || (MG._bg[key] = off(W, H, fn)); }
function sprH(k) { return sprLH(k + '_stand'); }
function seedR(n) { let s = n % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
function fmtTemps(v) { return v >= 500 ? String(((1000 - v) / 10).toFixed(1)).replace('.', ',') + ' s' : 'no ha arribat'; }
function present(x, y, c, s) {
  s = s || 6;
  drawProp('pr' + c + s, s, s + 2, 0, 2, x, y, () => {
    rect(0, 0, s, s, c); rect(0, 0, s, 1, mix(c, '#ffffff', 0.35)); rect(s - 1, 1, 1, s - 1, mix(c, '#000000', 0.3)); rect(0, s - 1, s, 1, mix(c, '#000000', 0.35));
    const m = Math.floor(s / 2); rect(m, 0, 1, s, '#fff6d0'); rect(0, m, s, 1, '#fff6d0'); rect(m - 1, -2, 1, 2, '#fff6d0'); rect(m + 1, -2, 1, 2, '#fff6d0');
  });
}
const COLS_REGAL = ['#e8403a', '#3a7ad8', '#3fae4a', '#f4c430', '#ff7fb0', '#9a5ae8'];
// a CPU "tilt" that steers towards a target with some lag and wobble
function cpuSteer(cur, want, dt, k) { return cur + clamp(want - cur, -dt * 3, dt * 3) + (Math.random() - 0.5) * dt * 0.6; }
const PAD_TILT = t => ({ mode: 'pad', tilt: true, text: t });

/* ---- background pieces (painted on the low canvas, then enlarged with Scale2x) ---- */
function fr(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
// Barcelona's pavement tile, the "panot de flor": 8x8 tiles with grout and a little four-petal flower
function panot(g, x0, y0, w, h, base) {
  base = base || '#9a90a4'; const dk = shade(base, 0.8), lt = shade(base, 1.12), gr = shade(base, 0.62);
  fr(g, x0, y0, w, h, base);
  for (let y = y0; y < y0 + h; y += 8) for (let x = x0; x < x0 + w; x += 8) {
    fr(g, x, y, 8, 1, gr); fr(g, x, y, 1, 8, gr); fr(g, x + 1, y + 1, 7, 1, lt);
    fr(g, x + 3, y + 2, 2, 1, dk); fr(g, x + 3, y + 5, 2, 1, dk); fr(g, x + 2, y + 3, 1, 2, dk); fr(g, x + 5, y + 3, 1, 2, dk); fr(g, x + 4, y + 4, 1, 1, lt);
  }
}
function kerb(g, y, w) { fr(g, 0, y, w || W, 3, '#b8b4c0'); fr(g, 0, y, w || W, 1, '#e0dce8'); fr(g, 0, y + 3, w || W, 1, '#3a3844'); for (let x = 0; x < (w || W); x += 16) fr(g, x, y, 1, 3, '#8a8694'); }
// a Barcelona street lamp: dark green post and a lantern with its warm glow
function lamp(g, x, base, h) {
  h = h || 46; const top = base - h;
  for (let r = 10; r > 0; r -= 3) { g.fillStyle = `rgba(255,214,120,${0.06 + (10 - r) * 0.012})`; g.fillRect(x - r, top - r + 2, r * 2 + 1, r * 2); }
  fr(g, x - 1, top, 3, h, '#1e3a2a'); fr(g, x - 1, top, 1, h, '#3a5a44'); fr(g, x - 3, base - 3, 7, 3, '#1e3a2a'); fr(g, x - 2, base - 6, 5, 2, '#2a4a36');
  fr(g, x - 4, top - 2, 9, 1, '#1e3a2a'); fr(g, x - 3, top - 8, 7, 6, '#1e3a2a'); fr(g, x - 2, top - 7, 5, 4, '#ffe08a'); fr(g, x - 1, top - 7, 2, 2, '#fff6d0'); fr(g, x - 2, top - 10, 5, 2, '#1e3a2a'); fr(g, x, top - 11, 1, 1, '#1e3a2a');
}
// wooden floor boards with staggered joints and grain
function planks(g, y0, h, base) {
  base = base || '#8a5a34'; const r = seedR(77);
  for (let y = y0, row = 0; y < y0 + h; y += 6, row++) {
    const c = row % 2 ? base : shade(base, 0.92); fr(g, 0, y, W, 6, c); fr(g, 0, y, W, 1, shade(base, 1.18)); fr(g, 0, y + 5, W, 1, shade(base, 0.62));
    for (let x = (row * 23) % 40; x < W; x += 40) { fr(g, x, y, 1, 6, shade(base, 0.6)); }
    for (let i = 0; i < 6; i++) fr(g, Math.floor(r() * W), y + 2 + Math.floor(r() * 3), 3 + Math.floor(r() * 6), 1, shade(base, 0.82));
  }
}
// wall panelling at the bottom of a wall
function wainscot(g, y, h, base) {
  base = base || '#6a3a24'; fr(g, 0, y, W, h, base); fr(g, 0, y, W, 2, shade(base, 1.3)); fr(g, 0, y + 2, W, 1, shade(base, 0.6));
  for (let x = 4; x < W; x += 26) { fr(g, x, y + 5, 20, h - 8, shade(base, 0.85)); fr(g, x, y + 5, 20, 1, shade(base, 0.6)); fr(g, x, y + h - 4, 20, 1, shade(base, 1.25)); fr(g, x + 19, y + 5, 1, h - 8, shade(base, 1.2)); }
}
// a stone fireplace with a fire and two stockings
function fireplace(g, x, base) {
  fr(g, x, base - 44, 56, 44, '#9a8a7a'); for (let yy = base - 44; yy < base; yy += 5) for (let xx = x + ((yy / 5) % 2) * 4; xx < x + 56; xx += 8) { fr(g, xx, yy, 7, 4, '#b0a08e'); fr(g, xx, yy, 7, 1, '#c8b8a4'); }
  fr(g, x - 4, base - 48, 64, 5, '#6a4424'); fr(g, x - 4, base - 48, 64, 1, '#8a5a30');
  fr(g, x + 12, base - 30, 32, 30, '#1a0e0a');
  const fl = [[16, '#c8341a'], [12, '#f07a1a'], [8, '#ffd84a'], [4, '#fff2b0']];
  fl.forEach(([hh, c], i) => { for (let j = 0; j < 5; j++) { const fx = x + 16 + j * 5 + i, fh = hh - Math.abs(2 - j) * 3; if (fh > 0) fr(g, fx, base - 3 - fh, 4 - i % 2, fh, c); } });
  fr(g, x + 14, base - 4, 28, 3, '#5a3a1a');
  [[x + 6, '#d8343a'], [x + 44, '#3a8a4a']].forEach(([sx, c]) => { fr(g, sx, base - 46, 6, 2, '#f4f4f4'); fr(g, sx, base - 44, 5, 9, c); fr(g, sx, base - 36, 8, 4, c); fr(g, sx, base - 44, 1, 9, shade(c, 1.3)); });
}
// a stone facade: courses of stone, shuttered windows with iron balconies, and an arched door
function facade(g, x0, y0, w, h, base) {
  fr(g, x0, y0, w, h, base);
  for (let y = y0 + 4; y < y0 + h; y += 6) { fr(g, x0, y, w, 1, shade(base, 0.86)); for (let x = x0 + ((y / 6) % 2) * 7; x < x0 + w; x += 14) fr(g, x, y - 5, 1, 5, shade(base, 0.9)); }
  fr(g, x0, y0, w, 3, shade(base, 0.7)); fr(g, x0, y0 + 3, w, 1, shade(base, 1.15));
  for (let x = x0 + 16; x < x0 + w - 16; x += 40) for (let y = y0 + 12; y < y0 + h - 30; y += 30) {
    fr(g, x - 1, y - 1, 14, 20, shade(base, 1.12)); fr(g, x, y, 12, 18, '#2a2a3a'); fr(g, x + 1, y + 1, 4, 16, '#3a5a4a'); fr(g, x + 7, y + 1, 4, 16, '#3a5a4a');
    for (let yy = y + 3; yy < y + 17; yy += 3) { fr(g, x + 1, yy, 4, 1, '#2a4a3a'); fr(g, x + 7, yy, 4, 1, '#2a4a3a'); }
    fr(g, x - 3, y + 18, 18, 2, '#2a2a2a'); for (let xx = x - 3; xx < x + 15; xx += 2) fr(g, xx, y + 14, 1, 4, '#2a2a2a'); fr(g, x - 3, y + 13, 18, 1, '#2a2a2a');
    if ((x + y) % 3 === 0) { fr(g, x + 2, y + 10, 3, 3, '#d8343a'); fr(g, x + 6, y + 9, 3, 4, '#3a8a3a'); }
  }
  const dx = x0 + w / 2 - 10; fr(g, dx, y0 + h - 28, 20, 28, '#3a2a1a'); fr(g, dx + 2, y0 + h - 26, 16, 26, '#5a3a22'); fr(g, dx + 9, y0 + h - 26, 1, 26, '#3a2a1a'); fr(g, dx - 2, y0 + h - 30, 24, 2, shade(base, 0.7));
}
// grass detail: tufts, little flowers and bushes
function meadow(g, y0, y1, base, n) {
  const r = seedR(31); n = n || 220;
  for (let i = 0; i < n; i++) { const x = Math.floor(r() * W), y = y0 + Math.floor(r() * (y1 - y0)); fr(g, x, y, 1, 2, shade(base, 1.2)); fr(g, x + 1, y + 1, 1, 1, shade(base, 0.75)); fr(g, x - 1, y + 1, 1, 1, shade(base, 1.1)); }
  for (let i = 0; i < 40; i++) { const x = Math.floor(r() * W), y = y0 + Math.floor(r() * (y1 - y0)); fr(g, x, y, 1, 1, ['#fff6f0', '#ffe04a', '#ff8ac8', '#a8c8ff'][i % 4]); }
}
// a park background, shared by some races
function parkBg(g, horizon) {
  dgrad(g, 0, 0, W, horizon, [[0, '#7ab0e8'], [1, '#d8e6f4']], 6);
  let r = seedR(3);
  for (let x = -10; x < W; x += 18 + Math.floor(r() * 10)) {   // trees on the edge of the park
    const h = 18 + Math.floor(r() * 14); g.fillStyle = '#5a4030'; g.fillRect(x + 6, horizon - 8, 3, 8);
    cfill(g, '#3a6a3a', t => t.arc(x + 7, horizon - 8 - h / 2, h / 2, 0, 7)); cfill(g, '#4a8a44', t => t.arc(x + 5, horizon - 10 - h / 2, h / 3, 0, 7));
    g.fillStyle = '#f4f6ff'; g.fillRect(x + 2, horizon - 8 - h + 2, 8, 2);
  }
  dgrad(g, 0, horizon, W, H - horizon, [[0, '#6aa04a'], [1, '#3a7a2a']], 5);
  meadow(g, horizon + 2, H, '#5a9040', 160);
}

/* ---- CURSA DE SACS: jolt the phone up (or tap SALTA) to hop ---- */
MINIJOCS.sacs = {
  col: '#8a6a3a', emoji: '🛍️', curt: 'Sacs', icona: 'sacs',
  titol: 'Cursa de sacs', instr: ['Aixeca el mòbil de cop (o toca', 'SALTA) per fer saltar el sac!'], durada: 22, META_X: 290,
  mando: { mode: 'pad', text: 'Salta!', jolt: true, botons: [{ id: 'salt', label: 'SALTA!', color: 'blau' }] },
  init() { const s = { t: 0, done: false, k: {} }; JUG.forEach(k => s.k[k] = { x: 22, air: 0, inAir: false, fin: null, rate: rnd(1.6, 2.2), cd: rnd(0.2, 0.6) }); return s; },
  update(s, dt) {
    s.t += dt; let all = true;
    JUG.forEach(k => {
      const q = s.k[k]; if (q.fin != null) return; all = false;
      if (q.inAir) {
        q.air += dt / 0.4; P[k].bq.salt = 0;
        if (q.air >= 1) { q.inAir = false; q.x = q.x1; sfx.step(); if (q.x >= this.META_X) { q.fin = s.t; sfx.win(); fx(k, 'win', 1); } }
        return;
      }
      let go = false;
      if (isHuman(k)) go = pr(k, 'salt'); else { q.cd -= dt; if (q.cd <= 0) { go = true; q.cd = rnd(0.8, 1.3) / q.rate; } }
      if (go) { q.inAir = true; q.air = 0; q.x0 = q.x; q.x1 = q.x + 15 * (1 + 0.45 * aj(k)); sfx.tap(); if (Math.random() < 0.15) pop(q.x, laneY(JUG.indexOf(k), 80, 28) - 34, ['Hop!', 'Boing!', 'Iupi!'][Math.floor(Math.random() * 3)], '#ffffff', CHARS[k].fosc); }
    });
    if (all || s.t >= this.durada) s.done = true;
  },
  scores(s) { const o = {}; JUG.forEach(k => { const q = s.k[k]; o[k] = q.fin != null ? Math.round(1000 - q.fin * 10) : Math.round(q.x / 3); }); return o; },
  fmt: fmtTemps,
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      parkBg(g, 52);
      for (let i = 0; i < JUG.length; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, laneY(i, 60, 28), W, 22); }
      for (let y = 56; y < 172; y += 4) { g.fillStyle = ((y / 4) % 2) ? '#fff' : '#1a1a1a'; g.fillRect(this.META_X + 6, y, 3, 4); g.fillStyle = ((y / 4) % 2) ? '#1a1a1a' : '#fff'; g.fillRect(this.META_X + 9, y, 3, 4); }
      g.fillStyle = '#f4f4f4'; g.fillRect(28, 56, 2, 116);
      g.txt('ARRIBADA', 248, 44, { c: '#1a3a6a', sh: '#ffffff' });
    }), 0, 0);
    JUG.forEach((k, i) => {
      const q = s.k[k]; const fy = laneY(i, 80, 28);
      let x = q.x, y = fy;
      if (q.inAir) { x = q.x0 + (q.x1 - q.x0) * q.air; y = fy - Math.sin(q.air * Math.PI) * 12; }
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(Math.round(x - 6), fy, 12, 2);
      sprC(ctx, q.inAir ? k + '_jump' : k + '_stand', 0, x, y, false);
      // the sack, up to the waist
      const h = sprH(k), sh = Math.round(h * 0.55);
      drawProp('sac' + sh, 16, sh + 2, 8, sh, x, y, () => {   // a burlap sack: wider at the bottom, a rolled rim, a patch
        for (let j = 0; j <= sh; j++) { const hw = 5 + Math.round(j / sh * 2); rect(-hw, -sh + j, hw * 2, 1, j % 3 === 1 ? '#b08a50' : '#c8a060'); }
        rect(-7, -sh, 14, 2, '#a8804a'); rect(-7, -sh, 14, 1, '#d8b878'); rect(4, -sh + 2, 2, sh - 2, '#9a7440');
        rect(-4, -sh + 5, 4, 3, '#8a6a3a'); rect(-4, -sh + 5, 4, 1, '#a8804a');
        rect(-7, -1, 14, 1, '#8a6a3a');
      });
      nameTag(k, 14, fy - 22);
      if (q.fin != null) txt(fmtTemps(Math.round(1000 - q.fin * 10)), 258, fy - 18, { al: 'r', c: '#fff', o: '#1a1020' });
    });
    timeBar(s.t / this.durada);
  },
};

/* ---- PATINATGE SOBRE GEL: tilt to skate and collect stars ---- */
MINIJOCS.patinatge = {
  col: '#5ab0d8', emoji: '⛸️', curt: 'Patinatge', icona: 'patinatge',
  titol: 'Patinatge sobre gel', instr: ['Inclina el mòbil: agafa estrelles. Si xoques', 'fort amb un cosí, li robes una estrella!'], durada: 22,
  R: { x0: 18, x1: 302, y0: 62, y1: 170 },
  mando: PAD_TILT('Patina!'),
  init() {
    const s = { t: 0, done: false, k: {}, stars: [] };
    JUG.forEach((k, i) => s.k[k] = { x: colX(i, 66), y: 150, vx: 0, vy: 0, n: 0, cx: 0, cy: 0, skill: rnd(0.6, 0.9), flip: false });
    for (let i = 0; i < 5; i++) s.stars.push(this.newStar(s));
    return s;
  },
  newStar(s) { const R = this.R; return { x: rnd(R.x0 + 14, R.x1 - 14), y: rnd(R.y0 + 10, R.y1 - 10), t: rnd(0, 6) }; },
  update(s, dt) {
    s.t += dt; if (s.t >= this.durada) { s.done = true; return; }
    const R = this.R;
    JUG.forEach(k => {
      const q = s.k[k]; let ax, ay;
      if (isHuman(k)) { const t = tiltOf(k); ax = t.x * 160; ay = t.y * 160; }
      else {
        const st = s.stars.slice().sort((a, b) => dist(q.x, q.y, a.x, a.y) - dist(q.x, q.y, b.x, b.y))[0];
        const dx = st.x - q.x - q.vx * 0.5, dy = st.y - q.y - q.vy * 0.5, d = Math.hypot(dx, dy) || 1;
        q.cx = cpuSteer(q.cx, dx / d * q.skill, dt); q.cy = cpuSteer(q.cy, dy / d * q.skill, dt); ax = q.cx * 160; ay = q.cy * 160;
      }
      q.daze = Math.max(0, (q.daze || 0) - dt); if (q.daze > 0) { ax *= 0.15; ay *= 0.15; }
      q.vx += ax * dt; q.vy += ay * dt; q.vx *= 1 - 0.7 * dt; q.vy *= 1 - 0.7 * dt;
      const sp = Math.hypot(q.vx, q.vy); if (sp > 95) { q.vx *= 95 / sp; q.vy *= 95 / sp; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.x < R.x0 + 6) { q.x = R.x0 + 6; q.vx = Math.abs(q.vx) * 0.6; } if (q.x > R.x1 - 6) { q.x = R.x1 - 6; q.vx = -Math.abs(q.vx) * 0.6; }
      if (q.y < R.y0 + 4) { q.y = R.y0 + 4; q.vy = Math.abs(q.vy) * 0.6; } if (q.y > R.y1 - 2) { q.y = R.y1 - 2; q.vy = -Math.abs(q.vy) * 0.6; }
      if (Math.abs(q.vx) > 4) q.flip = q.vx < 0;
    });
    // skaters bump softly
    for (let i = 0; i < JUG.length; i++) for (let j = i + 1; j < JUG.length; j++) {
      const a = s.k[JUG[i]], b = s.k[JUG[j]]; const d = dist(a.x, a.y, b.x, b.y);
      if (d < 11 && d > 0.01) {
        const ka = JUG[i], kb = JUG[j], sa = Math.hypot(a.vx, a.vy), sb = Math.hypot(b.vx, b.vy);
        // a crash: the faster skater steals a star from the other, who is dazed for a moment
        if (Math.abs(sa - sb) > 18 && s.t - (s.bump || 0) > 0.6) {
          s.bump = s.t; const [win, wk, los, lk] = sa > sb ? [a, ka, b, kb] : [b, kb, a, ka];
          if (los.n > 0) { los.n--; win.n++; pop(win.x, win.y - 30, 'Robada!', CHARS[wk].col); fx(wk, 'good', win.n); fx(lk, 'bad', los.n); }
          los.daze = 0.8; pop(los.x, los.y - 22, 'Ai!', '#ffffff', CHARS[lk].fosc); sfx.ploof();
        }
        const nx = (a.x - b.x) / d, ny = (a.y - b.y) / d, p = (11 - d) / 2; a.x += nx * p; a.y += ny * p; b.x -= nx * p; b.y -= ny * p; const t = a.vx; a.vx = b.vx * 0.8; b.vx = t * 0.8; const u = a.vy; a.vy = b.vy * 0.8; b.vy = u * 0.8;
      }
    }
    s.stars.forEach((st, i) => {
      st.t += dt;
      const k = JUG.find(k => dist(s.k[k].x, s.k[k].y - 8, st.x, st.y) < 9 + 7 * aj(k));
      if (k) { s.k[k].n++; sfx.pop(); fx(k, 'good', s.k[k].n); pop(st.x, st.y - 8, '+1', CHARS[k].col); s.stars[i] = this.newStar(s); }
    });
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  draw(s) {
    const R = this.R;
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, H, [[0, '#0e1236'], [0.35, '#3a2a6a'], [0.36, '#6a6a7a'], [1, '#4a4a58']], 8);
      skyline(g, 58, '#24204a', 77);
      // the Christmas market stalls behind the rink
      for (let x = 4; x < W; x += 44) { g.fillStyle = '#6a3a1a'; g.fillRect(x, 34, 38, 22); g.fillStyle = (x / 44) % 2 ? '#d8343a' : '#2a8a4a'; for (let i = 0; i < 38; i += 6) g.fillRect(x + i, 30, 4, 6); g.fillStyle = '#f4c86a'; g.fillRect(x + 4, 42, 30, 8); }
      g.fillStyle = '#e8eaf8'; g.fillRect(0, 56, W, 4);
      // the rink
      g.fillStyle = '#5a3a2a'; g.fillRect(R.x0 - 4, R.y0 - 4, R.x1 - R.x0 + 8, R.y1 - R.y0 + 8);
      dgrad(g, R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0, [[0, '#c8e4f4'], [1, '#e8f4fc']], 5);
      const r = seedR(9); g.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 40; i++) { const x = R.x0 + r() * (R.x1 - R.x0 - 20), y = R.y0 + r() * (R.y1 - R.y0); g.fillRect(x, y, 6 + r() * 14, 1); }
      g.fillStyle = 'rgba(200,52,44,.35)'; g.fillRect(160, R.y0, 1, R.y1 - R.y0);
    }), 0, 0);
    s.stars.forEach(st => { const tw = Math.sin(st.t * 6) > 0.7; icon(ctx, 'estrella', st.x, st.y, 1); if (tw) rect(st.x - 1, st.y - 7, 2, 2, '#fff'); });
    JUG.slice().sort((a, b) => s.k[a].y - s.k[b].y).forEach(k => {
      const q = s.k[k]; const sp = Math.hypot(q.vx, q.vy);
      ctx.fillStyle = 'rgba(40,60,90,.25)'; ctx.fillRect(Math.round(q.x - 6), Math.round(q.y), 12, 2);
      ring(q.x, q.y + 1, 7, CHARS[k].col);
      sprC(ctx, q.daze > 0 ? k + '_sit' : sp > 12 ? k + '_walk' : k + '_stand', sp > 12 ? Math.floor(G.time * 6) % 4 : 0, q.x, q.y, q.flip);
      if (q.daze > 0) dazed(q.x, q.y - sprH(k) + 6);
    });
    chips(k => s.k[k].n);
    timeBar(s.t / this.durada);
  },
};

/* ---- BAIXADA EN TRINEU: steer by tilting, dodge the trees, catch the presents ---- */
MINIJOCS.baixada = {
  col: '#2a7a4a', emoji: '🛷', curt: 'Trineu', icona: 'baixada',
  titol: 'Baixada en trineu', instr: ['Inclina el mòbil per esquivar', 'els arbres i agafar regals!'], durada: 22, SY: 58, SPEED: 64,
  mando: PAD_TILT('Esquiva els arbres!'),
  init() {
    const s = { t: 0, done: false, off: 0, objs: [], k: {} }; const r = seedR(Math.floor(Math.random() * 99999));
    for (let y = 200; y < 200 + this.durada * this.SPEED; y += 30) {
      s.objs.push({ y, dx: Math.round((r() - 0.5) * 56), tipus: r() < 0.55 ? 'arbre' : 'regal', c: COLS_REGAL[Math.floor(r() * 6)] });
      if (r() < 0.3) s.objs.push({ y: y + 12, dx: Math.round((r() - 0.5) * 56), tipus: 'arbre' });
    }
    JUG.forEach((k, i) => s.k[k] = { sx: colX(i), n: 0, crash: 0, got: new Set(), hit: new Set(), cx: 0, skill: rnd(0.45, 0.85), err: 0, errT: 0 });
    return s;
  },
  update(s, dt) {
    s.t += dt; if (s.t >= this.durada) { s.done = true; return; }
    s.off += this.SPEED * dt;
    JUG.forEach((k, i) => {
      const q = s.k[k]; const cx = colX(i); q.crash = Math.max(0, q.crash - dt);
      let want;
      if (isHuman(k)) want = cx + tiltOf(k).x * 32;
      else {
        // each computer player sees a different distance ahead and makes its own small mistakes
        q.errT -= dt; if (q.errT <= 0) { q.errT = rnd(0.6, 1.4); q.err = rnd(-1, 1) * 14 * (1 - q.skill); }
        const ahead = s.objs.filter(o => o.y - s.off > this.SY && o.y - s.off < this.SY + 30 + 50 * q.skill);
        const g = ahead.find(o => o.tipus === 'regal' && !q.got.has(o) && Math.random() < 0.97); want = g ? cx + g.dx : cx;
        ahead.filter(o => o.tipus === 'arbre' && o.y - s.off < this.SY + 15 + 30 * q.skill).forEach(o => { if (Math.abs(cx + o.dx - want) < 10) want = cx + o.dx + (o.dx > 0 ? -16 : 16); });
        want += q.err;
        q.cx = cpuSteer(q.cx, clamp((want - cx) / 32, -1, 1), dt * (0.8 + q.skill)); want = cx + q.cx * 32;
      }
      q.sx += clamp(want - q.sx, -120 * dt, 120 * dt); q.sx = clamp(q.sx, cx - 34, cx + 34);
      s.objs.forEach(o => {
        const oy = o.y - s.off; if (Math.abs(oy - this.SY) > 5) return; const d = Math.abs(cx + o.dx - q.sx);
        if (o.tipus === 'arbre' && d < 7 * (1 - 0.35 * aj(k)) && !q.hit.has(o) && q.crash <= 0) { q.hit.add(o); q.crash = 0.9; sfx.ploof(); fx(k, 'bad', q.n); }
        if (o.tipus === 'regal' && d < 9 * (1 + 0.6 * aj(k)) && !q.got.has(o) && q.crash <= 0) { q.got.add(o); q.n++; sfx.pop(); fx(k, 'good', q.n); pop(q.sx, this.SY - 30, '+1', CHARS[k].col); }
      });
    });
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, H, [[0, '#f4f6ff'], [1, '#d8def0']], 6);
    }), 0, 0);
    const off = s.off;
    for (let i = 1; i < JUG.length; i++) for (let y = 0; y < H; y += 6) rect(colX(i) - 40, y, 0.5, 3, '#b8c0d8');   // the lanes between the sleds
    for (let y = -(off % 24); y < H; y += 24) for (let i = 0; i < JUG.length; i++) rect(colX(i) - 26 + ((y + off) % 48 > 24 ? 30 : 0), y, 8, 1, '#c8d0e8');
    JUG.forEach((k, i) => {
      const cx = colX(i); const q = s.k[k];
      s.objs.forEach(o => {
        const oy = Math.round(o.y - off); if (oy < 10 || oy > H + 20) return; const ox = cx + o.dx;
        if (o.tipus === 'arbre') { icon(ctx, 'baixada', ox, oy - 4, 1); }
        else if (!q.got.has(o)) present(ox - 3, oy - 6, o.c, 7);
      });
      const sx = q.sx, sy = this.SY;
      const spin = q.crash > 0 ? Math.sin(q.crash * 20) * 3 : 0;
      drawProp('sled', 22, 8, 11, 4, sx + spin, sy, () => {
        rect(-8, -2, 16, 4, '#a02020'); rect(-7, -3, 14, 2, '#d83a3a'); rect(-7, -3, 14, 1, '#f06a5a'); for (let i = -6; i < 8; i += 4) rect(i, -2, 1, 3, '#7a1414');
        rect(-9, 2, 18, 1, '#8a90a0'); rect(-10, 1, 1, 1, '#8a90a0'); rect(9, 1, 1, 1, '#8a90a0'); rect(-6, 1, 1, 1, '#6a6a7a'); rect(5, 1, 1, 1, '#6a6a7a');
      });
      sprC(ctx, q.crash > 0 ? k + '_sit' : k + '_sit', 0, sx + spin, sy - 1, false);
      if (q.crash > 0) { txt('Ai!', sx, sy - 34, { al: 'c', c: '#fff', o: '#1a1020' }); dazed(sx, sy - 22); }
    });
    chips(k => s.k[k].n);
    timeBar(s.t / this.durada);
  },
};

/* ---- BATALLA DE BOLES DE NEU: run round the park by tilting, throw at the cousins (button or a flick) ---- */
MINIJOCS.boles = {
  col: '#90a8d0', emoji: '☃️', curt: 'Boles de neu', icona: 'boles',
  titol: 'Batalla de boles de neu', instr: ['Inclina el mòbil per córrer i llança', 'boles de neu als cosins!'], durada: 24,
  A: { x0: 14, x1: 306, y0: 46, y1: 172 },
  mando: { mode: 'pad', tilt: true, flick: true, text: 'Corre i llança!', botons: [{ id: 'a', label: 'LLANÇA!', color: 'blau' }] },
  init() {
    const s = { t: 0, done: false, balls: [], k: {} }; const sp = [[60, 70], [260, 160], [260, 70], [60, 160]];
    JUG.forEach((k, i) => s.k[k] = { x: sp[i][0], y: sp[i][1], fx: i % 2 ? -1 : 1, fy: 0, n: 0, cd: 0, hit: 0, snow: 0, cx: 0, cy: 0, think: rnd(0, 1) });
    return s;
  },
  update(s, dt) {
    s.t += dt; if (s.t >= this.durada) { s.done = true; return; }
    const A = this.A;
    JUG.forEach(k => {
      const q = s.k[k]; q.cd = Math.max(0, q.cd - dt); q.hit = Math.max(0, q.hit - dt); q.snow = Math.max(0, q.snow - dt * 0.5);
      let vx, vy, fire = false;
      if (isHuman(k)) { const t = tiltOf(k); vx = t.x; vy = t.y; fire = pr(k, 'a'); }
      else {
        const tgt = JUG.filter(o => o !== k).sort((a, b) => dist(q.x, q.y, s.k[a].x, s.k[a].y) - dist(q.x, q.y, s.k[b].x, s.k[b].y))[0];
        const o = s.k[tgt]; const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy) || 1;
        const want = d > 70 ? 1 : d < 40 ? -1 : 0; q.cx = cpuSteer(q.cx, dx / d * want, dt); q.cy = cpuSteer(q.cy, dy / d * want + Math.sin(s.t * 2 + q.think * 9) * 0.6, dt);
        vx = q.cx; vy = q.cy; q.think -= dt; if (q.think <= 0 && d < 110) { fire = true; q.think = rnd(0.8, 1.6); q.fx = dx / d; q.fy = dy / d; }
      }
      const slow = q.hit > 0 ? 0.25 : 1, m = Math.hypot(vx, vy);
      if (m > 0.15) { q.fx = vx / m; q.fy = vy / m; }
      q.x = clamp(q.x + vx * 80 * slow * dt, A.x0, A.x1); q.y = clamp(q.y + vy * 80 * slow * dt, A.y0 + 14, A.y1); q.moving = m > 0.15;
      if (fire && q.cd <= 0 && q.hit <= 0) { q.cd = 0.5; s.balls.push({ k, x: q.x + q.fx * 6, y: q.y - 10 + q.fy * 4, vx: q.fx * 150, vy: q.fy * 150, t: 0 }); sfx.tap(); }
    });
    s.balls.forEach(b => {
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.dead) return;
      if (b.t > 0.8 || b.x < 0 || b.x > W || b.y < A.y0 || b.y > H) { b.dead = true; return; }
      JUG.forEach(o => {
        if (o === b.k || b.dead) return; const q = s.k[o]; const r = 8 * (1 + 0.5 * aj(b.k)) * (1 - 0.3 * aj(o));
        if (dist(b.x, b.y, q.x, q.y - 10) < r && q.hit <= 0) {
          b.dead = true; q.hit = 1.0; q.snow = 1; s.k[b.k].n++; sfx.ploof();
          pop(q.x, q.y - 30, ['Plof!', 'Ai!', 'Brrr!'][Math.floor(Math.random() * 3)], '#ffffff', CHARS[o].fosc); pop(s.k[b.k].x, s.k[b.k].y - 30, '+1', CHARS[b.k].col);
          fx(b.k, 'good', s.k[b.k].n); fx(o, 'bad', s.k[o].n);
        }
      });
    });
    s.balls = s.balls.filter(b => !b.dead);
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  draw(s) {
    const A = this.A;
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, 46, [[0, '#9ab8e0'], [1, '#e0e8f4']], 6);
      let r = seedR(5);
      for (let x = -6; x < W; x += 22) { const h = 22 + Math.floor(r() * 12); cfill(g, '#2a5a3a', t => { t.moveTo(x, 50); t.lineTo(x + 9, 50 - h); t.lineTo(x + 18, 50); }); cfill(g, '#3a7a4a', t => { t.moveTo(x + 9, 50 - h); t.lineTo(x + 3, 50); t.lineTo(x + 9, 50); }); g.fillStyle = '#f4f6ff'; g.fillRect(x + 7, 50 - h + 4, 4, 2); }
      dgrad(g, 0, 46, W, H - 46, [[0, '#e8ecf8'], [1, '#c8d0e8']], 5);
      for (let i = 0; i < 120; i++) { g.fillStyle = r() < 0.5 ? '#ffffff' : '#b8c0d8'; g.fillRect(Math.floor(r() * W), 50 + Math.floor(r() * 130), 2, 1); }
      // a snowman in the middle of the park and two benches
      g.fillStyle = '#ffffff'; g.fillRect(156, 100, 9, 8); g.fillRect(157, 94, 7, 6); g.fillStyle = '#1a1a1a'; g.fillRect(156, 91, 9, 2); g.fillRect(158, 88, 5, 3); g.fillStyle = '#f08a20'; g.fillRect(160, 96, 3, 1);
      [[40, 120], [250, 120]].forEach(([x, y]) => { g.fillStyle = '#6a4424'; g.fillRect(x, y, 30, 3); g.fillRect(x, y - 5, 30, 2); g.fillRect(x + 2, y + 3, 2, 4); g.fillRect(x + 26, y + 3, 2, 4); g.fillStyle = '#ffffff'; g.fillRect(x, y - 1, 30, 1); });
    }), 0, 0);
    JUG.slice().sort((a, b) => s.k[a].y - s.k[b].y).forEach(k => {
      const q = s.k[k];
      ctx.fillStyle = 'rgba(60,70,110,.25)'; rect(q.x - 6, q.y - 1, 12, 2, 'rgba(60,70,110,.3)');
      ring(q.x, q.y, 6, CHARS[k].col);
      sprC(ctx, q.hit > 0 ? k + '_sit' : q.cd > 0.35 ? k + '_hit' : q.moving ? k + '_walk' : k + '_stand', Math.floor(G.time * 8) % 4, q.x, q.y, q.fx < 0);
      if (q.snow > 0.05) { const h = sprH(k); ctx.globalAlpha = Math.min(1, q.snow * 1.5); rect(q.x - 4, q.y - h + 1, 8, 4, '#ffffff'); rect(q.x - 3, q.y - h * 0.6, 6, 3, '#ffffff'); rect(q.x + 2, q.y - h + 4, 2, 2, '#e0e8ff'); ctx.globalAlpha = 1; }
      if (q.hit > 0) dazed(q.x, q.y - sprH(k) + 4);
    });
    s.balls.forEach(b => { disc(b.x, b.y, 2, '#ffffff'); ring(b.x, b.y, 2.5, CHARS[b.k].col); });
    chips(k => s.k[k].n);
    timeBar(s.t / this.durada);
  },
};
