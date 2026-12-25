/**
 * Hộp nhạc tự tạo bằng Web Audio — giai điệu "Silent Night" (Franz Gruber, 1818 — thuộc phạm vi công cộng).
 * Không cần file nhạc, không vướng bản quyền.
 */

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// [nốt MIDI | null = lặng, số phách] — nhịp 3/4
const MELODY: [number | null, number][] = [
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [74, 2], [74, 1], [71, 3],
  [72, 2], [72, 1], [67, 3],
  [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1],
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1],
  [67, 1.5], [69, 0.5], [67, 1], [64, 3],
  [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1],
  [72, 3], [76, 3],
  [72, 1], [67, 1], [64, 1], [67, 1.5], [65, 0.5], [62, 1],
  [60, 3], [null, 3],
];

const C = [48, 52, 55];
const G7 = [43, 47, 50, 53];
const F = [41, 45, 48];
// hợp âm cho 24 ô nhịp
const CHORDS = [C, C, C, C, G7, G7, C, C, F, F, C, C, F, F, C, C, G7, G7, C, C, C, G7, C, C];

export class MusicBox {
  private ctx: AudioContext;
  private out: GainNode;
  private reverb: ConvolverNode;
  private dry: GainNode;
  private wet: GainNode;
  private timer: number | null = null;
  private events: { t: number; fn: (time: number) => void }[] = [];
  private loopStart = 0;
  private idx = 0;
  private readonly spb = 60 / 70; // giây mỗi phách
  private readonly loopLen: number;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.9;
    this.dry = ctx.createGain();
    this.dry.gain.value = 0.75;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.45;
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = makeImpulse(ctx, 3.6, 2.6);
    this.out.connect(this.dry).connect(destination);
    this.out.connect(this.reverb).connect(this.wet).connect(destination);

    // dựng danh sách sự kiện cho 1 vòng
    let beat = 0;
    for (const [note, len] of MELODY) {
      if (note !== null) {
        const n = note + 12;
        const b = beat;
        this.events.push({ t: b * this.spb, fn: (time) => this.bell(time, mtof(n), 0.32, 2.6) });
      }
      beat += len;
    }
    CHORDS.forEach((ch, bar) => {
      const t0 = bar * 3 * this.spb;
      this.events.push({ t: t0, fn: (time) => this.bass(time, mtof(ch[0] - 12 + 12), 0.22) });
      this.events.push({ t: t0 + this.spb, fn: (time) => ch.slice(1).forEach((n, i) => this.bell(time + i * 0.012, mtof(n + 12), 0.08, 1.4)) });
      this.events.push({ t: t0 + this.spb * 2, fn: (time) => ch.slice(1).forEach((n, i) => this.bell(time + i * 0.012, mtof(n + 12), 0.07, 1.3)) });
      this.events.push({ t: t0, fn: (time) => this.pad(time, ch.map((n) => mtof(n + 12)), 3 * this.spb) });
    });
    this.events.sort((a, b) => a.t - b.t);
    this.loopLen = 24 * 3 * this.spb;
  }

  start() {
    if (this.timer !== null) return;
    this.loopStart = this.ctx.currentTime + 0.15;
    this.idx = 0;
    this.timer = window.setInterval(() => this.schedule(), 50);
    this.schedule();
  }

  stop() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  get playing() {
    return this.timer !== null;
  }

  private schedule() {
    const ahead = this.ctx.currentTime + 0.25;
    for (let guard = 0; guard < 64; guard++) {
      if (this.idx >= this.events.length) {
        this.idx = 0;
        this.loopStart += this.loopLen;
      }
      const ev = this.events[this.idx];
      const when = this.loopStart + ev.t;
      if (when > ahead) break;
      if (when >= this.ctx.currentTime - 0.05) ev.fn(Math.max(when, this.ctx.currentTime));
      this.idx++;
    }
  }

  /** Tiếng chuông hộp nhạc (FM) */
  private bell(time: number, freq: number, vel: number, dur: number) {
    const ctx = this.ctx;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const amp = ctx.createGain();
    car.frequency.value = freq;
    mod.frequency.value = freq * 3.5;
    const v = vel * (0.85 + Math.random() * 0.3);
    modGain.gain.setValueAtTime(freq * 1.6, time);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.04, time + 0.5);
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.exponentialRampToValueAtTime(v, time + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    mod.connect(modGain).connect(car.frequency);
    car.connect(amp).connect(this.out);
    car.start(time);
    mod.start(time);
    car.stop(time + dur + 0.05);
    mod.stop(time + dur + 0.05);
  }

  private bass(time: number, freq: number, vel: number) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const a = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    a.gain.setValueAtTime(0.0001, time);
    a.gain.exponentialRampToValueAtTime(vel, time + 0.02);
    a.gain.exponentialRampToValueAtTime(0.0001, time + 2.2);
    o.connect(a).connect(this.out);
    o.start(time);
    o.stop(time + 2.3);
  }

  private pad(time: number, freqs: number[], dur: number) {
    const ctx = this.ctx;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1100;
    const a = ctx.createGain();
    a.gain.setValueAtTime(0.0001, time);
    a.gain.linearRampToValueAtTime(0.022, time + 0.8);
    a.gain.setValueAtTime(0.022, time + dur - 0.2);
    a.gain.linearRampToValueAtTime(0.0001, time + dur + 1.2);
    f.connect(a).connect(this.out);
    for (const fr of freqs) {
      for (const det of [-5, 5]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = fr;
        o.detune.value = det;
        o.connect(f);
        o.start(time);
        o.stop(time + dur + 1.3);
      }
    }
  }
}

export function makeImpulse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}
