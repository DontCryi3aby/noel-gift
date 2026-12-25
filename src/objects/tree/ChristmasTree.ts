import * as THREE from 'three';
import type { Engine } from '../../core/Engine';
import type { LoveConfig } from '../../config/types';
import type { PhotoLibrary } from '../PhotoLibrary';
import { branchGeometry, foliageMaterial, MAIN_DROOP } from './branchGeometry';
import { InstancedGrower, type GrowEntry } from './InstancedGrower';
import { TreeStar } from './TreeStar';
import { Ornament, drawPolaroid, type OrnamentKind } from './Ornaments';
import { GiftBox } from '../GiftBox';
import { glowTexture, shadowTexture } from '../../utils/textures';
import { clamp, easeOutBack, easeOutCubic, mulberry32, TAU } from '../../utils/math';

export interface TreeProgress {
  trunk: number;
  foliage: number;
  garland: number;
  lights: number;
  baubles: number;
  ornaments: number;
  photos: number;
  star: number;
  /** 1 = đèn sáng, 0 = tắt hết (tắt từ ngọn xuống) */
  power: number;
  /** Magic Mode: 0 bình thường → 1 tan hết thành hạt */
  dissolve: number;
}

/** Cây thông Noel chính — dựng bằng instancing, mọi phần đều có thể "mọc" theo tiến trình */
export class ChristmasTree {
  readonly group = new THREE.Group();
  readonly progress: TreeProgress = {
    trunk: 0,
    foliage: 0,
    garland: 0,
    lights: 0,
    baubles: 0,
    ornaments: 0,
    photos: 0,
    star: 0,
    power: 1,
    dissolve: 0,
  };
  readonly foliage: THREE.InstancedMesh;
  readonly ornaments: Ornament[] = [];
  readonly star: TreeStar;
  readonly presents: GiftBox[] = [];
  readonly warmLight: THREE.PointLight;
  /** độ hiện của chấm lấp lánh trên món chưa khám phá */
  hints = 0;
  private foliageGrower: InstancedGrower;
  private beadGrower: InstancedGrower;
  private baubleGrower: InstancedGrower;
  private bulbMat: THREE.ShaderMaterial;
  private bulbs: THREE.InstancedMesh;
  private trunk: THREE.Mesh;
  private mound: THREE.Mesh;
  private shadowMat: THREE.MeshBasicMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private env: Float32Array;
  private readonly envBin = 0.1;
  private hintGeo: THREE.BufferGeometry;
  private hintMat: THREE.ShaderMaterial;
  private cache: Record<string, number> = {};
  private tmp = new THREE.Vector3();

  constructor(
    private engine: Engine,
    cfg: LoveConfig,
    private photos: PhotoLibrary,
  ) {
    const q = engine.quality;
    const rng = mulberry32(1225);

    // ——— cành lá ———
    const entries: GrowEntry[] = [];
    const T = q.counts.tiers;
    const yB = 0.78;
    const yT = 7.2;
    const tierY = (t: number) => yB + (yT - yB) * Math.pow(t, 0.92);
    const tierR = (t: number) => 0.22 + 2.9 * Math.pow(1 - t, 1.06);
    const Y = new THREE.Vector3(0, 1, 0);
    const Z = new THREE.Vector3(0, 0, 1);
    const X = new THREE.Vector3(1, 0, 0);
    const qa = new THREE.Quaternion();
    const qb = new THREE.Quaternion();
    const qc = new THREE.Quaternion();
    // trái tim bí mật nằm trong một "hốc lá" nhỏ phía sau cây: nhìn đúng hướng mới thấy
    const heartY = 3.35;
    const heartAng = -Math.PI / 2 + 0.65;
    const heartR = tierR((heartY - yB) / (yT - yB)) * 0.66;
    const heartPos = new THREE.Vector3(Math.cos(heartAng) * heartR, heartY, Math.sin(heartAng) * heartR);
    const carve = cfg.features.hiddenHeart;
    const mTest = new THREE.Matrix4();
    const vTest = new THREE.Vector3();
    const addBranch = (ang: number, y: number, L: number, pitch: number, order: number, baseR = 0.1) => {
      qa.setFromAxisAngle(Y, -ang);
      qb.setFromAxisAngle(Z, -pitch);
      qc.setFromAxisAngle(X, (rng() - 0.5) * 0.5);
      const e: GrowEntry = {
        p: new THREE.Vector3(Math.cos(ang) * baseR, y, Math.sin(ang) * baseR),
        q: new THREE.Quaternion().copy(qa).multiply(qb).multiply(qc),
        s: new THREE.Vector3(L, L * 0.9, L),
        order: clamp(order),
      };
      if (carve) {
        mTest.compose(e.p, e.q, e.s);
        for (const s of [0.4, 0.6, 0.8, 1]) {
          vTest.set(s, -MAIN_DROOP * s * s, 0).applyMatrix4(mTest);
          // chừa một khoảng trống hình phễu mở ra phía ngoài
          const out = Math.max(0, Math.hypot(vTest.x, vTest.z) - heartR);
          if (vTest.distanceTo(heartPos) < 0.42 + out * 0.35) return;
        }
      }
      entries.push(e);
    };
    for (let k = 0; k < T; k++) {
      const t = k / (T - 1);
      const y = tierY(t);
      const R = tierR(t);
      const n = Math.max(6, Math.round(8 + 25 * (R / 3.1)));
      for (let i = 0; i < n; i++) {
        const ang = ((i + rng() * 0.45) / n) * TAU + k * 2.39996;
        addBranch(ang, y + (rng() - 0.5) * 0.16, R * (0.85 + rng() * 0.28), 0.16 + 0.32 * (1 - t) + (rng() - 0.5) * 0.12, t * 0.9 + rng() * 0.08);
      }
      if (k < T - 1) {
        const t2 = (k + 0.5) / (T - 1);
        const n2 = Math.max(4, Math.round(n * 0.68));
        for (let i = 0; i < n2; i++) {
          const ang = ((i + 0.5 + rng() * 0.4) / n2) * TAU + k * 2.39996;
          addBranch(ang, tierY(t2) + (rng() - 0.5) * 0.12, tierR(t2) * 0.8 * (0.8 + rng() * 0.25), 0.3 + 0.3 * (1 - t2) + (rng() - 0.5) * 0.12, t2 * 0.9 + rng() * 0.08, 0.08);
        }
      }
    }
    for (let i = 0; i < 7; i++) {
      addBranch((i / 7) * TAU + rng() * 0.3, yT + 0.05 + rng() * 0.12, 0.42 + rng() * 0.15, -0.7 - rng() * 0.35, 0.97 + rng() * 0.03, 0.02);
    }
    this.foliage = new THREE.InstancedMesh(branchGeometry(q.counts.subFronds), foliageMaterial(), entries.length);
    const col = new THREE.Color();
    for (let i = 0; i < entries.length; i++) {
      const v = 0.68 + rng() * 0.38;
      col.setRGB(v * (0.92 + rng() * 0.1), v, v * (0.9 + rng() * 0.12));
      this.foliage.setColorAt(i, col);
    }
    this.foliageGrower = new InstancedGrower(this.foliage, entries, 0.12, true);
    this.group.add(this.foliage);

    // ——— đường bao tán lá (đo từ ngọn các cành) ———
    const bins = Math.ceil(8.6 / this.envBin);
    const raw = new Float32Array(bins);
    const m4 = new THREE.Matrix4();
    const v = new THREE.Vector3();
    for (const e of entries) {
      m4.compose(e.p, e.q, e.s);
      for (const s of [0.55, 0.8, 1]) {
        v.set(s, -MAIN_DROOP * s * s, 0).applyMatrix4(m4);
        const b = Math.floor(v.y / this.envBin);
        if (b >= 0 && b < bins) raw[b] = Math.max(raw[b], Math.hypot(v.x, v.z));
      }
    }
    this.env = new Float32Array(bins);
    for (let i = 0; i < bins; i++) {
      let mx = 0;
      for (let j = -2; j <= 2; j++) if (i + j >= 0 && i + j < bins) mx = Math.max(mx, raw[i + j]);
      const y = i * this.envBin;
      const analytic = y < yB ? 0 : tierR(clamp((y - yB) / (yT - yB))) * 0.85;
      this.env[i] = Math.max(mx, analytic);
    }

    // ——— thân cây, ụ tuyết, bóng, quầng sáng ———
    const trunkGeo = new THREE.CylinderGeometry(0.05, 0.3, 7.2, 10, 1);
    trunkGeo.translate(0, 3.6, 0);
    this.trunk = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.92 }));
    this.mound = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 10, 0, TAU, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#dbe4f4', roughness: 0.95 }),
    );
    this.mound.scale.set(1.35, 0.25, 1.35);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0 });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    this.glowMat = new THREE.MeshBasicMaterial({
      map: glowTexture(),
      color: new THREE.Color(1.0, 0.62, 0.3),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), this.glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.025;
    glow.renderOrder = 2;
    this.group.add(this.trunk, this.mound, shadow, glow);

    this.warmLight = new THREE.PointLight('#ffb35c', 0, 0, 1.3);
    this.warmLight.position.set(0, 2.8, 0);
    this.group.add(this.warmLight);

    // ——— đồ trang trí tương tác ———
    const kinds: { kind: OrnamentKind; index: number }[] = [];
    cfg.photos.forEach((_, i) => kinds.push({ kind: 'photo', index: i }));
    cfg.letters.forEach((_, i) => kinds.push({ kind: 'letter', index: i }));
    cfg.reasons.forEach((_, i) => kinds.push({ kind: 'reason', index: i }));
    cfg.wishes.forEach((_, i) => kinds.push({ kind: 'wish', index: i }));
    for (let i = 0; i < cfg.snowflakeCount; i++) kinds.push({ kind: 'snowflake', index: i });
    const cands: { y: number; ang: number }[] = [];
    while (cands.length < 1000) {
      const y = 1.2 + rng() * 5.2;
      if (rng() > this.envR(y) / 3 + 0.1) continue;
      cands.push({ y, ang: rng() * TAU });
    }
    const spots: THREE.Vector3[] = [];
    const offsets: Record<OrnamentKind, number> = { photo: 0.13, reason: 0.17, wish: 0.17, letter: 0.1, snowflake: 0.14, secret: 0 };
    kinds.forEach((k, idx) => {
      const o = new Ornament(k.kind, k.index, 100 + idx * 13);
      const yMin = k.kind === 'photo' ? 1.5 : 1.25;
      const yMax = k.kind === 'photo' ? 5.0 : 6.4;
      let best: { y: number; ang: number; p: THREE.Vector3 } | null = null;
      let bestD = -1;
      for (let tries = 0; tries < 80; tries++) {
        const c = cands[Math.floor(rng() * cands.length)];
        if (c.y < yMin || c.y > yMax) continue;
        const r = this.envR(c.y - o.halfHeight * 0.6) + offsets[k.kind];
        const p = new THREE.Vector3(Math.cos(c.ang) * r, c.y, Math.sin(c.ang) * r);
        let d = Infinity;
        for (const s of spots) d = Math.min(d, s.distanceTo(p));
        if (d > bestD) {
          bestD = d;
          best = { ...c, p };
        }
      }
      const b = best!;
      spots.push(b.p);
      o.pivot.position.set(b.p.x, b.y + o.halfHeight + o.hang, b.p.z);
      o.pivot.rotation.y = Math.PI / 2 - b.ang;
      o.order = clamp((b.y - 1.2) / 5.4) * 0.8 + rng() * 0.2;
      this.ornaments.push(o);
      this.group.add(o.pivot);
      if (k.kind === 'photo') this.redrawPhoto(o);
    });
    if (cfg.features.hiddenHeart) {
      const o = new Ornament('secret', 0, 999);
      o.pivot.position.set(heartPos.x, heartPos.y + o.halfHeight, heartPos.z);
      o.pivot.rotation.y = Math.PI / 2 - heartAng;
      o.order = 0.5;
      this.ornaments.push(o);
      this.group.add(o.pivot);
    }
    photos.onChange((item) => {
      const o = this.ornaments.find((x) => x.kind === 'photo' && x.index === item.index);
      if (o) this.redrawPhoto(o);
    });

    // ——— dây cườm vàng rủ ———
    const ringYs = [1.35, 2.3, 3.2, 4.05, 4.85, 5.6, 6.3];
    let totalLen = 0;
    for (const y0 of ringYs) totalLen += TAU * this.envR(y0) * 1.12;
    const spacing = Math.max(0.048, totalLen / q.counts.beads);
    const beadSize = Math.max(0.026, spacing * 0.4);
    const beadEntries: GrowEntry[] = [];
    const noRot = new THREE.Quaternion();
    ringYs.forEach((y0, ri) => {
      const r0 = this.envR(y0);
      const segs = Math.max(3, Math.round((TAU * r0) / 1.5));
      const phase = rng() * TAU;
      const sag = 0.2 + r0 * 0.05;
      for (let a = 0; a < segs; a++) {
        const a0 = phase + (a / segs) * TAU;
        const a1 = phase + ((a + 1) / segs) * TAU;
        const nb = Math.max(4, Math.round(((a1 - a0) * r0 * 1.1) / spacing));
        for (let b = 0; b < nb; b++) {
          const u = b / nb;
          const ang = a0 + (a1 - a0) * u;
          const y = y0 - sag * Math.sin(Math.PI * u);
          const r = this.envR(y) + 0.05;
          beadEntries.push({
            p: new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r),
            q: noRot,
            s: new THREE.Vector3(beadSize, beadSize, beadSize),
            order: (ri / ringYs.length) * 0.85 + (a / segs) * 0.12 + u * 0.03,
          });
        }
      }
    });
    const beads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#e8bd6c', metalness: 1, roughness: 0.24, envMapIntensity: 1.6, emissive: '#9a5f1c', emissiveIntensity: 0.2 }),
      beadEntries.length,
    );
    this.beadGrower = new InstancedGrower(beads, beadEntries, 0.06, false);
    this.group.add(beads);

    // ——— quả châu trang trí nhỏ (ngọc trai, bạc, băng) ———
    const baubleEntries: GrowEntry[] = [];
    const bColors = ['#f4ead6', '#bcd2e8', '#d2d6dd', '#ebc6b4', '#fff3e0'].map((c) => new THREE.Color(c));
    const baubleCols: THREE.Color[] = [];
    let tries = 0;
    while (baubleEntries.length < q.counts.baubles && tries++ < 8000) {
      const y = 1.0 + rng() * 5.9;
      if (rng() > this.envR(y) / 3 + 0.15) continue;
      const ang = rng() * TAU;
      const size = 0.06 + rng() * 0.045;
      const r = this.envR(y) + size * 0.35;
      const p = new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
      if (spots.some((s) => s.distanceTo(p) < 0.42)) continue;
      if (baubleEntries.some((b) => b.p.distanceTo(p) < 0.25)) continue;
      baubleEntries.push({ p, q: noRot, s: new THREE.Vector3(size, size, size), order: clamp(y / 7.2) * 0.9 + rng() * 0.1 });
      baubleCols.push(bColors[Math.floor(rng() * bColors.length)]);
    }
    const baubles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshPhysicalMaterial({ metalness: 0.55, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.6 }),
      baubleEntries.length,
    );
    baubleCols.forEach((c, i) => baubles.setColorAt(i, c));
    this.baubleGrower = new InstancedGrower(baubles, baubleEntries, 0.08, true);
    this.group.add(baubles);

    // ——— dây đèn: xoắn ốc bên ngoài + đèn sâu bên trong tán ———
    const bulbPos: THREE.Vector3[] = [];
    const bulbScale: number[] = [];
    const bulbOrder: number[] = [];
    const bulbPhase: number[] = [];
    const bulbCol: THREE.Color[] = [];
    const bulbBright: number[] = [];
    const palette = [
      { c: new THREE.Color('#fff1d6'), w: 0.55 },
      { c: new THREE.Color('#ffc46b'), w: 0.3 },
      { c: new THREE.Color('#ff5a5a'), w: 0.08 },
      { c: new THREE.Color('#ff9fb0'), w: 0.07 },
    ];
    const pickCol = () => {
      let r = rng();
      for (const p of palette) {
        if (r < p.w) return p.c;
        r -= p.w;
      }
      return palette[0].c;
    };
    const dense: THREE.Vector3[] = [];
    const turns = 7.5;
    for (let i = 0; i <= 3000; i++) {
      const t = i / 3000;
      const y = 0.95 + t * 6.2;
      const ang = t * turns * TAU;
      const r = this.envR(y) * 0.97;
      dense.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
    }
    const cum = [0];
    for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dense[i].distanceTo(dense[i - 1]));
    const L = cum[cum.length - 1];
    let j = 0;
    for (let i = 0; i < q.counts.bulbs; i++) {
      const target = (i / q.counts.bulbs) * L;
      while (j < cum.length - 1 && cum[j + 1] < target) j++;
      const p = dense[j].clone();
      p.x += (rng() - 0.5) * 0.06;
      p.z += (rng() - 0.5) * 0.06;
      bulbPos.push(p);
      bulbScale.push(0.042);
      bulbOrder.push(clamp((p.y - 0.95) / 6.2));
      bulbPhase.push((i / q.counts.bulbs) * 46 + rng() * 0.6);
      bulbCol.push(pickCol());
      bulbBright.push(1);
    }
    for (let i = 0; i < q.counts.innerBulbs; i++) {
      const y = 1.0 + rng() * 5.8;
      const ang = rng() * TAU;
      const r = this.envR(y) * (0.45 + rng() * 0.38);
      bulbPos.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
      bulbScale.push(0.036);
      bulbOrder.push(clamp((y - 0.95) / 6.2 + (rng() - 0.5) * 0.08));
      bulbPhase.push(rng() * 50);
      bulbCol.push(rng() < 0.75 ? palette[0].c : palette[1].c);
      bulbBright.push(0.75);
    }
    const nb = bulbPos.length;
    const bulbGeo = new THREE.SphereGeometry(1, 8, 6);
    const aCol = new Float32Array(nb * 3);
    const aData = new Float32Array(nb * 3);
    bulbPos.forEach((_, i) => {
      aCol.set([bulbCol[i].r, bulbCol[i].g, bulbCol[i].b], i * 3);
      aData.set([bulbOrder[i], bulbPhase[i], bulbBright[i]], i * 3);
    });
    bulbGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(aCol, 3));
    bulbGeo.setAttribute('aData', new THREE.InstancedBufferAttribute(aData, 3));
    this.bulbMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: engine.uniforms.uTime,
        uReveal: { value: 0 },
        uPower: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute vec3 aData; // order, phase, brightness
        uniform float uTime; uniform float uReveal; uniform float uPower;
        varying vec3 vColor;
        void main() {
          float o = aData.x;
          float on = smoothstep(o, o + 0.035, uReveal) * smoothstep(o, o + 0.035, uPower * 1.06);
          float chase = 0.5 + 0.5 * sin(uTime * 2.2 - aData.y * 0.9);
          float tw = 0.55 + 0.3 * chase + 0.15 * sin(uTime * (3.0 + fract(aData.y) * 4.0) + aData.y * 7.0);
          vColor = aColor * (0.05 + on * tw * 2.1 * aData.z);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() { gl_FragColor = vec4(vColor, 1.0); }
      `,
    });
    this.bulbs = new THREE.InstancedMesh(bulbGeo, this.bulbMat, nb);
    bulbPos.forEach((p, i) => {
      m4.compose(p, noRot, new THREE.Vector3(bulbScale[i], bulbScale[i], bulbScale[i]));
      this.bulbs.setMatrixAt(i, m4);
    });
    this.bulbs.instanceMatrix.needsUpdate = true;
    this.bulbs.computeBoundingSphere();
    this.group.add(this.bulbs);

    // ——— ngôi sao ———
    this.star = new TreeStar(7.78);
    this.group.add(this.star.group);

    // ——— quà dưới gốc ———
    const giftCfg: [number, number, number, string, string][] = [
      [Math.PI / 2 - 0.75, 1.75, 0.5, '#a51c30', '#ffd38a'],
      [Math.PI / 2 + 0.95, 1.65, 0.42, '#f3e6cc', '#a51c30'],
      [-Math.PI / 2 + 0.5, 1.8, 0.56, '#0b4536', '#ffd38a'],
      [Math.PI + 0.35, 1.7, 0.38, '#e8c58a', '#a51c30'],
    ];
    for (const [ang, r, s, box, ribbon] of giftCfg) {
      const g = new GiftBox({ size: s, box, ribbon });
      g.group.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      g.group.rotation.y = rng() * TAU;
      g.group.scale.setScalar(0.0001);
      this.presents.push(g);
      this.group.add(g.group);
    }

    // ——— chấm lấp lánh gợi ý món chưa mở ———
    this.hintGeo = new THREE.BufferGeometry();
    const hn = this.ornaments.length;
    this.hintGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hn * 3), 3));
    this.hintGeo.setAttribute('aOn', new THREE.BufferAttribute(new Float32Array(hn), 1));
    const ph = new Float32Array(hn);
    for (let i = 0; i < hn; i++) ph[i] = rng();
    this.hintGeo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    this.hintMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uViewportScale: engine.uniforms.uViewportScale,
        uOpacity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aOn; attribute float aPhase;
        uniform float uTime; uniform float uViewportScale; uniform float uOpacity;
        varying float vA; varying float vRot;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float s = pow(max(0.0, sin(uTime * 1.4 + aPhase * 6.2831)), 8.0);
          gl_PointSize = clamp((0.16 + 0.22 * s) * uViewportScale / -mv.z, 0.0, 60.0);
          vA = aOn * uOpacity * s;
          vRot = uTime * 0.8 + aPhase * 6.0;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vRot;
        void main() {
          vec2 p = (gl_PointCoord - 0.5) * 2.0;
          float c = cos(vRot), s = sin(vRot);
          p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
          float d = length(p);
          float a = exp(-d * d * 14.0) + exp(-abs(p.x) * 14.0) * exp(-abs(p.y) * 2.4) + exp(-abs(p.y) * 14.0) * exp(-abs(p.x) * 2.4);
          gl_FragColor = vec4(vec3(1.8, 1.5, 1.0), clamp(a, 0.0, 1.0) * vA);
        }
      `,
    });
    const hints = new THREE.Points(this.hintGeo, this.hintMat);
    hints.frustumCulled = false;
    hints.renderOrder = 12;
    engine.scene.add(hints);

    engine.scene.add(this.group);
    this.applyProgress(true);
  }

  /** Bán kính tán lá tại độ cao y */
  envR(y: number): number {
    const f = y / this.envBin;
    const i = Math.floor(f);
    if (i < 0) return this.env[0];
    if (i >= this.env.length - 1) return this.env[this.env.length - 1];
    return this.env[i] + (this.env[i + 1] - this.env[i]) * (f - i);
  }

  redrawPhoto(o: Ornament) {
    if (!o.canvas || !o.texture) return;
    const item = this.photos.items[o.index];
    drawPolaroid(o.canvas, item?.status === 'loaded' ? item.image : null, item?.cfg.title ?? '', o.index, {
      x: item?.cfg.focusX,
      y: item?.cfg.focusY,
      zoom: item?.cfg.zoom,
    });
    o.texture.needsUpdate = true;
  }

  /** Vẽ lại mọi polaroid (sau khi font chữ viết tay tải xong) */
  redrawAllPhotos() {
    this.ornaments.filter((o) => o.kind === 'photo').forEach((o) => this.redrawPhoto(o));
  }

  /** Lấy mẫu điểm nằm đúng trên bề mặt lá thông (cho hệ hạt) */
  sampleFoliage(count: number, seed = 77): Float32Array {
    const rng = mulberry32(seed);
    const geo = this.foliage.geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const index = geo.index!;
    const triCount = index.count / 3;
    const cdf = new Float32Array(triCount);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let acc = 0;
    for (let i = 0; i < triCount; i++) {
      a.fromBufferAttribute(pos, index.getX(i * 3));
      b.fromBufferAttribute(pos, index.getX(i * 3 + 1));
      c.fromBufferAttribute(pos, index.getX(i * 3 + 2));
      acc += b.sub(a).cross(c.sub(a)).length() * 0.5;
      cdf[i] = acc;
    }
    const entries = this.foliageGrower.entries;
    const icdf = new Float32Array(entries.length);
    let iacc = 0;
    entries.forEach((e, i) => {
      iacc += e.s.x * e.s.x;
      icdf[i] = iacc;
    });
    const search = (arr: Float32Array, v: number) => {
      let lo = 0;
      let hi = arr.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] < v) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    const out = new Float32Array(count * 3);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const inst = search(icdf, rng() * iacc);
      const tri = search(cdf, rng() * acc);
      let u = rng();
      let w = rng();
      if (u + w > 1) {
        u = 1 - u;
        w = 1 - w;
      }
      a.fromBufferAttribute(pos, index.getX(tri * 3));
      b.fromBufferAttribute(pos, index.getX(tri * 3 + 1));
      c.fromBufferAttribute(pos, index.getX(tri * 3 + 2));
      p.copy(a)
        .addScaledVector(b.sub(a), u)
        .addScaledVector(c.sub(a), w);
      p.y += 0.03;
      this.foliageGrower.baseMatrix(inst, m);
      p.applyMatrix4(m);
      out[i * 3] = p.x;
      out[i * 3 + 1] = p.y;
      out[i * 3 + 2] = p.z;
    }
    return out;
  }

  setBuilt() {
    Object.assign(this.progress, { trunk: 1, foliage: 1, garland: 1, lights: 1, baubles: 1, ornaments: 1, photos: 1, star: 1, power: 1, dissolve: 0 });
  }

  setHidden() {
    Object.assign(this.progress, { trunk: 0, foliage: 0, garland: 0, lights: 0, baubles: 0, ornaments: 0, photos: 0, star: 0, power: 1, dissolve: 0 });
  }

  private changed(key: string, v: number) {
    if (this.cache[key] === v) return false;
    this.cache[key] = v;
    return true;
  }

  applyProgress(force = false) {
    const p = this.progress;
    const keep = 1 - p.dissolve;
    const trunk = Math.min(p.trunk, keep);
    if (force || this.changed('trunk', trunk)) {
      const k = easeOutCubic(clamp(trunk));
      this.trunk.scale.set(1, Math.max(0.0001, k), 1);
      this.trunk.visible = k > 0.001;
      this.mound.scale.set(1.35 * Math.max(0.0001, k), 0.25 * Math.max(0.0001, k), 1.35 * Math.max(0.0001, k));
      this.shadowMat.opacity = 0.55 * k;
    }
    const fol = Math.min(p.foliage, keep);
    if (force || this.changed('foliage', fol)) this.foliageGrower.set(fol, false, force);
    const gar = Math.min(p.garland, keep);
    if (force || this.changed('garland', gar)) this.beadGrower.set(gar, false, force);
    const bau = Math.min(p.baubles, keep);
    if (force || this.changed('baubles', bau)) {
      this.baubleGrower.set(bau, false, force);
      this.presents.forEach((g, i) => {
        const k = clamp(bau * 1.6 - i * 0.15);
        g.group.scale.setScalar(k <= 0 ? 0.0001 : easeOutBack(k, 1.8));
        g.group.visible = k > 0.001;
      });
    }
    this.bulbMat.uniforms.uReveal.value = Math.min(p.lights, keep) * 1.06;
    this.bulbMat.uniforms.uPower.value = p.power;
    // bóng đèn chỉ tồn tại khi đã có tán lá (cây chưa mọc thì không được thấy gì)
    this.bulbs.visible = Math.min(p.foliage, keep) > 0.45;
    const orn = Math.min(p.ornaments, keep);
    const pho = Math.min(p.photos, keep);
    for (const o of this.ornaments) {
      const src = o.kind === 'photo' ? pho : orn;
      o.appear = clamp((src * 1.25 - o.order) * 4);
      o.power = 0.2 + 0.8 * p.power;
    }
    this.star.appear = p.star;
    this.star.power = p.power;
    const lit = Math.min(p.lights, keep) * p.power;
    this.warmLight.intensity = 5 * lit;
    this.glowMat.opacity = 0.22 * lit;
  }

  update(dt: number, t: number, camera: THREE.Camera) {
    this.applyProgress();
    this.star.update(dt, camera);
    for (const o of this.ornaments) o.update(t, dt);
    for (const g of this.presents) g.update(dt);
    this.hintMat.uniforms.uOpacity.value = this.hints;
    if (this.hints > 0.001) {
      const pos = this.hintGeo.attributes.position as THREE.BufferAttribute;
      const on = this.hintGeo.attributes.aOn as THREE.BufferAttribute;
      this.ornaments.forEach((o, i) => {
        o.center(this.tmp);
        pos.setXYZ(i, this.tmp.x + 0.09, this.tmp.y + o.halfHeight * 0.75, this.tmp.z);
        on.setX(i, !o.discovered && !o.detached && o.kind !== 'secret' && o.appear > 0.9 ? 1 : 0);
      });
      pos.needsUpdate = true;
      on.needsUpdate = true;
    }
  }
}
