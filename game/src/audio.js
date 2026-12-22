// Bubble Lagoon — every sound is synthesised with WebAudio: no audio files,
// no network. Each game event gets its own small voice.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  // Must be called from a user gesture at least once.
  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  _tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise(dur, vol, filterFreq, when = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  // A soft whoosh as the bubble leaves the barrel.
  shootSound() {
    this._noise(0.16, 0.18, 2400);
    this._tone(420, 0.12, 'sine', 0.1, 0, 760);
  }

  // A soft tick when the bubble kisses a wall.
  bounceSound() {
    this._tone(300, 0.06, 'sine', 0.1, 0, 240);
  }

  // A woody thock when the bubble sticks.
  stickSound() {
    this._tone(180, 0.09, 'triangle', 0.22, 0, 120);
    this._noise(0.05, 0.1, 900);
  }

  // A rising arpeggio, one note per popped bubble (capped for sanity).
  popSound(count) {
    const n = Math.min(count, 10);
    const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
    for (let i = 0; i < n; i++) {
      this._tone(scale[i], 0.14, 'sine', 0.16, i * 0.035);
    }
  }

  // Falling bubbles whistle down.
  fallSound(count) {
    if (count <= 0) return;
    this._tone(660, 0.22, 'sine', 0.12, 0, 220);
  }

  // A deep boom for the bomb bubble.
  bombSound() {
    this._noise(0.45, 0.4, 320);
    this._tone(90, 0.4, 'sine', 0.35, 0, 38);
  }

  // A glassy chime when the freeze bubble lands.
  freezeSound() {
    this._tone(1568, 0.3, 'sine', 0.14);
    this._tone(2093, 0.4, 'sine', 0.1, 0.08);
  }

  // A short jingle when a level is cleared.
  levelClearSound() {
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.18, 'triangle', 0.16, i * 0.09));
  }

  // A sad descending line for game over.
  gameOverSound() {
    [392, 330, 262, 196].forEach((f, i) => this._tone(f, 0.32, 'triangle', 0.18, i * 0.18));
  }

  // A bright two-note click for buttons.
  clickSound() {
    this._tone(660, 0.07, 'sine', 0.12);
    this._tone(880, 0.09, 'sine', 0.1, 0.06);
  }
}
