/* Scenes: header, footer, recap strip, countdown, game, final recap.
   Every render(local) is a pure function of time, so seeking and frame capture are exact. */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG, T = C.timing, R = C.reel, E = FAI.ease;
  const el = FAI.el, u = FAI.u, tf = FAI.tf, op = FAI.op, clamp = FAI.clamp, lerp = FAI.lerp;
  const W = C.stage.w;
  const logoSrc = (id) => FAI.logoSrc(id);
  const SAFE_BOTTOM = 640;   // y of the safe's bottom edge
  const GROUP_TOP = 580;     // y of the combination group (logo + reel panel)
  const STRIP_TOP = 916, STRIP_H = 74;  // recap strip band (between the panel and the footer)

  // ---------- Header ----------
  FAI.Header = class {
    constructor(stage, draw) {
      const root = (this.root = el('div', 'header', stage));
      this.brand = el('div', 'brand' + (FAI.logoSet === 'multi' ? '' : ' brand-badge'), root, FAI.masterLogoHTML());
      this.plate = el('div', 'plate', root,
        `<div class="title">${FAI.fmt(C.texts.title, { n: draw.n })}</div><div class="time">${FAI.fmt(C.texts.time, { t: draw.time })}</div>`);
      this.badge = el('div', 'badge-slot', root);
    }
    render(t) {
      const k = E.outCubic(u(t, 0.1, 0.6));
      tf(this.plate, 0, -140 * (1 - k)); op(this.plate, k);
      tf(this.brand, -200 * (1 - k), 0); op(this.brand, k);
    }
  };

  // ---------- Footer (legal) ----------
  FAI.Footer = class {
    constructor(stage) {
      const root = (this.root = el('div', 'footer', stage));
      root.innerHTML =
        `<img class="lg gse" src="assets/img/legal/gioca-senza-esagerare-white.svg" alt="">` +
        `<div class="ftxt">${C.texts.legal1}</div>` +
        `<img class="lg age" src="assets/img/legal/18plus-white.svg" alt="">` +
        `<div class="ftxt">${C.texts.legal2}</div>` +
        `<div class="sep"></div>` +
        `<div class="ftxt">${C.texts.legal3}</div>` +
        `<img class="lg adm" src="assets/img/legal/adm-logo-white.svg" alt="">` +
        `<div class="ftxt small">${C.texts.legal4}</div>`;
    }
  };

  // ---------- Recap strip (bottom, accumulates finished combinations) ----------
  FAI.RecapStrip = class {
    constructor(stage, games) {
      this.root = el('div', 'recap-strip', stage);
      this.pills = [];
      const tile = 46, gapT = 7, logoW = 82, pad = 12, gapP = 22;
      const y0 = STRIP_TOP, h = STRIP_H;
      this.tile = tile;
      let x = 60;
      games.forEach((g) => {
        const n = g.digits.length;
        const w = pad + logoW + 12 + n * tile + (n - 1) * gapT + pad;
        const pill = el('div', 'pill', this.root);
        pill.style.left = x + 'px'; pill.style.width = w + 'px';
        el('img', 'pill-logo', pill).src = logoSrc(g.id);
        const centers = [];
        g.digits.forEach((d, j) => {
          const tx = pad + logoW + 12 + j * (tile + gapT);
          const tEl = el('div', 'pill-tile', pill, d);
          tEl.style.left = tx + 'px';
          centers.push({ x: x + tx + tile / 2, y: y0 + h / 2 });
        });
        this.pills.push({ el: pill, centers, visibleAt: Infinity });
        x += w + gapP;
      });
    }
    digitCenter(gi, j) { return this.pills[gi].centers[j]; }
    setVisibleAt(gi, t) { this.pills[gi].visibleAt = t; }
    render(t, hideAfter) {
      const hidden = t >= hideAfter;
      this.pills.forEach((p) => {
        const k = E.outBack(u(t, p.visibleAt, 0.35));
        const vis = k > 0 && t < hideAfter + 0.3;
        FAI.show(p.el, vis);
        if (vis) { tf(p.el, 0, 0, 0.6 + 0.4 * k); op(p.el, k); }
      });
      op(this.root, hidden ? 1 - u(t, hideAfter, 0.3) : 1);
    }
  };

  // ---------- Countdown ----------
  FAI.CountdownScene = class {
    constructor(stage, draw, games) {
      const root = (this.root = el('div', 'scene countdown', stage));
      this.title = el('div', 'cd-title', root, C.texts.countdown);
      this.logos = el('div', 'cd-logos', root);
      games.forEach((g) => { el('img', '', this.logos).src = logoSrc(g.id); });
      this.ring = el('div', 'cd-ring', root);
      this.num = el('div', 'cd-num', this.ring);
      this.dur = T.countdown;
    }
    render(local) {
      const k = E.outBack(u(local, 0.05, 0.6));
      tf(this.title, 0, 40 * (1 - k), 0.8 + 0.2 * k); op(this.title, k);
      const kl = E.outCubic(u(local, 0.3, 0.5));
      tf(this.logos, 0, 30 * (1 - kl)); op(this.logos, kl);
      const showRing = local >= 1;
      FAI.show(this.ring, showRing);
      if (showRing) {
        const n = clamp(3 - Math.floor(local - 1), 1, 3);
        const f = (local - 1) % 1;
        const ki = E.outBack(clamp(f / 0.35, 0, 1));
        this.num.textContent = String(n);
        tf(this.num, 0, 0, 0.5 + 0.5 * ki);
        op(this.num, clamp(f / 0.15, 0, 1));
        tf(this.ring, 0, 0, 1 + 0.06 * Math.sin(f * Math.PI));
      }
      op(this.root, 1 - u(local, this.dur - 0.3, 0.3));
    }
  };

  // ---------- Game scene (one per Fai N) ----------
  FAI.GameScene = class {
    constructor(stage, game, idx, draw, strip, images) {
      this.game = game; this.idx = idx; this.strip = strip;
      const n = game.digits.length;
      const root = (this.root = el('div', 'scene game', stage));

      // local timeline
      const tl = (this.tl = {});
      tl.spinStart = T.enter + T.spinDelay;
      // reels stop left to right; now and then a reel seems to land a digit past its number and rolls back,
      // which adds the roll-back time to that game's stop sequence (seeded per draw and game)
      const rng = FAI.rng(FAI.hash(`${draw.seed}:${game.id}`));
      const sps = game.digits.map(() => FAI.stopParams(rng, R.stop));
      const rps = game.digits.map(() => FAI.rollParams(rng, C.rollback));   // per reel: roll-back or null
      tl.stops = []; tl.lands = [];
      let ts = tl.spinStart + T.spinBase;
      game.digits.forEach((_, i) => { tl.stops[i] = ts; tl.lands[i] = ts + (rps[i] ? rps[i].hold + rps[i].T : 0); ts = tl.lands[i] + T.stagger; });
      tl.lastStop = tl.lands[n - 1];
      tl.lockStart = tl.lastStop + R.bounceT;
      tl.openStart = tl.lockStart + T.lock;
      tl.prizeStart = tl.openStart + 0.25;
      tl.exitStart = tl.openStart + T.open + T.prize;
      tl.end = tl.exitStart + T.exit;
      tl.pillAt = tl.end - 0.1;

      // reel motions; resting digits and coin burst are seeded per draw/game
      this.motions = game.digits.map((d, i) => new FAI.ReelMotion({
        start: tl.spinStart, stop: tl.stops[i], target: d, startDigit: Math.floor(rng() * 10), cfg: R,
        sp: sps[i], rp: rps[i] }));

      // safe: body image + door crop(s) that swing on a hinge + interior underneath
      const img = images.safe[game.id];
      const sc = C.safeHeight / img.naturalHeight;
      const sw = img.naturalWidth * sc, sh = C.safeHeight;
      const safeWrap = (this.safeWrap = el('div', 'safe-wrap', root));
      const shadow = el('div', 'safe-shadow', safeWrap);
      Object.assign(shadow.style, { width: (sw * 1.05) + 'px', left: (W / 2 - sw * 0.525) + 'px', top: (SAFE_BOTTOM - 26) + 'px' });
      const safe = (this.safe = el('div', 'safe', safeWrap));
      Object.assign(safe.style, { width: sw + 'px', height: sh + 'px', left: (W / 2 - sw / 2) + 'px', top: (SAFE_BOTTOM - sh) + 'px' });
      this.body = el('img', 'safe-body', safe); this.body.src = img.src;
      const def = images.doorsOf(game.id);
      const [dx, dy, dw, dh] = def.door;
      const dr = { x: dx * sw, y: dy * sh, w: dw * sw, h: dh * sh };
      const interior = (this.interior = el('div', 'safe-interior', safe));
      Object.assign(interior.style, { left: dr.x + 'px', top: dr.y + 'px', width: dr.w + 'px', height: dr.h + 'px' });
      FAI.coinStash(interior, game.id);
      this.glowIn = el('div', 'interior-glow', interior);
      this.doors = [];
      const mkDoor = (x, w, origin) => {
        const d = el('div', 'safe-door', safe);
        Object.assign(d.style, { left: x + 'px', top: dr.y + 'px', width: w + 'px', height: dr.h + 'px',
          backgroundImage: `url(${img.src})`, backgroundSize: `${sw}px ${sh}px`, backgroundPosition: `${-x}px ${-dr.y}px`,
          transformOrigin: origin });
        return d;
      };
      if (def.hinge === 'double') {
        this.doors.push({ el: mkDoor(dr.x, dr.w / 2, 'left center'), dir: -1 });
        this.doors.push({ el: mkDoor(dr.x + dr.w / 2, dr.w / 2, 'right center'), dir: 1 });
      } else {
        this.doors.push({ el: mkDoor(dr.x, dr.w, 'left center'), dir: -1 });
      }
      this.flashEl = el('div', 'safe-flash', safe);

      // prize
      this.prize = el('div', 'prize', root, `<div class="amount">${game.prize}</div><div class="sub">${C.texts.perEuro}</div>`);
      this.prize.style.left = (W / 2) + 'px';
      this.prize.style.top = (SAFE_BOTTOM - sh + dr.y + dr.h * 0.45) + 'px';

      // coin burst from the door centre
      this.coins = [];
      const burst = el('div', 'burst', root);
      const cx = W / 2 - sw / 2 + dr.x + dr.w / 2, cy = SAFE_BOTTOM - sh + dr.y + dr.h / 2;
      for (let i = 0; i < 28; i++) {
        const a = ((-165 + rng() * 150) * Math.PI) / 180, v = 650 + rng() * 700;
        const c = { el: el('div', 'coin', burst), x0: cx, y0: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          size: 16 + rng() * 22, spin: 6 + rng() * 10, ph: rng() * 6.28, delay: rng() * 0.12 };
        c.el.style.width = c.el.style.height = c.size + 'px';
        this.coins.push(c);
      }

      // combination group: game logo + panel with the reels
      const group = (this.group = el('div', 'combo-group', root));
      const logoW = 330, gapL = 40, pad = 36, padTop = 16;
      const panelW = pad * 2 + n * R.winW + (n - 1) * R.gap;
      const groupW = logoW + gapL + panelW;
      const gx = (W - groupW) / 2, gy = GROUP_TOP;
      group.style.left = gx + 'px'; group.style.top = gy + 'px';
      this.logo = el('img', 'game-logo', group); this.logo.src = logoSrc(game.id);
      this.logo.style.width = logoW + 'px';
      this.logo.style.top = (padTop + R.labelH + R.winH / 2 - (logoW * 207 / 396) / 2) + 'px';
      const panel = (this.panel = el('div', 'panel', group));
      panel.style.left = (logoW + gapL) + 'px'; panel.style.width = panelW + 'px';
      panel.style.padding = `${padTop}px ${pad}px 20px`;
      const row = el('div', 'reel-row', panel); row.style.gap = R.gap + 'px';
      this.reels = game.digits.map((_, i) => new FAI.Reel(row, `${i + 1}°`, R));
      this.reelCenters = game.digits.map((_, i) => ({
        x: gx + logoW + gapL + pad + i * (R.winW + R.gap) + R.winW / 2,
        y: gy + padTop + R.labelH + R.winH / 2 }));
      this.flyers = game.digits.map((d) => el('div', 'flyer', root, d));
    }

    duration() { return this.tl.end; }

    render(local) {
      const tl = this.tl;
      // enter / exit
      const ke = E.outCubic(u(local, 0, T.enter));
      const kx = E.inCubic(u(local, tl.exitStart, T.exit));
      let shake = 0;
      if (local >= tl.lockStart && local < tl.openStart) {
        const s = (local - tl.lockStart) / T.lock;
        shake = Math.sin(local * 90) * 7 * (1 - s);
      }
      tf(this.safeWrap, 1300 * (1 - ke) - 1500 * kx + shake, 0);
      const kg = E.outBack(u(local, 0.15, T.enter));
      tf(this.group, 0, 120 * (1 - kg), 0.9 + 0.1 * kg); op(this.group, kg * (1 - kx));

      // reels
      this.reels.forEach((reel, i) => {
        const m = this.motions[i];
        reel.set(m.pos(local), m.speed(local), R.cruise);
        const sinceStop = local - tl.lands[i];
        reel.setFlash(sinceStop >= 0 ? Math.max(0, 1 - sinceStop / 0.45) : 0);
        reel.setLocked(sinceStop >= 0);
        const inLock = local >= tl.lockStart && local < tl.exitStart;
        reel.setGlow(inLock ? 0.55 + 0.45 * Math.sin((local - tl.lockStart) * 9) : 0);
      });

      // doors, flash, interior glow
      const ko = E.inOutCubic(u(local, tl.openStart, T.open));
      this.doors.forEach((d) => { d.el.style.transform = `rotateY(${(d.dir * R.openAngle * ko).toFixed(2)}deg)`; });
      op(this.flashEl, local >= tl.openStart ? 0.9 * Math.max(0, 1 - (local - tl.openStart) / 0.5) : 0);
      op(this.glowIn, ko * (0.75 + 0.25 * Math.sin(local * 6)));

      // prize
      const showPrize = local >= tl.prizeStart;
      FAI.show(this.prize, showPrize);
      if (showPrize) {
        const kp = E.outBack(u(local, tl.prizeStart, 0.5));
        const drift = -22 * u(local, tl.prizeStart, T.prize);
        tf(this.prize, 0, drift - 40 * (1 - kp), 0.2 + 0.8 * kp); op(this.prize, kp * (1 - kx));
      }

      // coins
      const tb = local - (tl.openStart + 0.12);
      this.coins.forEach((c) => {
        const t = tb - c.delay;
        const alive = t > 0 && t < 1.7;
        FAI.show(c.el, alive);
        if (!alive) return;
        const x = c.x0 + c.vx * t, y = c.y0 + c.vy * t + 950 * t * t;
        const sx = Math.cos(c.ph + t * c.spin);
        c.el.style.transform = `translate3d(${(x - c.size / 2).toFixed(1)}px,${(y - c.size / 2).toFixed(1)}px,0) scale(${sx.toFixed(3)},1)`;
        op(c.el, Math.min(1, t / 0.08) * (1 - u(t, 1.3, 0.4)));
      });

      // exit: digits fly to the recap strip
      const fly = local >= tl.exitStart;
      this.flyers.forEach((f, j) => {
        FAI.show(f, fly && kx < 1);
        if (!fly) return;
        const kf = E.inOutCubic(u(local, tl.exitStart, T.exit * 0.9));
        const a = this.reelCenters[j], b = this.strip.digitCenter(this.idx, j);
        const x = lerp(a.x, b.x, kf), y = lerp(a.y, b.y, kf) - Math.sin(kf * Math.PI) * 90;
        tf(f, x - 45, y - 45, lerp(1.55, this.strip.tile / 90, kf));
      });
      this.reels.forEach((reel) => { reel.win.style.opacity = fly ? 1 - u(local, tl.exitStart, 0.12) : 1; });
    }
  };

  // ---------- Final recap ----------
  FAI.RecapScene = class {
    constructor(stage, draw, games) {
      const root = (this.root = el('div', 'scene recap', stage));
      this.title = el('div', 'recap-title', root, FAI.fmt(C.texts.recapTitle, { n: draw.n, t: draw.time }));
      // winning numbers as ivory lottery balls with a gold rim; the digit takes the logo colour (CSS --ball-ink)
      const ball = 104, gap = 16, logoW = 170, x0 = 500, y0 = 262, rowH = 118;
      const tx = (j) => x0 + logoW + 44 + j * (ball + gap);
      this.head = el('div', 'recap-head', root);
      for (let j = 0; j < 6; j++) {
        const h = el('div', 'rh', this.head, `<span>${j + 1}°</span><i></i>`);
        h.style.left = tx(j) + 'px'; h.style.width = ball + 'px';
      }
      this.head.style.top = (y0 - 64) + 'px';
      this.rows = games.map((g, i) => {
        const row = el('div', 'recap-row', root); row.style.top = (y0 + i * rowH) + 'px'; row.style.height = ball + 'px';
        const lg = el('img', 'recap-logo', row); lg.src = logoSrc(g.id);
        lg.style.left = x0 + 'px'; lg.style.width = logoW + 'px'; lg.style.top = ((ball - logoW * 207 / 396) / 2) + 'px';
        const balls = g.digits.map((d, j) => {
          const b = el('div', 'recap-ball', row, `<span>${d}</span>`);
          b.style.left = tx(j) + 'px';
          return b;
        });
        return { el: row, logo: lg, balls };
      });
      this.sweep = el('div', 'sweep', root);
      this.sweepAt = 0.35 + (games.length - 1) * 0.14 + 0.9;
    }
    render(local) {
      const kt = E.outCubic(u(local, 0.1, 0.5));
      tf(this.title, 0, -30 * (1 - kt)); op(this.title, kt);
      op(this.head, E.outCubic(u(local, 0.3, 0.4)));
      this.rows.forEach((r, i) => {
        const start = 0.35 + i * 0.14;
        const k = E.outBack(u(local, start, 0.45));
        tf(r.logo, 0, 20 * (1 - k), 0.85 + 0.15 * k); op(r.logo, k);
        // each ball drops in with a small bounce, 60 ms after the previous one
        r.balls.forEach((b, j) => {
          const kb = E.outBack(u(local, start + 0.1 + j * 0.06, 0.5));
          const drop = -34 * (1 - kb);
          tf(b, 0, drop, 0.55 + 0.45 * kb); op(b, kb);
          b.style.boxShadow = `inset 0 0 0 5px var(--gold2), inset 0 0 0 9px var(--gold), inset -8px -12px 20px rgba(0,0,0,.2), 0 ${(6 + 10 * kb).toFixed(1)}px ${(8 + 14 * kb).toFixed(1)}px rgba(0,0,0,${(0.2 + 0.25 * kb).toFixed(3)})`;
        });
      });
      // one light sweep across the board once every row is in
      const kf = u(local, this.sweepAt, 1.0);
      FAI.show(this.sweep, kf > 0 && kf < 1);
      if (kf > 0 && kf < 1) { tf(this.sweep, -400 + (W + 800) * E.inOutCubic(kf), 0); op(this.sweep, Math.sin(kf * Math.PI)); }
    }
  };
})();
