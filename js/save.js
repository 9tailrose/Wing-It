/*
 * Save and load game progress with localStorage.
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});
  const KEY = 'wingit.v1';

  function fresh() {
    return {
      coins: 0,
      upgrades: { power: 0, plane: 0, income: 0 },
      best: {}, // best distance per level id
      completed: {}, // level id -> true
      flights: 0,
      muted: true, // sound starts OFF
      seenHelp: false,
      currentLevel: 'ocean',
    };
  }

  function load() {
    const data = fresh();
    try {
      const raw = globalThis.localStorage && localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        Object.assign(data, saved);
        data.upgrades = Object.assign(fresh().upgrades, saved.upgrades || {});
        data.best = saved.best || {};
        data.completed = saved.completed || {};
      }
    } catch (e) {
      /* broken save: start fresh */
    }
    return data;
  }

  W.Save = {
    data: load(),
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.data));
      } catch (e) {
        /* storage may be blocked; the game still works */
      }
    },
    reset() {
      const muted = this.data.muted;
      this.data = fresh();
      this.data.muted = muted;
      this.data.seenHelp = true;
      this.save();
    },
  };
})();
