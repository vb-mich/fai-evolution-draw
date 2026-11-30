/* Deterministic clock. 'live' follows wall time (pausable, seekable, speed factor);
   'capture' advances only when step() is called, by 1/fps per frame. */
(function () {
  const FAI = (window.FAI = window.FAI || {});

  FAI.Clock = class {
    constructor(opts = {}) {
      this.mode = opts.mode || 'live';
      this.fps = opts.fps || 60;
      this.speed = opts.speed || 1;
      this.frame = 0;
      this.paused = false;
      this._t = 0;
      this._wall = performance.now();
    }
    now() {
      if (this.mode === 'capture') return this.frame / this.fps;
      if (this.paused) return this._t;
      return this._t + ((performance.now() - this._wall) / 1000) * this.speed;
    }
    seek(t) {
      this._t = Math.max(0, t);
      this._wall = performance.now();
      this.frame = Math.round(this._t * this.fps);
    }
    pause() { if (!this.paused) { this._t = this.now(); this.paused = true; } }
    play() { if (this.paused) { this._wall = performance.now(); this.paused = false; } }
    toggle() { this.paused ? this.play() : this.pause(); }
    step(n = 1) { this.frame += n; }
    setSpeed(s) { this._t = this.now(); this._wall = performance.now(); this.speed = s; }
  };
})();
