# Fai Evolution – live draw page

A self-contained HTML page that plays one Fai2…Fai6 draw (countdown → five safes with slot reels → final recap) in
about 51 seconds at 1920×1080. No build step, no server-side code. The team records it as a video.

## Run it

- Quick look: open `gallery.html` through any static server, or `index.html` directly.
- Dev server (no caching): `python ../tools/serve.py 8765` from this folder's parent, then
  `http://127.0.0.1:8765/game/index.html` and `http://127.0.0.1:8765/game/gallery.html`.
- Opening `index.html` from disk (file://) also works in Chrome/Edge.

## URL parameters

Both players draw the numbers at random when none are given: the seed is rolled on load and written back into the
URL, so the address bar always holds a repeatable draw.

| Parameter | Meaning | Default |
|-----------|---------|---------|
| `n` | draw number shown in the header | `110` |
| `ora` | draw time shown in the header | `10:04` |
| `seed` | seeds the drawn numbers, the reels' start positions, stop styles and the coin burst; same seed = same video | random, written into the URL |
| `fai2` … `fai6` | force the drawn digits, one string per game (`fai4=0687`) | derived from `seed` |
| `roll` | roll-back chance per reel, in percent (`roll=0` switches the near win off; see the timing notes) | `15` |
| `layout` | `panel` reels in a panel below the safe; `embedded` reels in a lock plate set into the safe body above the door (A); `door` reels on the door itself, digits stamped to the strip before it swings (B). The embedded layouts draw a procedural cabinet that stretches with the reel count. | `panel` |
| `flat` | flat background: `red`, `gold`, `peach`, `crimson`, `navy` (a gradient plus a light texture; the UI skin follows the colour unless `style` is given) | `red`, unless `style` or `bg` is given |
| `pattern` | texture on a flat background: `x`, `dots`, `diamonds`, `none` | `x` |
| `style` | scenery style instead of a flat background: `D` vault room, `A` velluto e oro, `B` candy clay, `C` night bank | – |
| `set` | safe image set: `a`, `b` (designer exports), `A`, `B`, `C`, `D` (generated per style) | style default |
| `bg` | override the background image path (`bg=` for the plain gradient) | style default |
| `logos` | logo set: `navy` (official dark blue, vector), `red`, or `multi` (client's multi-colour PNGs) | `navy` |
| `t` | start paused at this second (for screenshots) | – |
| `speed` | playback speed factor in live mode | `1` |
| `debug` | `1` shows the time overlay and the reserved badge slot | – |
| `mode=capture&fps=60` | frame-stepped clock for recording (see below) | live |

Example:
`index.html?n=112&ora=10:14&fai2=07&fai3=421&fai4=9305&fai5=18264&fai6=550319&seed=112`

At the end of a draw (live mode) two buttons appear under the stage: **Nuova estrazione** reloads with a new seed,
so new numbers and a new animation; **Ripeti estrazione** replays the same seed, so the same draw again.

## Single scene (`Fai-single-scene.html` gallery, `single.html` player)

Wireframe W1 on the same engine: all five vaults on screen in two rows, reels inside compact cabinets.

Choreography: every reel starts from a random position between two digits; the reels of a vault start one after
the other, each with a short loading nudge (a small roll backwards, then the spin-up); all spin fast; before each
stop a reel slows into a long readable crawl, so the player watches almost-complete combinations go by; the vault
about to fix its combination grows a little and lights up just before its first reel lands; its reels stop left
to right, each with a jump (overshoot and spring back); the door opens with coins; the next vault follows. Then
the light sweep and the recap.

No two stops look the same (both versions): every reel draws its own approach length, time and curve (±15–20%),
jump amplitude, settle time, damping and number of half waves (`FAI.stopParams`, ranges in `CONFIG.reel.stop`
and `CONFIG.reel2.stop`).

Roll-back near win (both versions): each reel has a 15% chance (`roll=<percent>`, per reel) to seem to land one digit
past its number with a smaller jump, rest a moment, then slowly roll back onto the drawn digit and land there with
the real jump. The rest (0.3–0.6 s), roll time (0.4–0.8 s), ease, fake-jump size and shape are drawn per reel
(`FAI.rollParams`, ranges in `CONFIG.rollback`), so every roll-back differs too. Seeded per draw and game. Each
roll-back adds rest + roll (0.7–1.4 s) to its game's stop sequence, so the chance also sets the length of the draw:
over the 20 reels, 15% gives about three roll-backs per draw (25% about five).

Mechanics (gallery dropdowns, URL parameters):

| Parameter | Meaning | Default |
|-----------|---------|---------|
| `start` | `ordered`: all vaults start together (a light left-to-right cascade); `random`: the vaults start one after the other in a random order with a random gap | `ordered` |
| `stop` | `ordered`: Fai2 → Fai6; `follow`: the order they started in; `random`: a seeded random order | `ordered` |
| `order` | advanced: force the stop order with a list of game ids such as `2,6,4,3,5` | – |

Timings in seconds (gallery form; the player's panel also exposes the advanced ones):

| Parameter | Meaning | Default |
|-----------|---------|---------|
| `allsp` | fast spin before the first vault starts slowing down | `3.0` |
| `crawl` | slow readable rolling before each stop (varies ±15% per reel) | `4.0` |
| `pvst` | interval between consecutive reel stops in a vault | `0.7` |
| `pvsp` | spotlight lead: the vault lights up and grows this long before its first stop | `0.6` |
| `pvdo` | door opens, coins | `1.4` |
| `pvbb` | pause before the next vault | `0.4` |
| `startGap` | random start only: average gap between one vault starting and the next | `0.9` |
| `reelGap` | reels of a vault start this far apart (advanced) | `0.25` |
| `digitFade` | the reel windows are empty while the cabinets build in; each reel's digits fade in over this long and are fully visible the instant its loading nudge begins (advanced) | `0.3` |
| `build`, `finale`, `transition`, `recap` | cabinets appear, light sweep with all open, fade to recap, recap hold (advanced) | `1.0`, `3.0`, `1.0`, `5.0` |
| `panel` | `0` hides the settings panel (also hidden in capture mode; `S` toggles it) | shown |

The reel physics of this scene live in `FAI.ReelMotion2` (`js/reel.js`) with its constants in `CONFIG.reel2`
(cruise speed, spin-up, nudge, brake, crawl entry speed, the stop and the ranges its parameters are drawn from).

The compact reels keep roughly 40% of the previous and next digit visible above and below the drawn one
(digit pitch 100 px in a 188 px window).

With the defaults (ordered start and stop, 15% roll-back chance per reel) the whole thing, countdown and recap
included, lasts 45 to 56 s, 49 s on average, depending on how many reels roll back; about four seeds in a hundred
pass 52 s (seven with a random start). The chance is the knob: at 10% about one seed in a hundred passes 52 s, at 25%
one in four (51 s on average), at 90% nearly every reel rolls back and the draw lasts over a minute. The player's settings panel and the gallery's forms show the start order, the stop
order and the totals live while you type, and rewrite the URL on Apply, so any tuned combination is shareable and
capturable.

## Keyboard (live mode)

`space` pause/play · `←`/`→` ±1 s (`shift` ±5 s) · `,`/`.` single frame · `0`–`6` jump to countdown, Fai2…Fai6, recap ·
`R` restart · `D` debug overlay.

## Recording a video

The page exposes `window.__fai` (`total`, `seek(t)`, `step(n)`, `render()`, `clock`). In `mode=capture` the clock
only advances when told to, so a headless browser can grab every frame with no drops:

```
cd tools && npm install          # once (puppeteer-core)
python serve.py 8765             # in another terminal, from the tools folder
node capture.mjs --url "http://127.0.0.1:8765/game/index.html?style=D&n=110&fai2=30&fai3=586&fai4=0687&fai5=35900&fai6=150227&seed=1" --fps 60 --out out/draw110
```

Options: `--browser <chrome|msedge path>` (auto-detected), `--ffmpeg <path>` (muxes an H.264 MP4 if found),
`--start <s>` / `--frames <n>` for quick partial tests, `--tail <s>` extra hold at the end (default 1), `--no-mp4`.
Screen-recording the live page with OBS also works; the capture route is simply frame-exact.

## Timing (configurable in `js/config.js`)

Countdown 4 s · per game: enter 0.8, spin start +0.3, first stop +1.8, then one stop every 0.5 s left to right, lock 0.55,
door 0.6, prize 1.9, exit 0.75 · scenes overlap by 0.3 s · recap hold 6 s · every stop draws its own approach and
jump (`reel.stop` ranges). Total 51.25 s plus 0.7 to 1.4 s per reel that rolls back: at the default 15% per reel
about three roll-backs, so 54 s on average and up to 60 s; `roll=0` gives 51.25 s flat.

## Structure

```
index.html             one-vault-at-a-time player
gallery.html           its gallery: style cards, flat-background card, draw and layout options
single.html            single-scene player (settings panel with every timing)
Fai-single-scene.html  its gallery: mechanics and timings applied to every card
css/main.css           theme tokens per style, all component styles
css/fonts.css          self-hosted Fredoka + Nunito (OFL)
js/config.js           every tunable: timing, reel physics (reel, reel2), prizes, texts, safe sets, styles, single
js/util.js             easing, seeded RNG, DOM helpers
js/env.js              URL look (style, flat, pattern, logos), random draw and seed, end-of-draw buttons
js/clock.js            live / capture clock
js/reel.js             reel motions (pure functions of time) + reel DOM component
js/cabinet.js          procedural cabinet (lock plate, door, wheel), coin stash (seamless tile per game, SVG fallback)
js/scenes.js           header, footer, recap strip, countdown, game scene (panel layout), final recap
js/scene-embedded.js   game scene for the embedded and door layouts
js/scene-single.js     single scene: orders, timeline, choreography
js/main.js             one-vault entry: timeline assembly, render loop, keyboard, __fai API
js/main-single.js      single-scene entry: settings panel, render loop, keyboard, __fai API
assets/img/            logos (client PNGs; navy and red vector sets), safes-a/-b (client exports), safes-A…D (generated),
                       bg/ (generated backgrounds), coins/ (generated coin stash tile per game, see below),
                       legal/ (official ADM, 18+, Gioca Senza Esagerare SVGs)
```

Coin stash: `assets/img/coins/stash-N.webp` (N = 2…6) is a seamless horizontal tile of a coin pile on a transparent
background, coins only, tuned for the low wide doorways of the single scene: a tidy row of short stacks for Fai2
(about half the doorway height), stacks and loose coins for Fai3, a heap for Fai4, a tall mound for Fai5 and an
overflowing hoard for Fai6 that fills the opening. Each doorway scales the tile to its own height and repeats it
across its width (`background-size: auto 100%; repeat-x`, anchored at the bottom), so the coins keep one size in
every vault and a wider doorway simply holds more of them: about 19 px coins in the single scene, where Fai6 shows
nearly five tiles side by side. The players preload the five tiles; a missing file falls back to the procedural SVG
mound. The one-vault layouts show the same tiles scaled to their taller openings.

Making the tiles (key in `OPENAI_API_KEY`, working files in `out/coins/`, ignored by git):
1. `python tools/gen_image.py --batch tools/jobs-coins.json --style tools/style-common.md` — five transparent
   1536×1024 piles cut off at both sides (gpt-image-2.6-flare; gpt-image-2 refuses transparent output).
2. `python tools/coins_tile.py prep out/coins/raw-N.png out/coins/shifted-N.png out/coins/mask-N.png` — shifts the
   image by half its width so the two outer edges meet in the middle and writes the inpainting mask for that band.
3. `python tools/gen_image.py --batch tools/jobs-coins-seam.json` — repaints the band so the pile continues across
   it (edits endpoint); the tile's new edges are the old middle columns, so it repeats without a join.
4. `python tools/coins_tile.py finish out/coins/seamed-N.png game/assets/img/coins/stash-N.webp` — trims the empty
   rows under the pile and saves WebP; it prints how well the left and right edges match (a few levels of 255).
`coins_tile.py preview` renders a tile repeated across given doorway sizes for a quick look.
```

## Final recap

The winning numbers are shown as ivory lottery balls with the cabinets' gold rim (104 px, digit 68 px). The digit
takes the logo set's colour: navy by default (also with `logos=multi`), red with `logos=red` (CSS token `--ball-ink`). Rows appear top to
bottom, each ball drops in with a small bounce 60 ms after the previous one, then a light sweep crosses the board.

## Known gaps / to confirm with the client

- Client logos and safes were delivered at low resolution (132 px logos, ~230 px safes) and are upscaled 2–3×;
  ask the designer for 3× exports or SVG.
- The master "Fai" header mark is rebuilt from the Fai3 vector logo; replace with the official master logo.
- Legal footer texts are copied from today's screen (still mention www.fai3.it / www.fai4.it).
- The top-right slot for the 10eLotto countdown badge is reserved but empty.
