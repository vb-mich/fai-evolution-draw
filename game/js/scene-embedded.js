/* Game scene for the embedded layouts: the reels live inside the safe cabinet.
   'embedded' (A): reels in a lock plate above the door; digits fly to the strip on exit as in the panel layout.
   'door' (B): reels on the door; after the lock, the digits are stamped to the recap strip, then the door swings. */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG, T = C.timing, R = C.reel, K = C.cabinet, E = FAI.ease;
  const el = FAI.el, u = FAI.u, tf = FAI.tf, op = FAI.op, clamp = FAI.clamp, lerp = FAI.lerp;
  const W = C.stage.w;
  const logoSrc = (id) => FAI.logoSrc(id);

  FAI.GameSceneEmbedded = class {
    constructor(stage, game, idx, draw, strip, images, layout) {
      this.game = game; this.idx = idx; this.strip = strip; this.layout = layout;
      const isDoor = layout === 'door';
      const n = game.digits.length;
      const root = (this.root = el('div', 'scene game embedded layout-' + layout, stage));

      // local timeline
      const tl = (this.tl = {});
      tl.spinStart = T.enter + T.spinDelay;
      // reels stop left to right; in some games one reel seems to land a digit past its number and rolls back,
      // which adds the roll-back time to that game's stop sequence (seeded per draw and game)
      const rng = FAI.rng(FAI.hash(`${draw.seed}:${game.id}`));
      const sps = game.digits.map(() => FAI.stopParams(rng, R.stop));
      const rps = game.digits.map(() => FAI.rollParams(rng, C.rollback));   // per reel: roll-back or null
      tl.stops = []; tl.lands = [];
      let ts = tl.spinStart + T.spinBase;
      game.digits.forEach((_, i) => { tl.stops[i] = ts; tl.lands[i] = ts + (rps[i] ? rps[i].hold + rps[i].T : 0); ts = tl.lands[i] + T.stagger; });
      tl.lastStop = tl.lands[n - 1];
      tl.lockStart = tl.lastStop + R.bounceT;
      tl.stampStart = tl.lockStart + T.lock;
      tl.openStart = isDoor ? tl.stampStart + T.stamp : tl.lockStart + T.lock;
      tl.prizeStart = tl.openStart + 0.25;
      tl.exitStart = tl.openStart + T.open + T.prize;
      tl.end = tl.exitStart + T.exit;
      tl.pillAt = isDoor ? tl.stampStart + T.stamp - 0.1 : tl.end - 0.1;

      this.motions = game.digits.map((d, i) => new FAI.ReelMotion({
        start: tl.spinStart, stop: tl.stops[i], target: d, startDigit: Math.floor(rng() * 10), cfg: R,
        sp: sps[i], rp: rps[i] }));

      // cabinet
      const wrap = (this.wrap = el('div', 'safe-wrap', root));
      const shadow = el('div', 'safe-shadow', wrap);
      const cab = (this.cab = new FAI.Cabinet(wrap, { n, layout, color: game.color, logoSrc: logoSrc(game.id) }));
      const G = cab.g;
      const cabX = (W - G.w) / 2, cabY = K.bottom - (G.h + G.feet);
      cab.root.style.left = cabX + 'px'; cab.root.style.top = cabY + 'px';
      Object.assign(shadow.style, { width: (G.w * 1.06) + 'px', left: (W / 2 - G.w * 0.53) + 'px', top: (K.bottom - 30) + 'px' });

      // reels mounted inside the cabinet
      this.reels = []; this.reelCenters = [];
      game.digits.forEach((_, i) => {
        this.reels.push(new FAI.Reel(cab.rowFor(i, n, layout), `${i + 1}°`, R));
        const c = cab.reelCenter(i, n, layout);
        this.reelCenters.push({ x: cabX + c.x, y: cabY + c.y });
      });

      // prize inside the doorway
      const pc = { x: cabX + G.door.x + G.door.w / 2, y: cabY + G.door.y + G.door.h / 2 };
      this.prize = el('div', 'prize', root, `<div class="amount">${game.prize}</div><div class="sub">${C.texts.perEuro}</div>`);
      this.prize.style.left = pc.x + 'px'; this.prize.style.top = pc.y + 'px';
      this.prize.querySelector('.amount').style.fontSize = clamp(Math.round(G.door.w * 0.3), 120, 180) + 'px';

      // coin burst from the doorway centre
      this.coins = [];
      const burst = el('div', 'burst', root);
      for (let i = 0; i < 28; i++) {
        const a = ((-165 + rng() * 150) * Math.PI) / 180, v = 650 + rng() * 700;
        const c = { el: el('div', 'coin', burst), x0: pc.x, y0: pc.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          size: 16 + rng() * 22, spin: 6 + rng() * 10, ph: rng() * 6.28, delay: rng() * 0.12 };
        c.el.style.width = c.el.style.height = c.size + 'px';
        this.coins.push(c);
      }
      this.flyers = game.digits.map((d) => el('div', 'flyer', root, d));
    }

    duration() { return this.tl.end; }

    render(local) {
      const tl = this.tl, isDoor = this.layout === 'door';
      const ke = E.outCubic(u(local, 0, T.enter));
      const kx = E.inCubic(u(local, tl.exitStart, T.exit));
      let shake = 0;
      if (local >= tl.lockStart && local < tl.lockStart + T.lock) {
        const s = (local - tl.lockStart) / T.lock;
        shake = Math.sin(local * 90) * 6 * (1 - s);
      }
      tf(this.wrap, 1300 * (1 - ke) - 1500 * kx + shake, 0);
      op(this.wrap, 1 - kx * 0.6);

      // reels
      this.reels.forEach((reel, i) => {
        const m = this.motions[i];
        reel.set(m.pos(local), m.speed(local), R.cruise);
        const sinceStop = local - tl.lands[i];
        reel.setFlash(sinceStop >= 0 ? Math.max(0, 1 - sinceStop / 0.45) : 0);
        reel.setLocked(sinceStop >= 0);
        const inLock = local >= tl.lockStart && local < (isDoor ? tl.stampStart + 0.2 : tl.exitStart);
        reel.setGlow(inLock ? 0.55 + 0.45 * Math.sin((local - tl.lockStart) * 9) : 0);
      });

      // wheel turns during the lock phase, then the doors swing
      this.cab.setWheel(E.inOutCubic(u(local, tl.lockStart, T.lock)));
      const ko = E.inOutCubic(u(local, tl.openStart, T.open));
      this.cab.setDoorOpen(ko, R.openAngle);
      op(this.cab.flash, local >= tl.openStart ? 0.9 * Math.max(0, 1 - (local - tl.openStart) / 0.5) : 0);
      op(this.cab.glow, ko * (0.75 + 0.25 * Math.sin(local * 6)));

      // prize
      const showPrize = local >= tl.prizeStart;
      FAI.show(this.prize, showPrize);
      if (showPrize) {
        const kp = E.outBack(u(local, tl.prizeStart, 0.5));
        const drift = -16 * u(local, tl.prizeStart, T.prize);
        tf(this.prize, 0, drift - 30 * (1 - kp), 0.2 + 0.8 * kp); op(this.prize, kp * (1 - kx));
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

      // digits fly to the recap strip: at the stamp (door layout) or on exit (lock plate layout)
      const flyStart = isDoor ? tl.stampStart : tl.exitStart;
      const flyDur = isDoor ? T.stamp : T.exit * 0.9;
      const fly = local >= flyStart;
      const flyEnd = flyStart + flyDur;
      this.flyers.forEach((f, j) => {
        FAI.show(f, fly && local < flyEnd + 0.05);
        if (!fly) return;
        const kf = E.inOutCubic(u(local, flyStart, flyDur));
        const a = this.reelCenters[j], b = this.strip.digitCenter(this.idx, j);
        const x = lerp(a.x, b.x, kf), y = lerp(a.y, b.y, kf) - Math.sin(kf * Math.PI) * 90;
        tf(f, x - 45, y - 45, lerp(1.55, this.strip.tile / 90, kf));
      });
      this.reels.forEach((reel) => {
        reel.win.style.opacity = fly ? (isDoor ? 1 - 0.65 * u(local, flyStart, 0.15) : 1 - u(local, flyStart, 0.12)) : 1;
      });
    }
  };
})();
