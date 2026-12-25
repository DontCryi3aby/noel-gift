import type { Experience } from '../story/Experience';

/** Thiệp Giáng sinh 1080×1350: khung cảnh cây thông hiện tại + tên hai người + lời chúc */
export async function makePostcard(x: Experience, message: string): Promise<Blob> {
  const shot = await x.engine.capture();
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  await Promise.all([
    document.fonts.load('400 120px "Great Vibes"'),
    document.fonts.load('italic 400 44px "Cormorant Garamond"'),
    document.fonts.load('500 40px "Cormorant Garamond"'),
    document.fonts.load('400 24px "Be Vietnam Pro"'),
  ]).catch(() => undefined);

  // nền: ảnh chụp khung cảnh (cắt vừa khung)
  const s = Math.max(W / shot.width, H / shot.height);
  const dw = shot.width * s;
  const dh = shot.height * s;
  g.drawImage(shot, (W - dw) / 2, (H - dh) / 2 - H * 0.04, dw, dh);

  const top = g.createLinearGradient(0, 0, 0, H * 0.28);
  top.addColorStop(0, 'rgba(5,11,24,0.75)');
  top.addColorStop(1, 'rgba(5,11,24,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, H * 0.28);
  const bottom = g.createLinearGradient(0, H * 0.55, 0, H);
  bottom.addColorStop(0, 'rgba(5,11,24,0)');
  bottom.addColorStop(0.55, 'rgba(5,11,24,0.78)');
  bottom.addColorStop(1, 'rgba(5,11,24,0.95)');
  g.fillStyle = bottom;
  g.fillRect(0, H * 0.55, W, H * 0.45);

  // viền vàng đôi
  g.strokeStyle = 'rgba(255,211,138,0.75)';
  g.lineWidth = 2;
  g.strokeRect(34, 34, W - 68, H - 68);
  g.strokeStyle = 'rgba(255,211,138,0.35)';
  g.lineWidth = 1;
  g.strokeRect(46, 46, W - 92, H - 92);
  const star = (cx: number, cy: number, r: number) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.28;
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  };
  g.fillStyle = '#ffd38a';
  [
    [34, 34],
    [W - 34, 34],
    [34, H - 34],
    [W - 34, H - 34],
  ].forEach(([px, py]) => star(px, py, 14));

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  // tiêu đề
  g.shadowColor = 'rgba(255,190,100,0.75)';
  g.shadowBlur = 28;
  g.fillStyle = '#ffd38a';
  g.font = '400 128px "Great Vibes", cursive';
  g.fillText(x.cfg.postcard.title, W / 2, 190);
  g.shadowBlur = 0;

  // tên hai người
  g.fillStyle = '#fff5e1';
  g.font = '500 44px "Cormorant Garamond", serif';
  const names = `${x.cfg.boyfriendName}  ♥  ${x.cfg.girlfriendName}`;
  g.fillText(names, W / 2, H - 300);

  // lời chúc
  g.font = 'italic 400 40px "Cormorant Garamond", serif';
  g.fillStyle = 'rgba(255,245,225,0.92)';
  const lines = wrap(g, message, W - 220);
  lines.slice(0, 3).forEach((ln, i) => g.fillText(ln, W / 2, H - 222 + i * 52));

  // chân thiệp
  g.font = '400 22px "Be Vietnam Pro", sans-serif';
  g.fillStyle = 'rgba(255,211,138,0.8)';
  const year = new Date().getFullYear();
  g.fillText(`GIÁNG SINH ${year}`.split('').join(' '), W / 2, H - 70);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.92));
}

function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > max && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
