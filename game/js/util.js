/* Small helpers: easing, interpolation, seeded random, DOM. */
(function () {
  const FAI = (window.FAI = window.FAI || {});

  FAI.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  FAI.lerp = (a, b, t) => a + (b - a) * t;
  FAI.smooth = (t) => t * t * (3 - 2 * t);
  // normalized phase: 0 before start, 1 after start+dur
  FAI.u = (t, start, dur) => FAI.clamp((t - start) / dur, 0, 1);

  FAI.ease = {
    linear: (t) => t,
    inQuad: (t) => t * t,
    outQuad: (t) => 1 - (1 - t) * (1 - t),
    inCubic: (t) => t * t * t,
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outQuart: (t) => 1 - Math.pow(1 - t, 4),
    outBack: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    outElastic: (t) => {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    },
  };

  // mulberry32 seeded PRNG
  FAI.rng = (seed) => {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  FAI.hash = (str) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  FAI.el = (tag, cls, parent, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  };
  FAI.show = (e, on) => e.classList.toggle('hidden', !on);
  FAI.tf = (e, x, y, s, r) => {
    e.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)` +
      (s != null ? ` scale(${s.toFixed(4)})` : '') + (r ? ` rotate(${r.toFixed(2)}deg)` : '');
  };
  FAI.op = (e, v) => { e.style.opacity = FAI.clamp(v, 0, 1).toFixed(3); };
  FAI.fmt = (s, map) => s.replace(/\{(\w+)\}/g, (_, k) => (map[k] != null ? map[k] : ''));
})();
