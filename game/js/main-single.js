/* Entry point for Fai-single-scene.html (wireframe W1).
   URL parameters: the draw (n, ora, fai2…fai6, seed), the look (style, flat, pattern, bg) and the timings
   allsp, pvsp, pvst, pvdo, pvbb, plus build, finale, transition, recap. panel=0 hides the settings panel,
   mode=capture&fps=60 drives the clock frame by frame (see tools/capture.mjs). */
(function () {
  const FAI = window.FAI, C = FAI.CONFIG, T = C.timing;
  const q = new URLSearchParams(location.search);

  // ---- draw data
  const draw = { n: q.get('n') || C.demo.n, time: q.get('ora') || q.get('time') || C.demo.time, seed: q.get('seed') || '1' };
  const games = C.games.map((g) => {
    let s = (q.get('fai' + g.id) || C.demo.combos[g.id] || '').replace(/\D/g, '');
    if (s.length !== g.id) { console.warn(`fai${g.id}: expected ${g.id} digits, got "${s}"`); s = (s + '0'.repeat(g.id)).slice(0, g.id); }
    return Object.assign({}, g, { digits: s.split('').map(Number) });
  });

  // ---- timings (URL overrides config) and stop order
  const S = Object.assign({}, C.single);
  const TIMING_KEYS = ['build', 'allsp', 'pvsp', 'pvst', 'pvdo', 'pvbb', 'finale', 'transition', 'recap'];
  TIMING_KEYS.forEach((k) => { if (q.has(k) && !isNaN(parseFloat(q.get(k)))) S[k] = Math.max(0, parseFloat(q.get(k))); });
  const orderSpec = q.get('order') != null ? q.get('order') : C.single.order;
  const order = FAI.singleOrder(games, draw.seed, orderSpec);
  const orderText = order.map((i) => 'Fai' + games[i].id).join(' → ');

  // ---- look
  const env = FAI.readEnv(q);
  const stage = document.getElementById('stage');
  FAI.fitStage(stage);

  // ---- settings panel
  const panel = document.getElementById('settings');
  const showPanel = q.get('panel') !== '0' && q.get('mode') !== 'capture';
  if (panel) {
    FAI.show(panel, showPanel);
    panel.querySelectorAll('[name]').forEach((inp) => {
      const k = inp.name;
      if (TIMING_KEYS.includes(k)) inp.value = S[k];
      else if (k === 'seed') inp.value = draw.seed;
      else if (k === 'order') inp.value = orderSpec || '';
      else if (k === 'n') inp.value = draw.n;
      else if (k === 'ora') inp.value = draw.time;
      else if (k === 'style') inp.value = env.flat ? '' : env.styleKey;
      else if (k === 'flat') inp.value = env.flatKey || '';
      else if (k === 'pattern') inp.value = q.get('pattern') || '';
      else if (k === 'logos') inp.value = env.logos === 'multi' ? '' : env.logos;
      else if (k.startsWith('fai')) inp.value = games.find((g) => 'fai' + g.id === k).digits.join('');
    });
    const totalEl = panel.querySelector('[data-total]');
    const updateTotal = () => {
      const s2 = Object.assign({}, S);
      TIMING_KEYS.forEach((k) => { const v = parseFloat(panel.querySelector(`[name=${k}]`).value); if (!isNaN(v)) s2[k] = Math.max(0, v); });
      const seedNow = panel.querySelector('[name=seed]').value || '1';
      const ord = FAI.singleOrder(games, seedNow, panel.querySelector('[name=order]').value);
      const tl = FAI.singleTimeline(games, s2, ord);
      const start = T.countdown - T.overlap;
      const toRecap = start + tl.recapAt, total = toRecap + s2.recap;
      totalEl.textContent = `order ${ord.map((i) => games[i].id).join(' → ')} · recap at ${toRecap.toFixed(1)} s · total ${total.toFixed(1)} s`;
    };
    panel.addEventListener('input', updateTotal);
    updateTotal();
    panel.addEventListener('submit', (e) => {
      e.preventDefault();
      const p = new URLSearchParams();
      for (const [k, v] of new FormData(panel)) if (String(v).trim() !== '') p.set(k, String(v).trim());
      if (q.get('debug') === '1') p.set('debug', '1');
      location.search = p.toString();
    });
    panel.querySelector('[data-reset]').addEventListener('click', () => { location.search = ''; });
  }

  // ---- preload logos (the cabinet is procedural) and the background
  const jobs = games.map((g) => FAI.loadImage(FAI.logoSrc(g.id)));
  if (env.style.bg) jobs.push(FAI.loadImage(env.style.bg).catch((e) => { console.warn(e.message + ' (using gradient)'); env.style.bg = null; }));
  Promise.all(jobs.concat([document.fonts ? document.fonts.ready : Promise.resolve()]))
    .then(build)
    .catch((e) => { console.error(e); FAI.el('div', 'err', document.body, String(e.message)); });

  function build() {
    FAI.mountBackground(stage, env);
    const header = new FAI.Header(stage, draw);
    const scenes = [];
    const cd = new FAI.CountdownScene(stage, draw, games);
    scenes.push({ s: cd, start: 0, dur: cd.dur });
    const single = new FAI.SingleScene(stage, games, draw, S, order);
    const sStart = cd.dur - T.overlap;
    scenes.push({ s: single, start: sStart, dur: single.tl.end + S.transition });
    const rc = new FAI.RecapScene(stage, draw, games);
    const rcStart = sStart + single.tl.recapAt;
    scenes.push({ s: rc, start: rcStart, dur: 1e9 });
    const total = rcStart + S.recap;
    new FAI.Footer(stage);
    if (env.debug) stage.classList.add('debug');
    const hud = document.getElementById('hud');
    FAI.show(hud, env.debug);

    const clock = new FAI.Clock({ mode: q.get('mode') === 'capture' ? 'capture' : 'live', fps: +q.get('fps') || 60, speed: +q.get('speed') || 1 });
    if (q.has('t')) { clock.seek(+q.get('t')); if (clock.mode === 'live') clock.pause(); }

    function render(t) {
      header.render(t);
      for (const { s, start, dur } of scenes) {
        const local = t - start;
        const on = local >= 0 && local <= dur;
        FAI.show(s.root, on);
        if (on) s.render(local, t);
      }
      if (env.debug) {
        hud.textContent = `t ${t.toFixed(2)} / ${total.toFixed(2)} s   ${clock.paused ? 'paused' : 'playing'}   mode ${clock.mode}   single-scene   ` +
          `allsp ${S.allsp} pvsp ${S.pvsp} pvst ${S.pvst} pvdo ${S.pvdo} pvbb ${S.pvbb}   order ${orderText}   seed ${draw.seed}`;
      }
    }
    function frame() { render(clock.now()); if (clock.mode === 'live') requestAnimationFrame(frame); }
    frame();

    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === ' ') { clock.toggle(); e.preventDefault(); }
      else if (e.key === 'ArrowRight') clock.seek(clock.now() + (e.shiftKey ? 5 : 1));
      else if (e.key === 'ArrowLeft') clock.seek(clock.now() - (e.shiftKey ? 5 : 1));
      else if (e.key === '.') { clock.pause(); clock.seek(clock.now() + 1 / 60); }
      else if (e.key === ',') { clock.pause(); clock.seek(clock.now() - 1 / 60); }
      else if (e.key === 'r' || e.key === 'R') { clock.seek(0); clock.play(); }
      else if (e.key === 'd' || e.key === 'D') { stage.classList.toggle('debug'); hud.classList.toggle('hidden'); }
      else if (e.key === 's' || e.key === 'S') { if (panel) panel.classList.toggle('hidden'); }
      else if (e.key >= '0' && e.key <= '6') {
        const i = +e.key; // 0 countdown, 1-5 the vault's spotlight, 6 recap
        clock.seek(i === 0 ? 0 : i <= 5 ? sStart + single.tl.vaults[i - 1].spot : rcStart);
      }
      if (clock.mode === 'capture') render(clock.now());
    });

    window.__fai = {
      clock, total, games, draw, timings: S, order, timeline: single.tl,
      scenes: scenes.map(({ start, dur }) => ({ start, dur })),
      render: () => render(clock.now()),
      seek: (t) => { clock.seek(t); render(clock.now()); },
      step: (n = 1) => { clock.step(n); render(clock.now()); },
      ready: true,
    };
    document.body.classList.add('ready');
  }
})();
