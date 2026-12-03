/* Shared bits between the entry scripts: URL → style/flat/pattern, background layers, stage scaling, image loading. */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG;

  FAI.readEnv = function (q) {
    const flatKey = (q.get('flat') || '').toLowerCase();
    const flat = C.flats[flatKey] || null;
    if (flatKey && !flat) console.warn('unknown flat background ' + flatKey);
    let styleKey = (q.get('style') || (flat ? flat.style : 'D')).toUpperCase();
    if (!C.styles[styleKey]) styleKey = 'D';
    const style = Object.assign({}, C.styles[styleKey]);
    if (q.has('bg')) style.bg = q.get('bg') || null;
    if (flat) style.bg = null;
    const pattern = (q.get('pattern') || (flat ? 'x' : 'none')).toLowerCase();
    let logos = (q.get('logos') || 'multi').toLowerCase();
    if (!['multi', 'navy', 'red'].includes(logos)) { console.warn('unknown logo set ' + logos); logos = 'multi'; }
    FAI.logoSet = logos;
    document.body.className = 'style-' + styleKey + (flat ? ' flat flat-' + flatKey : '') + ' logos-' + logos;
    return { styleKey, style, flat, flatKey, pattern, logos, debug: q.get('debug') === '1' };
  };

  /* Logo sets: 'multi' = the client's multi-colour PNGs; 'navy' / 'red' = single-colour vector sets built from the
     official Fai3/Fai4 geometry (tools/make_logos.py), with the round master mark. */
  FAI.logoSet = 'multi';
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

  FAI.fitStage = function (stage) {
    const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / C.stage.w, innerHeight / C.stage.h)})`; };
    addEventListener('resize', fit); fit();
  };

  FAI.loadImage = (src) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Missing image: ' + src));
    im.src = src;
  });
})();
