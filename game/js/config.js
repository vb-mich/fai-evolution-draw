/* All tunables in one place. Durations in seconds, sizes in stage pixels (1920x1080). */
(function () {
  const FAI = (window.FAI = window.FAI || {});

  FAI.CONFIG = {
    stage: { w: 1920, h: 1080 },

    timing: {
      countdown: 4.0,   // title + 3,2,1
      enter: 0.8,       // safe and panel come in
      spinDelay: 0.3,   // pause before the reels start
      spinBase: 1.8,    // first reel stops this long after the spin start
      stagger: 0.5,     // delay between consecutive stops (left to right)
      lock: 0.55,       // after the last bounce: flash + shake (wheel turns in the embedded layouts)
      stamp: 0.6,       // layout 'door' only: digits fly to the recap strip before the door swings
      open: 0.6,        // door swing
      prize: 1.9,       // prize on screen
      exit: 0.75,       // digits fly to the recap strip, safe leaves
      overlap: 0.3,     // next scene starts this early
      recapHold: 6.0,   // final recap hold
    },

    reel: {
      cruise: 16,       // digits per second at full speed
      upT: 0.35,        // spin-up time
      brakeT: 0.4,      // from cruise down to the readable approach
      finalT: 1.2,      // readable approach duration
      finalK: 4,        // digits traversed during the readable approach
      finalP: 1.6,      // approach curve exponent (higher = slower last digit)
      bounceA: 0.2,     // overshoot in digits
      bounceT: 0.35,    // overshoot + settle time
      cellH: 150, winW: 150, winH: 240, gap: 22, labelH: 46,
      openAngle: 78,    // door swing in degrees (keep < 90 so the door stays visible)
    },

    games: [
      { id: 2, prize: '50€',     color: '#8c5a2e' },
      { id: 3, prize: '200€',    color: '#43a047' },
      { id: 4, prize: '1.000€',  color: '#2f8fe0' },
      { id: 5, prize: '5.000€',  color: '#f2891e' },
      { id: 6, prize: '10.000€', color: '#d8321f' },
    ],

    // Safe image sets. Each set has a folder with safe2.png … safe6.png (falls back to base.png) and the
    // door rectangle inside each image as fractions [x, y, w, h]; hinge 'left' = one door, 'double' = two doors.
    safeSets: {
      a: { name: 'Designer set 1 (Figma Option 1 colours)', dir: 'assets/img/safes-a', doors: 'designer' },
      b: { name: 'Designer set 2 (colour-coded per game)',  dir: 'assets/img/safes-b', doors: 'designer' },
      A: { name: 'Generated – ivory & gold (velvet)', dir: 'assets/img/safes-A',
           doors: { default: { door: [0.11, 0.12, 0.78, 0.73], hinge: 'left' }, 6: { door: [0.08, 0.12, 0.84, 0.73], hinge: 'double' } } },
      B: { name: 'Generated – coral clay (candy)', dir: 'assets/img/safes-B',
           doors: { default: { door: [0.12, 0.13, 0.76, 0.72], hinge: 'left' }, 6: { door: [0.08, 0.13, 0.84, 0.72], hinge: 'double' } } },
      C: { name: 'Generated – cherry & gold (night bank)', dir: 'assets/img/safes-C',
           doors: { default: { door: [0.13, 0.13, 0.74, 0.72], hinge: 'left' }, 6: { door: [0.08, 0.13, 0.84, 0.72], hinge: 'double' } } },
      D: { name: 'Generated – gold & red (vault room)', dir: 'assets/img/safes-D',
           doors: { default: { door: [0.12, 0.12, 0.76, 0.73], hinge: 'left' }, 6: { door: [0.08, 0.12, 0.84, 0.73], hinge: 'double' } } },
    },
    designerDoors: {
      2: { door: [0.12, 0.11, 0.76, 0.72], hinge: 'left' },
      3: { door: [0.10, 0.12, 0.80, 0.70], hinge: 'left' },
      4: { door: [0.13, 0.12, 0.74, 0.71], hinge: 'left' },
      5: { door: [0.17, 0.12, 0.66, 0.71], hinge: 'left' },
      6: { door: [0.09, 0.12, 0.82, 0.71], hinge: 'double' },
    },
    safeHeight: 360,  // rendered height of every safe

    texts: {
      title: 'ESTRAZIONE N. {n}',
      time: 'ORE {t}',
      countdown: 'LE COMBINAZIONI STANNO PER ESSERE SVELATE…',
      perEuro: 'PER 1€ GIOCATO',
      recapTitle: 'LE COMBINAZIONI VINCENTI',
      legal1: 'IL GIOCO PUÒ CAUSARE DIPENDENZA PATOLOGICA',
      legal2: 'IL GIOCO È VIETATO AI MINORI DI 18 ANNI',
      legal3: 'Lottoitalia S.r.l. | Concessione ADM del 17 Novembre 2025',
      legal4: 'Informati sulle probabilità di vincita e sul regolamento di gioco, con le relative modalità e limiti di giocata, sui siti www.adm.gov.it, www.fai3.it, www.fai4.it, su app e presso i punti vendita.',
    },

    // Visual styles: CSS class on <body> plus which safe set and background to use.
    styles: {
      D: { name: 'Vault room (Figma draft)', safeSet: 'D', bg: 'assets/img/bg/D.jpg' },
      A: { name: 'Velluto e oro',            safeSet: 'A', bg: 'assets/img/bg/A.jpg' },
      B: { name: 'Candy clay',               safeSet: 'B', bg: 'assets/img/bg/B.jpg' },
      C: { name: 'Night bank',               safeSet: 'C', bg: 'assets/img/bg/C.jpg' },
    },

    // Layouts: 'panel' = reels in a panel below the safe (original); 'embedded' = reels in a lock plate set into the
    // safe body above the door (A); 'door' = reels on the door itself, digits stamped to the strip before it opens (B).
    layouts: {
      panel:    { name: 'Panel below the safe' },
      embedded: { name: 'A · Lock plate above the door' },
      door:     { name: 'B · Reels on the door' },
    },
    cabinet: { rim: 20, pad: 16, plateP: 26, plateT: 14, doorH: 260, gapPD: 14, feet: 16, minInner: 500, seam: 6,
               doorReelTop: 14, wheelRow: 200, bottom: 891 },

    // Single-scene draw (Fai-single-scene.html, wireframe W1): all five vaults on screen, all reels spin at once,
    // vaults stop one after the other. Every value can be overridden in the URL with the same name.
    single: {
      build: 1.0,     // cabinets appear
      allsp: 3.5,     // all twenty reels spin before the first stop
      pvsp: 1.5,      // per vault: spotlight moves and settles before its first stop
      pvst: 0.7,      // per vault: interval between consecutive reel stops
      pvdo: 2.0,      // per vault: door opens, coins
      pvbb: 0.5,      // per vault: beat before the next spotlight
      finale: 3.0,    // all five open, light sweep
      transition: 1.0,// fade to the recap
      recap: 5.0,     // recap hold
      // compact reels and cabinet used by this layout: a tight digit pitch (cellH) with a taller window (winH)
      // keeps about a third of the previous and next digit visible above and below the drawn one
      reel: { cellH: 100, winW: 110, winH: 188, gap: 14, labelH: 26, fontK: 0.96 },
      order: '',      // '' = random order of vaults seeded by the draw seed; 'seq' = Fai2…Fai6; or e.g. '2,6,4,3,5'
      cab: { rim: 14, pad: 10, plateP: 20, plateT: 8, doorH: 108, gapPD: 8, feet: 10, minInner: 0, seam: 6 },
      rows: [[0, 1, 2], [3, 4]], rowTops: [140, 560], gapX: 40,
    },

    // Flat backgrounds: a radial gradient plus a subtle repeating texture, no scenery.
    // URL: flat=<key> (optionally with style=… to force a UI skin; otherwise the flat's own suggestion is used)
    //      pattern=x|dots|diamonds|none (default x)
    flats: {
      red:     { name: 'Rosso (come il video attuale)', style: 'D',
                 gradient: 'radial-gradient(ellipse at 50% 38%, #ff7a3c 0%, #f5401c 28%, #d2141f 62%, #8a0c1c 100%)' },
      gold:    { name: 'Oro caldo', style: 'D',
                 gradient: 'radial-gradient(ellipse at 50% 38%, #ffd96e 0%, #f9a72a 30%, #de6f10 64%, #873907 100%)' },
      peach:   { name: 'Pesca', style: 'B',
                 gradient: 'radial-gradient(ellipse at 50% 35%, #fff6ea 0%, #ffdfbd 36%, #ffc193 70%, #f39c66 100%)' },
      crimson: { name: 'Velluto cremisi', style: 'A',
                 gradient: 'radial-gradient(ellipse at 50% 32%, #b8203a 0%, #811022 36%, #480818 70%, #1f0309 100%)' },
      navy:    { name: 'Navy e teal', style: 'C',
                 gradient: 'radial-gradient(ellipse at 50% 35%, #1f7f98 0%, #12507a 34%, #0a2c52 68%, #04142b 100%)' },
    },

    demo: { n: '110', time: '10:04', combos: { 2: '30', 3: '586', 4: '0687', 5: '35900', 6: '150227' } },
  };
})();
