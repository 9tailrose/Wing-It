/*
 * Main game: state machine, input, camera, particles and the game loop.
 * Modes: menu -> hub -> launch -> fly -> (landing) -> ended -> results -> hub
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});
  const R = W.Render;
  const UI = W.UI;
  const S = W.Save;
  const clamp = R.clamp;

  const TIME_SCALE = 1.8; // game time runs a bit faster than real time
  const STEP = 1 / 120;
  const PLANE_LIFT = 1.6; // draw the plane a bit above its path so the wheels touch the ramp

  const G = {
    mode: 'menu',
    level: W.getLevel(S.data.currentLevel),
    stats: null,
    plane: null,
    cam: { x: -70, y: -20, scale: 10 },
    particles: [],
    confetti: [],
    time: 0,
    holding: false,
    acc: 0,
    launchT: 0,
    endTimer: 0,
    touch: null,
    puffTimer: 0,
    result: null,
    resultsShownAt: 0,
  };
  W.G = G; // handy for debugging in the console

  /* ---------- setup ---------- */

  function init() {
    R.init(document.getElementById('game'));
    UI.init({
      play: startHub,
      fly: launch,
      buy: buy,
      continueAfterResults: continueAfterResults,
      toMenu: toMenu,
      afterReset: afterReset,
    });
    window.addEventListener('resize', () => R.resize());
    setupInput();
    resetPlaneOnRamp();
    snapCamera();
    UI.setCoins(S.data.coins);
    requestAnimationFrame(loop);
  }

  function setupInput() {
    const canvas = document.getElementById('game');
    const down = (e) => {
      W.Audio.unlock();
      if (G.mode === 'fly' || G.mode === 'launch') {
        G.holding = true;
        if (e.cancelable) e.preventDefault();
      }
    };
    const up = () => {
      G.holding = false;
    };
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', up);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerdown', () => W.Audio.unlock(), true);

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      W.Audio.unlock();
      if (anyModalOpen()) {
        if (UI.isOpen('results') && performance.now() - G.resultsShownAt > 600) continueAfterResults();
        else if (UI.isOpen('celebrate') && performance.now() - G.resultsShownAt > 1200) continueAfterResults();
        return;
      }
      if (G.mode === 'menu' && e.code === 'Enter') startHub();
      else if (G.mode === 'hub') launch();
      else if (G.mode === 'fly' || G.mode === 'launch') G.holding = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') G.holding = false;
    });
  }

  function anyModalOpen() {
    return ['results', 'celebrate', 'settings', 'help'].some(UI.isOpen);
  }

  /* ---------- screens ---------- */

  function startHub() {
    G.level = W.getLevel(S.data.currentLevel);
    if (G.level.comingSoon) G.level = W.LEVELS[0];
    G.mode = 'hub';
    UI.hide('menu');
    UI.show('hub');
    UI.show('topbar');
    UI.hide('hud');
    UI.refreshHub(G.level);
    UI.setCoins(S.data.coins);
    resetPlaneOnRamp();
    if (!S.data.seenHelp) UI.show('help');
  }

  function toMenu() {
    G.mode = 'menu';
    UI.hide('hub');
    UI.hide('topbar');
    UI.buildLevels();
    UI.show('menu');
  }

  function afterReset() {
    G.confetti = [];
    UI.setCoins(0);
    UI.refreshSound();
    toMenu();
  }

  function resetPlaneOnRamp() {
    G.stats = W.getStats(S.data.upgrades);
    const r = W.RAMP;
    const x0 = -r.length * Math.cos(r.angle);
    G.plane = W.createPlane(G.stats);
    G.plane.x = x0 + 4;
    G.plane.y = r.startY + 4 * Math.sin(r.angle);
    G.plane.ang = r.angle;
    G.particles = [];
  }

  /* ---------- upgrades ---------- */

  function buy(id) {
    const d = S.data;
    const u = W.getUpgrade(id);
    const lv = d.upgrades[id];
    if (lv >= u.max) return;
    const price = W.upgradePrice(id, lv);
    if (d.coins < price) {
      W.Audio.denied();
      return;
    }
    d.coins -= price;
    d.upgrades[id] = lv + 1;
    S.save();
    W.Audio.buy();
    UI.setCoins(d.coins, true);
    UI.refreshHub(G.level);
    UI.refreshCards(id);
    UI.sparkleAt(UI.cardButton(id), 12);
    G.stats = W.getStats(d.upgrades);
  }

  /* ---------- flight ---------- */

  function launch() {
    if (G.mode !== 'hub' || anyModalOpen()) return;
    W.Audio.unlock();
    W.Audio.launch();
    resetPlaneOnRamp();
    G.mode = 'launch';
    G.launchT = 0;
    G.holding = false;
    G.passed = { best: false, finish: false };
    UI.hideToast();
    UI.hide('hub');
    UI.hide('topbar');
    UI.show('hud');
    UI.hint(true);
    UI.hud(G.plane, G.level, bestDist());
  }

  function bestDist() {
    return S.data.best[G.level.id] || 0;
  }

  function updateLaunch(dt) {
    const r = W.RAMP;
    const x0 = -r.length * Math.cos(r.angle);
    G.launchT = Math.min(1, G.launchT + dt / 0.9);
    const k = G.launchT * G.launchT;
    const p = G.plane;
    p.x = x0 + 4 + (0 - x0 - 4) * k;
    p.y = r.startY + (r.endY - r.startY) * ((p.x - x0) / -x0);
    p.ang = r.angle;
    p.v = G.stats.launchSpeed * G.launchT;
    spawnPuff(p, 0.04);
    if (G.launchT >= 1) {
      G.plane = W.createPlane(G.stats);
      G.mode = 'fly';
      G.acc = 0;
    }
  }

  function updateFly(dt) {
    G.acc += dt * TIME_SCALE;
    const p = G.plane;
    while (G.acc >= STEP) {
      G.acc -= STEP;
      W.stepPlane(p, G.holding, G.stats, G.level, STEP);
      const td = W.checkTouchdown(p, G.level);
      if (td) {
        touchdown(td);
        return;
      }
    }
    if (p.thrusting) spawnPuff(p, 0.05);
    // Small celebrations while flying
    const best = bestDist();
    if (!G.passed.best && best > 50 && p.x > best) {
      G.passed.best = true;
      UI.toast('New record!', 1600);
      W.Audio.coin();
      sparkles(p, 12);
    }
    if (!G.passed.finish && p.x >= G.level.finishDistance) {
      G.passed.finish = true;
      UI.toast(G.level.finishName + ' reached!', 2600);
      W.Audio.record();
      sparkles(p, 24);
    }
    UI.hud(p, G.level, bestDist());
    UI.hint(p.time < (S.data.flights < 3 ? 6 : 2.5));
    W.Audio.flight(true, p.v, p.thrusting);
  }

  function touchdown(td) {
    const p = G.plane;
    p.y = td.ground;
    G.touch = td;
    UI.hud(p, G.level, bestDist());
    if (td.kind === 'finish') {
      G.mode = 'landing';
      p.ang = 0;
      W.Audio.thud();
      dust(p, 14);
    } else {
      G.mode = 'ended';
      G.endTimer = 1.5;
      W.Audio.stopFlight();
      if (td.kind === 'sea') {
        W.Audio.splash();
        splash(p);
      } else {
        W.Audio.thud();
        dust(p, 18);
      }
    }
  }

  function updateLanding(dt) {
    const p = G.plane;
    const f = G.level.finishDistance;
    p.v = Math.max(0, p.v - 30 * dt);
    p.x = Math.min(f + 290, p.x + p.v * dt);
    p.ang *= 0.9;
    if (Math.random() < 0.4) dust(p, 1);
    W.Audio.flight(true, p.v, false);
    UI.hud(p, G.level, bestDist());
    if (p.v <= 0 || p.x >= f + 290) {
      G.mode = 'ended';
      G.endTimer = 0.9;
      W.Audio.stopFlight();
    }
  }

  function updateEnded(dt) {
    const p = G.plane;
    if (G.touch && G.touch.kind === 'sea') {
      p.y += (-1.2 - p.y) * Math.min(1, dt * 3);
      p.ang += (0.15 - p.ang) * Math.min(1, dt * 4);
    }
    G.endTimer -= dt;
    if (G.endTimer <= 0 && G.mode === 'ended') {
      G.mode = 'results';
      finishFlight();
    }
  }

  function finishFlight() {
    const d = S.data;
    const lvl = G.level;
    const p = G.plane;
    const dist = Math.max(0, Math.round(p.x));
    const oldBest = bestDist();
    const coins = W.coinsFor(dist, G.stats, lvl);
    const record = dist > oldBest;
    const reached = dist >= lvl.finishDistance;
    const firstWin = reached && !d.completed[lvl.id];

    d.coins += coins;
    d.flights += 1;
    if (record) d.best[lvl.id] = dist;
    if (reached) d.completed[lvl.id] = true;
    S.save();

    UI.hide('hud');
    UI.hideToast();
    G.resultsShownAt = performance.now();
    G.lastCoins = coins;

    if (firstWin) {
      W.Audio.fanfare();
      startConfetti();
      UI.showCelebrate(lvl, coins);
      return;
    }
    if (record) W.Audio.record();

    let title = 'Splash!';
    if (G.touch.kind === 'start') title = 'Bonk!';
    if (reached) title = 'Island reached!';
    let note = '';
    const left = lvl.finishDistance - dist;
    const cheapest = Math.min(...W.UPGRADES.map((u) => W.upgradePrice(u.id, d.upgrades[u.id])));
    if (!reached && dist < oldBest * 0.6 && d.flights > 2) note = 'Tip: fly in smooth waves. Do not climb too steeply.';
    else if (cheapest <= d.coins) note = 'You can buy an upgrade!';
    else if (!reached) note = UI.formatNum(left) + ' m to ' + lvl.finishName;
    else note = 'Free flight. Fly for fun and coins!';

    UI.showResults({
      title,
      distance: dist,
      best: Math.max(dist, oldBest),
      coins,
      record,
      note,
    });
  }

  function continueAfterResults() {
    const fromEl = UI.isOpen('celebrate') ? document.getElementById('celCoins') : document.getElementById('resCoins');
    UI.hide('results');
    UI.hide('celebrate');
    G.mode = 'hub';
    UI.show('hub');
    UI.show('topbar');
    UI.refreshHub(G.level);
    resetPlaneOnRamp();
    UI.flyCoins(fromEl, Math.ceil((G.lastCoins || 0) / 20), () => UI.setCoins(S.data.coins, true));
  }

  /* ---------- particles ---------- */

  function spawnPuff(p, every) {
    G.puffTimer -= 1 / 60;
    if (G.puffTimer > 0) return;
    G.puffTimer = every;
    const back = 4.5;
    G.particles.push({
      x: p.x - Math.cos(p.ang) * back,
      y: p.y - Math.sin(p.ang) * back + (G.mode === 'launch' ? PLANE_LIFT : 0),
      vx: -2 + Math.random() * 2,
      vy: Math.random() * 1.5,
      life: 0.7,
      max: 0.7,
      size: 1.2 + Math.random() * 0.8,
      grow: 1.5,
      color: '#ffffff',
      alpha: 0.8,
      behind: true,
    });
  }

  function splash(p) {
    for (let i = 0; i < 45; i++) {
      const life = 0.7 + Math.random() * 0.8;
      G.particles.push({
        x: p.x + (Math.random() - 0.5) * 3,
        y: 0.2,
        vx: (Math.random() - 0.3) * 12 + p.v * 0.15,
        vy: 6 + Math.random() * 16,
        g: 28,
        life,
        max: life,
        size: 0.8 + Math.random() * 1.4,
        color: Math.random() < 0.5 ? '#ffffff' : '#bdeeff',
      });
    }
    for (let i = 0; i < 8; i++) {
      G.particles.push({
        x: p.x + (Math.random() - 0.5) * 8,
        y: 0.3,
        vx: (Math.random() - 0.5) * 4,
        vy: 0.5,
        life: 1.2,
        max: 1.2,
        size: 1.5,
        grow: 2,
        color: '#ffffff',
        alpha: 0.7,
        behind: true,
      });
    }
  }

  function sparkles(p, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 4 + Math.random() * 8;
      G.particles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * sp + p.v * Math.cos(p.ang) * 0.8,
        vy: Math.sin(a) * sp + p.v * Math.sin(p.ang) * 0.8,
        life: 0.9,
        max: 0.9,
        size: 1.2 + Math.random(),
        type: 'spark',
        color: Math.random() < 0.5 ? '#ffd43b' : '#ffffff',
      });
    }
  }

  function dust(p, n) {
    for (let i = 0; i < n; i++) {
      G.particles.push({
        x: p.x + (Math.random() - 0.5) * 3,
        y: p.y + 0.3,
        vx: (Math.random() - 0.5) * 6,
        vy: 1 + Math.random() * 4,
        g: 6,
        life: 0.8,
        max: 0.8,
        size: 1 + Math.random(),
        grow: 1,
        color: '#f3d9a0',
      });
    }
  }

  function updateParticles(dt) {
    const list = G.particles;
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.life -= dt;
      if (q.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.g) q.vy -= q.g * dt;
    }
    const { w, h } = R.size();
    const cf = G.confetti;
    for (let i = cf.length - 1; i >= 0; i--) {
      const c = cf[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.flip += dt * 6;
      c.vx += Math.sin(G.time * 2 + i) * 20 * dt;
      if (c.y > h + 20) c.life -= dt * 4;
      if (c.y > h + 40 || c.life <= 0) cf.splice(i, 1);
    }
    if (UI.isOpen('celebrate') && cf.length < 120 && Math.random() < 0.5) addConfetti(w, -20, 3);
  }

  function startConfetti() {
    const { w } = R.size();
    addConfetti(w, -10, 160);
  }

  function addConfetti(w, y, n) {
    const colors = ['#ff7b7b', '#ffc94d', '#5fb0ff', '#6fd68a', '#c08bff', '#ffffff'];
    for (let i = 0; i < n; i++) {
      G.confetti.push({
        x: Math.random() * w,
        y: y - Math.random() * 300,
        vx: (Math.random() - 0.5) * 80,
        vy: 90 + Math.random() * 160,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 8,
        flip: Math.random() * 6,
        size: 8 + Math.random() * 8,
        color: colors[(Math.random() * colors.length) | 0],
        life: 1,
      });
    }
  }

  /* ---------- camera ---------- */

  function cameraTarget() {
    const { w, h } = R.size();
    const p = G.plane;
    if (G.mode === 'menu' || G.mode === 'hub') {
      const scale = Math.min(h / 55, w / 100);
      return { x: -28 - w / 2 / scale, y: -(h * 0.5) / scale + (G.mode === 'menu' ? 4 : 0), scale };
    }
    const vh = clamp(p.y * 1.7 + 45, 70, 1200);
    const scale = Math.min(h / vh, w / (vh * 1.6));
    const viewH = h / scale;
    const viewW = w / scale;
    let bottom = -6 - Math.max(0, viewH - vh) * 0.5;
    if (p.y > bottom + viewH * 0.72) bottom = p.y - viewH * 0.72;
    return { x: p.x - viewW * 0.3, y: bottom, scale };
  }

  function updateCamera(dt) {
    const tg = cameraTarget();
    const c = G.cam;
    const k = Math.min(1, dt * (G.mode === 'fly' || G.mode === 'landing' ? 3 : 4));
    // Lerp scale, then keep the target point stable
    c.scale += (tg.scale - c.scale) * k;
    const { w } = R.size();
    const tx = G.mode === 'fly' || G.mode === 'landing' ? G.plane.x - (w / c.scale) * 0.3 : tg.x;
    c.x += (tx - c.x) * Math.min(1, dt * (G.mode === 'fly' ? 12 : 4));
    c.y += (tg.y - c.y) * k;
  }

  function snapCamera() {
    const tg = cameraTarget();
    G.cam.x = tg.x;
    G.cam.y = tg.y;
    G.cam.scale = tg.scale;
  }

  /* ---------- main loop ---------- */

  let last = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    G.time += dt;

    switch (G.mode) {
      case 'launch':
        updateLaunch(dt);
        UI.hud(G.plane, G.level, bestDist());
        break;
      case 'fly':
        updateFly(dt);
        break;
      case 'landing':
        updateLanding(dt);
        break;
      case 'ended':
        updateEnded(dt);
        break;
      case 'hub':
      case 'menu':
        G.plane.y = W.RAMP.startY + 4 * Math.sin(W.RAMP.angle);
        break;
    }
    updateParticles(dt);
    updateCamera(dt);

    const onRamp = G.mode === 'hub' || G.mode === 'menu' || G.mode === 'launch';
    R.draw({
      level: G.level,
      cam: G.cam,
      time: G.time,
      plane: G.plane,
      showPlane: true,
      planeLift: onRamp ? PLANE_LIFT : G.mode === 'landing' || (G.mode === 'ended' && G.touch && G.touch.kind !== 'sea') ? PLANE_LIFT * 0.8 : 0,
      propSpeed: onRamp && G.mode !== 'launch' ? 0.15 : G.mode === 'ended' ? 0 : 1,
      tier: W.planeTier(S.data.upgrades.plane),
      particles: G.particles,
      confetti: G.confetti,
      best: bestDist(),
      completed: !!S.data.completed[G.level.id],
    });
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
