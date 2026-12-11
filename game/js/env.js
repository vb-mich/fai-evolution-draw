/* Shared bits between the entry scripts: URL → style/flat/pattern, background layers, stage scaling, image loading. */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG;

  FAI.readEnv = function (q) {
    // default look: flat Rosso with the soft-x texture, unless a style, flat or background is named
    const flatKey = (q.get('flat') || (!q.get('style') && !q.has('bg') ? 'red' : '')).toLowerCase();
    const flat = C.flats[flatKey] || null;
    if (flatKey && !flat) console.warn('unknown flat background ' + flatKey);
    let styleKey = (q.get('style') || (flat ? flat.style : 'D')).toUpperCase();
    if (!C.styles[styleKey]) styleKey = 'D';
    const style = Object.assign({}, C.styles[styleKey]);
    if (q.has('bg')) style.bg = q.get('bg') || null;
    if (flat) style.bg = null;
    const pattern = (q.get('pattern') || (flat ? 'x' : 'none')).toLowerCase();
    let logos = (q.get('logos') || 'navy').toLowerCase();   // dark blue is the official set
    if (!['multi', 'navy', 'red'].includes(logos)) { console.warn('unknown logo set ' + logos); logos = 'navy'; }
    FAI.logoSet = logos;
    document.body.className = 'style-' + styleKey + (flat ? ' flat flat-' + flatKey : '') + ' logos-' + logos;
    return { styleKey, style, flat, flatKey, pattern, logos, debug: q.get('debug') === '1' };
  };

  /* Logo sets: 'multi' = the client's multi-colour PNGs; 'navy' / 'red' = single-colour vector sets built from the
     official Fai3/Fai4 geometry (tools/make_logos.py), with the round master mark. */
  FAI.logoSet = 'navy';

  /* Draw data from the URL: a random seed when none is given (written back into the URL so a run can be
     repeated or captured), and combinations derived from the seed when none are given. */
  FAI.readDraw = function (q) {
    let seed = q.get('seed');
    if (!seed) {
      seed = String(100000 + Math.floor(Math.random() * 900000));
      const p = new URLSearchParams(location.search); p.set('seed', seed);
      try { history.replaceState(null, '', location.pathname + '?' + p.toString()); } catch (e) { /* file:// */ }
    }
    const draw = { n: q.get('n') || C.demo.n, time: q.get('ora') || q.get('time') || C.demo.time, seed };
    const games = C.games.map((g) => {
      let s = (q.get('fai' + g.id) || '').replace(/\D/g, '');
      if (s.length !== g.id) {
        const rng = FAI.rng(FAI.hash(`${seed}:draw:${g.id}`));
        s = Array.from({ length: g.id }, () => Math.floor(rng() * 10)).join('');
      }
      return Object.assign({}, g, { digits: s.split('').map(Number) });
    });
    return { draw, games };
  };

  /* `roll=<percent>` sets the roll-back chance per game (0–100); returns the chance as a fraction or null. */
  FAI.readRoll = function (q) {
    if (!q.has('roll')) return null;
    const r = parseFloat(q.get('roll'));
    return isNaN(r) ? null : Math.min(1, Math.max(0, r / 100));
  };

  /* End-of-draw buttons: "Nuova estrazione" = new seed and new numbers; "Ripeti estrazione" = same seed. */
  FAI.endBar = function () {
    const bar = document.getElementById('endbar');
    if (!bar) return null;
    const go = (keepSeed) => {
      const p = new URLSearchParams(location.search);
      p.delete('t');
      if (!keepSeed) { p.delete('seed'); C.games.forEach((g) => p.delete('fai' + g.id)); }
      location.search = p.toString();
    };
    bar.querySelector('[data-new]').addEventListener('click', () => go(false));
    bar.querySelector('[data-repeat]').addEventListener('click', () => go(true));
    return bar;
  };
  FAI.logoSrc = (id) => (FAI.logoSet === 'multi' ? `assets/img/logos/fai${id}.png` : `assets/img/logos/${FAI.logoSet}/fai${id}.svg`);
  FAI.masterLogoHTML = () => (FAI.logoSet === 'multi'
    ? '<img src="assets/img/logos/fai-wordmark-white.svg" alt="Fai">'
    : `<img class="badge" src="assets/img/logos/${FAI.logoSet}/master.svg" alt="Fai">`);

  FAI.mountBackground = function (stage, env) {
    const bg = FAI.el('div', 'bg', stage);
    if (env.flat) bg.style.backgroundImage = env.flat.gradient;
    else if (env.style.bg) bg.style.backgroundImage = `url(${env.style.bg})`;
    if (['x', 'dots', 'diamonds'].includes(env.pattern)) {
      const p = FAI.el('div', 'bg-pattern', stage);
      FAI.el('div', 'tile ' + env.pattern, p);
    }
    FAI.el('div', 'vignette', stage);
  };

  /* Fit the stage to the viewport: CSS zoom where supported (layout-level, see main.css), else a transform. */
  FAI.fitStage = function (stage) {
    const zoomOK = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('zoom', '1');
    const fit = () => {
      const k = Math.min(innerWidth / C.stage.w, innerHeight / C.stage.h);
      if (zoomOK) { stage.style.zoom = k; stage.style.transform = ''; }
      else stage.style.transform = `scale(${k})`;
    };
    addEventListener('resize', fit);
    if (window.visualViewport) visualViewport.addEventListener('resize', fit);
    fit();
  };

  FAI.loadImage = (src) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Missing image: ' + src));
    im.src = src;
  });
})();
