// Emberwing audio — a WebAudio piston-engine hum that follows the throttle,
// plus chimes for rings, thuds for arrivals and a warning warble. All
// synthesised; no audio files, nothing loaded.
(function () {
  'use strict';
  var ctx = null, engineOsc = null, engineGain = null, noiseGain = null;
  var muted = false;

  function ensureAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    // Engine: two detuned saws through a lowpass, plus filtered prop noise.
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    var sub = ctx.createOscillator(); sub.type = 'square';
    sub.frequency.value = 31;
    var subGain = ctx.createGain(); subGain.gain.value = 0.6;
    engineOsc.connect(filter); sub.connect(subGain); subGain.connect(filter);
    filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); sub.start();
    engineOsc._sub = sub; engineOsc._filter = filter;

    var len = ctx.sampleRate * 1.2;
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    var noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass'; noiseFilter.frequency.value = 900;
    noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
    noise.connect(noiseFilter); noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start();
    return true;
  }

  function updateEngine(throttle, speed, flying) {
    if (!ctx || muted) {
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return;
    }
    var rpm = 52 + throttle * 88;
    engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
    engineOsc._sub.frequency.setTargetAtTime(rpm / 2, ctx.currentTime, 0.08);
    engineOsc._filter.frequency.setTargetAtTime(380 + throttle * 900, ctx.currentTime, 0.1);
    engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, ctx.currentTime, 0.12);
    noiseGain.gain.setTargetAtTime(flying ? EW.clamp(speed / 900, 0, 0.05) : 0, ctx.currentTime, 0.15);
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ctx || muted) return;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }

  function ringChime() { tone(880, 0.35, 'sine', 0.14); tone(1318, 0.5, 'sine', 0.1); }
  function missBuzz() { tone(196, 0.28, 'square', 0.05, 147); }
  function thud(firm) { tone(firm ? 68 : 92, 0.32, 'sine', 0.22, 42); }
  function crashSound() {
    tone(120, 0.9, 'sawtooth', 0.16, 34);
    tone(58, 1.1, 'sine', 0.26, 30);
  }
  function crateSound(good) {
    if (good) { tone(659, 0.25, 'triangle', 0.13); tone(988, 0.4, 'triangle', 0.11); }
    else tone(330, 0.3, 'triangle', 0.1, 262);
  }
  function clickSound() { tone(740, 0.07, 'triangle', 0.07); }
  function toggleMute() {
    muted = !muted;
    if (muted && engineGain) { engineGain.gain.value = 0; noiseGain.gain.value = 0; }
    return muted;
  }

  EW.audio = {
    ensureAudio: ensureAudio, updateEngine: updateEngine,
    ringChime: ringChime, missBuzz: missBuzz, thud: thud,
    crashSound: crashSound, crateSound: crateSound, clickSound: clickSound,
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
  };
})();
