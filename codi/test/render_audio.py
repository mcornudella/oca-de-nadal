# renders the tunes and the effects offline to WAV/MP3, and reports peak/RMS levels
import asyncio, base64, struct, wave, subprocess, sys, numpy as np
from playwright.async_api import async_playwright
SONGS = [('titol', 26), ('tauler', 20), ('cursa', 14), ('misteri', 20), ('festa', 17), ('castell', 18), ('vals', 15), ('intro', 3), ('temps', 2), ('resultats', 11), ('victoria', 9), ('podi', 16)]
SFX = ['join', 'step', 'dice', 'land', 'oca', 'tap', 'pop', 'bad', 'win', 'go', 'tick', 'slide', 'ploof', 'boing', 'whoosh', 'star', 'cheer', 'crash', 'wheel', 'bellStroke']
JS = r"""async ([name, secs, kind]) => {
  const off = new OfflineAudioContext(2, Math.floor(44100 * secs), 44100);
  AC = new Proxy(off, { get: (o, k) => k === 'currentTime' ? 0.25 : (typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }); buildBus(); buildSamples();
  if (kind === 'song') {
    const c = compile(SONGS[name]); const sp = 60 / c.song.bpm / 4; let t = 0.05, st = 0;
    while (t < secs - 0.3) {
      if (st >= c.total && !c.song.loop) break;
      c.tracks.forEach(T => { const p = st % T.len; if (!c.song.loop && st >= T.len) return;
        T.ev.forEach(e => { if (e.p !== p) return; const tr = T.tr; const ins = e.ins || (e.alt && tr.alt) || tr.ins;
          const sw = c.song.swing && p % 4 === 2 ? sp * 2 * c.song.swing : 0;
          note(ins, e.m + 12 * (tr.tr || 0), t + sw, e.l * sp * (tr.legato || 0.92), tr.v == null ? 1 : tr.v, tr.pan || 0, BUS.music); }); });
      st++; t += sp;
    }
  } else if (kind === 'sfx') { if (name === 'roll') sfx.roll(2.4); else sfx[name](); }
  else if (kind === 'tio') { const M = MINIJOCS.tio; for (let i = 0; i < M.NB; i++) { const t0 = 0.1 + i * M.BEAT; const old = AC; /* schedule at t0 */
      const half = M.BEAT / 2, t = t0; note('bell', M.MEL[i] + 12, t, 0.5, 0.7, 0.1); note('flute', M.MEL[i], t, M.BEAT * 0.8, 0.6, -0.1);
      note('pizz', M.BAIX[i], t, 0.3, 0.8); note('kick', 60, t, 0.2, 0.6); note('wood', 70, t, 0.08, 0.6); note('jingle', 60, t + half, 0.2, 0.5, 0.3); note('pizz', M.BAIX[i] + 12, t + half, 0.2, 0.5);
      if (i === M.NB - 1) { note('crash', 60, t, 1.5, 0.6); note('brass', 79, t, 0.8, 0.6); note('brass', 74, t, 0.8, 0.5); } } }
  const b = await off.startRendering(); const L = b.getChannelData(0), R = b.getChannelData(1);
  const out = new Int16Array(L.length * 2); let pk = 0;
  for (let i = 0; i < L.length; i++) { pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); out[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; out[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  let s = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return [btoa(s), pk];
}"""
def save(path, b64):
    d = base64.b64decode(b64); w = wave.open(path, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(44100); w.writeframes(d); w.close()
    a = np.frombuffer(d, np.int16).astype(np.float32) / 32768; return float(np.sqrt((a ** 2).mean()))
async def main():
    only = sys.argv[1:] 
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1243/chrome-linux64/chrome')
        pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_timeout(500)
        for nm, secs in SONGS:
            if only and nm not in only: continue
            r = await pg.evaluate(JS, [nm, secs, 'song']); rms = save(f'/tmp/snd/{nm}.wav', r[0]); print(f'{nm:10s} peak {r[1]:.2f} rms {rms:.3f}', flush=True)
        if not only or 'sfx' in only:
            parts = []
            for nm in SFX + ['roll']:
                r = await pg.evaluate(JS, [nm, 3.2 if nm in ('roll', 'cheer', 'bellStroke', 'crash') else 1.4, 'sfx']); rms = save(f'/tmp/snd/sfx_{nm}.wav', r[0]); print(f'sfx {nm:10s} peak {r[1]:.2f} rms {rms:.3f}', flush=True); parts.append(f'/tmp/snd/sfx_{nm}.wav')
            open('/tmp/snd/list.txt', 'w').write(''.join(f"file '{x}'\n" for x in parts))
        if not only or 'tio' in only:
            r = await pg.evaluate(JS, ['tio', 14.5, 'tio']); rms = save('/tmp/snd/tio.wav', r[0]); print(f'tio peak {r[1]:.2f} rms {rms:.3f}')
        print('errors', errs); await b.close()
asyncio.run(main())
