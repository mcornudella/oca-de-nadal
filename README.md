# L'Oca de Nadal 🎄

*de la família Martín Mestre*

A Christmas party game for 2 to 4 cousins: a **joc de l'oca** where every square is a minigame, in the spirit of Mario Party. The board shows on the **TV**, through a computer's browser. Each player uses their own **phone as the controller**: you shake it to roll the dice, tilt it to steer, and tap the buttons.

**Play it:** https://mcornudella.github.io/oca-de-nadal/

All the text in the game is in Catalan.

---

## How to play

1. On the computer connected to the TV, open the address above. Press **F** for full screen, and click once on the page so the sound can play.
2. Each player scans the QR code on the TV with their phone and taps **Som-hi!** On iPhone, allow "motion" when asked: it's needed for shaking and tilting.
3. Each player then chooses a cousin and **Nen/a** (kid, gets some help) or **Adult** (no help). Press **COMENÇAR** on any phone.

**The goal:** collect the most stars ⭐.

- **Your turn:** roll the dice by shaking the phone or tapping it. Only the player whose turn it is moves.
- **Every square is a minigame,** and everyone plays it at the same time. The order of finish gives stars. The first time a game appears, a practice round comes first, and it doesn't count.
- **Special squares:**
  - Geese: you roll the dice again.
  - The sled: rush down the hill.
  - The wishing well: spin a wheel of prizes.
- **The end:** whoever reaches the **Pessebre** first gets +5 stars, and the game ends. The player with the most stars wins. Everyone gets a medal.

A game takes about 10 minutes with 2 players and about 20 with 4.

### The minigames

| Game | Phone control |
|---|---|
| Caga Tió | Hit on the beat, singing along |
| La Cavalcada | Drag to catch sweets (not the coal!) |
| Salt de llargada | Jump at the line |
| Cursa de sacs | Lift the phone sharply to hop |
| Patinatge | Tilt to skate; crash into others to steal stars |
| Baixada en trineu | Tilt to dodge the trees |
| Boles de neu | Snowball fight: tilt and throw |
| Els canelons de Sant Esteve | In turns: keep the tray level (the others send the cat!) |
| La pilota de l'escudella | Tilt maze |
| Fem castell! | Drop the castellers on the tower |
| On són els regals? | Torch in the dark room |
| Troba el caganer | Magnifying glass |
| Un, dos, tres, pica paret! | Walk with the joystick while l'àvia counts, freeze when she turns |
| El tortell de Reis | In turns: who finds the king? |
| Els Pastorets | Herd the sheep, avoid the devils |

### Trying it without phones

On the title screen:
- **P** opens a test controller in a new tab of the same computer.
- **← →** and **J** let you practise any single minigame.
- **M** turns the sound on or off.

---

## What's in this repository

| | |
|---|---|
| `index.html` | The game for the TV, a single self-contained file |
| `mando.html` | The phone controller page, also self-contained |
| `codi/` | The source code (only needed to change the game) |
| `DISSENY.md` | Design notes: rules, every minigame, network, graphics, sound |

GitHub Pages serves `index.html` and `mando.html` from the top folder. **Those two files are all the game needs to run.**

### Changing the game

```
python3 codi/build.py
```

This rebuilds `index.html` and `mando.html` from `codi/src/`, with fonts, sprites, sound and libraries all inlined, and writes them to `web/`. Copy the two files to the top folder and upload them.

The code is organised as follows:
- `src/tv.js`: the board and the game flow.
- `src/jocs_*.js`: the minigames.
- `src/audio.js`: a small SNES-style sound chip and the music, all original.
- `src/mando.js`: the phone controller.
- `gen/cosins.py`: draws the cousin sprites.
- `test/`: headless-browser tests with simulated phones. They need Python Playwright.

### Credits

- Pixel art, music and code were made for the family with Claude (Anthropic).
- Fonts: *Tiny5* and *Jersey 10* (SIL Open Font License).
- Libraries:
  - [PeerJS](https://peerjs.com) (MIT): connects the phones and the TV.
  - [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT): makes the QR code.
