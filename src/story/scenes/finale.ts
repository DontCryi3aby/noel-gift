import * as THREE from 'three';
import gsap from 'gsap';
import type { Experience } from '../Experience';
import type { Sequence } from '../../utils/Sequence';
import { placeText2D, sampleText } from '../../effects/shapes';

/**
 * Scene 6 — Christmas Finale
 * Camera lùi xa, ông già Noel bay vòng quanh cây, hạt vàng bay lên thành trái tim khổng lồ, pháo hoa phía xa.
 */
export async function playFinale(x: Experience, seq: Sequence) {
  x.phase = 'finale';
  x.mode = 'busy';
  const { rig, ui, audio, santa, cfg, fireworks } = x;
  const sh = x.skyHeart;
  ui.setDock(false);
  ui.setProgressVisible(false);
  x.picker.setTargets([]);
  x.enterCinematic();
  x.finalGift.magic.glow = 0.35;
  x.finalGift.magic.seam = 0.5;
  audio.duck(1, 1);
  audio.play('magic');

  // camera lùi xa
  seq.track(rig.tweenTo({ az: 0, r: 30, y: 5.6, tx: 0, ty: 7.2, tz: 0 }, 7, { ease: 'power2.inOut' }));

  // ông già Noel bay vòng quanh cây
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.sin(a) * 10.5, 7.6 + Math.sin(a * 2) * 1.1, Math.cos(a) * 10.5));
  }
  const circle = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  santa.group.scale.setScalar(1.1);
  santa.trail = 1;
  santa.waving = 1;
  const loop = santa.fly(circle, 13);
  loop.repeat(1);
  seq.track(loop);
  // ông xuất hiện từ một chùm sáng
  santa.group.scale.setScalar(0.001);
  seq.track(gsap.to(santa.group.scale, { x: 1.1, y: 1.1, z: 1.1, duration: 1.6, ease: 'power2.out' }));
  x.sparkles.burst(circle.getPointAt(0), { count: 80, speed: 2.2, colors: [new THREE.Color(2.4, 1.9, 1.1), new THREE.Color(2.4, 2.4, 2.2)], shape: 'mix', size: [0.08, 0.16], life: [1, 2] });
  const bells = audio.sleighBells(26);
  const bellTicker = () => {
    if (!santa.group.visible) return;
    const p = santa.group.position;
    bells?.(p.x / 12, 0.55 + Math.max(0, p.z) / 24);
  };
  gsap.ticker.add(bellTicker);
  seq.track(gsap.delayedCall(27, () => gsap.ticker.remove(bellTicker)));

  // hạt vàng bay lên trời thành trái tim
  sh.snap('rise');
  sh.points.rotation.set(0, 0, 0);
  sh.u.uSize.value = 0.11;
  sh.u.uBrightness.value = 1.9;
  sh.u.uTwinkle.value = 0.5;
  seq.track(gsap.to(sh.u.uOpacity, { value: 1, duration: 2 }));
  seq.track(sh.morph('heart', { duration: 7, swirl: 1, bulge: 3.2, lift: 4, noise: 0.9, stagger: 0.5 }));
  const rock = gsap.to(sh.points.rotation, { y: 0.32, duration: 3.2, delay: 6.5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  seq.track(rock);
  const beat = gsap.timeline({ repeat: -1, delay: 7, repeatDelay: 0.6 });
  beat.to(sh.u.uBeat, { value: 0.06, duration: 0.12, ease: 'power2.out' }).to(sh.u.uBeat, { value: 0, duration: 0.25 }).to(sh.u.uBeat, { value: 0.04, duration: 0.12 }).to(sh.u.uBeat, { value: 0, duration: 0.4 });
  seq.track(beat);

  seq.track(gsap.delayedCall(4.5, () => fireworks.start()));

  await seq.wait(5.5);
  await seq.guard(ui.narrate(cfg.story.finale.lines, 'default', 'bottom'));
  await seq.wait(5.2);
  await seq.guard(ui.clearNarration(1.4));
  await seq.guard(ui.narrate([cfg.story.finale.closing], 'script', 'bottom'));
  await seq.wait(6.5);

  if (!cfg.features.epilogue) {
    fireworks.stop();
    enterEnd(x);
    return;
  }

  // ——— tưởng như đã kết thúc ———
  await seq.guard(ui.clearNarration(2.4));
  fireworks.stop();
  beat.kill();
  rock.kill();
  // ông già Noel bay về phía mặt trăng
  loop.kill();
  const from = santa.group.position.clone();
  const moon = x.world.sky.moonWorldPosition(x.engine.camera).multiplyScalar(0.35);
  const away = new THREE.CatmullRomCurve3([from, from.clone().lerp(moon, 0.25).add(new THREE.Vector3(0, 3, 0)), from.clone().lerp(moon, 0.6), moon]);
  santa.waving = 0;
  seq.track(santa.fly(away, 9, { ease: 'power1.in' }));
  // trái tim tan thành bụi sáng rơi xuống
  seq.track(sh.morph('fall', { duration: 6, swirl: 0, bulge: 0.4, lift: 0, noise: 1.2, stagger: 0.6, ease: 'power1.in' }));
  seq.track(gsap.to(sh.u.uOpacity, { value: 0, duration: 5.5, ease: 'power1.in' }));
  await seq.wait(4.6);
  await playEpilogue(x, seq);
}

/**
 * "À, anh còn quên mất một điều..." — đèn trên cây tắt hết, những hạt ánh sáng từ cây thông
 * bay lên ghép thành tên em trên bầu trời.
 */
export async function playEpilogue(x: Experience, seq: Sequence) {
  x.phase = 'epilogue';
  x.mode = 'busy';
  const { rig, ui, audio, tree, world, cfg, engine } = x;
  const tp = x.treeParticles;
  ui.setDock(false);
  ui.setProgressVisible(false);
  x.enterCinematic();
  if (tp.current !== 'tree') x.restParticles(true);

  await seq.guard(ui.narrate([cfg.story.epilogue.forgot], 'small', 'mid'));
  await seq.wait(2.8);
  await seq.guard(ui.clearNarration(1.3));

  // đèn tắt
  audio.duck(0.22, 2.5);
  audio.play('whoosh', { volume: 0.35 });
  const off = gsap.timeline();
  off.to(tree.progress, { power: 0, duration: 2.3, ease: 'power1.in' }, 0);
  off.to(world.state, { lanterns: 0.2, forestLights: 0.12, bokeh: 0.15, viewer: 0.35, moon: 0.3, duration: 2.6 }, 0);
  off.to(tp.u.uOpacity, { value: 0.3, duration: 2 }, 0);
  off.to(x.finalGift.magic, { glow: 0, seam: 0, duration: 1.5 }, 0);
  seq.track(off);
  await seq.wait(2.9);

  // camera lùi xa & ngước lên: tên ở trên, cây ở giữa, lời nhắn và nút ở dưới
  const camEnd = { az: 0, r: 30, y: 3, tx: 0, ty: 6.7, tz: 0 };
  seq.track(rig.tweenTo(camEnd, 5.5, { ease: 'power2.inOut' }));

  // dựng hình chữ tên em, hướng về vị trí camera cuối
  const name = (cfg.skyName || cfg.girlfriendName || 'Em').trim();
  await seq.guard(document.fonts.load(`400 200px "Great Vibes"`, name).catch(() => []));
  const camPos = new THREE.Vector3(Math.sin(camEnd.az) * camEnd.r, camEnd.y, Math.cos(camEnd.az) * camEnd.r);
  const aspectScreen = engine.camera.aspect;
  const center = new THREE.Vector3(0, 14.2, -2);
  const dist = camPos.distanceTo(center);
  const fov = THREE.MathUtils.degToRad(engine.camera.fov);
  const halfW = dist * Math.tan(fov / 2) * aspectScreen;
  const halfH = dist * Math.tan(fov / 2);
  const { points, aspect } = sampleText(name, '"Great Vibes", "Dancing Script", cursive', tp.count);
  // màn hình ngang: lệch tên sang phải một chút để không đè lên mặt trăng
  const shift = aspectScreen > 1.05 ? Math.min(3, halfW * 0.16) : 0;
  let width = Math.min(20, (halfW - shift) * 2 * 0.84);
  // tên ngắn (chữ cao) thì thu lại để không chạm ngọn cây
  if (width * aspect > halfH * 0.5) width = (halfH * 0.5) / aspect;
  center.x += shift;
  tp.addShape('name', placeText2D(points, tp.count, center, camPos, width, 0.4));

  // hạt sáng bay lên
  tp.u.uTint.value.set('#ffd38a');
  const up = gsap.timeline();
  up.to(tp.u.uTintAmount, { value: 0.8, duration: 3 }, 0);
  up.to(tp.u.uOpacity, { value: 1, duration: 2.2 }, 0.3);
  up.to(tp.u.uBrightness, { value: 2.5, duration: 2.5 }, 0.3);
  up.to(tp.u.uSize, { value: 0.085, duration: 2.5 }, 0.3);
  seq.track(up);
  audio.play('wish');
  seq.track(gsap.delayedCall(2.5, () => audio.play('sparkle', { volume: 0.7 })));
  seq.track(tp.morph('name', { duration: 8.5, swirl: 1, bulge: 2.4, lift: 3.4, noise: 0.6, stagger: 0.55 }));
  await seq.wait(8.8);

  // tên đã hiện
  audio.duck(1, 3);
  audio.play('chime');
  seq.track(gsap.to(tp.u.uBrightness, { value: 1.8, duration: 2.5 }));
  seq.track(gsap.to(tp.u.uSize, { value: 0.075, duration: 2.5 }));
  seq.track(gsap.fromTo(engine.bloomBoost, { value: 0.5 }, { value: 0, duration: 2.5 }));
  await seq.wait(1.2);
  await seq.guard(ui.narrate([cfg.story.epilogue.final], 'final', 'bottom'));
  await seq.wait(4);

  // đèn sáng lại thật dịu dàng
  seq.track(gsap.to(tree.progress, { power: 1, duration: 3.5, ease: 'power1.inOut' }));
  seq.track(gsap.to(world.state, { lanterns: 1, forestLights: 1, bokeh: 1, viewer: 1, moon: 0.55, duration: 3.5 }));
  seq.track(gsap.to(x.finalGift.magic, { glow: 0.35, seam: 0.5, duration: 3 }));
  await seq.wait(2.6);
  enterEnd(x);
}

/** Màn kết: xem lại hoặc ở lại bên cây thông */
export function enterEnd(x: Experience) {
  x.phase = 'end';
  x.mode = 'busy';
  const { ui, cfg, rig } = x;
  rig.setOrbit({ target: rig.lookTarget.clone(), min: 6, max: 34 });
  rig.autoRotateAllowed = false;
  ui.showEnd(
    cfg.story.end.replay,
    cfg.story.end.explore,
    () => x.replay(),
    () => {
      ui.hideEnd();
      void ui.clearNarration(1);
      x.run(async (seq) => {
        x.enterCinematic();
        const tp = x.treeParticles;
        seq.track(gsap.to(x.world.state, { moon: 1, duration: 3 }));
        if (tp.current === 'name') {
          x.audio.play('magic', { volume: 0.6 });
          seq.track(tp.morph('tree', { duration: 4.5, swirl: 1, bulge: 2, lift: 1.5, noise: 0.5, stagger: 0.5 }));
          const rest = x.restParticles(false, 3.5);
          if (rest) seq.track(rest);
        }
        await seq.play(x.rig.tweenTo(x.rig.defaultState(0), 3.2));
        x.enterExplore(false);
      });
    },
  );
}
