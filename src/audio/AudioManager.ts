import type { AudioSettings, SfxName } from '../config/types';
import { MusicBox, makeImpulse } from './MusicBox';
import { load, save } from '../utils/storage';

interface PlayOpts {
  volume?: number;
  pan?: number;
  delay?: number;
}

/**
 * Âm thanh: chỉ khởi động sau lần chạm đầu tiên (không autoplay).
 * Nhạc nền: file trong config, hoặc hộp nhạc tự tạo. Hiệu ứng: file trong config, hoặc tổng hợp bằng Web Audio.
 */
export class AudioManager {
  musicOn = load('music', true);
  sfxOn = load('sfx', true);
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private fxReverb!: ConvolverNode;
  private box: MusicBox | null = null;
  private el: HTMLAudioElement | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private started = false;
  private duckLevel = 1;

  constructor(
    private cfg: AudioSettings,
    private baseUrl: string,
  ) {
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        void this.ctx.suspend();
        this.el?.pause();
      } else if (this.started) {
        void this.ctx.resume();
        if (this.musicOn && this.el) void this.el.play().catch(() => undefined);
      }
    });
  }

  /** Âm thanh đã thật sự được trình duyệt cho phát */
  get running() {
    return this.ctx?.state === 'running';
  }

  get ready() {
    return !!this.ctx;
  }

  /** Gọi trong sự kiện chạm/click của người dùng */
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = 'playback';
      } catch {
        /* bỏ qua */
      }
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.master.gain.value = 1;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 3;
      this.master.connect(comp).connect(ctx.destination);
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.master);
      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? this.cfg.sfxVolume : 0;
      this.sfxGain.connect(this.master);
      this.fxReverb = ctx.createConvolver();
      this.fxReverb.buffer = makeImpulse(ctx, 2.6, 2.8);
      const wet = ctx.createGain();
      wet.gain.value = 0.35;
      this.fxReverb.connect(wet).connect(this.sfxGain);
      void this.loadSfxFiles();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined);
  }

  private async loadSfxFiles() {
    const entries = Object.entries(this.cfg.sounds) as [SfxName, string | undefined][];
    await Promise.all(
      entries.map(async ([name, src]) => {
        if (!src || !this.ctx) return;
        try {
          const res = await fetch(this.baseUrl + src);
          if (!res.ok) throw new Error(String(res.status));
          this.buffers.set(name, await this.ctx.decodeAudioData(await res.arrayBuffer()));
        } catch {
          console.warn(`[audio] Không tải được "${src}", dùng âm thanh tự tạo.`);
        }
      }),
    );
  }

  /** Bắt đầu nhạc nền (sau unlock) */
  startMusic() {
    if (!this.ctx || this.started) return;
    this.started = true;
    if (this.cfg.music) {
      const el = (this.el = new Audio());
      el.src = this.baseUrl + this.cfg.music;
      el.loop = true;
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.addEventListener('error', () => {
        console.warn('[audio] Không tải được file nhạc, chuyển sang hộp nhạc tự tạo.');
        this.el = null;
        this.startBox();
      });
      try {
        this.ctx.createMediaElementSource(el).connect(this.musicGain);
      } catch {
        /* bỏ qua */
      }
      if (this.musicOn) void el.play().catch(() => undefined);
    } else {
      this.startBox();
    }
    this.applyMusicGain(2.5);
  }

  private startBox() {
    if (!this.ctx || !this.cfg.proceduralMusic) return;
    this.box ??= new MusicBox(this.ctx, this.musicGain);
    if (this.musicOn) this.box.start();
  }

  private applyMusicGain(ramp = 0.8) {
    if (!this.ctx) return;
    const target = this.musicOn ? this.cfg.musicVolume * this.duckLevel : 0;
    const g = this.musicGain.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setValueAtTime(g.value, this.ctx.currentTime);
    g.linearRampToValueAtTime(target, this.ctx.currentTime + ramp);
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    save('music', on);
    if (!this.ctx) return;
    if (on) {
      if (this.el) void this.el.play().catch(() => undefined);
      else if (this.box && !this.box.playing) this.box.start();
      else if (!this.box && this.started) this.startBox();
    } else {
      setTimeout(() => {
        if (!this.musicOn) {
          this.el?.pause();
          this.box?.stop();
        }
      }, 900);
    }
    this.applyMusicGain(0.8);
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    save('sfx', on);
    if (this.ctx) this.sfxGain.gain.setTargetAtTime(on ? this.cfg.sfxVolume : 0, this.ctx.currentTime, 0.1);
  }

  /** Hạ nhỏ nhạc nền trong những khoảnh khắc lặng */
  duck(level: number, ramp = 1.5) {
    this.duckLevel = level;
    this.applyMusicGain(ramp);
  }

  play(name: SfxName, o: PlayOpts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxOn || document.hidden) return;
    const t = ctx.currentTime + (o.delay ?? 0);
    const out = ctx.createGain();
    out.gain.value = o.volume ?? 1;
    let node: AudioNode = out;
    if (o.pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = o.pan;
      out.connect(p);
      node = p;
    }
    node.connect(this.sfxGain);
    node.connect(this.fxReverb);
    const buf = this.buffers.get(name);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(out);
      src.start(t);
      return;
    }
    SYNTH[name]?.(ctx, out, t);
  }

  /** Tiếng chuông xe tuần lộc lướt qua (pan theo vị trí) — trả về hàm cập nhật pan */
  sleighBells(duration: number): ((pan: number, gain: number) => void) | null {
    const ctx = this.ctx;
    if (!ctx || !this.sfxOn) return null;
    const out = ctx.createGain();
    out.gain.value = 0;
    const p = ctx.createStereoPanner();
    out.connect(p).connect(this.sfxGain);
    p.connect(this.fxReverb);
    const t0 = ctx.currentTime;
    for (let t = 0; t < duration; t += 0.11 + Math.random() * 0.05) jingle(ctx, out, t0 + t, 0.5 + Math.random() * 0.5);
    setTimeout(() => out.disconnect(), (duration + 2) * 1000);
    return (pan, gain) => {
      p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, 0.05);
      out.gain.setTargetAtTime(gain * 0.6, ctx.currentTime, 0.08);
    };
  }
}

// ——— Bộ tổng hợp hiệu ứng ———

function bell(ctx: AudioContext, out: AudioNode, t: number, freq: number, vel: number, dur = 1.6, ratio = 3.5) {
  const car = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const mg = ctx.createGain();
  const a = ctx.createGain();
  car.frequency.value = freq;
  mod.frequency.value = freq * ratio;
  mg.gain.setValueAtTime(freq * 1.4, t);
  mg.gain.exponentialRampToValueAtTime(freq * 0.05, t + 0.4);
  a.gain.setValueAtTime(0.0001, t);
  a.gain.exponentialRampToValueAtTime(vel, t + 0.004);
  a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  mod.connect(mg).connect(car.frequency);
  car.connect(a).connect(out);
  car.start(t);
  mod.start(t);
  car.stop(t + dur + 0.05);
  mod.stop(t + dur + 0.05);
}

let noiseBuf: AudioBuffer | null = null;
function noise(ctx: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

function jingle(ctx: AudioContext, out: AudioNode, t: number, vel: number) {
  const n = noise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 7000 + Math.random() * 2000;
  bp.Q.value = 2;
  const a = ctx.createGain();
  a.gain.setValueAtTime(0.0001, t);
  a.gain.exponentialRampToValueAtTime(0.12 * vel, t + 0.003);
  a.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  n.connect(bp).connect(a).connect(out);
  n.start(t, Math.random());
  n.stop(t + 0.15);
  for (const f of [2400, 3720, 5130]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f * (0.97 + Math.random() * 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.025 * vel, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.2);
  }
}

const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const SYNTH: Partial<Record<SfxName, (ctx: AudioContext, out: AudioNode, t: number) => void>> = {
  chime(ctx, out, t) {
    [84, 88, 91, 96].forEach((n, i) => bell(ctx, out, t + i * 0.085, mtof(n), 0.16 - i * 0.02, 1.8));
  },
  sparkle(ctx, out, t) {
    for (let i = 0; i < 7; i++) bell(ctx, out, t + i * 0.05 + Math.random() * 0.03, mtof(PENTA[Math.floor(Math.random() * PENTA.length)] + 12), 0.06, 0.9);
  },
  click(ctx, out, t) {
    bell(ctx, out, t, 1568, 0.05, 0.25, 2);
  },
  pop(ctx, out, t) {
    const o = ctx.createOscillator();
    const a = ctx.createGain();
    o.frequency.setValueAtTime(700, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.12);
    a.gain.setValueAtTime(0.25, t);
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(a).connect(out);
    o.start(t);
    o.stop(t + 0.2);
  },
  whoosh(ctx, out, t) {
    const n = noise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(2200, t + 0.6);
    bp.frequency.exponentialRampToValueAtTime(400, t + 1.4);
    const a = ctx.createGain();
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(0.18, t + 0.5);
    a.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    n.connect(bp).connect(a).connect(out);
    n.start(t);
    n.stop(t + 1.6);
  },
  open(ctx, out, t) {
    SYNTH.pop!(ctx, out, t);
    SYNTH.whoosh!(ctx, out, t + 0.05);
    [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => bell(ctx, out, t + 0.15 + i * 0.07, mtof(n), 0.1, 2.4));
  },
  magic(ctx, out, t) {
    SYNTH.whoosh!(ctx, out, t);
    for (let i = 0; i < 12; i++) bell(ctx, out, t + i * 0.06, mtof(PENTA[i % PENTA.length] + (i > 9 ? 12 : 0)), 0.07, 1.4);
  },
  wish(ctx, out, t) {
    for (let i = 0; i < 8; i++) bell(ctx, out, t + i * 0.12, mtof(PENTA[i] + 5), 0.06 + i * 0.006, 1.8);
  },
  heartbeat(ctx, out, t) {
    for (const [dt, v] of [[0, 0.5], [0.22, 0.35]] as [number, number][]) {
      const o = ctx.createOscillator();
      const a = ctx.createGain();
      o.frequency.setValueAtTime(70, t + dt);
      o.frequency.exponentialRampToValueAtTime(40, t + dt + 0.18);
      a.gain.setValueAtTime(0.0001, t + dt);
      a.gain.exponentialRampToValueAtTime(v, t + dt + 0.02);
      a.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.25);
      o.connect(a).connect(out);
      o.start(t + dt);
      o.stop(t + dt + 0.3);
    }
  },
  firework(ctx, out, t) {
    const n = noise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const a = ctx.createGain();
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    n.connect(lp).connect(a).connect(out);
    n.start(t);
    n.stop(t + 1);
    for (let i = 0; i < 18; i++) {
      const c = noise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3000;
      const g = ctx.createGain();
      const tt = t + 0.25 + Math.random() * 0.9;
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.05, tt + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.04);
      c.connect(hp).connect(g).connect(out);
      c.start(tt, Math.random());
      c.stop(tt + 0.05);
    }
  },
  bells(ctx, out, t) {
    for (let i = 0; i < 14; i++) jingle(ctx, out, t + i * 0.11, 0.7);
  },
};
