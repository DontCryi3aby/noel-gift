import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Engine } from '../core/Engine';
import { groundHeight } from './terrain';
import { glowTexture } from '../utils/textures';
import { mulberry32, smoothstep } from '../utils/math';

/** Hai hàng đèn lồng nhỏ dọc lối đi — lần lượt bừng sáng khi camera đi qua */
export class Lanterns {
  private cores: THREE.InstancedMesh;
  private glows: THREE.InstancedMesh;
  private glass: THREE.InstancedMesh;
  private haloAttr: THREE.BufferAttribute;
  private orders: number[] = [];
  private reveal = 0;
  private warm = new THREE.Color('#ffc978');
  private tmp = new THREE.Color();
  private count: number;

  constructor(engine: Engine) {
    const rng = mulberry32(9);
    const spots: THREE.Vector3[] = [];
    for (let z = 14; z <= 46; z += 4) {
      for (const side of [-1, 1]) {
        const x = side * (1.75 + rng() * 0.35);
        const zz = z + (side > 0 ? 1.6 : 0) + rng() * 0.6;
        spots.push(new THREE.Vector3(x, groundHeight(x, zz), zz));
        this.orders.push(1 - (zz - 12) / 38);
      }
    }
    this.count = spots.length;
    const S = 1.35;

    const base = new THREE.CylinderGeometry(0.12, 0.14, 0.05, 8);
    base.translate(0, 0.025, 0);
    const roof = new THREE.ConeGeometry(0.16, 0.13, 6);
    roof.translate(0, 0.36, 0);
    const ring = new THREE.TorusGeometry(0.04, 0.009, 6, 14);
    ring.translate(0, 0.46, 0);
    const posts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const p = new THREE.CylinderGeometry(0.008, 0.008, 0.26, 4);
      p.translate(Math.cos(a) * 0.095, 0.18, Math.sin(a) * 0.095);
      posts.push(p);
    }
    const frameGeo = mergeGeometries([base, roof, ring, ...posts])!;
    const frames = new THREE.InstancedMesh(
      frameGeo,
      new THREE.MeshStandardMaterial({ color: '#1f1a17', metalness: 0.7, roughness: 0.45 }),
      this.count,
    );
    const glassGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.26, 8, 1, true);
    glassGeo.translate(0, 0.18, 0);
    const glass = (this.glass = new THREE.InstancedMesh(
      glassGeo,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.6, 0.3), transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
      this.count,
    ));
    const coreGeo = new THREE.SphereGeometry(0.045, 10, 8);
    coreGeo.scale(1, 1.6, 1);
    coreGeo.translate(0, 0.17, 0);
    this.cores = new THREE.InstancedMesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), this.count);
    const glowGeo = new THREE.PlaneGeometry(2.8, 2.8);
    glowGeo.rotateX(-Math.PI / 2);
    glowGeo.translate(0, 0.03, 0);
    this.glows = new THREE.InstancedMesh(
      glowGeo,
      new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      this.count,
    );
    this.glows.renderOrder = 2;

    const m = new THREE.Matrix4();
    const halo = new Float32Array(this.count * 3);
    spots.forEach((p, i) => {
      m.compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI), new THREE.Vector3(S, S, S));
      frames.setMatrixAt(i, m);
      glass.setMatrixAt(i, m);
      this.cores.setMatrixAt(i, m);
      this.glows.setMatrixAt(i, m);
      this.cores.setColorAt(i, this.tmp.setRGB(0, 0, 0));
      this.glows.setColorAt(i, this.tmp.setRGB(0, 0, 0));
      glass.setColorAt(i, this.tmp.setRGB(0.12, 0.12, 0.12));
      halo.set([p.x, p.y + 0.17 * S, p.z], i * 3);
    });
    [frames, glass, this.cores, this.glows].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      engine.scene.add(im);
    });

    // quầng sáng quanh ngọn lửa
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(halo, 3));
    this.haloAttr = new THREE.BufferAttribute(new Float32Array(this.count), 1);
    hg.setAttribute('aBright', this.haloAttr);
    const hm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uViewportScale: engine.uniforms.uViewportScale },
      vertexShader: /* glsl */ `
        attribute float aBright; uniform float uViewportScale; varying float vB;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 1.1 * uViewportScale / -mv.z;
          vB = aBright;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vB;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = pow(smoothstep(0.5, 0.0, d), 2.2);
          gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * 1.4, a * vB * 0.55);
        }
      `,
    });
    const pts = new THREE.Points(hg, hm);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    engine.scene.add(pts);
  }

  setReveal(v: number) {
    this.reveal = v;
  }

  update(t: number) {
    for (let i = 0; i < this.count; i++) {
      const o = this.orders[i];
      const b = smoothstep(o * 0.9, o * 0.9 + 0.1, this.reveal);
      const flick = 0.86 + 0.14 * Math.sin(t * 11 + i * 3.1) * Math.sin(t * 6.7 + i);
      const k = b * flick;
      this.cores.setColorAt(i, this.tmp.copy(this.warm).multiplyScalar(3.4 * k));
      this.glows.setColorAt(i, this.tmp.copy(this.warm).multiplyScalar(0.55 * k));
      const g = 0.12 + 1.1 * k;
      this.glass.setColorAt(i, this.tmp.setRGB(g, g, g));
      this.haloAttr.setX(i, k);
    }
    if (this.glass.instanceColor) this.glass.instanceColor.needsUpdate = true;
    if (this.cores.instanceColor) this.cores.instanceColor.needsUpdate = true;
    if (this.glows.instanceColor) this.glows.instanceColor.needsUpdate = true;
    this.haloAttr.needsUpdate = true;
  }
}
