import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Engine } from '../core/Engine';
import { groundHeight } from './terrain';
import { mulberry32, smoothstep, TAU, type RNG } from '../utils/math';

function paint(geo: THREE.BufferGeometry, fn: (x: number, y: number, z: number) => THREE.Color) {
  const p = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  for (let v = 0; v < p.count; v++) {
    const c = fn(p.getX(v), p.getY(v), p.getZ(v));
    colors[v * 3] = c.r;
    colors[v * 3 + 1] = c.g;
    colors[v * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Cây thông rừng low-poly: 5 tầng tán lõm nhẹ, đỉnh và mép phủ tuyết */
function pineGeometry(rng: RNG): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bark = new THREE.Color('#3a2618');
  const green = new THREE.Color('#0f3b2c');
  const green2 = new THREE.Color('#1a5440');
  const snow = new THREE.Color('#e3ebf8');
  const trunk = new THREE.CylinderGeometry(0.1, 0.17, 1.4, 6, 1);
  trunk.translate(0, 0.7, 0);
  paint(trunk, () => bark);
  parts.push(trunk);
  const tiers = 5;
  let y = 0.75;
  const tmp = new THREE.Color();
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = THREE.MathUtils.lerp(1.55, 0.42, t);
    const h = THREE.MathUtils.lerp(1.6, 1.05, t);
    const cone = new THREE.ConeGeometry(r, h, 9, 2, false);
    const p = cone.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < p.count; v++) {
      const local = (p.getY(v) + h / 2) / h;
      const x = p.getX(v);
      const z = p.getZ(v);
      const rr = Math.hypot(x, z);
      if (rr < 1e-4) continue;
      if (Math.abs(local - 0.5) < 0.01) {
        // lõm tầng giữa cho dáng mềm
        p.setX(v, x * 0.86);
        p.setZ(v, z * 0.86);
      } else if (local < 0.01) {
        // mép rủ xuống ngẫu nhiên
        p.setY(v, p.getY(v) - rng() * 0.18);
        const k = 1 + (rng() - 0.5) * 0.18;
        p.setX(v, x * k);
        p.setZ(v, z * k);
      }
    }
    cone.translate(0, y + h / 2, 0);
    const base = y;
    paint(cone, (_x, vy) => {
      const local = (vy - base) / h;
      tmp.copy(green).lerp(green2, local * 0.6);
      const s = Math.max(smoothstep(0.45, 0.95, local), local < 0.06 ? 0.55 : 0);
      return tmp.clone().lerp(snow, s * 0.88);
    });
    parts.push(cone);
    y += h * 0.52;
  }
  return mergeGeometries(parts)!;
}

/** Rừng thông bao quanh khoảng trống, chừa lối đi cho camera + dây đèn nhỏ trên vài cây gần */
export class Forest {
  readonly mesh: THREE.InstancedMesh;
  private lightsMat: THREE.ShaderMaterial;

  constructor(engine: Engine, count: number, lightCount: number) {
    const rng = mulberry32(2026);
    const geo = pineGeometry(rng);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const placed: { x: number; z: number; s: number }[] = [];
    let attempts = 0;
    while (placed.length < count && attempts < count * 80) {
      attempts++;
      const band = rng();
      const r = band < 0.45 ? 14.5 + rng() * 26 : band < 0.8 ? 40 + rng() * 55 : 95 + rng() * 85;
      const a = rng() * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (z > 6 && z < 64 && Math.abs(x) < (z > 38 ? 5.2 : 4.4)) continue;
      const s = r < 40 ? 0.85 + rng() * 0.8 : r < 95 ? 1.1 + rng() * 0.9 : 1.6 + rng() * 1.5;
      const minD = r < 40 ? 2.5 : r < 95 ? 3.4 : 5.2;
      let clash = false;
      for (const p of placed) {
        const d = minD * Math.max(1, (p.s + s) / 2.2);
        if ((p.x - x) ** 2 + (p.z - z) ** 2 < d * d) {
          clash = true;
          break;
        }
      }
      if (!clash) placed.push({ x, z, s });
    }
    // vài cây đứng dọc lối đi cho cảm giác đi xuyên rừng
    for (let z = 18; z < 62; z += 5.5) {
      for (const side of [-1, 1]) {
        const x = side * (5 + rng() * 2.5);
        const zz = z + rng() * 2.5;
        if (!placed.some((p) => (p.x - x) ** 2 + (p.z - zz) ** 2 < 6)) placed.push({ x, z: zz, s: 0.9 + rng() * 0.7 });
      }
    }

    this.mesh = new THREE.InstancedMesh(geo, mat, placed.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    placed.forEach((p, i) => {
      e.set((rng() - 0.5) * 0.06, rng() * TAU, (rng() - 0.5) * 0.06);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3(p.x, groundHeight(p.x, p.z) - 0.12, p.z),
        q,
        new THREE.Vector3(p.s, p.s * (0.92 + rng() * 0.3), p.s),
      );
      this.mesh.setMatrixAt(i, m);
      const b = 0.78 + rng() * 0.3;
      c.setRGB(b, b, b * 1.03);
      this.mesh.setColorAt(i, c);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.computeBoundingSphere();
    engine.scene.add(this.mesh);

    // dây đèn nhỏ quấn quanh những cây gần
    const near = placed.filter((p) => Math.hypot(p.x, p.z) < 44).sort(() => rng() - 0.5).slice(0, 38);
    const perTree = Math.max(6, Math.floor(lightCount / Math.max(1, near.length)));
    const total = near.length * perTree;
    const pos = new Float32Array(total * 3);
    const order = new Float32Array(total);
    const phase = new Float32Array(total);
    const col = new Float32Array(total * 3);
    const warm = [new THREE.Color('#ffd38a'), new THREE.Color('#ffe9c2'), new THREE.Color('#ffc46b'), new THREE.Color('#ff8a7a')];
    let k = 0;
    for (const p of near) {
      const turns = 3 + rng() * 1.5;
      const off = rng() * TAU;
      const gy = groundHeight(p.x, p.z);
      const zOrder = THREE.MathUtils.clamp(1 - (p.z + 30) / 100, 0, 1) * 0.75 + rng() * 0.2;
      for (let j = 0; j < perTree; j++) {
        const t = (j + rng() * 0.5) / perTree;
        const hy = 0.9 + t * 3.5;
        const rad = THREE.MathUtils.lerp(1.55, 0.18, t) * p.s * 1.02;
        const ang = off + t * turns * TAU;
        pos.set([p.x + Math.cos(ang) * rad, gy + hy * p.s, p.z + Math.sin(ang) * rad], k * 3);
        order[k] = zOrder + t * 0.05;
        phase[k] = rng();
        const cc = warm[rng() < 0.08 ? 3 : Math.floor(rng() * 3)];
        col.set([cc.r, cc.g, cc.b], k * 3);
        k++;
      }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    lg.setAttribute('aOrder', new THREE.BufferAttribute(order, 1));
    lg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    lg.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    this.lightsMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uViewportScale: engine.uniforms.uViewportScale,
        uReveal: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aOrder; attribute float aPhase; attribute vec3 aColor;
        uniform float uTime; uniform float uViewportScale; uniform float uReveal;
        varying vec3 vColor; varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = -mv.z;
          float on = smoothstep(aOrder, aOrder + 0.07, uReveal);
          float tw = 0.65 + 0.35 * sin(uTime * (0.8 + aPhase * 2.2) + aPhase * 40.0);
          gl_PointSize = max(0.16 * uViewportScale / dist, 1.6);
          vColor = aColor * tw * 2.6;
          float fog = exp(-pow(0.012 * dist, 2.0));
          vA = on * (0.25 + 0.75 * fog);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          a = a * a + smoothstep(0.16, 0.0, d);
          gl_FragColor = vec4(vColor, a * vA);
        }
      `,
    });
    const lights = new THREE.Points(lg, this.lightsMat);
    lights.frustumCulled = false;
    engine.scene.add(lights);
  }

  setLights(v: number) {
    this.lightsMat.uniforms.uReveal.value = v * 1.12;
  }
}
