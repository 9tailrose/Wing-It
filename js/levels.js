/*
 * Level data for Wing It.
 *
 * To add a new level, add one object to WingIt.LEVELS.
 * - finishDistance: meters from the ramp to the finish island.
 * - physics: small changes to gravity and air drag for this level.
 * - theme: colors that render.js uses for sky, sea/ground, sand and clouds.
 * - decor: names of decoration sets that render.js knows how to draw.
 * - comingSoon: true shows the level as locked in the level picker.
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});

  W.LEVELS = [
    {
      id: 'ocean',
      name: 'Ocean',
      subtitle: 'Fly to Palm Haven',
      finishName: 'Palm Haven',
      finishDistance: 5000,
      coinRate: 0.1, // coins per meter, before the Income multiplier
      physics: { gravity: 9.8, drag: 1.0 },
      theme: {
        skyTop: '#8fd3ff',
        skyBottom: '#e6f7ff',
        sea: '#7fd6e8',
        seaDeep: '#4fb5d6',
        seaFoam: '#ffffff',
        sand: '#f6dfa4',
        sandDark: '#e8c67f',
        grass: '#8fd694',
        cloud: '#ffffff',
        farIsland: '#a8dcd0',
        sun: '#fff3b0',
      },
      decor: ['clouds', 'farIslands', 'palms', 'boats'],
      icon: '🌊',
    },
    {
      id: 'desert',
      name: 'Desert',
      subtitle: 'Coming soon',
      finishDistance: 9000,
      coinRate: 0.12,
      physics: { gravity: 9.8, drag: 1.1 },
      theme: {},
      decor: [],
      icon: '🏜️',
      comingSoon: true,
    },
    {
      id: 'space',
      name: 'Space',
      subtitle: 'Coming soon',
      finishDistance: 20000,
      coinRate: 0.15,
      physics: { gravity: 4.0, drag: 0.5 },
      theme: {},
      decor: [],
      icon: '🚀',
      comingSoon: true,
    },
  ];

  W.getLevel = function (id) {
    return W.LEVELS.find((l) => l.id === id) || W.LEVELS[0];
  };
})();
