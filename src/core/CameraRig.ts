import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clamp, shortestAngle } from '../utils/math';
import type { Quality } from '../utils/device';

/** Trạng thái camera theo toạ độ trụ quanh một điểm nhìn — dễ tween, không xuyên qua cây */
export interface CamState {
  az: number;
  r: number;
  y: number;
  tx: number;
  ty: number;
  tz: number;
}

export interface TweenOptions {
  ease?: string;
  /** Giữ nguyên góc az (không tự chọn đường ngắn nhất) — dùng cho cú quay 360° */
  exactAz?: boolean;
}

/**
 * Hai chế độ không bao giờ đánh nhau:
 * - cinematic: GSAP điều khiển hoàn toàn, OrbitControls tắt
 * - orbit: người dùng điều khiển; mọi cú bay tự động tạm khoá controls rồi trả lại
 */
export class CameraRig {
  readonly controls: OrbitControls;
  readonly lookTarget = new THREE.Vector3(0, 2.4, 0);
  mode: 'cinematic' | 'orbit' = 'cinematic';
  autoRotateAllowed = false;
  swayAmount = 0;
  onInteract?: () => void;

  private follow: (() => THREE.Vector3 | null) | null = null;
  private followLambda = 3;
  private idle = 0;
  private flight: gsap.core.Animation | null = null;
  private tmp = new THREE.Vector3();
  private t = 0;

  constructor(
    readonly camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
    private quality: Quality,
  ) {
    const c = (this.controls = new OrbitControls(camera, dom));
    c.enableDamping = true;
    c.dampingFactor = 0.075;
    c.enablePan = false;
    c.rotateSpeed = quality.isTouch ? 0.75 : 0.55;
    c.zoomSpeed = 0.8;
    c.minDistance = 4.2;
    c.maxDistance = 26;
    c.minPolarAngle = 0.3;
    c.maxPolarAngle = 1.66;
    c.autoRotateSpeed = 0.5;
    c.enabled = false;
    c.addEventListener('start', () => {
      this.idle = 0;
      c.autoRotate = false;
      this.onInteract?.();
    });
    c.addEventListener('end', () => {
      this.idle = 0;
    });
  }

  get busy() {
    return this.flight !== null;
  }

  private get target() {
    return this.mode === 'orbit' ? this.controls.target : this.lookTarget;
  }

  getState(): CamState {
    const tgt = this.target;
    const p = this.camera.position;
    const dx = p.x - tgt.x;
    const dz = p.z - tgt.z;
    return { az: Math.atan2(dx, dz), r: Math.hypot(dx, dz), y: p.y, tx: tgt.x, ty: tgt.y, tz: tgt.z };
  }

  applyState(s: CamState) {
    const tgt = this.target;
    tgt.set(s.tx, s.ty, s.tz);
    this.camera.position.set(s.tx + Math.sin(s.az) * s.r, s.y, s.tz + Math.cos(s.az) * s.r);
    this.camera.lookAt(tgt);
  }

  /** Khoảng cách để cả cây thông vừa khung hình (dọc lẫn ngang) */
  fitDistance(): number {
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    const dV = 5.5 / Math.tan(vfov / 2);
    const dH = 3.8 / Math.tan(hfov / 2);
    return clamp(Math.max(dV, dH) * 1.04, 12, 26);
  }

  defaultState(az = 0): CamState {
    return { az, r: this.fitDistance(), y: 4.3, tx: 0, ty: 3.85, tz: 0 };
  }

  setCinematic() {
    this.killFlight();
    this.mode = 'cinematic';
    this.controls.enabled = false;
    this.controls.autoRotate = false;
  }

  setOrbit(opts: { target?: THREE.Vector3; min?: number; max?: number } = {}) {
    this.killFlight();
    const tgt = opts.target ?? this.lookTarget;
    this.follow = null;
    this.mode = 'orbit';
    this.controls.target.copy(tgt);
    this.controls.minDistance = opts.min ?? 4.6;
    this.controls.maxDistance = opts.max ?? Math.max(24, this.fitDistance() * 1.55);
    this.controls.enabled = true;
    this.controls.update();
    this.idle = 0;
  }

  setFollow(fn: (() => THREE.Vector3 | null) | null, lambda = 3) {
    this.follow = fn;
    this.followLambda = lambda;
  }

  /** Bay tới trạng thái mới theo đường cong quanh điểm nhìn */
  tweenTo(to: Partial<CamState>, duration = 2, opts: TweenOptions = {}): gsap.core.Tween {
    this.killFlight();
    const from = this.getState();
    const dest: CamState = { ...from, ...to };
    if (!opts.exactAz) dest.az = shortestAngle(from.az, dest.az);
    const s = { ...from };
    const orbit = this.mode === 'orbit';
    if (orbit) {
      this.controls.enabled = false;
      this.controls.autoRotate = false;
    }
    const tw = gsap.to(s, {
      ...dest,
      duration,
      ease: opts.ease ?? 'power2.inOut',
      onUpdate: () => this.applyState(s),
      onComplete: () => {
        this.flight = null;
        if (orbit && this.mode === 'orbit') {
          this.controls.enabled = true;
          this.controls.update();
        }
      },
    });
    this.flight = tw;
    return tw;
  }

  /** Lại gần một điểm (nhấp đúp) */
  focusOn(point: THREE.Vector3, distance = 3.4) {
    const radial = Math.hypot(point.x, point.z);
    // tiến lại theo hướng từ thân cây toả ra ngoài, xuyên qua điểm cần xem
    const az = radial > 0.3 ? Math.atan2(point.x, point.z) : this.getState().az;
    return this.tweenTo({ az, r: distance, y: point.y + 0.55, tx: point.x, ty: point.y, tz: point.z }, 1.6);
  }

  resetView(duration = 1.8) {
    const s = this.getState();
    return this.tweenTo({ ...this.defaultState(), az: s.az }, duration);
  }

  killFlight() {
    if (this.flight) {
      this.flight.kill();
      this.flight = null;
    }
  }

  update(dt: number) {
    this.t += dt;
    if (this.mode === 'orbit') {
      if (this.flight) return;
      if (this.autoRotateAllowed && !this.quality.reducedMotion) {
        this.idle += dt;
        if (this.idle > 9) this.controls.autoRotate = true;
      } else {
        this.controls.autoRotate = false;
      }
      this.controls.update(dt);
      if (this.camera.position.y < 0.45) {
        this.camera.position.y = 0.45;
        this.camera.lookAt(this.controls.target);
      }
      return;
    }
    if (this.follow) {
      const p = this.follow();
      if (p) this.lookTarget.lerp(p, 1 - Math.exp(-this.followLambda * dt));
    }
    this.tmp.copy(this.lookTarget);
    if (this.swayAmount > 0 && !this.quality.reducedMotion) {
      this.tmp.x += Math.sin(this.t * 0.55) * this.swayAmount;
      this.tmp.y += Math.sin(this.t * 0.81 + 1.3) * this.swayAmount * 0.6;
    }
    this.camera.lookAt(this.tmp);
  }
}
