// audio-synth.js — all sound is synthesized with WebAudio: engine hum that
// tracks speed, countdown beeps, pickup chimes, fusion arpeggios, shell
// whistles, spin-out wobbles, shrink rumbles and a finish fanfare. No
// audio files, no network. Starts muted until the first user gesture.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      this.ctx = new AudioCtor();
    } catch {
      return false;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
    return true;
  }

  startEngine() {
    if (!this.ctx || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
  }

  setEngine(speedFraction, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const now = this.ctx.currentTime;
    const frequency = 58 + speedFraction * 168 + (boosting ? 44 : 0);
    this.engineOsc.frequency.setTargetAtTime(frequency, now, 0.06);
    this.engineGain.gain.setTargetAtTime(
      speedFraction > 0.02 ? 0.055 + speedFraction * 0.05 : 0, now, 0.09);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(frequency, seconds, options = {}) {
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime + (options.delay || 0);
    const osc = this.ctx.createOscillator();
    osc.type = options.type || 'sine';
    osc.frequency.setValueAtTime(frequency, now);
    if (options.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(options.slideTo, now + seconds);
    }
    const gain = this.ctx.createGain();
    const volume = options.volume || 0.16;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  noise(seconds, options = {}) {
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime + (options.delay || 0);
    const bufferSize = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = options.filterType || 'bandpass';
    filter.frequency.value = options.frequency || 900;
    const gain = this.ctx.createGain();
    gain.gain.value = options.volume || 0.14;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
  }

  countdownBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.5 : 0.22, {
      type: 'square', volume: 0.12,
    });
  }

  pickup() {
    this.tone(784, 0.12, { type: 'triangle', volume: 0.15 });
    this.tone(1175, 0.16, { type: 'triangle', volume: 0.15, delay: 0.07 });
  }

  fusion() {
    [523, 659, 784, 1047, 1319].forEach((freq, i) => {
      this.tone(freq, 0.24, { type: 'triangle', volume: 0.16, delay: i * 0.055 });
    });
    this.noise(0.35, { frequency: 2400, volume: 0.07 });
  }

  boost() {
    this.noise(0.55, { frequency: 700, volume: 0.16, filterType: 'lowpass' });
    this.tone(220, 0.5, { type: 'sawtooth', volume: 0.07, slideTo: 660 });
  }

  shellLaunch() {
    this.tone(980, 0.34, { type: 'sine', volume: 0.13, slideTo: 320 });
  }

  hit() {
    this.noise(0.28, { frequency: 420, volume: 0.2, filterType: 'lowpass' });
    this.tone(160, 0.32, { type: 'square', volume: 0.1, slideTo: 70 });
  }

  spinOut() {
    this.tone(720, 0.7, { type: 'triangle', volume: 0.13, slideTo: 140 });
  }

  shieldBlock() {
    this.tone(1320, 0.2, { type: 'sine', volume: 0.15 });
    this.tone(1760, 0.26, { type: 'sine', volume: 0.11, delay: 0.05 });
  }

  shrinkRumble() {
    this.noise(1.1, { frequency: 120, volume: 0.24, filterType: 'lowpass' });
    this.tone(54, 1.1, { type: 'sine', volume: 0.2, slideTo: 38 });
    this.tone(392, 0.3, { type: 'square', volume: 0.09, delay: 0.15 });
    this.tone(294, 0.42, { type: 'square', volume: 0.09, delay: 0.42 });
  }

  lapChime(finalLap) {
    const notes = finalLap ? [659, 784, 988, 1319] : [659, 880];
    notes.forEach((freq, i) => {
      this.tone(freq, 0.26, { type: 'triangle', volume: 0.15, delay: i * 0.09 });
    });
  }

  shortcutZap() {
    this.tone(1400, 0.3, { type: 'sawtooth', volume: 0.08, slideTo: 2400 });
    this.noise(0.3, { frequency: 3200, volume: 0.09 });
  }

  finishFanfare(won) {
    const notes = won ? [523, 659, 784, 1047, 784, 1047, 1319] : [392, 370, 349, 330];
    notes.forEach((freq, i) => {
      this.tone(freq, 0.42, { type: 'triangle', volume: 0.17, delay: i * 0.16 });
      this.tone(freq / 2, 0.42, { type: 'sine', volume: 0.1, delay: i * 0.16 });
    });
  }

  uiClick() {
    this.tone(660, 0.07, { type: 'triangle', volume: 0.1 });
  }
}
