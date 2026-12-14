/*
 * All drawing. Everything is drawn with canvas code: no image files.
 *
 * World units are meters. y = 0 is the sea. The camera has:
 *   cam.x     = world x at the left edge of the screen
 *   cam.y     = world y at the bottom edge of the screen
 *   cam.scale = pixels per meter
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});
  const R = (W.Render = {});

  let canvas, ctx, dpr = 1, VW = 800, VH = 600;
  let cam = { x: -60, y: -6, scale: 10 };
  let t = 0;
  let theme = null;

  const PLANE_LEN = 9; // meters

  // Small deterministic random for decorations
  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  R.init = function (c) {
    canvas = c;
    ctx = c.getContext('2d');
    R.resize();
  };

  R.resize = function () {
    dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    VW = Math.max(1, globalThis.innerWidth);
    VH = Math.max(1, globalThis.innerHeight);
    canvas.width = Math.round(VW * dpr);
    canvas.height = Math.round(VH * dpr);
    canvas.style.width = VW + 'px';
    canvas.style.height = VH + 'px';
  };

  R.size = () => ({ w: VW, h: VH });

  const sx = (x) => (x - cam.x) * cam.scale;
  const sy = (y) => VH - (y - cam.y) * cam.scale;

  /* ---------- main frame ---------- */

  R.draw = function (st) {
    cam = st.cam;
    t = st.time;
    theme = st.level.theme;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawSky();
    drawClouds(0.08, 0, 0.55, 7);
    drawFarIslands(st.level);
    drawBirds();
    drawClouds(0.25, 1, 0.85, 5);
    drawSea();
    drawBuoys(st.level);
    drawBoats();
    drawStartIsland();
    drawFinishIsland(st.level, st.completed);
    drawMarkers(st);
    drawParticles(st.particles, true);
    if (st.plane && st.showPlane) drawPlaneInWorld(st);
    drawParticles(st.particles, false);
    drawConfetti(st.confetti);
  };

  /* ---------- sky and clouds ---------- */

  function drawSky() {
    // Sky gets a little deeper blue when the plane is very high
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, theme.skyTop);
    g.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);

    // Sun with a soft glow
    const sxp = VW * 0.82;
    const syp = VH * 0.16 + Math.min(40, cam.y * 0.05);
    const rg = ctx.createRadialGradient(sxp, syp, 10, sxp, syp, 140);
    rg.addColorStop(0, 'rgba(255,250,210,0.9)');
    rg.addColorStop(0.3, 'rgba(255,245,190,0.35)');
    rg.addColorStop(1, 'rgba(255,245,190,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(sxp - 150, syp - 150, 300, 300);
    ctx.fillStyle = theme.sun;
    circle(sxp, syp, 34);
  }

  function drawClouds(par, seed, alpha, count) {
    const TW = 1800;
    const TH = VH * 1.5;
    const offX = cam.x * 6 * par;
    const offY = cam.y * 4 * par;
    for (let i = 0; i < count; i++) {
      const h1 = hash(i * 7 + seed * 101);
      const h2 = hash(i * 13 + seed * 57);
      const h3 = hash(i * 29 + seed * 11);
      let x = (h1 * TW - offX) % TW;
      if (x < 0) x += TW;
      let y = (h2 * TH + offY) % TH;
      if (y < 0) y += TH;
      y -= VH * 0.25;
      const s = (0.6 + h3 * 0.8) * (seed ? 1.25 : 0.8) * Math.min(1.2, Math.max(0.7, VW / 900));
      for (let k = -1; k <= Math.ceil(VW / TW); k++) {
        drawCloud(x + k * TW - 150, y, s, alpha);
      }
    }
  }

  function drawCloud(x, y, s, alpha) {
    if (x < -300 || x > VW + 300 || y < -150 || y > VH + 100) return;
    const parts = [
      [0, 0, 34],
      [38, -14, 42],
      [82, 0, 32],
      [20, 12, 30],
      [60, 12, 30],
    ];
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = '#9cc7e6';
    ctx.beginPath();
    for (const p of parts) ctx.arc(x + p[0] * s, y + p[1] * s + 9 * s, p[2] * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = theme.cloud;
    ctx.beginPath();
    for (const p of parts) ctx.arc(x + p[0] * s, y + p[1] * s, p[2] * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBirds() {
    ctx.strokeStyle = 'rgba(80,110,140,0.6)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const TW = 2600;
    for (let i = 0; i < 4; i++) {
      let x = (hash(i * 31) * TW - cam.x * 2.2 + t * 18) % TW;
      if (x < 0) x += TW;
      const y = VH * (0.18 + hash(i * 17) * 0.3) + cam.y * 0.6;
      if (y > VH || x > VW + 20) continue;
      const flap = Math.sin(t * 6 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - flap);
      ctx.quadraticCurveTo(x - 4, y - 4, x, y);
      ctx.quadraticCurveTo(x + 4, y - 4, x + 9, y - flap);
      ctx.stroke();
    }
  }

  /* ---------- sea ---------- */

  function seaLineY() {
    return sy(0);
  }

  function drawFarIslands() {
    const horizon = seaLineY();
    if (horizon > VH + 40) return;
    const TW = 2200;
    const off = cam.x * 6 * 0.12;
    for (let i = 0; i < 4; i++) {
      let x = (hash(i * 9 + 3) * TW - off) % TW;
      if (x < 0) x += TW;
      const w = 120 + hash(i * 5) * 160;
      const h = 14 + hash(i * 3) * 20;
      for (let k = -1; k <= Math.ceil(VW / TW); k++) {
        const xx = x + k * TW - 100;
        if (xx + w < 0 || xx > VW) continue;
        ctx.fillStyle = theme.farIsland;
        ctx.beginPath();
        ctx.moveTo(xx, horizon + 2);
        ctx.bezierCurveTo(xx + w * 0.25, horizon - h, xx + w * 0.75, horizon - h, xx + w, horizon + 2);
        ctx.fill();
        // tiny palm
        ctx.strokeStyle = theme.farIsland;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xx + w * 0.45, horizon - h * 0.7);
        ctx.lineTo(xx + w * 0.47, horizon - h * 0.7 - 12);
        ctx.stroke();
        ctx.fillStyle = '#93cfc0';
        ctx.beginPath();
        ctx.ellipse(xx + w * 0.47, horizon - h * 0.7 - 13, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function waveY(wx, amp) {
    return Math.sin(wx * 0.09 + t * 1.8) * amp + Math.sin(wx * 0.23 - t * 1.2) * amp * 0.45;
  }

  function drawSea() {
    const top = seaLineY();
    if (top > VH + 10) return;
    const amp = clamp(cam.scale * 0.28, 1.2, 4.5);
    const g = ctx.createLinearGradient(0, top, 0, Math.max(top + 1, VH));
    g.addColorStop(0, theme.sea);
    g.addColorStop(1, theme.seaDeep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, VH);
    for (let px = 0; px <= VW + 8; px += 8) {
      const wx = cam.x + px / cam.scale;
      ctx.lineTo(px, top + waveY(wx, amp));
    }
    ctx.lineTo(VW, VH);
    ctx.closePath();
    ctx.fill();

    // foam line
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let px = 0; px <= VW + 8; px += 8) {
      const wx = cam.x + px / cam.scale;
      const y = top + waveY(wx, amp);
      if (px === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();

    // sparkles on the water
    const depth = VH - top;
    if (depth > 20) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      const step = 26;
      const first = Math.floor(cam.x / step);
      const last = first + Math.ceil(VW / cam.scale / step) + 1;
      for (let i = first; i <= last && i - first < 300; i++) {
        const h = hash(i);
        const yy = top + 10 + h * Math.min(depth - 10, 220);
        const xx = sx(i * step + hash(i + 7) * step);
        const len = 6 + hash(i + 3) * 10;
        const a = 0.5 + 0.5 * Math.sin(t * 2 + i);
        ctx.globalAlpha = a * 0.7;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx + len, yy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- islands ---------- */

  function islandShape(x0, x1, top) {
    const e = Math.min(40, (x1 - x0) * 0.18);
    ctx.beginPath();
    ctx.moveTo(sx(x0 - 12), sy(-4));
    ctx.bezierCurveTo(sx(x0), sy(top * 0.6), sx(x0 + e * 0.4), sy(top), sx(x0 + e), sy(top));
    ctx.lineTo(sx(x1 - e), sy(top));
    ctx.bezierCurveTo(sx(x1 - e * 0.4), sy(top), sx(x1), sy(top * 0.6), sx(x1 + 12), sy(-4));
    ctx.closePath();
  }

  function drawIsland(x0, x1, top) {
    if (sx(x1 + 20) < 0 || sx(x0 - 20) > VW) return false;
    // soft shadow in the water
    ctx.fillStyle = 'rgba(40,120,150,0.18)';
    ctx.beginPath();
    ctx.ellipse(sx((x0 + x1) / 2), sy(-0.5), ((x1 - x0) / 2 + 26) * cam.scale, 6 * cam.scale * 0.4 + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // wet sand
    ctx.fillStyle = theme.sandDark;
    islandShape(x0 - 3, x1 + 3, top);
    ctx.fill();
    // dry sand
    ctx.fillStyle = theme.sand;
    islandShape(x0, x1, top + 0.3);
    ctx.fill();
    // grass on top
    const gx0 = x0 + (x1 - x0) * 0.12;
    const gx1 = x1 - (x1 - x0) * 0.12;
    ctx.fillStyle = theme.grass;
    roundRectPath(sx(gx0), sy(top + 1.1), (gx1 - gx0) * cam.scale, Math.max(3, 1.4 * cam.scale), Math.max(2, 0.7 * cam.scale));
    ctx.fill();
    // foam ring
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx(x0 - 14), sy(0) + 1 + Math.sin(t * 2) * 1.5);
    ctx.lineTo(sx(x0 + 6), sy(0) + 1 + Math.sin(t * 2) * 1.5);
    ctx.moveTo(sx(x1 - 6), sy(0) + 1 + Math.cos(t * 2) * 1.5);
    ctx.lineTo(sx(x1 + 14), sy(0) + 1 + Math.cos(t * 2) * 1.5);
    ctx.stroke();
    return true;
  }

  function drawPalm(x, base, h, lean) {
    const s = cam.scale;
    const bx = sx(x);
    const by = sy(base);
    if (bx < -200 || bx > VW + 200) return;
    const tx = bx + lean * h * s;
    const ty = by - h * s;
    const sway = Math.sin(t * 1.3 + x) * 0.06;
    // trunk
    ctx.strokeStyle = '#b8895a';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, 0.7 * s);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + lean * h * s * 0.2, by - h * s * 0.6, tx, ty);
    ctx.stroke();
    // trunk rings
    ctx.strokeStyle = '#9c7048';
    ctx.lineWidth = Math.max(1, 0.15 * s);
    for (let i = 1; i < 6; i++) {
      const k = i / 6;
      const px = bx + (tx - bx) * k * k * 0.8 + lean * h * s * 0.2 * k;
      const py = by + (ty - by) * k;
      ctx.beginPath();
      ctx.moveTo(px - 0.35 * s, py);
      ctx.lineTo(px + 0.35 * s, py);
      ctx.stroke();
    }
    // leaves
    const L = h * s * 0.55;
    const angles = [-2.7, -2.1, -1.2, -0.5, 0.1];
    ctx.fillStyle = '#5cbf73';
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i] + sway;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 ? '#4fae66' : '#6ccf82';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(L * 0.5, -L * 0.28, L, L * 0.12);
      ctx.quadraticCurveTo(L * 0.5, L * 0.02, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    // coconuts
    ctx.fillStyle = '#8a5a33';
    circle(tx - 0.3 * s, ty + 0.4 * s, Math.max(1.5, 0.35 * s));
    circle(tx + 0.35 * s, ty + 0.5 * s, Math.max(1.5, 0.35 * s));
  }

  function drawHut(x, base, w) {
    const s = cam.scale;
    const bx = sx(x);
    const by = sy(base);
    ctx.fillStyle = '#e9b98a';
    roundRectPath(bx - (w / 2) * s, by - w * 0.6 * s, w * s, w * 0.6 * s, 0.4 * s);
    ctx.fill();
    ctx.fillStyle = '#c98f5a';
    roundRectPath(bx - w * 0.12 * s, by - w * 0.35 * s, w * 0.24 * s, w * 0.35 * s, 0.3 * s);
    ctx.fill();
    ctx.fillStyle = '#f2c96b';
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.7 * s, by - w * 0.55 * s);
    ctx.lineTo(bx, by - w * 1.05 * s);
    ctx.lineTo(bx + w * 0.7 * s, by - w * 0.55 * s);
    ctx.closePath();
    ctx.fill();
  }

  function drawStartIsland() {
    const top = W.RAMP.startY;
    if (!drawIsland(-280, 30, top)) return;
    drawHut(-235, top + 0.8, 9);
    drawPalm(-195, top + 0.8, 12, -0.15);
    drawPalm(-150, top + 0.8, 10, 0.12);
    drawPalm(-95, top + 0.8, 11, -0.08);
    drawRamp();
    // windsock
    const px = sx(-60);
    const py = sy(top + 0.8);
    ctx.strokeStyle = '#8b6b4a';
    ctx.lineWidth = Math.max(1.5, 0.25 * cam.scale);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - 6 * cam.scale);
    ctx.stroke();
    ctx.fillStyle = '#ff8a7a';
    ctx.beginPath();
    const wv = Math.sin(t * 4) * 0.3 * cam.scale;
    ctx.moveTo(px, py - 6 * cam.scale);
    ctx.lineTo(px + 3 * cam.scale, py - 5.6 * cam.scale + wv);
    ctx.lineTo(px + 3 * cam.scale, py - 5.0 * cam.scale + wv);
    ctx.lineTo(px, py - 4.8 * cam.scale);
    ctx.fill();
  }

  function drawRamp() {
    const r = W.RAMP;
    const x0 = -r.length * Math.cos(r.angle);
    const s = cam.scale;
    // supports
    ctx.strokeStyle = '#a77b52';
    ctx.lineWidth = Math.max(2, 0.6 * s);
    ctx.lineCap = 'round';
    for (let k = 0.35; k <= 1.01; k += 0.32) {
      const x = x0 + (0 - x0) * k;
      const y = r.startY + (r.endY - r.startY) * k;
      ctx.beginPath();
      ctx.moveTo(sx(x), sy(y - 0.4));
      ctx.lineTo(sx(x), sy(r.startY + 0.5));
      ctx.stroke();
    }
    // deck
    ctx.save();
    ctx.translate(sx(x0), sy(r.startY));
    ctx.rotate(-r.angle);
    const len = r.length * s;
    const th = Math.max(5, 1.2 * s);
    ctx.fillStyle = 'rgba(60,90,110,0.2)';
    roundRectPath(0, th * 0.4, len, th, th / 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    roundRectPath(0, -th / 2, len, th, th / 2);
    ctx.fill();
    // stripes
    ctx.save();
    roundRectPath(0, -th / 2, len, th, th / 2);
    ctx.clip();
    ctx.fillStyle = '#ff8a7a';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      const x = (i / 12) * len;
      ctx.moveTo(x, -th);
      ctx.lineTo(x + len / 24, -th);
      ctx.lineTo(x + len / 24 - th, th);
      ctx.lineTo(x - th, th);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawFinishIsland(level, completed) {
    const f = level.finishDistance;
    const top = 5;
    if (!drawIsland(f, f + 320, top)) return;
    drawPalm(f + 70, top + 0.8, 13, -0.12);
    drawPalm(f + 115, top + 0.8, 11, 0.1);
    drawPalm(f + 200, top + 0.8, 14, -0.05);
    drawHut(f + 160, top + 0.8, 10);
    drawLighthouse(f + 262, top + 0.8);
    drawFinishArch(f + 30, top + 0.8, completed);
  }

  function drawLighthouse(x, base) {
    const s = cam.scale;
    const bx = sx(x);
    const by = sy(base);
    const h = 26 * s;
    const w0 = 6 * s;
    const w1 = 4 * s;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bx - w0 / 2, by);
    ctx.lineTo(bx - w1 / 2, by - h);
    ctx.lineTo(bx + w1 / 2, by - h);
    ctx.lineTo(bx + w0 / 2, by);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#ff7b7b';
    for (let i = 0; i < 4; i++) ctx.fillRect(bx - w0, by - h * (0.12 + i * 0.25), w0 * 2, h * 0.12);
    ctx.restore();
    // lamp
    ctx.fillStyle = '#5b6b7c';
    roundRectPath(bx - w1 * 0.7, by - h - 4 * s, w1 * 1.4, 4 * s, 1 * s);
    ctx.fill();
    const glow = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.fillStyle = 'rgba(255,240,150,' + glow + ')';
    circle(bx, by - h - 2 * s, 1.6 * s);
    ctx.fillStyle = '#ff7b7b';
    ctx.beginPath();
    ctx.moveTo(bx - w1 * 0.8, by - h - 4 * s);
    ctx.lineTo(bx, by - h - 7 * s);
    ctx.lineTo(bx + w1 * 0.8, by - h - 4 * s);
    ctx.fill();
    // beam
    const a = Math.sin(t * 1.5) * 0.5;
    ctx.save();
    ctx.translate(bx, by - h - 2 * s);
    ctx.rotate(a + Math.PI);
    const lg = ctx.createLinearGradient(0, 0, 60 * s, 0);
    lg.addColorStop(0, 'rgba(255,245,170,0.45)');
    lg.addColorStop(1, 'rgba(255,245,170,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(60 * s, -8 * s);
    ctx.lineTo(60 * s, 8 * s);
    ctx.fill();
    ctx.restore();
  }

  function drawFinishArch(x, base, completed) {
    const s = cam.scale;
    const bx = sx(x);
    const by = sy(base);
    const h = 16 * s;
    const w = 18 * s;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(3, 1 * s);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by - h);
    ctx.moveTo(bx + w, by);
    ctx.lineTo(bx + w, by - h);
    ctx.stroke();
    // checkered banner
    const bh = 4 * s;
    const n = 8;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#2d3a4a' : '#ffffff';
        ctx.fillRect(bx + (i * w) / n, by - h - bh + (j * bh) / 2, w / n + 0.5, bh / 2 + 0.5);
      }
    }
    // flags on top
    for (const fx of [bx, bx + w]) {
      ctx.fillStyle = completed ? '#ffd43b' : '#ff7b7b';
      ctx.beginPath();
      const wave = Math.sin(t * 5 + fx) * s * 0.6;
      ctx.moveTo(fx, by - h - bh);
      ctx.lineTo(fx, by - h - bh - 5 * s);
      ctx.lineTo(fx + 4 * s, by - h - bh - 4 * s + wave);
      ctx.lineTo(fx, by - h - bh - 3 * s);
      ctx.fill();
    }
  }

  /* ---------- buoys, boats, markers ---------- */

  function drawBuoys(level) {
    const s = cam.scale;
    const step = s > 4 ? 100 : s > 1.2 ? 500 : 1000;
    const first = Math.max(1, Math.floor(cam.x / step));
    const last = Math.floor((cam.x + VW / s) / step) + 1;
    for (let i = first; i <= last; i++) {
      const x = i * step;
      if (x >= level.finishDistance - 20) break;
      const bx = sx(x);
      const by = sy(0) + waveY(x, clamp(s * 0.28, 1.2, 4.5)) * 0.8;
      const big = x % 500 === 0;
      const r = Math.max(big ? 6 : 4, (big ? 1.4 : 0.9) * s);
      ctx.fillStyle = 'rgba(40,110,140,0.25)';
      ctx.beginPath();
      ctx.ellipse(bx, by + 2, r * 1.3, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = big ? '#ff7b7b' : '#ffb27b';
      ctx.beginPath();
      ctx.arc(bx, by, r, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - r, by - r * 0.55, r * 2, r * 0.25);
      if (big) {
        ctx.font = '700 ' + Math.round(clamp(r * 1.6, 11, 18)) + 'px Nunito, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.strokeStyle = 'rgba(40,90,120,0.5)';
        ctx.lineWidth = 3;
        ctx.strokeText(x + ' m', bx, by - r - 6);
        ctx.fillText(x + ' m', bx, by - r - 6);
      }
    }
  }

  function drawBoats() {
    const spots = [420, 1350, 2280, 3150, 4150];
    for (let i = 0; i < spots.length; i++) {
      const x = spots[i];
      const bx = sx(x);
      if (bx < -100 || bx > VW + 100) continue;
      const s = cam.scale;
      const bob = Math.sin(t * 1.6 + i) * 0.4 * s;
      const by = sy(0) + bob;
      const L = 9 * s;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(t * 1.2 + i) * 0.05);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-L / 2, -0.4 * s);
      ctx.lineTo(L / 2, -0.4 * s);
      ctx.quadraticCurveTo(L * 0.4, 1.6 * s, -L * 0.35, 1.4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = i % 2 ? '#7ab8ff' : '#ff9e9e';
      ctx.fillRect(-L / 2, -0.4 * s, L, 0.45 * s);
      ctx.strokeStyle = '#8b6b4a';
      ctx.lineWidth = Math.max(1, 0.25 * s);
      ctx.beginPath();
      ctx.moveTo(0, -0.4 * s);
      ctx.lineTo(0, -9 * s);
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.moveTo(0.3 * s, -8.6 * s);
      ctx.quadraticCurveTo(4.5 * s, -4 * s, 3.8 * s, -1.2 * s);
      ctx.lineTo(0.3 * s, -1.2 * s);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawMarkers(st) {
    const best = st.best;
    if (best > 5) drawMarkerLine(best, 'BEST', '#ffc94d', '#8a6100');
    if (!st.completed) drawMarkerLine(st.level.finishDistance, 'FINISH', '#7fdc8c', '#1f6b2b');
  }

  function drawMarkerLine(x, label, color, dark) {
    const px = sx(x);
    if (px < -60 || px > VW + 60) return;
    const base = Math.min(VH, sy(0));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.lineDashOffset = -t * 20;
    ctx.beginPath();
    ctx.moveTo(px, base);
    ctx.lineTo(px, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // pole + flag on the water
    const fy = Math.min(base, VH - 20);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, fy);
    ctx.lineTo(px, fy - 46);
    ctx.stroke();
    ctx.fillStyle = color;
    roundRectPath(px + 2, fy - 46, 58, 22, 8);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.font = '800 12px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, px + 31, fy - 31);
    ctx.restore();
  }

  /* ---------- plane ---------- */

  function drawPlaneInWorld(st) {
    const p = st.plane;
    const size = clamp(PLANE_LEN * cam.scale, 46, 120);
    const px = sx(p.x);
    const py = sy(p.y) - (st.planeLift || 0) * cam.scale;
    // shadow on water / sand
    const ground = W.islandAt(p.x, st.level);
    const gy = ground ? ground.top : 0;
    const hgt = p.y - gy;
    if (hgt < 80) {
      const k = 1 - hgt / 80;
      ctx.fillStyle = 'rgba(30,70,100,' + 0.22 * k + ')';
      ctx.beginPath();
      ctx.ellipse(px, sy(gy) + 2, size * 0.45 * (0.5 + k * 0.5), size * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    R.drawPlane(ctx, px, py, size, p.ang, st.tier, t, st.propSpeed == null ? 1 : st.propSpeed);
  }

  const TIERS = [
    { body: '#f6a96b', belly: '#ffe0bd', wing: '#e8874a', tail: '#e8874a', stripe: null, chub: 34, nose: '#c9d3dc', wheels: true },
    { body: '#ff7b7b', belly: '#ffe3e3', wing: '#e85d5d', tail: '#e85d5d', stripe: '#ffffff', chub: 31, nose: '#ffd43b', wheels: true, star: '#ffffff' },
    { body: '#62b0ff', belly: '#e3f1ff', wing: '#3f8ee8', tail: '#3f8ee8', stripe: '#ffd43b', chub: 29, nose: '#ffffff', windows: true, star: '#ffd43b' },
    { body: '#ffffff', belly: '#e6fbff', wing: '#2ec4b6', tail: '#2ec4b6', stripe: '#ffc94d', stripe2: '#2ec4b6', chub: 27, nose: '#2ec4b6', windows: true, star: '#ffc94d', glow: true, fin: true },
  ];
  R.TIERS = TIERS;

  /* Draw the plane centered at (cx, cy). size = length in pixels. ang in radians (up = positive). */
  R.drawPlane = function (c, cx, cy, size, ang, tier, time, propSpeed) {
    const T = TIERS[clamp(tier | 0, 0, 3)];
    const h = T.chub / 2;
    const wingLen = 48 + tier * 8;
    c.save();
    c.translate(cx, cy);
    c.rotate(-ang);
    c.scale(size / 100, size / 100);
    c.lineJoin = 'round';

    // far wing (behind body)
    c.fillStyle = shade(T.wing, -18);
    c.beginPath();
    c.ellipse(4, -3, wingLen * 0.42, 4, -0.05, 0, Math.PI * 2);
    c.fill();

    // tail fin
    c.fillStyle = T.tail;
    c.beginPath();
    c.moveTo(-30, -h * 0.4);
    c.lineTo(-42, -h - 16);
    c.quadraticCurveTo(-46, -h - 20, -50, -h - 15);
    c.lineTo(-50, -2);
    c.closePath();
    c.fill();
    if (T.star) {
      c.fillStyle = T.star;
      star(c, -44, -h - 7, 4.5);
    }

    // body with soft shadow
    c.save();
    c.shadowColor = 'rgba(30,60,90,0.25)';
    c.shadowBlur = 10;
    c.shadowOffsetY = 5;
    bodyPath(c, h);
    c.fillStyle = T.body;
    c.fill();
    c.restore();

    c.save();
    bodyPath(c, h);
    c.clip();
    c.fillStyle = T.belly;
    c.fillRect(-60, h * 0.25, 120, h * 2);
    if (T.stripe) {
      c.fillStyle = T.stripe;
      c.fillRect(-60, -h * 0.15, 120, h * 0.3);
    }
    if (T.stripe2) {
      c.fillStyle = T.stripe2;
      c.fillRect(-60, h * 0.15, 120, h * 0.12);
    }
    // top shine
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.ellipse(0, -h * 0.65, 34, h * 0.22, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.strokeStyle = 'rgba(40,60,80,0.18)';
    c.lineWidth = 2;
    bodyPath(c, h);
    c.stroke();

    // windows
    if (T.windows) {
      c.fillStyle = '#bfe9ff';
      for (const wx of [-22, -12, -2]) {
        c.beginPath();
        c.arc(wx, -h * 0.35, 3, 0, Math.PI * 2);
        c.fill();
      }
    }

    // canopy
    c.fillStyle = '#bfe9ff';
    c.beginPath();
    c.ellipse(14, -h + 2, 13, 9, 0, Math.PI, 0);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath();
    c.ellipse(10, -h - 2, 4, 2, -0.4, 0, Math.PI * 2);
    c.fill();
    // pilot
    c.fillStyle = '#ffcf9e';
    c.beginPath();
    c.arc(16, -h - 1, 4.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5b4636';
    c.beginPath();
    c.arc(16, -h - 2.4, 4.4, Math.PI, 0);
    c.fill();

    // stabilizer
    c.fillStyle = shade(T.wing, -6);
    c.beginPath();
    c.ellipse(-43, -1, 11, 3.2, 0, 0, Math.PI * 2);
    c.fill();

    // wheels
    if (T.wheels) {
      c.strokeStyle = '#7a8796';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(10, h - 2);
      c.lineTo(12, h + 7);
      c.stroke();
      c.fillStyle = '#3d4a58';
      c.beginPath();
      c.arc(12, h + 8, 4.5, 0, Math.PI * 2);
      c.fill();
    }

    // near wing
    c.save();
    c.shadowColor = 'rgba(30,60,90,0.2)';
    c.shadowBlur = 6;
    c.shadowOffsetY = 3;
    c.fillStyle = T.wing;
    c.beginPath();
    c.ellipse(2, 4, wingLen / 2, 6, -0.06, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.ellipse(0, 2, wingLen * 0.4, 1.8, -0.06, 0, Math.PI * 2);
    c.fill();
    if (T.fin) {
      c.fillStyle = T.stripe;
      c.beginPath();
      c.ellipse(-wingLen / 2 + 6, 3, 5, 3, 0, 0, Math.PI * 2);
      c.fill();
    }

    // nose and propeller
    c.fillStyle = T.nose;
    c.beginPath();
    c.ellipse(48, 0, 6, h * 0.55, 0, 0, Math.PI * 2);
    c.fill();
    const spin = time * 40 * propSpeed;
    c.fillStyle = 'rgba(90,100,110,0.18)';
    c.beginPath();
    c.ellipse(54, 0, 3, h + 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5b6b7c';
    const bl = (h + 8) * Math.cos(spin);
    roundRectPath(52.5, -Math.abs(bl), 3, Math.abs(bl) * 2, 1.5, c);
    c.fill();
    c.fillStyle = '#e0e6ec';
    c.beginPath();
    c.arc(54, 0, 2.6, 0, Math.PI * 2);
    c.fill();

    if (T.glow) {
      c.fillStyle = 'rgba(255,220,120,' + (0.35 + 0.2 * Math.sin(time * 10)) + ')';
      c.beginPath();
      c.ellipse(-53, 0, 6, 3, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  };

  function bodyPath(c, h) {
    c.beginPath();
    c.moveTo(-50, -4);
    c.bezierCurveTo(-30, -h * 0.9, 10, -h * 1.05, 40, -h * 0.75);
    c.quadraticCurveTo(52, -h * 0.4, 52, 0);
    c.quadraticCurveTo(52, h * 0.6, 38, h * 0.85);
    c.bezierCurveTo(10, h * 1.05, -30, h * 0.6, -50, 2);
    c.quadraticCurveTo(-53, -1, -50, -4);
    c.closePath();
  }

  /* ---------- particles ---------- */

  function drawParticles(list, behind) {
    if (!list) return;
    for (const p of list) {
      if (!!p.behind !== behind) continue;
      const k = p.life / p.max;
      const px = sx(p.x);
      const py = sy(p.y);
      if (px < -50 || px > VW + 50 || py < -50 || py > VH + 50) continue;
      const r = Math.max(1, p.size * (p.grow ? 1 + (1 - k) * p.grow : 1) * Math.max(cam.scale, 3) * 0.3);
      ctx.globalAlpha = Math.max(0, Math.min(1, k * 1.5)) * (p.alpha || 1);
      ctx.fillStyle = p.color;
      if (p.type === 'spark') {
        star(ctx, px, py, r * 1.4);
      } else {
        circle(px, py, r);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawConfetti(list) {
    if (!list) return;
    for (const c of list) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, Math.cos(c.flip));
      ctx.fillStyle = c.color;
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- card icons ---------- */

  R.drawIcon = function (c, kind, w, h, tier) {
    c.clearRect(0, 0, w, h);
    if (kind === 'plane') {
      R.drawPlane(c, w / 2, h / 2 + 2, w * 0.82, 0.12, tier, 0.3, 0);
    } else if (kind === 'power') {
      // engine with a lightning bolt
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.34;
      c.fillStyle = 'rgba(160,40,40,0.18)';
      c.beginPath();
      c.ellipse(cx, cy + r * 0.95, r * 0.9, r * 0.2, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff9a8a';
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(cx, cy);
        c.rotate((i * Math.PI * 2) / 3 + 0.3);
        c.beginPath();
        c.ellipse(0, -r * 0.5, r * 0.18, r * 0.48, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.fillStyle = '#ffd43b';
      c.strokeStyle = '#e8a800';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx + r * 0.15, cy - r * 0.75);
      c.lineTo(cx - r * 0.35, cy + r * 0.1);
      c.lineTo(cx, cy + r * 0.1);
      c.lineTo(cx - r * 0.15, cy + r * 0.8);
      c.lineTo(cx + r * 0.4, cy - r * 0.15);
      c.lineTo(cx + r * 0.05, cy - r * 0.15);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (kind === 'income') {
      const cx = w / 2;
      const base = h * 0.78;
      const r = Math.min(w, h) * 0.26;
      c.fillStyle = 'rgba(150,110,0,0.18)';
      c.beginPath();
      c.ellipse(cx, base + 4, r * 1.3, r * 0.25, 0, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 4; i++) {
        const y = base - i * r * 0.32;
        c.fillStyle = '#e8a800';
        c.beginPath();
        c.ellipse(cx - r * 0.25, y, r, r * 0.35, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ffd43b';
        c.beginPath();
        c.ellipse(cx - r * 0.25, y - 3, r, r * 0.35, 0, 0, Math.PI * 2);
        c.fill();
      }
      R.drawCoin(c, cx + r * 0.6, h * 0.42, r * 0.75);
      c.fillStyle = '#ffffff';
      star(c, cx + r * 1.25, h * 0.2, r * 0.25);
    }
  };

  R.drawCoin = function (c, x, y, r) {
    c.fillStyle = '#e8a800';
    c.beginPath();
    c.arc(x, y + r * 0.1, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffd43b';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f5b800';
    c.lineWidth = Math.max(1, r * 0.15);
    c.beginPath();
    c.arc(x, y, r * 0.65, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.ellipse(x - r * 0.35, y - r * 0.35, r * 0.2, r * 0.12, -0.7, 0, Math.PI * 2);
    c.fill();
  };

  /* ---------- helpers ---------- */

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function star(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  }

  function roundRectPath(x, y, w, h, r, c) {
    c = c || ctx;
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = clamp((n >> 16) + amt, 0, 255);
    const g = clamp(((n >> 8) & 255) + amt, 0, 255);
    const b = clamp((n & 255) + amt, 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  R.clamp = clamp;
})();
