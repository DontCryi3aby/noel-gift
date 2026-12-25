import { smoothstep } from '../utils/math';

/** Độ cao mặt tuyết. Khoảng trống giữa rừng & lối đi phẳng, xa dần thì nhấp nhô rồi dâng lên thành đồi. */
export function groundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const rolling =
    Math.sin(x * 0.075) * Math.cos(z * 0.068) * 0.9 +
    Math.sin(x * 0.19 + 1.3) * Math.sin(z * 0.16 + 0.4) * 0.35 +
    Math.sin((x + z) * 0.043) * 1.1;
  let k = smoothstep(9, 26, r);
  // lối đi của camera ở đầu phim (trục +z)
  const inPath = smoothstep(4, 9, z) * (1 - smoothstep(55, 70, z));
  k *= 1 - inPath * (1 - smoothstep(3.5, 12, Math.abs(x)));
  const rise = smoothstep(70, 230, r) * 7;
  return rolling * k + rise;
}
