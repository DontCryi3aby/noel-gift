import * as THREE from 'three';
import gsap from 'gsap';
import type { LoveConfig } from '../config/types';
import { Engine } from '../core/Engine';
import { CameraRig } from '../core/CameraRig';
import { Picker, type Pickable } from '../core/Picker';
import { World } from '../world/World';
import { ChristmasTree } from '../objects/tree/ChristmasTree';
import { GiftBox } from '../objects/GiftBox';
import { SantaSleigh } from '../objects/SantaSleigh';
import { PhotoLibrary } from '../objects/PhotoLibrary';
import type { Ornament, OrnamentKind } from '../objects/tree/Ornaments';
import { MorphParticles } from '../effects/MorphParticles';
import { SparkleSystem } from '../effects/SparkleSystem';
import { Fireworks } from '../effects/Fireworks';
import { boxShape, heartShape } from '../effects/shapes';
import { AudioManager } from '../audio/AudioManager';
import { UI, type CategoryProgress, type DockAction } from '../ui/UI';
import { Sequence, isCancelled } from '../utils/Sequence';
import type { Quality } from '../utils/device';
import { glowTexture, ringTexture } from '../utils/textures';
import { pick, TAU } from '../utils/math';
import * as storage from '../utils/storage';
import { playIntro } from './scenes/intro';
import { playSanta } from './scenes/santa';
import { playTreeBirth } from './scenes/treeBirth';
import { playFinalGift } from './scenes/finalGift';
import { playFinale, playEpilogue } from './scenes/finale';
import { PhotoGalaxy } from '../modes/PhotoGalaxy';
import { WishSky } from '../modes/WishSky';
import { playMagic } from '../modes/MagicMode';
import { makePostcard } from '../modes/postcard';

export type Phase = 'loading' | 'intro' | 'santa' | 'treeBirth' | 'explore' | 'finalGift' | 'letter' | 'finale' | 'epilogue' | 'end';
export type Mode = 'none' | 'card' | 'photo' | 'magic' | 'galaxy' | 'wish' | 'busy';

const CATEGORY_LABELS: Record<OrnamentKind, string> = {
  photo: 'Kỷ niệm',
  reason: 'Lý do anh yêu em',
  wish: 'Lời chúc Giáng sinh',
  letter: 'Lời nhắn',
  snowflake: 'Lời yêu thương',
  secret: 'Bí mật',
};

export const GOLDS = ['#ffd38a', '#fff5e1', '#ffc56b', '#ffe7b0'].map((c) => new THREE.Color(c).multiplyScalar(2.2));

/** Bộ não của trải nghiệm: giữ mọi hệ thống, trạng thái câu chuyện và tương tác */
export class Experience {
  readonly engine: Engine;
  readonly rig: CameraRig;
  readonly picker: Picker;
  readonly world: World;
  readonly photos: PhotoLibrary;
  readonly tree: ChristmasTree;
  readonly gift: GiftBox;
  readonly finalGift: GiftBox;
  readonly santa: SantaSleigh;
  readonly sparkles: SparkleSystem;
  readonly trail: SparkleSystem;
  readonly fireworks: Fireworks;
  readonly treeParticles: MorphParticles;
  readonly skyHeart: MorphParticles;
  readonly heartCenter = new THREE.Vector3(0, 15.5, -5);
  readonly audio: AudioManager;
  readonly ui: UI;
  readonly galaxy: PhotoGalaxy;
  readonly wishes: WishSky;
  readonly letterProp: THREE.Mesh;
  phase: Phase = 'loading';
  mode: Mode = 'none';
  discovered = new Set<string>();
  finalGiftOpened = false;
  private seq: Sequence | null = null;
  private rings: THREE.Mesh[] = [];
  private lastSnowMsg = -1;

  constructor(
    container: HTMLElement,
    readonly cfg: LoveConfig,
    readonly quality: Quality,
    readonly baseUrl: string,
  ) {
    const engine = (this.engine = new Engine(container, quality));
    this.rig = new CameraRig(engine.camera, engine.renderer.domElement, quality);
    this.picker = new Picker(engine.renderer.domElement, engine.camera);
    this.audio = new AudioManager(cfg.audio, baseUrl);
    this.ui = new UI(
      container,
      cfg,
      {
        onSkip: () => this.skipIntro(),
        onMusic: (on) => {
          if (on && !this.audio.ready) void this.audio.unlock().then(() => this.audio.startMusic());
          this.audio.setMusic(on);
        },
        onSfx: (on) => this.audio.setSfx(on),
        onDock: (a) => this.onDock(a),
        onCategory: (k) => this.hintCategory(k),
        click: () => this.audio.play('click', { volume: 0.6 }),
      },
      { touch: quality.isTouch, musicOn: this.audio.musicOn, sfxOn: this.audio.sfxOn },
    );

    this.world = new World(engine);
    this.photos = new PhotoLibrary(cfg.photos, baseUrl);
    this.tree = new ChristmasTree(engine, cfg, this.photos);
    this.sparkles = new SparkleSystem(engine, quality.counts.sparkles, { gravity: -0.7, drag: 1.0 });
    this.trail = new SparkleSystem(engine, quality.counts.trail, { gravity: -0.12, drag: 1.3 });
    this.fireworks = new Fireworks(engine, quality.counts.fireworks);
    this.fireworks.onBurst = (pos) => {
      const d = pos.distanceTo(engine.camera.position);
      this.audio.play('firework', { volume: 0.45, delay: Math.min(0.6, d / 340), pan: THREE.MathUtils.clamp((pos.x - engine.camera.position.x) / 60, -0.8, 0.8) });
    };

    this.santa = new SantaSleigh(this.trail);
    engine.scene.add(this.santa.group);
    void this.santa.tryLoadModel(cfg.models?.santaSleigh, baseUrl);

    this.gift = new GiftBox({ size: 0.62, box: '#e2b867', ribbon: '#a51c30', magic: true, light: true });
    this.gift.group.visible = false;
    engine.scene.add(this.gift.group);
    this.finalGift = new GiftBox({ size: 0.78, box: '#a51c30', ribbon: '#ffd38a', magic: true, light: true });
    this.finalGift.group.visible = false;
    engine.scene.add(this.finalGift.group);

    // hệ hạt của cây
    const tp = (this.treeParticles = new MorphParticles(
      engine,
      quality.counts.treeParticles,
      [
        { color: '#3ddc97', weight: 0.3 },
        { color: '#1aa36f', weight: 0.2 },
        { color: '#ffd38a', weight: 0.28 },
        { color: '#fff5e1', weight: 0.17 },
        { color: '#ff6b6b', weight: 0.05 },
      ],
      3,
    ));
    tp.addShape('gift', boxShape(tp.count, new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0.6, 0.6, 0.6)));
    tp.addShape('tree', this.tree.sampleFoliage(tp.count));

    // hạt vàng bay lên thành trái tim khổng lồ (Scene 6)
    const sh = (this.skyHeart = new MorphParticles(
      engine,
      quality.counts.heartParticles,
      [
        { color: '#ffd38a', weight: 0.45 },
        { color: '#ffb35c', weight: 0.2 },
        { color: '#fff5e1', weight: 0.15 },
        { color: '#ff7a8a', weight: 0.2 },
      ],
      9,
    ));
    sh.points.position.copy(this.heartCenter);
    sh.u.uCenter.value.set(-this.heartCenter.x, 0, -this.heartCenter.z);
    const rise = this.tree.sampleFoliage(sh.count, 91);
    for (let i = 0; i < sh.count; i++) {
      rise[i * 3] -= this.heartCenter.x;
      rise[i * 3 + 1] -= this.heartCenter.y;
      rise[i * 3 + 2] -= this.heartCenter.z;
    }
    sh.addShape('rise', rise);
    const heart = heartShape(sh.count, new THREE.Vector3(), 3.3, 0, 17);
    sh.addShape('heart', heart);
    const fall = new Float32Array(heart.length);
    for (let i = 0; i < sh.count; i++) {
      fall[i * 3] = heart[i * 3] * 1.5 + (Math.random() - 0.5) * 4;
      fall[i * 3 + 1] = heart[i * 3 + 1] - 6 - Math.random() * 6;
      fall[i * 3 + 2] = heart[i * 3 + 2] * 1.5 + (Math.random() - 0.5) * 4;
    }
    sh.addShape('fall', fall);

    this.galaxy = new PhotoGalaxy(this);
    this.wishes = new WishSky(engine);

    this.letterProp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.5, 1.15), transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.letterProp.visible = false;
    engine.scene.add(this.letterProp);

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({
          map: ringTexture(),
          color: new THREE.Color(2, 1.5, 0.8),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      ring.renderOrder = 3;
      engine.scene.add(ring);
      this.rings.push(ring);
    }

    // khôi phục tiến trình đã lưu
    const saved = storage.load<{ discovered: string[]; finalGiftOpened: boolean } | null>('progress', null);
    if (saved) {
      saved.discovered.forEach((id) => this.discovered.add(id));
      this.finalGiftOpened = !!saved.finalGiftOpened;
      this.tree.ornaments.forEach((o) => (o.discovered = this.discovered.has(this.idOf(o))));
    }

    this.rig.onInteract = () => this.ui.hideCoach();
    this.picker.setOccluders([this.tree.foliage]);
    this.picker.setSurfaces([this.tree.foliage]);
    this.picker.onDoubleTapEmpty = (p) => {
      if (!this.explorable || this.mode !== 'none') return;
      if (p) this.rig.focusOn(p, 4.2);
      else this.rig.resetView();
    };

    // cú chạm đầu tiên ở bất kỳ đâu => bật âm thanh (trình duyệt không cho tự phát).
    // Nghe cả lúc nhấc tay: trên điện thoại, nhiều trình duyệt chỉ cho phát tiếng từ thời điểm đó.
    const wakeAudio = () => {
      if (this.phase === 'loading' || this.audio.running) return;
      void this.audio.unlock().then(() => this.audio.startMusic());
    };
    ['pointerdown', 'pointerup', 'keydown'].forEach((ev) => window.addEventListener(ev, wakeAudio, { capture: true }));

    engine.add((dt, t) => this.update(dt, t));
    if (import.meta.env.DEV) (window as unknown as { __gsap: typeof gsap }).__gsap = gsap;
    engine.onContextLost = () => {
      this.ui.toast('Thiết bị cần tải lại trải nghiệm — chạm để tải lại ✦', 600000);
      window.addEventListener('pointerdown', () => location.reload(), { once: true });
    };
  }

  /** Biên dịch trước mọi shader (kể cả vật đang ẩn) để không giật khi chúng xuất hiện */
  prewarm() {
    const hidden: THREE.Object3D[] = [];
    this.engine.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    try {
      this.engine.renderer.compile(this.engine.scene, this.engine.camera);
    } catch (e) {
      console.warn('[prewarm]', e);
    }
    hidden.forEach((o) => (o.visible = false));
  }

  // ——————————————————— vòng lặp ———————————————————
  private update(dt: number, t: number) {
    this.rig.update(dt);
    this.picker.update();
    this.world.update(dt, t);
    this.tree.update(dt, t, this.engine.camera);
    this.gift.update(dt);
    this.finalGift.update(dt);
    this.santa.update(dt);
    this.galaxy.update(dt);
    this.wishes.update(dt);
    this.fireworks.update(dt);
    this.sparkles.update();
    this.trail.update();
  }

  // ——————————————————— điều phối câu chuyện ———————————————————
  run(fn: (seq: Sequence) => Promise<void>) {
    this.seq?.cancel();
    const seq = (this.seq = new Sequence());
    fn(seq).catch((e) => {
      if (!isCancelled(e)) console.error(e);
    });
    return seq;
  }

  cancelSeq() {
    this.seq?.cancel();
    this.seq = null;
  }

  get explorable() {
    return this.phase === 'explore' || this.phase === 'end';
  }

  begin() {
    const scene = new URLSearchParams(location.search).get('scene');
    this.resetToStart();
    if (scene === 'explore' || scene === 'final' || scene === 'finale' || scene === 'epilogue') {
      this.jumpToExplore(false);
      if (scene === 'final') {
        this.tree.ornaments.filter((o) => o.kind !== 'secret').forEach((o) => this.markDiscovered(o, false));
        this.updateProgress();
        this.checkUnlock();
      } else if (scene === 'finale' || scene === 'epilogue') {
        this.finalGiftOpened = true;
        this.enterCinematic();
        this.run(async (seq) => {
          if (scene === 'finale') await playFinale(this, seq);
          else await playEpilogue(this, seq);
        });
      }
      return;
    }
    this.run(async (seq) => {
      await playIntro(this, seq);
      await playSanta(this, seq);
      await playTreeBirth(this, seq);
      this.enterExplore(true);
    });
  }

  /** Trạng thái ban đầu: trời tối, chưa có cây */
  resetToStart() {
    const u = this.treeParticles.u;
    this.world.setDark();
    this.world.shootingStars.enabled = false;
    this.ui.setBlack(true);
    this.ui.resetOverlays();
    this.ui.setTop(false);
    this.ui.setProgressVisible(false);
    this.ui.setDock(false);
    this.ui.setSkip(false);
    this.tree.setHidden();
    this.tree.star.boost = 0;
    this.tree.hints = 0;
    this.tree.ornaments.forEach((o) => {
      o.suppress = 0;
      o.hover = 0;
    });
    this.treeParticles.snap('gift');
    u.uOpacity.value = 0;
    u.uBrightness.value = 1;
    u.uSize.value = 0.05;
    u.uTintAmount.value = 0;
    u.uBeat.value = 0;
    this.skyHeart.snap('rise');
    this.skyHeart.u.uOpacity.value = 0;
    this.skyHeart.points.rotation.set(0, 0, 0);
    this.gift.group.visible = false;
    this.gift.resetLid();
    this.gift.magic.glow = this.gift.magic.seam = this.gift.magic.hover = 0;
    this.gift.bob = 0;
    this.finalGift.resetLid();
    this.finalGift.group.visible = false;
    this.santa.hide();
    this.fireworks.stop();
    this.letterProp.visible = false;
    this.galaxy.forceClose();
    this.engine.bloomBoost.value = 0;
    this.engine.renderer.toneMappingExposure = 1;
    this.picker.setTargets([]);
    this.picker.doubleTapEnabled = false;
    this.mode = 'none';
    this.rig.setCinematic();
    this.rig.setFollow(null);
    this.rig.autoRotateAllowed = false;
    this.audio.duck(1, 0.5);
  }

  /** Đặt mọi thứ về trạng thái "cây đã dựng xong" (Bỏ qua phần mở đầu) */
  jumpToExplore(coach = true) {
    this.cancelSeq();
    this.ui.resetOverlays();
    this.ui.setBlack(false);
    this.world.setFull();
    this.world.shootingStars.enabled = true;
    this.santa.hide();
    this.gift.group.visible = false;
    this.fireworks.stop();
    this.tree.setBuilt();
    this.tree.star.boost = 0;
    this.restParticles(true);
    this.skyHeart.u.uOpacity.value = 0;
    this.engine.bloomBoost.value = 0;
    this.rig.setCinematic();
    this.rig.setFollow(null);
    this.rig.swayAmount = 0;
    this.rig.applyState(this.rig.defaultState());
    this.enterExplore(coach);
  }

  /** Hạt trên cây về trạng thái nghỉ (lấp lánh nhẹ trên lá) */
  restParticles(snap = false, duration = 2) {
    const tp = this.treeParticles;
    if (snap) {
      tp.snap('tree');
      tp.u.uOpacity.value = 0.42;
      tp.u.uBrightness.value = 1;
      tp.u.uSize.value = 0.045;
      tp.u.uTintAmount.value = 0;
      tp.u.uBeat.value = 0;
      return null;
    }
    const tl = gsap.timeline();
    tl.to(tp.u.uOpacity, { value: 0.42, duration }, 0);
    tl.to(tp.u.uBrightness, { value: 1, duration }, 0);
    tl.to(tp.u.uSize, { value: 0.045, duration }, 0);
    tl.to(tp.u.uTintAmount, { value: 0, duration }, 0);
    return tl;
  }

  skipIntro() {
    if (!['intro', 'santa', 'treeBirth'].includes(this.phase)) return;
    void this.audio.unlock().then(() => this.audio.startMusic());
    this.jumpToExplore(true);
  }

  replay() {
    this.cancelSeq();
    this.discovered.clear();
    this.finalGiftOpened = false;
    this.tree.ornaments.forEach((o) => (o.discovered = false));
    storage.remove('progress');
    this.resetToStart();
    this.updateProgress();
    this.run(async (seq) => {
      await playIntro(this, seq);
      await playSanta(this, seq);
      await playTreeBirth(this, seq);
      this.enterExplore(false);
    });
  }

  /** Chuyển từ điều khiển tự do sang điện ảnh (giữ nguyên góc nhìn) */
  enterCinematic() {
    if (this.rig.mode === 'orbit') this.rig.lookTarget.copy(this.rig.controls.target);
    this.rig.setCinematic();
  }

  enterExplore(coach: boolean) {
    this.phase = this.finalGiftOpened ? 'end' : 'explore';
    this.mode = 'none';
    this.rig.swayAmount = 0;
    this.rig.setFollow(null);
    this.rig.setOrbit({ target: new THREE.Vector3(0, 3.6, 0), min: 2.2 });
    this.rig.autoRotateAllowed = true;
    this.ui.setSkip(false);
    this.ui.setTop(true);
    this.ui.setProgressVisible(true);
    this.ui.setDock(true);
    this.ui.setDockEnabled(true);
    this.ui.hideEnd();
    gsap.to(this.tree, { hints: 1, duration: 2 });
    this.picker.doubleTapEnabled = true;
    this.picker.enabled = true;
    this.picker.setTargets(this.explorePickables());
    this.updateProgress();
    if (this.finalGiftOpened) this.placeFinalGift(true);
    if (coach) {
      this.ui.showCoach(this.cfg.story.explore.hint, this.quality.isTouch ? this.cfg.story.explore.gestureTouch : this.cfg.story.explore.gestureMouse);
    }
    void this.photos.loadAll();
    gsap.delayedCall(1.2, () => this.checkUnlock());
  }

  explorePickables(): Pickable[] {
    const list: Pickable[] = this.tree.ornaments.map((o) => ({
      object: o.proxy,
      enabled: () => this.mode === 'none' && this.explorable && o.appear > 0.9 && !o.detached && o.suppress < 0.1,
      hover: (on: boolean) => o.setHover(on),
      tap: () => this.openOrnament(o),
      doubleTap: () => this.rig.focusOn(o.center(), o.kind === 'photo' ? 2.3 : 2.6),
      occludable: o.kind === 'secret',
    }));
    list.push({
      object: this.finalGift.proxy,
      enabled: () => this.mode === 'none' && this.phase === 'end' && this.finalGift.group.visible,
      hover: (on) => this.finalGift.setHover(on),
      tap: () => this.rereadLetter(),
    });
    return list;
  }

  /** Món quà cuối nằm lại trước cây sau khi đã mở (chạm để đọc lại thư) */
  placeFinalGift(visible: boolean) {
    const g = this.finalGift;
    g.resetLid();
    g.group.visible = visible;
    g.group.scale.setScalar(1);
    g.group.position.set(0, 0, 3.7);
    g.group.rotation.y = 0.25;
    g.bob = 0;
    g.setShadow(1);
    g.magic.glow = 0.35;
    g.magic.seam = 0.5;
  }

  rereadLetter() {
    if (this.mode !== 'none') return;
    this.mode = 'card';
    this.picker.enabled = false;
    this.audio.play('open', { volume: 0.6 });
    this.ui.openLetter(this.cfg.finalLetter, {
      typewriter: false,
      onClose: () => {
        this.mode = 'none';
        this.picker.enabled = true;
      },
    });
  }

  // ——————————————————— khám phá ———————————————————
  idOf(o: Ornament) {
    return `${o.kind}-${o.index}`;
  }

  private markDiscovered(o: Ornament, save = true) {
    if (o.discovered) return false;
    o.discovered = true;
    this.discovered.add(this.idOf(o));
    if (save) this.saveProgress();
    return true;
  }

  saveProgress() {
    storage.save('progress', { discovered: [...this.discovered], finalGiftOpened: this.finalGiftOpened });
  }

  requiredTotal() {
    return this.tree.ornaments.filter((o) => o.kind !== 'secret').length;
  }

  requiredFound() {
    return this.tree.ornaments.filter((o) => o.kind !== 'secret' && o.discovered).length;
  }

  /** Đã đủ điều kiện để món quà cuối hiện ra chưa — theo `unlockFinalGiftAfter` trong config */
  finalGiftReady() {
    const rule = this.cfg.unlockFinalGiftAfter;
    const all = this.tree.ornaments.filter((o) => o.kind !== 'secret');
    const photos = all.filter((o) => o.kind === 'photo');
    // cây không có ảnh nào thì quay về "mở hết", tránh quà hiện ra ngay từ đầu
    const onlyPhotos = typeof rule === 'object' && photos.length > 0;
    const pool = onlyPhotos ? photos : all;
    const asked = onlyPhotos ? rule.photos : typeof rule === 'number' ? rule : pool.length;
    const need = Math.min(pool.length, Math.max(1, Math.floor(asked)));
    return pool.filter((o) => o.discovered).length >= need;
  }

  /** Ảnh xem lớn trong Thiên hà ảnh cũng tính là đã khám phá */
  discoverPhoto(o: Ornament) {
    if (this.markDiscovered(o)) this.updateProgress();
  }

  updateProgress() {
    const kinds: OrnamentKind[] = ['photo', 'reason', 'wish', 'letter', 'snowflake', 'secret'];
    const cats: CategoryProgress[] = [];
    for (const k of kinds) {
      const list = this.tree.ornaments.filter((o) => o.kind === k);
      if (!list.length) continue;
      cats.push({ kind: k, label: CATEGORY_LABELS[k], found: list.filter((o) => o.discovered).length, total: list.length });
    }
    const found = this.requiredFound();
    const total = this.requiredTotal();
    this.ui.setProgress(found, total, cats, found >= total);
  }

  openOrnament(o: Ornament) {
    if (this.mode !== 'none' || !this.explorable) return;
    this.picker.cancelPending();
    this.picker.clearHover();
    this.rig.controls.autoRotate = false;
    this.ui.hideCoach();
    const first = this.markDiscovered(o);
    const c = o.center();
    if (first) {
      this.audio.play('chime');
      this.sparkles.burst(c, {
        count: 46,
        speed: 1.6,
        up: 0.4,
        colors: o.kind === 'secret' || o.kind === 'reason' ? [new THREE.Color(2.4, 0.6, 0.7), ...GOLDS] : o.kind === 'snowflake' ? [new THREE.Color(1.6, 2, 2.6), new THREE.Color(2.4, 2.4, 2.4)] : GOLDS,
        shape: o.kind === 'secret' ? 2 : 'mix',
        size: [0.05, 0.12],
        life: [0.8, 1.7],
      });
      this.ui.flashProgress();
      this.updateProgress();
    } else {
      this.audio.play('sparkle', { volume: 0.7 });
    }
    o.pulse();
    const n = (k: OrnamentKind) => this.tree.ornaments.filter((x) => x.kind === k).length;
    const done = () => {
      this.mode = 'none';
      this.picker.enabled = true;
      if (this.rig.mode === 'orbit') this.rig.controls.enabled = true;
      this.checkUnlock();
    };
    this.mode = o.kind === 'photo' ? 'photo' : 'card';
    this.picker.enabled = false;
    this.rig.controls.enabled = false;
    const cfg = this.cfg;
    switch (o.kind) {
      case 'photo':
        this.viewPhoto(o, done);
        return;
      case 'reason':
        this.ui.openCard({ kind: 'reason', kicker: `Lý do anh yêu em · ${o.index + 1}/${n('reason')}`, title: 'Lý do anh yêu em', body: cfg.reasons[o.index] }, done);
        break;
      case 'wish':
        this.ui.openCard({ kind: 'wish', kicker: `Lời chúc Giáng sinh · ${o.index + 1}/${n('wish')}`, body: cfg.wishes[o.index] }, done);
        break;
      case 'letter':
        this.ui.openCard({ kind: 'letter', kicker: 'Lời nhắn riêng', title: cfg.letters[o.index].title, body: cfg.letters[o.index].body }, done);
        break;
      case 'snowflake': {
        const msgs = cfg.snowflakeMessages;
        let i = Math.floor(Math.random() * msgs.length);
        if (msgs.length > 1 && i === this.lastSnowMsg) i = (i + 1) % msgs.length;
        this.lastSnowMsg = i;
        this.ui.openCard({ kind: 'snowflake', kicker: 'Lời yêu thương', body: msgs[i] ?? '' }, done);
        break;
      }
      case 'secret':
        this.audio.play('heartbeat');
        for (let k = 0; k < 3; k++) {
          gsap.delayedCall(k * 0.25, () =>
            this.sparkles.burst(c, { count: 24, speed: 1.3, up: 0.8, colors: [new THREE.Color(2.6, 0.5, 0.7), new THREE.Color(2.4, 1.2, 1.4)], shape: 2, size: [0.08, 0.16], life: [1.2, 2.2] }),
          );
        }
        this.ui.openCard({ kind: 'secret', kicker: 'Bí mật', title: cfg.secret.title, body: cfg.secret.message }, done);
        break;
    }
  }

  /** Polaroid bay ra khỏi cây, xoay về phía camera; đóng lại thì bay về chỗ cũ */
  private viewPhoto(o: Ornament, done: () => void) {
    const body = o.body;
    const parent = body.parent!;
    const home = { p: body.position.clone(), q: body.quaternion.clone(), s: body.scale.clone() };
    const cam = this.engine.camera;
    o.detached = true;
    o.hover = 0;
    this.engine.scene.attach(body);
    const fov = THREE.MathUtils.degToRad(cam.fov);
    const tan = Math.tan(fov / 2);
    const dH = 0.66 / (0.56 * 2 * tan);
    const dW = 0.56 / (0.78 * 2 * tan * cam.aspect);
    const d = Math.max(dH, dW);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const target = cam.position.clone().addScaledVector(fwd, d).addScaledVector(up, d * tan * 0.25);
    const q0 = body.quaternion.clone();
    const q1 = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.035)));
    const p0 = body.position.clone();
    const s = { t: 0 };
    this.audio.play('whoosh', { volume: 0.5 });
    // ánh sáng đi theo camera quá gần ảnh sẽ làm cháy sáng => dịu lại khi xem ảnh
    gsap.to(this.world.state, { viewer: 0.08, duration: 0.9, overwrite: 'auto' });
    gsap.to(s, {
      t: 1,
      duration: 1.1,
      ease: 'power3.inOut',
      onUpdate: () => {
        body.position.lerpVectors(p0, target, s.t);
        body.position.y += Math.sin(Math.PI * s.t) * 0.25;
        body.quaternion.slerpQuaternions(q0, q1, s.t);
      },
      onComplete: () => {
        const item = this.photos.items[o.index];
        const total = this.tree.ornaments.filter((x) => x.kind === 'photo').length;
        this.ui.showPhotoCaption(
          { title: item.cfg.title, caption: item.cfg.caption, date: item.cfg.date, counter: `Kỷ niệm ${o.index + 1}/${total}` },
          () => this.returnPhoto(o, parent, home, done),
        );
      },
    });
  }

  private returnPhoto(o: Ornament, parent: THREE.Object3D, home: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }, done: () => void) {
    const body = o.body;
    parent.updateWorldMatrix(true, false);
    const m = new THREE.Matrix4().compose(home.p, home.q, home.s).premultiply(parent.matrixWorld);
    const wp = new THREE.Vector3();
    const wq = new THREE.Quaternion();
    const ws = new THREE.Vector3();
    m.decompose(wp, wq, ws);
    const p0 = body.position.clone();
    const q0 = body.quaternion.clone();
    const s = { t: 0 };
    this.audio.play('whoosh', { volume: 0.35 });
    gsap.to(this.world.state, { viewer: 1, duration: 1.2, overwrite: 'auto' });
    gsap.to(s, {
      t: 1,
      duration: 1,
      ease: 'power3.inOut',
      onUpdate: () => {
        body.position.lerpVectors(p0, wp, s.t);
        body.quaternion.slerpQuaternions(q0, wq, s.t);
      },
      onComplete: () => {
        parent.attach(body);
        body.position.copy(home.p);
        body.quaternion.copy(home.q);
        body.scale.copy(home.s);
        o.detached = false;
        done();
      },
    });
  }

  checkUnlock() {
    if (this.phase !== 'explore' || this.finalGiftOpened || this.mode !== 'none') return;
    if (!this.finalGiftReady()) return;
    this.mode = 'busy';
    this.run(async (seq) => {
      await playFinalGift(this, seq);
      await playFinale(this, seq);
    });
  }

  /** Gợi ý: bay tới một món chưa khám phá thuộc loại được chọn */
  hintCategory(kind: OrnamentKind) {
    if (!this.explorable || this.mode !== 'none') return;
    if (kind === 'secret') {
      const found = this.tree.ornaments.some((o) => o.kind === 'secret' && o.discovered);
      this.ui.toast(found ? 'Em đã tìm thấy trái tim của anh rồi ♥' : 'Có một bí mật nhỏ đang trốn sâu trong tán lá… phía sau cây ấy.');
      return;
    }
    const list = this.tree.ornaments.filter((o) => o.kind === kind);
    const target = list.find((o) => !o.discovered) ?? pick(list);
    if (!target) return;
    if (list.every((o) => o.discovered)) this.ui.toast('Em đã mở hết những món này rồi ✦');
    this.rig.focusOn(target.center(), target.kind === 'photo' ? 2.6 : 2.9);
    gsap.delayedCall(1.4, () => target.pulse());
  }

  // ——————————————————— chế độ đặc biệt ———————————————————
  private onDock(a: DockAction) {
    if (!this.explorable) return;
    if (a === 'reset') {
      if (this.mode === 'none' || this.mode === 'galaxy') this.rig.resetView();
      return;
    }
    if (a === 'replay') {
      this.replay();
      return;
    }
    if (this.mode !== 'none') return;
    switch (a) {
      case 'magic':
        this.run((seq) => playMagic(this, seq));
        break;
      case 'galaxy':
        this.run((seq) => this.galaxy.open(seq));
        break;
      case 'wish': {
        this.mode = 'wish';
        this.picker.enabled = false;
        this.ui.openWish(this.wishes.count, (text) => this.run((seq) => this.wishes.play(this, seq, text)));
        // khi đóng mà không gửi
        const check = () => {
          if (!this.ui.modalOpen && this.mode === 'wish' && !this.wishes.flying) {
            this.mode = 'none';
            this.picker.enabled = true;
          } else if (this.mode === 'wish' && !this.wishes.flying) requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
        break;
      }
      case 'time':
        this.mode = 'card';
        this.picker.enabled = false;
        this.ui.openTime(new Date(this.cfg.loveStartDate), `${this.cfg.boyfriendName} ♥ ${this.cfg.girlfriendName}`);
        this.waitModalClose();
        break;
      case 'postcard':
        this.mode = 'card';
        this.picker.enabled = false;
        this.ui.openPostcard(this.cfg.postcard.messages, (msg) => makePostcard(this, msg));
        this.waitModalClose();
        break;
    }
  }

  private waitModalClose() {
    const check = () => {
      if (!this.ui.modalOpen) {
        this.mode = 'none';
        this.picker.enabled = true;
      } else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }

  // ——————————————————— tiện ích hiệu ứng ———————————————————
  /** Vòng sáng lan trên mặt tuyết */
  ringPulse(pos: THREE.Vector3, scale = 7, color?: THREE.Color) {
    const ring = this.rings.find((r) => !r.visible) ?? this.rings[0];
    const mat = ring.material as THREE.MeshBasicMaterial;
    if (color) mat.color.copy(color);
    ring.position.set(pos.x, pos.y + 0.04, pos.z);
    ring.visible = true;
    ring.scale.setScalar(0.3);
    mat.opacity = 1;
    gsap.to(ring.scale, { x: scale, y: scale, z: scale, duration: 1.8, ease: 'power2.out' });
    gsap.to(mat, { opacity: 0, duration: 1.8, ease: 'power1.in', onComplete: () => (ring.visible = false) });
  }

  /** Dải hạt vàng xoắn từ đỉnh cây xuống gốc */
  spiralRibbon(duration: number) {
    const s = { u: 0 };
    const tmp = new THREE.Vector3();
    return gsap.to(s, {
      u: 1,
      duration,
      ease: 'power1.inOut',
      onUpdate: () => {
        const y = 7.7 - s.u * 7.4;
        for (const off of [0, Math.PI]) {
          const ang = s.u * TAU * 3.2 + off;
          const r = this.tree.envR(y) + 0.35;
          for (let k = 0; k < 6; k++) {
            tmp.set(Math.cos(ang) * r + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.2, Math.sin(ang) * r + (Math.random() - 0.5) * 0.2);
            this.trail.emit({
              x: tmp.x,
              y: tmp.y,
              z: tmp.z,
              vx: (Math.random() - 0.5) * 0.3,
              vy: (Math.random() - 0.5) * 0.3,
              vz: (Math.random() - 0.5) * 0.3,
              life: 1.2 + Math.random() * 1.2,
              size: 0.05 + Math.random() * 0.08,
              color: pick(GOLDS),
              shape: Math.random() < 0.35 ? 1 : 0,
            });
          }
        }
      },
    });
  }

  /** Quầng sáng nhỏ để làm "hạt điều ước" */
  makeOrb() {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(2.4, 1.9, 1.1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    s.renderOrder = 12;
    return s;
  }
}
