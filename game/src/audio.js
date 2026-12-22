// Bubble Lagoon — sound: every effect is synthesised with WebAudio.
// No audio files, no network. The context is created on the first user
// gesture (see main.js), so browsers never autoplay-block it.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Call from a user gesture; safe to call repeatedly. */
  ensure() {
    if (!this.ctx) {
      const AC =
        window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** A short oscillator blip with a pitch glide and a volume envelope. */
  blip({ freq = 440, to = null, dur = 0.12, type = 'sine', vol = 0.16, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** A soft noise burst (filtered) for pops and explosions. */
  noise({ dur = 0.18, vol = 0.2, freq = 1200, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  shoot() {
    this.blip({ freq: 320, to: 640, dur: 0.1, type: 'triangle', vol: 0.12 });
  }

  stick() {
    this.blip({ freq: 220, to: 180, dur: 0.07, type: 'square', vol: 0.07 });
  }

  pop(combo = 1) {
    const base = 520 + Math.min(combo, 6) * 60;
    this.blip({ freq: base, to: base * 1.6, dur: 0.12, type: 'sine', vol: 0.16 });
    this.blip({ freq: base * 1.5, to: base * 2.2, dur: 0.1, type: 'sine', vol: 0.1, delay: 0.05 });
    this.noise({ dur: 0.12, vol: 0.12, freq: 2400 });
  }

  drop() {
    this.blip({ freq: 700, to: 240, dur: 0.22, type: 'sine', vol: 0.1 });
  }

  bomb() {
    this.noise({ dur: 0.35, vol: 0.28, freq: 700 });
    this.blip({ freq: 160, to: 40, dur: 0.35, type: 'sawtooth', vol: 0.16 });
  }

  freeze() {
    this.blip({ freq: 880, to: 1320, dur: 0.2, type: 'sine', vol: 0.1 });
    this.blip({ freq: 1320, to: 1760, dur: 0.18, type: 'sine', vol: 0.08, delay: 0.08 });
  }

  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.blip({ freq: f, dur: 0.22, type: 'triangle', vol: 0.14, delay: i * 0.11 }),
    );
  }

  lose() {
    [392, 330, 262, 196].forEach((f, i) =>
      this.blip({ freq: f, dur: 0.26, type: 'triangle', vol: 0.12, delay: i * 0.13 }),
    );
  }
}
