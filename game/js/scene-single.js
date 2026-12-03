/* Single-scene draw (wireframe W1): five compact cabinets on screen at once, reels inside each.
   All reels spin together; vaults stop one after the other under a moving spotlight; each door opens with coins.
   Timings S come from FAI.CONFIG.single, overridable from the URL (allsp, pvsp, pvst, pvdo, pvbb, …). */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG, E = FAI.ease;
  const el = FAI.el, u = FAI.u, tf = FAI.tf, op = FAI.op, clamp = FAI.clamp;
  const W = C.stage.w;
  const logoSrc = (id) => FAI.logoSrc(id);

  /* Order in which the vaults stop, as game indices. spec: '' random (seeded by the draw seed), 'seq' Fai2…Fai6,
     or an explicit list of game ids such as '2,6,4,3,5' (missing ids are appended in sequence). */
  FAI.singleOrder = function (games, seed, spec) {
    spec = (spec || '').trim().toLowerCase();
    if (spec === 'seq') return games.map((_, i) => i);
    if (/^[2-6](\s*,\s*[2-6])*$/.test(spec)) {
      const idx = [];
      spec.split(',').forEach((s) => { const i = games.findIndex((g) => g.id === parseInt(s, 10)); if (i >= 0 && !idx.includes(i)) idx.push(i); });
      games.forEach((_, i) => { if (!idx.includes(i)) idx.push(i); });
      return idx;
    }
    const rng = FAI.rng(FAI.hash(`${seed}:order`));
    const idx = games.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    return idx;
  };

  /* Absolute (scene-local) times for every vault, from the timing settings and the stop order. */
  FAI.singleTimeline = function (games, S, order) {
    order = order || games.map((_, i) => i);
    const R = Object.assign({}, C.reel, S.reel);
    const spinStart = S.build;
    const vaults = new Array(games.length);
    let prevDoorEnd = null;
    order.forEach((gi, k) => {
      const g = games[gi], n = g.digits.length;
      const firstStop = k === 0 ? spinStart + S.allsp : prevDoorEnd + S.pvbb + S.pvsp;
      const spot = firstStop - S.pvsp;
      const stops = g.digits.map((_, i) => firstStop + i * S.pvst);
      const lastStop = stops[n - 1];
      const open = lastStop + R.bounceT;
      const doorEnd = open + S.pvdo;
      prevDoorEnd = doorEnd;
      vaults[gi] = { spot, firstStop, stops, lastStop, open, doorEnd, rank: k };
    });
    const finaleStart = prevDoorEnd + S.pvbb;
    const end = finaleStart + S.finale;
    return { spinStart, vaults, order, finaleStart, end, recapAt: end + S.transition };
  };

  FAI.SingleScene = class {
    constructor(stage, games, draw, S, order) {
      this.games = games; this.S = S;
      const R = (this.R = Object.assign({}, C.reel, S.reel));
      const root = (this.root = el('div', 'scene single', stage));
      const tl = (this.tl = FAI.singleTimeline(games, S, order));

      // seeded resting digits and coin bursts
      const rng = FAI.rng(FAI.hash(`${draw.seed}:single`));

      // cabinets laid out in rows, centred
      this.vaults = [];
      const spots = el('div', 'spots', root);      // glows behind every cabinet
      const cabs = el('div', 'cabs', root);
      const builtCabs = games.map((g) => new FAI.Cabinet(cabs, { n: g.digits.length, layout: 'embedded', color: g.color, logoSrc: logoSrc(g.id), k: S.cab, r: R, compact: true }));
      S.rows.forEach((row, ri) => {
        const total = row.reduce((a, gi) => a + builtCabs[gi].g.w, 0) + (row.length - 1) * S.gapX;
        let x = (W - total) / 2;
        const y = S.rowTops[ri];
        row.forEach((gi) => {
          const cab = builtCabs[gi], G = cab.g, g = games[gi];
          cab.root.style.left = x + 'px'; cab.root.style.top = y + 'px';
          const spot = el('div', 'spot', spots);
          Object.assign(spot.style, { left: (x + G.w / 2 - G.w * 1.0) + 'px', top: (y + G.h / 2 - G.h * 0.95) + 'px', width: (G.w * 2.0) + 'px', height: (G.h * 1.9) + 'px' });
          const halo = el('div', 'cab-halo', cab.root);
          halo.style.height = (G.h + 28) + 'px';
          const reels = g.digits.map((_, i) => new FAI.Reel(cab.rowFor(i, g.digits.length, 'embedded'), `${i + 1}°`, R));
          const vt = tl.vaults[gi];
          const motions = g.digits.map((d, i) => new FAI.ReelMotion({ start: tl.spinStart, stop: vt.stops[i], target: d, startDigit: Math.floor(rng() * 10), cfg: R }));
          // coin burst from the doorway centre
          const cx = x + G.door.x + G.door.w / 2, cy = y + G.door.y + G.door.h / 2;
          const burst = el('div', 'burst', root);
          const coins = [];
          for (let i = 0; i < 18; i++) {
            const a = ((-165 + rng() * 150) * Math.PI) / 180, v = 420 + rng() * 520;
            const c = { el: el('div', 'coin', burst), x0: cx, y0: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
              size: 12 + rng() * 16, spin: 6 + rng() * 10, ph: rng() * 6.28, delay: rng() * 0.12 };
            c.el.style.width = c.el.style.height = c.size + 'px';
            coins.push(c);
          }
          this.vaults[gi] = { cab, spot, halo, reels, motions, coins, x, y, k: gi, t: vt };
          x += G.w + S.gapX;
        });
      });
      this.sweep = el('div', 'sweep', root);
    }

    duration() { return this.tl.end; }

    render(local) {
      const S = this.S, R = this.R, tl = this.tl;
      const openDur = Math.min(0.6, S.pvdo * 0.45);
      this.vaults.forEach((v) => {
        const t = v.t;
        // build-in: cabinets pop in one after the other (in screen order)
        const kb = E.outBack(u(local, 0.08 * v.k, S.build * 0.7));
        const active = local >= t.spot && local < t.doorEnd;
        const scale = (0.86 + 0.14 * kb) * (active ? 1 + 0.03 * E.outCubic(u(local, t.spot, S.pvsp * 0.6)) : 1);
        v.cab.root.style.transform = `scale(${scale.toFixed(4)})`;
        v.cab.root.style.transformOrigin = 'center center';
        op(v.cab.root, kb);

        // spotlight: ramps in while it moves, holds through the stops and the opening, fades over the beat
        let glow = 0;
        if (local >= t.spot) {
          glow = E.outCubic(u(local, t.spot, S.pvsp * 0.6));
          if (local >= t.doorEnd) glow = Math.max(0.22, 1 - u(local, t.doorEnd, S.pvbb + 0.3) * 0.78);
          if (local >= tl.finaleStart) glow = 0.22 + 0.5 * Math.max(0, Math.sin((local - tl.finaleStart) * 3 - t.rank * 0.6));
        }
        op(v.spot, glow);
        op(v.halo, active ? glow : glow * 0.35);

        // reels
        v.reels.forEach((reel, i) => {
          const m = v.motions[i];
          reel.set(m.pos(local), m.speed(local), R.cruise);
          const since = local - t.stops[i];
          reel.setFlash(since >= 0 ? Math.max(0, 1 - since / 0.45) : 0);
          reel.setLocked(since >= 0);
          const inLock = local >= t.lastStop && local < t.doorEnd;
          reel.setGlow(inLock ? 0.5 + 0.5 * Math.sin((local - t.lastStop) * 9) : 0);
          // reels of vaults not yet in the spotlight run slightly dimmer, so the eye goes to the active one
          reel.win.style.opacity = local < t.spot ? 0.82 : 1;
        });

        // wheel turns right after the last stop, then the door swings and the coins fly
        v.cab.setWheel(E.inOutCubic(u(local, t.lastStop, R.bounceT)));
        const ko = E.inOutCubic(u(local, t.open, openDur));
        v.cab.setDoorOpen(ko, R.openAngle);
        op(v.cab.flash, local >= t.open ? 0.9 * Math.max(0, 1 - (local - t.open) / 0.5) : 0);
        op(v.cab.glow, ko * (0.75 + 0.25 * Math.sin(local * 6)));
        const tb = local - (t.open + 0.1);
        v.coins.forEach((c) => {
          const tc = tb - c.delay;
          const alive = tc > 0 && tc < 1.6;
          FAI.show(c.el, alive);
          if (!alive) return;
          const x = c.x0 + c.vx * tc, y = c.y0 + c.vy * tc + 950 * tc * tc;
          const sx = Math.cos(c.ph + tc * c.spin);
          c.el.style.transform = `translate3d(${(x - c.size / 2).toFixed(1)}px,${(y - c.size / 2).toFixed(1)}px,0) scale(${sx.toFixed(3)},1)`;
          op(c.el, Math.min(1, tc / 0.08) * (1 - u(tc, 1.2, 0.4)));
        });
      });

      // finale: a light band sweeps across the board
      const kf = u(local, tl.finaleStart, S.finale);
      FAI.show(this.sweep, kf > 0 && kf < 1);
      if (kf > 0 && kf < 1) { tf(this.sweep, -400 + (W + 800) * E.inOutCubic(kf), 0); op(this.sweep, Math.sin(kf * Math.PI)); }

      // fade out towards the recap
      op(this.root, 1 - u(local, tl.end, S.transition));
    }
  };
})();
