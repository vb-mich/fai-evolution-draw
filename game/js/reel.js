/* Reel motion (pure function of time) and reel DOM component. */
(function () {
  const FAI = (window.FAI = window.FAI || {});

  /* Position of the reel in "digit units" as a function of absolute time.
     The curve is defined backwards from the stop instant, so the stop is exact:
       tau = stop - t (time to stop)
       g(tau) = distance still to travel
         tau in [0, finalT]            : K * (tau/finalT)^P          readable approach
         tau in [finalT, finalT+brakeT]: speed ramps v1 -> cruise      brake
         tau beyond                    : constant cruise               cruise
     plus a spin-up Hermite from the resting digit, and an overshoot bounce after the stop. */
  const pick = (r, rng) => (Array.isArray(r) ? r[0] + (r[1] - r[0]) * rng() : r);
  const vary = (v, rng) => 1 + v * (rng() * 2 - 1);

  /* Per-reel stop parameters drawn from the ranges in `st` (CONFIG.reel.stop or CONFIG.reel2.stop): approach
     factors k (length), kT (time), kP (curve), jump amplitude A, settle time, decay and number of half waves. */
  FAI.stopParams = function (rng, st) {
    return { k: vary(st.vary, rng), kT: vary(st.vary, rng), kP: vary(st.vary * 0.6, rng), A: pick(st.A, rng),
      settle: pick(st.settle, rng), decay: pick(st.decay, rng), waves: Math.round(pick(st.waves, rng)) };
  };
  /* Roll-back parameters for one reel, or null (probability rb.p): rest, roll time, ease, fake-jump size and shape. */
  FAI.rollParams = function (rng, rb) {
    if (rng() >= rb.p) return null;
    return { hold: pick(rb.hold, rng), T: pick(rb.T, rng), pow: pick(rb.pow, rng), fake: pick(rb.fake, rng),
      decay: pick(rb.decay, rng), waves: Math.round(pick(rb.waves, rng)) };
  };
  /* The jump: a damped wave over w in [0,1], zero at both ends. */
  FAI.jump = (w, decay, waves) => (w <= 0 || w >= 1 ? 0 : Math.exp(-decay * w) * Math.sin(waves * Math.PI * w));

  /* Every reel lands with a jump: it overshoots the digit and springs back, with its own amplitude, settle time
     and wave shape (sp = FAI.stopParams). A reel with roll-back parameters (rp = FAI.rollParams) first seems to
     land one digit past its number with a smaller jump, rests, then slowly rolls back onto the drawn digit and
     lands there with the real jump (the roll-back near win). `stop` is the apparent stop, `land` the moment the
     digit is fixed. */
  FAI.ReelMotion = class {
    constructor(o) {
      Object.assign(this, o); // start, stop, target, startDigit, cfg, sp, rp
      const c = this.cfg, sp = this.sp, rp = this.rp;
      this.fK = c.finalK * sp.k; this.fT = c.finalT * sp.kT; this.fP = c.finalP * sp.kP;
      this.over = rp ? FAI.CONFIG.rollback.over : 0;
      this.land = this.stop + (rp ? rp.hold + rp.T : 0);
      this.v1 = (this.fP * this.fK) / this.fT; // speed at the start of the readable approach
      // brake phase length in digits (integral of smoothstep ramp from v1 to cruise)
      this.gBrakeEnd = this.fK + c.brakeT * (this.v1 + (c.cruise - this.v1) * 0.5);
      const tau1 = Math.max(0, this.stop - this.start - c.upT);
      const gAtUpEnd = this.g(tau1);
      const minDist = 0.4 * c.cruise * c.upT + 1;
      const m = Math.ceil((this.startDigit + minDist + gAtUpEnd - this.target - this.over) / 10);
      this.pEnd = this.target + 10 * Math.max(m, 1);   // the drawn digit
      this.pA = this.pEnd + this.over;                   // where the approach ends
      this.p1 = this.pA - gAtUpEnd;
      this.vUpEnd = this.speedAt(tau1);
    }
    g(tau) {
      const c = this.cfg;
      if (tau <= 0) return 0;
      if (tau <= this.fT) return this.fK * Math.pow(tau / this.fT, this.fP);
      if (tau <= this.fT + c.brakeT) {
        const x = (tau - this.fT) / c.brakeT;
        return this.fK + c.brakeT * (this.v1 * x + (c.cruise - this.v1) * (x * x * x - (x * x * x * x) / 2));
      }
      return this.gBrakeEnd + c.cruise * (tau - this.fT - c.brakeT);
    }
    speedAt(tau) {
      const c = this.cfg;
      if (tau <= 0) return 0;
      if (tau <= this.fT) return (this.fP * this.fK / this.fT) * Math.pow(tau / this.fT, this.fP - 1);
      if (tau <= this.fT + c.brakeT) {
        const x = (tau - this.fT) / c.brakeT;
        return this.v1 + (c.cruise - this.v1) * x * x * (3 - 2 * x);
      }
      return c.cruise;
    }
    pos(t) {
      const c = this.cfg, sp = this.sp, rp = this.rp;
      if (t <= this.start) return this.startDigit;
      if (t >= this.land) return this.pEnd + (rp ? -1 : 1) * sp.A * FAI.jump((t - this.land) / sp.settle, sp.decay, sp.waves);
      if (rp && t >= this.stop) {
        const x = t - this.stop;
        if (x < rp.hold) return this.pA + rp.fake * sp.A * FAI.jump(x / rp.hold, rp.decay, rp.waves);
        return this.pA - this.over * Math.pow((x - rp.hold) / rp.T, rp.pow);
      }
      if (t < this.start + c.upT) {
        const u = (t - this.start) / c.upT;
        const d = this.p1 - this.startDigit;
        const h01 = u * u * (3 - 2 * u), h11 = u * u * (u - 1);
        return this.startDigit + d * h01 + this.vUpEnd * c.upT * h11;
      }
      return this.pA - this.g(this.stop - t);
    }
    speed(t) {
      if (t <= this.start || t >= this.land) return 0;
      const h = 0.004;
      return (this.pos(t + h) - this.pos(t - h)) / (2 * h);
    }
  };

  /* Motion for the single scene. Phases, in time: loading nudge (a short roll backwards), spin-up, cruise, brake,
     a long slow crawl where digits pass at reading speed, a final approach, then the jump stop (and the roll-back
     near win when rp is set, as in ReelMotion). Defined backwards from the apparent stop, so the stop is exact
     and the start is a free fractional position. */
  FAI.ReelMotion2 = class {
    constructor(o) {
      Object.assign(this, o); // start, stop, target, startPos, cfg (reel2), crawlT, v0, sp, rp
      const c = this.cfg, s = c.stop, sp = this.sp, rp = this.rp;
      this.fK = s.K * sp.k; this.fT = s.T * sp.kT; this.fP = s.p * sp.kP;
      this.over = rp ? FAI.CONFIG.rollback.over : 0;
      this.land = this.stop + (rp ? rp.hold + rp.T : 0);
      this.vEnd = (this.fP * this.fK) / this.fT;  // speed at the end of the crawl = start of the final approach
      this.gCrawlEnd = this.fK + ((this.vEnd + this.v0) / 2) * this.crawlT;
      this.gBrakeEnd = this.gCrawlEnd + c.brakeT * (this.v0 + (c.cruise - this.v0) * 0.5);
      this.spinStart = this.start + c.nudgeT;
      this.pN = this.startPos - c.nudgeA;
      const tau1 = Math.max(0, this.stop - this.spinStart - c.upT);
      const gUp = this.g(tau1);
      const minDist = 0.4 * c.cruise * c.upT + 1;
      const m = Math.ceil((this.pN + minDist + gUp - this.target - this.over) / 10);
      this.pEnd = this.target + 10 * Math.max(m, 1);
      this.pA = this.pEnd + this.over;
      this.p1 = this.pA - gUp;
      this.vUpEnd = this.speedAt(tau1);
    }
    g(tau) {
      const c = this.cfg;
      if (tau <= 0) return 0;
      if (tau <= this.fT) return this.fK * Math.pow(tau / this.fT, this.fP);
      let x = tau - this.fT;
      if (x <= this.crawlT) return this.fK + this.vEnd * x + ((this.v0 - this.vEnd) * x * x) / (2 * this.crawlT);
      x -= this.crawlT;
      if (x <= c.brakeT) { const y = x / c.brakeT; return this.gCrawlEnd + c.brakeT * (this.v0 * y + (c.cruise - this.v0) * (y * y * y - (y * y * y * y) / 2)); }
      return this.gBrakeEnd + c.cruise * (x - c.brakeT);
    }
    speedAt(tau) {
      const c = this.cfg;
      if (tau <= 0) return 0;
      if (tau <= this.fT) return ((this.fP * this.fK) / this.fT) * Math.pow(tau / this.fT, this.fP - 1);
      let x = tau - this.fT;
      if (x <= this.crawlT) return this.vEnd + ((this.v0 - this.vEnd) * x) / this.crawlT;
      x -= this.crawlT;
      if (x <= c.brakeT) { const y = x / c.brakeT; return this.v0 + (c.cruise - this.v0) * y * y * (3 - 2 * y); }
      return c.cruise;
    }
    pos(t) {
      const c = this.cfg, sp = this.sp, rp = this.rp;
      if (t <= this.start) return this.startPos;
      if (t < this.spinStart) { const u = (t - this.start) / c.nudgeT; return this.startPos - c.nudgeA * u * u * (3 - 2 * u); }
      if (t >= this.land) return this.pEnd + (rp ? -1 : 1) * sp.A * FAI.jump((t - this.land) / sp.settle, sp.decay, sp.waves);
      if (rp && t >= this.stop) {
        const x = t - this.stop;
        if (x < rp.hold) return this.pA + rp.fake * sp.A * FAI.jump(x / rp.hold, rp.decay, rp.waves);
        return this.pA - this.over * Math.pow((x - rp.hold) / rp.T, rp.pow);
      }
      if (t < this.spinStart + c.upT) {
        const u = (t - this.spinStart) / c.upT;
        const d = this.p1 - this.pN;
        const h01 = u * u * (3 - 2 * u), h11 = u * u * (u - 1);
        return this.pN + d * h01 + this.vUpEnd * c.upT * h11;
      }
      return this.pA - this.g(this.stop - t);
    }
    speed(t) {
      if (t <= this.start || t >= this.land) return 0;
      const h = 0.004;
      return (this.pos(t + h) - this.pos(t - h)) / (2 * h);
    }
  };

  /* DOM: a window with three stacked digit strips (main + 2 ghosts for motion blur). */
  FAI.Reel = class {
    constructor(parent, label, r) {
      this.r = r;
      const root = (this.root = FAI.el('div', 'reel', parent));
      root.style.width = r.winW + 'px';
      this.labelEl = FAI.el('div', 'reel-label', root, `<span style="font-size:${Math.round(r.labelH * 0.74)}px">${label}</span><i></i>`);
      this.labelEl.style.height = r.labelH + 'px';
      const win = (this.win = FAI.el('div', 'reel-win', root));
      win.style.width = r.winW + 'px';
      win.style.height = r.winH + 'px';
      const digits = [];
      const fs = Math.round(r.cellH * (r.fontK || 0.81));
      for (let k = 0; k < 30; k++) digits.push(`<div class="cell" style="height:${r.cellH}px;line-height:${r.cellH}px;font-size:${fs}px">${k % 10}</div>`);
      const html = digits.join('');
      // the three strips share one layer so a scene can fade the digits alone (setDigitAlpha), leaving the
      // window, shade and flash untouched; fully visible by default
      const layer = (this.digitLayer = FAI.el('div', 'reel-digits', win));
      Object.assign(layer.style, { position: 'absolute', left: '0', top: '0', right: '0', bottom: '0' });
      this.g1 = FAI.el('div', 'strip ghost', layer, html);
      this.g2 = FAI.el('div', 'strip ghost', layer, html);
      this.main = FAI.el('div', 'strip main', layer, html);
      this.shade = FAI.el('div', 'reel-shade', win);
      this.flash = FAI.el('div', 'reel-flash', win);
      this.glow = FAI.el('div', 'reel-glow', root);
      this.glow.style.top = r.labelH + 'px';
      this.glow.style.height = r.winH + 'px';
    }
    set(p, speed, cruise) {
      const r = this.r;
      const c = (((p % 10) + 10) % 10) + 10;
      const base = r.winH / 2 - r.cellH / 2 - c * r.cellH;
      const k = FAI.clamp(Math.abs(speed) / cruise, 0, 1);
      const off = k * r.cellH * 0.22;
      this.main.style.transform = `translate3d(0,${base.toFixed(2)}px,0)`;
      this.g1.style.transform = `translate3d(0,${(base + off).toFixed(2)}px,0)`;
      this.g2.style.transform = `translate3d(0,${(base - off).toFixed(2)}px,0)`;
      const go = k > 0.05 ? 0.3 + 0.3 * k : 0;
      this.g1.style.opacity = go; this.g2.style.opacity = go;
      this.main.style.opacity = 1 - 0.25 * k;
    }
    setFlash(a) { this.flash.style.opacity = FAI.clamp(a, 0, 1); }
    setDigitAlpha(a) { this.digitLayer.style.opacity = FAI.clamp(a, 0, 1).toFixed(3); }
    setGlow(a) { this.glow.style.opacity = FAI.clamp(a, 0, 1); }
    setLocked(on) { this.root.classList.toggle('locked', !!on); }
  };
})();
