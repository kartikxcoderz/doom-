export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.ambienceGain = null;
    this.listeners = {};
    this.sounds = {};
    this.music = null;
    this.musicStarted = false;
    this.ambienceTimer = null;
    this.ambienceActive = false;
  }

  init() {
    if (this.initialized) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.7;
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.8;
    this.sfxGain.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.4;
    this.musicGain.connect(this.masterGain);

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.5;
    this.ambienceGain.connect(this.masterGain);

    this.initialized = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  setMasterVolume(v) { if (this.masterGain) this.masterGain.gain.value = v; }
  setSFXVolume(v) { if (this.sfxGain) this.sfxGain.gain.value = v; }
  setMusicVolume(v) { if (this.musicGain) this.musicGain.gain.value = v; }
  setAmbienceVolume(v) { if (this.ambienceGain) this.ambienceGain.gain.value = v; }

  playBuffer(buffer, { gain = 1, rate = 1, loop = false, position = null } = {}) {
    if (!this.ctx) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(this.sfxGain);
    if (position && src.setPosition) {
      src.setPosition(position.x, position.y, position.z);
    }
    src.start(0);
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch {} };
    return src;
  }

  createPositionalSource(buffer, { gain = 1, loop = false, position = { x: 0, y: 0, z: 0 } } = {}) {
    if (!this.ctx) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = 0;
      src.connect(panner);
      panner.connect(g);
      g.connect(this.sfxGain);
    } else {
      src.connect(g);
      g.connect(this.sfxGain);
    }
    src.start(0);
    return { source: src, gain: g, panner, stop: () => { try { src.stop(); src.disconnect(); g.disconnect(); if (panner) panner.disconnect(); } catch {} } };
  }

  async loadSound(name, url) {
    const res = await fetch(url);
    const ab = await res.arrayBuffer();
    const buf = await this.ctx.decodeAudioData(ab);
    this.sounds[name] = buf;
    return buf;
  }

  // Procedural audio synthesis for offline-first operation
  createTone(type, freq, duration, { gain = 0.3, startTime = 0 } = {}) {
    if (!this.ctx) return null;
    const t = startTime || this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(g);
    g.connect(this.sfxGain);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.start(t);
    osc.stop(t + duration);
    return { stop: () => { try { osc.stop(); osc.disconnect(); g.disconnect(); } catch {} } };
  }

  // Footstep sounds (procedural)
  playFootstep(surface = "metal") {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    if (surface === "metal") {
      this.createTone("square", 120, 0.05, { gain: 0.08, startTime: now });
      this.createTone("sawtooth", 80, 0.06, { gain: 0.05, startTime: now + 0.01 });
    } else if (surface === "concrete") {
      this.createTone("sawtooth", 100, 0.06, { gain: 0.1, startTime: now });
    } else {
      this.createTone("sine", 150, 0.05, { gain: 0.06, startTime: now });
    }
  }

  playDoorOpen() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.createTone("sawtooth", 200, 0.5, { gain: 0.15, startTime: now });
    this.createTone("sawtooth", 150, 0.6, { gain: 0.1, startTime: now + 0.05 });
  }

  playDoorClose() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.createTone("sawtooth", 180, 0.4, { gain: 0.15, startTime: now });
    this.createTone("square", 120, 0.5, { gain: 0.12, startTime: now + 0.02 });
  }

  playAlarm() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      this.createTone("square", 880, 0.2, { gain: 0.2, startTime: now + i * 0.35 });
      this.createTone("square", 660, 0.2, { gain: 0.15, startTime: now + i * 0.35 + 0.175 });
    }
  }

  playGenerator() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.createTone("sine", 60, 1, { gain: 0.1, startTime: now, loop: true });
  }

  playRobotIdle() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.createTone("sine", 400, 0.3, { gain: 0.05, startTime: now });
  }

  playRobotMove() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.createTone("square", 300, 0.1, { gain: 0.08, startTime: now });
  }

  playCollect() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.createTone("sine", 800, 0.15, { gain: 0.2, startTime: now });
    this.createTone("sine", 1200, 0.15, { gain: 0.2, startTime: now + 0.08 });
  }

  playDamage() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.createTone("sawtooth", 100, 0.3, { gain: 0.25, startTime: now });
    this.createTone("sawtooth", 80, 0.3, { gain: 0.2, startTime: now + 0.05 });
  }

  playExtraction() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      this.createTone("sine", f, 0.4, { gain: 0.25, startTime: now + i * 0.15 });
    });
  }

  startAmbience() {
    if (!this.initialized || this.ambienceActive) return;
    this.ambienceActive = true;
    const now = this.ctx.currentTime;
    this.ambienceSource = this.createTone("sine", 55, 2, { gain: 0.12, startTime: now });
    this.ambienceSource2 = this.createTone("sine", 73, 2.2, { gain: 0.08, startTime: now + 0.1 });
    this.loopAmbience(now);
  }

  loopAmbience(startTime) {
    if (!this.initialized || !this.ambienceActive) return;
    const t = startTime + 2;
    this.createTone("sine", 55, 2, { gain: 0.12, startTime: t });
    this.createTone("sine", 73, 2.2, { gain: 0.08, startTime: t + 0.1 });
    this.ambienceTimer = setTimeout(() => this.loopAmbience(t), 2000);
  }

  stopAmbience() {
    this.ambienceActive = false;
    if (this.ambienceTimer) { clearTimeout(this.ambienceTimer); this.ambienceTimer = null; }
    if (this.ambienceSource) { try { this.ambienceSource.stop(); } catch {}; this.ambienceSource = null; }
    if (this.ambienceSource2) { try { this.ambienceSource2.stop(); } catch {}; this.ambienceSource2 = null; }
  }

  dispose() {
    this.stopAmbience();
    if (this.ctx) { try { this.ctx.close(); } catch {} }
  }
}

export const audio = new AudioSystem();
