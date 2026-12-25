import { mulberry32 } from './math';

/** Tranh giữ chỗ khi chưa có ảnh: bầu trời đêm, trăng, hai người đứng cạnh nhau */
export function drawPlaceholderArt(g: CanvasRenderingContext2D, x: number, y: number, s: number, index: number) {
  const hues = [
    ['#1b2a55', '#c86b7a'],
    ['#14324a', '#e2a35c'],
    ['#2a1f4d', '#e58f8f'],
    ['#0f3b3a', '#e7c47a'],
    ['#3a1f3f', '#f0a36b'],
    ['#132743', '#9fc3ff'],
    ['#2b1630', '#ff9fb0'],
    ['#10283f', '#ffd38a'],
  ];
  const [top, bottom] = hues[index % hues.length];
  const rng = mulberry32(index * 97 + 3);
  const sky = g.createLinearGradient(0, y, 0, y + s);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  g.fillStyle = sky;
  g.fillRect(x, y, s, s);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,245,225,${0.3 + rng() * 0.6})`;
    const r = rng() * 1.8 + 0.4;
    g.beginPath();
    g.arc(x + rng() * s, y + rng() * s * 0.6, r, 0, Math.PI * 2);
    g.fill();
  }
  const mx = x + s * (0.2 + rng() * 0.6);
  const my = y + s * 0.25;
  const mg = g.createRadialGradient(mx, my, 0, mx, my, s * 0.2);
  mg.addColorStop(0, 'rgba(255,248,230,0.95)');
  mg.addColorStop(0.25, 'rgba(255,240,210,0.9)');
  mg.addColorStop(0.3, 'rgba(255,240,210,0.25)');
  mg.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = mg;
  g.beginPath();
  g.arc(mx, my, s * 0.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(10,12,25,0.85)';
  g.beginPath();
  g.moveTo(x, y + s * 0.82);
  g.quadraticCurveTo(x + s * 0.5, y + s * 0.7, x + s, y + s * 0.8);
  g.lineTo(x + s, y + s);
  g.lineTo(x, y + s);
  g.fill();
  // hai bóng người
  const cx = x + s * 0.5;
  const base = y + s * 0.8;
  g.fillStyle = 'rgba(12,10,22,0.92)';
  const person = (px: number, h: number) => {
    g.beginPath();
    g.arc(px, base - h, s * 0.045, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(px - s * 0.06, base);
    g.quadraticCurveTo(px - s * 0.065, base - h * 0.75, px, base - h * 0.82);
    g.quadraticCurveTo(px + s * 0.065, base - h * 0.75, px + s * 0.06, base);
    g.fill();
  };
  person(cx - s * 0.06, s * 0.24);
  person(cx + s * 0.06, s * 0.21);
  // trái tim nhỏ
  g.fillStyle = 'rgba(255,120,140,0.9)';
  const hx = cx;
  const hy = base - s * 0.33;
  const hs = s * 0.018;
  g.beginPath();
  g.moveTo(hx, hy + hs);
  g.bezierCurveTo(hx - hs * 2, hy - hs * 0.5, hx - hs * 0.8, hy - hs * 2, hx, hy - hs * 0.8);
  g.bezierCurveTo(hx + hs * 0.8, hy - hs * 2, hx + hs * 2, hy - hs * 0.5, hx, hy + hs);
  g.fill();
}
