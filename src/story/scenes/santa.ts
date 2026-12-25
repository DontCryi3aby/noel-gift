import * as THREE from 'three';
import gsap from 'gsap';
import { GOLDS, type Experience } from '../Experience';
import type { Sequence } from '../../utils/Sequence';
import { pick } from '../../utils/math';

/**
 * Scene 2 — Santa's Delivery
 * Xe tuần lộc bay ngang trời để lại vệt bụi vàng, thả hộp quà lơ lửng xuống trước mặt em.
 */
export async function playSanta(x: Experience, seq: Sequence) {
  x.phase = 'santa';
  const { rig, ui, santa, gift, cfg, engine, audio } = x;
  const cam = engine.camera;

  seq.track(gsap.to(rig.lookTarget, { x: 7, y: 9.5, z: -16, duration: 2.4, ease: 'power2.inOut' }));
  seq.track(gsap.to(cam.position, { y: 1.75, z: 12.2, duration: 2.4, ease: 'power2.inOut' }));
  await seq.wait(1.0);

  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(62, 25, -64),
      new THREE.Vector3(30, 16.5, -30),
      new THREE.Vector3(9, 11.5, -8),
      new THREE.Vector3(-8, 10.8, 4),
      new THREE.Vector3(-30, 14.5, 6),
      new THREE.Vector3(-72, 26, -22),
    ],
    false,
    'catmullrom',
    0.5,
  );
  santa.group.scale.setScalar(1.25);
  santa.trail = 1;
  santa.waving = 0;
  santa.gallop = 1;
  const bells = audio.sleighBells(11);
  let dropped = false;
  let dropDone: () => void = () => undefined;
  const landed = new Promise<void>((r) => (dropDone = r));
  const flight = santa.fly(curve, 10.5, {
    onUpdate: (u) => {
      const p = santa.group.position;
      bells?.(p.x / 28, Math.max(0, 1.1 - Math.abs(u - 0.42) * 1.6));
      santa.waving = Math.max(0, 1 - Math.abs(u - 0.47) * 4.5);
      if (!dropped && u >= 0.4) {
        dropped = true;
        seq.track(dropGift(x, p.clone(), dropDone));
      }
    },
  });
  seq.track(flight);
  void flight.then(() => santa.hide());

  await seq.wait(1.4);
  rig.setFollow(() => santa.group.position, 2.0);

  await seq.guard(landed);
  audio.play('chime', { volume: 0.7 });
  await seq.guard(ui.narrate([cfg.story.santa.line], 'default', 'lower'));
  await seq.wait(1.4);
  ui.showHint(cfg.story.santa.hint);

  await seq.until<void>((resolve) => {
    x.picker.doubleTapEnabled = false;
    x.picker.enabled = true;
    x.picker.setTargets([
      {
        object: gift.proxy,
        enabled: () => true,
        hover: (on) => gift.setHover(on),
        tap: () => resolve(),
      },
    ]);
    // nếu em chưa chạm, hộp quà sáng nhẹ lên để gợi ý
    const nudge = gsap.to(gift.magic, { seam: 1, glow: 1.3, duration: 1.2, delay: 6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    return () => {
      nudge.kill();
      x.picker.setTargets([]);
    };
  });
  ui.hideHint();
  gift.setHover(false);
  void ui.clearNarration(0.9);
}

/** Hộp quà rơi chậm, đung đưa như chiếc lông vũ, để lại vệt sáng */
function dropGift(x: Experience, from: THREE.Vector3, onLanded: () => void) {
  const { gift, rig, engine, trail } = x;
  const cam = engine.camera;
  gift.resetLid();
  gift.group.visible = true;
  gift.group.scale.setScalar(0.9);
  gift.group.position.copy(from).add(new THREE.Vector3(0, -0.7, 0));
  gift.group.rotation.set(0, 0, 0);
  gift.bob = 0;
  gift.magic.glow = 1;
  gift.magic.seam = 0.7;
  gift.setShadow(0);
  const start = gift.group.position.clone();
  const end = new THREE.Vector3(0, 0, 0);
  const s = { u: 0 };
  const center = new THREE.Vector3();
  rig.setFollow(null);
  const tl = gsap.timeline();
  tl.call(() => rig.setFollow(() => center.copy(gift.group.position).add(new THREE.Vector3(0, 0.5, 0)), 1.7), [], 0.9);
  tl.to(
    s,
    {
      u: 1,
      duration: 5,
      ease: 'sine.inOut',
      onUpdate: () => {
        const u = s.u;
        const k = 1 - u;
        gift.group.position.set(
          THREE.MathUtils.lerp(start.x, end.x, u) + Math.sin(u * Math.PI * 3) * 0.9 * k,
          THREE.MathUtils.lerp(start.y, end.y, 1 - Math.pow(1 - u, 1.6)),
          THREE.MathUtils.lerp(start.z, end.z, u) + Math.cos(u * Math.PI * 2.4) * 0.6 * k,
        );
        gift.group.rotation.y = u * Math.PI * 3;
        gift.group.rotation.z = Math.sin(u * Math.PI * 4) * 0.25 * k;
        gift.setShadow(Math.max(0, (u - 0.75) * 4));
        for (let i = 0; i < 3; i++) {
          const p = gift.group.position;
          trail.emit({
            x: p.x + (Math.random() - 0.5) * 0.5,
            y: p.y + 0.3 + (Math.random() - 0.5) * 0.4,
            z: p.z + (Math.random() - 0.5) * 0.5,
            vx: (Math.random() - 0.5) * 0.3,
            vy: 0.1 + Math.random() * 0.3,
            vz: (Math.random() - 0.5) * 0.3,
            life: 1.2 + Math.random(),
            size: 0.05 + Math.random() * 0.07,
            color: pick(GOLDS),
            shape: Math.random() < 0.3 ? 1 : 0,
          });
        }
      },
    },
    0,
  );
  tl.to(gift.group.scale, { x: 1, y: 1, z: 1, duration: 4, ease: 'power1.out' }, 0);
  tl.to(cam.position, { x: 0, y: 1.75, z: 5.6, duration: 5.2, ease: 'power2.inOut' }, 0.6);
  tl.call(
    () => {
      gift.group.rotation.set(0, gift.group.rotation.y, 0);
      gift.bob = 1;
      gift.setShadow(1);
      x.ringPulse(new THREE.Vector3(0, 0, 0), 6);
      x.sparkles.burst(new THREE.Vector3(0, 0.15, 0), {
        count: 60,
        speed: 1.4,
        up: 0.6,
        colors: [new THREE.Color(2, 2.1, 2.4), ...GOLDS],
        shape: 0,
        size: [0.04, 0.1],
        life: [0.8, 1.6],
      });
      onLanded();
    },
    [],
    5,
  );
  return tl;
}
