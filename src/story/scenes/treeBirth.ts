import * as THREE from 'three';
import gsap from 'gsap';
import { GOLDS, type Experience } from '../Experience';
import type { Sequence } from '../../utils/Sequence';

/**
 * Scene 3 — The Birth of Our Christmas Tree
 * Hộp quà bật mở → hàng nghìn hạt xoắn ốc bay lên → ghép thành cây thông.
 * Thân, tán lá, dây cườm, đèn, quả châu, ảnh và ngôi sao lần lượt xuất hiện; camera quay một vòng quanh cây.
 */
export async function playTreeBirth(x: Experience, seq: Sequence) {
  x.phase = 'treeBirth';
  const { rig, tree, gift, ui, audio, engine, cfg, world } = x;
  const tp = x.treeParticles;
  rig.setFollow(null);
  void x.photos.loadAll();

  audio.play('magic', { volume: 0.8 });
  seq.track(gsap.to(gift.magic, { glow: 1.6, seam: 1.4, duration: 0.8 }));
  await seq.play(gift.shake(0.8));

  // —— mở hộp ——
  audio.play('open');
  seq.track(gift.popLid());
  seq.track(gsap.fromTo(engine.bloomBoost, { value: 0.6 }, { value: 0, duration: 1.6, ease: 'power2.out' }));
  const top = new THREE.Vector3(0, 0.75, 0);
  x.sparkles.burst(top, {
    count: 160,
    speed: 3.4,
    up: 1.6,
    colors: [...GOLDS, new THREE.Color(0.6, 2.2, 1.3), new THREE.Color(2.4, 2.4, 2.4)],
    shape: 'mix',
    life: [1, 2.3],
    size: [0.06, 0.16],
  });
  x.ringPulse(new THREE.Vector3(), 9);

  tp.snap('gift');
  tp.u.uOpacity.value = 0;
  tp.u.uBrightness.value = 1.5;
  tp.u.uSize.value = 0.06;
  seq.track(gsap.to(tp.u.uOpacity, { value: 0.85, duration: 1.2, ease: 'power1.out' }));
  seq.track(tp.morph('tree', { duration: 6.8, swirl: 2, bulge: 1.3, lift: 2.4, noise: 0.6, stagger: 0.45 }));
  seq.track(
    gsap.to(gift.group.scale, {
      x: 0.001,
      y: 0.001,
      z: 0.001,
      duration: 1.5,
      delay: 0.6,
      ease: 'power2.in',
      onComplete: () => {
        gift.group.visible = false;
        gift.magic.glow = 0;
      },
    }),
  );

  // —— camera quay một vòng, kết thúc đúng ở góc nhìn khám phá ——
  rig.swayAmount = 0.02;
  const end = rig.defaultState(0);
  // lùi nhanh ra trước để vòng xoáy hạt không trùm lên camera, rồi quay chậm một vòng
  seq.track(rig.tweenTo({ az: 0.35, r: 10.5, y: 2.9, tx: 0, ty: 2.2, tz: 0 }, 2.6, { exactAz: true, ease: 'power2.out' }));
  seq.track(gsap.delayedCall(2.6, () => seq.track(rig.tweenTo({ ...end, az: Math.PI * 2 }, 11.5, { exactAz: true, ease: 'power1.inOut' }))));

  // —— cây mọc lên ——
  const P = tree.progress;
  const tl = gsap.timeline();
  tl.to(P, { trunk: 1, duration: 1.4, ease: 'power2.out' }, 1.8);
  tl.to(P, { foliage: 1, duration: 4.3, ease: 'power1.inOut' }, 2.3);
  tl.to(P, { garland: 1, duration: 2.2, ease: 'power1.inOut' }, 5.2);
  tl.to(P, { lights: 1, duration: 2.4, ease: 'power1.inOut' }, 5.8);
  tl.call(() => audio.play('sparkle', { volume: 0.6 }), [], 6);
  tl.to(P, { baubles: 1, duration: 2.0, ease: 'power1.out' }, 6.4);
  tl.to(P, { ornaments: 1, duration: 2.4, ease: 'power1.out' }, 7.0);
  tl.to(P, { photos: 1, duration: 2.2, ease: 'power1.out' }, 8.0);
  tl.to(world.state, { viewer: 1, duration: 3 }, 6);
  tl.to(P, { star: 1, duration: 1.4, ease: 'power2.out' }, 9.6);
  tl.call(
    () => {
      audio.play('chime');
      x.sparkles.burst(new THREE.Vector3(0, 7.8, 0), {
        count: 70,
        speed: 2.2,
        colors: GOLDS,
        shape: 1,
        size: [0.08, 0.18],
        life: [1, 2],
      });
    },
    [],
    9.8,
  );
  tl.fromTo(engine.bloomBoost, { value: 0 }, { value: 0.7, duration: 0.4, yoyo: true, repeat: 1, ease: 'power2.out' }, 9.7);
  const rest = x.restParticles(false, 3);
  if (rest) tl.add(rest, 8);
  seq.track(tl);

  await seq.wait(7.4);
  await seq.guard(ui.narrate([cfg.story.tree.line], 'default', 'bottom'));
  await seq.wait(5.2);
  await seq.guard(ui.clearNarration(1.5));
  if (tl.progress() < 1) await seq.guard(tl.then(() => undefined));
  await seq.wait(0.3);
}
