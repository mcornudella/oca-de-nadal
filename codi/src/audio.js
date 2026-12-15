/* ---------- sound: a little "SNES" sound chip in WebAudio ----------
   Like the Super Nintendo: short sampled instruments (made here in code at 32 kHz and pitched by
   playback rate), a few synth voices, and the famous echo (a feedback delay with a dull filter).
   Then a tiny sequencer plays original tunes (one per kind of scene) and the sound effects
   use the same instruments, so everything sounds like one game. All the music is original. */
let AC = null, mute = false, musicOn = true;
let BUS = null;            // { master, music, sfx, echoIn }
const SR = 32000;          // the SNES sample rate: a little warmth for free
const N = n => 440 * Math.pow(2, (n - 69) / 12);

function audioOn() {
  try {
    if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); buildBus(); buildSamples(); }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) {}
}
function buildBus() {
  const master = AC.createGain(); master.gain.value = 0.9;
  const warm = AC.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 11000; warm.Q.value = 0.5;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const lim = AC.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1;
  master.connect(warm); warm.connect(comp); comp.connect(lim); lim.connect(AC.destination);
  const music = AC.createGain(); music.gain.value = 0.42; music.connect(master);
  const sfxG = AC.createGain(); sfxG.gain.value = 1.0; sfxG.connect(master);
  // the echo: delay -> dull filter -> feedback, out in a little stereo spread
  const echoIn = AC.createGain(); echoIn.gain.value = 1;
  const dl = AC.createDelay(1); dl.delayTime.value = 0.21;
  const dr = AC.createDelay(1); dr.delayTime.value = 0.28;
  const fb = AC.createGain(); fb.gain.value = 0.34;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
  const wet = AC.createGain(); wet.gain.value = 0.32;
  echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dr); dr.connect(dl);
  const ml = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain(); if (ml.pan) ml.pan.value = -0.5;
  const mr = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain(); if (mr.pan) mr.pan.value = 0.5;
  lp.connect(ml); dr.connect(mr); ml.connect(wet); mr.connect(wet); wet.connect(master);
  BUS = { master, music, sfx: sfxG, echoIn };
}
function setMute(m) { mute = m; if (BUS) BUS.master.gain.setTargetAtTime(m ? 0 : 0.9, AC.currentTime, 0.05); }

/* --- the samples (made once) --- */
const SMP = {};
function mkBuf(sec, fn) {
  const n = Math.floor(sec * SR), b = AC.createBuffer(1, n, SR), d = b.getChannelData(0);
  let st = {}; for (let i = 0; i < n; i++) d[i] = fn(i / SR, i, st);
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) for (let i = 0; i < n; i++) d[i] /= m;
  return b;
}
function ks(f, sec, bright, decay) {   // Karplus-Strong plucked string
  const p = Math.round(SR / f), line = new Float32Array(p); for (let i = 0; i < p; i++) line[i] = Math.random() * 2 - 1;
  let idx = 0, last = 0;
  return mkBuf(sec, () => { const v = line[idx]; const nx = line[(idx + 1) % p]; const o = (v * bright + nx * (1 - bright)) * decay; line[idx] = o; idx = (idx + 1) % p; last = v; return v; });
}
function buildSamples() {
  const TAU = Math.PI * 2;
  // glockenspiel / bells: a bright metal bar (base C6)
  SMP.bell = { b: mkBuf(1.6, t => { const f = N(84); return Math.sin(TAU * f * t) * Math.exp(-t * 3) + 0.35 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 9) + 0.18 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 16) + (t < 0.004 ? (Math.random() - 0.5) * 0.4 : 0); }), base: 84 };
  // music box / celesta: softer, rounder (base C6)
  SMP.mbox = { b: mkBuf(1.4, t => { const f = N(84); return Math.sin(TAU * f * t) * Math.exp(-t * 4) + 0.2 * Math.sin(TAU * f * 4 * t) * Math.exp(-t * 12) + 0.08 * Math.sin(TAU * f * 6.3 * t) * Math.exp(-t * 20); }), base: 84 };
  // tubular bells for the twelve strokes (base C4): rich, inharmonic, long
  SMP.tubular = { b: mkBuf(3.5, t => { const f = N(60); let v = 0; [[1, 1, 0.6], [2.0, 0.6, 0.9], [3.0, 0.45, 1.3], [4.2, 0.3, 2], [5.4, 0.2, 3], [6.8, 0.12, 4]].forEach(([r, a, d]) => v += a * Math.sin(TAU * f * r * t) * Math.exp(-t * d)); return v * (1 - Math.exp(-t * 400)); }), base: 60 };
  // pizzicato strings and a harp: plucked (base C4 / C5)
  SMP.pizz = { b: ks(N(60), 0.7, 0.5, 0.993), base: 60 };
  SMP.harp = { b: ks(N(72), 1.4, 0.7, 0.998), base: 72 };
  // a slap-ish bass: plucked, then low-passed by the KS itself (base C2)
  SMP.bassp = { b: ks(N(36), 1.0, 0.45, 0.998), base: 36 };
  // timpani (base G2)
  SMP.timp = { b: mkBuf(1.8, t => { const f = N(43) * (1 + 0.04 * Math.exp(-t * 20)); return (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.5 * t) * Math.exp(-t * 4) + 0.3 * Math.sin(TAU * f * 1.98 * t)) * Math.exp(-t * 2.2) + (t < 0.02 ? (Math.random() - 0.5) * (1 - t / 0.02) * 1.2 : 0); }), base: 43 };
  // drums
  SMP.kick = { b: mkBuf(0.35, t => Math.sin(TAU * (50 * t + 90 * (1 - Math.exp(-t * 28)) / 28)) * Math.exp(-t * 9) + (t < 0.003 ? 0.6 : 0)), base: 60 };
  SMP.snare = { b: mkBuf(0.3, (t, i, s) => { s.n = (s.n || 0) * 0.3 + (Math.random() * 2 - 1) * 0.7; return s.n * Math.exp(-t * 18) * 0.9 + Math.sin(TAU * 190 * t) * Math.exp(-t * 25) * 0.6; }), base: 60 };
  SMP.hat = { b: mkBuf(0.06, (t, i, s) => { const w = Math.random() * 2 - 1; const o = w - (s.p || 0); s.p = w; return o * Math.exp(-t * 70); }), base: 60 };
  SMP.ohat = { b: mkBuf(0.35, (t, i, s) => { const w = Math.random() * 2 - 1; const o = w - (s.p || 0); s.p = w; return o * Math.exp(-t * 9); }), base: 60 };
  SMP.crash = { b: mkBuf(1.6, (t, i, s) => { const w = Math.random() * 2 - 1; const o = w - (s.p || 0) * 0.6; s.p = w; return o * Math.exp(-t * 2.2) * (0.6 + 0.4 * Math.sin(TAU * 3200 * t)); }), base: 60 };
  SMP.tom = { b: mkBuf(0.45, t => Math.sin(TAU * (120 * t + 60 * (1 - Math.exp(-t * 12)) / 12)) * Math.exp(-t * 7) + (t < 0.01 ? (Math.random() - 0.5) * 0.5 : 0)), base: 60 };
  SMP.wood = { b: mkBuf(0.12, t => (Math.sin(TAU * 1250 * t) + 0.5 * Math.sin(TAU * 1870 * t)) * Math.exp(-t * 50)), base: 60 };
  // sleigh bells: little bursts of shimmering metal
  SMP.jingle = { b: mkBuf(0.35, t => { let v = 0; for (let k = 0; k < 5; k++) { const t0 = k * 0.012; if (t > t0) v += Math.sin(TAU * (5200 + k * 730) * (t - t0)) * Math.exp(-(t - t0) * 22) + Math.sin(TAU * (7400 + k * 410) * (t - t0)) * Math.exp(-(t - t0) * 30) * 0.6; } return v; }), base: 60 };
  // noise for effects
  SMP.noise = { b: mkBuf(2, () => Math.random() * 2 - 1), base: 60 };
  // synth waves (PeriodicWave), like SNES looped single-cycle samples
  const pw = (h) => { const re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((a, i) => im[i + 1] = a); return AC.createPeriodicWave(re, im); };
  const pulse = d => { const h = []; for (let n = 1; n <= 32; n++) h.push(2 / (n * Math.PI) * Math.sin(n * Math.PI * d)); return pw(h); };
  WAVES.pulse25 = pulse(0.25); WAVES.pulse12 = pulse(0.125); WAVES.pulse50 = pulse(0.5);
  WAVES.flute = pw([1, 0.18, 0.06, 0.02]);
  WAVES.clar = pw([1, 0, 0.45, 0, 0.25, 0, 0.12, 0, 0.06]);
  WAVES.tuba = pw([1, 0.6, 0.3, 0.12, 0.05]);
  WAVES.bass = pw([1, 0.45, 0.25, 0.12, 0.06, 0.03]);
}
const WAVES = {};

/* --- voices --- */
// instruments: a sample, or a synth voice with an envelope; vel 0..1, pan -1..1
const INS = {
  bell: { ring: true, s: 'bell', v: 0.3, echo: 0.5 }, mbox: { ring: true, s: 'mbox', v: 0.55, echo: 0.5 }, tubular: { ring: true, s: 'tubular', v: 0.8, echo: 0.6 },
  pizz: { s: 'pizz', v: 0.6, echo: 0.3 }, harp: { ring: true, s: 'harp', v: 0.5, echo: 0.45 }, bassp: { s: 'bassp', v: 0.7, echo: 0.05 },
  timp: { ring: true, s: 'timp', v: 0.9, echo: 0.2 }, kick: { ring: true, s: 'kick', v: 0.6, echo: 0 }, snare: { s: 'snare', v: 0.55, echo: 0.2 },
  hat: { s: 'hat', v: 0.22, echo: 0 }, ohat: { s: 'ohat', v: 0.18, echo: 0.1 }, crash: { ring: true, s: 'crash', v: 0.35, echo: 0.2 },
  tom: { s: 'tom', v: 0.7, echo: 0.2 }, wood: { s: 'wood', v: 0.7, echo: 0.15 }, jingle: { ring: true, s: 'jingle', v: 0.32, echo: 0.25 },
  lead: { w: 'pulse25', a: 0.01, d: 0.15, su: 0.7, r: 0.08, v: 0.16, vib: 0.012, vd: 0.18, lp: 5200, echo: 0.35 },
  gralla: { w: 'pulse12', a: 0.015, d: 0.1, su: 0.85, r: 0.05, v: 0.17, vib: 0.018, vd: 0.1, lp: 6000, echo: 0.3 },
  flute: { w: 'flute', a: 0.04, d: 0.1, su: 0.85, r: 0.12, v: 0.3, vib: 0.01, vd: 0.15, lp: 7000, echo: 0.45, breath: 0.04 },
  clar: { w: 'clar', a: 0.02, d: 0.1, su: 0.8, r: 0.08, v: 0.24, vib: 0.006, vd: 0.2, lp: 3200, echo: 0.35 },
  brass: { w: 'sawtooth', a: 0.03, d: 0.2, su: 0.75, r: 0.12, v: 0.26, vib: 0.008, vd: 0.25, lp: 1800, lpEnv: 2600, echo: 0.35 },
  strings: { w: 'sawtooth', a: 0.12, d: 0.3, su: 0.8, r: 0.35, v: 0.05, det: 9, lp: 2300, echo: 0.5 },
  choir: { w: 'sawtooth', a: 0.18, d: 0.3, su: 0.85, r: 0.4, v: 0.07, det: 6, formant: [800, 1150, 2900], echo: 0.55 },
  tuba: { w: 'tuba', a: 0.02, d: 0.15, su: 0.6, r: 0.06, v: 0.2, lp: 900, echo: 0.05 },
  bass: { w: 'bass', a: 0.005, d: 0.25, su: 0.45, r: 0.06, v: 0.34, lp: 1400, echo: 0.05 },
  sq: { w: 'square', a: 0.002, d: 0.08, su: 0.5, r: 0.04, v: 0.2, lp: 6000, echo: 0.3 },
};
function out(bus, pan, echo) {
  let node = AC.createGain();
  let p = node;
  if (pan && AC.createStereoPanner) { const sp = AC.createStereoPanner(); sp.pan.value = pan; node.connect(sp); p = sp; }
  p.connect(bus);
  if (echo) { const e = AC.createGain(); e.gain.value = echo; p.connect(e); e.connect(BUS.echoIn); }
  return node;
}
// play a note: instrument name, midi note, start time (AC), length in seconds, volume 0..1, pan, which bus
function note(ins, midi, t, dur, vel, pan, bus, bend) {
  if (!AC || !BUS) return;
  const I = INS[ins]; if (!I) return; vel = vel == null ? 1 : vel; bus = bus || BUS.music;
  const o = out(bus, pan || 0, I.echo);
  if (I.s) {
    const S = SMP[I.s]; const src = AC.createBufferSource(); src.buffer = S.b;
    src.playbackRate.setValueAtTime(Math.pow(2, (midi - S.base) / 12), t);
    if (bend) src.playbackRate.exponentialRampToValueAtTime(Math.pow(2, (midi + bend - S.base) / 12), t + dur);
    o.gain.setValueAtTime(I.v * vel, t);
    if (!I.ring && dur < S.b.duration * 0.9) o.gain.setTargetAtTime(0, t + dur, 0.06);
    src.connect(o); src.start(t); src.stop(t + Math.min(S.b.duration, dur + 0.5) + 0.05);
    return;
  }
  const f = N(midi), end = t + dur, peak = I.v * vel;
  const g = o.gain; g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(peak, t + I.a); g.setTargetAtTime(peak * I.su, t + I.a, I.d / 3);
  g.setValueAtTime(peak * I.su, end); g.setTargetAtTime(0, end, I.r / 3);
  let last = o;
  if (I.lp) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = I.lp; fl.Q.value = 0.7;
    if (I.lpEnv) { fl.frequency.setValueAtTime(I.lp * 0.5, t); fl.frequency.linearRampToValueAtTime(I.lp + I.lpEnv, t + I.a + 0.04); fl.frequency.setTargetAtTime(I.lp, t + I.a + 0.04, 0.15); }
    fl.connect(last); last = fl; }
  if (I.formant) { const mix = AC.createGain(); mix.gain.value = 1; I.formant.forEach((ff, i) => { const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = 6 + i * 2; const gg = AC.createGain(); gg.gain.value = [1.4, 0.9, 0.35][i]; mix.connect(bp); bp.connect(gg); gg.connect(last); }); last = mix; }
  const oscs = (I.det ? [-I.det, I.det] : [0]).map(dc => {
    const os = AC.createOscillator(); if (WAVES[I.w]) os.setPeriodicWave(WAVES[I.w]); else os.type = I.w;
    os.frequency.setValueAtTime(f, t); os.detune.value = dc;
    if (bend) os.frequency.exponentialRampToValueAtTime(N(midi + bend), end);
    os.connect(last); os.start(t); os.stop(end + I.r + 0.1); return os;
  });
  if (I.vib && dur > 0.25) {   // a delayed vibrato, like a real player
    const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * I.vib, t + (I.vd || 0.2) + 0.15);
    lfo.connect(lg); oscs.forEach(os => lg.connect(os.frequency)); lfo.start(t); lfo.stop(end + I.r + 0.1);
  }
  if (I.breath) noise(t, Math.min(0.08, dur), 'bandpass', 2400, 2400, 1, I.breath * vel, pan, bus);
}
// a filtered noise burst, with the filter sweeping f0 -> f1 (whooshes, splats, cheers)
function noise(t, dur, type, f0, f1, q, vol, pan, bus, attack) {
  if (!AC || !BUS) return;
  const src = AC.createBufferSource(); src.buffer = SMP.noise.b; src.loop = true;
  const fl = AC.createBiquadFilter(); fl.type = type; fl.Q.value = q || 1; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const o = out(bus || BUS.sfx, pan || 0, 0.25);
  o.gain.setValueAtTime(0.0001, t); o.gain.linearRampToValueAtTime(vol, t + (attack || 0.005)); o.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  src.connect(fl); fl.connect(o); src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
// the old simple beep, still handy
function beep(f, d, type, vol, when, f2) {
  if (!AC || !BUS) return;
  const t = AC.currentTime + (when || 0); const o = AC.createOscillator(); const g = out(BUS.sfx, 0, 0.2);
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(vol || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  o.connect(g); o.start(t); o.stop(t + d + 0.02);
}

/* --- sound effects --- */
const sn = (ins, m, w, d, v, pan, bend) => { if (AC && BUS) note(ins, m, AC.currentTime + (w || 0) + 0.005, d || 0.2, v, pan, BUS.sfx, bend); };
const _last = {};
function every(k, s) { if (!AC) return false; const t = AC.currentTime; if (_last[k] && t - _last[k] < s) return false; _last[k] = t; return true; }
const sfx = {
  join() { sn('bell', 79, 0, .3, .7); sn('bell', 86, .09, .5, .7); sn('harp', 67, 0, .5, .6); },
  step() { if (!every('step', 0.04)) return; sn('wood', 72 + Math.floor(Math.random() * 3), 0, .1, .8); sn('jingle', 60, 0, .15, .35); },
  dice() { for (let i = 0; i < 9; i++) { sn('wood', 66 + Math.floor(Math.random() * 12), i * 0.055 + Math.random() * 0.02, .06, 0.35 + Math.random() * 0.3, Math.random() - 0.5); } },
  land() { sn('kick', 55, 0, .2, .5); sn('bell', 88, .02, .4, .6); sn('bell', 95, .1, .6, .5); },
  oca() {   // a goose: honk honk!
    [0, 0.2].forEach((w, i) => { if (!AC) return; const t = AC.currentTime + w;
      const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(i ? 370 : 340, t); o.frequency.linearRampToValueAtTime(i ? 300 : 290, t + 0.16);
      const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 3; const g = out(BUS.sfx, 0, 0.25);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.02); g.gain.setTargetAtTime(0, t + 0.13, 0.03);
      o.connect(bp); bp.connect(g); o.start(t); o.stop(t + 0.3); });
    sn('harp', 79, .42, .3, .5); sn('harp', 84, .5, .5, .5);
  },
  tap() { if (every('tap', 0.03)) sn('wood', 79, 0, .05, .5); },
  pop() { if (!every('pop', 0.05)) return; sn('bell', 83, 0, .12, .55); sn('bell', 88, .06, .4, .55); },   // a coin
  bad() { if (!every('bad', 0.1)) return; sn('sq', 64, 0, .12, .8, 0, -3); sn('sq', 60, .12, .25, .8, 0, -4); },
  win() { [72, 76, 79, 84].forEach((m, i) => { sn('bell', m + 12, i * .08, .5, .5); sn('brass', m, i * .08, .14, .7); }); sn('brass', 84, .32, .5, .8); sn('brass', 79, .32, .5, .6); sn('crash', 60, .32, 1, .5); },
  go() { sn('brass', 72, 0, .35, .9); sn('brass', 79, 0, .35, .8); sn('brass', 84, 0, .45, .9); sn('crash', 60, 0, 1, .6); sn('kick', 60, 0, .3, .9); },
  tick() { sn('wood', 84, 0, .1, .9); sn('bell', 84, 0, .3, .35); },
  slide() { noise(AC ? AC.currentTime : 0, .8, 'bandpass', 3000, 400, 2, .35); for (let i = 0; i < 6; i++) sn('jingle', 60, i * .1, .2, .7 - i * .08); },
  ploof() { if (!every('ploof', 0.08) || !AC) return; noise(AC.currentTime, .35, 'lowpass', 3000, 200, 1, .45); sn('kick', 48, 0, .2, .5); },
  boing() { sn('sq', 60, 0, .25, .7, 0, 12); },
  whoosh() { if (AC) noise(AC.currentTime, .4, 'bandpass', 500, 3500, 1.5, .3, 0, null, .15); },
  star() { [84, 88, 91, 96].forEach((m, i) => sn('bell', m, i * .05, .35, .45, (i - 1.5) * .3)); },
  cheer() {   // a little crowd: shaped noise + jingles
    if (!AC) return; const t = AC.currentTime; for (let i = 0; i < 5; i++) noise(t + i * 0.05, 1.4, 'bandpass', 900 + i * 300, 1500 + i * 200, 2, .22, (i - 2) * .3, null, .2);
    for (let i = 0; i < 8; i++) sn('jingle', 60, i * .12, .2, .4);
  },
  roll(sec) {   // a snare drumroll that swells, then a crash
    if (!AC) return; const t = AC.currentTime; const n = Math.floor(sec / 0.05);
    for (let i = 0; i < n; i++) note('snare', 60, t + i * 0.05, .05, 0.15 + 0.85 * (i / n), (i % 2 ? .1 : -.1), BUS.sfx);
    for (let i = 0; i < 4; i++) note('timp', 43, t + i * sec / 4, .8, 0.3 + i * .2, 0, BUS.sfx);
  },
  crash() { sn('crash', 60, 0, 1.6, 1); sn('timp', 43, 0, 1.2, 1); sn('kick', 60, 0, .3, 1); },
  wheel() { if (every('wheel', 0.04)) sn('wood', 88, 0, .04, .5); },
  bellStroke(n) { sn('tubular', 50, 0, 3.5, .9); sn('tubular', 62, 0.01, 3, .35); },   // the clock tower (n: stroke number)
};

/* --- the sequencer --- */
// a song: { bpm, bar (steps per bar, 16 = 4/4, 12 = 3/4), loop, next, chords: 'G C D G', tracks: [...] }
// track: { ins, n: 'notes' | gen: 'bass'|'oompah'|'waltz'|'pad'|'arp'|'drum', v (volume), pan, oct, d (default length) }
// notes: 'e5:2 g5 r:4 c4+e4+g4:8', a length is in 16th steps; 'r' is a rest; bar lines | are ignored
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function pnote(s) { const m = /^([a-g])(s?)(-?\d)$/.exec(s); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] ? 1 : 0) : null; }
function chordNotes(c) {   // 'G', 'Em', 'D7', 'As' (A sharp = B flat), 'Fsm'
  const m = /^([A-G])(s?)(m?)(7?)$/.exec(c); const r = NOTE[m[1].toLowerCase()] + (m[2] ? 1 : 0);
  const n = [r, r + (m[3] ? 3 : 4), r + 7]; if (m[4]) n.push(r + 10); return n;
}
function compile(song) {
  const ch = (song.chords || '').split(/\s+/).filter(Boolean); const bar = song.bar || 16;
  const tracks = song.tracks.map(tr => {
    const ev = []; let len = 0;
    if (tr.n) {
      let pos = 0; tr.n.replace(/\|/g, ' ').split(/\s+/).filter(Boolean).forEach(tok => {
        const [nm, l] = tok.split(':'); const L = l ? +l : (tr.d || 2);
        if (nm !== 'r') nm.split('+').forEach(x => { const m = tr.drum ? +x : pnote(x); if (m != null) ev.push({ p: pos, m, l: L }); });
        pos += L;
      });
      len = pos;
    } else if (tr.gen === 'drum') {   // pattern lines: one char per step; k s h o c j w t
      const map = { k: 'kick', s: 'snare', h: 'hat', o: 'ohat', c: 'crash', j: 'jingle', w: 'wood', t: 'tom', T: 'timp' };
      tr.p.forEach(line => { line = line.replace(/ /g, ''); for (let i = 0; i < line.length; i++) if (map[line[i]]) ev.push({ p: i, m: 60, l: 1, ins: map[line[i]] }); len = Math.max(len, line.length); });
    } else {
      ch.forEach((c, b) => {
        const nn = chordNotes(c), o = 12 * ((tr.oct || 3) + 1), at = b * bar, r = nn[0] + o;
        if (tr.gen === 'bass') for (let i = 0; i < bar; i += 4) ev.push({ p: at + i, m: (i / 4) % 2 ? r + 7 : r, l: 3 });
        if (tr.gen === 'bass8') for (let i = 0; i < bar; i += 2) ev.push({ p: at + i, m: [r, r + 12, r + 7, r + 12][(i / 2) % 4], l: 2 });
        if (tr.gen === 'oompah') for (let i = 0; i < bar; i += 4) { if ((i / 4) % 2 === 0) ev.push({ p: at + i, m: (i / 8) % 2 ? r + 7 - 12 : r, l: 2 }); else nn.slice(0, 3).forEach(x => ev.push({ p: at + i, m: x + o + 12, l: 2, alt: true })); }
        if (tr.gen === 'waltz') { ev.push({ p: at, m: r, l: 4 }); [4, 8].forEach(i => nn.slice(0, 3).forEach(x => ev.push({ p: at + i, m: x + o + 12, l: 3, alt: true }))); }
        if (tr.gen === 'pad') nn.slice(0, 3).forEach(x => ev.push({ p: at, m: x + o, l: bar }));
        if (tr.gen === 'arp') { const seq = [0, 1, 2, 1, 0, 1, 2, 3].map(i => i === 3 ? nn[0] + 12 : nn[i]); for (let i = 0; i < bar; i += (tr.step || 2)) ev.push({ p: at + i, m: seq[(i / (tr.step || 2)) % 8] + o, l: tr.step || 2 }); }
      });
      len = ch.length * bar;
    }
    return { tr, ev, len: tr.len || len };
  });
  const total = Math.max(...tracks.map(t => t.len));
  return { song, tracks, total };
}
const SONGS = {};
let CUR = null;   // { name, c (compiled), t0, step, next scheduled step }
function playSong(name) {
  if (CUR && CUR.name === name) return;
  CUR = null; if (!name || !SONGS[name] || !AC) return;
  if (!SONGS[name]._c) SONGS[name]._c = compile(SONGS[name]);
  CUR = { name, c: SONGS[name]._c, t: AC.currentTime + 0.06, step: 0 };
}
function stopSong() { CUR = null; }
function tickSong() {
  if (!AC || !CUR || mute) { if (CUR && AC) CUR.t = Math.max(CUR.t, AC.currentTime); return; }
  const c = CUR.c, sp = 60 / c.song.bpm / 4;
  if (CUR.t < AC.currentTime - 0.3) CUR.t = AC.currentTime;   // the tab was asleep: don't catch up
  while (CUR && CUR.t < AC.currentTime + 0.15) {
    const st = CUR.step;
    if (st >= c.total && !c.song.loop) { const nx = c.song.next; CUR = null; if (nx) { playSong(nx); } return; }
    c.tracks.forEach(T => {
      const p = st % T.len;
      if (!c.song.loop && st >= T.len) return;
      T.ev.forEach(e => {
        if (e.p !== p) return;
        const tr = T.tr; const ins = e.ins || (e.alt && tr.alt) || tr.ins;
        const swing = c.song.swing && p % 4 === 2 ? sp * 2 * c.song.swing : 0;
        note(ins, e.m + 12 * (tr.tr || 0), CUR.t + swing, e.l * sp * (tr.legato || 0.92), tr.v == null ? 1 : tr.v, tr.pan || 0, BUS.music);
      });
    });
    CUR.step++; CUR.t += sp;
  }
}
setInterval(tickSong, 25);

/* --- the tunes (all original) --- */
const MEL_TITOL = 'd5 g5 g5 a5 g5 fs5 e5:4 | c5 e5 e5 fs5 e5 d5 b4:4 | d5 d5 b5:4 a5 g5 a5:4 | fs5 e5 d5 e5 fs5:8 | d5 g5 g5 a5 g5 fs5 e5:4 | c5 e5 a5 g5 fs5 e5 d5:4 | b5:4 a5 g5 fs5 a5 d5:4 | g5:4 b4 d5 g5:8';
SONGS.titol = { bpm: 150, loop: true, chords: 'G C Em D G C D G', tracks: [
  { ins: 'bell', n: MEL_TITOL, v: 0.7, pan: 0.2 },
  { ins: 'flute', n: MEL_TITOL, v: 0.45, pan: -0.15, tr: -12 },
  { gen: 'bass8', ins: 'bass', oct: 2, v: 0.6 },
  { gen: 'pad', ins: 'strings', oct: 4, v: 0.9 },
  { gen: 'arp', ins: 'harp', oct: 4, step: 2, v: 0.35, pan: -0.4 },
  { gen: 'drum', p: ['k.......k.k.....', '....s.......s...', 'j.j.j.j.j.j.j.j.'], len: 16 },
] };
SONGS.podi = Object.assign({}, SONGS.titol, { bpm: 132, tracks: [
  { ins: 'brass', n: MEL_TITOL, v: 0.8, pan: 0.1 }, { ins: 'bell', n: MEL_TITOL, v: 0.55, pan: -0.2, tr: 12 },
  { gen: 'oompah', ins: 'tuba', alt: 'pizz', oct: 2, v: 0.9 }, { gen: 'pad', ins: 'choir', oct: 4, v: 0.8 },
  { gen: 'drum', p: ['k.......k.......', '....s.......s..s', 'j...j...j...j...'], len: 16 },
] });
const MEL_TAULER = 'a4:4 c5 a4 g4:4 f4:4 | e4 f4 g4:4 c5:4 r:4 | d5:4 c5 as4 a4:4 g4:4 | a4 g4 f4 e4 g4:8 | a4:4 c5 a4 g4:4 f4:4 | d5 e5 f5:4 e5 d5 c5:4 | as4 a4 g4 as4 a4 g4 e4:4 | f4:8 r:8';
SONGS.tauler = { bpm: 112, loop: true, swing: 0.18, chords: 'F C As C F Dm C F', tracks: [
  { ins: 'flute', n: MEL_TAULER, v: 0.75, pan: -0.1 },
  { ins: 'mbox', n: MEL_TAULER, v: 0.35, tr: 12, pan: 0.3 },
  { gen: 'oompah', ins: 'bassp', alt: 'pizz', oct: 2, v: 0.75 },
  { gen: 'pad', ins: 'strings', oct: 4, v: 0.55 },
  { gen: 'drum', p: ['j...j...j...j.j.', '......w.......w.'], len: 16 },
] };
const MEL_CURSA = 'a4 a4:1 a4:1 c5 e5 a5:4 g5 e5 | f5 e5 d5 c5 d5:4 c5 a4 | g4 g4:1 g4:1 b4 d5 g5:4 f5 d5 | e5 d5 c5 b4 gs4:8 | a4 a4:1 a4:1 c5 e5 a5:4 g5 e5 | f5 g5 a5 g5 f5 e5 d5:4 | e5 f5 g5:4 b5:4 d6:4 | b5 gs5 e5:4 b4:4 e5:4';
SONGS.cursa = { bpm: 168, loop: true, chords: 'Am F G E Am F G E', tracks: [
  { ins: 'lead', n: MEL_CURSA, v: 0.85, pan: 0.15 },
  { ins: 'bell', n: MEL_CURSA, v: 0.3, tr: 12, pan: -0.3 },
  { gen: 'bass8', ins: 'bass', oct: 2, v: 0.85 },
  { gen: 'pad', ins: 'strings', oct: 4, v: 0.5 },
  { gen: 'drum', p: ['k.....k.k.....k.', '....s.......s.ss', 'h.h.h.h.h.h.h.ho'], len: 16 },
] };
const MEL_MIST = 'd4 r f4 r a4 r f4 r | d4 r f4 r as4 a4 gs4 a4 | g4 r as4 r d5 r as4 r | a4 r cs5 r e5 f5 e5 cs5 | d4 r f4 r a4 r f4 r | f5 r d5 r as4 r f4 r | g4 as4 d5 g5 f5 e5 d5 cs5 | a4:4 e4:4 a3:4 r:4';
SONGS.misteri = { bpm: 100, loop: true, chords: 'Dm Dm Gm A7 Dm As Gm A', tracks: [
  { ins: 'pizz', n: MEL_MIST, v: 0.9, pan: -0.15 },
  { ins: 'mbox', n: 'r:16 r:12 a5:4 | r:16 r:8 e6:8 | r:16 r:12 a5:4 | r:16 r:8 cs6:8', v: 0.4, pan: 0.4 },
  { gen: 'bass', ins: 'bassp', oct: 2, v: 0.6 },
  { gen: 'pad', ins: 'choir', oct: 3, v: 0.35 },
  { gen: 'drum', p: ['....w.......w..w'], len: 16 },
] };
const MEL_FESTA = 'e5 g5 e5 c5 g4:4 c5:4 | d5 f5 d5 b4 g4:4 b4:4 | e5 g5 c6:4 b5 a5 g5:4 | a5 g5 f5 e5 d5:8 | e5 g5 e5 c5 g4:4 c5:4 | f5 a5 f5 c5 a4:4 f5:4 | e5 d5 c5 d5 e5 f5 d5:4 | c5:4 g4:4 c5:8';
SONGS.festa = { bpm: 126, loop: true, chords: 'C G7 C G7 C F G7 C', tracks: [
  { ins: 'clar', n: MEL_FESTA, v: 0.85, pan: 0.1 },
  { ins: 'harp', n: MEL_FESTA, v: 0.3, tr: 12, pan: -0.35 },
  { gen: 'oompah', ins: 'tuba', alt: 'pizz', oct: 2, v: 0.85 },
  { gen: 'drum', p: ['k.......k.......', '....s.......s...', '..h...h...h...h.'], len: 16 },
] };
const MEL_CASTELL = 'd5 fs5 a5:4 a5 b5 a5:4 | g5 fs5 e5 d5 e5:4 r:4 | d5 fs5 a5:4 d6 cs6 b5:4 | a5 g5 fs5 e5 a5:8 | fs5:4 e5 d5 a5:4 fs5:4 | g5 a5 b5 a5 g5 fs5 e5:4 | fs5 e5 d5 cs5 e5:4 a4:4 | d5:8 r:4 a4 cs5';
SONGS.castell = { bpm: 112, loop: true, chords: 'D G D A D G A D', tracks: [
  { ins: 'gralla', n: MEL_CASTELL, v: 0.85, pan: -0.1 },
  { ins: 'gralla', n: MEL_CASTELL, v: 0.4, tr: -5, pan: 0.3 },   // the second gralla, a fourth below
  { gen: 'bass', ins: 'bass', oct: 2, v: 0.6 },
  { gen: 'drum', p: ['t...t...t.t.t...', 'k.......k.......'], len: 16 },
] };
const MEL_VALS = 'b4:4 d5:4 g5:4 | fs5:4 e5:4 d5:4 | e5:4 g5:4 c6:4 | b5:8 a5:4 | b5:4 a5:4 g5:4 | fs5:4 e5:4 b4:4 | c5:4 e5:4 fs5:4 | g5:8 r:4';
SONGS.vals = { bpm: 138, bar: 12, loop: true, chords: 'G G C D G Em D G', tracks: [
  { ins: 'mbox', n: MEL_VALS, v: 0.9, pan: 0.15 },
  { ins: 'flute', n: MEL_VALS, v: 0.4, tr: -12, pan: -0.2 },
  { gen: 'waltz', ins: 'bassp', alt: 'pizz', oct: 2, v: 0.7 },
  { gen: 'pad', ins: 'strings', oct: 4, v: 0.4 },
  { gen: 'drum', p: ['j...j.j.j...'], len: 12 },
] };
// jingles (play once)
SONGS.intro = { bpm: 150, loop: false, chords: 'C C', tracks: [
  { ins: 'brass', n: 'g4 c5 e5 g5:6 e5 g5:14', v: 0.85 }, { ins: 'brass', n: 'e4 g4 c5 e5:6 c5 e5:14', v: 0.6, pan: 0.3 },
  { ins: 'bell', n: 'g5 c6 e6 g6:6 e6 g6:14', v: 0.4, pan: -0.3 }, { gen: 'pad', ins: 'strings', oct: 4, v: 0.7 },
  { gen: 'drum', p: ['k.....k.k.......', 'c...............'] },
] };
SONGS.temps = { bpm: 160, loop: false, chords: 'C', tracks: [
  { ins: 'lead', n: 'c6 g5 e5 c5 g4:8', v: 1 }, { ins: 'brass', n: 'c5 g4 e4 c4 g3:8', v: 0.7 }, { ins: 'bell', n: 'c6 g5 e5 c5 g4:8', v: 0.6, tr: 12 },
  { gen: 'drum', p: ['k.......c.......'] },
] };
SONGS.resultats = { bpm: 140, loop: false, next: 'resloop', chords: 'C F G C', tracks: [
  { ins: 'brass', n: 'c5 e5 g5 c6:4 g5 c6:4 | a5 c6 a5 f5:4 a5:6 | b5 a5 g5 f5 e5 d5 g5:4 | c6:16', v: 0.8 },
  { ins: 'bell', n: 'c5 e5 g5 c6:4 g5 c6:4 | a5 c6 a5 f5:4 a5:6 | b5 a5 g5 f5 e5 d5 g5:4 | c6:16', v: 0.35, tr: 12, pan: 0.3 },
  { gen: 'oompah', ins: 'tuba', alt: 'pizz', oct: 2, v: 0.8 },
  { gen: 'drum', p: ['k.......k.......', '....s.......s...', 'j.j.j.j.j.j.j.j.'] },
] };
SONGS.resloop = { bpm: 112, loop: true, chords: 'C F G C', tracks: [
  { ins: 'mbox', n: 'e5:4 g5:4 c6:8 | a5:4 c6:4 f5:8 | d5:4 g5:4 b5:8 | c6:12 r:4', v: 0.55 },
  { gen: 'arp', ins: 'harp', oct: 4, step: 2, v: 0.35 }, { gen: 'pad', ins: 'strings', oct: 4, v: 0.4 },
  { gen: 'drum', p: ['j...j...j...j...'] },
] };
SONGS.victoria = { bpm: 126, loop: false, next: 'podi', chords: 'C C G C', tracks: [
  { ins: 'brass', n: 'g4 g4:1 g4:1 c5:6 g4 c5 e5 | g5:8 e5:4 c5:4 | d5 d5:1 d5:1 g5:6 f5 e5 d5 | c5:16', v: 0.95 },
  { ins: 'brass', n: 'e4 e4:1 e4:1 g4:6 e4 g4 c5 | e5:8 c5:4 g4:4 | b4 b4:1 b4:1 d5:6 d5 c5 b4 | g4:16', v: 0.6, pan: 0.3 },
  { ins: 'bell', n: 'g5 g5:1 g5:1 c6:6 g5 c6 e6 | g6:8 e6:4 c6:4 | d6 d6:1 d6:1 g6:6 f6 e6 d6 | c6:16', v: 0.4, pan: -0.3 },
  { gen: 'pad', ins: 'strings', oct: 4, v: 0.9 }, { gen: 'pad', ins: 'choir', oct: 4, v: 0.7 },
  { ins: 'timp', drum: true, n: '43:2 43:1 43:1 48:4 43:4 43:4 | 48:16 | 43:2 43:1 43:1 43:4 43:4 43:4 | 48:2 48:1 48:1 48:12', v: 0.9 },
  { gen: 'drum', p: ['c...............................................................c'] },
] };
// which tune for each moment (minigames pick a mood; Tió and the bells make their own music)
const MUSICA_MJ = { cav: 'cursa', sacs: 'cursa', salt: 'cursa', baixada: 'cursa', boles: 'cursa', patinatge: 'vals',
  regals: 'misteri', caganer: 'misteri', pilota: 'festa', canelons: 'festa', tortell: 'festa', pastorets: 'festa', castell: 'castell', tio: null, campanades: null };
let _jingleKey = null;
function musicaAra() {
  if (!musicOn) return null;
  const sc = G.scene;
  if (sc === 'titol') return 'titol';
  if (sc === 'pou') return 'vals';
  if (sc === 'final') return G.boom ? (G.finalPodi && (!CUR || CUR.name !== 'victoria') ? 'podi' : 'victoria') : null;
  if (sc === 'mj' && G.mj) {
    const ph = G.mj.phase;
    if (ph === 'intro') return 'intro';
    if (ph === 'joc') return MUSICA_MJ[G.mj.id] === undefined ? 'cursa' : MUSICA_MJ[G.mj.id];
    if (ph === 'temps') return 'temps';
    if (ph === 'res') return 'resultats';
    return null;
  }
  return 'tauler';
}
// called every frame: switch tunes when the moment changes (a jingle plays once per moment)
function musicAuto() {
  if (!AC) return;
  let want = musicaAra();
  const key = want + '|' + G.scene + '|' + (G.mj ? G.mj.phase + G.mj.t0 + (G.mj.prova ? 'p' : '') : '');
  if (want && SONGS[want] && !SONGS[want].loop) {   // a jingle: play once for this moment, then its "next" (or silence)
    if (_jingleKey === key) return;
    _jingleKey = key; CUR = null; playSong(want); return;
  }
  if (CUR && SONGS[CUR.name] && !SONGS[CUR.name].loop) {   // let a jingle finish, unless the moment changed
    if (_jingleKey === key || (CUR.name === 'victoria' && want === 'victoria')) return;
  }
  if (CUR && want && CUR.name === want) return;
  if (CUR && CUR.name === 'resloop' && want === 'resultats') return;
  if (CUR && CUR.name === 'podi' && G.scene === 'final') return;
  _jingleKey = null;
  if (!want) { CUR = null; return; }
  playSong(want);
}
function music(on) { musicOn = true; }   // kept for older calls: the tune now follows the scene by itself
