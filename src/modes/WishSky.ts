import * as THREE from 'three';
import gsap from 'gsap';
import { GOLDS, type Experience } from '../story/Experience';
import type { Engine } from '../core/Engine';
import type { Sequence } from '../utils/Sequence';
import { load, save } from '../utils/storage';
import { pick, rand } from '../utils/math';

interface Wish {
  text: string;
  at: number;
  pos: [number, number, number];
}

const MAX = 300;

/** Make a Wish: điều ước hoá thành hạt sáng, bay lên trời và ở lại thành một ngôi sao mới (lưu trên máy) */
export class WishSky {
  flying = false;
  private wishes: Wish[] = load<Wish[]>('wishes', []);
  private geo = new THREE.BufferGeometry();
  private attr: THREE.BufferAttribute;
  private born: THREE.BufferAttribute;

  constructor(private engine: Engine) {
    this.attr = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3);
    this.born = new THREE.BufferAttribute(new Float32Array(MAX), 1);
    this.geo.setAttribute('position', this.attr);
    this.geo.setAttribute('aBorn', this.born);
    this.wishes.slice(-MAX).forEach((w, i) => {
      this.attr.setXYZ(i, ...w.pos);
      this.born.setX(i, -100);
    });
    this.geo.setDrawRange(0, Math.min(MAX, this.wishes.length));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: engine.uniforms.uTime, uPixelRatio: engine.uniforms.uPixelRatio },
      vertexShader: /* glsl */ `
        attribute float aBorn;
        uniform float uTime; uniform float uPixelRatio;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float age = uTime - aBorn;
          float flash = age < 3.0 ? 1.0 + 3.0 * exp(-age * 1.6) : 1.0;
          float tw = 0.75 + 0.25 * sin(uTime * 2.0 + position.x * 0.37);
          gl_PointSize = 9.0 * uPixelRatio * tw * flash;
          vA = tw;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          vec2 p = (gl_PointCoord - 0.5) * 2.0;
          float d = length(p);
          float a = exp(-d * d * 10.0) + 0.6 * (exp(-abs(p.x) * 12.0) * exp(-abs(p.y) * 2.2) + exp(-abs(p.y) * 12.0) * exp(-abs(p.x) * 2.2));
          gl_FragColor = vec4(vec3(2.6, 2.1, 1.3), clamp(a, 0.0, 1.0) * vA);
        }
      `,
    });
    const pts = new THREE.Points(this.geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -5;
    engine.scene.add(pts);
  }

  get count() {
    return this.wishes.length;
  }

  private addStar(pos: THREE.Vector3, text: string) {
    const i = this.wishes.length % MAX;
    this.wishes.push({ text, at: Date.now(), pos: [pos.x, pos.y, pos.z] });
    save('wishes', this.wishes.slice(-MAX));
    this.attr.setXYZ(i, pos.x, pos.y, pos.z);
    this.born.setX(i, this.engine.time);
    this.attr.needsUpdate = true;
    this.born.needsUpdate = true;
    this.geo.setDrawRange(0, Math.min(MAX, this.wishes.length));
  }

  async play(x: Experience, seq: Sequence, text: string) {
    this.flying = true;
    x.mode = 'wish';
    x.picker.enabled = false;
    x.ui.setDockEnabled(false);
    const saved = x.rig.getState();
    x.enterCinematic();
    try {
      const az = saved.az;
      const yaw = az + Math.PI + rand(-0.45, 0.45);
      const el = rand(0.36, 0.55);
      const R = 170;
      const end = new THREE.Vector3(Math.sin(yaw) * Math.cos(el) * R, Math.sin(el) * R, Math.cos(yaw) * Math.cos(el) * R);
      const start = new THREE.Vector3(Math.sin(az) * 2.6, 0.5, Math.cos(az) * 2.6);
      const dir = end.clone().normalize();
      const curve = new THREE.CatmullRomCurve3([
        start,
        start.clone().add(new THREE.Vector3(0, 2.5, 0)).addScaledVector(dir, 2),
        dir.clone().multiplyScalar(26).add(new THREE.Vector3(0, 14, 0)),
        dir.clone().multiplyScalar(90).add(new THREE.Vector3(0, 30, 0)),
        end,
      ]);
      const orb = x.makeOrb();
      orb.position.copy(start);
      orb.scale.setScalar(0.001);
      x.engine.scene.add(orb);
      x.audio.play('wish');
      x.ringPulse(new THREE.Vector3(start.x, 0, start.z), 4);
      seq.track(gsap.to(orb.scale, { x: 0.9, y: 0.9, z: 0.9, duration: 0.8, ease: 'power2.out' }));
      await seq.wait(0.7);
      const s = { u: 0 };
      const center = new THREE.Vector3();
      x.rig.setFollow(() => center.copy(orb.position).multiplyScalar(0.55), 2.2);
      const fly = gsap.to(s, {
        u: 1,
        duration: 4.6,
        ease: 'power1.in',
        onUpdate: () => {
          curve.getPointAt(s.u, orb.position);
          const d = orb.position.distanceTo(x.engine.camera.position);
          orb.scale.setScalar(0.9 + d * 0.02);
          for (let i = 0; i < 4; i++) {
            x.trail.emit({
              x: orb.position.x + (Math.random() - 0.5) * 0.2 * (1 + d * 0.02),
              y: orb.position.y + (Math.random() - 0.5) * 0.2 * (1 + d * 0.02),
              z: orb.position.z + (Math.random() - 0.5) * 0.2 * (1 + d * 0.02),
              vx: (Math.random() - 0.5) * 0.3,
              vy: -0.2,
              vz: (Math.random() - 0.5) * 0.3,
              life: 1.4 + Math.random(),
              size: (0.06 + Math.random() * 0.06) * (1 + d * 0.03),
              color: pick(GOLDS),
              shape: Math.random() < 0.3 ? 1 : 0,
            });
          }
        },
      });
      await seq.play(fly);
      x.engine.scene.remove(orb);
      (orb.material as THREE.SpriteMaterial).dispose();
      this.addStar(end, text);
      x.audio.play('chime');
      x.sparkles.burst(end, { count: 60, speed: 10, colors: GOLDS, shape: 1, size: [1.2, 2.6], life: [0.8, 1.6] });
      x.ui.toast('Mong điều em ước sẽ trở thành hiện thực.', 4200);
      await seq.wait(2.6);
      x.rig.setFollow(null);
      await seq.play(x.rig.tweenTo(saved, 2.6));
    } finally {
      this.flying = false;
      if (!seq.isCancelled) x.enterExplore(false);
    }
  }

  update(_dt: number) {
    /* sao điều ước tự lấp lánh trong shader */
  }
}
