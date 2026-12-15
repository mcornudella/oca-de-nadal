/* ===== MINIGAMES C: rhythm, luck, herding, and the reworked Tió and well ===== */

/* ---- LES DOTZE CAMPANADES: a grape on each stroke of the bell ---- */
MINIJOCS.campanades = {
  col: '#e8c030', emoji: '🔔', curt: 'Campanades', icona: 'campanades',
  titol: 'Les dotze campanades', instr: ['Toca RAÏM a cada campanada!', 'Una campanada, un gra de raïm.'],
  mando: { mode: 'pad', text: 'Un gra a cada campanada!', botons: [{ id: 'a', label: 'RAÏM!', color: 'verd' }] },
  init() {
    const s = { t: 0, done: false, strikes: [], k: {}, swing: 0, last: 0 };
    let t = 2.0; for (let i = 0; i < 12; i++) { s.strikes.push(t); t += 1.55 - i * 0.03; }
    JUG.forEach(k => s.k[k] = { n: 0, hit: new Set(), lock: 0, chew: 0, plan: s.strikes.map(() => Math.random() < 0.72 + 0.1 * aj(k) ? rnd(-0.1, 0.3) : null) });
    return s;
  },
  update(s, dt) {
    const prev = s.t; s.t += dt;
    s.strikes.forEach((st, i) => { if (prev < st && s.t >= st) { s.swing = 1; s.last = i + 1; sfx.bellStroke(i); } });
    s.swing = Math.max(0, s.swing - dt * 1.2);
    JUG.forEach(k => {
      const q = s.k[k]; q.lock = Math.max(0, q.lock - dt); q.chew = Math.max(0, q.chew - dt);
      let press = false;
      if (isHuman(k)) press = pr(k, 'a');
      else s.strikes.forEach((st, i) => { const p = q.plan[i]; if (p != null && prev < st + p && s.t >= st + p) press = true; });
      if (!press) return;
      if (q.lock > 0) return;
      const w1 = 0.3 * (1 + 0.8 * aj(k)), w2 = 0.5 * (1 + 0.8 * aj(k));
      const i = s.strikes.findIndex((st, j) => !q.hit.has(j) && s.t > st - w1 && s.t < st + w2);
      if (i >= 0) { q.hit.add(i); q.n++; q.chew = 0.4; sfx.pop(); fx(k, 'good', q.n); } else { q.lock = 0.3; pop(colX(JUG.indexOf(k)), 112, 'Massa aviat!', '#ffffff', '#5a3a2a'); }
    });
    if (s.t > s.strikes[11] + 1.4) s.done = true;
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  fmt: v => v + ' grans',
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, H, [[0, '#0e1236'], [0.7, '#2a2a6a'], [1, '#4a3a78']], 8);
      skyline(g, 120, '#1c1a3a', 31);
      // the bell tower
      dgrad(g, 130, 20, 60, 100, [[0, '#c8b898'], [1, '#8a7a5a']], 5);
      g.fillStyle = '#6a5a3a'; g.fillRect(126, 16, 68, 6); g.fillStyle = '#2a2014'; g.fillRect(146, 26, 28, 26);
      kerb(g, 118); panot(g, 0, 122, W, 58, '#6a6a7a'); lamp(g, 70, 124, 50); lamp(g, 250, 124, 50);
    }), 0, 0);
    // the bell, swinging
    const a = Math.sin(s.t * 9) * s.swing * 0.5;
    const bx = 160 + Math.round(a * 16), cl = 160 + Math.round(a * 30);
    rect(bx - 6, 28, 12, 3, '#b88820'); rect(bx - 8, 31, 16, 6, '#d8a830'); rect(bx - 9, 37, 18, 5, '#d8a830'); rect(bx - 11, 42, 22, 4, '#f4c840');
    rect(bx - 6, 31, 2, 10, '#f8e070'); rect(bx + 5, 31, 2, 11, '#a87818'); rect(bx - 11, 45.5, 22, 0.5, '#8a6010'); rect(cl - 1, 46, 3, 3, '#6a4a10');
    // the clock face, hands going round to twelve
    disc(160, 76, 15, '#f4f0e0'); ring(160, 76, 15, '#3a2a14', 2);
    for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; rect(160 + Math.sin(an) * 12, 76 - Math.cos(an) * 12, 1, 1, '#3a2a14'); }
    const mn = Math.min(1, s.t / 19);
    pline(160, 76, 160 + Math.sin((mn - 1) * 0.6) * 11, 76 - Math.cos((mn - 1) * 0.6) * 11, '#1a1010', 2);
    pline(160, 76, 160, 68, '#1a1010', 3); disc(160, 76, 1.5, '#c8342c');
    if (s.last && s.swing > 0.3) txt(String(s.last), 160, 94, { f: 'J', sz: 40, al: 'c', c: '#ffd84a', o: '#1a1020' });
    JUG.forEach((k, i) => {
      const q = s.k[k]; const cx = colX(i);
      sprC(ctx, q.chew > 0 ? k + '_hit' : k + '_stand', 0, cx, 156, false);
      if (q.chew > 0) txt('ñam!', cx, 118, { al: 'c', c: '#fff', o: CHARS[k].fosc });
      rect(cx - 16, 160, 32, 4, '#f4f4f4'); rect(cx - 14, 164, 28, 2, '#c8c8d0');
      for (let j = 0; j < 12 - q.n; j++) disc(cx - 11 + (j % 6) * 4, 157 - Math.floor(j / 6) * 3, 1.5, '#8ac848');
      nameTag(k, cx, 167);
    });
    chips(k => s.k[k].n);
  },
};

/* ---- EL TORTELL DE REIS: in turns, pick a slice; the little figure makes you king, the bean pays! ---- */
MINIJOCS.tortell = {
  col: '#c89048', emoji: '🎂', curt: 'Tortell', icona: 'tortell',
  titol: 'El tortell de Reis', instr: ['Per torns: tria un tros de tortell.', 'Qui troba la figureta és el rei!'], N: 8, CX: 160, CY: 96, noProva: true,
  mando(k, s) {
    if (s.phase === 'tria' && JUG[s.turn % JUG.length] === k) return { mode: 'pad', text: 'Tria un tros!', botons: [{ id: 'e', label: '◀' }, { id: 'a', label: 'AGAFA', color: 'verd' }, { id: 'd', label: '▶' }] };
    return { mode: 'espera', text: s.phase === 'tria' ? 'Tria ' + art(JUG[s.turn % JUG.length]) : 'Mira la tele!' };
  },
  init() {
    const idx = [...Array(this.N).keys()].sort(() => Math.random() - 0.5);
    const s = { t: 0, done: false, fig: idx[0], fava: idx[1], taken: {}, turn: 0, sel: 0, phase: 'tria', tt: 0, k: {}, rei: null };
    JUG.forEach(k => s.k[k] = { trossos: 0, fava: false, rei: false });
    s.sel = this.nextFree(s, -1, 1); return s;
  },
  // the ring cake, pixel by pixel at full resolution: each slice a top (golden) and a side (darker), the chosen one lifted
  cake(s) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 256; const g = c.getContext('2d'); const id = g.createImageData(320, 256), d = id.data;
    const put = (x, y, col) => { const i = (y * 320 + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; };
    const C = { side: [138, 90, 36], sideD: [106, 66, 24], top: [216, 154, 74], topL: [240, 190, 110], sel: [244, 200, 112], rim: [74, 44, 14], sugar: [255, 255, 255] };
    const vis = [...Array(this.N).keys()].filter(i => s.taken[i] == null || (s.phase === 'mostra' && i === s.sel));
    const inSlice = (X, Y, i) => {   // X, Y in game units from the centre
      const lift = i === s.sel ? (s.phase === 'mostra' ? 14 : 5) : 0, am = (i + 0.5) / this.N * Math.PI * 2 - Math.PI / 2;
      const x = X - Math.cos(am) * lift, y = Y - Math.sin(am) * lift * 0.8;
      const ro = (x / 52) ** 2 + (y / 42) ** 2, ri = (x / 22) ** 2 + (y / 18) ** 2; if (ro > 1 || ri < 1) return -1;
      let a = Math.atan2(y, x) + Math.PI / 2; if (a < 0) a += Math.PI * 2; const j = Math.floor(a / (Math.PI * 2) * this.N);
      return j === i ? ro : -1;
    };
    for (let py = 0; py < 256; py++) for (let px = 0; px < 320; px++) {
      const X = px / 2 - 80, Y = py / 2 - 64;
      for (const i of vis) {
        const top = inSlice(X, Y, i);
        if (top >= 0) { const edge = top > 0.86 || inSlice(X, Y - 0.5, i) < 0 || inSlice(X + 0.5, Y, i) < 0 || inSlice(X - 0.5, Y, i) < 0; put(px, py, edge ? C.rim : (i === s.sel && s.phase === 'tria') ? C.sel : (top < 0.45 && (px + py) % 9 === 0) ? C.topL : (((px * 7 + py * 13) % 53) === 0 ? C.sugar : C.top)); break; }
        if (inSlice(X, Y - 3, i) >= 0) { put(px, py, (px % 6 === 0) ? C.sideD : C.side); break; }
      }
    }
    g.putImageData(id, 0, 0);
    // candied fruit on each slice
    const fr = [[232, 64, 58], [63, 174, 74], [240, 138, 32]];
    vis.forEach(i => {
      const lift = i === s.sel ? (s.phase === 'mostra' ? 14 : 5) : 0, am = (i + 0.5) / this.N * Math.PI * 2 - Math.PI / 2;
      for (let j = 0; j < 3; j++) {
        const aa = (i + (j + 0.5) / 3) / this.N * Math.PI * 2 - Math.PI / 2, rr = 30 + (j % 2) * 10;
        const x = Math.round((80 + Math.cos(aa) * rr + Math.cos(am) * lift) * 2), y = Math.round((64 + Math.sin(aa) * rr * 0.8 + Math.sin(am) * lift * 0.8) * 2);
        const col = fr[(i + j) % 3]; g.fillStyle = 'rgb(' + col.map(v => v * 0.6 | 0).join(',') + ')'; g.fillRect(x - 3, y - 1, 7, 4); g.fillStyle = 'rgb(' + col.join(',') + ')'; g.fillRect(x - 3, y - 2, 6, 3); g.fillStyle = '#fff'; g.fillRect(x - 2, y - 2, 1, 1);
      }
    });
    c.lw = 160; c.lh = 128; return c;
  },
  nextFree(s, from, dir) { for (let i = 1; i <= this.N; i++) { const j = ((from + dir * i) % this.N + this.N) % this.N; if (s.taken[j] == null) return j; } return from; },
  update(s, dt) {
    s.t += dt; s.tt += dt;
    const k = JUG[s.turn % JUG.length];
    if (s.phase === 'mostra') {
      if (s.tt > 2.6) {
        if (s.rei || Object.keys(s.taken).length >= this.N) { s.done = true; return; }
        s.turn++; s.phase = 'tria'; s.tt = 0; s.sel = this.nextFree(s, s.sel, 1); JUG.forEach(o => P[o].bq = {}); refreshMando(s);
      }
      return;
    }
    let pick = false;
    if (isHuman(k)) {
      if (pr(k, 'e')) { s.sel = this.nextFree(s, s.sel, -1); sfx.step(); }
      if (pr(k, 'd')) { s.sel = this.nextFree(s, s.sel, 1); sfx.step(); }
      pick = pr(k, 'a') || s.tt > 14;
    } else {
      if (!s.cpuPlan) s.cpuPlan = { steps: Math.floor(rnd(0, 4)), next: 0.8 };
      s.cpuPlan.next -= dt;
      if (s.cpuPlan.next <= 0) { if (s.cpuPlan.steps > 0) { s.cpuPlan.steps--; s.sel = this.nextFree(s, s.sel, 1); sfx.step(); s.cpuPlan.next = 0.45; } else { pick = true; } }
    }
    if (pick) {
      s.cpuPlan = null; s.taken[s.sel] = k; s.k[k].trossos++; s.phase = 'mostra'; s.tt = 0;
      if (s.sel === s.fig) { s.k[k].rei = true; s.rei = k; sfx.win(); fx(k, 'win', 1); confettiMJ(160, 80); }
      else if (s.sel === s.fava) { s.k[k].fava = true; sfx.oca(); fx(k, 'bad', 0); } else sfx.land();
      refreshMando(s);
    }
  },
  scores(s) { const o = {}; JUG.forEach(k => { const q = s.k[k]; o[k] = q.rei ? 10 : q.fava ? 0 : 1; }); return o; },
  fmt: (v) => v >= 10 ? 'rei!' : v === 0 ? 'la fava!' : 'un tros',
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, H, [[0, '#6a3a3a'], [1, '#3a1e22']], 6);
      cfill(g, '#c8c0b0', t => t.ellipse(160, 102, 130, 62, 0, 0, 7)); cfill(g, '#f4f0e8', t => t.ellipse(160, 100, 130, 62, 0, 0, 7));
      for (let a = 0; a < 6.28; a += 0.2) { g.fillStyle = '#c8342c'; g.fillRect(Math.round(160 + Math.cos(a) * 126), Math.round(100 + Math.sin(a) * 59), 2, 2); }
      cfill(g, '#b8b4c8', t => t.ellipse(160, 101, 66, 54, 0, 0, 7)); cfill(g, '#e8e4f0', t => t.ellipse(160, 98, 66, 54, 0, 0, 7));
    }), 0, 0);
    const k = JUG[s.turn % JUG.length];
    const key = JSON.stringify([s.taken, s.sel, s.phase]);
    if (this._ck !== key) { this._ck = key; this._cake = this.cake(s); }
    ctx.drawImage(this._cake, this.CX - 80, this.CY - 64, 160, 128);
    if (s.phase === 'mostra') {
      const am = (s.sel + 0.5) / this.N * Math.PI * 2 - Math.PI / 2; const x = this.CX + Math.cos(am) * 50, y = this.CY + Math.sin(am) * 40 - 12;
      if (s.sel === s.fig) { rect(x - 3, y - 4, 6, 8, '#f4c430'); rect(x - 4, y - 7, 8, 3, '#f4c430'); rect(x - 2, y - 2, 1, 1, '#1a1a1a'); txt(Art(k) + ' és el rei!', 160, 8, { f: 'J', al: 'c', c: '#ffd84a', o: '#1a1020' }); }
      else if (s.sel === s.fava) { disc(x, y, 3, '#8a5a2a'); txt('La fava! Paga el tortell!', 160, 8, { f: 'J', al: 'c', c: '#fff', o: '#1a1020' }); }
      else txt('Res! Bon profit!', 160, 8, { f: 'J', al: 'c', c: '#fff', o: '#1a1020' });
    } else txt('Tria ' + art(k), 160, 8, { f: 'J', al: 'c', c: '#fff', o: CHARS[k].fosc });
    JUG.forEach((o, i) => {
      const x = [26, 294, 26, 294][i], y = [90, 90, 172, 172][i];
      sprC(ctx, o === k && s.phase === 'tria' ? o + '_wave' : o + '_stand', Math.floor(G.time * 3) % 2, x, y, i % 2 === 1);
      const q = s.k[o]; const h = sprH(o);
      if (q.rei) { rect(x - 5, y - h - 4, 10, 4, '#f4c430'); rect(x - 5, y - h - 6, 2, 2, '#f4c430'); rect(x - 1, y - h - 7, 2, 3, '#f4c430'); rect(x + 3, y - h - 6, 2, 2, '#f4c430'); }
      if (q.fava) txt('fava', x, y - h - 12, { al: 'c', c: '#f4d0a0', o: '#3a1a0a' });
      nameTag(o, x, y + 1 > 170 ? y - h - 26 : y + 2);
    });
  },
};

/* ---- ELS PASTORETS: herd the sheep into the fold; the devils scare them ---- */
MINIJOCS.pastorets = {
  col: '#7ab03a', emoji: '🐑', curt: 'Pastorets', icona: 'pastorets',
  titol: 'Els Pastorets', instr: ['Inclina el mòbil per moure el pastor', 'i porta les ovelles a la pleta!'], durada: 32,
  PEN: { x0: 138, x1: 182, y0: 96, y1: 132 },
  mando: PAD_TILT('Porta les ovelles a la pleta!'),
  init() {
    const s = { t: 0, done: false, sheep: [], devils: [], nextDevil: 6, k: {} };
    for (let i = 0; i < 12; i++) { let x, y; do { x = rnd(20, 300); y = rnd(40, 168); } while (x > 110 && x < 210 && y > 80 && y < 150); s.sheep.push({ x, y, vx: 0, vy: 0, pen: null }); }
    JUG.forEach((k, i) => s.k[k] = { x: [40, 280, 40, 280][i], y: [50, 50, 160, 160][i], n: 0, tgt: null, cx: 0, cy: 0, flip: i % 2 === 1 });
    return s;
  },
  inPen(x, y) { const p = this.PEN; return x > p.x0 + 3 && x < p.x1 - 3 && y > p.y0 + 3 && y < p.y1 - 1; },
  update(s, dt) {
    s.t += dt;
    const free = s.sheep.filter(sh => !sh.pen);
    if (!free.length || s.t >= this.durada) { s.done = true; return; }
    const pcx = (this.PEN.x0 + this.PEN.x1) / 2, pcy = (this.PEN.y0 + this.PEN.y1) / 2;
    JUG.forEach(k => {
      const q = s.k[k]; let vx, vy;
      if (isHuman(k)) { const t = tiltOf(k); vx = t.x * 80; vy = t.y * 80; }
      else {
        if (!q.tgt || q.tgt.pen) q.tgt = free.slice().sort((a, b) => dist(q.x, q.y, a.x, a.y) - dist(q.x, q.y, b.x, b.y))[Math.floor(Math.random() * Math.min(2, free.length))];
        const sh = q.tgt; const dx = sh.x - pcx, dy = sh.y - pcy, d = Math.hypot(dx, dy) || 1;
        const gx = sh.x + dx / d * 14, gy = sh.y + dy / d * 14; const ex = gx - q.x, ey = gy - q.y, e = Math.hypot(ex, ey) || 1;
        vx = ex / e * 62; vy = ey / e * 62;
      }
      q.x = clamp(q.x + vx * dt, 8, 312); q.y = clamp(q.y + vy * dt, 52, 174); if (Math.abs(vx) > 5) q.flip = vx < 0; q.moving = Math.hypot(vx, vy) > 8;
    });
    s.nextDevil -= dt;
    if (s.nextDevil <= 0) { s.nextDevil = rnd(6, 9); const l = Math.random() < 0.5; s.devils.push({ x: l ? -10 : 330, y: rnd(50, 160), vx: l ? 50 : -50, t: 0 }); sfx.oca(); }
    s.devils.forEach(d => { d.x += d.vx * dt; d.t += dt; }); s.devils = s.devils.filter(d => d.x > -20 && d.x < 340);
    s.sheep.forEach(sh => {
      if (sh.pen) return;
      let fx = 0, fy = 0;
      JUG.forEach(k => { const q = s.k[k]; const d = dist(sh.x, sh.y, q.x, q.y); if (d < 30 && d > 0.1) { fx += (sh.x - q.x) / d * (30 - d) * 3.2; fy += (sh.y - q.y) / d * (30 - d) * 3.2; } });
      s.devils.forEach(dv => { const d = dist(sh.x, sh.y, dv.x, dv.y); if (d < 44 && d > 0.1) { fx += (sh.x - dv.x) / d * (44 - d) * 4; fy += (sh.y - dv.y) / d * (44 - d) * 4; } });
      if (Math.random() < dt) { sh.wx = rnd(-8, 8); sh.wy = rnd(-8, 8); }
      sh.vx += (fx + (sh.wx || 0)) * dt; sh.vy += (fy + (sh.wy || 0)) * dt; sh.vx *= 1 - 2.5 * dt; sh.vy *= 1 - 2.5 * dt;
      const sp = Math.hypot(sh.vx, sh.vy); if (sp > 60) { sh.vx *= 60 / sp; sh.vy *= 60 / sp; }
      sh.x = clamp(sh.x + sh.vx * dt, 6, 314); sh.y = clamp(sh.y + sh.vy * dt, 40, 174);
      if (this.inPen(sh.x, sh.y)) {
        const k = JUG.slice().sort((a, b) => dist(sh.x, sh.y, s.k[a].x, s.k[a].y) - dist(sh.x, sh.y, s.k[b].x, s.k[b].y))[0];
        sh.pen = dist(sh.x, sh.y, s.k[k].x, s.k[k].y) < 60 ? k : 'sola'; if (sh.pen !== 'sola') s.k[k].n++; sfx.pop();
      }
    });
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  draw(s) {
    const p = this.PEN;
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, 34, [[0, '#7ab0e8'], [1, '#c8dcf0']], 4);
      dgrad(g, 0, 26, W, H - 26, [[0, '#7aa84a'], [1, '#4a8a34']], 6);
      const r = seedR(21);
      for (let x = -10; x < W; x += 26) { const h = 10 + Math.floor(r() * 8); g.fillStyle = '#4a6a8a'; g.fillRect(x, 30 - h, 30, h); g.fillStyle = '#e8eef8'; g.fillRect(x + 8, 30 - h, 10, 3); }   // far mountains with snow
      meadow(g, 30, H, '#6a9a44', 320);
      for (let x = 4; x < W; x += 44) { g.fillStyle = '#2a5a2a'; g.fillRect(x, 30, 12, 8); g.fillStyle = '#3a7a3a'; g.fillRect(x + 2, 28, 8, 6); g.fillStyle = '#4a3020'; g.fillRect(x + 5, 38, 2, 3); }   // a row of bushes
      for (let i = 0; i < 6; i++) { const x = r() * W, y = 40 + r() * 130; g.fillStyle = '#8a8a90'; g.fillRect(x, y, 6, 4); }
      // the fold: a wooden fence with gaps
      g.fillStyle = '#6a8a3a'; g.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
      g.fillStyle = '#7a5030';
      for (let x = p.x0; x <= p.x1; x += 6) { if (Math.abs(x - 160) > 8) { g.fillRect(x, p.y0 - 3, 2, 6); g.fillRect(x, p.y1 - 3, 2, 6); } }
      for (let y = p.y0; y <= p.y1; y += 6) { if (Math.abs(y - 114) > 6) { g.fillRect(p.x0 - 1, y, 2, 4); g.fillRect(p.x1 - 1, y, 2, 4); } }
      g.txt('PLETA', 148, 110, { c: '#2a3a14' });
    }), 0, 0);
    const things = [];
    s.sheep.forEach(sh => things.push({ y: sh.y, f: () => {
      const x = Math.round(sh.x), y = Math.round(sh.y);
      const left = sh.vx < 0, st = Math.hypot(sh.vx, sh.vy) > 8 ? Math.floor(G.time * 8) % 2 : 0;
      drawProp('sheep' + (left ? 'l' : 'r') + st, 16, 10, 8, 8, x, y, () => {
        rect(-4, -5, 8, 5, '#d8d8e0'); rect(-4, -6, 8, 5, '#f4f4f0'); for (let i = -4; i < 4; i += 2) rect(i, -7, 2, 1, '#ffffff'); rect(-5, -5, 1, 3, '#f4f4f0'); rect(4, -5, 1, 3, '#e0e0e8');
        const fx = left ? -7 : 3; rect(fx, -6, 4, 3, '#2a2a2a'); rect(left ? fx : fx + 3, -6, 1, 1, '#ffffff'); rect(left ? fx + 3 : fx - 1, -6, 1, 1, '#2a2a2a');
        rect(-3, -1, 1, 2 + st, '#2a2a2a'); rect(2, -1, 1, 3 - st, '#2a2a2a');
      });
      if (sh.pen && sh.pen !== 'sola') rect(x - 1, y - 7, 2, 1, CHARS[sh.pen].col);
    } }));
    JUG.forEach(k => { const q = s.k[k]; things.push({ y: q.y, f: () => { ring(q.x, q.y, 6, CHARS[k].col); sprC(ctx, q.moving ? k + '_walk' : k + '_stand', q.moving ? Math.floor(G.time * 8) % 4 : 0, q.x, q.y, q.flip); const h = sprH(k); rect(q.x + (q.flip ? -7 : 6), q.y - h + 4, 1, h - 4, '#7a5030'); } }); });
    s.devils.forEach(d => things.push({ y: d.y, f: () => {
      const x = Math.round(d.x), y = Math.round(d.y), hop = Math.abs(Math.sin(d.t * 8)) * 3;
      const r = d.vx > 0;
      drawProp('devil' + (r ? 'r' : 'l'), 20, 30, 10, 27, x, y - hop, () => {
        rect(-4, -14, 8, 10, '#c8241a'); rect(-4, -14, 8, 1, '#f04a3a'); rect(2, -13, 2, 9, '#981410');
        rect(-3, -20, 6, 6, '#d83a2a'); rect(-3, -20, 6, 1, '#f06a5a'); rect(-4, -22, 2, 3, '#1a1a1a'); rect(2, -22, 2, 3, '#1a1a1a'); rect(-4, -23, 1, 1, '#1a1a1a'); rect(3, -23, 1, 1, '#1a1a1a');
        rect(-2, -18, 1, 1, '#ffe040'); rect(1, -18, 1, 1, '#ffe040'); rect(-2, -16, 4, 1, '#3a0a0a'); rect(-1, -15, 2, 1, '#ffffff');
        rect(-3, -4, 2, 4, '#1a1a1a'); rect(1, -4, 2, 4, '#1a1a1a');
        rect(r ? -7 : 5, -10, 3, 1, '#c8241a'); rect(r ? -8 : 7, -11, 1, 1, '#c8241a'); rect(r ? -9 : 8, -12, 2, 2, '#c8241a');   // the tail
        rect(r ? 6 : -7, -24, 1, 18, '#5a5a62'); rect(r ? 5 : -8, -26, 3, 1, '#8a8a92'); rect(r ? 5 : -8, -27, 1, 2, '#8a8a92'); rect(r ? 7 : -6, -27, 1, 2, '#8a8a92'); rect(r ? 6 : -7, -28, 1, 2, '#8a8a92');
        rect(r ? 4 : -5, -12, 2, 2, '#d83a2a');
      });
    } }));
    things.sort((a, b) => a.y - b.y).forEach(t => t.f());
    chips(k => s.k[k].n);
    timeBar(s.t / this.durada);
  },
};

/* ---- CAGA TIÓ (reworked): hit on the beat; bashing away doesn't help ---- */
MINIJOCS.tio = {
  col: '#a8642a', emoji: '🪵', curt: 'Caga Tió', icona: 'tio',
  titol: 'Caga Tió', instr: ['Pica el Tió quan el bastó arribi', 'al cercle, cantant la cançó!'], BEAT: 0.78, NB: 16, FALL: 1.6, HITY: 100,
  // the song of the Tió (an original tune), one note per syllable, with a little band on the beat
  MEL: [67, 67, 69, 71, 67, 67, 69, 71, 69, 67, 74, 76, 74, 76, 74, 79], BAIX: [43, 50, 43, 50, 48, 50, 43, 50, 48, 50, 43, 48, 50, 48, 50, 43],
  beatSound(i) {
    if (!AC) return; const t = AC.currentTime + 0.01, half = this.BEAT / 2;
    note('bell', this.MEL[i] + 12, t, 0.5, 0.7, 0.1); note('flute', this.MEL[i], t, this.BEAT * 0.8, 0.6, -0.1);
    note('pizz', this.BAIX[i], t, 0.3, 0.8); note('kick', 60, t, 0.2, 0.6); note('wood', 70, t, 0.08, 0.6);
    note('jingle', 60, t + half, 0.2, 0.5, 0.3); note('pizz', this.BAIX[i] + 12, t + half, 0.2, 0.5);
    if (i === this.NB - 1) { note('crash', 60, t, 1.5, 0.6); note('brass', 79, t, 0.8, 0.6); note('brass', 74, t, 0.8, 0.5); }
  },
  VERS: ['Ca', 'ga', 'ti', 'ó,', 'a', 've', 'lla', 'nes', 'i', 'tor', 'ró!', 'Pi', 'ca,', 'pi', 'ca,', 'Ti-ó!'],
  mando: { mode: 'pad', flick: true, text: 'Pica al ritme!', botons: [{ id: 'a', label: 'PICA!' }] },
  init() {
    const s = { t: 0, done: false, beats: [], k: {} };
    for (let i = 0; i < this.NB; i++) s.beats.push(1.6 + i * this.BEAT);
    JUG.forEach(k => s.k[k] = { regals: 0, hit: new Set(), lock: 0, anim: 0, pops: [], plan: s.beats.map(() => Math.random() < 0.7 + 0.1 * aj(k) ? rnd(-0.08, 0.12) : null), ok: 0 });
    return s;
  },
  update(s, dt) {
    const prev = s.t; s.t += dt;
    s.beats.forEach((b, i) => { if (prev < b && s.t >= b) this.beatSound(i); });
    JUG.forEach(k => {
      const q = s.k[k]; q.lock = Math.max(0, q.lock - dt); q.anim = Math.max(0, q.anim - dt * 5); q.ok = Math.max(0, q.ok - dt);
      q.pops.forEach(p => p.t += dt); q.pops = q.pops.filter(p => p.t < 0.6);
      let press = false;
      if (isHuman(k)) press = pr(k, 'a');
      else s.beats.forEach((b, i) => { const p = q.plan[i]; if (p != null && prev < b + p && s.t >= b + p) press = true; });
      if (!press) return;
      q.anim = 1;
      if (q.lock > 0) return;
      const w = 0.24 * (1 + 1.0 * aj(k));
      const i = s.beats.findIndex((b, j) => !q.hit.has(j) && Math.abs(s.t - b) < w);
      if (i >= 0) { q.hit.add(i); q.regals++; q.ok = 0.3; q.pops.push({ t: 0, c: COLS_REGAL[q.regals % 6] }); sfx.pop(); fx(k, 'good', q.regals); if (Math.abs(s.t - s.beats[i]) < 0.08) pop(colX(JUG.indexOf(k)), 86, 'Perfecte!', '#fff2a0', CHARS[k].fosc); }
      else { q.lock = 0.28; pop(colX(JUG.indexOf(k)), 86, 'Ups!', '#ffffff', '#5a3a2a'); }
    });
    if (s.t > s.beats[this.NB - 1] + 1) s.done = true;
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].regals); return o; },
  fmt: v => v + ' regals',
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, 130, [[0, '#5a2a2a'], [1, '#8a4a34']], 6);
      for (let x = 0; x < W; x += 16) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 8, 100); }   // wallpaper stripes
      for (let x = 8; x < W; x += 16) for (let y = 20; y < 100; y += 12) { g.fillStyle = 'rgba(255,220,160,.12)'; g.fillRect(x + 3, y, 2, 2); }
      wainscot(g, 100, 30, '#5a2a1c');
      fireplace(g, 132, 130);
      g.fillStyle = '#3a2416'; g.fillRect(16, 30, 40, 30); dgrad(g, 19, 33, 34, 24, [[0, '#101a48'], [1, '#3a3a7a']], 4); g.fillStyle = '#3a2416'; g.fillRect(35, 33, 1, 24); g.fillRect(19, 44, 34, 1); g.fillStyle = '#e8eaf8'; g.fillRect(19, 55, 34, 2);   // the window
      g.fillStyle = '#c8a040'; g.fillRect(262, 34, 30, 24); g.fillStyle = '#3a6a8a'; g.fillRect(265, 37, 24, 18); g.fillStyle = '#e8eaf8'; g.fillRect(265, 49, 24, 6); g.fillStyle = '#2a5a2a'; g.fillRect(270, 42, 3, 7); g.fillRect(280, 40, 3, 9);   // a snowy picture
      for (let x = 6; x < W; x += 10) { g.fillStyle = '#2a4a2a'; g.fillRect(x, 6 + Math.round(Math.sin(x / 20) * 2), 10, 2); g.fillStyle = ['#ff4a4a', '#ffd84a', '#4ad8ff', '#7aff7a'][(x / 10) % 4]; g.fillRect(x + 4, 9 + Math.round(Math.sin(x / 20) * 2), 2, 3); }
      planks(g, 130, 50, '#7a4a2a');
    }), 0, 0);
    JUG.forEach((k, i) => {
      const q = s.k[k]; const cx = colX(i), fy = 160;
      // the falling sticks (notes) towards the hit mark
      rect(cx - 1, 22, 2, this.HITY - 22, 'rgba(0,0,0,.25)');
      ring(cx, this.HITY, 6, q.ok > 0 ? '#ffd84a' : '#f4e0c0', 2);
      s.beats.forEach((b, j) => {
        if (q.hit.has(j)) return; const y = this.HITY - (b - s.t) / this.FALL * (this.HITY - 22);
        if (y < 18 || y > this.HITY + 10) return; rect(cx - 5, y - 1, 10, 3, '#7a4a22'); rect(cx - 5, y - 1, 10, 1, '#a8703a');
      });
      for (let j = 0; j < Math.min(q.regals, 18); j++) present(cx + 6 + (j % 3) * 6, fy - 6 - Math.floor(j / 3) * 6, COLS_REGAL[j % 6], 6);
      drawTio(cx + 2, fy, q.anim);
      sprC(ctx, q.anim > 0.4 ? k + '_hit' : k + '_stand', 0, cx - 22, fy + 4, false);
      const hx = cx - 15, hy = q.anim > 0.4 ? fy - 30 : fy - 14; const tx = q.anim > 0.4 ? cx - 8 : cx - 2, ty = q.anim > 0.4 ? fy - 42 : fy - 16;
      pline(hx, hy, tx, ty, '#7a4a22', 3); pline(hx, hy - 0.5, tx, ty - 0.5, '#a8703a', 1);
      q.pops.forEach(p => present(cx + 10, fy - 18 - p.t * 40, p.c, 5));
      if (q.ok > 0) txt('Caga tió!', cx, 112, { al: 'c', c: '#ffd84a', sh: '#000' });
      nameTag(k, cx, 166);
    });
    // the verse, syllable by syllable on the beat (karaoke)
    const cur = s.beats.findIndex(b => s.t < b + this.BEAT / 2);
    const line = cur < 11 ? [0, 11] : [11, 16]; let x = 160 - (line[1] - line[0]) * (line[0] ? 13 : 9.5);
    for (let j = line[0]; j < line[1]; j++) { const sy = this.VERS[j], now = j === cur; const w = txt(sy, x, 26 - (now ? 3 : 0), { f: 'J', sz: 20, c: j < cur ? '#ffd84a' : now ? '#ffffff' : '#8a6a5a', o: '#1a0a0a', deep: now ? '#c8342c' : null }); x += w + (/[,!ó]$/.test(sy) ? 8 : 3); }
    chips(k => s.k[k].regals);
  },
};

