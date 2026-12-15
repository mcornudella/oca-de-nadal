/* ===== COMMON (TV and phone) ===== */
// The four cousins. `ajuda` = help in the minigames (0 none .. 1 a lot), by age.
const CHARS = {
  ernest:  { nom: 'Ernest',  col: '#9a5ae8', fosc: '#4a2478', ajuda: 0.6 },  // 4 and a half
  paula:   { nom: 'Paula',   col: '#e8403a', fosc: '#7a1a18', ajuda: 0.6 },  // 4 and a half
  nico:    { nom: 'Nico',    col: '#3fae4a', fosc: '#1a5a24', ajuda: 0.0 },  // 8
  violeta: { nom: 'Violeta', col: '#f08a20', fosc: '#8a4410', ajuda: 1.0 },  // almost 3
};
const ORDRE = ['ernest', 'paula', 'nico', 'violeta'];
const PEER_PREFIX = 'ocanadal-ernest-';   // the TV's PeerJS id is this + the 4-letter room code

/* ---------- sprites ---------- */
const _sprCache = {};
function sprFrame(name, i) {
  const k = name + '#' + (i || 0);
  if (_sprCache[k]) return _sprCache[k];
  const set = SPR[name]; const fr = set[(i || 0) % set.length];
  const h = fr.r.length, w = fr.r[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const id = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = fr.r[y][x]; if (ch === '.') continue;
    const hx = fr.p[ch]; const o = (y * w + x) * 4;
    id.data[o] = parseInt(hx.substr(1, 2), 16); id.data[o + 1] = parseInt(hx.substr(3, 2), 16); id.data[o + 2] = parseInt(hx.substr(5, 2), 16); id.data[o + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  _sprCache[k] = c; return c;
}
// draw a person centred on cx (CX = 14.5 like in El món de l'Ernest) with the feet on footY.
// The sprites are made at double resolution (SPR_K = 2), so they are drawn at half their size in game units.
function sprC(g, name, i, cx, footY, flip, scale) {
  const c = sprFrame(name, i); const sc = scale || 1, s = sc / SPR_K;
  const w = c.width * s, h = c.height * s;
  const x = Math.round((cx - 14.5 * sc) * 2) / 2, y = Math.round((footY - h) * 2) / 2;
  if (flip) { const cxs = Math.round(cx * 2) / 2; g.save(); g.translate(cxs * 2, 0); g.scale(-1, 1); g.drawImage(c, x, y, w, h); g.restore(); }
  else g.drawImage(c, x, y, w, h);
}
function sprLH(name) { return sprFrame(name, 0).height / SPR_K; }   // height in game units

/* ---------- network ----------
   TV  = host. It listens on PeerJS (real phones, through the internet) AND on a BroadcastChannel
         (phone pages opened on the same computer, to test without phones).
   Phone -> TV messages: {pid, m}. TV -> phone: m.                                           */
function netHost(code, h) {
  const links = {};
  let bc = null, peer = null, dead = false;
  try {
    bc = new BroadcastChannel('oca-' + code);
    bc.onmessage = e => { const d = e.data; if (!d || d.to !== 'host') return; links[d.pid] = { send: m => bc.postMessage({ to: d.pid, m }) }; h.onMsg(d.pid, d.m); };
  } catch (e) { bc = null; }
  function startPeer() {
    if (!window.Peer || dead) { h.onStatus('nopeer'); return; }
    try { peer = new Peer(PEER_PREFIX + code, { debug: 0 }); } catch (e) { h.onStatus('error'); return; }
    peer.on('open', () => h.onStatus('ok'));
    peer.on('error', e => { h.onStatus('error', e && e.type); if (e && e.type === 'unavailable-id') h.onTaken && h.onTaken(); });
    peer.on('disconnected', () => { h.onStatus('reconnecting'); setTimeout(() => { try { if (peer && !peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
    peer.on('connection', c => {
      c.on('data', d => { if (!d || !d.pid) return; links[d.pid] = { conn: c, send: m => { try { if (c.open) c.send(m); } catch (e) {} } }; h.onMsg(d.pid, d.m); });
      c.on('close', () => { for (const pid in links) if (links[pid].conn === c) h.onMsg(pid, { t: 'adeu' }); });
    });
  }
  startPeer();
  return {
    send(pid, m) { const l = links[pid]; if (l) l.send(m); },
    close() { dead = true; try { peer && peer.destroy(); } catch (e) {} try { bc && bc.close(); } catch (e) {} },
  };
}

function netClient(code, local, pid, h) {
  let bc = null, peer = null, conn = null, open = false, last = Date.now(), connecting = false;
  function status(s) { open = s === 'ok'; h.onStatus(s); }
  function got(m) { last = Date.now(); if (!open) status('ok'); h.onMsg(m); }
  function connect() {
    if (local) {
      if (!bc) { bc = new BroadcastChannel('oca-' + code); bc.onmessage = e => { const d = e.data; if (d && d.to === pid) got(d.m); }; }
      send({ t: 'hola' }); return;
    }
    if (connecting) return; connecting = true; status('connecting');
    try { if (peer) peer.destroy(); } catch (e) {}
    peer = new Peer({ debug: 0 });
    peer.on('open', () => {
      conn = peer.connect(PEER_PREFIX + code, { reliable: true });
      conn.on('open', () => { connecting = false; last = Date.now(); status('ok'); send({ t: 'hola' }); });
      conn.on('data', got);
      conn.on('close', () => { status('lost'); connecting = false; });
      conn.on('error', () => { status('lost'); connecting = false; });
    });
    peer.on('error', e => { connecting = false; status(e && e.type === 'peer-unavailable' ? 'notv' : 'lost'); });
    setTimeout(() => { if (connecting) { connecting = false; } }, 9000);
  }
  function send(m) {
    if (local) { bc && bc.postMessage({ to: 'host', pid, m }); return; }
    try { if (conn && conn.open) conn.send({ pid, m }); } catch (e) {}
  }
  // the TV pings every 2 s; if we hear nothing for a while (phone slept, Wi-Fi hiccup) we reconnect
  setInterval(() => {
    if (Date.now() - last > 6500) { if (open) status('lost'); if (!connecting) connect(); last = Date.now() - 3000; }
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!open) connect(); else send({ t: 'hola' }); } });
  connect();
  return { send, reconnect: connect };
}
