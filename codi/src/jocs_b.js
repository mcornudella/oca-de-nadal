/* ===== MINIGAMES B: balance, skill and searching ===== */

/* ---- ELS CANELONS DE SANT ESTEVE: in turns, keep the tray level by tilting; the others send the cat ---- */
MINIJOCS.canelons = {
  col: '#e07a3a', emoji: '🍽️', curt: 'Canelons', icona: 'canelons',
  titol: 'Els canelons de Sant Esteve', instr: ['Per torns: porta la safata a taula', 'inclinant el mòbil. Que no caiguin!'], X0: 60, X1: 262, VEL: 30, noProva: true,
  mando(k, s) {
    if (s.phase !== 'walk') return { mode: 'espera', text: 'Mira la tele!' };
    const act = JUG[s.turn];
    if (k === act) return { mode: 'pad', tilt: true, text: 'Mantén la safata plana!' };
    return { mode: 'pad', text: s.cats[k] < 2 ? 'Envia el gat! (' + (2 - s.cats[k]) + ')' : 'Ja no queden gats', botons: s.cats[k] < 2 ? [{ id: 'miau', label: 'MIAU!', color: 'verd' }] : [] };
  },
  init() {
    const s = { t: 0, done: false, turn: 0, phase: 'walk', tt: 0, cats: {}, gat: null, k: {}, fallen: [] };
    JUG.forEach(k => { s.cats[k] = 0; s.k[k] = { n: null }; });
    this.startTurn(s); return s;
  },
  startTurn(s) { Object.assign(s, { x: this.X0, w: 0, a: 0, over: 0, n: 5, c: 0, tt: 0, phase: 'walk', ph: rnd(0, 6) }); s.gat = null; JUG.forEach(k => P[k].bq = {}); },
  update(s, dt) {
    s.t += dt; s.fallen.forEach(f => { f.t += dt; });
    if (s.phase === 'switch') {
      s.tt -= dt;
      if (s.tt <= 0) { s.turn++; if (s.turn >= JUG.length) { s.done = true; return; } this.startTurn(s); refreshMando(s); }
      return;
    }
    const k = JUG[s.turn]; const help = 1 / (1 + aj(k));
    s.tt += dt; s.x += this.VEL * dt;
    // the wobble: slow waves plus the cat
    const d = (Math.sin(s.tt * 1.6 + s.ph) * 0.55 + Math.sin(s.tt * 2.7 + s.ph * 2) * 0.35) * help;
    s.w += d * dt * 1.4; s.w *= 1 - 0.25 * dt;
    // the others send the cat (two each)
    JUG.forEach(o => {
      if (o === k) return;
      const want = isHuman(o) ? pr(o, 'miau') : (Math.random() < 0.12 * dt);
      if (want && s.cats[o] < 2 && !s.gat && s.x < this.X1 - 40) { s.cats[o]++; s.gat = { x: 330, from: o, kicked: false }; sfx.oca(); refreshMando(s); }
    });
    if (s.gat) {
      s.gat.x -= 130 * dt;
      if (!s.gat.kicked && s.gat.x < s.x + 4) { s.gat.kicked = true; s.w += (Math.random() < 0.5 ? -1 : 1) * 0.45 * help; }
      if (s.gat.x < -20) s.gat = null;
    }
    // the player's tilt moves the tray: keep it level
    let c;
    if (isHuman(k)) c = tiltOf(k).x; else s.c = cpuSteer(s.c, clamp(-s.w / 0.75, -1, 1) * 0.92, dt * 1.6), c = s.c;
    s.c = c; s.a = clamp(s.w + c * 0.75, -1, 1);
    if (Math.abs(s.a) > 0.36) s.over += dt; else s.over = Math.max(0, s.over - dt * 0.7);
    if (s.over > 0.5 * (1 + aj(k)) && s.n > 0) { s.n--; s.over = 0; s.w *= 0.5; s.fallen.push({ x: s.x + 8 * Math.sign(s.a), t: 0, dir: Math.sign(s.a) }); sfx.ploof(); pop(s.x, 100, ['Patapam!', 'Uiii!', 'Oh, no!'][s.n % 3], '#ffffff', '#c8342c'); fx(k, 'bad', s.n); }
    if (s.x >= this.X1 || s.n === 0) { s.k[k].n = s.n; s.phase = 'switch'; s.tt = 1.8; if (s.n) { sfx.win(); fx(k, 'win', s.n); } refreshMando(s); }
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n || 0); return o; },
  fmt: v => v + ' canelons',
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, 130, [[0, '#e8d4a8'], [1, '#c8a878']], 5);
      for (let x = 0; x < W; x += 40) { g.fillStyle = 'rgba(120,80,40,.15)'; g.fillRect(x, 0, 2, 130); }
      // the kitchen door on the left, with tiles
      g.fillStyle = '#3a2a1a'; g.fillRect(4, 64, 34, 70); for (let y = 66; y < 132; y += 6) for (let x = 6; x < 36; x += 6) { g.fillStyle = ((x + y) / 6) % 2 ? '#e8eef4' : '#a8c8e0'; g.fillRect(x, y, 5, 5); }
      g.txt('CUINA', 6, 54, { c: '#3a2416' });
      // the table on the right, laid for Sant Esteve
      g.fillStyle = '#f4f0e8'; g.fillRect(268, 108, 52, 8); g.fillStyle = '#c8342c'; for (let x = 268; x < 320; x += 6) g.fillRect(x, 110, 3, 3);
      g.fillStyle = '#6a4424'; g.fillRect(272, 116, 3, 18); g.fillRect(312, 116, 3, 18);
      for (let x = 274; x < 318; x += 14) { g.fillStyle = '#ffffff'; g.fillRect(x, 105, 10, 3); }
      g.txt('TAULA', 280, 94, { c: '#3a2416' });
      // a garland and a picture
      for (let x = 50; x < 260; x += 8) { g.fillStyle = '#2a6a2a'; g.fillRect(x, 14 + Math.round(Math.sin(x / 25) * 3), 8, 2); g.fillStyle = ['#e8403a', '#ffd84a'][(x / 8) % 2]; g.fillRect(x + 3, 16 + Math.round(Math.sin(x / 25) * 3), 2, 2); }
      g.fillStyle = '#5a3a1a'; g.fillRect(130, 34, 50, 34); dgrad(g, 133, 37, 44, 28, [[0, '#7ab0e8'], [1, '#e8f0f8']], 3);
      planks(g, 130, 50, '#9a6a3a');
    }), 0, 0);
    s.fallen.forEach(f => { const y = Math.min(158, 112 + f.t * f.t * 200); const x = f.x + f.dir * Math.min(1, f.t * 2) * 10; rect(x - 3, y, 7, 3, '#f0e0b0'); rect(x - 2, y - 1, 5, 1, '#d8443a'); });
    if (s.turn < JUG.length) {
      const k = JUG[s.turn]; const fy = 160, x = s.x;
      const walking = s.phase === 'walk';
      sprC(ctx, walking ? k + '_walk' : k + '_wave', walking ? Math.floor(s.tt * 6) % 4 : Math.floor(G.time * 3) % 2, x, fy, false);
      // the tray, tilted
      const h = sprH(k), ty = Math.round(fy - h * 0.62), tx = x + 9;
      for (let i = -10; i <= 10; i++) rect(tx + i, ty + Math.round(i * s.a * 0.55), 1, 2, '#b8bcc8');
      for (let j = 0; j < s.n; j++) { const i = -7 + j * 3; const yy = ty + Math.round(i * s.a * 0.55) - 3; rect(tx + i - 1, yy, 3, 3, '#f0e0b0'); rect(tx + i - 1, yy, 3, 1, '#d8443a'); }
      if (s.over > 0.2 && walking) txt('Uiii!', x, fy - h - 16, { al: 'c', c: '#fff', o: '#c8342c' });
      txt('Torn ' + de(k), 160, 22, { f: 'J', al: 'c', c: '#fff', o: CHARS[k].fosc });
      if (!walking) txt(s.k[k].n ? s.k[k].n + ' canelons a taula!' : 'Oh! Tots per terra!', 160, 44, { al: 'c', c: '#fff6b0', o: '#1a1020' });
    }
    if (s.gat) { const gx = Math.round(s.gat.x); rect(gx - 5, 154, 10, 5, '#3a3a3a'); rect(gx - 7, 151, 4, 4, '#3a3a3a'); rect(gx - 7, 150, 1, 1, '#3a3a3a'); rect(gx - 4, 150, 1, 1, '#3a3a3a'); rect(gx + 5, 151, 4, 1, '#3a3a3a'); rect(gx - 6, 152, 1, 1, '#f4d040'); for (let i = 0; i < 4; i++) rect(gx - 4 + i * 3, 159, 1, 2, '#3a3a3a'); txt('Miau!', gx, 138, { al: 'c', c: '#fff', o: CHARS[s.gat.from].fosc }); }
    chips(k => s.k[k].n == null ? '-' : s.k[k].n);
  },
};

/* ---- LA PILOTA DE L'ESCUDELLA: a tilt maze for the big meatball ---- */
MINIJOCS.pilota = {
  col: '#6a5aa8', emoji: '🍲', curt: 'Pilota', icona: 'pilota',
  titol: "La pilota de l'escudella", instr: ['Inclina el mòbil per portar la pilota', "fins a l'olla. Compte amb els forats!"], durada: 32,
  BW: 72, BH: 120, BY: 46,
  WALLS: [[0, 30, 52, 4], [20, 60, 52, 4], [0, 90, 52, 4]],
  HOLES: [[30, 22], [44, 46], [26, 79], [38, 112]],
  START: [10, 12], POT: [12, 106],
  WP: [[62, 13], [62, 47], [10, 47], [10, 77], [62, 77], [62, 104], [12, 106]],
  mando: PAD_TILT('Porta la pilota a l\'olla!'),
  init() { const s = { t: 0, done: false, k: {} }; JUG.forEach(k => s.k[k] = { x: this.START[0], y: this.START[1], vx: 0, vy: 0, fall: 0, fin: null, wp: 0, cx: 0, cy: 0, falls: 0 }); return s; },
  update(s, dt) {
    s.t += dt; let all = true;
    JUG.forEach(k => {
      const q = s.k[k]; if (q.fin != null) return; all = false;
      if (q.fall > 0) { q.fall -= dt; if (q.fall <= 0) { q.x = this.START[0]; q.y = this.START[1]; q.vx = q.vy = 0; q.wp = 0; } return; }
      let tx, ty;
      if (isHuman(k)) { const t = tiltOf(k); tx = t.x; ty = t.y; }
      else {
        const w = this.WP[q.wp]; if (dist(q.x, q.y, w[0], w[1]) < 6 && q.wp < this.WP.length - 1) q.wp++;
        const dx = w[0] - q.x, dy = w[1] - q.y, d = Math.hypot(dx, dy) || 1; const sp = 26;
        q.cx = cpuSteer(q.cx, clamp((dx / d * sp - q.vx) * 0.06, -1, 1), dt * 2); q.cy = cpuSteer(q.cy, clamp((dy / d * sp - q.vy) * 0.06, -1, 1), dt * 2); tx = q.cx; ty = q.cy;
      }
      const acc = 150 * (1 - 0.2 * aj(k));
      q.vx += tx * acc * dt; q.vy += ty * acc * dt; q.vx *= 1 - 1.6 * dt; q.vy *= 1 - 1.6 * dt;
      const sp = Math.hypot(q.vx, q.vy); if (sp > 70) { q.vx *= 70 / sp; q.vy *= 70 / sp; }
      this.move(q, q.vx * dt, 0); this.move(q, 0, q.vy * dt);
      const hr = 4.5 * (1 - 0.35 * aj(k));
      const bx = colX(JUG.indexOf(k), 79) - 36 + q.x;
      if (this.HOLES.some(h => dist(q.x, q.y, h[0], h[1]) < hr)) { q.fall = 0.6; q.falls++; sfx.ploof(); pop(bx, this.BY + q.y - 6, 'Ai!', '#ffffff', CHARS[k].fosc); fx(k, 'bad', 0); }
      if (dist(q.x, q.y, this.POT[0], this.POT[1]) < 7 * (1 + 0.3 * aj(k))) { q.fin = s.t; sfx.win(); fx(k, 'win', 1); pop(bx, this.BY + q.y - 10, 'Xup!', '#fff2a0', CHARS[k].fosc); }
    });
    if (all || s.t >= this.durada) s.done = true;
  },
  move(q, dx, dy) {
    const r = 3; q.x += dx; q.y += dy;
    const solids = this.WALLS.concat([[-10, -10, this.BW + 20, 13], [-10, this.BH - 3, this.BW + 20, 13], [-10, 0, 13, this.BH], [this.BW - 3, 0, 13, this.BH]]);
    for (const [wx, wy, ww, wh] of solids) {
      if (q.x + r > wx && q.x - r < wx + ww && q.y + r > wy && q.y - r < wy + wh) {
        if (dx > 0) { q.x = wx - r; q.vx *= -0.3; } else if (dx < 0) { q.x = wx + ww + r; q.vx *= -0.3; }
        if (dy > 0) { q.y = wy - r; q.vy *= -0.3; } else if (dy < 0) { q.y = wy + wh + r; q.vy *= -0.3; }
      }
    }
  },
  scores(s) { const o = {}; JUG.forEach(k => { const q = s.k[k]; o[k] = q.fin != null ? Math.round(1000 - q.fin * 10) : q.wp * 10 + (q.fall > 0 ? 0 : 1); }); return o; },
  fmt: v => v >= 500 ? fmtTemps(v) : 'no ha arribat',
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      for (let y = 0; y < H; y += 10) for (let x = 0; x < W; x += 10) { g.fillStyle = ((x + y) / 10) % 2 ? '#e8eef4' : '#c8d8e8'; g.fillRect(x, y, 10, 10); }
    }), 0, 0);
    JUG.forEach((k, i) => {
      const q = s.k[k]; const bx = Math.round(colX(i, 79) - 36), by = this.BY;
      panel(bx - 3, by - 3, this.BW + 6, this.BH + 6, '#e8d4a0', CHARS[k].fosc);
      dgrad(ctx, bx, by, this.BW, this.BH, [[0, '#f0dca8'], [1, '#d8bc80']], 3);
      this.WALLS.forEach(([x, y, w, h]) => { rect(bx + x, by + y, w, h, '#6a4424'); rect(bx + x, by + y, w, 1, '#8a5a30'); });
      rect(bx, by, this.BW, 3, '#6a4424'); rect(bx, by + this.BH - 3, this.BW, 3, '#6a4424'); rect(bx, by, 3, this.BH, '#6a4424'); rect(bx + this.BW - 3, by, 3, this.BH, '#6a4424');
      const hr = Math.round(4.5 * (1 - 0.35 * aj(k)));
      this.HOLES.forEach(([x, y]) => { disc(bx + x, by + y, hr + 1, '#3a2a1a'); disc(bx + x, by + y, hr, '#0a0606'); });
      // the pot with its steam
      const [px, py] = this.POT; disc(bx + px, by + py + 1, 8, '#2a2a30'); disc(bx + px, by + py, 7, '#4a4a54'); disc(bx + px, by + py, 5, '#e8c070');
      for (let j = 0; j < 3; j++) rect(bx + px - 3 + j * 3, by + py - 10 - ((G.time * 8 + j * 3) % 6), 1, 3, 'rgba(255,255,255,.7)');
      rect(bx + this.START[0] - 4, by + this.START[1] - 5, 9, 1, CHARS[k].col);
      if (q.fall <= 0 || Math.floor(G.time * 12) % 2) { const r = q.fall > 0 ? 2 : 3; disc(bx + q.x, by + q.y, r, '#7a4a2a'); rect(bx + q.x - 1, by + q.y - 2, 1, 1, '#c88a5a'); rect(bx + q.x + 1, by + q.y, 1, 1, '#4a2a14'); }
      nameTag(k, bx + this.BW / 2, by - 16);
      if (q.fin != null) txt('A l\'olla!', bx + this.BW / 2, by + 50, { al: 'c', c: '#fff', o: CHARS[k].fosc });
    });
    txt("La pilota de l'escudella", 160, 6, { al: 'c', c: '#3a2416' });
    timeBar(s.t / this.durada);
  },
};

/* ---- FEM CASTELL!: drop each casteller right on top of the tower ---- */
MINIJOCS.castell = {
  col: '#b8343a', emoji: '🏰', curt: 'Castell', icona: 'castell',
  titol: 'Fem castell!', instr: ['Toca el botó quan el casteller', 'estigui just a sobre del castell!'], durada: 26, LH: 11, GROUND: 160, MAX: 10,
  mando: { mode: 'pad', text: 'Ara!', botons: [{ id: 'a', label: 'AMUNT!', color: 'verd' }] },
  init() { const s = { t: 0, done: false, k: {} }; JUG.forEach((k, i) => s.k[k] = { lv: [], ph: rnd(0, 6), drop: null, wait: 0.4, fell: [], fin: null, tol: rnd(3, 9), think: 0 }); return s; },
  topX(q, cx) { return q.lv.length ? q.lv[q.lv.length - 1] : cx; },
  update(s, dt) {
    s.t += dt; let all = true;
    JUG.forEach((k, i) => {
      const q = s.k[k]; const cx = colX(i); q.fell.forEach(f => f.t += dt);
      if (q.fin != null) return; all = false;
      q.ph += dt * 2.3 * (1 - 0.35 * aj(k)) * (1 + q.lv.length * 0.05);
      const sx = cx + Math.sin(q.ph) * 28;
      if (q.drop) {
        q.drop.t += dt / 0.25;
        if (q.drop.t >= 1) {
          const off = q.drop.x - this.topX(q, cx);
          if (Math.abs(off) <= 6 * (1 + 0.8 * aj(k)) || !q.lv.length && Math.abs(off) < 20) { q.lv.push(q.drop.x); sfx.land(); fx(k, 'good', q.lv.length); if (q.lv.length >= this.MAX) { q.fin = s.t; sfx.win(); fx(k, 'win', q.lv.length); } }
          else { q.fell.push({ x: q.drop.x, y: this.GROUND - q.lv.length * this.LH - 10, t: 0, dir: Math.sign(off) }); sfx.ploof(); pop(q.drop.x, this.GROUND - q.lv.length * this.LH - 24, 'Uiii!', '#ffffff', CHARS[k].fosc); fx(k, 'bad', q.lv.length); }
          q.drop = null; q.wait = 0.35;
        }
        return;
      }
      if (q.wait > 0) { q.wait -= dt; P[k].bq.a = 0; return; }
      let go;
      if (isHuman(k)) go = pr(k, 'a');
      else { q.think -= dt; go = Math.abs(sx - this.topX(q, cx)) < q.tol && q.think <= 0; if (go) { q.think = rnd(0.2, 0.6); q.tol = rnd(2, 9); } }
      if (go) q.drop = { x: sx, t: 0 };
    });
    if (all || s.t >= this.durada) s.done = true;
  },
  scores(s) { const o = {}; JUG.forEach(k => { const q = s.k[k]; o[k] = q.lv.length + (q.fin != null ? (this.durada - q.fin) / 100 : 0); }); return o; },
  fmt: v => Math.floor(v) + ' pisos',
  casteller(x, y, shirt, top) {
    drawProp('cast' + shirt + (top ? 1 : 0), 14, 22, 7, 10, x, y, () => {
      rect(-4, 0, 9, 6, shirt); rect(-4, 0, 9, 1, mix(shirt, '#ffffff', 0.4)); rect(3, 1, 2, 5, mix(shirt, '#000000', 0.28)); rect(0, 1, 1, 4, mix(shirt, '#000000', 0.15));
      rect(-5, 1, 1, 4, shirt); rect(5, 1, 1, 4, mix(shirt, '#000000', 0.28));
      rect(-4, 5, 9, 2, '#1a1a22'); rect(-4, 5, 9, 1, '#3a3a48');                           // the faixa
      rect(-4, 7, 3, 4, '#f4f4f4'); rect(2, 7, 3, 4, '#f4f4f4'); rect(-2, 7, 1, 4, '#c8c8d8'); rect(4, 7, 1, 4, '#c8c8d8');
      rect(-2, -4, 5, 4, '#f0c8a0'); rect(2, -3, 1, 3, '#d8a880'); rect(1, -3, 1, 1, '#1a1a1a'); rect(-2, -5, 5, 2, '#4a2c1a');
      if (top) { rect(3, -8, 1, 6, '#f0c8a0'); rect(3, -9, 1, 1, '#f0c8a0'); rect(-2, -6, 5, 1, '#d8343a'); rect(-3, -5, 1, 2, '#d8343a'); }
    });
  },
  draw(s) {
    ctx.drawImage(bgOnce(this, 'bg', g => {
      dgrad(g, 0, 0, W, 120, [[0, '#7ab0e8'], [1, '#d8e6f4']], 6);
      // the town hall square: a stone facade with balconies and the senyera
      facade(g, 20, 20, 280, 110, '#cdbd9d');
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#d8343a' : '#f4c430'; g.fillRect(150, 6 + i * 2, 20, 2); }
      g.fillStyle = '#5a4030'; g.fillRect(149, 4, 1, 24);
      panot(g, 0, 130, W, 50, '#a89878');
      for (let x = 0; x < W; x += 3) { g.fillStyle = ['#3a2a1a', '#6a4a2a', '#2a2a3a', '#8a5a3a'][x % 4]; g.fillRect(x, 126 + (x * 7) % 5, 3, 4); }
    }), 0, 0);
    JUG.forEach((k, i) => {
      const q = s.k[k]; const cx = colX(i);
      // the pinya at the base, and the mat
      for (let j = -3; j <= 3; j++) { rect(cx + j * 4 - 2, this.GROUND + 2, 4, 6, CHARS[k].fosc); rect(cx + j * 4 - 1, this.GROUND - 1, 3, 3, '#f0c8a0'); }
      rect(cx - 36, 172, 72, 4, '#3a6ac8');
      q.lv.forEach((x, j) => this.casteller(x, this.GROUND - (j + 1) * this.LH, j === this.MAX - 1 ? '#f4f4f4' : CHARS[k].col, j === this.MAX - 1));
      q.fell.forEach(f => { if (f.t > 1.2) return; const y = Math.min(166, f.y + f.t * f.t * 160); this.casteller(f.x + f.dir * f.t * 18, y, CHARS[k].col); });
      if (q.fin == null && s.t < this.durada) {
        const topY = this.GROUND - (q.lv.length + 1) * this.LH - 14;
        const sx = q.drop ? q.drop.x : cx + Math.sin(q.ph) * 28;
        const y = q.drop ? topY + q.drop.t * 14 : topY;
        this.casteller(sx, y, CHARS[k].col);
        rect(this.topX(q, cx), this.GROUND - q.lv.length * this.LH - 3, 1, 2, '#ffffff');
      } else if (q.fin != null) txt('Anxaneta!', cx, this.GROUND - this.MAX * this.LH - 26, { al: 'c', c: '#ffd84a', o: '#1a1020' });
      nameTag(k, cx, 166);
    });
    chips(k => s.k[k].lv.length);
    timeBar(s.t / this.durada);
  },
};

/* ---- ON SÓN ELS REGALS?: a torch in the dark living room ---- */
MINIJOCS.regals = {
  col: '#3aa88a', emoji: '🎁', curt: 'Regals', icona: 'regals',
  titol: 'On són els regals?', instr: ['Mou la llanterna inclinant el mòbil.', 'Toca AGAFA a sobre d\'un regal!'], durada: 26,
  SPOTS: [[40, 150], [70, 112], [100, 160], [128, 104], [150, 150], [196, 162], [222, 120], [252, 158], [282, 110], [300, 150], [58, 60], [180, 70], [268, 64], [20, 104]],
  mando: { mode: 'pad', tilt: true, text: 'Busca els regals!', botons: [{ id: 'a', label: 'AGAFA!', color: 'verd' }] },
  init() {
    const sp = this.SPOTS.slice().sort(() => Math.random() - 0.5).slice(0, 9);
    const s = { t: 0, done: false, regals: sp.map(([x, y], i) => ({ x, y, c: COLS_REGAL[i % 6], by: null })), k: {}, glint: 0 };
    JUG.forEach((k, i) => s.k[k] = { x: colX(i, 74), y: 100, n: 0, tgt: null, wait: 0, wx: rnd(-1, 1), wy: rnd(-1, 1), miss: 0 });
    return s;
  },
  R(k) { return 16 * (1 + 0.5 * aj(k)); },
  update(s, dt) {
    s.t += dt; s.glint += dt;
    const left = s.regals.filter(r => !r.by);
    if (!left.length || s.t >= this.durada) { s.done = true; return; }
    JUG.forEach(k => {
      const q = s.k[k]; q.miss = Math.max(0, q.miss - dt); let vx, vy, pick = false;
      if (isHuman(k)) { const t = tiltOf(k); vx = t.x * 120; vy = t.y * 120; pick = pr(k, 'a'); }
      else {
        if (!q.tgt || q.tgt.by) { q.tgt = left[Math.floor(Math.random() * left.length)]; q.wait = rnd(0.3, 0.8); }
        if (Math.random() < dt) { q.wx = rnd(-1, 1); q.wy = rnd(-1, 1); }
        const dx = q.tgt.x - q.x + q.wx * 30, dy = q.tgt.y - q.y + q.wy * 20, d = Math.hypot(dx, dy) || 1; vx = dx / d * 55; vy = dy / d * 55;
        if (dist(q.x, q.y, q.tgt.x, q.tgt.y) < 8) { q.wait -= dt; vx *= 0.2; vy *= 0.2; if (q.wait <= 0) pick = true; }
      }
      q.x = clamp(q.x + vx * dt, 8, 312); q.y = clamp(q.y + vy * dt, 24, 172);
      if (pick) {
        const r = left.filter(r => !r.by).sort((a, b) => dist(q.x, q.y, a.x, a.y) - dist(q.x, q.y, b.x, b.y))[0];
        if (r && dist(q.x, q.y, r.x, r.y) < this.R(k) * 0.8) { r.by = k; q.n++; sfx.pop(); fx(k, 'good', q.n); pop(r.x, r.y - 10, '+1', CHARS[k].col); } else { q.miss = 0.4; }
      }
    });
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  room(g) {
    dgrad(g, 0, 0, W, 120, [[0, '#a87a5a'], [1, '#c89a6a']], 5);
    for (let x = 0; x < W; x += 20) { g.fillStyle = 'rgba(80,40,20,.12)'; g.fillRect(x, 0, 10, 120); }
    g.fillStyle = '#3a2416'; g.fillRect(150, 18, 60, 46); dgrad(g, 153, 21, 54, 40, [[0, '#101a48'], [1, '#3a3a7a']], 4); g.fillStyle = '#3a2416'; g.fillRect(179, 21, 2, 40);
    g.fillStyle = '#5a3a1a'; g.fillRect(250, 48, 50, 4); g.fillRect(250, 72, 50, 4);   // shelves
    for (let i = 0; i < 6; i++) { g.fillStyle = ['#c8342c', '#3a6ac8', '#e8c040', '#3a8a4a', '#8a4ac8', '#e87a3a'][i]; g.fillRect(253 + i * 7, 38, 5, 10); }
    cfill(g, '#2a5a2a', t => { t.moveTo(40, 20); t.lineTo(78, 108); t.lineTo(2, 108); });   // the Christmas tree
    cfill(g, '#3a7a3a', t => { t.moveTo(40, 20); t.lineTo(20, 108); t.lineTo(40, 108); });
    for (let i = 0; i < 16; i++) { g.fillStyle = ['#ff4a4a', '#ffd84a', '#7ad8ff'][i % 3]; g.fillRect(20 + (i * 13) % 40, 40 + (i * 7) % 60, 2, 2); }
    icon(g, 'estrella', 40, 20, 1); g.fillStyle = '#6a4424'; g.fillRect(36, 108, 8, 10);
    planks(g, 120, 60, '#7a4a2c'); wainscot(g, 96, 24, '#6a4030');
    g.fillStyle = '#8a2a2a'; g.fillRect(90, 140, 140, 34); g.fillStyle = '#a83a3a'; g.fillRect(94, 144, 132, 26);   // the rug
    g.fillStyle = '#4a5a7a'; g.fillRect(200, 92, 94, 26); g.fillRect(196, 84, 102, 12); g.fillRect(194, 92, 8, 30); g.fillRect(292, 92, 8, 30);   // the sofa
    g.fillStyle = '#6a4424'; g.fillRect(100, 108, 60, 6); g.fillRect(104, 114, 3, 16); g.fillRect(153, 114, 3, 16);   // a low table
  },
  draw(s) {
    const bright = bgOnce(this, 'bright', g => this.room(g));
    const dark = bgOnce(this, 'dark', g => { g.drawImage(bright, 0, 0); g.fillStyle = 'rgba(6,6,28,.86)'; g.fillRect(0, 0, W, H); });
    ctx.drawImage(dark, 0, 0);
    // a little glint now and then, to help the little ones
    const left = s.regals.filter(r => !r.by);
    if (left.length && s.glint % 3 < 0.25) { const r = left[Math.floor(s.glint / 3) % left.length]; rect(r.x, r.y - 6, 1, 3, '#fff6b0'); rect(r.x - 1, r.y - 5, 3, 1, '#fff6b0'); }
    JUG.forEach(k => {
      const q = s.k[k]; const R = this.R(k);
      lens(q.x, q.y, R, g => { g.drawImage(bright, 0, 0); const keep = ctx; ctx = g; left.forEach(r => present(r.x - 4, r.y - 4, r.c, 8)); ctx = keep; });
      ring(q.x, q.y, R, CHARS[k].col, 2);
      if (q.miss > 0) txt('Res!', q.x, q.y - R - 10, { al: 'c', c: '#fff', o: CHARS[k].fosc });
    });
    s.regals.filter(r => r.by).forEach(r => { /* the found ones go to the counters */ });
    chips(k => s.k[k].n);
    txt('Queden ' + left.length, 316, 168, { al: 'r', c: '#fff6b0', sh: '#000' });
    timeBar(s.t / this.durada);
  },
};

/* ---- TROBA EL CAGANER: a magnifying glass over a big nativity scene, 3 rounds ---- */
MINIJOCS.caganer = {
  col: '#8a4a2a', emoji: '🔍', curt: 'Caganer', icona: 'caganer',
  titol: 'Troba el caganer', instr: ['Mou la lupa inclinant el mòbil.', 'Toca AQUÍ quan el trobis!'], RONDES: 3, MAXT: 22,
  mando: { mode: 'pad', tilt: true, text: 'On és el caganer?', botons: [{ id: 'a', label: 'AQUÍ!', color: 'verd' }] },
  init() { const s = { t: 0, done: false, ronda: 0, k: {} }; JUG.forEach((k, i) => s.k[k] = { x: colX(i, 66), y: 120, n: 0, insight: 0, wx: 0, wy: 0, miss: 0 }); this.newRound(s); return s; },
  newRound(s) {
    s.ronda++; s.rt = 0; s.win = null; s.pause = 0; const seed = Math.floor(Math.random() * 99999);
    const r = seedR(seed);
    s.cag = { x: Math.round(24 + r() * 272), y: Math.round(96 + r() * 70) };
    s.scene = off(W, H, g => this.paintScene(g, r, s.cag));
    JUG.forEach(k => { s.k[k].insight = rnd(6, 14); P[k].bq = {}; });
  },
  paintScene(g, r, cag) {
    dgrad(g, 0, 0, W, 94, [[0, '#0e1236'], [0.7, '#2a2a6a'], [1, '#4a3a7a']], 8);
    for (let i = 0; i < 40; i++) { g.fillStyle = '#c8d0ff'; g.fillRect(Math.floor(r() * W), Math.floor(r() * 50), 1, 1); }
    icon(g, 'estrella', 250, 12, 1);
    // cork mountains
    for (let i = 0; i < 6; i++) { const x = i * 60 - 20 + r() * 20, h = 30 + r() * 30; cfill(g, i % 2 ? '#7a5a3a' : '#8a6a44', t => { t.moveTo(x, 92); t.lineTo(x + 40, 92 - h); t.lineTo(x + 90, 92); }); cfill(g, i % 2 ? '#94704a' : '#a07c54', t => { t.moveTo(x + 40, 92 - h); t.lineTo(x + 26, 92); t.lineTo(x + 40, 92); }); }
    dgrad(g, 0, 84, W, 96, [[0, '#4a7a3a'], [1, '#2a5a2a']], 5);   // moss
    for (let i = 0; i < 300; i++) { g.fillStyle = r() < 0.5 ? '#5a8a44' : '#3a6a30'; g.fillRect(Math.floor(r() * W), 84 + Math.floor(r() * 96), 2, 1); }
    // the river (silver paper) and a bridge
    g.fillStyle = '#7aa8d8'; for (let x = 0; x < W; x++) g.fillRect(x, 128 + Math.round(Math.sin(x / 30) * 6), 1, 7);
    g.fillStyle = '#d8e8f8'; for (let x = 0; x < W; x += 5) g.fillRect(x, 130 + Math.round(Math.sin(x / 30) * 6), 2, 1);
    g.fillStyle = '#8a6a44'; g.fillRect(150, 124, 22, 4);
    // little houses and the castle
    for (let i = 0; i < 6; i++) { const x = 10 + i * 52 + r() * 20, y = 62 + r() * 18; g.fillStyle = '#f0ece0'; g.fillRect(x, y, 10, 8); g.fillStyle = '#c84a2a'; g.fillRect(x - 1, y - 3, 12, 3); g.fillStyle = '#3a2a1a'; g.fillRect(x + 4, y + 4, 2, 4); }
    g.fillStyle = '#b8a888'; g.fillRect(270, 46, 24, 20); g.fillRect(266, 40, 6, 26); g.fillRect(292, 40, 6, 26);
    // the stable
    g.fillStyle = '#3a2416'; g.fillRect(200, 76, 40, 4); g.fillStyle = '#e8a04a'; g.fillRect(203, 80, 34, 16);
    g.fillStyle = '#5a3a8a'; g.fillRect(208, 84, 4, 10); g.fillStyle = '#7a4a2a'; g.fillRect(228, 84, 4, 10); g.fillStyle = '#f4d47a'; g.fillRect(217, 90, 6, 3);
    // lots of figures: shepherds, sheep, ducks, a washerwoman, the kings with camels, palm trees
    const fig = (x, y, c) => { g.fillStyle = '#f0c8a0'; g.fillRect(x + 1, y, 3, 3); g.fillStyle = c; g.fillRect(x, y + 3, 5, 5); g.fillStyle = '#3a2a1a'; g.fillRect(x + 1, y + 8, 1, 2); g.fillRect(x + 3, y + 8, 1, 2); };
    const sheep = (x, y) => { g.fillStyle = '#f4f4f0'; g.fillRect(x, y, 6, 4); g.fillStyle = '#2a2a2a'; g.fillRect(x + 5, y, 2, 2); g.fillRect(x + 1, y + 4, 1, 1); g.fillRect(x + 4, y + 4, 1, 1); };
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(r() * 308) + 4, y = Math.floor(94 + r() * 76); if (Math.abs(x - cag.x) < 10 && Math.abs(y - cag.y) < 10) continue;
      const t = r();
      if (t < 0.35) sheep(x, y); else if (t < 0.7) fig(x, y, ['#8a6a3a', '#3a6a8a', '#8a3a3a', '#6a8a3a', '#d8c8a0'][Math.floor(r() * 5)]);
      else if (t < 0.8) { g.fillStyle = '#2a6a2a'; g.fillRect(x, y - 8, 1, 10); g.fillRect(x - 3, y - 9, 7, 2); }
      else if (t < 0.9) { g.fillStyle = '#c8a060'; g.fillRect(x, y, 8, 4); g.fillRect(x + 6, y - 4, 2, 4); g.fillRect(x + 1, y + 4, 1, 3); g.fillRect(x + 6, y + 4, 1, 3); }
      else { g.fillStyle = '#e8d8a0'; g.fillRect(x, y, 4, 3); g.fillStyle = '#f08a20'; g.fillRect(x + 4, y + 1, 1, 1); }
    }
    // the caganer: red barretina, white shirt, crouching
    const x = cag.x - 3, y = cag.y - 5;
    g.fillStyle = '#d8243a'; g.fillRect(x + 1, y, 4, 2); g.fillRect(x + 4, y + 1, 2, 1);
    g.fillStyle = '#f0c8a0'; g.fillRect(x + 1, y + 2, 3, 2);
    g.fillStyle = '#f4f4f4'; g.fillRect(x, y + 4, 5, 3);
    g.fillStyle = '#2a2a4a'; g.fillRect(x, y + 7, 6, 2);
    g.fillStyle = '#6a3a14'; g.fillRect(x + 2, y + 9, 2, 1);
  },
  update(s, dt) {
    s.t += dt;
    if (s.pause > 0) { s.pause -= dt; if (s.pause <= 0) { if (s.ronda >= this.RONDES) s.done = true; else this.newRound(s); } return; }
    s.rt += dt;
    JUG.forEach(k => {
      const q = s.k[k]; q.miss = Math.max(0, q.miss - dt); let vx, vy, pick = false;
      if (isHuman(k)) { const t = tiltOf(k); vx = t.x * 110; vy = t.y * 110; pick = pr(k, 'a'); }
      else {
        if (Math.random() < dt * 0.8) { q.wx = rnd(-1, 1); q.wy = rnd(-1, 1); }
        if (s.rt > q.insight) { const dx = s.cag.x - q.x, dy = s.cag.y - q.y, d = Math.hypot(dx, dy) || 1; vx = dx / d * 60; vy = dy / d * 60; if (d < 3) pick = true; }
        else { vx = q.wx * 70; vy = q.wy * 50; }
      }
      q.x = clamp(q.x + vx * dt, 8, 312); q.y = clamp(q.y + vy * dt, 30, 172);
      if (pick) {
        if (dist(q.x, q.y, s.cag.x, s.cag.y) < 7 * (1 + 0.6 * aj(k))) { s.win = k; q.n++; s.pause = 2.2; sfx.win(); fx(k, 'win', q.n); }
        else q.miss = 0.5;
      }
    });
    if (s.rt > this.MAXT && !s.win) { s.win = 'ningu'; s.pause = 2.2; }
  },
  scores(s) { const o = {}; JUG.forEach(k => o[k] = s.k[k].n); return o; },
  draw(s) {
    ctx.drawImage(s.scene, 0, 0);
    JUG.forEach(k => {
      const q = s.k[k]; const R = 11 * (1 + 0.4 * aj(k));
      lens(q.x, q.y, R, g => g.drawImage(s.scene, -q.x, -q.y, W * 2, H * 2));   // magnified x2
      ring(q.x, q.y, R, CHARS[k].col, 2); rect(q.x + R * 0.7, q.y + R * 0.7, 2, 6, CHARS[k].fosc); rect(q.x + R * 0.7 + 2, q.y + R * 0.7 + 4, 2, 4, CHARS[k].fosc);
      if (q.miss > 0) txt('No!', q.x, q.y - R - 10, { al: 'c', c: '#fff', o: CHARS[k].fosc });
      if (!s.win && aj(k) >= 0.6 && s.rt > 5 && dist(q.x, q.y, s.cag.x, s.cag.y) > R) {   // a hint arrow for the little ones
        const a = Math.atan2(s.cag.y - q.y, s.cag.x - q.x), bb = Math.sin(G.time * 8) * 1.5;
        for (let j = 0; j < 4; j++) rect(q.x + Math.cos(a) * (R + 3 + j * 2 + bb) - 1, q.y + Math.sin(a) * (R + 3 + j * 2 + bb) - 1, 2.5 - j * 0.4, 2.5 - j * 0.4, CHARS[k].col);
      }
    });
    // after 10 s some sparkles circle round the caganer, closer and closer
    if (!s.win && s.rt > 7) { const rr = Math.max(8, 60 - (s.rt - 7) * 6); for (let i = 0; i < 3; i++) { const a = G.time * 2 + i * 2.1; rect(s.cag.x + Math.cos(a) * rr, s.cag.y + Math.sin(a) * rr * 0.6, 2, 2, '#fff6b0'); } }
    if (s.win) {
      ring(s.cag.x, s.cag.y, 9 + Math.sin(G.time * 8) * 2, '#ffd84a', 2);
      txt(s.win === 'ningu' ? 'Era aquí!' : 'L\'ha trobat ' + art(s.win) + '!', 160, 34, { f: 'J', al: 'c', c: '#ffd84a', o: '#1a1020' });
    }
    chips(k => s.k[k].n);
    txt('Ronda ' + s.ronda + ' de ' + this.RONDES, 316, 168, { al: 'r', c: '#fff', sh: '#000' });
  },
};
