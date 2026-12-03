# Fai Evolution – live draw page

A self-contained HTML page that plays one Fai2…Fai6 draw (countdown → five safes with slot reels → final recap) in
about 51 seconds at 1920×1080. No build step, no server-side code. The team records it as a video.

## Run it

- Quick look: open `gallery.html` through any static server, or `index.html` directly.
- Dev server (no caching): `python ../tools/serve.py 8765` from this folder's parent, then
  `http://127.0.0.1:8765/game/index.html` and `http://127.0.0.1:8765/game/gallery.html`.
- Opening `index.html` from disk (file://) also works in Chrome/Edge.

## URL parameters

| Parameter | Meaning | Default |
|-----------|---------|---------|
| `n` | draw number shown in the header | `110` |
| `ora` | draw time shown in the header | `10:04` |
| `fai2` … `fai6` | the drawn digits, one string per game (`fai4=0687`) | demo values |
| `seed` | seeds the reels' resting digits and the coin burst; same seed = same video | `1` |
| `layout` | `panel` reels in a panel below the safe; `embedded` reels in a lock plate set into the safe body above the door (A); `door` reels on the door itself, digits stamped to the strip before it swings (B). The embedded layouts draw a procedural cabinet that stretches with the reel count. | `panel` |
| `style` | visual style: `D` vault room, `A` velluto e oro, `B` candy clay, `C` night bank | `D` |
| `set` | safe image set: `a`, `b` (designer exports), `A`, `B`, `C`, `D` (generated per style) | style default |
| `bg` | override the background image path (`bg=` for the plain gradient) | style default |
| `logos` | logo set: `multi` (client's multi-colour PNGs), `navy` or `red` (single-colour vector sets rebuilt from the official geometry, with the round master mark in the header) | `multi` |
| `flat` | flat background instead of scenery: `red`, `gold`, `peach`, `crimson`, `navy` (a gradient plus a light texture; the UI skin follows the colour unless `style` is given) | – |
| `pattern` | texture on a flat background: `x`, `dots`, `diamonds`, `none` | `x` |
| `t` | start paused at this second (for screenshots) | – |
| `speed` | playback speed factor in live mode | `1` |
| `debug` | `1` shows the time overlay and the reserved badge slot | – |
| `mode=capture&fps=60` | frame-stepped clock for recording (see below) | live |

Example:
`index.html?n=112&ora=10:14&fai2=07&fai3=421&fai4=9305&fai5=18264&fai6=550319&seed=112&style=D`

## Single-scene prototype (`Fai-single-scene.html` gallery, `single.html` player)

Wireframe W1 built on the same engine: all five vaults on screen in two rows, reels inside compact cabinets,
all twenty reels spin together, vaults stop one after the other under a spotlight, each door opens with coins
(no prize value), then the recap. `Fai-single-scene.html` is the gallery (style cards, flat-background card,
draw data and timings applied to every card); `single.html` is the player, which takes the same draw and look
parameters as `index.html` plus the timings:

| Parameter | Meaning | Default |
|-----------|---------|---------|
| `allsp` | all twenty reels spin before the first stop | `3.5` |
| `pvsp` | per vault: spotlight moves and settles before its first stop | `1.5` |
| `pvst` | per vault: interval between consecutive reel stops | `0.7` |
| `pvdo` | per vault: door opens, coins | `2.0` |
| `pvbb` | per vault: beat before the next spotlight | `0.5` |
| `build`, `finale`, `transition`, `recap` | cabinets appear, light sweep with all open, fade to recap, recap hold | `1.0`, `3.0`, `1.0`, `5.0` |
| `order` | stop order of the vaults: empty = random, seeded by `seed`; `seq` = Fai2…Fai6; or a list of game ids such as `2,6,4,3,5` | random |
| `panel` | `0` hides the settings panel (also hidden in capture mode; `S` toggles it) | shown |

The compact reels keep roughly 40% of the previous and next digit visible above and below the drawn one
(digit pitch 100 px in a 188 px window).

With the defaults the recap starts at 43.0 s and the whole thing ends at 48.0 s. The player's settings panel
(and the gallery's timing form) show the total live while you type and rewrite the URL on Apply, so any tuned
combination is shareable and capturable.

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
door 0.6, prize 1.9, exit 0.75 · scenes overlap by 0.3 s · recap hold 6 s. Total for the demo draw: 50.95 s.

## Structure

```
index.html        page
gallery.html      side-by-side style comparison and URL builder
css/main.css      theme tokens per style, all component styles
css/fonts.css     self-hosted Fredoka + Nunito (OFL)
js/config.js      every tunable: timing, reel physics, prizes, texts, safe sets, styles
js/util.js        easing, seeded RNG, DOM helpers
js/clock.js       live / capture clock
js/reel.js        reel motion (pure function of time) + reel DOM component
js/scenes.js      header, footer, recap strip, countdown, game scene, final recap
js/main.js        URL parsing, preload, timeline assembly, render loop, keyboard, __fai API
assets/img/       logos (client), safes-a/-b (client exports, 2× upscaled), safes-A…D (generated),
                  bg/ (generated backgrounds), legal/ (official ADM, 18+, Gioca Senza Esagerare SVGs)
```

## Final recap

The winning numbers are shown as ivory lottery balls with the cabinets' gold rim (104 px, digit 68 px). The digit
takes the logo set's colour: navy with `logos=multi` or `logos=navy`, red with `logos=red` (CSS token `--ball-ink`). Rows appear top to
bottom, each ball drops in with a small bounce 60 ms after the previous one, then a light sweep crosses the board.

## Known gaps / to confirm with the client

- Client logos and safes were delivered at low resolution (132 px logos, ~230 px safes) and are upscaled 2–3×;
  ask the designer for 3× exports or SVG.
- The master "Fai" header mark is rebuilt from the Fai3 vector logo; replace with the official master logo.
- Legal footer texts are copied from today's screen (still mention www.fai3.it / www.fai4.it).
- The top-right slot for the 10eLotto countdown badge is reserved but empty.
