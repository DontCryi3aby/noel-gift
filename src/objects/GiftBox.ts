import * as THREE from 'three';
import gsap from 'gsap';
import { glowTexture, shadowTexture } from '../utils/textures';

export interface GiftBoxOptions {
  size: number;
  box: string;
  ribbon: string;
  /** hào quang + đường viền nắp phát sáng */
  magic?: boolean;
  light?: boolean;
}

/** Hộp quà dựng bằng hình khối: vải nhung, ruy băng satin, nơ, khe nắp phát sáng */
export class GiftBox {
  readonly group = new THREE.Group();
  readonly body = new THREE.Group();
  readonly lidPivot = new THREE.Group();
  readonly proxy: THREE.Mesh;
  readonly light?: THREE.PointLight;
  readonly magic = { glow: 0, seam: 0, hover: 0 };
  private glow?: THREE.Sprite;
  private seamMat?: THREE.MeshBasicMaterial;
  private seamColor = new THREE.Color('#ffd38a');
  private shadow: THREE.Mesh;
  private boxMat: THREE.MeshPhysicalMaterial;
  readonly height: number;
  private t = Math.random() * 10;
  bob = 0;

  constructor(readonly opts: GiftBoxOptions) {
    const s = opts.size;
    const w = s;
    const d = s;
    const hb = s * 0.78;
    const hl = s * 0.2;
    this.height = hb + hl;
    this.boxMat = new THREE.MeshPhysicalMaterial({
      color: opts.box,
      roughness: 0.62,
      metalness: 0.05,
      sheen: 1,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(opts.box).lerp(new THREE.Color('#ffffff'), 0.45),
      envMapIntensity: 0.6,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: opts.ribbon,
      metalness: 0.75,
      roughness: 0.28,
      envMapIntensity: 1.3,
      emissive: new THREE.Color(opts.ribbon),
      emissiveIntensity: 0.06,
    });
    const rw = s * 0.16;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, hb, d), this.boxMat);
    base.position.y = hb / 2;
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(w * 1.012, hb * 1.004, rw), ribbonMat);
    bandA.position.y = hb / 2;
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(rw, hb * 1.004, d * 1.012), ribbonMat);
    bandB.position.y = hb / 2;
    this.body.add(base, bandA, bandB);

    // nắp: pivot ở mép sau để có thể bật mở theo bản lề
    this.lidPivot.position.set(0, hb, -d * 0.53);
    const lid = new THREE.Group();
    lid.position.set(0, 0, d * 0.53);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, hl, d * 1.06), this.boxMat);
    lidMesh.position.y = hl / 2;
    const lbA = new THREE.Mesh(new THREE.BoxGeometry(w * 1.072, hl * 1.02, rw), ribbonMat);
    lbA.position.y = hl / 2;
    const lbB = new THREE.Mesh(new THREE.BoxGeometry(rw, hl * 1.02, d * 1.072), ribbonMat);
    lbB.position.y = hl / 2;
    lid.add(lidMesh, lbA, lbB);
    // nơ
    const bow = new THREE.Group();
    bow.position.y = hl;
    const loopGeo = new THREE.TorusGeometry(s * 0.16, s * 0.04, 10, 28);
    const loopL = new THREE.Mesh(loopGeo, ribbonMat);
    loopL.scale.set(1.35, 0.62, 1.7);
    loopL.position.set(-s * 0.16, s * 0.1, 0);
    loopL.rotation.set(0.4, 0.38, 0.62);
    const loopR = loopL.clone();
    loopR.position.x = s * 0.16;
    loopR.rotation.set(0.4, -0.38, -0.62);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(s * 0.065, 14, 10), ribbonMat);
    knot.position.y = s * 0.04;
    knot.scale.set(1.2, 0.9, 1);
    const tailGeo = new THREE.BoxGeometry(s * 0.09, s * 0.012, s * 0.32);
    const tailA = new THREE.Mesh(tailGeo, ribbonMat);
    tailA.position.set(-s * 0.07, s * 0.012, s * 0.14);
    tailA.rotation.set(0.1, 0.45, 0);
    const tailB = tailA.clone();
    tailB.position.x = s * 0.07;
    tailB.rotation.set(0.1, -0.45, 0);
    bow.add(loopL, loopR, knot, tailA, tailB);
    lid.add(bow);
    this.lidPivot.add(lid);
    this.body.add(this.lidPivot);

    if (opts.magic) {
      this.seamMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: true });
      const seam = new THREE.Mesh(new THREE.BoxGeometry(w * 1.0, s * 0.025, d * 1.0), this.seamMat);
      seam.position.y = hb + s * 0.005;
      this.body.add(seam);
      this.glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(),
          color: new THREE.Color(1.0, 0.75, 0.4),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0,
        }),
      );
      this.glow.scale.setScalar(s * 5.2);
      this.glow.position.y = hb * 0.7;
      this.glow.renderOrder = 4;
      this.body.add(this.glow);
    }
    if (opts.light) {
      this.light = new THREE.PointLight('#ffcf8a', 0, 0, 1.4);
      this.light.position.set(0, hb + 0.3, s * 0.6);
      this.body.add(this.light);
    }

    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(s * 2.2, s * 2.2),
      new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.55 }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.01;

    this.group.add(this.body, this.shadow);

    this.proxy = new THREE.Mesh(
      new THREE.SphereGeometry(s * 1.35, 12, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.proxy.position.y = this.height * 0.55;
    this.group.add(this.proxy);
  }

  /** Bóng mờ dưới hộp — tắt khi hộp đang bay */
  setShadow(v: number) {
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.55 * v;
    this.shadow.visible = v > 0.01;
  }

  setHover(on: boolean) {
    gsap.to(this.magic, { hover: on ? 1 : 0, duration: 0.35, overwrite: 'auto' });
  }

  /** Nắp bật lên và bay đi */
  popLid(): gsap.core.Timeline {
    const tl = gsap.timeline();
    tl.to(this.lidPivot.position, { y: '+=1.6', z: '-=0.5', duration: 1.1, ease: 'power2.out' }, 0);
    tl.to(this.lidPivot.rotation, { x: -2.2, z: 0.6, duration: 1.1, ease: 'power2.out' }, 0);
    tl.to(this.lidPivot.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.5, ease: 'power2.in' }, 0.7);
    return tl;
  }

  /** Nắp mở theo bản lề */
  openHinge(): gsap.core.Timeline {
    const tl = gsap.timeline();
    tl.to(this.lidPivot.rotation, { x: -1.95, duration: 1.2, ease: 'back.out(1.6)' }, 0);
    return tl;
  }

  resetLid() {
    gsap.killTweensOf([this.lidPivot.position, this.lidPivot.rotation, this.lidPivot.scale]);
    this.lidPivot.position.set(0, this.opts.size * 0.78, -this.opts.size * 0.53);
    this.lidPivot.rotation.set(0, 0, 0);
    this.lidPivot.scale.setScalar(1);
  }

  /** Rung nhẹ trước khi mở */
  shake(duration = 0.7) {
    const tl = gsap.timeline();
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const k = (i + 1) / steps;
      tl.to(this.body.rotation, { z: (i % 2 ? -1 : 1) * 0.06 * k, x: (i % 2 ? 1 : -1) * 0.03 * k, duration: duration / steps, ease: 'sine.inOut' });
    }
    tl.to(this.body.rotation, { z: 0, x: 0, duration: 0.12 });
    return tl;
  }

  update(dt: number) {
    this.t += dt;
    const m = this.magic;
    this.body.position.y = this.bob * (0.08 * Math.sin(this.t * 1.6) + 0.12);
    this.body.rotation.y += dt * 0.25 * this.bob;
    const pulse = 0.82 + 0.18 * Math.sin(this.t * 2.4);
    if (this.seamMat) this.seamMat.color.copy(this.seamColor).multiplyScalar((m.seam * pulse + m.hover * 0.6) * 4);
    if (this.glow) (this.glow.material as THREE.SpriteMaterial).opacity = Math.min(0.8, m.glow * (0.26 + 0.12 * pulse) + m.hover * 0.2);
    if (this.light) this.light.intensity = (m.glow * 2.2 + m.hover * 0.8) * pulse;
    this.boxMat.emissive.setRGB(0.25, 0.12, 0.04).multiplyScalar(m.hover * 0.6);
  }
}
