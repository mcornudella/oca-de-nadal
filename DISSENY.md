# L'Oca de Nadal: design notes and handover

A Christmas party game for the family, made with Claude in December 2026. A "joc de l'oca" in which every square is a minigame, inspired by Mario Party and the Olympics. The players are **Ernest (4½), Paula (4½), Nico (8) and Violeta (almost 3)**. The TV (the Mac) shows the game, and each player's **iPhone is the controller** (a web page, no app).

It is a companion to *El món de l'Ernest* (`../Joc Ernest/`): the same art style and fonts, and the cousins are drawn with that game's `people.py`.

```
Oca de Nadal/
  web/index.html     <- the TV (built, self-contained)
  web/mando.html     <- the phone controller (built, self-contained)
  LLEGEIX-ME.txt     <- how to put it online and play (for the family)
  DISSENY.md         <- this file
  PROMPT-SEGUENT.md  <- prompt to continue in a new conversation
  codi/
    build.py         <- python3 codi/build.py -> web/index.html + web/mando.html
    src/tv.html, tv.js       <- the TV game (all scenes, board, minigames, audio)
    src/mando.html, mando.js <- the phone controller
    src/common.js    <- shared: CHARS (the cousins, colours, help level), sprite drawing, the network layer
    gen/people.py    <- copied from El món de l'Ernest, plus a `size` option for kids (0.8 toddler, 1.42 eight-year-old)
    gen/cosins.py    <- the four cousins at double resolution (FigK) -> gen/cosins.js (SPR, SPR_K) + cosins_preview.png
    fonts/           <- Tiny5 + Jersey 10 (embedded at build time)
    lib/             <- PeerJS 1.5 and qrcode-generator (inlined at build time)
    test/            <- Playwright tests (simulated phones)
```

## 1. Decisions made with the family
- **Rules (15 Dec 2026, family decision "stars decide"):** a joc de l'oca with a minigame on every square. Only the cousins with a phone play (`JUG`, 2 to 4; no computer players). Minigames give **stars**; only the player whose turn it is moves; reaching the Pessebre gives `CONFIG.BONUS_META` = +5 stars and ends the game; most stars wins (ties: position on the board). Measured with bot phones: about 10 min (2 players), 12 (3), 22 (4) of game time.
- **Language:** all text is in Catalan.
- **Platform:** the TV runs in the Mac's browser on the TV, and the phones scan a QR code. Hosted on **GitHub Pages** (https is needed for shake-to-roll on iPhone).
- **Cousins** (gen/cosins.py; all wear trousers and a top, family request):
  - **Ernest:** exactly as in his game, without the backpack. Blond, purple T-shirt, blue trousers.
  - **Paula:** long dark-brown hair, red top.
  - **Nico:** taller (`size` 1.42), short dark-brown hair, green top.
  - **Violeta:** smaller (`size` 0.8), short blonde hair, **orange top** and jeans (the family changed it from pink, then asked for trousers instead of a dress).
  - Player colours: purple, red, green, orange.
- **Help by age:** `CHARS[k].ajuda` (Violeta 1, Ernest and Paula 0.6 (same age, family: same level), Nico 0). Each phone chooses **Nen/a or Adult** in the lobby (`{t:'nivell'}`, `P[k].nivell`). Always use `aj(k)`: it returns 0 for a human adult.
- **Title subtitle:** "de la família Martín Mestre" (family request).
- **Stars:** `estrellesPer(place)` = JUG.length − place (4-3-2-1 with 4 players), ties share the better place, a score of 0 gets 1. `P[k].punts` shows on the HUD, results, podium and phone. Practice mode doesn't count. (`CONFIG.PUNTS` is unused.)
- **Demo round:** the first time a minigame appears in a game (`G.vistos`), it is played once as "RONDA DE PROVA: no compta!" (max `MG.prova` or 9 s), then "Ara de veritat!" and a fresh `init`. Turn-based games have `noProva: true`.
- **Layouts for 2-4 players:** always loop over `JUG`, place columns with `colX(i, step)` and lanes with `laneY(i, base, step)`; `bgOnce` caches per player count.
- **Reactions:** `pop(x, y, text, col, outline)` floating words, `dazed(x, y)` stars round a head, `confettiMJ`, and `fx(k, kind, n)` → the phone flashes (good/bad/win/ok) and updates its ⭐ count.
  - Caga Tió: each tap counts 1 + ajuda.
  - Cavalcada: the basket is (1 + 0.9·ajuda) wider.
  - Long jump: the timing window is (1 + 1.6·ajuda) wider.
  - The well: each tap pulls more.
- **Kid-friendly:** nobody loses turns, every minigame gives everyone at least 1 star, everybody gets a medal (4th of 4 = "medalla de xocolata"). Tió is slower with the song on screen (karaoke), caganer shows an arrow for players with ajuda ≥ 0.6, canelons turns are ~7 s.

## 2. Board and rules (tv.js)
- **The board:** `META = 48`, a two-ring spiral on a 12x7 grid of 25x20 squares (`RING`). The Pessebre (the goal) is in the middle (`PX, PY, PW, PH`).
- **The pieces:** coins with each cousin's face (`token`). The cousin whose turn it is also stands big on the left of the Pessebre. Those who arrive stand in front of the stable.
- **Squares (`T`):**
  - geese `OCAS` = 5, 9, 14, 18, 23, 27, 32, 36, 41, 45: jump to the next goose and roll again.
  - sled `TRINEU` 6 → 12 ("Turó de la Rovira"): roll again.
  - well `POU` 31: the wishing well (`pouDesitjos`, `DESITJOS`): a wheel, ATURA! on the phone (auto-stop 7 s).
  - all the others cycle through `LLISTA` (15 games).
- **A turn:** the banner, then the phone shows the dice (shake, or tap; SPACE on the Mac). A CPU or offline player rolls by itself after 1.3 s.
  - The piece walks forward.
  - Then the square's effect happens.
  - Reaching or passing 48 → `arribar(k)` (+5 stars) → `final()`.
- **Final scene (`final`, `drawFinal`):** drumroll in the spotlight, the winner (big) throws a die that lands as a star, "Ha guanyat X!", the others jump and cheer, confetti, then the podium.
- **A minigame (`minijoc`):**
  - intro card (3.6 s), then 3-2-1, then play, then "Temps!", then the results.
  - Stars go by place; nobody moves after a minigame. The results show the winner dancing with a crown and the last one sitting ("Ooh!").

## 3. Minigames
Files: `src/tv.js` (Cavalcada, Salt, the runner `minijoc`), `src/jocs_a.js` (helpers + races), `src/jocs_b.js` (balance and searching), `src/jocs_c.js` (rhythm, luck, herding, Tió, well). `build.py` puts them after tv.js and before `tv_start.js`; the board (`buildBoard`) is built after they are registered.

Each game has `col` (square colour), `emoji` + `curt` (phone practice grid), `icona` (a pixmap in `ICONS`), `titol`, `instr` (2 lines), `mando` (what the phones show: an object, or a function `(k, s)` for games in turns; call `refreshMando(s)` when it changes), `init(k)`, `update(s, dt)`, `scores(s)`, `draw(s)`. Optional: `fmt(v)` for the results, `noPremis`.
The order on the board and in the practice list is `LLISTA` (tv.js).

**Helpers (jocs_a.js):**
- `pr(k, id)`: consume a button press.
- `tiltOf(k)`: the tilt, {x, y} in -1..1.
- `aj(k)`: the help level.
- `cpuSteer`: a lagging CPU "tilt".
- Drawing: `chips(val)` for the score chips on top, `nameTag`, `bgOnce` (a cached background), `present`, `ring`, `disc`, `timeBar`, `fmtTemps`.

**Every game should have its CPUs differ** (skill, mistakes), or they move in lockstep (it happened in the sled).

| id | game | control | notes |
|---|---|---|---|
| tio | Caga Tió | A / flick | rhythm (beat 0.78 s): the verse as karaoke; presses off the beat lock you 0.28 s |
| cav | La Cavalcada | finger slider | coal from 2 s: -1 and soot on the face |
| salt | Salt de llargada | A | 2 rounds |
| sacs | Cursa de sacs | jolt / A | hop 0.4 s, extra presses in the air are dropped |
| patinatge | Patinatge | tilt 2D (acceleration) | stars; a fast crash steals a star from the slower skater (daze 0.8 s) |
| baixada | Baixada en trineu | tilt x (absolute) | shared course in 4 columns, trees = 0.9 s crash |
| boles | Boles de neu | tilt 2D + A / flick | a snowball fight in an arena: a hit = +1 and the victim is dazed 1 s |
| canelons | Canelons de Sant Esteve | IN TURNS, tilt x | tray angle = wobble + tilt·0.75; the others send the cat (2 each) |
| pilota | La pilota de l'escudella | tilt 2D (physics) | 4 identical mazes, holes reset to the start |
| castell | Fem castell! | A | the swinging casteller, 10 levels = anxaneta |
| regals | On són els regals? | tilt 2D velocity + A | torches light the dark room, 9 of 14 hiding places |
| caganer | Troba el caganer | tilt 2D + A | a x2 magnifying glass, 3 rounds, sparkles after 10 s |
| campanades | Les dotze campanades | A | 12 strokes, a window around each |
| tortell | El tortell de Reis | IN TURNS, ◀ ▶ + A | 8 slices: figure = 10, bean = 0, others 1 |
| pastorets | Els Pastorets | tilt 2D velocity | 12 sheep flee from shepherds and devils; a penned sheep counts for the nearest shepherd |
| (pou) | the wishing well | ATURA! | a special square, not a minigame |

## 4. Network
- The TV hosts the game. `netHost(code)` listens on **PeerJS** (id `ocanadal-ernest-` + a 4-letter room code, on the free public PeerJS server; WebRTC peer to peer, with PeerJS's STUN/TURN) **and** on a **BroadcastChannel** (`oca-CODE`, test phones in the same browser).
- **Messages:**
  - phone → TV: `{pid, m}`, where `m.t` is one of `hola, tria, canvi, comenca, dau, tap, x, altra, pong`.
  - TV → phone: `{t:'pant', mode, who, ...}`, where the phone modes are `tria, lobby, espera, dau, boto, lliscar, final`. Also `{t:'ping'}` every 2 s.
- **Phone identity:** `pid` lives in sessionStorage, per room.
- **Dropped phones:** a phone counts as offline after 7 s of silence, and the CPU takes over that cousin.
  - The phone reconnects by itself when nothing has been heard for 6.5 s, or when it wakes up.
  - The TV resends `screens[k]` on `hola`.
  - A new phone can take over an offline cousin.
- **The QR address:** the QR points to `mando.html?sala=CODE` next to the TV page when the TV page is served over https. Otherwise it uses `CONFIG.URL_WEB`; if that is empty, the title asks to press P (local test).
- **Phone extras:**
  - "Som-hi!" asks iOS for motion + orientation permission (both requests start inside the tap).
  - The screen is kept awake (Wake Lock).
  - Taps are capped at about 12 per second on the TV.
- **The pad (phone mode `pad`, the "Nintendo" remote):** `{text, tilt, jolt, flick, botons: [{id, label, color}]}`.
  - Buttons send `{t:'b', id}`; `id` 'a' also counts as an old 'tap'.
  - **Tilt** sends `{t:'m', x, y}` (-1..1, about 20 per second). x = left/right whatever way the phone is held (it uses screen.orientation): portrait uses gamma; landscape uses ±beta. y is forwards/backwards, relative to the angle when the screen appeared. 28° = full.
  - The tilt box shows a dot; dragging a finger (or the mouse) in it overrides the tilt like a joystick.
  - **Jolt** (|a| - g > 7.5) sends button 'salt'. **Flick** (> 9) sends 'a'.
- Other phone messages: `{t:'nivell', v}`, `{t:'practica', joc}`. The lobby lists the games in `jocs`.

## 5. Look and sound (16-bit upgrade, 14 Dec 2026)
Family request: "more like a Super Nintendo / 16-bit style, much more detail, more defined, less blurry, it's played on a TV".

**Resolution.** The canvas is **640x360 real pixels** (exactly 3x on a 1080p TV, 6x on 4K). The game is still laid out in **320x180 units**: every frame draws with a x2 transform (`S2`), so positions can land on half units (one real pixel); `snap()` rounds to that grid. `fit()` uses whole-number scaling of the real screen pixels whenever it fills at least 82% of the screen, so every pixel is the same size. The CSS uses `image-rendering: pixelated`.

**No antialiasing anywhere.** This was the cause of the blur.
- **Text:** `txt`/`txtOn` render each string once at real resolution, make the soft edge pixels solid or clear, and cache it (`textCanvas`). `c: 'A|B'` gives a banded vertical gradient with a light line (the logo); `o` is an outline (1 real pixel for Tiny5, 2 for Jersey); `sh` is a shadow; `deep` is an extruded shadow.
- **Shapes on low canvases:** `cfill(g, col, path)` fills a path and makes its edge pixels solid.
- **Shapes per frame:** `disc`, `ring` and `pline` are drawn pixel by pixel at real resolution. `lens(x, y, r, fn)` draws a picture inside a hard-edged circle (the torches, the magnifying glass). Never use `ctx.arc`, `stroke`, `rotate` or `clip` with arcs.
- `rect` snaps to the half-unit grid (to whole pixels on low canvases).

**Gradients.** `dgrad` makes clean colour bands (the SNES sky gradients), not Bayer dithering.

**Backgrounds.** `off(w, h, fn, hi)`:
- `fn(g)` paints at 320x180 on a low canvas.
- It is enlarged with **Scale2x** (`scale2x`: crisp edges, smoother diagonals).
- `g.txt(...)` and `icon(g, ...)` asked for while painting are drawn afterwards at full resolution; `hi(hg)` can add real-pixel details.
- `drawImage(img, x, y)` of such a picture uses its game-unit size (`lw`/`lh`, a small patch of drawImage). On a low canvas its low version is used.

**Background pieces** (jocs_a.js):
- `panot` (Barcelona's flower-tile pavement), `kerb`, `lamp` (a street lamp with its glow).
- `planks`, `wainscot`, `fireplace`.
- `facade` (stone, shutters, iron balconies, the door), `meadow` (tufts and flowers).
- `skyline` (tv.js): two rows of blocks with lit, framed windows, balconies, water tanks, aerials, and the Turó de la Rovira with its bunkers.

**The cousins** are made at **double resolution** (`gen/cosins.py`, `FigK`, K = 2, the same technique as "Bon dia, Ernest!" in El món de l'Ernest): the same skeleton and colours on a grid twice as fine, with hair strands and a shine. `SPR_K = 2`; `sprC` draws them at half size, and `sprLH(name)` gives the height in game units. The phone shows them at a whole-number scale.

**Icons** (`ICONS`, 12x10 pixel maps) are enlarged with Scale2x and get a 1-pixel dark outline (`iconCanvas`).

**Props** (`drawProp(key, w, h, ax, ay, x, y, fn)`) are the Tió, presents, floats, snowmen, castellers, sheep, devils, the sled, baskets, the camel and the sacks. The same rect-based drawing code runs once on a small low canvas, which is then enlarged with Scale2x and outlined like a 16-bit sprite, and cached by key. `pdisc` draws filled circles there.

**Boxes.** `panel` draws a dark border with rounded corners and a 1-pixel light bevel on top and left (darker at the bottom).

**Fonts:** Tiny5 8px (`T`) and Jersey 10 at 20/40px (`J`).

**Audio:** WebAudio beeps and an **original** little loop (not a real carol), on the title and the podium. M mutes it.

## 5b. Music and sound (15 Dec 2026, "a polished Super Nintendo game")
`src/audio.js` (built in before tv.js) is a little SNES-style sound chip in WebAudio:
- **Samples made in code at 32 kHz** (`buildSamples`): glockenspiel, music box, tubular bells, pizzicato and harp (Karplus-Strong), plucked bass, timpani, kick, snare, hats, crash, tom, woodblock, sleigh bells. Pitched by playback rate, like the SNES.
- **Synth voices** (`INS`): pulse lead, gralla (12.5% pulse + vibrato), flute (+ breath), clarinet, brass (filter envelope), strings and choir (detuned saws, formants), tuba, bass. Delayed vibrato.
- **The SNES echo:** a stereo feedback delay (0.21/0.28 s) through a dull low-pass; each instrument has its own echo send. Master: soft low-pass, compressor, limiter. `setMute()` (key M).
- **Sequencer:** `SONGS` with bpm, `chords` per bar, and tracks: written notes (`'e5:2 g5 r:4'`, lengths in 16ths) or generated parts (`bass`, `bass8`, `oompah`, `waltz`, `pad`, `arp`, `drum` patterns). Lookahead scheduling every 25 ms.
- **All tunes are original:** `titol`, `tauler` (swing), `cursa` (races), `misteri` (caganer, regals), `festa` (calm games), `castell` (two gralles and a drum), `vals` (patinatge and the well), jingles `intro`, `temps`, `resultats`→`resloop`, `victoria`→`podi`.
- **`musicAuto()`** runs every frame and picks the tune from the scene and the minigame phase (`MUSICA_MJ` per game); jingles play once per moment. The Tió and the bells make their own music: the Tió plays one note of its song per syllable, with a little band on the beat (`MINIJOCS.tio.beatSound`); the clock plays `sfx.bellStroke`.
- **Effects (`sfx`)** use the same instruments: coin, goose honk, dice rattle, drumroll + crash + crowd for the final, wheel ticks, etc. `fx(k,'bad')` also plays `sfx.bad`.
- **Test:** `test/render_audio.py` renders every tune and effect offline to WAV and prints the peak/RMS levels (aim: tunes 0.05-0.10 RMS, peaks under 1).

## 6. Practice mode
From the title: LEFT/RIGHT + J (`G.prIdx`), the phone lobby's "Practicar un joc" grid (message `{t:'practica', joc}`) or `?practica=<id>` call `practicar(id)`. It runs `minijoc(id, who, true)`: intro, play, results, no prizes and no board, then back to the title.

## 7. Testing
Serve `web/` (`python3 -m http.server`) and run the tests:
- `codi/test/t2.py [speed]`: a whole game with 2 simulated phones at `?vel=4`. It saves screenshots and reports the game minutes, minigames and turns.
- `t4.py`: the same game, plus a phone that drops and another that takes the cousin over.
- `t3.py`: the QR and the well.
- `t6.py`: the practice mode (from a phone).
- `t7.py [id,id]`: every minigame in practice mode with a simulated pad phone (tilt + buttons), with screenshots (`shots/j_<id>_*.png`).
- `t8.py`: the lobby with kid/adult, then a full game with points.
- `t9.py`: the sled CPU trace.
- `tvshots.py [ids]`: TV-size (1920x1080) screenshots of the title, the board and some minigames. Look at these after any art change.
- `sim.py`: pacing statistics (rules only).

`?vel=N` speeds up the whole game. `window.__oca` exposes the state.
