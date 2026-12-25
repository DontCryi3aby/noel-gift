import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { rand } from '../utils/math';

export type SparkleShape = 0 | 1 | 2; // 0: chấm sáng, 1: sao 4 cánh, 2: trái tim

export interface EmitParams {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life?: number;
  size?: number;
  color: THREE.Color;
  shape?: SparkleShape;
}

export interface BurstOptions {
  count?: number;
  speed?: number;
  speedJitter?: number;
  up?: number;
  life?: [number, number];
  size?: [number, number];
  colors: THREE.Color[];
  shape?: SparkleShape | 'mix';
  spread?: number;
}

/**
 * Hệ hạt dùng chung (vệt sáng xe tuần lộc, pháo hoa, lấp lánh khi khám phá...).
 * Ring buffer + vật lý tính trong shader => chỉ upload phần buffer vừa phát.
 */
export class SparkleSystem {
  readonly points: THREE.Points;
  readonly material: THREE.ShaderMaterial;
  private head = 0;
  private dirtyMin = Infinity;
  private dirtyMax = -1;
  private wrapped = false;
  private pos: THREE.BufferAttribute;
  private vel: THREE.BufferAttribute;
  private data: THREE.BufferAttribute;
  private col: THREE.BufferAttribute;

  constructor(
    private engine: Engine,
    readonly capacity: number,
    opts: { gravity?: number; drag?: number; sizeScale?: number; renderOrder?: number } = {},
  ) {
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.vel = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const d = new Float32Array(capacity * 4);
    for (let i = 0; i < capacity; i++) d[i * 4] = -1000; // chưa sinh
    this.data = new THREE.BufferAttribute(d, 4).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('aVelocity', this.vel);
    g.setAttribute('aData', this.data);
    g.setAttribute('aColor', this.col);
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uViewportScale: engine.uniforms.uViewportScale,
        uGravity: { value: opts.gravity ?? -0.4 },
        uDrag: { value: opts.drag ?? 0.8 },
        uSizeScale: { value: opts.sizeScale ?? 1 },
        uOpacity: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aVelocity;
        attribute vec4 aData; // birth, life, size, shape
        attribute vec3 aColor;
        uniform float uTime; uniform float uViewportScale; uniform float uGravity; uniform float uDrag;
        uniform float uSizeScale; uniform float uOpacity;
        varying vec3 vColor; varying float vAlpha; varying float vShape; varying float vRot;
        void main() {
          float age = uTime - aData.x;
          float t = age / aData.y;
          if (t < 0.0 || t > 1.0) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            vAlpha = 0.0;
            return;
          }
          float f = uDrag > 0.0 ? (1.0 - exp(-uDrag * age)) / uDrag : age;
          vec3 p = position + aVelocity * f + vec3(0.0, 0.5 * uGravity * age * age, 0.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float fade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.5, 1.0, t));
          float tw = 0.7 + 0.3 * sin(age * 18.0 + aData.x * 13.0);
          gl_PointSize = clamp(aData.z * uSizeScale * uViewportScale / -mv.z * (1.0 - 0.45 * t), 0.0, 120.0);
          vColor = aColor * tw;
          vAlpha = fade * uOpacity;
          vShape = aData.w;
          vRot = aData.x * 7.0 + age * 1.5;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha; varying float vShape; varying float vRot;
        void main() {
          vec2 p = (gl_PointCoord - 0.5) * 2.0;
          float a;
          if (vShape < 0.5) {
            float d = length(p);
            a = smoothstep(1.0, 0.0, d);
            a = a * a + smoothstep(0.3, 0.0, d);
          } else if (vShape < 1.5) {
            float c = cos(vRot * 0.3), s = sin(vRot * 0.3);
            vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
            float d = length(q);
            float core = exp(-d * d * 18.0);
            float rays = exp(-abs(q.x) * 16.0) * exp(-abs(q.y) * 2.2) + exp(-abs(q.y) * 16.0) * exp(-abs(q.x) * 2.2);
            a = clamp(core + rays * 0.9, 0.0, 1.0) * smoothstep(1.0, 0.75, d);
          } else {
            vec2 q = p * 1.25;
            q.y = -q.y + 0.25;
            float f = pow(q.x * q.x + q.y * q.y - 1.0, 3.0) - q.x * q.x * q.y * q.y * q.y;
            a = smoothstep(0.06, -0.06, f);
          }
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor, a * vAlpha);
        }
      `,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = opts.renderOrder ?? 9;
    engine.scene.add(this.points);
  }

  emit(p: EmitParams) {
    const i = this.head;
    this.head = (this.head + 1) % this.capacity;
    if (this.head === 0) this.wrapped = true;
    this.pos.setXYZ(i, p.x, p.y, p.z);
    this.vel.setXYZ(i, p.vx ?? 0, p.vy ?? 0, p.vz ?? 0);
    this.data.setXYZW(i, this.engine.time, p.life ?? 1.5, p.size ?? 0.08, p.shape ?? 0);
    this.col.setXYZ(i, p.color.r, p.color.g, p.color.b);
    if (i < this.dirtyMin) this.dirtyMin = i;
    if (i > this.dirtyMax) this.dirtyMax = i;
  }

  burst(origin: THREE.Vector3, o: BurstOptions) {
    const n = o.count ?? 40;
    const speed = o.speed ?? 1.5;
    for (let i = 0; i < n; i++) {
      // hướng ngẫu nhiên đều trên mặt cầu
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const sp = speed * (1 - (o.speedJitter ?? 0.5) * Math.random());
      const spread = o.spread ?? 0.05;
      this.emit({
        x: origin.x + (Math.random() - 0.5) * spread,
        y: origin.y + (Math.random() - 0.5) * spread,
        z: origin.z + (Math.random() - 0.5) * spread,
        vx: r * Math.cos(th) * sp,
        vy: u * sp + (o.up ?? 0),
        vz: r * Math.sin(th) * sp,
        life: rand(...(o.life ?? [0.8, 1.6])),
        size: rand(...(o.size ?? [0.05, 0.12])),
        color: o.colors[Math.floor(Math.random() * o.colors.length)],
        shape: o.shape === 'mix' ? ((Math.random() < 0.5 ? 0 : 1) as SparkleShape) : (o.shape ?? 1),
      });
    }
  }

  update() {
    if (this.dirtyMax < 0) return;
    const attrs = [this.pos, this.vel, this.data, this.col];
    for (const a of attrs) {
      a.clearUpdateRanges();
      if (!this.wrapped && this.dirtyMax >= this.dirtyMin) {
        a.addUpdateRange(this.dirtyMin * a.itemSize, (this.dirtyMax - this.dirtyMin + 1) * a.itemSize);
      }
      a.needsUpdate = true;
    }
    this.dirtyMin = Infinity;
    this.dirtyMax = -1;
    this.wrapped = false;
  }
}
