import * as THREE from 'three';

export interface Pickable {
  /** Vật thể dùng để raycast (thường là proxy vô hình, to hơn vật thật cho dễ chạm) */
  object: THREE.Object3D;
  enabled(): boolean;
  hover?(on: boolean): void;
  tap?(): void;
  doubleTap?(): void;
  /** Bị che bởi tán lá thì không chạm được (trái tim bí mật) */
  occludable?: boolean;
}

/**
 * Raycaster dùng chung cho chuột & cảm ứng.
 * - Phân biệt chạm với kéo xoay camera
 * - Chạm hai lần để focus
 */
export class Picker {
  enabled = true;
  doubleTapEnabled = false;
  onDoubleTapEmpty?: (point: THREE.Vector3 | null) => void;

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private targets: Pickable[] = [];
  private occluders: THREE.Object3D[] = [];
  private surfaces: THREE.Object3D[] = [];
  private hovered: Pickable | null = null;
  private pointer = { x: 0, y: 0, dirty: false, inside: false };
  private down: { x: number; y: number; t: number; id: number } | null = null;
  private lastTap: { x: number; y: number; t: number } | null = null;
  private pendingTap: number | null = null;
  private lastHoverCheck = 0;

  constructor(
    private dom: HTMLElement,
    private camera: THREE.Camera,
  ) {
    dom.addEventListener('pointermove', this.onMove);
    dom.addEventListener('pointerdown', this.onDown);
    dom.addEventListener('pointerup', this.onUp);
    dom.addEventListener('pointercancel', this.onCancel);
    dom.addEventListener('pointerleave', this.onLeave);
  }

  setTargets(list: Pickable[]) {
    this.targets = list;
    this.clearHover();
    this.pointer.dirty = true;
  }

  setOccluders(list: THREE.Object3D[]) {
    this.occluders = list;
  }

  /** Bề mặt để tìm điểm focus khi nhấp đúp vào cây */
  setSurfaces(list: THREE.Object3D[]) {
    this.surfaces = list;
  }

  clearHover() {
    if (this.hovered) this.hovered.hover?.(false);
    this.hovered = null;
    this.dom.style.cursor = '';
  }

  cancelPending() {
    if (this.pendingTap !== null) {
      clearTimeout(this.pendingTap);
      this.pendingTap = null;
    }
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.dirty = true;
      this.pointer.inside = true;
    }
  };

  private onLeave = () => {
    this.pointer.inside = false;
    this.clearHover();
  };

  private onCancel = () => {
    this.down = null;
  };

  private onDown = (e: PointerEvent) => {
    if (!e.isPrimary) {
      this.down = null;
      return;
    }
    this.down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  };

  private onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || d.id !== e.pointerId || !this.enabled) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (moved > 10 || performance.now() - d.t > 650) return; // là thao tác kéo
    this.handleTap(e.clientX, e.clientY);
  };

  private handleTap(x: number, y: number) {
    const now = performance.now();
    const hit = this.pick(x, y);
    if (!this.doubleTapEnabled) {
      hit?.tap?.();
      return;
    }
    const last = this.lastTap;
    if (last && now - last.t < 330 && Math.hypot(x - last.x, y - last.y) < 40) {
      this.cancelPending();
      this.lastTap = null;
      if (hit?.doubleTap) hit.doubleTap();
      else this.onDoubleTapEmpty?.(this.pickSurface(x, y));
      return;
    }
    this.lastTap = { x, y, t: now };
    if (hit?.tap) {
      this.cancelPending();
      this.pendingTap = window.setTimeout(() => {
        this.pendingTap = null;
        if (this.enabled) hit.tap?.();
      }, 250);
    }
  }

  private setRay(x: number, y: number) {
    const rect = this.dom.getBoundingClientRect();
    this.ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  pick(x: number, y: number): Pickable | null {
    const active = this.targets.filter((t) => t.enabled());
    if (!active.length) return null;
    this.setRay(x, y);
    const hits = this.raycaster.intersectObjects(
      active.map((t) => t.object),
      false,
    );
    if (!hits.length) return null;
    let occluderDistance = Infinity;
    let occluderChecked = false;
    for (const h of hits) {
      const target = active.find((t) => t.object === h.object);
      if (!target) continue;
      if (target.occludable && this.occluders.length) {
        if (!occluderChecked) {
          occluderChecked = true;
          const occ = this.raycaster.intersectObjects(this.occluders, false);
          if (occ.length) occluderDistance = occ[0].distance;
        }
        if (occluderDistance < h.distance - 0.12) continue;
      }
      return target;
    }
    return null;
  }

  private pickSurface(x: number, y: number): THREE.Vector3 | null {
    if (!this.surfaces.length) return null;
    this.setRay(x, y);
    const hit = this.raycaster.intersectObjects(this.surfaces, false)[0];
    return hit ? hit.point.clone() : null;
  }

  update() {
    if (!this.pointer.dirty || !this.pointer.inside) return;
    const now = performance.now();
    if (now - this.lastHoverCheck < 45) return;
    this.lastHoverCheck = now;
    this.pointer.dirty = false;
    if (!this.enabled) {
      this.clearHover();
      return;
    }
    const hit = this.pick(this.pointer.x, this.pointer.y);
    if (hit !== this.hovered) {
      this.hovered?.hover?.(false);
      this.hovered = hit;
      hit?.hover?.(true);
      this.dom.style.cursor = hit ? 'pointer' : '';
    }
  }

  dispose() {
    this.dom.removeEventListener('pointermove', this.onMove);
    this.dom.removeEventListener('pointerdown', this.onDown);
    this.dom.removeEventListener('pointerup', this.onUp);
    this.dom.removeEventListener('pointercancel', this.onCancel);
    this.dom.removeEventListener('pointerleave', this.onLeave);
    this.cancelPending();
  }
}
