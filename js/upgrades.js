/*
 * Upgrade definitions and plane stats.
 * Each upgrade has a max level, a price formula and a description.
 * W.getStats(levels) turns upgrade levels into numbers for physics.js.
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});

  W.UPGRADES = [
    {
      id: 'power',
      title: 'Power',
      color: 'red',
      max: 10,
      base: 25,
      growth: 1.5,
      describe: (lv) => 'Launch + engine',
    },
    {
      id: 'plane',
      title: 'Plane',
      color: 'blue',
      max: 10,
      base: 35,
      growth: 1.5,
      describe: (lv) => 'Wings, body, fuel',
    },
    {
      id: 'income',
      title: 'Income',
      color: 'gold',
      max: 10,
      base: 30,
      growth: 1.55,
      describe: (lv) => 'x' + W.incomeMult(lv).toFixed(1) + ' coins',
    },
  ];

  W.getUpgrade = (id) => W.UPGRADES.find((u) => u.id === id);

  W.upgradePrice = function (id, level) {
    const u = W.getUpgrade(id);
    if (level >= u.max) return Infinity;
    const raw = u.base * Math.pow(u.growth, level);
    // Round to friendly numbers
    const step = raw < 100 ? 5 : raw < 1000 ? 10 : 50;
    return Math.round(raw / step) * step;
  };

  W.incomeMult = (lv) => 1 + 0.1 * lv;

  // Plane look tier: 0..3, changes at Plane level 0, 3, 6, 9.
  W.planeTier = (lv) => (lv >= 9 ? 3 : lv >= 6 ? 2 : lv >= 3 ? 1 : 0);

  W.getStats = function (up) {
    const p = up.power || 0;
    const q = up.plane || 0;
    return {
      launchSpeed: 24 + 2.4 * p, // m/s at the end of the ramp
      thrust: 5 + 1.3 * p, // m/s^2 from the engine
      fuel: 3 + 0.9 * q, // seconds of engine time
      dragA: 0.0026 * Math.pow(0.8, q), // parasite drag (fast flight)
      dragB: 300 * Math.pow(1.05, q), // induced drag (slow flight)
      stallSpeed: 11 - 0.3 * q,
      turnUp: 1.5, // rad/s when holding
      turnDown: 0.8, // rad/s when not holding
      incomeMult: W.incomeMult(up.income || 0),
    };
  };
})();
