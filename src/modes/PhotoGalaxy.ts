import * as THREE from 'three';
import gsap from 'gsap';
import type { Experience } from '../story/Experience';
import type { Sequence } from '../utils/Sequence';
import type { Ornament } from '../objects/tree/Ornaments';
import type { Pickable } from '../core/Picker';
import { easeInOutCubic } from '../utils/math';

interface Card {
  group: THREE.Group;
  visual: THREE.Group;
  ring: number;
  angle: number;
  source: Ornament;
  start: THREE.Vector3;
  u: number;
  hover: number;
  mats: THREE.Material[];
  proxy: THREE.Mesh;
}

const RINGS = [
  { r: 6.4, tilt: new THREE.Euler(0.34, 0, 0.12), speed: 0.09, y: 4.4 },
  { r: 9.0, tilt: new THREE.Euler(-0.26, 0, -0.2), speed: -0.065, y: 4.8 },
  { r: 11.6, tilt: new THREE.Euler(0.16, 0, 0.3), speed: 0.045, y: 4.1 },
];

/** Photo Galaxy: mọi bức ảnh bay khỏi cây, xếp thành nhiều vòng quỹ đạo nghiêng quanh cây thông */
export class PhotoGalaxy {
  active = false;
  private cards: Card[] = [];
  private group = new THREE.Group();
  private quats = RINGS.map((r) => new THREE.Quaternion().setFromEuler(r.tilt));
  private tmp = new THREE.Vector3();
  private geo = new THREE.BoxGeometry(0.62, 0.75, 0.014);
  private paper = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.82, 0.76) });
  private orbitMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(1.5, 1.15, 0.7),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  private orbits = new THREE.Group();

  constructor(private x: Experience) {
    x.engine.scene.add(this.group);
    // vòng quỹ đạo phát sáng mờ
    RINGS.forEach((R, i) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 160; k++) {
        const a = (k / 160) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * R.r, 0, Math.sin(a) * R.r));
      }
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), this.orbitMat);
      line.quaternion.copy(this.quats[i]);
      line.position.y = R.y;
      line.frustumCulled = false;
      this.orbits.add(line);
    });
    this.orbits.visible = false;
    x.engine.scene.add(this.orbits);
  }

  private slot(c: Card, target: THREE.Vector3) {
    const R = RINGS[c.ring];
    target.set(Math.cos(c.angle) * R.r, 0, Math.sin(c.angle) * R.r).applyQuaternion(this.quats[c.ring]);
    target.y += R.y;
    return target;
  }

  async open(seq: Sequence) {
    const x = this.x;
    const photos = x.tree.ornaments.filter((o) => o.kind === 'photo');
    if (!photos.length) return;
    x.mode = 'galaxy';
    this.active = true;
    x.ui.setDock(false);
    x.ui.setProgressVisible(false);
    x.ui.hideCoach();
    x.picker.setTargets([]);
    x.picker.doubleTapEnabled = false;
    gsap.to(x.tree, { hints: 0, duration: 0.5 });
    x.audio.play('magic', { volume: 0.7 });

    const total = Math.max(photos.length, 18);
    const perRing = [Math.round(total * 0.27), Math.round(total * 0.35)];
    const counts = [perRing[0], perRing[1], total - perRing[0] - perRing[1]];
    let k = 0;
    counts.forEach((n, ring) => {
      for (let j = 0; j < n; j++) {
        const source = photos[k % photos.length];
        const group = new THREE.Group();
        const visual = new THREE.Group();
        const front = new THREE.MeshBasicMaterial({ map: source.texture! });
        const mesh = new THREE.Mesh(this.geo, [this.paper, this.paper, this.paper, this.paper, front, this.paper]);
        visual.add(mesh);
        const proxy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
        group.add(visual, proxy);
        group.scale.setScalar(0.86);
        const start = source.center();
        group.position.copy(start);
        this.group.add(group);
        this.cards.push({
          group,
          visual,
          ring,
          angle: (j / n) * Math.PI * 2 + ring * 0.7,
          source,
          start,
          u: 0,
          hover: 0,
          mats: [front],
          proxy,
        });
        k++;
      }
    });

    // ảnh trên cây thu lại, các thẻ bay ra quỹ đạo
    photos.forEach((o) => gsap.to(o, { suppress: 1, duration: 0.6, ease: 'power2.in' }));
    this.cards.forEach((c, i) => {
      seq.track(gsap.to(c, { u: 1, duration: 2, delay: 0.15 + i * 0.045, ease: 'none' }));
      seq.track(gsap.to(c.group.scale, { x: 1.6, y: 1.6, z: 1.6, duration: 1.8, delay: 0.15 + i * 0.045, ease: 'power2.out' }));
    });
    this.orbits.visible = true;
    seq.track(gsap.to(this.orbitMat, { opacity: 0.2, duration: 2.5, delay: 0.8 }));

    x.enterCinematic();
    const s = x.rig.getState();
    await seq.play(x.rig.tweenTo({ az: s.az, r: 17.5, y: 7, tx: 0, ty: 4.4, tz: 0 }, 2.4));
    x.rig.setOrbit({ target: new THREE.Vector3(0, 4.4, 0), min: 7, max: 32 });
    x.rig.autoRotateAllowed = true;
    x.ui.setGalaxy(true, () => x.run((sq) => this.close(sq)));
    x.picker.enabled = true;
    x.picker.setTargets(
      this.cards.map<Pickable>((c) => ({
        object: c.proxy,
        enabled: () => this.active && c.u > 0.95 && !x.ui.modalOpen,
        hover: (on) => gsap.to(c, { hover: on ? 1 : 0, duration: 0.3, overwrite: 'auto' }),
        tap: () => this.view(c),
      })),
    );
  }

  private view(c: Card) {
    const x = this.x;
    x.audio.play('sparkle', { volume: 0.7 });
    const photos = x.tree.ornaments.filter((o) => o.kind === 'photo');
    const items = photos.map((o) => {
      const it = x.photos.items[o.index];
      return { url: x.photos.displayUrl(o.index), title: it.cfg.title, caption: it.cfg.caption, date: it.cfg.date };
    });
    x.rig.controls.enabled = false;
    x.ui.openLightbox(
      items,
      photos.indexOf(c.source),
      () => {
        if (x.rig.mode === 'orbit') x.rig.controls.enabled = true;
      },
      (i) => x.discoverPhoto(photos[i]),
    );
  }

  async close(seq: Sequence) {
    const x = this.x;
    if (!this.active) return;
    x.ui.setGalaxy(false);
    x.picker.setTargets([]);
    x.audio.play('whoosh', { volume: 0.5 });
    x.enterCinematic();
    const def = x.rig.defaultState(x.rig.getState().az);
    seq.track(x.rig.tweenTo(def, 2.2));
    const tl = gsap.timeline();
    tl.to(this.orbitMat, { opacity: 0, duration: 0.8 }, 0);
    this.cards.forEach((c, i) => {
      c.start = c.source.center();
      tl.to(c, { u: 0, duration: 1.5, ease: 'none' }, i * 0.025);
      tl.to(c.group.scale, { x: 0.86, y: 0.86, z: 0.86, duration: 1.4, ease: 'power2.in' }, i * 0.025);
    });
    tl.call(() => x.tree.ornaments.filter((o) => o.kind === 'photo').forEach((o) => gsap.to(o, { suppress: 0, duration: 0.5 })), [], 1.2);
    await seq.play(tl);
    this.clear();
    if (x.rig.busy) await seq.wait(0.5);
    x.enterExplore(false);
  }

  /** Thoát ngay lập tức (khi xem lại từ đầu) */
  forceClose() {
    if (!this.active && !this.cards.length) return;
    this.x.ui.setGalaxy(false);
    this.x.tree.ornaments.forEach((o) => (o.suppress = 0));
    this.clear();
  }

  private clear() {
    this.active = false;
    gsap.killTweensOf(this.orbitMat);
    this.orbitMat.opacity = 0;
    this.orbits.visible = false;
    for (const c of this.cards) {
      gsap.killTweensOf(c);
      gsap.killTweensOf(c.group.scale);
      c.mats.forEach((m) => m.dispose());
      c.proxy.geometry.dispose();
      (c.proxy.material as THREE.Material).dispose();
      this.group.remove(c.group);
    }
    this.cards = [];
  }

  update(dt: number) {
    if (!this.cards.length) return;
    const cam = this.x.engine.camera;
    for (const c of this.cards) {
      c.angle += RINGS[c.ring].speed * dt;
      this.slot(c, this.tmp);
      const e = easeInOutCubic(c.u);
      c.group.position.lerpVectors(c.start, this.tmp, e);
      c.group.position.y += Math.sin(Math.PI * c.u) * 1.2;
      c.group.quaternion.copy(cam.quaternion);
      c.visual.scale.setScalar(1 + c.hover * 0.15);
      c.visual.rotation.z = Math.sin(c.angle * 2) * 0.06;
    }
  }
}
