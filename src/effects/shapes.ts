import * as THREE from 'three';
import { mulberry32 } from '../utils/math';

/** Các điểm ngẫu nhiên trong một hộp */
export function boxShape(count: number, center: THREE.Vector3, size: THREE.Vector3, seed = 5): Float32Array {
  const rng = mulberry32(seed);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i * 3] = center.x + (rng() - 0.5) * size.x;
    out[i * 3 + 1] = center.y + (rng() - 0.5) * size.y;
    out[i * 3 + 2] = center.z + (rng() - 0.5) * size.z;
  }
  return out;
}

/** Đám mây hạt hình cầu (dùng khi tan / bay đi) */
export function sphereShape(count: number, center: THREE.Vector3, radius: number, seed = 8): Float32Array {
  const rng = mulberry32(seed);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = rng() * 2 - 1;
    const th = rng() * Math.PI * 2;
    const r = Math.cbrt(rng()) * radius;
    const s = Math.sqrt(1 - u * u);
    out[i * 3] = center.x + s * Math.cos(th) * r;
    out[i * 3 + 1] = center.y + u * r;
    out[i * 3 + 2] = center.z + s * Math.sin(th) * r;
  }
  return out;
}

const heartF = (x: number, y: number, z: number) => {
  // (x² + 9/4·d² + y² − 1)³ − x²·y³ − 9/80·d²·y³  (y lên trên, d là bề dày)
  const a = x * x + 2.25 * z * z + y * y - 1;
  return a * a * a - x * x * y * y * y - 0.1125 * z * z * y * y * y;
};

/**
 * Trái tim 3D: 72% hạt nằm sát bề mặt (viền sắc nét), còn lại lấp đầy bên trong.
 * `yaw` xoay mặt trái tim về phía camera.
 */
export function heartShape(count: number, center: THREE.Vector3, scale: number, yaw = 0, seed = 13): Float32Array {
  const rng = mulberry32(seed);
  const out = new Float32Array(count * 3);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  let i = 0;
  let guard = 0;
  while (i < count && guard++ < count * 400) {
    const x = (rng() * 2 - 1) * 1.35;
    const y = (rng() * 2 - 1) * 1.35 + 0.05;
    const z = (rng() * 2 - 1) * 0.85;
    if (heartF(x, y, z) > 0) continue;
    const shell = i < count * 0.72;
    if (shell && heartF(x * 1.07, y * 1.07, z * 1.07) <= 0) continue;
    // xoay quanh trục đứng: trục z (bề dày) hướng về camera
    const wx = x * cy + z * sy;
    const wz = -x * sy + z * cy;
    out[i * 3] = center.x + wx * scale;
    out[i * 3 + 1] = center.y + y * scale;
    out[i * 3 + 2] = center.z + wz * scale;
    i++;
  }
  for (; i < count; i++) out.set([center.x, center.y, center.z], i * 3);
  return out;
}

/**
 * Lấy mẫu điểm từ chữ được vẽ trên canvas.
 * Trả về toạ độ 2D chuẩn hoá: rộng 1 đơn vị, tâm ở gốc, kèm tỉ lệ cao/rộng.
 */
export function sampleText(text: string, fontFamily: string, count: number, seed = 21) {
  const W = 2048;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  let size = 420;
  g.font = `400 ${size}px ${fontFamily}`;
  const measured = g.measureText(text).width || 1;
  size = Math.min(420, (size * W * 0.86) / measured);
  g.font = `400 ${size}px ${fontFamily}`;
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2);
  const data = g.getImageData(0, 0, W, H).data;
  const pts: number[] = [];
  const step = 2;
  let minX = W;
  let maxX = 0;
  let minY = H;
  let maxY = 0;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (data[(y * W + x) * 4 + 3] > 140) {
        pts.push(x, y);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const out = new Float32Array(count * 2);
  if (pts.length === 0) return { points: out, aspect: 0.3 };
  const rng = mulberry32(seed);
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const n = pts.length / 2;
  for (let i = 0; i < count; i++) {
    const k = Math.floor(rng() * n);
    const px = pts[k * 2] + (rng() - 0.5) * step;
    const py = pts[k * 2 + 1] + (rng() - 0.5) * step;
    out[i * 2] = (px - cx) / bw;
    out[i * 2 + 1] = -(py - cy) / bw;
  }
  return { points: out, aspect: bh / bw };
}

/** Đặt chữ đã lấy mẫu vào không gian 3D, quay mặt về phía một điểm nhìn */
export function placeText2D(
  pts: Float32Array,
  count: number,
  center: THREE.Vector3,
  facing: THREE.Vector3,
  width: number,
  depth = 0.35,
  seed = 34,
): Float32Array {
  const rng = mulberry32(seed);
  const normal = facing.clone().sub(center).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), normal).normalize();
  const up = new THREE.Vector3().crossVectors(normal, right).normalize();
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = pts[i * 2] * width;
    const y = pts[i * 2 + 1] * width;
    const d = (rng() - 0.5) * depth;
    out[i * 3] = center.x + right.x * x + up.x * y + normal.x * d;
    out[i * 3 + 1] = center.y + right.y * x + up.y * y + normal.y * d;
    out[i * 3 + 2] = center.z + right.z * x + up.z * y + normal.z * d;
  }
  return out;
}
