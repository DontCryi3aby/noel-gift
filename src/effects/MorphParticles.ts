import * as THREE from 'three';
import gsap from 'gsap';
import type { Engine } from '../core/Engine';
import { mulberry32 } from '../utils/math';

export interface MorphOptions {
  duration?: number;
  /** số vòng xoắn (số nguyên để điểm cuối khớp tuyệt đối) */
  swirl?: number;
  bulge?: number;
  lift?: number;
  noise?: number;
  stagger?: number;
  ease?: string;
}

/**
 * Hệ hạt biến hình trên GPU: hộp quà → cây thông → trái tim → tên em...
 * Mỗi hình là một Float32Array vị trí; shader nội suy theo quỹ đạo xoắn ốc quanh trục cây.
 */
export class MorphParticles {
  readonly points: THREE.Points;
  readonly material: THREE.ShaderMaterial;
  readonly count: number;
  current = '';
  private shapes = new Map<string, Float32Array>();
  private aStart: THREE.BufferAttribute;
  private aTarget: THREE.BufferAttribute;
  private morphTween: gsap.core.Tween | null = null;

  constructor(engine: Engine, count: number, palette: { color: string; weight: number }[], seed = 1) {
    this.count = count;
    const rng = mulberry32(seed);
    const geo = new THREE.BufferGeometry();
    const zeros = new Float32Array(count * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(zeros, 3));
    this.aStart = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.aTarget = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.aStart.setUsage(THREE.DynamicDrawUsage);
    this.aTarget.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aStart', this.aStart);
    geo.setAttribute('aTarget', this.aTarget);
    const rnd = new Float32Array(count * 4);
    const col = new Float32Array(count * 3);
    const total = palette.reduce((s, p) => s + p.weight, 0);
    const cols = palette.map((p) => ({ c: new THREE.Color(p.color), w: p.weight / total }));
    for (let i = 0; i < count; i++) {
      rnd.set([rng(), rng(), rng(), rng()], i * 4);
      let r = rng();
      let c = cols[0].c;
      for (const p of cols) {
        if (r < p.w) {
          c = p.c;
          break;
        }
        r -= p.w;
      }
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uViewportScale: engine.uniforms.uViewportScale,
        uProgress: { value: 1 },
        uSwirl: { value: 0 },
        uBulge: { value: 0 },
        uLift: { value: 0 },
        uNoise: { value: 0 },
        uStagger: { value: 0 },
        uCenter: { value: new THREE.Vector3() },
        uSize: { value: 0.05 },
        uOpacity: { value: 1 },
        uBrightness: { value: 1 },
        uTwinkle: { value: 0.6 },
        uTint: { value: new THREE.Color('#ffd38a') },
        uTintAmount: { value: 0 },
        uBeat: { value: 0 },
        uDrift: { value: 0.03 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aStart;
        attribute vec3 aTarget;
        attribute vec4 aRand;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uViewportScale;
        uniform float uProgress;
        uniform float uSwirl;
        uniform float uBulge;
        uniform float uLift;
        uniform float uNoise;
        uniform float uStagger;
        uniform vec3 uCenter;
        uniform float uSize;
        uniform float uOpacity;
        uniform float uBrightness;
        uniform float uTwinkle;
        uniform vec3 uTint;
        uniform float uTintAmount;
        uniform float uBeat;
        uniform float uDrift;
        varying vec3 vColor;
        varying float vAlpha;

        const float PI = 3.14159265;
        const float TAU = 6.2831853;

        void main() {
          float delay = aRand.x * uStagger;
          float p = clamp((uProgress - delay) / max(1.0 - uStagger, 0.0001), 0.0, 1.0);
          float e = p < 0.5 ? 4.0 * p * p * p : 1.0 - pow(-2.0 * p + 2.0, 3.0) * 0.5;
          float bump = sin(e * PI);

          vec3 a = aStart - uCenter;
          vec3 b = aTarget - uCenter;
          float ra = length(a.xz);
          float rb = length(b.xz);
          float aa = atan(a.z, a.x);
          float ab = atan(b.z, b.x);
          float d = mod(ab - aa + PI, TAU) - PI;
          float dir = aRand.y > 0.5 ? 1.0 : -1.0;
          float ang = aa + (d + dir * uSwirl * TAU) * e;
          float rad = mix(ra, rb, e) + bump * uBulge * (0.55 + 0.9 * aRand.z);
          float h = mix(a.y, b.y, e) + bump * uLift * (0.4 + aRand.w);
          vec3 pos = uCenter + vec3(cos(ang) * rad, h, sin(ang) * rad);

          pos += uNoise * bump * vec3(
            sin(uTime * 1.3 + aRand.w * 6.0 + pos.y * 0.8),
            sin(uTime * 1.1 + aRand.y * 5.0 + pos.x * 0.7),
            cos(uTime * 1.2 + aRand.x * 7.0 + pos.z * 0.6)) * 0.5;
          pos += uDrift * vec3(
            sin(uTime * 0.7 + aRand.w * 10.0),
            cos(uTime * 0.9 + aRand.y * 9.0),
            sin(uTime * 0.8 + aRand.x * 8.0));
          pos = uCenter + (pos - uCenter) * (1.0 + uBeat);

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 1.0 - uTwinkle + uTwinkle * (0.5 + 0.5 * sin(uTime * (1.4 + aRand.z * 3.2) + aRand.w * TAU));
          float size = uSize * (0.45 + aRand.z * 1.1) * (1.0 + bump * 0.5);
          float dist = -mv.z;
          gl_PointSize = clamp(size * uViewportScale / dist, 1.0, 48.0);
          vec3 c = mix(aColor, uTint, uTintAmount * (0.55 + 0.45 * aRand.w));
          vColor = c * uBrightness * tw * (1.0 + bump * 0.35);
          // hạt quá gần camera mờ dần để không loá màn hình
          vAlpha = uOpacity * smoothstep(0.8, 3.2, dist);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          a = a * a;
          float core = smoothstep(0.16, 0.0, d);
          gl_FragColor = vec4(vColor * (1.0 + core * 0.6), (a + core * 0.5) * vAlpha);
        }
      `,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    engine.scene.add(this.points);
  }

  get u() {
    return this.material.uniforms;
  }

  addShape(name: string, positions: Float32Array) {
    if (positions.length !== this.count * 3) throw new Error(`shape ${name} has wrong size`);
    this.shapes.set(name, positions);
  }

  getShape(name: string) {
    return this.shapes.get(name);
  }

  /** Đặt ngay lập tức về một hình */
  snap(name: string) {
    const s = this.shapes.get(name);
    if (!s) return;
    this.morphTween?.kill();
    this.morphTween = null;
    (this.aStart.array as Float32Array).set(s);
    (this.aTarget.array as Float32Array).set(s);
    this.aStart.needsUpdate = true;
    this.aTarget.needsUpdate = true;
    this.u.uProgress.value = 1;
    this.u.uBulge.value = 0;
    this.u.uLift.value = 0;
    this.u.uNoise.value = 0;
    this.current = name;
  }

  morph(name: string, o: MorphOptions = {}): gsap.core.Tween {
    const target = this.shapes.get(name);
    const from = this.shapes.get(this.current);
    if (!target) throw new Error(`unknown shape ${name}`);
    this.morphTween?.kill();
    (this.aStart.array as Float32Array).set(from ?? target);
    (this.aTarget.array as Float32Array).set(target);
    this.aStart.needsUpdate = true;
    this.aTarget.needsUpdate = true;
    const u = this.u;
    u.uSwirl.value = Math.round(o.swirl ?? 1);
    u.uBulge.value = o.bulge ?? 1;
    u.uLift.value = o.lift ?? 0.5;
    u.uNoise.value = o.noise ?? 0.3;
    u.uStagger.value = o.stagger ?? 0.3;
    u.uProgress.value = 0;
    this.current = name;
    const tw = gsap.to(u.uProgress, {
      value: 1,
      duration: o.duration ?? 4,
      ease: o.ease ?? 'none',
      onComplete: () => {
        if (this.morphTween === tw) this.morphTween = null;
      },
    });
    this.morphTween = tw;
    return tw;
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
    this.points.removeFromParent();
  }
}
