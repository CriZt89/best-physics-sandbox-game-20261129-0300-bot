/* SKYFORGE YARD — code-generated sound effects.
 * One job: make every sound with the Web Audio API from oscillators and
 * filtered noise. No audio files, no network, nothing to load. */
'use strict';

const YardAudio = (function makeYardAudio() {
  let ctx = null;
  let enabled = true;
  let master = null;

  function ensureContext() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.5, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g); g.connect(master);
      o.start(); o.stop(c.currentTime + dur);
    } catch (e) { /* sound is decoration; never break the game */ }
  }

  function noiseBurst(dur, vol, cutoff) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = cutoff || 900;
      const g = c.createGain();
      g.gain.value = vol || 0.4;
      src.connect(f); f.connect(g); g.connect(master);
      src.start();
    } catch (e) { /* ignore */ }
  }

  return {
    unlock: function unlock() { ensureContext(); },
    setEnabled: function setEnabled(v) { enabled = !!v; },
    isEnabled: function isEnabled() { return enabled; },
    place: function place() { tone(520, 0.07, 'triangle', 0.35); },
    snap: function snap() { noiseBurst(0.12, 0.5, 1400); tone(180, 0.1, 'square', 0.25, 60); },
    thud: function thud(strength) { noiseBurst(0.09, Math.min(0.5, strength / 900), 500); },
    quake: function quake() { noiseBurst(0.7, 0.5, 300); tone(55, 0.7, 'sawtooth', 0.3, 38); },
    rocket: function rocket() { noiseBurst(0.35, 0.35, 2200); tone(220, 0.3, 'sawtooth', 0.2, 660); },
    win: function win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach(function (n, i) {
        setTimeout(function () { tone(n, 0.28, 'triangle', 0.5); }, i * 120);
      });
    },
    click: function click() { tone(880, 0.04, 'square', 0.18); }
  };
})();
