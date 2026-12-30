import { SHOT_SOUNDS } from './soundParams.js';
import { loadAudio, saveAudio, clampVolume } from './settings.js';

// Procedural sound effects and music using the Web Audio API.
// Nothing is loaded from disk. The AudioContext starts only after a user
// gesture (browser autoplay rules), via unlock().
const clampPan = (p) => Math.max(-1, Math.min(1, p));

export default class AudioManager {
  constructor() {
    this.ctx = null;
    this.settings = loadAudio();
    this.noiseBuffer = null;
    this.music = null;     // { nodes } while the boss drone plays
    this.ambience = null;  // { nodes } while rain plays
  }

  // Must be called from a user gesture. Safe to call repeatedly.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(this.master);
      this.noiseBuffer = this._makeNoise(2);
      this._applyVolumes();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  get ready() { return !!this.ctx && this.ctx.state !== 'closed'; }

  setVolumes({ music, sfx }) {
    this.settings = { music: clampVolume(music), sfx: clampVolume(sfx) };
    saveAudio(this.settings);
    this._applyVolumes();
  }

  _applyVolumes() {
    if (!this.ctx) return;
    // Squared for a more natural loudness curve across the slider.
    this.sfxBus.gain.value = this.settings.sfx ** 2;
    this.musicBus.gain.value = this.settings.music ** 2;
  }

  // ---- sound effects ----

  shot(weaponId, pan = 0) {
    if (!this.ready) return;
    const P = SHOT_SOUNDS[weaponId] ?? SHOT_SOUNDS.pistol;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._panner(pan, this.sfxBus);

    const crack = this._noiseSource(t, P.decay + 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = P.freq; bp.Q.value = P.q;
    const cg = ctx.createGain();
    this._env(cg, t, P.peak, 0.002, P.decay);
    crack.connect(bp).connect(cg).connect(out);

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(P.thumpHz, t);
    thump.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    const tg = ctx.createGain();
    this._env(tg, t, P.thumpPeak, 0.003, 0.15);
    thump.connect(tg).connect(out);
    thump.start(t); thump.stop(t + 0.2);
  }

  // Two short clicks: magazine out, magazine in.
  reload(pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const out = this._panner(pan, this.sfxBus);
    for (const offset of [0, 0.42]) this._tone(t + offset, 'square', 1800, 0.012, 0.08, out);
  }

  jump(pan = 0) {
    if (!this.ready) return;
    this._sweep(this.ctx.currentTime, 'triangle', 260, 520, 0.12, 0.1, this._panner(pan, this.sfxBus));
  }

  land(pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._sweep(t, 'sine', 110, 50, 0.12, 0.25, this._panner(pan, this.sfxBus));
  }

  step(pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const out = this._panner(pan, this.sfxBus);
    const src = this._noiseSource(t, 0.08);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700;
    const g = this.ctx.createGain();
    this._env(g, t, 0.12, 0.003, 0.06);
    src.connect(lp).connect(g).connect(out);
  }

  enemyShot(pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const out = this._panner(pan, this.sfxBus);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.18);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1500;
    const g = this.ctx.createGain();
    this._env(g, t, 0.08, 0.005, 0.18);
    osc.connect(lp).connect(g).connect(out);
    osc.start(t); osc.stop(t + 0.22);
  }

  impact(pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const out = this._panner(pan, this.sfxBus);
    const src = this._noiseSource(t, 0.07);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 2500;
    const g = this.ctx.createGain();
    this._env(g, t, 0.15, 0.001, 0.05);
    src.connect(hp).connect(g).connect(out);
  }

  playerHit() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const out = this._panner(0, this.sfxBus);
    this._sweep(t, 'sine', 90, 40, 0.25, 0.5, out);
    const src = this._noiseSource(t, 0.22);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 600;
    const g = this.ctx.createGain();
    this._env(g, t, 0.25, 0.002, 0.2);
    src.connect(lp).connect(g).connect(out);
  }

  enemyDeath(pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const out = this._panner(pan, this.sfxBus);
    const src = this._noiseSource(t, 0.55);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.5;
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.exponentialRampToValueAtTime(180, t + 0.5);
    const g = this.ctx.createGain();
    this._env(g, t, 0.35, 0.005, 0.5);
    src.connect(bp).connect(g).connect(out);
  }

  uiClick() {
    if (!this.ready) return;
    this._tone(this.ctx.currentTime, 'sine', 880, 0.005, 0.05, this.sfxBus, 0.15);
  }

  // ---- ambience and music (music bus) ----

  startAmbience() {
    if (!this.ready || this.ambience) return;
    const t = this.ctx.currentTime;
    const src = this._noiseSource(t, null);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1400;
    const g = this.ctx.createGain();
    g.gain.value = 0.07;
    src.connect(lp).connect(g).connect(this.musicBus);
    this.ambience = { nodes: [src, lp, g] };
  }

  stopAmbience() {
    if (!this.ambience) return;
    for (const n of this.ambience.nodes) { try { n.stop?.(); } catch { /* already stopped */ } n.disconnect(); }
    this.ambience = null;
  }

  startBossMusic() {
    if (!this.ready || this.music) return;
    const t = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 240;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 1.5);
    lp.connect(g).connect(this.musicBus);
    const oscs = [55, 58.3].map((f) => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f;
      o.connect(lp);
      o.start(t);
      return o;
    });
    // Slow swell on the filter so the drone breathes.
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.15;
    const depth = this.ctx.createGain();
    depth.gain.value = 90;
    lfo.connect(depth).connect(lp.frequency);
    lfo.start(t);
    this.music = { nodes: [...oscs, lfo, depth, lp, g] };
  }

  stopBossMusic() {
    if (!this.music) return;
    const t = this.ctx.currentTime;
    const { nodes } = this.music;
    const gain = nodes.at(-1);
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    const stopAt = t + 0.9;
    for (const n of nodes) {
      try { n.stop?.(stopAt); } catch { /* already stopped */ }
    }
    setTimeout(() => nodes.forEach((n) => { try { n.disconnect(); } catch { /* gone */ } }), 1000);
    this.music = null;
  }

  // ---- helpers ----

  _panner(pan, dest) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = clampPan(pan);
    p.connect(dest);
    return p;
  }

  _env(gainNode, t0, peak, attack, decay) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(peak, t0 + attack);
    g.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  _tone(t, type, freq, attack, decay, dest, peak = 0.2) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    this._env(g, t, peak, attack, decay);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + attack + decay + 0.02);
  }

  _sweep(t, type, fromHz, toHz, dur, peak, dest) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, t);
    osc.frequency.exponentialRampToValueAtTime(toHz, t + dur);
    const g = this.ctx.createGain();
    this._env(g, t, peak, 0.005, dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Creates a noise source. If duration is null the source loops indefinitely.
  _noiseSource(t, duration) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.start(t, Math.random() * (this.noiseBuffer.duration - 0.5));
    if (duration !== null) src.stop(t + duration);
    return src;
  }

  _makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }
}

// One shared manager for the whole page, so settings and the context persist across scenes.
let shared = null;
export function getAudio() {
  if (!shared) shared = new AudioManager();
  return shared;
}
