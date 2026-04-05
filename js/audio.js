(function () {
  'use strict';
  const RC = window.RC;

  let ctx = null;
  let masterGain = null;
  let ambientNode = null;
  let musicEl = null;
  let initialized = false;
  let muted = false;

  function getCtx() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.5;
        masterGain.connect(ctx.destination);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function playTone(freq, dur, type, vol, attack, decay) {
    const c = getCtx();
    if (!c || muted) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime((vol || 0.15) * masterGain.gain.value, c.currentTime + (attack || 0.01));
    g.gain.linearRampToValueAtTime(0, c.currentTime + (dur || 0.1) - (decay || 0.01));
    osc.connect(g);
    g.connect(c.destination);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + (dur || 0.1));
  }

  function playNoise(dur, vol, filterFreq) {
    const c = getCtx();
    if (!c || muted) return;
    const bufSize = c.sampleRate * dur;
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.setValueAtTime((vol || 0.1) * masterGain.gain.value, c.currentTime);
    g.gain.linearRampToValueAtTime(0, c.currentTime + dur);
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq || 2000;
    src.connect(filt);
    filt.connect(g);
    g.connect(c.destination);
    src.start(); src.stop(c.currentTime + dur);
  }

  const Audio = {
    init() {
      if (initialized) return;
      initialized = true;
      getCtx();
    },

    setVolume(v) {
      if (masterGain) masterGain.gain.value = RC.Utils.clamp(v, 0, 1);
    },

    toggleMute() {
      muted = !muted;
      if (musicEl) musicEl.muted = muted;
      if (ambientNode) ambientNode.gain.gain.value = muted ? 0 : 0.06;
      return muted;
    },

    get muted() { return muted; },

    footstep() { playNoise(0.06, 0.06, 800); },
    sprint() { playNoise(0.08, 0.1, 1200); },
    flashlightOn() { playTone(3200, 0.05, 'square', 0.08); },
    flashlightOff() { playTone(1800, 0.04, 'square', 0.06); },

    pickup() {
      playTone(600, 0.08, 'sine', 0.12, 0.01, 0.02);
      setTimeout(() => playTone(900, 0.1, 'sine', 0.1, 0.01, 0.03), 80);
    },
    pickupKey() {
      playTone(800, 0.1, 'sine', 0.15, 0.01, 0.02);
      setTimeout(() => playTone(1200, 0.15, 'sine', 0.12, 0.01, 0.05), 100);
      setTimeout(() => playTone(1600, 0.12, 'sine', 0.1, 0.01, 0.04), 200);
    },

    doorOpen() {
      playNoise(0.2, 0.12, 500);
      playTone(200, 0.15, 'sawtooth', 0.05);
    },
    doorLocked() {
      playTone(150, 0.1, 'square', 0.1);
      setTimeout(() => playTone(120, 0.1, 'square', 0.1), 120);
    },

    hurt() {
      playNoise(0.15, 0.2, 3000);
      playTone(100, 0.2, 'sawtooth', 0.12);
    },

    enemyAlert() {
      playTone(300, 0.15, 'sawtooth', 0.12, 0.01, 0.05);
      setTimeout(() => playTone(500, 0.2, 'sawtooth', 0.1, 0.01, 0.08), 150);
    },

    enemyChase() {
      playTone(200, 0.3, 'sawtooth', 0.08, 0.05, 0.1);
    },

    steamHiss() { playNoise(0.4, 0.08, 1500); },

    electricSpark() {
      playTone(2000 + Math.random() * 2000, 0.05, 'square', 0.06);
      playNoise(0.08, 0.07, 5000);
    },

    terminalUse() {
      playTone(500, 0.08, 'square', 0.06);
      setTimeout(() => playTone(700, 0.08, 'square', 0.06), 100);
      setTimeout(() => playTone(1000, 0.12, 'square', 0.08), 200);
    },

    success() {
      [400, 500, 600, 800].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.2, 'sine', 0.12, 0.01, 0.06), i * 150);
      });
    },

    death() {
      playTone(300, 0.3, 'sawtooth', 0.15, 0.01, 0.1);
      setTimeout(() => playTone(200, 0.4, 'sawtooth', 0.12, 0.01, 0.15), 300);
      setTimeout(() => playTone(100, 0.6, 'sawtooth', 0.1, 0.05, 0.3), 600);
    },

    startAmbient() {
      const c = getCtx();
      if (!c || ambientNode) return;
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 48;
      const osc2 = c.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 51;
      const g = c.createGain();
      g.gain.value = muted ? 0 : 0.06;
      osc.connect(g); osc2.connect(g);
      g.connect(c.destination);
      osc.start(); osc2.start();
      ambientNode = { osc, osc2, gain: g };
    },

    stopAmbient() {
      if (ambientNode) {
        try { ambientNode.osc.stop(); ambientNode.osc2.stop(); } catch (e) {}
        ambientNode = null;
      }
    },

    tryPlayMusic() {
      try {
        if (!musicEl) {
          musicEl = new window.Audio('assets/audio/Beneath_The_Sleeping_Hall.mp3');
          musicEl.loop = true;
          musicEl.volume = 0.25;
          musicEl.muted = muted;
        }
        musicEl.play().catch(() => {});
      } catch (e) {}
    },

    stopMusic() {
      if (musicEl) { musicEl.pause(); musicEl.currentTime = 0; }
    },

    heartbeat(intensity) {
      const vol = 0.05 + intensity * 0.1;
      playTone(55, 0.12, 'sine', vol, 0.01, 0.04);
      setTimeout(() => playTone(50, 0.1, 'sine', vol * 0.7, 0.01, 0.04), 150);
    }
  };

  RC.Audio = Audio;
})();
