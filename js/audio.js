/*
 * All sounds are made with the Web Audio API. No sound files.
 * Sound starts muted. The AudioContext is made on the first user action.
 */
(function () {
  const W = (globalThis.WingIt = globalThis.WingIt || {});

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let engine = null; // { osc, osc2, filter, gain }
  let wind = null; // { src, filter, gain }

  function ensure() {
    if (ctx) return true;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = W.Save.data.muted ? 0 : 0.6;
    master.connect(ctx.destination);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function ok() {
    if (W.Save.data.muted) return false;
    if (!ensure()) return false;
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function tone(freq, start, dur, type, vol, slideTo) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(master);
    o.start(start);
    o.stop(start + dur + 0.05);
  }

  function noise(start, dur, type, freq, vol, freqTo) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, start);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(master);
    src.start(start, Math.random());
    src.stop(start + dur + 0.05);
  }

  W.Audio = {
    unlock() {
      if (!W.Save.data.muted) ok();
    },
    setMuted(m) {
      W.Save.data.muted = m;
      W.Save.save();
      if (!m) ensure();
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.05);
      }
    },
    click() {
      if (!ok()) return;
      tone(660, ctx.currentTime, 0.08, 'sine', 0.15, 880);
    },
    buy() {
      if (!ok()) return;
      const t = ctx.currentTime;
      [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.06, 0.18, 'triangle', 0.18));
    },
    denied() {
      if (!ok()) return;
      tone(220, ctx.currentTime, 0.15, 'square', 0.06, 160);
    },
    coin() {
      if (!ok()) return;
      const t = ctx.currentTime;
      tone(1319, t, 0.09, 'sine', 0.12);
      tone(1760, t + 0.07, 0.16, 'sine', 0.12);
    },
    launch() {
      if (!ok()) return;
      noise(ctx.currentTime, 0.9, 'bandpass', 400, 0.35, 2400);
    },
    splash() {
      if (!ok()) return;
      const t = ctx.currentTime;
      noise(t, 0.7, 'lowpass', 2500, 0.6, 300);
      noise(t + 0.05, 0.4, 'highpass', 3000, 0.15);
      tone(180, t, 0.25, 'sine', 0.2, 60);
    },
    thud() {
      if (!ok()) return;
      noise(ctx.currentTime, 0.4, 'lowpass', 600, 0.5, 150);
    },
    record() {
      if (!ok()) return;
      const t = ctx.currentTime;
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.09, 0.25, 'triangle', 0.16));
    },
    fanfare() {
      if (!ok()) return;
      const t = ctx.currentTime;
      const notes = [523, 523, 659, 784, 659, 784, 1047];
      const times = [0, 0.15, 0.3, 0.45, 0.7, 0.85, 1.05];
      notes.forEach((f, i) => {
        tone(f, t + times[i], 0.35, 'triangle', 0.2);
        tone(f / 2, t + times[i], 0.35, 'sine', 0.1);
      });
    },
    /* Continuous engine and wind sounds during flight. */
    flight(on, speed, thrusting) {
      if (!on || W.Save.data.muted) {
        if (engine) this.stopFlight();
        return;
      }
      if (!ok()) return;
      if (!engine) {
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc2.type = 'square';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 500;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain).connect(master);
        osc.start();
        osc2.start();
        engine = { osc, osc2, filter, gain };

        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const wf = ctx.createBiquadFilter();
        wf.type = 'bandpass';
        wf.Q.value = 0.8;
        const wg = ctx.createGain();
        wg.gain.value = 0;
        src.connect(wf).connect(wg).connect(master);
        src.start();
        wind = { src, filter: wf, gain: wg };
      }
      const t = ctx.currentTime;
      const f = 70 + speed * 1.2;
      engine.osc.frequency.setTargetAtTime(f, t, 0.05);
      engine.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      engine.gain.gain.setTargetAtTime(thrusting ? 0.07 : 0, t, 0.15);
      wind.filter.frequency.setTargetAtTime(300 + speed * 12, t, 0.1);
      wind.gain.gain.setTargetAtTime(Math.min(0.18, 0.02 + speed * 0.0016), t, 0.1);
    },
    stopFlight() {
      if (!engine) return;
      const t = ctx.currentTime;
      engine.gain.gain.setTargetAtTime(0, t, 0.05);
      wind.gain.gain.setTargetAtTime(0, t, 0.1);
      const e = engine;
      const w = wind;
      setTimeout(() => {
        try {
          e.osc.stop();
          e.osc2.stop();
          w.src.stop();
        } catch (err) {
          /* already stopped */
        }
      }, 400);
      engine = null;
      wind = null;
    },
  };
})();
