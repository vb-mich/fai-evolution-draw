# Fai Evolution – live draw demo

Browser-based live-draw animation for the Fai2…Fai6 draw game: countdown, five safes opened by slot-style reels,
prize reveal and final recap, in about 51 seconds at 1920×1080. Pure HTML/CSS/JS, no build step.

**Live demo:** https://vb-mich.github.io/fai-evolution-draw/ (opens the style gallery; `game/index.html` plays a draw)

- `game/` – the page, assets and a [README](game/README.md) with every URL parameter, keyboard shortcut and the
  frame-exact recording workflow.
- `tools/` – static dev server, Puppeteer capture script, asset generation and chroma-key helpers.

Draw data comes from the URL; without it the numbers are random and the seed is written into the address. For example:

```
game/index.html?n=110&ora=10:04&fai2=30&fai3=586&fai4=0687&fai5=35900&fai6=150227&seed=1
```

Styles: `D` vault room, `A` velluto e oro, `B` candy clay, `C` night bank. Safe sets: `set=a|b` (designer exports),
`set=A|B|C|D` (generated, default per style).
