import gsap from 'gsap';
import type { Experience } from '../Experience';
import type { Sequence } from '../../utils/Sequence';

/**
 * Scene 1 — A Christmas Night
 * Màn đen → tuyết rơi → camera trôi qua rừng, trăng lên, đèn lồng lần lượt bừng sáng → lời dẫn → nút bắt đầu.
 * Cây thông CHƯA xuất hiện.
 */
export async function playIntro(x: Experience, seq: Sequence, replay = false) {
  x.phase = 'intro';
  const { rig, world, ui, cfg, engine } = x;
  const cam = engine.camera;
  const motion = x.quality.reducedMotion ? 0.7 : 1;
  rig.setCinematic();
  rig.swayAmount = 0.05;
  cam.position.set(0, 2.6, 48);
  rig.lookTarget.set(0, 2.45, 30);
  ui.setTop(true);
  ui.setSkip(true);

  const W = world.state;
  const dur = 17 * motion;
  const tl = gsap.timeline();
  tl.add(ui.fadeFromBlack(3.2), 0);
  tl.to(W, { sky: 1, duration: 5, ease: 'power1.inOut' }, 0);
  tl.to(W, { snow: 1, duration: 4 }, 0.5);
  tl.to(W, { ambient: 1, fog: 1, duration: 6 }, 0.8);
  tl.to(W, { stars: 1, duration: 5 }, 1.6);
  tl.to(W, { moon: 1, duration: 5.5, ease: 'power2.inOut' }, 2.6);
  tl.to(W, { glints: 1, duration: 4 }, 4);
  // đèn lồng bừng sáng dần phía trước camera, dẫn lối vào khoảng trống
  tl.to(W, { lanterns: 1, duration: 7.5 * motion, ease: 'power1.inOut' }, 2.4);
  tl.to(W, { forestLights: 1, duration: 10 * motion, ease: 'power1.inOut' }, 4.5);
  tl.to(W, { bokeh: 1, duration: 6 }, 7);
  tl.to(cam.position, { z: 13.2, y: 2.15, duration: dur, ease: 'power2.inOut' }, 0);
  tl.to(rig.lookTarget, { z: 0, y: 2.35, duration: dur, ease: 'power2.inOut' }, 0);
  tl.call(() => (world.shootingStars.enabled = true), [], 9);
  seq.track(tl);

  await seq.wait(replay ? 4 : 5.5);
  await seq.guard(ui.narrate(cfg.story.intro.lines, 'intro', 'lower'));
  await seq.wait(2.4);
  await seq.until<void>((resolve) => {
    ui.showAction(cfg.story.intro.button, () => {
      // mở khoá âm thanh ngay trong cú chạm của người dùng
      void x.audio.unlock().then(() => {
        x.audio.startMusic();
        x.audio.play('chime', { volume: 0.8 });
      });
      resolve();
    });
    return () => ui.hideAction();
  });
  // nếu em bấm sớm, cho cú máy kết thúc nhanh hơn rồi mới sang cảnh sau
  void ui.clearNarration(1.2);
  if (tl.progress() < 1) {
    tl.timeScale(3);
    await seq.guard(tl.then(() => undefined));
  }
  await seq.wait(0.3);
}
