import * as THREE from 'three';
import gsap from 'gsap';
import { GOLDS, type Experience } from '../Experience';
import type { Sequence } from '../../utils/Sequence';

/**
 * Scene 5 — The Final Gift
 * Ngôi sao rực sáng → dải hạt chạy từ đỉnh xuống gốc → hộp quà đỏ ruy băng vàng hiện ra → mở ra bức thư tình.
 */
export async function playFinalGift(x: Experience, seq: Sequence) {
  x.phase = 'finalGift';
  x.mode = 'busy';
  const { rig, tree, ui, audio, engine, cfg, finalGift: g } = x;
  ui.setDockEnabled(false);
  ui.setDock(false);
  ui.hideCoach();
  ui.setProgressVisible(true);
  x.picker.setTargets([]);
  x.picker.doubleTapEnabled = false;
  gsap.to(tree, { hints: 0, duration: 1 });
  x.enterCinematic();

  await seq.wait(0.6);
  const s0 = rig.getState();
  const az = s0.az;
  await seq.play(rig.tweenTo({ az, r: rig.fitDistance() * 1.12, y: 4.4, tx: 0, ty: 4.0, tz: 0 }, 2.4));

  // ngôi sao rực sáng
  audio.play('magic');
  seq.track(gsap.to(tree.star, { boost: 1, duration: 1.8, ease: 'power2.inOut' }));
  seq.track(gsap.fromTo(engine.bloomBoost, { value: 0 }, { value: 0.55, duration: 1.4, yoyo: true, repeat: 1, ease: 'sine.inOut' }));
  await seq.wait(1.6);

  // dải hạt từ đỉnh xuống gốc
  audio.play('wish', { volume: 0.8 });
  await seq.play(x.spiralRibbon(3.2));

  // hộp quà xuất hiện ở phía trước, đối diện camera
  const pos = new THREE.Vector3(Math.sin(az) * 3.7, 0, Math.cos(az) * 3.7);
  g.resetLid();
  g.group.position.copy(pos);
  g.group.rotation.y = az + 0.25;
  g.group.visible = true;
  g.group.scale.setScalar(0.001);
  g.bob = 0;
  g.setShadow(1);
  g.magic.glow = 1.2;
  g.magic.seam = 1;
  audio.play('chime');
  x.ringPulse(pos, 6);
  x.sparkles.burst(pos.clone().setY(0.5), { count: 90, speed: 2, up: 0.8, colors: GOLDS, shape: 'mix', size: [0.06, 0.14], life: [1, 2] });
  seq.track(gsap.to(g.group.scale, { x: 1, y: 1, z: 1, duration: 1.4, ease: 'elastic.out(1, 0.55)' }));
  seq.track(gsap.to(tree.star, { boost: 0.25, duration: 2.5, delay: 0.6 }));

  // camera lại gần hộp quà
  await seq.play(rig.tweenTo({ az, r: 2.9, y: 1.5, tx: pos.x, ty: 0.45, tz: pos.z }, 2.6));
  await seq.guard(ui.narrate([cfg.story.finalGift.line], 'default', 'bottom'));
  await seq.wait(1.2);
  ui.showHint(cfg.story.finalGift.hint);

  await seq.until<void>((resolve) => {
    x.picker.enabled = true;
    x.picker.setTargets([{ object: g.proxy, enabled: () => true, hover: (on) => g.setHover(on), tap: () => resolve() }]);
    return () => x.picker.setTargets([]);
  });
  g.setHover(false);
  ui.hideHint();
  void ui.clearNarration(0.8);

  // mở hộp: lá thư phát sáng bay lên
  audio.play('open');
  seq.track(g.openHinge());
  seq.track(gsap.fromTo(engine.bloomBoost, { value: 1 }, { value: 0, duration: 1.6, ease: 'power2.out' }));
  x.sparkles.burst(pos.clone().setY(0.8), { count: 120, speed: 2.4, up: 1.6, colors: GOLDS, shape: 'mix', size: [0.05, 0.13], life: [1, 2.2] });
  const letter = x.letterProp;
  const cam = engine.camera;
  letter.visible = true;
  letter.position.copy(pos).setY(0.7);
  letter.quaternion.copy(cam.quaternion);
  letter.scale.setScalar(0.3);
  (letter.material as THREE.MeshBasicMaterial).opacity = 1;
  const front = cam.position.clone().add(new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(1.2));
  const tl = gsap.timeline();
  tl.to(letter.position, { y: 1.4, duration: 0.9, ease: 'power2.out' }, 0.2);
  tl.to(letter.scale, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'power2.out' }, 0.2);
  tl.to(letter.position, { x: front.x, y: front.y, z: front.z, duration: 1, ease: 'power2.in' }, 1.0);
  tl.to(letter.material, { opacity: 0, duration: 0.5 }, 1.6);
  tl.call(() => (letter.visible = false), [], 2.1);
  seq.track(tl);
  await seq.wait(1.6);

  x.finalGiftOpened = true;
  x.saveProgress();
  x.phase = 'letter';
  let onButton: () => void = () => undefined;
  const pressed = new Promise<void>((r) => (onButton = r));
  ui.openLetter(cfg.finalLetter, { typewriter: true, buttonLabel: cfg.story.finale.button, onButton: () => onButton() });
  await seq.guard(pressed);
  void ui.closeModal();
}
