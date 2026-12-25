import * as THREE from 'three';
import gsap from 'gsap';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SparkleSystem } from '../effects/SparkleSystem';
import type { ModelOverride } from '../config/types';
import { clamp, shortestAngle } from '../utils/math';

type V3 = [number, number, number];
type Parts = Map<THREE.Material, THREE.BufferGeometry[]>;

function part(parts: Parts, mat: THREE.Material, geo: THREE.BufferGeometry, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scl: V3 = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scl),
  );
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!parts.has(mat)) parts.set(mat, []);
  parts.get(mat)!.push(g);
}

function build(parts: Parts): THREE.Group {
  const g = new THREE.Group();
  parts.forEach((geos, mat) => {
    const merged = mergeGeometries(geos);
    if (merged) g.add(new THREE.Mesh(merged, mat));
    geos.forEach((x) => x.dispose());
  });
  return g;
}

const tube = (pts: V3[], r: number, seg = 16) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6, false);

interface Reindeer {
  group: THREE.Group;
  legs: { hip: THREE.Group; knee: THREE.Group; front: boolean }[];
  phase: number;
  baseY: number;
  collar: THREE.Vector3;
}

/** Ông già Noel, xe trượt tuyết & đàn tuần lộc — dựng hoàn toàn bằng code */
export class SantaSleigh {
  readonly group = new THREE.Group();
  readonly model = new THREE.Group();
  trail = 0;
  waving = 0;
  gallop = 1;
  private reindeer: Reindeer[] = [];
  private arm = new THREE.Group();
  private reins: THREE.LineSegments;
  private t = 0;
  private flightTween: gsap.core.Tween | null = null;
  private prevYaw = 0;
  private roll = 0;
  private trailAcc = 0;
  private tmp = new THREE.Vector3();
  private trailColors = ['#ffd38a', '#fff5e1', '#ffc56b', '#ffe7b0'].map((c) => new THREE.Color(c).multiplyScalar(2.2));
  private emitPoints: THREE.Vector3[] = [
    new THREE.Vector3(0, 0.35, -1.1),
    new THREE.Vector3(0.42, -0.28, -1.15),
    new THREE.Vector3(-0.42, -0.28, -1.15),
    new THREE.Vector3(0.36, -0.2, 1.75),
    new THREE.Vector3(-0.36, -0.2, 1.75),
    new THREE.Vector3(0, 0.0, 3.9),
  ];

  constructor(private sparkles: SparkleSystem) {
    const M = {
      red: new THREE.MeshStandardMaterial({ color: '#b3142e', roughness: 0.55, metalness: 0.02 }),
      lacquer: new THREE.MeshPhysicalMaterial({ color: '#a51c30', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.9 }),
      fur: new THREE.MeshStandardMaterial({ color: '#f6f1e7', roughness: 0.95 }),
      skin: new THREE.MeshStandardMaterial({ color: '#f0c2a0', roughness: 0.7 }),
      rosy: new THREE.MeshStandardMaterial({ color: '#e7978a', roughness: 0.6 }),
      black: new THREE.MeshStandardMaterial({ color: '#17110f', roughness: 0.55 }),
      gold: new THREE.MeshStandardMaterial({ color: '#e4b75e', metalness: 1, roughness: 0.3, emissive: '#ffb347', emissiveIntensity: 0.35, envMapIntensity: 1.3 }),
      sack: new THREE.MeshStandardMaterial({ color: '#7b4224', roughness: 0.92 }),
      brown: new THREE.MeshStandardMaterial({ color: '#6e4a30', roughness: 0.85 }),
      light: new THREE.MeshStandardMaterial({ color: '#c8a27a', roughness: 0.85 }),
      antler: new THREE.MeshStandardMaterial({ color: '#dcc6a4', roughness: 0.6 }),
      rudolph: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.4, 0.35) }),
      giftA: new THREE.MeshStandardMaterial({ color: '#0f6b4c', roughness: 0.6 }),
      giftB: new THREE.MeshStandardMaterial({ color: '#f1e3c4', roughness: 0.6 }),
    };

    // —— xe trượt tuyết ——
    const sp: Parts = new Map();
    const sh = new THREE.Shape();
    sh.moveTo(-1.0, 0.0);
    sh.lineTo(0.55, 0.0);
    sh.quadraticCurveTo(0.95, 0.0, 1.02, 0.35);
    sh.quadraticCurveTo(1.1, 0.75, 0.82, 0.86);
    sh.quadraticCurveTo(0.62, 0.9, 0.62, 0.7);
    sh.quadraticCurveTo(0.66, 0.5, 0.45, 0.45);
    sh.lineTo(-0.45, 0.45);
    sh.quadraticCurveTo(-0.62, 0.48, -0.7, 0.75);
    sh.quadraticCurveTo(-0.78, 1.05, -0.98, 1.0);
    sh.quadraticCurveTo(-1.12, 0.95, -1.08, 0.6);
    sh.lineTo(-1.0, 0.0);
    const body = new THREE.ExtrudeGeometry(sh, {
      depth: 0.86,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 2,
      curveSegments: 14,
    });
    body.translate(0, 0, -0.43);
    body.rotateY(-Math.PI / 2);
    part(sp, M.lacquer, body);
    for (const x of [-0.47, 0.47]) {
      part(sp, M.gold, tube([[x, -0.28, -1.15], [x, -0.29, 0.0], [x, -0.28, 0.75], [x, -0.12, 1.15], [x, 0.18, 1.28], [x, 0.34, 1.08]], 0.035, 40));
      for (const z of [-0.65, 0.0, 0.55]) part(sp, M.gold, new THREE.CylinderGeometry(0.024, 0.024, 0.3, 6), [x * 0.95, -0.14, z]);
      part(sp, M.gold, new THREE.BoxGeometry(0.02, 0.035, 0.95), [x * 1.02, 0.43, 0.0]);
      part(sp, M.gold, new THREE.TorusGeometry(0.11, 0.018, 6, 18), [x * 1.02, 0.72, 0.8], [0, Math.PI / 2, 0]);
      part(sp, M.gold, new THREE.TorusGeometry(0.1, 0.018, 6, 18), [x * 1.02, 0.85, -0.92], [0, Math.PI / 2, 0]);
    }
    // bao quà
    part(sp, M.sack, new THREE.SphereGeometry(0.42, 16, 12), [0, 0.88, -0.72], [0, 0, 0], [1, 1.1, 0.88]);
    part(sp, M.gold, new THREE.TorusGeometry(0.13, 0.025, 6, 16), [0, 1.27, -0.72], [Math.PI / 2, 0, 0]);
    part(sp, M.giftA, new THREE.BoxGeometry(0.2, 0.2, 0.2), [-0.12, 1.36, -0.7], [0.2, 0.4, 0.1]);
    part(sp, M.giftB, new THREE.BoxGeometry(0.17, 0.17, 0.17), [0.13, 1.33, -0.78], [-0.1, 0.8, 0.2]);
    part(sp, M.red, new THREE.BoxGeometry(0.15, 0.15, 0.15), [0.0, 1.42, -0.62], [0.3, 0.2, -0.2]);

    // —— ông già Noel ——
    part(sp, M.red, new THREE.SphereGeometry(0.36, 20, 16), [0, 0.86, -0.2], [0, 0, 0], [1, 1.1, 0.95]);
    part(sp, M.black, new THREE.CylinderGeometry(0.37, 0.37, 0.08, 24), [0, 0.79, -0.2]);
    part(sp, M.gold, new THREE.BoxGeometry(0.1, 0.085, 0.03), [0, 0.79, 0.17]);
    part(sp, M.fur, new THREE.TorusGeometry(0.31, 0.065, 8, 24), [0, 0.6, -0.2], [Math.PI / 2, 0, 0]);
    part(sp, M.fur, new THREE.BoxGeometry(0.075, 0.42, 0.04), [0, 0.95, 0.12], [-0.25, 0, 0]);
    for (const x of [-0.14, 0.14]) {
      part(sp, M.red, new THREE.CapsuleGeometry(0.1, 0.3, 4, 10), [x, 0.6, 0.12], [Math.PI / 2, 0, 0]);
      part(sp, M.black, new THREE.SphereGeometry(0.11, 12, 10), [x, 0.54, 0.42], [0, 0, 0], [1, 0.8, 1.4]);
    }
    part(sp, M.skin, new THREE.SphereGeometry(0.19, 20, 16), [0, 1.34, -0.17]);
    part(sp, M.fur, new THREE.SphereGeometry(0.2, 16, 12), [0, 1.22, -0.05], [0, 0, 0], [1, 1.15, 0.72]);
    for (const x of [-0.065, 0.065]) {
      part(sp, M.fur, new THREE.SphereGeometry(0.065, 10, 8), [x, 1.3, 0.025], [0, 0, x > 0 ? -0.3 : 0.3], [1.4, 0.7, 0.8]);
      part(sp, M.black, new THREE.SphereGeometry(0.022, 8, 6), [x, 1.41, 0.0]);
    }
    part(sp, M.rosy, new THREE.SphereGeometry(0.042, 10, 8), [0, 1.345, 0.035]);
    part(sp, M.red, new THREE.ConeGeometry(0.19, 0.44, 20), [0, 1.62, -0.24], [-0.38, 0, 0]);
    part(sp, M.fur, new THREE.TorusGeometry(0.18, 0.055, 8, 24), [0, 1.46, -0.18], [Math.PI / 2 - 0.2, 0, 0]);
    part(sp, M.fur, new THREE.SphereGeometry(0.065, 10, 8), [0, 1.8, -0.38]);
    // tay trái cầm cương
    part(sp, M.red, new THREE.CapsuleGeometry(0.075, 0.26, 4, 8), [-0.32, 0.92, 0.02], [1.05, 0, 0.25]);
    part(sp, M.fur, new THREE.TorusGeometry(0.075, 0.03, 6, 12), [-0.29, 0.83, 0.17], [1.05 + Math.PI / 2, 0, 0.25]);
    part(sp, M.black, new THREE.SphereGeometry(0.075, 10, 8), [-0.27, 0.8, 0.24]);
    this.model.add(build(sp));

    // tay phải vẫy chào
    this.arm.position.set(0.31, 1.03, -0.18);
    const ap: Parts = new Map();
    part(ap, M.red, new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), [0, -0.2, 0]);
    part(ap, M.fur, new THREE.TorusGeometry(0.075, 0.03, 6, 12), [0, -0.38, 0], [Math.PI / 2, 0, 0]);
    part(ap, M.fur, new THREE.SphereGeometry(0.078, 10, 8), [0, -0.45, 0]);
    this.arm.add(build(ap));
    this.arm.rotation.z = 0.25;
    this.model.add(this.arm);

    // —— tuần lộc ——
    const rp: Parts = new Map();
    const rpNose: Parts = new Map();
    part(rp, M.brown, new THREE.CapsuleGeometry(0.17, 0.42, 6, 12), [0, 0, 0], [Math.PI / 2, 0, 0]);
    part(rp, M.light, new THREE.SphereGeometry(0.15, 12, 10), [0, -0.075, 0.02], [0, 0, 0], [0.9, 0.7, 1.6]);
    part(rp, M.brown, new THREE.CylinderGeometry(0.075, 0.105, 0.38, 10), [0, 0.17, 0.3], [0.62, 0, 0]);
    part(rp, M.brown, new THREE.SphereGeometry(0.105, 16, 12), [0, 0.36, 0.45], [0, 0, 0], [0.9, 0.95, 1.2]);
    part(rp, M.light, new THREE.SphereGeometry(0.068, 12, 10), [0, 0.33, 0.56], [0, 0, 0], [0.95, 0.85, 1.15]);
    for (const s of [-1, 1]) {
      part(rp, M.black, new THREE.SphereGeometry(0.018, 8, 6), [s * 0.058, 0.388, 0.52]);
      part(rp, M.brown, new THREE.ConeGeometry(0.03, 0.1, 6), [s * 0.088, 0.44, 0.4], [0, 0, -s * 1.0]);
      part(rp, M.antler, tube([[s * 0.05, 0.44, 0.42], [s * 0.12, 0.56, 0.4], [s * 0.2, 0.66, 0.33], [s * 0.24, 0.75, 0.24]], 0.014));
      part(rp, M.antler, tube([[s * 0.13, 0.58, 0.4], [s * 0.12, 0.69, 0.47]], 0.011, 6));
      part(rp, M.antler, tube([[s * 0.19, 0.65, 0.34], [s * 0.2, 0.77, 0.39]], 0.011, 6));
    }
    part(rp, M.fur, new THREE.SphereGeometry(0.045, 8, 6), [0, 0.07, -0.33]);
    part(rp, M.red, new THREE.TorusGeometry(0.095, 0.024, 8, 20), [0, 0.12, 0.24], [-0.95, 0, 0]);
    part(rp, M.red, new THREE.TorusGeometry(0.178, 0.02, 6, 24), [0, 0, 0.08]);
    for (const [x, y, z] of [[0, 0.055, 0.31], [0.06, 0.075, 0.28], [-0.06, 0.075, 0.28]] as V3[]) part(rp, M.gold, new THREE.SphereGeometry(0.026, 8, 6), [x, y, z]);
    part(rp, M.black, new THREE.SphereGeometry(0.032, 8, 6), [0, 0.345, 0.635]);
    part(rpNose, M.rudolph, new THREE.SphereGeometry(0.036, 10, 8), [0, 0.345, 0.637]);
    const deerBody = build(rp);
    const rudolphNose = build(rpNose);

    const upperGeo = new THREE.CylinderGeometry(0.038, 0.032, 0.26, 6);
    upperGeo.translate(0, -0.13, 0);
    const lowerGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.03, 0.022, 0.24, 6).translate(0, -0.12, 0),
      new THREE.CylinderGeometry(0.03, 0.034, 0.05, 6).translate(0, -0.25, 0),
    ])!;
    const team: { pos: V3; rudolph?: boolean }[] = [
      { pos: [-0.36, 0.12, 1.85] },
      { pos: [0.36, 0.12, 1.85] },
      { pos: [-0.36, 0.2, 2.95] },
      { pos: [0.36, 0.2, 2.95] },
      { pos: [0, 0.28, 4.05], rudolph: true },
    ];
    team.forEach((cfg, i) => {
      const g = new THREE.Group();
      g.position.set(...cfg.pos);
      const b = deerBody.clone();
      g.add(b);
      if (cfg.rudolph) g.add(rudolphNose);
      const legs: Reindeer['legs'] = [];
      for (const [x, z] of [[-0.085, 0.2], [0.085, 0.2], [-0.085, -0.2], [0.085, -0.2]]) {
        const hip = new THREE.Group();
        hip.position.set(x, -0.07, z);
        hip.add(new THREE.Mesh(upperGeo, M.brown));
        const knee = new THREE.Group();
        knee.position.y = -0.26;
        knee.add(new THREE.Mesh(lowerGeo, M.light));
        hip.add(knee);
        g.add(hip);
        legs.push({ hip, knee, front: z > 0 });
      }
      this.model.add(g);
      this.reindeer.push({ group: g, legs, phase: i * 0.9 + (i % 2) * 0.35, baseY: cfg.pos[1], collar: new THREE.Vector3(cfg.pos[0], cfg.pos[1] + 0.13, cfg.pos[2] + 0.25) });
    });

    // dây cương
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 2 * 3), 3));
    this.reins = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: new THREE.Color(1.8, 1.3, 0.6), transparent: true, opacity: 0.85 }));
    this.reins.frustumCulled = false;
    this.model.add(this.reins);

    this.group.add(this.model);
    this.group.visible = false;
  }

  /** Thay bằng model .glb nếu được cấu hình (lỗi thì giữ bản tự dựng) */
  async tryLoadModel(cfg: ModelOverride | undefined, baseUrl: string) {
    if (!cfg?.src) return;
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const gltf = await new GLTFLoader().loadAsync(baseUrl + cfg.src);
      const obj = gltf.scene;
      obj.scale.setScalar(cfg.scale ?? 1);
      obj.rotation.y = cfg.rotationY ?? 0;
      if (cfg.offset) obj.position.set(...cfg.offset);
      this.model.visible = false;
      this.group.add(obj);
    } catch (e) {
      console.warn('[santa] Không tải được model, dùng bản tự dựng.', e);
    }
  }

  get flying() {
    return this.flightTween !== null;
  }

  /** Bay dọc một đường cong. Hướng mũi theo tiếp tuyến, nghiêng cánh khi rẽ. */
  fly(curve: THREE.Curve<THREE.Vector3>, duration: number, opts: { ease?: string; onUpdate?: (u: number) => void } = {}) {
    this.flightTween?.kill();
    const s = { u: 0 };
    this.group.visible = true;
    this.place(curve, 0, 0);
    this.prevYaw = Math.atan2(curve.getTangentAt(0).x, curve.getTangentAt(0).z);
    this.roll = 0;
    let last = performance.now();
    const tw = gsap.to(s, {
      u: 1,
      duration,
      ease: opts.ease ?? 'none',
      onUpdate: () => {
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.place(curve, s.u, dt);
        opts.onUpdate?.(s.u);
      },
      onComplete: () => {
        if (this.flightTween === tw) this.flightTween = null;
      },
    });
    this.flightTween = tw;
    return tw;
  }

  private place(curve: THREE.Curve<THREE.Vector3>, u: number, dt: number) {
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    this.group.position.copy(p);
    this.group.lookAt(this.tmp.copy(p).add(tan));
    if (dt > 0) {
      const yaw = Math.atan2(tan.x, tan.z);
      const dy = (shortestAngle(this.prevYaw, yaw) - this.prevYaw) / dt;
      this.prevYaw = yaw;
      this.roll += (clamp(-dy * 0.5, -0.55, 0.55) - this.roll) * Math.min(1, dt * 3);
    }
    this.group.rotateZ(this.roll);
  }

  stop() {
    this.flightTween?.kill();
    this.flightTween = null;
  }

  hide() {
    this.stop();
    this.group.visible = false;
    this.trail = 0;
    this.waving = 0;
  }

  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    const ph = this.t * 7.5 * this.gallop;
    for (const r of this.reindeer) {
      const a = ph + r.phase;
      r.group.position.y = r.baseY + Math.sin(a) * 0.035;
      r.group.rotation.x = Math.sin(a + 0.6) * 0.06;
      for (const l of r.legs) {
        if (l.front) {
          l.hip.rotation.x = -0.25 + 0.7 * Math.sin(a);
          l.knee.rotation.x = Math.max(0, Math.sin(a + 1.2)) * 1.1;
        } else {
          l.hip.rotation.x = 0.3 + 0.65 * Math.sin(a + Math.PI * 0.85);
          l.knee.rotation.x = -Math.max(0, Math.sin(a + Math.PI * 0.85 + 1.1)) * 0.9;
        }
      }
    }
    this.model.position.y = Math.sin(this.t * 2.1) * 0.04;
    this.arm.rotation.z = THREE.MathUtils.lerp(0.25, 2.5 + Math.sin(this.t * 8) * 0.35, this.waving);

    // dây cương nối xe với từng cặp tuần lộc
    const p = this.reins.geometry.attributes.position as THREE.BufferAttribute;
    const c = this.reindeer.map((r) => r.collar.clone().setY(r.group.position.y + 0.13));
    const seg: [THREE.Vector3, THREE.Vector3][] = [
      [new THREE.Vector3(-0.27, 0.8, 0.24), c[0]],
      [new THREE.Vector3(0.27, 0.8, 0.24), c[1]],
      [c[0], c[2]],
      [c[1], c[3]],
      [c[2], c[4]],
      [c[3], c[4]],
    ];
    seg.forEach(([a, b], i) => {
      p.setXYZ(i * 2, a.x, a.y, a.z);
      p.setXYZ(i * 2 + 1, b.x, b.y, b.z);
    });
    p.needsUpdate = true;

    // vệt bụi vàng phía sau
    if (this.trail > 0.01) {
      this.trailAcc += dt * 190 * this.trail;
      const scale = this.group.scale.x;
      while (this.trailAcc >= 1) {
        this.trailAcc -= 1;
        const src = this.emitPoints[Math.random() < 0.55 ? 0 : 1 + Math.floor(Math.random() * (this.emitPoints.length - 1))];
        this.tmp.copy(src);
        this.tmp.x += (Math.random() - 0.5) * 0.3;
        this.tmp.y += (Math.random() - 0.5) * 0.2;
        this.group.localToWorld(this.tmp);
        this.sparkles.emit({
          x: this.tmp.x,
          y: this.tmp.y,
          z: this.tmp.z,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.15 - Math.random() * 0.3,
          vz: (Math.random() - 0.5) * 0.4,
          life: 1.4 + Math.random() * 1.4,
          size: (0.05 + Math.random() * 0.1) * Math.max(1, scale),
          color: this.trailColors[Math.floor(Math.random() * this.trailColors.length)],
          shape: Math.random() < 0.3 ? 1 : 0,
        });
      }
    }
  }
}
