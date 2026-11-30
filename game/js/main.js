/* Entry point: read the draw from the URL, preload, build the timeline, run the clock.
   URL parameters:
     n=110 ora=10:04 fai2=30 fai3=586 fai4=0687 fai5=35900 fai6=150227 seed=1
     style=A|B|C|D  set=a|b  speed=1  t=12.5 (seek + pause)  debug=1
     mode=capture fps=60   -> clock advances only via window.__fai.step()
*/
(function () {
  const FAI = window.FAI, C = FAI.CONFIG, T = C.timing;
  const q = new URLSearchParams(location.search);

  // ---- draw data
  const draw = {
    n: q.get('n') || C.demo.n,
    time: q.get('ora') || q.get('time') || C.demo.time,
    seed: q.get('seed') || '1',
  };
  const games = C.games.map((g) => {
    let s = (q.get('fai' + g.id) || C.demo.combos[g.id] || '').replace(/\D/g, '');
    if (s.length !== g.id) {
      console.warn(`fai${g.id}: expected ${g.id} digits, got "${s}"`);
      s = (s + '0'.repeat(g.id)).slice(0, g.id);
    }
    return Object.assign({}, g, { digits: s.split('').map(Number) });
  });

  // ---- style (optionally on a flat gradient background)
  const flatKey = (q.get('flat') || '').toLowerCase();
  const flat = C.flats[flatKey] || null;
  if (flatKey && !flat) console.warn('unknown flat background ' + flatKey);
  const styleKey = (q.get('style') || (flat ? flat.style : 'D')).toUpperCase();
  const style = Object.assign({}, C.styles[styleKey] || C.styles.D);
  if (q.has('bg')) style.bg = q.get('bg') || null;   // bg=assets/img/bg/x.jpg or bg= (none)
  if (flat) style.bg = null;                          // gradient instead of scenery
  const pattern = (q.get('pattern') || (flat ? 'x' : 'none')).toLowerCase();
  let layout = (q.get('layout') || 'panel').toLowerCase();
  if (!C.layouts[layout]) { console.warn('unknown layout ' + layout); layout = 'panel'; }
  document.body.className = 'style-' + (C.styles[styleKey] ? styleKey : 'D') + (flat ? ' flat flat-' + flatKey : '');
  let safeSet = q.get('set') || style.safeSet;
  if (!C.safeSets[safeSet]) { console.warn('unknown safe set ' + safeSet); safeSet = 'b'; }
  const setDef = C.safeSets[safeSet];
  const doorsOf = (id) => {
    const d = setDef.doors === 'designer' ? C.designerDoors : setDef.doors;
    return d[id] || d.default;
  };
  const debug = q.get('debug') === '1';

  // ---- stage scaling (letterbox to the viewport)
  const stage = document.getElementById('stage');
  function fit() {
    const s = Math.min(innerWidth / C.stage.w, innerHeight / C.stage.h);
    stage.style.transform = `scale(${s})`;
  }
  addEventListener('resize', fit); fit();

  // ---- preload
  const images = { safe: {}, logo: {}, doorsOf };
  const load = (src) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Missing image: ' + src));
    im.src = src;
  });
  const jobs = [];
  games.forEach((g) => {
    jobs.push(load(`${setDef.dir}/safe${g.id}.png`)
      .catch(() => { console.warn(`${setDef.dir}/safe${g.id}.png missing, using base.png`); return load(`${setDef.dir}/base.png`); })
      .catch(() => { console.warn(`${setDef.dir} has no base.png, falling back to set b`); return load(`assets/img/safes-b/safe${g.id}.png`); })
      .then((im) => (images.safe[g.id] = im)));
    jobs.push(load(`assets/img/logos/fai${g.id}.png`).then((im) => (images.logo[g.id] = im)));
  });
  if (style.bg) jobs.push(load(style.bg).catch((e) => { console.warn(e.message + ' (using gradient)'); style.bg = null; }));
  Promise.all(jobs.concat([document.fonts ? document.fonts.ready : Promise.resolve()]))
    .then(build)
    .catch((e) => { console.error(e); FAI.el('div', 'err', document.body, String(e.message)); });

  function build() {
    const bg = FAI.el('div', 'bg', stage);
    if (flat) bg.style.backgroundImage = flat.gradient;
    else if (style.bg) bg.style.backgroundImage = `url(${style.bg})`;
    if (pattern !== 'none' && ['x', 'dots', 'diamonds'].includes(pattern)) {
      const p = FAI.el('div', 'bg-pattern', stage);
      FAI.el('div', 'tile ' + pattern, p);
    }
    FAI.el('div', 'vignette', stage);

    const header = new FAI.Header(stage, draw);
    const strip = new FAI.RecapStrip(stage, games);
    const scenes = [];
    let t0 = 0;

    const cd = new FAI.CountdownScene(stage, draw, games);
    scenes.push({ s: cd, start: 0, dur: cd.dur });
    t0 = cd.dur;

    games.forEach((g, i) => {
      const gs = layout === 'panel'
        ? new FAI.GameScene(stage, g, i, draw, strip, images)
        : new FAI.GameSceneEmbedded(stage, g, i, draw, strip, images, layout);
      const start = t0 - T.overlap;
      scenes.push({ s: gs, start, dur: gs.duration() });
      strip.setVisibleAt(i, start + gs.tl.pillAt);
      t0 = start + gs.duration();
    });

    const rc = new FAI.RecapScene(stage, draw, games);
    const rcStart = t0 - T.overlap;
    scenes.push({ s: rc, start: rcStart, dur: 1e9 });
    const total = rcStart + T.recapHold;

    new FAI.Footer(stage);
    if (debug) stage.classList.add('debug');
    const hud = document.getElementById('hud');
    FAI.show(hud, debug);

    // ---- clock
    const clock = new FAI.Clock({
      mode: q.get('mode') === 'capture' ? 'capture' : 'live',
      fps: +q.get('fps') || 60,
      speed: +q.get('speed') || 1,
    });
    if (q.has('t')) { clock.seek(+q.get('t')); if (clock.mode === 'live') clock.pause(); }

    function render(t) {
      header.render(t);
      for (const { s, start, dur } of scenes) {
        const local = t - start;
        const on = local >= 0 && local <= dur;
        FAI.show(s.root, on);
        if (on) s.render(local, t);
      }
      strip.render(t, rcStart + 0.1);
      if (debug) {
        hud.textContent = `t ${t.toFixed(2)} / ${total.toFixed(2)} s   ${clock.paused ? 'paused' : 'playing'}   ` +
          `mode ${clock.mode}   speed ${clock.speed}   layout ${layout}   style ${styleKey} set ${safeSet}${flat ? ' flat ' + flatKey + ' pattern ' + pattern : ''}   seed ${draw.seed}`;
      }
    }
    function frame() {
      render(clock.now());
      if (clock.mode === 'live') requestAnimationFrame(frame);
    }
    frame();

    // ---- keyboard (live mode)
    addEventListener('keydown', (e) => {
      if (e.key === ' ') { clock.toggle(); e.preventDefault(); }
      else if (e.key === 'ArrowRight') clock.seek(clock.now() + (e.shiftKey ? 5 : 1));
      else if (e.key === 'ArrowLeft') clock.seek(clock.now() - (e.shiftKey ? 5 : 1));
      else if (e.key === '.') { clock.pause(); clock.seek(clock.now() + 1 / 60); }
      else if (e.key === ',') { clock.pause(); clock.seek(clock.now() - 1 / 60); }
      else if (e.key === 'r' || e.key === 'R') { clock.seek(0); clock.play(); }
      else if (e.key === 'd' || e.key === 'D') { stage.classList.toggle('debug'); hud.classList.toggle('hidden'); }
      else if (e.key >= '0' && e.key <= '6') {
        const i = +e.key; // 0 countdown, 1-5 games, 6 recap
        clock.seek(i === 0 ? 0 : i <= 5 ? scenes[i].start : rcStart);
      }
      if (clock.mode === 'capture') render(clock.now());
    });

    // ---- automation / capture API
    window.__fai = {
      clock, total, games, draw,
      scenes: scenes.map(({ start, dur }) => ({ start, dur })),
      render: () => render(clock.now()),
      seek: (t) => { clock.seek(t); render(clock.now()); },
      step: (n = 1) => { clock.step(n); render(clock.now()); },
      ready: true,
    };
    document.body.classList.add('ready');
  }
})();
