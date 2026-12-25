import * as THREE from 'three';
import gsap from 'gsap';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glowTexture } from '../../utils/textures';
import { clamp, easeOutBack, mulberry32 } from '../../utils/math';
import { drawPlaceholderArt } from '../../utils/placeholderArt';

export type OrnamentKind = 'photo' | 'reason' | 'wish' | 'letter' | 'snowflake' | 'secret';

let shared: ReturnType<typeof makeShared> | null = null;

function makeShared() {
  const heart = new THREE.Shape();
  heart.moveTo(5, 5);
  heart.bezierCurveTo(5, 5, 4, 0, 0, 0);
  heart.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  heart.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
  heart.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  heart.bezierCurveTo(16, 7, 16, 0, 10, 0);
  heart.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const heartGeo = new THREE.ExtrudeGeometry(heart, { depth: 4, bevelEnabled: true, bevelThickness: 2, bevelSize: 1.6, bevelSegments: 4, curveSegments: 18 });
  heartGeo.center();
  heartGeo.rotateZ(Math.PI);
  heartGeo.scale(0.013, 0.013, 0.013);

  const flake: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const rot = new THREE.Matrix4().makeRotationZ((k / 6) * Math.PI * 2);
    const arm = new THREE.BoxGeometry(0.2, 0.024, 0.02).translate(0.1, 0, 0);
    flake.push(arm.applyMatrix4(rot));
    for (const [x, len] of [[0.1, 0.075], [0.155, 0.055]] as [number, number][]) {
      for (const s of [-1, 1]) {
        const b = new THREE.BoxGeometry(len, 0.018, 0.018).translate(len / 2, 0, 0);
        b.applyMatrix4(new THREE.Matrix4().makeRotationZ(s * 0.85));
        b.translate(x, 0, 0);
        flake.push(b.applyMatrix4(rot));
      }
    }
    const tip = new THREE.OctahedronGeometry(0.022).translate(0.205, 0, 0);
    flake.push(tip.applyMatrix4(rot));
  }
  flake.push(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 6).rotateX(Math.PI / 2));
  const flakeGeo = mergeGeometries(flake.map((g) => (g.index ? g.toNonIndexed() : g)))!;

  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.22, 0.15);
  flapShape.lineTo(0.22, 0.15);
  flapShape.lineTo(0, -0.03);
  flapShape.closePath();

  return {
    ball: new THREE.SphereGeometry(1, 32, 24),
    cap: new THREE.CylinderGeometry(0.035, 0.04, 0.05, 14),
    loop: new THREE.TorusGeometry(0.018, 0.005, 6, 14),
    band: new THREE.TorusGeometry(1.003, 0.04, 6, 48),
    string: new THREE.CylinderGeometry(0.0045, 0.0045, 1, 4).translate(0, 0.5, 0),
    polaroid: new THREE.BoxGeometry(0.62, 0.75, 0.014),
    clip: new THREE.BoxGeometry(0.045, 0.1, 0.032),
    bulb: new THREE.SphereGeometry(0.026, 10, 8),
    envelope: new THREE.BoxGeometry(0.44, 0.3, 0.018),
    flap: new THREE.ShapeGeometry(flapShape),
    seal: new THREE.CylinderGeometry(0.046, 0.046, 0.014, 20).rotateX(Math.PI / 2),
    flake: flakeGeo,
    heart: heartGeo,
    gold: new THREE.MeshStandardMaterial({ color: '#e3b65e', metalness: 1, roughness: 0.28, envMapIntensity: 1.4 }),
    stringMat: new THREE.MeshStandardMaterial({ color: '#d8b072', metalness: 0.6, roughness: 0.4, emissive: '#6b4a1a', emissiveIntensity: 0.4 }),
    paper: new THREE.MeshStandardMaterial({ color: '#d9d0bf', roughness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ color: '#c49a6c', roughness: 0.8 }),
    bulbMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.3, 1.2) }),
  };
}

const S = () => (shared ??= makeShared());

/**
 * Một món đồ trang trí có thể chạm vào.
 * pivot (điểm treo, hướng ra ngoài) → swing (đung đưa) → body (tâm món đồ) → visual (scale)
 */
export class Ornament {
  readonly pivot = new THREE.Group();
  readonly swing = new THREE.Group();
  readonly body = new THREE.Group();
  readonly visual = new THREE.Group();
  readonly proxy: THREE.Mesh;
  readonly glow: THREE.Sprite;
  readonly halfHeight: number;
  readonly hang: number;
  discovered = false;
  appear = 0;
  order = 0;
  hover = 0;
  flash = 0;
  /** đang bay ra khỏi cây (ảnh) */
  detached = false;
  /** 1 = tạm ẩn (vd: ảnh đang bay trong Thiên hà ảnh) */
  suppress = 0;
  power = 1;
  texture?: THREE.CanvasTexture;
  canvas?: HTMLCanvasElement;
  private emissive: { mat: THREE.MeshStandardMaterial; base: number }[] = [];
  private phase: number;
  private spin = 0;
  private string?: THREE.Mesh;

  constructor(
    readonly kind: OrnamentKind,
    readonly index: number,
    seed: number,
  ) {
    const rng = mulberry32(seed);
    this.phase = rng() * 100;
    const s = S();
    let half = 0.2;
    let hit = 0.3;
    let hang = 0.12;
    switch (kind) {
      case 'reason':
      case 'wish': {
        const red = kind === 'reason';
        const r = 0.18;
        const mat = new THREE.MeshPhysicalMaterial({
          color: red ? '#a8162f' : '#d9a443',
          metalness: red ? 0.35 : 1,
          roughness: red ? 0.2 : 0.17,
          clearcoat: red ? 1 : 0.4,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.6,
          emissive: new THREE.Color(red ? '#ff2a40' : '#ffb347'),
          emissiveIntensity: 0.04,
        });
        this.emissive.push({ mat, base: 0.04 });
        const ball = new THREE.Mesh(s.ball, mat);
        ball.scale.setScalar(r);
        this.visual.add(ball);
        if (red) {
          const band = new THREE.Mesh(s.band, s.gold);
          band.scale.setScalar(r);
          band.rotation.x = Math.PI / 2;
          this.visual.add(band);
        }
        const cap = new THREE.Mesh(s.cap, s.gold);
        cap.position.y = r + 0.012;
        const loop = new THREE.Mesh(s.loop, s.gold);
        loop.position.y = r + 0.05;
        this.visual.add(cap, loop);
        half = r + 0.065;
        hit = 0.3;
        hang = 0.1 + rng() * 0.08;
        this.spin = 0.15;
        break;
      }
      case 'letter': {
        const paper = new THREE.MeshStandardMaterial({ color: '#f4e6cb', roughness: 0.85, emissive: new THREE.Color('#ffe2b0'), emissiveIntensity: 0.06 });
        this.emissive.push({ mat: paper, base: 0.06 });
        const env = new THREE.Mesh(s.envelope, paper);
        const flapMat = new THREE.MeshStandardMaterial({ color: '#e7d1ab', roughness: 0.85, side: THREE.DoubleSide });
        const flap = new THREE.Mesh(s.flap, flapMat);
        flap.position.z = 0.0105;
        const seal = new THREE.Mesh(s.seal, new THREE.MeshStandardMaterial({ color: '#a51c30', metalness: 0.3, roughness: 0.35 }));
        seal.position.set(0, -0.015, 0.016);
        this.visual.add(env, flap, seal);
        this.visual.rotation.z = (rng() - 0.5) * 0.3;
        half = 0.16;
        hit = 0.33;
        hang = 0.1 + rng() * 0.06;
        break;
      }
      case 'snowflake': {
        const mat = new THREE.MeshStandardMaterial({
          color: '#e8f5ff',
          metalness: 0.5,
          roughness: 0.25,
          emissive: new THREE.Color('#a9d8ff'),
          emissiveIntensity: 1.25,
          envMapIntensity: 1.2,
        });
        this.emissive.push({ mat, base: 1.25 });
        this.visual.add(new THREE.Mesh(s.flake, mat));
        half = 0.22;
        hit = 0.32;
        hang = 0.08 + rng() * 0.06;
        this.spin = 0.55;
        break;
      }
      case 'secret': {
        const mat = new THREE.MeshStandardMaterial({
          color: '#c8102e',
          metalness: 0.3,
          roughness: 0.3,
          emissive: new THREE.Color('#ff2a4a'),
          emissiveIntensity: 1,
        });
        this.emissive.push({ mat, base: 1 });
        this.visual.add(new THREE.Mesh(s.heart, mat));
        half = 0.13;
        hit = 0.3;
        hang = 0;
        break;
      }
      case 'photo': {
        const k = 0.98;
        this.canvas = document.createElement('canvas');
        this.canvas.width = 512;
        this.canvas.height = 620;
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.anisotropy = 4;
        const front = new THREE.MeshStandardMaterial({
          map: this.texture,
          emissiveMap: this.texture,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.12,
          roughness: 0.8,
        });
        this.emissive.push({ mat: front, base: 0.12 });
        const frame = new THREE.Mesh(s.polaroid, [s.paper, s.paper, s.paper, s.paper, front, s.paper]);
        frame.scale.setScalar(k);
        const clip = new THREE.Mesh(s.clip, s.wood);
        clip.position.set(0, 0.75 * k * 0.5 + 0.02, 0.012);
        const bulb = new THREE.Mesh(s.bulb, s.bulbMat);
        bulb.position.set(0, 0.75 * k * 0.5 + 0.1, 0.0);
        this.visual.add(frame, clip, bulb);
        this.visual.rotation.z = (rng() - 0.5) * 0.18;
        this.visual.rotation.y = (rng() - 0.5) * 0.25;
        half = 0.75 * k * 0.5 + 0.08;
        hit = 0.46;
        hang = 0.12 + rng() * 0.06;
        break;
      }
    }
    this.halfHeight = half;
    this.hang = hang;

    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: kind === 'secret' || kind === 'reason' ? new THREE.Color(1.4, 0.45, 0.45) : kind === 'snowflake' ? new THREE.Color(0.7, 0.9, 1.4) : new THREE.Color(1.4, 1.05, 0.6),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      }),
    );
    this.glow.scale.setScalar(half * 4.2);
    this.glow.position.z = -0.05;
    this.glow.visible = false;
    this.glow.renderOrder = 7;

    this.proxy = new THREE.Mesh(new THREE.SphereGeometry(hit, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    this.proxy.userData.ornament = this;

    this.body.add(this.visual, this.glow, this.proxy);
    this.body.position.y = -(half + hang);
    if (hang > 0) {
      this.string = new THREE.Mesh(s.string, s.stringMat);
      this.string.scale.y = hang + 0.02;
      this.string.position.y = -hang - 0.02;
      this.swing.add(this.string);
    }
    this.swing.add(this.body);
    this.pivot.add(this.swing);
  }

  /** Vị trí tâm món đồ trong không gian thế giới */
  center(target = new THREE.Vector3()) {
    return this.body.getWorldPosition(target);
  }

  setHover(on: boolean) {
    gsap.to(this, { hover: on ? 1 : 0, duration: 0.3, overwrite: 'auto' });
  }

  pulse() {
    gsap.fromTo(this, { flash: 1 }, { flash: 0, duration: 1.1, ease: 'power2.out', overwrite: 'auto' });
  }

  update(t: number, dt: number) {
    const a = clamp(this.appear) * (1 - this.suppress);
    const sc = a <= 0 ? 0.0001 : easeOutBack(a, 1.9);
    this.visual.scale.setScalar(sc * (1 + this.hover * 0.12 + this.flash * 0.18));
    this.visual.visible = a > 0.001;
    if (this.string) this.string.visible = a > 0.3;
    if (!this.detached) {
      this.swing.rotation.z = Math.sin(t * 0.9 + this.phase) * 0.05;
      this.swing.rotation.x = Math.sin(t * 0.7 + this.phase * 1.3) * 0.035;
    }
    if (this.spin) this.visual.rotation.y += dt * this.spin;
    let beat = 0;
    if (this.kind === 'secret') {
      const ph = (t * 1.15) % 1;
      beat = Math.exp(-Math.pow((ph - 0.1) * 14, 2)) + 0.6 * Math.exp(-Math.pow((ph - 0.3) * 14, 2));
      this.visual.scale.multiplyScalar(1 + beat * 0.12);
    }
    const p = this.power;
    for (const e of this.emissive) e.mat.emissiveIntensity = (e.base + beat * 1.4) * p + this.hover * 0.55 + this.flash * 0.9;
    const go = Math.min(1, this.hover * 0.75 + this.flash * 0.8 + beat * 0.35 * p);
    (this.glow.material as THREE.SpriteMaterial).opacity = go * a;
    this.glow.visible = go * a > 0.01;
  }
}

/** Vẽ một tấm polaroid lên canvas: giấy, ảnh cắt vuông (theo điểm lấy nét), chữ viết tay */
export function drawPolaroid(
  canvas: HTMLCanvasElement,
  src: CanvasImageSource | null,
  title: string,
  index: number,
  focus: { x?: number; y?: number; zoom?: number } = {},
) {
  const W = 512;
  const H = 620;
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#efe7d8';
  g.fillRect(0, 0, W, H);
  const rng = mulberry32(index * 31 + 7);
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = `rgba(120,100,80,${rng() * 0.035})`;
    g.fillRect(rng() * W, rng() * H, 1.5, 1.5);
  }
  const px = 30;
  const py = 30;
  const ps = 452;
  g.save();
  g.beginPath();
  g.rect(px, py, ps, ps);
  g.clip();
  if (src) {
    const sw = (src as HTMLImageElement).naturalWidth || (src as HTMLCanvasElement).width;
    const sh = (src as HTMLImageElement).naturalHeight || (src as HTMLCanvasElement).height;
    const k = Math.max(ps / sw, ps / sh) * Math.max(1, focus.zoom ?? 1);
    const dw = sw * k;
    const dh = sh * k;
    // đặt điểm lấy nét vào giữa khung, nhưng không để lộ khoảng trống
    const fx = clamp(focus.x ?? 0.5);
    const fy = clamp(focus.y ?? 0.5);
    const ox = clamp(px + ps / 2 - dw * fx, px + ps - dw, px);
    const oy = clamp(py + ps / 2 - dh * fy, py + ps - dh, py);
    g.drawImage(src, ox, oy, dw, dh);
  } else {
    drawPlaceholderArt(g, px, py, ps, index);
  }
  // viền tối nhẹ bên trong khung ảnh
  const vg = g.createRadialGradient(px + ps / 2, py + ps / 2, ps * 0.35, px + ps / 2, py + ps / 2, ps * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(30,15,5,0.25)');
  g.fillStyle = vg;
  g.fillRect(px, py, ps, ps);
  g.restore();
  g.strokeStyle = 'rgba(80,60,40,0.18)';
  g.lineWidth = 2;
  g.strokeRect(px, py, ps, ps);
  g.fillStyle = '#4a3a2e';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 50;
  g.font = `600 ${size}px "Dancing Script", "Brush Script MT", cursive`;
  const w = g.measureText(title).width;
  if (w > W - 60) {
    size = Math.floor((size * (W - 60)) / w);
    g.font = `600 ${size}px "Dancing Script", "Brush Script MT", cursive`;
  }
  g.fillText(title, W / 2, 548);
}
