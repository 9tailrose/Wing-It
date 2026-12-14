/*
 * Simple glide physics.
 *
 * The plane always moves in the direction its nose points.
 * - Gravity slows the plane when it climbs and speeds it up when it dives.
 * - Air drag has two parts: one grows when the plane is fast,
 *   one grows when the plane is slow. So there is a "best" glide speed.
 * - Pulling the nose up quickly costs extra speed. Smooth waves are best.
 * - If the plane is too slow, it stalls and the nose drops.
 * - The engine pushes only while there is fuel.
 *
 * Units: meters, seconds. y = 0 is the sea surface. x = 0 is the ramp end.
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});

  const MAX_UP = 0.85; // rad (about 49 degrees)
  const MAX_DOWN = -0.95; // rad (about -54 degrees)
  const TURN_COST = 0.09; // speed lost when pulling up

  W.RAMP = { length: 40, angle: 0.3, startY: 4 };
  W.RAMP.endY = W.RAMP.startY + W.RAMP.length * Math.sin(W.RAMP.angle);

  W.createPlane = function (stats) {
    return {
      x: 0,
      y: W.RAMP.endY,
      v: stats.launchSpeed,
      ang: W.RAMP.angle,
      angVel: 0,
      fuel: stats.fuel,
      fuelMax: stats.fuel,
      maxY: W.RAMP.endY,
      maxV: stats.launchSpeed,
      time: 0,
      stalled: false,
      thrusting: false,
    };
  };

  /* Ground height (top of an island) at x, or 0 for open sea. */
  W.islandAt = function (x, level) {
    if (x >= -280 && x <= 30) return { kind: 'start', top: W.RAMP.startY };
    const f = level.finishDistance;
    if (x >= f && x <= f + 320) return { kind: 'finish', top: 5 };
    return null;
  };

  W.stepPlane = function (p, holding, s, level, dt) {
    const g = level.physics.gravity;
    const dragMul = level.physics.drag;

    // Smooth pitch control
    p.stalled = p.v < s.stallSpeed;
    let targetRate = holding ? s.turnUp : -s.turnDown;
    // Just after launch the nose holds steady for a moment, so the player can react.
    if (!holding && p.time < 0.7) targetRate = 0;
    if (p.stalled) {
      // Not enough speed: the wings lose grip and the nose falls.
      const k = Math.min(1, (s.stallSpeed - p.v) / 4);
      targetRate = targetRate * (1 - k) - 1.6 * k;
    }
    p.angVel += (targetRate - p.angVel) * Math.min(1, 9 * dt);
    p.ang += p.angVel * dt;
    if (p.ang > MAX_UP) {
      p.ang = MAX_UP;
      p.angVel = Math.min(p.angVel, 0);
    }
    if (p.ang < MAX_DOWN) {
      p.ang = MAX_DOWN;
      p.angVel = Math.max(p.angVel, 0);
    }

    // Forces along the flight path
    const v = Math.max(p.v, 4);
    let a = -g * Math.sin(p.ang);
    a -= dragMul * (s.dragA * v * v + s.dragB / (v * v));
    if (p.angVel > 0) a -= TURN_COST * v * p.angVel; // pulling up costs speed
    if (p.ang > 0.55) a -= (p.ang - 0.55) * 6; // very steep climbs are slow

    p.thrusting = p.fuel > 0;
    if (p.thrusting) {
      a += s.thrust;
      p.fuel = Math.max(0, p.fuel - dt);
    }

    p.v = Math.max(2, p.v + a * dt);
    p.x += p.v * Math.cos(p.ang) * dt;
    p.y += p.v * Math.sin(p.ang) * dt;
    p.time += dt;
    if (p.y > p.maxY) p.maxY = p.y;
    if (p.v > p.maxV) p.maxV = p.v;
  };

  /* Returns null while flying, or {kind:'sea'|'start'|'finish'} on touch down. */
  W.checkTouchdown = function (p, level) {
    const isl = W.islandAt(p.x, level);
    const ground = isl ? isl.top : 0;
    if (p.y <= ground) return { kind: isl ? isl.kind : 'sea', ground };
    return null;
  };

  W.coinsFor = function (distance, stats, level) {
    return Math.max(1, Math.round(Math.max(0, distance) * level.coinRate * stats.incomeMult));
  };
})();
