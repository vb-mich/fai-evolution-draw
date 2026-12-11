/* Single-scene draw (wireframe W1): five compact cabinets on screen at once, reels inside each.
   Reels start one after the other (their digits fading in just before) with a loading nudge, spin, then slow into a long readable crawl before each
   stop; the vault lights up and scales up just before its first stop; each reel lands with a jump of random
   amplitude, and now and then one seems to land a digit past its number and rolls back onto it;
   the door opens with coins. Start mechanic: all vaults together or one after the other in random order.
   Stop mechanic: Fai2…Fai6, the start order, or random. Timings S come from FAI.CONFIG.single (URL overrides). */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG, E = FAI.ease;
  const el = FAI.el, u = FAI.u, tf = FAI.tf, op = FAI.op;
  const W = C.stage.w;
  const logoSrc = (id) => FAI.logoSrc(id);

  /* Start and stop orders as game indices. orderSpec (hidden `order=` parameter) forces the stop order with a
     list of game ids such as '2,6,4,3,5'. */
  FAI.singleOrders = function (games, seed, S, orderSpec) {
    const seq = games.map((_, i) => i);
    const shuffle = (key) => {
      const rng = FAI.rng(FAI.hash(`${seed}:${key}`)); const a = seq.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    };
    const startOrder = S.start === 'random' ? shuffle('start') : seq.slice();
    let stopOrder;
    const spec = (orderSpec || '').trim().toLowerCase();
    if (/^[2-6](\s*,\s*[2-6])*$/.test(spec)) {
      stopOrder = [];
      spec.split(',').forEach((s) => { const i = games.findIndex((g) => g.id === parseInt(s, 10)); if (i >= 0 && !stopOrder.includes(i)) stopOrder.push(i); });
      seq.forEach((i) => { if (!stopOrder.includes(i)) stopOrder.push(i); });
    } else if (S.stop === 'random') stopOrder = shuffle('stop');
    else if (S.stop === 'follow') stopOrder = startOrder.slice();
    else stopOrder = seq.slice();
    return { startOrder, stopOrder };
  };

  /* Scene-local times for every vault and reel, plus the seeded per-reel variations. */
  FAI.singleTimeline = function (games, S, seed, orderSpec) {
    const R2 = C.reel2, RB = Object.assign({}, C.rollback, S.roll != null ? { p: Math.min(1, Math.max(0, S.roll / 100)) } : {});
    const orders = FAI.singleOrders(games, seed, S, orderSpec);
    const rng = FAI.rng(FAI.hash(`${seed}:tl`));
    const spinStart = S.build;
    const vaults = games.map((g) => ({ n: g.digits.length }));
    let acc = spinStart;
    orders.startOrder.forEach((gi, j) => {
      if (j > 0 && S.start === 'random') acc += S.startGap * (0.7 + 0.6 * rng());
      vaults[gi].start = S.start === 'random' ? acc : spinStart + 0.1 * gi; // ordered: a light left-to-right cascade
      vaults[gi].startRank = j;
    });
    vaults.forEach((v, gi) => {
      const g = games[gi];
      v.reelStart = g.digits.map((_, i) => v.start + i * S.reelGap);
      v.crawl = g.digits.map(() => S.crawl * (0.85 + 0.3 * rng()));
      v.v0 = g.digits.map(() => R2.crawlV0 * (0.9 + 0.2 * rng()));
      v.sp = g.digits.map(() => FAI.stopParams(rng, R2.stop));   // every stop its own approach and jump
      v.rp = g.digits.map(() => FAI.rollParams(rng, RB));          // per reel: roll-back parameters, or null
      v.startPos = g.digits.map(() => Math.floor(rng() * 10) + 0.5 + (rng() - 0.5) * 0.3);
    });
    // stop schedule in stop order; a vault's first stop leaves every reel its nudge, fast spin, brake and crawl
    const lead = (v, i) => R2.nudgeT + R2.upT + R2.minFast + R2.brakeT + v.crawl[i] + R2.stop.T * (1 + R2.stop.vary);
    let prevDoorEnd = null;
    orders.stopOrder.forEach((gi, k) => {
      const v = vaults[gi];
      let firstStop = k === 0 ? spinStart + R2.nudgeT + R2.upT + S.allsp + R2.brakeT + S.crawl + 1.0 : prevDoorEnd + S.pvbb;
      for (let i = 0; i < v.n; i++) firstStop = Math.max(firstStop, v.reelStart[i] + lead(v, i) - i * S.pvst);
      v.firstStop = firstStop;
      v.stops = []; v.lands = [];   // apparent stop / digit fixed (they differ for a reel that rolls back)
      let ts = firstStop;
      for (let i = 0; i < v.n; i++) { v.stops[i] = ts; v.lands[i] = ts + (v.rp[i] ? v.rp[i].hold + v.rp[i].T : 0); ts = v.lands[i] + S.pvst; }
      v.lastStop = v.lands[v.n - 1];
      v.open = v.lastStop + Math.max(0.35, v.sp[v.n - 1].settle);
      v.doorEnd = v.open + S.pvdo;
      v.spot = firstStop - S.pvsp;
      v.rank = k;
      prevDoorEnd = v.doorEnd;
    });
    const finaleStart = prevDoorEnd + S.pvbb;
    const end = finaleStart + S.finale;
    return { spinStart, vaults, orders, finaleStart, end, recapAt: end + S.transition };
  };

  FAI.SingleScene = class {
    constructor(stage, games, draw, S, orderSpec) {
      this.games = games; this.S = S;
      const R = (this.R = Object.assign({}, C.reel, S.reel)), R2 = C.reel2;
      const root = (this.root = el('div', 'scene single', stage));
      const tl = (this.tl = FAI.singleTimeline(games, S, draw.seed, orderSpec));
      const rng = FAI.rng(FAI.hash(`${draw.seed}:coins`));

      this.vaults = [];
      const spots = el('div', 'spots', root);
      const cabs = el('div', 'cabs', root);
      const builtCabs = games.map((g) => new FAI.Cabinet(cabs, { n: g.digits.length, layout: 'embedded', color: g.color, logoSrc: logoSrc(g.id), k: S.cab, r: R, compact: true }));
      S.rows.forEach((row, ri) => {
        const total = row.reduce((a, gi) => a + builtCabs[gi].g.w, 0) + (row.length - 1) * S.gapX;
        let x = (W - total) / 2;
        const y = S.rowTops[ri];
        row.forEach((gi) => {
          const cab = builtCabs[gi], G = cab.g, g = games[gi], vt = tl.vaults[gi];
          cab.root.style.left = x + 'px'; cab.root.style.top = y + 'px';
          cab.root.style.transformOrigin = 'center center';
          const spot = el('div', 'spot', spots);
          Object.assign(spot.style, { left: (x + G.w / 2 - G.w) + 'px', top: (y + G.h / 2 - G.h * 0.95) + 'px', width: (G.w * 2) + 'px', height: (G.h * 1.9) + 'px' });
          const halo = el('div', 'cab-halo', cab.root); halo.style.height = (G.h + 28) + 'px';
          const reels = g.digits.map((_, i) => new FAI.Reel(cab.rowFor(i, g.digits.length, 'embedded'), `${i + 1}°`, R));
          const motions = g.digits.map((d, i) => new FAI.ReelMotion2({
            start: vt.reelStart[i], stop: vt.stops[i], target: d, startPos: vt.startPos[i], cfg: R2,
            sp: vt.sp[i], rp: vt.rp[i], crawlT: vt.crawl[i], v0: vt.v0[i] }));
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
          this.vaults[gi] = { cab, spot, halo, reels, motions, coins, k: gi, t: vt };
          x += G.w + S.gapX;
        });
      });
      this.sweep = el('div', 'sweep', root);
    }

    duration() { return this.tl.end; }

    render(local) {
      const S = this.S, R = this.R, R2 = C.reel2, tl = this.tl;
      const openDur = Math.min(0.4, S.pvdo * 0.35);
      const coinLife = Math.min(1.6, Math.max(0.6, S.pvdo - 0.1));
      this.vaults.forEach((v) => {
        const t = v.t;
        // build-in in screen order
        const kb = E.outBack(u(local, 0.08 * v.k, S.build * 0.7));
        // the vault about to fix its combination grows and lights up, then settles back after the door moment
        let grow = 0;
        if (local >= t.spot) grow = local < t.doorEnd ? E.outBack(u(local, t.spot, S.pvsp)) : 1 - E.outCubic(u(local, t.doorEnd, S.pvbb + 0.2));
        const scale = (0.86 + 0.14 * kb) * (1 + (S.scaleUp - 1) * grow);
        v.cab.root.style.transform = `scale(${scale.toFixed(4)})`;
        op(v.cab.root, kb);
        let glow = 0;
        if (local >= t.spot) {
          glow = E.outCubic(u(local, t.spot, S.pvsp * 0.8));
          if (local >= t.doorEnd) glow = Math.max(0.22, 1 - u(local, t.doorEnd, S.pvbb + 0.3) * 0.78);
          if (local >= tl.finaleStart) glow = 0.22 + 0.5 * Math.max(0, Math.sin((local - tl.finaleStart) * 3 - t.rank * 0.6));
        }
        op(v.spot, glow);
        op(v.halo, local < t.doorEnd ? glow : glow * 0.35);

        // reels
        v.reels.forEach((reel, i) => {
          const m = v.motions[i];
          reel.set(m.pos(local), m.speed(local), R2.cruise);
          // empty windows while the cabinets build in: the digits fade in over S.digitFade and are fully visible
          // the instant this reel's loading nudge begins (reelStart[i]); each reel on its own staggered schedule
          reel.setDigitAlpha(S.digitFade > 0 ? u(local, t.reelStart[i] - S.digitFade, S.digitFade) : local >= t.reelStart[i] ? 1 : 0);
          const since = local - t.lands[i];
          reel.setFlash(since >= 0 ? Math.max(0, 1 - since / 0.45) : 0);
          reel.setLocked(since >= 0);
          const inLock = local >= t.lastStop && local < t.doorEnd;
          reel.setGlow(inLock ? 0.5 + 0.5 * Math.sin((local - t.lastStop) * 9) : 0);
          reel.win.style.opacity = local < t.spot && local < t.stops[i] - 0.3 ? 0.82 : 1;
        });

        // wheel turns after the last stop, then the door swings and the coins fly
        v.cab.setWheel(E.inOutCubic(u(local, t.lastStop, t.open - t.lastStop)));
        const ko = E.inOutCubic(u(local, t.open, openDur));
        v.cab.setDoorOpen(ko, R.openAngle);
        op(v.cab.flash, local >= t.open ? 0.9 * Math.max(0, 1 - (local - t.open) / 0.5) : 0);
        op(v.cab.glow, ko * (0.75 + 0.25 * Math.sin(local * 6)));
        const tb = local - (t.open + 0.1);
        v.coins.forEach((c) => {
          const tc = tb - c.delay;
          const alive = tc > 0 && tc < coinLife;
          FAI.show(c.el, alive);
          if (!alive) return;
          const x = c.x0 + c.vx * tc, y = c.y0 + c.vy * tc + 950 * tc * tc;
          const sx = Math.cos(c.ph + tc * c.spin);
          c.el.style.transform = `translate3d(${(x - c.size / 2).toFixed(1)}px,${(y - c.size / 2).toFixed(1)}px,0) scale(${sx.toFixed(3)},1)`;
          op(c.el, Math.min(1, tc / 0.08) * (1 - u(tc, coinLife - 0.4, 0.4)));
        });
      });

      const kf = u(local, tl.finaleStart, S.finale);
      FAI.show(this.sweep, kf > 0 && kf < 1);
      if (kf > 0 && kf < 1) { tf(this.sweep, -400 + (W + 800) * E.inOutCubic(kf), 0); op(this.sweep, Math.sin(kf * Math.PI)); }
      op(this.root, 1 - u(local, tl.end, S.transition));
    }
  };
})();
