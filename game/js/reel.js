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
  FAI.ReelMotion = class {
    constructor(o) {
      Object.assign(this, o); // start, stop, target, startDigit, cfg
      const c = this.cfg;
      this.v1 = (c.finalP * c.finalK) / c.finalT; // speed at the start of the readable approach
      // brake phase length in digits (integral of smoothstep ramp from v1 to cruise)
      this.gBrakeEnd = c.finalK + c.brakeT * (this.v1 + (c.cruise - this.v1) * 0.5);
      const tau1 = Math.max(0, this.stop - this.start - c.upT);
      const gAtUpEnd = this.g(tau1);
      const minDist = 0.4 * c.cruise * c.upT + 1;
      const m = Math.ceil((this.startDigit + minDist + gAtUpEnd - this.target) / 10);
      this.pEnd = this.target + 10 * Math.max(m, 1);
      this.p1 = this.pEnd - gAtUpEnd;
      this.vUpEnd = this.speedAt(tau1);
    }
    g(tau) {
      const c = this.cfg;
      if (tau <= 0) return 0;
      if (tau <= c.finalT) return c.finalK * Math.pow(tau / c.finalT, c.finalP);
      if (tau <= c.finalT + c.brakeT) {
        const x = (tau - c.finalT) / c.brakeT;
        return c.finalK + c.brakeT * (this.v1 * x + (c.cruise - this.v1) * (x * x * x - (x * x * x * x) / 2));
      }
      return this.gBrakeEnd + c.cruise * (tau - c.finalT - c.brakeT);
    }
    speedAt(tau) {
      const c = this.cfg;
      if (tau <= 0) return 0;
      if (tau <= c.finalT) return (c.finalP * c.finalK / c.finalT) * Math.pow(tau / c.finalT, c.finalP - 1);
      if (tau <= c.finalT + c.brakeT) {
        const x = (tau - c.finalT) / c.brakeT;
        return this.v1 + (c.cruise - this.v1) * x * x * (3 - 2 * x);
      }
      return c.cruise;
    }
    pos(t) {
      const c = this.cfg;
      if (t <= this.start) return this.startDigit;
      if (t >= this.stop) {
        const w = (t - this.stop) / c.bounceT;
        if (w >= 1) return this.pEnd;
        return this.pEnd + c.bounceA * Math.sin(Math.PI * w) * (1 - 0.35 * w);
      }
      if (t < this.start + c.upT) {
        const u = (t - this.start) / c.upT;
        const d = this.p1 - this.startDigit;
        const h01 = u * u * (3 - 2 * u), h11 = u * u * (u - 1);
        return this.startDigit + d * h01 + this.vUpEnd * c.upT * h11;
      }
      return this.pEnd - this.g(this.stop - t);
    }
    speed(t) {
      if (t >= this.stop) return 0;
      if (t <= this.start) return 0;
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
      this.g1 = FAI.el('div', 'strip ghost', win, html);
      this.g2 = FAI.el('div', 'strip ghost', win, html);
      this.main = FAI.el('div', 'strip main', win, html);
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
    setGlow(a) { this.glow.style.opacity = FAI.clamp(a, 0, 1); }
    setLocked(on) { this.root.classList.toggle('locked', !!on); }
  };
})();
