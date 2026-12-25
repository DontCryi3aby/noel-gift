import * as THREE from 'three';
import gsap from 'gsap';
import type { Experience } from '../story/Experience';
import type { Sequence } from '../utils/Sequence';
import { heartShape } from '../effects/shapes';

/** Magic Mode: cây thông tan thành hàng nghìn hạt → trái tim 3D đập nhịp → trở lại thành cây */
export async function playMagic(x: Experience, seq: Sequence) {
  const { tree, audio, ui, picker, rig } = x;
  const tp = x.treeParticles;
  x.mode = 'magic';
  ui.setDockEnabled(false);
  ui.hideCoach();
  picker.enabled = false;
  picker.clearHover();
  gsap.to(tree, { hints: 0, duration: 0.6 });
  const done = () => {
    x.mode = 'none';
    ui.setDockEnabled(true);
    picker.enabled = true;
    gsap.to(tree, { hints: 1, duration: 1.5 });
  };
  try {
    audio.play('magic');
    const az = rig.getState().az;
    tp.addShape('heart', heartShape(tp.count, new THREE.Vector3(0, 4.1, 0), 2.35, az, 29));
    tp.u.uTint.value.set('#ff4468');

    const dissolve = gsap.timeline();
    dissolve.to(tree.progress, { dissolve: 1, duration: 1.9, ease: 'power2.in' }, 0);
    dissolve.to(tp.u.uOpacity, { value: 1, duration: 1.2 }, 0);
    dissolve.to(tp.u.uBrightness, { value: 2.1, duration: 1.2 }, 0);
    dissolve.to(tp.u.uSize, { value: 0.072, duration: 1.2 }, 0);
    dissolve.to(tp.u.uTintAmount, { value: 0.78, duration: 2.6 }, 0.8);
    seq.track(dissolve);
    await seq.wait(1.1);
    await seq.play(tp.morph('heart', { duration: 2.9, swirl: 1, bulge: 1.6, lift: 0.9, noise: 0.5, stagger: 0.35 }));

    // nhịp tim
    const c = new THREE.Vector3(0, 4.3, 0);
    for (let i = 0; i < 3; i++) {
      audio.play('heartbeat');
      const b = gsap.timeline();
      b.to(tp.u.uBeat, { value: 0.09, duration: 0.11, ease: 'power2.out' })
        .to(tp.u.uBeat, { value: 0, duration: 0.2 })
        .to(tp.u.uBeat, { value: 0.055, duration: 0.1 })
        .to(tp.u.uBeat, { value: 0, duration: 0.35 });
      seq.track(b);
      x.sparkles.burst(c, {
        count: 26,
        speed: 2.4,
        colors: [new THREE.Color(2.6, 0.5, 0.75), new THREE.Color(2.4, 1.4, 1.5), new THREE.Color(2.4, 1.9, 1.1)],
        shape: 2,
        size: [0.1, 0.2],
        life: [1.2, 2],
      });
      await seq.wait(1.05);
    }

    // trở lại thành cây
    seq.track(gsap.to(tp.u.uTintAmount, { value: 0, duration: 2.6 }));
    audio.play('magic', { volume: 0.6 });
    await seq.play(tp.morph('tree', { duration: 2.9, swirl: 1, bulge: 1.4, lift: 0.6, noise: 0.4, stagger: 0.35 }));
    const back = gsap.timeline();
    back.to(tree.progress, { dissolve: 0, duration: 2.4, ease: 'power1.inOut' }, 0);
    const rest = x.restParticles(false, 2.4);
    if (rest) back.add(rest, 0.3);
    await seq.play(back);
  } finally {
    if (!seq.isCancelled) done();
  }
}
