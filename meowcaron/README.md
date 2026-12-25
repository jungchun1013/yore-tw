# Meowcaron 🐱🍪

A cozy pixel-art idle clicker set in a tiny macaron factory: pat the shop cat, hire cats that roam the floor, upgrade the machines, serve walk-in customers, bake billions of macarons, then open a new shop for permanent stars. Built as the first title of a reusable idle-game pipeline aimed at CrazyGames.

![gameplay](docs/screenshots/gameplay.gif)

![desktop](docs/screenshots/desktop-midgame.png)

## What is in v0.1

- **Top-down kitchen (Overcooked-style 3/4 view)**: an L-shaped work counter with mixer → piping → oven on top and a conveyor running along it down to the packing box; macarons flow faster as production grows. Each machine has three visible upgrade tiers (steel → copper → gold → sparkling) and each station powers one system: mixer → patting, piping → all cats, oven → offline rate, packing → customer orders.
- **Cats with fur, not palette swaps**: the first seven cats are ordinary house cats (orange-and-white, calico, white, black, cow, orange tabby, grey-and-white); the last three are macaron-coloured "magic" cats. All art is generated from string templates in `src/game/sprites/pixel.ts`.
- **Roaming + petting**: hired cats wander the whole floor and stop at machines to work. Tap one and it reacts in its own happy way (hops, wiggles, or flopping over for belly rubs), meows, pays a few pats' worth of macarons (20 s cooldown per cat) and becomes *loved*: that cat type produces ×1.25 for 60 s, shown by a heart over its head and in its shop row.
- **Journal**: a little diary — tap any cat row (or the 📖 button) for a polaroid portrait, a persona, a short story and sticky notes with likes, favourite flavour and how it reacts to petting. Locked cats show a blank page. The shop cat's nameplate at its feet opens a rename dialog.
- **Customers**: the display counter sits at the front of the shop with the macaron stock on it; every 35–70 s a house cat walks up from the street to order. Tap it while it waits for a bonus (≈ 1 min of production, capped at 20 % of the bank).
- **Idle backbone**: offline earnings, Catnip rush (optional rewarded ad, 2× for 2 min), achievements (+1 % each), prestige stars (+5 % each) and a star shop.

## Run

Requires Node ≥ 16.13 (tooling is pinned to versions that still support Node 16: Vite 4, Playwright 1.44).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/ (≈1.5 MB, Phaser is the bulk)
npm run preview    # serve dist/ on http://localhost:4173
```

Append `?platform=crazygames` to load the CrazyGames SDK adapter; by default a mock platform is used (rewarded ads show a 1.5 s placeholder).

## Music and Sound Studio

The shop plays *Window Seat* after the first interaction. Triggering a charged Influencer Cat plays the 4.52 s clean electric guitar cue *Flash*. Cat Deity plays *Halo*, Time Cat plays *Clockwork*, and Cosmic Cat starts *Stardust* as the stars begin to fall. They share a single foreground channel with the electric guitar and Rainbow Cat’s chiptune. These original instrumental tracks were generated with Sound and edited for the game. See [music playback](src/core/music.ts) and [browser tests](tests/music.spec.ts). Turn off **Background music** in Settings to keep only the shop sounds and cat voices. **All sound** also mutes music and remembers the music preference.

Open [Sound Studio](https://yore-tw.com/meowcaron/studio), or use **Settings → Sound Studio**. Play a clip to audition it. Assigning a clip and changing pitch or volume save just that cat and action in `meowcaron.studio.v1`. Export the JSON to move assignments between browsers. Import replaces sound choices only. Store progress uses a separate key.

Apprentice, Baker, Pâtissier, Manager and Time Cat default to **Bite × 3**. The other six say **Yum × 3**. Each cat keeps its own pitch. Bite playback is 6 dB quieter than before in both the studio and the shop. A custom meow plays once per macaron. Crumb particles are silent. Sleeping cats share one quiet purr loop at −9 dB on the effects channel, which fades out when the last cat wakes.

Petting the Baker or Pâtissier plays [Aow-oo](src/assets/cats/14-aow.wav). The 2.72 s clip uses three distinct meows from two original Sound takes. The first is short, the second more insistent, and the last trails off softly. Each call keeps its original timing and pitch contour. Only the gaps, levels and edge fades were edited. The game and Studio apply the cat’s pitch once at playback.

[Bite × 3](src/assets/cats/16-nibble.wav) mixes original Sound wafer foley with [eating chips by nettimato](https://freesound.org/people/nettimato/sounds/369265/) ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). Each 500 ms slice includes a softer trail of crunches. Playback fades from 175 ms to at most 340 ms after each onset, letting the next bite overlap that trail even at high pitches. [The nap loop](src/assets/cats/15-nap-purr.wav) uses the original Sound kitten recording, with the rumble reduced and the separate breath track removed.

## Verify

```bash
npm run typecheck
npm run sim                                   # headless economy bot, prints pacing milestones + PASS/FAIL checks
npm run sim -- --minutes 90 --active 10       # 10 min active play, then idle
npm run sim -- --minutes 180 --prestige       # prestige loop at 10★
npx playwright install chromium               # once
npm test                                      # 26 browser tests (desktop + Pixel 5), screenshots in test-results/
RECORD_GIF=1 npx playwright test tests/tools/gif.spec.ts --project=desktop && python3 tests/tools/make-gif.py test-results/gif-frames docs/screenshots/gameplay.gif 600
```

## Layout

```
src/core        engine, theme-agnostic: economy.ts (pure math), save.ts, controller.ts (loop/persistence), events.ts, audio.ts, platform/ (adapter + mock + crazygames)
src/content     theme: cats.ts (generators), coats.ts (fur), upgrades.ts (incl. equipment), achievements.ts, journal.ts (personas), palette.ts
src/game        Phaser: scenes/CafeScene.ts (room, belt, roaming cats, customers), sprites/pixel.ts (all art from string templates — no image assets)
src/ui          DOM shop panel, journal, modals, tooltip
sim/            headless balance simulator
tests/          Playwright specs; tests/tools/sheet.spec.ts renders a sprite sheet, tests/tools/gif.spec.ts + make-gif.py record the README GIF (RECORD_GIF=1)
docs/           screenshots, CrazyGames submission checklist, development report
```

## Design summary

| Loop | Mechanic | Target |
| --- | --- | --- |
| seconds | pat the cat (+combo particles), buy cheapest cat | first purchase < 30 s |
| minutes | 10 cat types, ×2 tier upgrades at 1/10/25/50/100 owned, click upgrades, +10% globals | first upgrade < 3 min, 100/s by 10 min |
| session | achievements (+1% each), Catnip rush (rewarded ad, 2× for 2 min) | 10+ min sessions |
| days | offline earnings (50 %, 8 h cap, optional ad to double), prestige for stars (+5 %/★), star shop | first prestige at 25–60 min, D1 return |

Economy constants live in `src/core/economy.ts` (`PRESTIGE`, `OFFLINE`) and `src/content/cats.ts`. Change them, run `npm run sim`, and read the milestone table.

## Making the next game

Keep `src/core` and `src/ui`, replace `src/content/*` (names, costs, coats, personas) and the sprite/prop templates in `src/game/sprites/pixel.ts`. The simulator and tests only depend on ids exported from `src/content`.

## Credits
- The anger mark emote is derived from Twemoji (U+1F4A2), © Twitter, Inc. and other contributors, licensed under CC-BY 4.0.

[喵卡龍 UI 準則](../docs/ui/meowcaron.md)
