/*
 * HTML screens: menu, hub with upgrade cards, HUD, results, celebration,
 * settings and help.
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});
  const $ = (id) => document.getElementById(id);
  const UI = (W.UI = {});

  const SOUND_ON =
    '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const SOUND_OFF =
    '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

  const cardEls = {};
  let coinShown = 0;

  UI.init = function (handlers) {
    UI.h = handlers;
    buildCards();
    buildLevels();

    $('btnPlay').onclick = () => {
      W.Audio.click();
      handlers.play();
    };
    $('btnFly').onclick = () => handlers.fly();
    $('btnContinue').onclick = () => {
      W.Audio.click();
      handlers.continueAfterResults();
    };
    $('btnKeepFlying').onclick = () => {
      W.Audio.click();
      handlers.continueAfterResults();
    };
    $('btnLevels').onclick = () => {
      W.Audio.click();
      handlers.toMenu();
    };
    $('btnSound').onclick = () => toggleSound();
    $('setSound').onclick = () => toggleSound();
    $('btnSettings').onclick = () => {
      W.Audio.click();
      $('resetConfirm').classList.add('hidden');
      UI.show('settings');
    };
    $('setClose').onclick = () => {
      W.Audio.click();
      UI.hide('settings');
    };
    $('setHelp').onclick = () => {
      W.Audio.click();
      UI.hide('settings');
      UI.show('help');
    };
    $('helpClose').onclick = () => {
      W.Audio.click();
      UI.hide('help');
      W.Save.data.seenHelp = true;
      W.Save.save();
    };
    $('setReset').onclick = () => {
      W.Audio.click();
      $('resetConfirm').classList.remove('hidden');
    };
    $('resetNo').onclick = () => {
      W.Audio.click();
      $('resetConfirm').classList.add('hidden');
    };
    $('resetYes').onclick = () => {
      W.Save.reset();
      $('resetConfirm').classList.add('hidden');
      UI.hide('settings');
      handlers.afterReset();
    };

    // Stop clicks on UI from also counting as "hold" on the canvas
    for (const id of ['topbar', 'hub', 'menu', 'results', 'celebrate', 'settings', 'help']) {
      $(id).addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    UI.refreshSound();
  };

  UI.show = (id) => $(id).classList.remove('hidden');
  UI.hide = (id) => $(id).classList.add('hidden');
  UI.isOpen = (id) => !$(id).classList.contains('hidden');

  function toggleSound() {
    W.Audio.setMuted(!W.Save.data.muted);
    UI.refreshSound();
    W.Audio.click();
  }

  UI.refreshSound = function () {
    const m = W.Save.data.muted;
    $('btnSound').innerHTML = m ? SOUND_OFF : SOUND_ON;
    $('setSound').textContent = 'Sound: ' + (m ? 'OFF' : 'ON');
  };

  /* ---------- level picker ---------- */

  function buildLevels() {
    const list = $('levelList');
    list.innerHTML = '';
    for (const lv of W.LEVELS) {
      const b = document.createElement('button');
      b.className = 'level-card bouncy';
      b.dataset.id = lv.id;
      b.innerHTML =
        '<span class="ico">' + lv.icon + '</span>' + lv.name + '<small>' + lv.subtitle + '</small>';
      if (lv.comingSoon) {
        b.classList.add('locked');
        b.innerHTML += '<span class="lock">SOON</span>';
      } else if (W.Save.data.completed[lv.id]) {
        b.innerHTML += '<span class="done">✓</span>';
      }
      b.onclick = () => {
        if (lv.comingSoon) {
          W.Audio.denied();
          return;
        }
        W.Audio.click();
        W.Save.data.currentLevel = lv.id;
        W.Save.save();
        buildLevels();
      };
      if (lv.id === W.Save.data.currentLevel) b.classList.add('selected');
      list.appendChild(b);
    }
  }
  UI.buildLevels = buildLevels;

  /* ---------- upgrade cards ---------- */

  function buildCards() {
    const wrap = $('cards');
    wrap.innerHTML = '';
    for (const u of W.UPGRADES) {
      const card = document.createElement('div');
      card.className = 'card ' + u.color;
      card.innerHTML =
        '<div class="card-head"><div class="card-title">' +
        u.title +
        '</div><div class="card-level">0</div></div>' +
        '<div class="card-pic"><canvas width="240" height="166"></canvas></div>' +
        '<div class="card-desc"></div>' +
        '<div class="squares">' +
        '<i></i>'.repeat(u.max) +
        '</div>' +
        '<button class="price-btn"><span class="coin"></span><span class="price">0</span></button>';
      wrap.appendChild(card);
      const els = {
        card,
        level: card.querySelector('.card-level'),
        canvas: card.querySelector('canvas'),
        desc: card.querySelector('.card-desc'),
        squares: card.querySelectorAll('.squares i'),
        btn: card.querySelector('.price-btn'),
        price: card.querySelector('.price'),
        coinIcon: card.querySelector('.price-btn .coin'),
      };
      els.btn.onclick = () => UI.h.buy(u.id);
      cardEls[u.id] = els;
    }
  }

  UI.refreshCards = function (popId) {
    const d = W.Save.data;
    for (const u of W.UPGRADES) {
      const els = cardEls[u.id];
      const lv = d.upgrades[u.id];
      els.level.textContent = lv;
      els.desc.textContent = u.describe(lv);
      els.squares.forEach((sq, i) => sq.classList.toggle('on', i < lv));
      const price = W.upgradePrice(u.id, lv);
      if (lv >= u.max) {
        els.btn.classList.add('max');
        els.btn.classList.remove('poor');
        els.price.textContent = 'MAX';
        els.coinIcon.style.display = 'none';
      } else {
        els.btn.classList.remove('max');
        els.coinIcon.style.display = '';
        els.price.textContent = formatNum(price);
        els.btn.classList.toggle('poor', price > d.coins);
      }
      const ctx = els.canvas.getContext('2d');
      W.Render.drawIcon(ctx, u.id, els.canvas.width, els.canvas.height, W.planeTier(d.upgrades.plane));
      if (popId === u.id) {
        els.card.classList.remove('pop-card');
        void els.card.offsetWidth;
        els.card.classList.add('pop-card');
      }
    }
  };

  UI.sparkleAt = function (el, n) {
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, n || 10);
  };

  function burst(x, y, n) {
    const box = $('sparkles');
    for (let i = 0; i < n; i++) {
      const s = document.createElement('div');
      s.className = 'twinkle';
      s.style.left = x - 5 + 'px';
      s.style.top = y - 5 + 'px';
      const a = Math.random() * Math.PI * 2;
      const dist = 20 + Math.random() * 30;
      s.style.setProperty('--dx', Math.cos(a) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(a) * dist + 'px');
      s.style.animationDelay = Math.random() * 0.15 + 's';
      box.appendChild(s);
      setTimeout(() => s.remove(), 1100);
    }
  }

  UI.cardButton = (id) => cardEls[id].btn;

  /* ---------- coins ---------- */

  UI.setCoins = function (value, animate) {
    const el = $('coinCount');
    if (!animate) {
      coinShown = value;
      el.textContent = formatNum(value);
      return;
    }
    const from = coinShown;
    const start = performance.now();
    const dur = 700;
    coinShown = value;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur);
      el.textContent = formatNum(Math.round(from + (value - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const pill = el.parentElement;
    pill.classList.remove('bump');
    void pill.offsetWidth;
    pill.classList.add('bump');
  };

  /* Coins fly from a point to the coin pill, with sparkles. */
  UI.flyCoins = function (fromEl, count, onDone) {
    const from = fromEl.getBoundingClientRect();
    const to = $('coinCount').parentElement.getBoundingClientRect();
    const box = $('sparkles');
    const n = Math.min(10, Math.max(3, count));
    for (let i = 0; i < n; i++) {
      const c = document.createElement('span');
      c.className = 'coin fly-coin';
      const x0 = from.left + from.width / 2 + (Math.random() - 0.5) * 60;
      const y0 = from.top + from.height / 2 + (Math.random() - 0.5) * 20;
      c.style.left = x0 + 'px';
      c.style.top = y0 + 'px';
      box.appendChild(c);
      setTimeout(() => {
        c.style.transform = 'translate(' + (to.left + 18 - x0) + 'px,' + (to.top + 12 - y0) + 'px) scale(0.7)';
        c.style.opacity = '0.2';
      }, 30 + i * 60);
      setTimeout(() => {
        c.remove();
        if (i % 3 === 0) W.Audio.coin();
        if (i === n - 1) {
          burst(to.left + 20, to.top + 20, 8);
          if (onDone) onDone();
        }
      }, 760 + i * 60);
    }
  };

  /* ---------- hub ---------- */

  UI.refreshHub = function (level) {
    const d = W.Save.data;
    const best = d.best[level.id] || 0;
    const f = level.finishDistance;
    $('hubLevelName').textContent = level.name + (d.completed[level.id] ? ' ✓' : '');
    const k = Math.min(1, best / f);
    $('tripFill').style.width = k * 100 + '%';
    $('tripBest').style.left = k * 100 + '%';
    $('tripText').textContent = d.completed[level.id]
      ? 'Completed! Best ' + formatNum(Math.round(best)) + ' m'
      : 'Best ' + formatNum(Math.round(best)) + ' m of ' + formatNum(f) + ' m to ' + level.finishName;
    UI.refreshCards();
  };

  /* ---------- HUD ---------- */

  UI.hud = function (p, level, best) {
    $('hudDist').textContent = formatNum(Math.max(0, Math.round(p.x)));
    $('hudHeight').textContent = Math.max(0, Math.round(p.y));
    $('hudSpeed').textContent = Math.round(p.v * 3.6);
    $('fuelFill').style.width = (p.fuelMax ? (p.fuel / p.fuelMax) * 100 : 0) + '%';
    const f = level.finishDistance;
    $('hpPlane').style.left = Math.min(100, Math.max(0, (p.x / f) * 100)) + '%';
    $('hpBest').style.left = Math.min(100, (best / f) * 100) + '%';
    $('hpBest').style.display = best > 0 ? '' : 'none';
    $('hudStall').classList.toggle('hidden', !(p.stalled && p.y > 8));
  };

  UI.toast = function (text, ms) {
    const el = $('hudToast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(UI._toastT);
    UI._toastT = setTimeout(() => el.classList.add('hidden'), ms || 2200);
  };
  UI.hideToast = function () {
    clearTimeout(UI._toastT);
    $('hudToast').classList.add('hidden');
  };

  UI.hint = function (visible) {
    $('hudHint').style.opacity = visible ? '1' : '0';
  };

  /* ---------- results ---------- */

  UI.showResults = function (r) {
    $('resTitle').textContent = r.title;
    $('resDist').textContent = formatNum(r.distance) + ' m';
    $('resBest').textContent = formatNum(r.best) + ' m';
    $('resRecord').classList.toggle('hidden', !r.record);
    $('resNote').textContent = r.note || '';
    $('resCoins').textContent = '0';
    UI.show('results');
    // count up the coins
    const start = performance.now();
    const dur = 900;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur);
      $('resCoins').textContent = formatNum(Math.round(r.coins * k));
      if (k < 1) requestAnimationFrame(tick);
      else UI.sparkleAt($('resCoins'), 10);
    };
    requestAnimationFrame(tick);
  };

  UI.showCelebrate = function (level, coins) {
    $('celText').textContent = 'You reached ' + level.finishName + '!';
    $('celCoins').textContent = formatNum(coins);
    UI.show('celebrate');
  };

  function formatNum(n) {
    return Math.round(n).toLocaleString('en-US');
  }
  UI.formatNum = formatNum;
})();
