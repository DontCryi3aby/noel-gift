import gsap from 'gsap';

export class Cancelled extends Error {
  constructor() {
    super('sequence cancelled');
    this.name = 'Cancelled';
  }
}

export const isCancelled = (e: unknown): e is Cancelled => e instanceof Cancelled;

/**
 * Một "lượt" câu chuyện có thể huỷ bất cứ lúc nào (Skip intro / Replay).
 * Mọi tween được đăng ký ở đây sẽ bị kill và mọi `await` sẽ reject bằng Cancelled.
 */
export class Sequence {
  private cancelled = false;
  private anims = new Set<gsap.core.Animation>();
  private rejecters = new Set<(e: Error) => void>();
  private cleanups = new Set<() => void>();

  get isCancelled() {
    return this.cancelled;
  }

  /** Đăng ký animation để bị kill khi huỷ (không chờ) */
  track<T extends gsap.core.Animation>(anim: T): T {
    if (this.cancelled) {
      anim.kill();
      return anim;
    }
    this.anims.add(anim);
    return anim;
  }

  /** Chạy và chờ animation hoàn tất */
  play(anim: gsap.core.Animation): Promise<void> {
    this.track(anim);
    return this.guard(
      new Promise<void>((resolve) => {
        void anim.then(() => {
          this.anims.delete(anim);
          resolve();
        });
      }),
    );
  }

  wait(seconds: number): Promise<void> {
    return this.play(gsap.delayedCall(seconds, () => undefined));
  }

  /** Chờ một sự kiện bên ngoài (vd: chạm vào hộp quà) */
  until<T = void>(register: (resolve: (value: T) => void) => void | (() => void)): Promise<T> {
    let cleanup: void | (() => void);
    const p = new Promise<T>((resolve) => {
      cleanup = register((v) => {
        if (cleanup) {
          this.cleanups.delete(cleanup);
          cleanup();
        }
        resolve(v);
      });
      if (cleanup) this.cleanups.add(cleanup);
    });
    return this.guard(p);
  }

  /** Bọc promise bất kỳ để nó reject khi sequence bị huỷ */
  guard<T>(p: Promise<T>): Promise<T> {
    if (this.cancelled) return Promise.reject(new Cancelled());
    return new Promise<T>((resolve, reject) => {
      const rej = (e: Error) => reject(e);
      this.rejecters.add(rej);
      p.then(
        (v) => {
          this.rejecters.delete(rej);
          if (this.cancelled) reject(new Cancelled());
          else resolve(v);
        },
        (e) => {
          this.rejecters.delete(rej);
          reject(e);
        },
      );
    });
  }

  cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    this.anims.forEach((a) => a.kill());
    this.anims.clear();
    this.cleanups.forEach((c) => c());
    this.cleanups.clear();
    const err = new Cancelled();
    this.rejecters.forEach((r) => r(err));
    this.rejecters.clear();
  }
}
