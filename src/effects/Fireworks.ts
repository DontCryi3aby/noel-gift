import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { SparkleSystem } from './SparkleSystem';
import { rand, pick } from '../utils/math';

interface Rocket {
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  palette: THREE.Color[];
  heart: boolean;
}

const PALETTES = [
  ['#ffd38a', '#fff5e1', '#ffb347'],
  ['#ff5470', '#ffd38a', '#fff5e1'],
  ['#fff5e1', '#cfe3ff', '#ffd38a'],
  ['#ff8fab', '#ffd1dc', '#fff5e1'],
].map((p) => p.map((c) => new THREE.Color(c).multiplyScalar(2.4)));

/** Pháo hoa nhẹ nhàng ở phía xa, thỉnh thoảng nở thành hình trái tim */
export class Fireworks {
  readonly sys: SparkleSystem;
  active = false;
  onBurst?: (pos: THREE.Vector3) => void;
  private rockets: Rocket[] = [];
  private next = 0;
  private tmp = new THREE.Vector3();
  private dirX = new THREE.Vector3(1, 0, 0);
  private dirY = new THREE.Vector3(0, 1, 0);

  constructor(
    private engine: Engine,
    capacity: number,
  ) {
    this.sys = new SparkleSystem(engine, capacity, { gravity: -2.2, drag: 1.1, renderOrder: -6 });
  }

  start() {
    this.active = true;
    this.next = 0.2;
  }

  stop() {
    this.active = false;
  }

  /** Bắn một quả từ mặt đất lên điểm `to` */
  launch(to?: THREE.Vector3) {
    const cam = this.engine.camera;
    cam.getWorldDirection(this.tmp);
    const yaw = Math.atan2(this.tmp.x, this.tmp.z) + rand(-0.55, 0.55);
    const dist = rand(70, 105);
    const target =
      to ?? new THREE.Vector3(cam.position.x + Math.sin(yaw) * dist, rand(22, 40), cam.position.z + Math.cos(yaw) * dist);
    this.rockets.push({
      from: new THREE.Vector3(target.x + rand(-3, 3), target.y - rand(18, 24), target.z),
      to: target,
      t: 0,
      dur: rand(0.9, 1.3),
      palette: pick(PALETTES),
      heart: Math.random() < 0.28,
    });
  }

  private explode(r: Rocket) {
    const n = 170;
    // mặt phẳng hướng về camera cho pháo hoa trái tim
    const cam = this.engine.camera;
    this.dirX.set(1, 0, 0).applyQuaternion(cam.quaternion);
    this.dirY.set(0, 1, 0).applyQuaternion(cam.quaternion);
    for (let i = 0; i < n; i++) {
      let vx: number, vy: number, vz: number;
      if (r.heart) {
        const t = (i / n) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        const k = 0.5 * (0.92 + Math.random() * 0.12);
        vx = (this.dirX.x * hx + this.dirY.x * hy) * k;
        vy = (this.dirX.y * hx + this.dirY.y * hy) * k;
        vz = (this.dirX.z * hx + this.dirY.z * hy) * k;
      } else {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const sp = rand(7, 9.5);
        vx = s * Math.cos(th) * sp;
        vy = u * sp;
        vz = s * Math.sin(th) * sp;
      }
      this.sys.emit({
        x: r.to.x,
        y: r.to.y,
        z: r.to.z,
        vx,
        vy,
        vz,
        life: rand(1.6, 2.5),
        size: rand(0.45, 0.75),
        color: pick(r.palette),
        shape: Math.random() < 0.3 ? 1 : 0,
      });
    }
    // chớp sáng ở tâm
    this.sys.emit({ x: r.to.x, y: r.to.y, z: r.to.z, life: 0.35, size: 7, color: r.palette[0], shape: 0 });
    this.onBurst?.(r.to);
  }

  update(dt: number) {
    if (this.active) {
      this.next -= dt;
      if (this.next <= 0) {
        this.launch();
        this.next = rand(0.9, 2.1);
      }
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt;
      const k = Math.min(1, r.t / r.dur);
      const e = 1 - Math.pow(1 - k, 2);
      this.tmp.lerpVectors(r.from, r.to, e);
      this.sys.emit({
        x: this.tmp.x + rand(-0.1, 0.1),
        y: this.tmp.y,
        z: this.tmp.z + rand(-0.1, 0.1),
        vy: -1,
        life: 0.6,
        size: 0.35,
        color: r.palette[0],
        shape: 0,
      });
      if (k >= 1) {
        this.explode(r);
        this.rockets.splice(i, 1);
      }
    }
    this.sys.update();
  }
}
