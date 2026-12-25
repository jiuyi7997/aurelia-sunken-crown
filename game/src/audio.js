// AURELIA — synthesized WebAudio: chimes, quest fanfares, rover hum, rain, birds.
// No audio files, no network. Everything is generated in the browser.
'use strict';
const AureliaAudio = (() => {
  let ctx = null, master = null, muted = false, hum = null, humGain = null, rainNode = null, rainGain = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, t0, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function arp(notes, step, type, vol) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + 0.02;
    notes.forEach((n, i) => tone(n, t + i * step, 0.55, type, vol));
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    pickup() { arp([1318, 1760], 0.07, 'sine', 0.16); },
    coin() { arp([1568, 2093], 0.05, 'triangle', 0.12); },
    shard() { arp([880, 1174, 1568, 2349], 0.09, 'sine', 0.18); },
    quest() { arp([523, 659, 784, 1046], 0.11, 'triangle', 0.2); },
    fanfare() { arp([523, 659, 784, 1046, 784, 1046, 1318], 0.14, 'triangle', 0.22); },
    talk() { arp([740, 880], 0.08, 'sine', 0.08); },
    enter() { if (ensure()) tone(196, ctx.currentTime, 0.35, 'sawtooth', 0.06, 392); },
    bird() { if (ctx && !muted) { const t = ctx.currentTime; tone(2400 + Math.random() * 800, t, 0.14, 'sine', 0.025, 3200); tone(2800, t + 0.18, 0.12, 'sine', 0.02, 2200); } },
    setHum(on, speed01) {
      if (!ensure()) return;
      if (on && !hum) {
        hum = ctx.createOscillator(); humGain = ctx.createGain();
        hum.type = 'sawtooth'; hum.frequency.value = 55; humGain.gain.value = 0.0;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
        hum.connect(f); f.connect(humGain); humGain.connect(master); hum.start();
      }
      if (hum) {
        hum.frequency.setTargetAtTime(52 + speed01 * 95, ctx.currentTime, 0.1);
        humGain.gain.setTargetAtTime(on && !muted ? 0.028 + speed01 * 0.05 : 0, ctx.currentTime, 0.12);
      }
    },
    setRain(on) {
      if (!ensure()) return;
      if (on && !rainNode) {
        const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        rainNode = ctx.createBufferSource(); rainNode.buffer = buf; rainNode.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
        rainGain = ctx.createGain(); rainGain.gain.value = 0;
        rainNode.connect(f); f.connect(rainGain); rainGain.connect(master); rainNode.start();
      }
      if (rainGain) rainGain.gain.setTargetAtTime(on && !muted ? 0.055 : 0, ctx.currentTime, 0.4);
    },
  };
})();
