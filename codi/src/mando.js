/* ===== THE PHONE CONTROLLER ===== */
const Q = new URLSearchParams(location.search);
const SALA = (Q.get('sala') || '').toUpperCase();
const LOCAL = Q.get('local') === '1';
const PID = (() => { const k = 'oca-pid-' + SALA; let p = sessionStorage.getItem(k); if (!p) { p = 'p' + Math.random().toString(36).slice(2, 9); sessionStorage.setItem(k, p); } return p; })();
const $ = s => document.querySelector(s);
const app = $('#app');
let net = null, who = null, mode = 'inici', scr = {}, motionOk = false, wake = null;

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function spriteImg(name, scale, frame) {
  const c = sprFrame(name, frame || 0); const cv = document.createElement('canvas'); scale = Math.max(1, Math.round(scale / SPR_K * 1.5));
  cv.width = c.width * scale; cv.height = c.height * scale; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, cv.width, cv.height); cv.className = 'spr'; return cv;
}
function press(btn, fn) {
  const go = e => { e.preventDefault(); btn.classList.add('down'); fn(e); };
  btn.addEventListener('touchstart', go, { passive: false });
  btn.addEventListener('mousedown', go);
  const up = () => btn.classList.remove('down');
  btn.addEventListener('touchend', up); btn.addEventListener('mouseup', up); btn.addEventListener('mouseleave', up);
}
function setTheme() {
  const c = who ? CHARS[who] : { col: '#2a3a6a', fosc: '#101830' };
  document.body.style.background = `linear-gradient(180deg, ${c.col} 0%, ${c.fosc} 100%)`;
}
let myStars = null;
function header() {
  const h = el('div', 'head');
  if (who) { h.appendChild(spriteImg(who + '_stand', 3)); h.appendChild(el('div', 'nom', CHARS[who].nom)); }
  if (scr.punts != null) myStars = scr.punts;
  if (myStars != null && mode !== 'lobby') { const st = el('div', 'stars', '⭐ ' + myStars); st.id = 'stars'; h.appendChild(st); }
  return h;
}
// a flash of colour when something happens to you in a minigame, and your stars
function flashFx(kind, n) {
  const f = document.getElementById('flash'); f.className = 'on ' + kind; void f.offsetWidth; f.className = 'off ' + kind;
  if (kind === 'win' && n != null) myStars = n;
  const st = document.getElementById('stars'); if (st && kind === 'win') st.textContent = '⭐ ' + myStars;
  const big = document.getElementById('big'); if (big && n != null && kind !== 'win') { big.textContent = (kind === 'bad' ? '' : '+') + (kind === 'bad' ? '😖' : '👍'); big.className = 'on'; void big.offsetWidth; big.className = 'off'; }
}

/* ---------- motion: shake, jolt, flick, and tilt (the "Nintendo" remote) ---------- */
let lastShake = 0, lastJolt = 0, orientOk = false;
const TILT = { x: 0, y: 0, rawX: 0, rawY: 0, zeroY: null, finger: false, lastSent: 0, sx: 9, sy: 9 };
function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
  const now = Date.now();
  if (Math.abs(m - 9.81) > 11) {
    if (mode === 'dau' && now - lastShake > 800) { lastShake = now; tirarDau(); }
    else if (mode === 'boto' && scr.sacseja && now - lastShake > 140) { lastShake = now; tap(); }
  }
  // pad: a jolt up = jump; a flick = throw
  if (mode === 'pad' && (scr.jolt || scr.flick)) {
    const thr = scr.jolt ? 7.5 : 9;
    if (Math.abs(m - 9.81) > thr && now - lastJolt > (scr.jolt ? 320 : 380)) {
      lastJolt = now; const id = scr.jolt ? 'salt' : 'a'; send({ t: 'b', id }); flash(id);
    }
  }
}
// tilt, whatever way the phone is held: x = left/right (like a steering wheel), y = forwards/backwards
function onOrient(e) {
  if (e.beta == null) return;
  orientOk = true;
  const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  let x, y;
  if (ang === 90) { x = e.beta; y = -e.gamma; }
  else if (ang === -90 || ang === 270) { x = -e.beta; y = e.gamma; }
  else { x = e.gamma; y = e.beta; }
  TILT.rawX = x; TILT.rawY = y;
  if (TILT.zeroY == null) TILT.zeroY = y;   // the angle you hold it at when the game starts = straight
  if (!TILT.finger) setTilt(x / 28, (y - TILT.zeroY) / 28);
}
function setTilt(x, y) {
  TILT.x = Math.max(-1, Math.min(1, x)); TILT.y = Math.max(-1, Math.min(1, y));
  const dot = $('.dot'); if (dot) { dot.style.left = (50 + TILT.x * 42) + '%'; dot.style.top = (50 + TILT.y * 42) + '%'; }
  const now = Date.now();
  if (mode === 'pad' && scr.tilt && now - TILT.lastSent > 45 && (Math.abs(TILT.x - TILT.sx) > 0.02 || Math.abs(TILT.y - TILT.sy) > 0.02 || now - TILT.lastSent > 400)) {
    TILT.lastSent = now; TILT.sx = TILT.x; TILT.sy = TILT.y; send({ t: 'm', x: +TILT.x.toFixed(3), y: +TILT.y.toFixed(3) });
  }
}
async function askMotion() {
  // iOS asks once ("motion and orientation"); both requests must start inside the tap
  try {
    const ps = [];
    if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') ps.push(DeviceMotionEvent.requestPermission());
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') ps.push(DeviceOrientationEvent.requestPermission());
    const rs = await Promise.all(ps.map(p => p.catch(() => 'denied')));
    motionOk = ps.length ? rs.includes('granted') : !!window.DeviceMotionEvent;
    if (motionOk) { window.addEventListener('devicemotion', onMotion); window.addEventListener('deviceorientation', onOrient); }
  } catch (e) { motionOk = false; }
}
function flash(id) { const b = document.querySelector('[data-id="' + id + '"]'); if (b) { b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 90); } }
async function keepAwake() {
  try { if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode !== 'inici') keepAwake(); });

/* ---------- actions ---------- */
function send(m) { net && net.send(m); }
let taps = 0;
function tap() { taps++; send({ t: 'tap' }); const b = $('.gran'); if (b) { b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 70); } }
function tirarDau() { if (mode !== 'dau') return; send({ t: 'dau' }); render('espera', { text: 'Mira la tele!' }); }

/* ---------- screens ---------- */
function render(m, s) {
  s = s || {}; mode = m; scr = s; setTheme(); app.innerHTML = ''; app.classList.remove('pad');
  if (m === 'inici') {
    app.appendChild(el('div', 'titol', "L'Oca de Nadal"));
    app.appendChild(el('div', 'sub', SALA ? 'Sala ' + SALA : 'Escaneja el codi de la tele'));
    if (!SALA) return;
    const b = el('button', 'gran', 'Som-hi!');
    press(b, async () => { await askMotion(); keepAwake(); render('connectant'); net = netClient(SALA, LOCAL, PID, { onMsg, onStatus }); });
    app.appendChild(b);
    return;
  }
  if (m === 'connectant') { app.appendChild(el('div', 'titol', 'Connectant...')); app.appendChild(el('div', 'sub', s.text || 'Un moment')); return; }
  if (m === 'tria') {
    app.appendChild(el('div', 'titol', 'Qui ets?'));
    const grid = el('div', 'grid');
    ORDRE.forEach(k => {
      const lliure = !(s.ocupats || []).includes(k);
      const card = el('div', 'card' + (lliure ? '' : ' off')); card.style.background = CHARS[k].col;
      card.appendChild(spriteImg(k + '_stand', 4)); card.appendChild(el('div', 'nom', CHARS[k].nom));
      if (!lliure) card.appendChild(el('div', 'ocupat', 'ja hi juga'));
      else press(card, () => send({ t: 'tria', who: k }));
      grid.appendChild(card);
    });
    app.appendChild(grid); return;
  }
  app.appendChild(header());
  if (m === 'lobby') {
    app.appendChild(el('div', 'msg', s.text || 'Esperant els cosins...'));
    const nv = el('div', 'nivell');
    [['nen', '🧒 Nen/a'], ['adult', '🧑 Adult']].forEach(([v, lab]) => { const e = el('button', 'petit' + (s.nivell === v ? ' sel' : ''), lab); press(e, () => send({ t: 'nivell', v })); nv.appendChild(e); });
    app.appendChild(nv);
    const b = el('button', 'gran verd', 'COMENÇAR'); press(b, () => send({ t: 'comenca' })); app.appendChild(b);
    const c = el('button', 'petit', 'Canviar de cosí'); press(c, () => send({ t: 'canvi' })); app.appendChild(c);
    app.appendChild(el('div', 'sub', 'Practicar un joc:'));
    const row = el('div', 'practica');
    (s.jocs || []).forEach(([id, ic, nom]) => {
      const b = el('button', 'petit', ic + '<br>' + nom); press(b, () => send({ t: 'practica', joc: id })); row.appendChild(b);
    });
    app.appendChild(row);
    return;
  }
  if (m === 'espera') { app.appendChild(el('div', 'msg', s.text || 'Mira la tele!')); app.appendChild(el('div', 'tele', '📺')); return; }
  if (m === 'dau') {
    app.appendChild(el('div', 'msg', 'Et toca!'));
    const b = el('button', 'gran dau', '<div class="cara">⚄</div>'); press(b, tirarDau); app.appendChild(b);
    app.appendChild(el('div', 'sub', motionOk ? 'Sacseja el mòbil o toca el dau' : 'Toca el dau'));
    return;
  }
  if (m === 'boto') {
    app.appendChild(el('div', 'msg', s.text || ''));
    const b = el('button', 'gran ' + (s.color || ''), s.label || 'TOCA'); press(b, tap); app.appendChild(b);
    if (s.sacseja && motionOk) app.appendChild(el('div', 'sub', 'o sacseja el mòbil!'));
    return;
  }
  if (m === 'lliscar') {
    app.appendChild(el('div', 'msg', s.text || 'Mou la cistella'));
    const area = el('div', 'area'); const cist = el('div', 'cist', '🧺'); area.appendChild(cist); app.appendChild(area);
    let lastSent = 0, x = 0.5; cist.style.left = '50%';
    const mv = e => {
      e.preventDefault(); const t = e.touches ? e.touches[0] : e; if (!t) return;
      const r = area.getBoundingClientRect(); x = Math.max(0, Math.min(1, (t.clientX - r.left) / r.width));
      cist.style.left = (x * 100) + '%';
      const now = Date.now(); if (now - lastSent > 35) { lastSent = now; send({ t: 'x', x }); }
    };
    area.addEventListener('touchstart', mv, { passive: false }); area.addEventListener('touchmove', mv, { passive: false });
    area.addEventListener('mousemove', e => { if (e.buttons) mv(e); }); area.addEventListener('mousedown', mv);
    app.appendChild(el('div', 'sub', 'Arrossega el dit a dreta i esquerra'));
    return;
  }
  if (m === 'pad') {
    app.classList.add('pad');
    if (s.text) app.appendChild(el('div', 'msg', s.text));
    if (s.tilt) {
      TILT.zeroY = null; TILT.finger = false; TILT.sx = 9;
      const box = el('div', 'tiltbox'); const dot = el('div', 'dot'); dot.style.background = who ? CHARS[who].col : '#fff'; box.appendChild(dot);
      box.appendChild(el('div', 'cross'));
      const fing = e => {
        e.preventDefault(); const t = e.touches ? e.touches[0] : e; if (!t) return;
        const r = box.getBoundingClientRect(); TILT.finger = true;
        setTilt(((t.clientX - r.left) / r.width - 0.5) * 2.4, ((t.clientY - r.top) / r.height - 0.5) * 2.4);
      };
      const end = () => { TILT.finger = false; if (!orientOk) setTilt(0, 0); };
      box.addEventListener('touchstart', fing, { passive: false }); box.addEventListener('touchmove', fing, { passive: false }); box.addEventListener('touchend', end);
      box.addEventListener('mousedown', fing); box.addEventListener('mousemove', e => { if (e.buttons) fing(e); }); box.addEventListener('mouseup', end);
      app.appendChild(box);
      app.appendChild(el('div', 'sub', motionOk ? 'Inclina el mòbil (o arrossega el dit)' : 'Arrossega el dit pel quadre'));
      setTilt(0, 0);
    }
    const bs = s.botons || [];
    if (bs.length) {
      const row = el('div', 'botons n' + bs.length);
      bs.forEach(bt => { const e = el('button', 'gran ' + (bt.color || '')); e.innerHTML = bt.label; e.dataset.id = bt.id; press(e, () => send({ t: 'b', id: bt.id })); row.appendChild(e); });
      app.appendChild(row);
    }
    if (s.jolt && motionOk) app.appendChild(el('div', 'sub', 'o aixeca el mòbil de cop!'));
    if (s.flick && motionOk) app.appendChild(el('div', 'sub', 'o fes el gest de llançar!'));
    return;
  }
  if (m === 'final') {
    const med = { or: ['🥇', 'Or!'], plata: ['🥈', 'Plata!'], bronze: ['🥉', 'Bronze!'], xocolata: ['🍫', 'Medalla de xocolata!'] }[s.medalla] || ['⭐', ''];
    app.appendChild(el('div', 'medalla', med[0])); app.appendChild(el('div', 'msg', med[1]));
    if (s.punts != null) app.appendChild(el('div', 'sub', '⭐ ' + s.punts + ' estrelles'));
    const b = el('button', 'gran verd', 'Una altra!'); press(b, () => send({ t: 'altra' })); app.appendChild(b);
  }
}

function onMsg(m) {
  if (m.t === 'ping') { send({ t: 'pong' }); return; }
  if (m.t === 'pant') { if (m.who !== undefined) who = m.who; render(m.mode, m); }
  if (m.t === 'fx') flashFx(m.kind, m.n);
}
function onStatus(s) {
  const bar = $('#estat');
  if (s === 'ok') { bar.className = ''; bar.textContent = ''; return; }
  bar.className = 'on';
  bar.textContent = s === 'notv' ? 'No trobo la tele. Torna a escanejar el codi.' : 'Reconnectant...';
}

render('inici');
if (LOCAL) { /* test tabs on the same computer: skip the tap */ net = netClient(SALA, true, PID, { onMsg, onStatus }); render('connectant'); }
