import * as THREE from 'three';
import { mulberry32 } from './math';

/** Mọi texture đều được vẽ bằng canvas — không phụ thuộc asset bên ngoài. */
const cache = new Map<string, THREE.Texture>();

function makeCanvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  return { c, g };
}

function cached(key: string, build: () => THREE.Texture) {
  let t = cache.get(key);
  if (!t) {
    t = build();
    cache.set(key, t);
  }
  return t;
}

function finish(c: HTMLCanvasElement, srgb = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Quầng sáng mềm */
export const glowTexture = () =>
  cached('glow', () => {
    const s = 128;
    const { c, g } = makeCanvas(s);
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.18, 'rgba(255,255,255,0.65)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    grd.addColorStop(0.75, 'rgba(255,255,255,0.04)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    return finish(c);
  });

/** Ngôi sao lấp lánh 4 cánh */
export const sparkleTexture = () =>
  cached('sparkle', () => {
    const s = 128;
    const { c, g } = makeCanvas(s);
    const h = s / 2;
    const core = g.createRadialGradient(h, h, 0, h, h, h * 0.5);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(0.3, 'rgba(255,255,255,0.5)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core;
    g.fillRect(0, 0, s, s);
    const ray = (angle: number, len: number, width: number) => {
      g.save();
      g.translate(h, h);
      g.rotate(angle);
      g.scale(1, width);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, len);
      r.addColorStop(0, 'rgba(255,255,255,0.95)');
      r.addColorStop(0.4, 'rgba(255,255,255,0.25)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.beginPath();
      g.arc(0, 0, len, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    ray(0, h, 0.06);
    ray(Math.PI / 2, h, 0.06);
    ray(Math.PI / 4, h * 0.55, 0.05);
    ray(-Math.PI / 4, h * 0.55, 0.05);
    return finish(c);
  });

/** Tia sáng toả ra (cho ngôi sao trên đỉnh cây) */
export const raysTexture = () =>
  cached('rays', () => {
    const s = 512;
    const { c, g } = makeCanvas(s);
    const h = s / 2;
    const rng = mulberry32(7);
    g.translate(h, h);
    g.globalCompositeOperation = 'lighter';
    const n = 46;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng() * 0.08;
      const len = h * (0.45 + rng() * 0.55);
      const w = 0.012 + rng() * 0.03;
      const grd = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      grd.addColorStop(0, `rgba(255,255,255,${0.35 + rng() * 0.3})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len);
      g.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len);
      g.closePath();
      g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, h);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.7, 'rgba(0,0,0,0.5)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(-h, -h, s, s);
    return finish(c);
  });

/** Mặt trăng có miệng núi lửa mờ */
export const moonTexture = () =>
  cached('moon', () => {
    const s = 512;
    const { c, g } = makeCanvas(s);
    const h = s / 2;
    const r = h * 0.96;
    const rng = mulberry32(11);
    g.save();
    g.beginPath();
    g.arc(h, h, r, 0, Math.PI * 2);
    g.clip();
    const base = g.createRadialGradient(h * 0.85, h * 0.8, 0, h, h, r);
    base.addColorStop(0, '#fffdf4');
    base.addColorStop(0.7, '#f1eee2');
    base.addColorStop(1, '#d9d6cc');
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    // vùng "biển" tối
    for (let i = 0; i < 7; i++) {
      const x = h + (rng() - 0.5) * r * 1.2;
      const y = h + (rng() - 0.5) * r * 1.2;
      const rr = r * (0.18 + rng() * 0.25);
      const grd = g.createRadialGradient(x, y, 0, x, y, rr);
      grd.addColorStop(0, 'rgba(160,165,185,0.22)');
      grd.addColorStop(1, 'rgba(160,165,185,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.fill();
    }
    // miệng núi lửa nhỏ
    for (let i = 0; i < 38; i++) {
      const x = h + (rng() - 0.5) * r * 1.8;
      const y = h + (rng() - 0.5) * r * 1.8;
      const rr = 3 + rng() * 14;
      g.fillStyle = `rgba(140,140,160,${0.08 + rng() * 0.12})`;
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(x - 1, y - 1, rr, Math.PI * 0.9, Math.PI * 1.9);
      g.stroke();
    }
    const limb = g.createRadialGradient(h, h, r * 0.55, h, h, r);
    limb.addColorStop(0, 'rgba(0,0,0,0)');
    limb.addColorStop(1, 'rgba(40,40,70,0.28)');
    g.fillStyle = limb;
    g.fillRect(0, 0, s, s);
    g.restore();
    return finish(c, true);
  });

/** Làn sương mềm */
export const cloudTexture = () =>
  cached('cloud', () => {
    const s = 256;
    const { c, g } = makeCanvas(s);
    const rng = mulberry32(5);
    for (let i = 0; i < 26; i++) {
      const x = s * (0.25 + rng() * 0.5);
      const y = s * (0.3 + rng() * 0.4);
      const r = s * (0.12 + rng() * 0.22);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.16)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createRadialGradient(s / 2, s / 2, s * 0.15, s / 2, s / 2, s / 2);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, s, s);
    return finish(c);
  });

/** Vòng sáng lan trên mặt tuyết */
export const ringTexture = () =>
  cached('ring', () => {
    const s = 256;
    const { c, g } = makeCanvas(s);
    const h = s / 2;
    const grd = g.createRadialGradient(h, h, h * 0.55, h, h, h);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.9)');
    grd.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    return finish(c);
  });

/** Bóng tiếp xúc mềm dưới vật thể */
export const shadowTexture = () =>
  cached('shadow', () => {
    const s = 128;
    const { c, g } = makeCanvas(s);
    const h = s / 2;
    const grd = g.createRadialGradient(h, h, 0, h, h, h);
    grd.addColorStop(0, 'rgba(0,0,0,0.85)');
    grd.addColorStop(0.5, 'rgba(0,0,0,0.4)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    return finish(c);
  });
