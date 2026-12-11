/* Procedural safe "cabinet" for the embedded layouts: a body with a thick rim, an optional lock plate holding the
   reels (layout 'embedded'), one or two doors with wheel, dial, hinges and rivets (reels sit on the door in layout
   'door'), a dark doorway with coins behind, and a logo plaque on top. Everything is DOM/CSS plus inline SVG, so it
   stretches to any reel count and follows the style tokens. */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG, el = FAI.el;
  let uid = 0;

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, k) => {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };

  function wheelSVG(size) {
    const id = 'cw' + (uid++);
    const pt = (a, r) => `${(100 + r * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(100 + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
    const spokes = [0, 60, 120, 180, 240, 300].map((a) => {
      const [x, y] = pt(a, 78).split(' ');
      return `<line x1="100" y1="100" x2="${x}" y2="${y}" stroke="rgba(0,0,0,.3)" stroke-width="22" stroke-linecap="round"/>` +
             `<line x1="100" y1="100" x2="${x}" y2="${y}" stroke="url(#${id}a)" stroke-width="16" stroke-linecap="round"/>`;
    }).join('');
    const knobs = [0, 60, 120, 180, 240, 300].map((a) => {
      const [x, y] = pt(a, 84).split(' ');
      return `<circle cx="${x}" cy="${y}" r="12" fill="url(#${id}b)" stroke="rgba(0,0,0,.25)" stroke-width="2"/>`;
    }).join('');
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}"><defs>
      <linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".45" stop-color="#f3b83c"/><stop offset="1" stop-color="#b06d0c"/></linearGradient>
      <radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6cc"/><stop offset=".55" stop-color="#f0b23a"/><stop offset="1" stop-color="#9d5f08"/></radialGradient></defs>
      <circle cx="100" cy="100" r="84" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="30"/>
      <circle cx="100" cy="100" r="84" fill="none" stroke="url(#${id}a)" stroke-width="22"/>
      ${spokes}${knobs}
      <circle cx="100" cy="100" r="30" fill="url(#${id}b)" stroke="rgba(0,0,0,.25)" stroke-width="3"/>
      <ellipse cx="91" cy="89" rx="10" ry="6" fill="rgba(255,255,255,.45)"/></svg>`;
  }

  function dialSVG(size) {
    const id = 'cd' + (uid++);
    let ticks = '';
    for (let i = 0; i < 24; i++) {
      const a = (i * 15 * Math.PI) / 180, r1 = i % 6 === 0 ? 36 : 42, r2 = 50;
      ticks += `<line x1="${(100 + r1 * Math.cos(a)).toFixed(1)}" y1="${(100 + r1 * Math.sin(a)).toFixed(1)}" x2="${(100 + r2 * Math.cos(a)).toFixed(1)}" y2="${(100 + r2 * Math.sin(a)).toFixed(1)}" stroke="#5a3a08" stroke-width="${i % 6 === 0 ? 4 : 2.5}" stroke-linecap="round"/>`;
    }
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}"><defs>
      <linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b4"/><stop offset=".5" stop-color="#f1b63a"/><stop offset="1" stop-color="#a8660a"/></linearGradient>
      <radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6cc"/><stop offset=".55" stop-color="#f0b23a"/><stop offset="1" stop-color="#9d5f08"/></radialGradient></defs>
      <circle cx="100" cy="100" r="58" fill="url(#${id}a)" stroke="rgba(0,0,0,.3)" stroke-width="4"/>
      ${ticks}
      <circle cx="100" cy="100" r="28" fill="url(#${id}b)" stroke="rgba(0,0,0,.25)" stroke-width="3"/>
      <polygon points="100,40 93,52 107,52" fill="#6b3f06"/>
      <ellipse cx="92" cy="90" rx="9" ry="5" fill="rgba(255,255,255,.45)"/></svg>`;
  }

  /* A mound of gold coins that always fits its box (bottom-aligned, aspect preserved). */
  FAI.coinPileSVG = function () {
    const id = 'cp' + (uid++);
    const rows = [[14, 92, 5], [34, 78, 4], [54, 64, 3], [74, 50, 2], [94, 36, 1]];
    let coins = '';
    rows.forEach(([x0, y, n]) => {
      const step = (200 - 2 * x0 - 36) / Math.max(1, n - 1);
      for (let i = 0; i < n; i++) {
        const cx = n === 1 ? 100 : x0 + 18 + i * step;
        coins += `<ellipse cx="${cx.toFixed(1)}" cy="${y + 4}" rx="19" ry="7" fill="#8a5a0c"/>` +
                 `<ellipse cx="${cx.toFixed(1)}" cy="${y}" rx="19" ry="7" fill="url(#${id})" stroke="#9a6410" stroke-width="1.2"/>` +
                 `<ellipse cx="${(cx - 5).toFixed(1)}" cy="${y - 2}" rx="8" ry="2.4" fill="rgba(255,255,255,.45)"/>`;
      }
    });
    return `<svg viewBox="0 0 200 104" preserveAspectRatio="xMidYMax meet"><defs>
      <radialGradient id="${id}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fff3b8"/><stop offset=".55" stop-color="#f3c04a"/><stop offset="1" stop-color="#c58a16"/></radialGradient></defs>${coins}</svg>`;
  };

  /* Coin stash inside a doorway: the texture for that game (assets/img/coins/stash-N.webp: a seamless horizontal
     tile of a coin pile on a transparent background, low and tidy for Fai2 up to an overflowing hoard for Fai6).
     The doorway scales it to its height and repeats it across its width, so the coins keep one size and a wider
     doorway simply holds more of them. The procedural mound above is the fallback while the texture is missing;
     the players preload the textures and record the misses in FAI.textures. */
  FAI.coinStashSrc = (n) => `assets/img/coins/stash-${n}.webp`;
  FAI.textures = {};
  FAI.coinStash = function (parent, n) {
    const box = el('div', 'coins', parent);
    if (FAI.textures[FAI.coinStashSrc(n)] === false) { box.innerHTML = FAI.coinPileSVG(); return box; }
    box.classList.add('tex');
    box.style.backgroundImage = `url(${FAI.coinStashSrc(n)})`;
    return box;
  };
  /* Preload job for the players: resolves either way, remembering whether the texture exists. */
  FAI.loadCoinStash = (n) => FAI.loadImage(FAI.coinStashSrc(n))
    .then(() => (FAI.textures[FAI.coinStashSrc(n)] = true), () => (FAI.textures[FAI.coinStashSrc(n)] = false));

  FAI.Cabinet = class {
    /* opts: { n, layout: 'embedded' | 'door', color, logoSrc, k?: cabinet overrides, r?: reel overrides, compact?: bool } */
    constructor(parent, opts) {
      const { n, layout, color } = opts;
      const isDoor = layout === 'door';
      const K = (this.K = Object.assign({}, C.cabinet, opts.k || {}));
      const R = (this.R = Object.assign({}, C.reel, opts.r || {}));
      const G = (this.g = {});
      G.rim = K.rim; G.pad = K.pad; G.feet = K.feet;
      const reelsW = n * R.winW + (n - 1) * R.gap;
      G.innerW = Math.max(reelsW + 2 * K.plateP, K.minInner);
      G.plateH = isDoor ? 0 : K.plateT * 2 + R.labelH + R.winH;
      G.gapPD = isDoor ? 0 : K.gapPD;
      G.doorH = isDoor ? K.doorReelTop + R.labelH + R.winH + 20 + K.wheelRow + 22 : K.doorH;
      G.w = G.innerW + 2 * (G.rim + G.pad);
      G.h = 2 * (G.rim + G.pad) + G.plateH + G.gapPD + G.doorH;
      G.doors = n === 6 ? 2 : 1;
      G.seam = K.seam;
      G.doorW = G.doors === 1 ? G.innerW : (G.innerW - G.seam) / 2;
      const dy = G.pad + G.plateH + G.gapPD;             // door top inside the inner area
      G.door = { x: G.rim + G.pad, y: G.rim + dy, w: G.innerW, h: G.doorH };   // doorway, relative to the cabinet root
      G.reelsW = reelsW;

      const root = (this.root = el('div', 'cab cab-' + layout + (opts.compact ? ' cab-sm' : ''), parent));
      root.style.width = G.w + 'px'; root.style.height = (G.h + G.feet) + 'px';
      el('div', 'cab-feet', root).innerHTML = '<i></i><i></i>';
      const body = el('div', 'cab-body', root); body.style.height = G.h + 'px';
      const inner = (this.inner = el('div', 'cab-inner', body)); inner.style.inset = G.rim + 'px';

      if (!isDoor) {
        const plate = (this.plate = el('div', 'cab-plate', inner));
        Object.assign(plate.style, { left: G.pad + 'px', top: G.pad + 'px', width: G.innerW + 'px', height: G.plateH + 'px' });
        this.reelRow = el('div', 'reel-row', plate);
        this.reelRow.style.cssText = `position:absolute;left:${(G.innerW - reelsW) / 2}px;top:${K.plateT}px;gap:${R.gap}px`;
      }

      const way = (this.doorway = el('div', 'cab-doorway', inner));
      Object.assign(way.style, { left: G.pad + 'px', top: dy + 'px', width: G.innerW + 'px', height: G.doorH + 'px' });
      FAI.coinStash(way, n);
      this.glow = el('div', 'interior-glow', way);

      this.doors = []; this.doorRows = [];
      for (let i = 0; i < G.doors; i++) {
        const w = G.doorW, x = G.pad + i * (w + G.seam);
        const d = el('div', 'cab-door', inner);
        Object.assign(d.style, { left: x + 'px', top: dy + 'px', width: w + 'px', height: G.doorH + 'px',
          transformOrigin: i === 0 ? 'left center' : 'right center' });
        d.style.setProperty('--door1', mix(color, '#ffffff', 0.22));
        d.style.setProperty('--door2', mix(color, '#000000', 0.3));
        el('div', 'cab-hinges' + (i === 1 ? ' right' : ''), d).innerHTML = '<i></i><i></i>';
        el('div', 'cab-rivets', d).innerHTML = '<i></i><i></i><i></i><i></i>';
        if (isDoor) {
          const row = el('div', 'reel-row', d);
          row.style.cssText = `position:absolute;left:0;right:0;top:${K.doorReelTop}px;justify-content:center;gap:${R.gap}px`;
          this.doorRows.push(row);
        }
        const wheelSize = isDoor ? 170 : Math.round(Math.min(190, G.doorH * 0.62, w * 0.42));
        const wy = isDoor ? K.doorReelTop + R.labelH + R.winH + 20 + K.wheelRow / 2 : G.doorH / 2;
        const wx = w * (G.doors === 1 ? (isDoor ? 0.56 : 0.6) : 0.5);
        const wheel = el('div', 'cab-wheel', d); wheel.innerHTML = wheelSVG(wheelSize);
        Object.assign(wheel.style, { width: wheelSize + 'px', height: wheelSize + 'px', left: (wx - wheelSize / 2) + 'px', top: (wy - wheelSize / 2) + 'px' });
        if (i === 0) {
          const ds = Math.round(wheelSize * 0.58);
          const dial = el('div', 'cab-dial', d); dial.innerHTML = dialSVG(ds);
          const dx = G.doors === 1 ? (isDoor ? w * 0.22 : w * 0.22) : w * 0.2;
          Object.assign(dial.style, { width: ds + 'px', height: ds + 'px', left: (dx - ds / 2) + 'px', top: (wy - ds / 2) + 'px' });
        }
        this.doors.push({ el: d, dir: i === 0 ? -1 : 1, wheel });
      }
      this.flash = el('div', 'safe-flash', root);
      const plaque = (this.plaque = el('div', 'cab-plaque', root));
      el('img', '', plaque).src = opts.logoSrc;
    }
    /* reel centre inside the cabinet (relative to the cabinet root) for reel index i of n */
    reelCenter(i, n, layout) {
      const G = this.g, R = this.R, K = this.K;
      if (layout !== 'door') {
        return { x: G.rim + G.pad + (G.innerW - G.reelsW) / 2 + i * (R.winW + R.gap) + R.winW / 2,
                 y: G.rim + G.pad + K.plateT + R.labelH + R.winH / 2 };
      }
      const per = n / G.doors, di = Math.floor(i / per), jj = i % per;
      const rowW = per * R.winW + (per - 1) * R.gap;
      return { x: G.rim + G.pad + di * (G.doorW + G.seam) + (G.doorW - rowW) / 2 + jj * (R.winW + R.gap) + R.winW / 2,
               y: G.door.y + K.doorReelTop + R.labelH + R.winH / 2 };
    }
    rowFor(i, n, layout) {
      if (layout !== 'door') return this.reelRow;
      return this.doorRows[Math.floor(i / (n / this.g.doors))];
    }
    setDoorOpen(k, angle) {
      this.doors.forEach((d) => { d.el.style.transform = `rotateY(${(d.dir * angle * k).toFixed(2)}deg)`; });
    }
    setWheel(turn) {
      this.doors.forEach((d) => { d.wheel.style.transform = `rotate(${(turn * 180).toFixed(1)}deg)`; });
    }
  };
})();
