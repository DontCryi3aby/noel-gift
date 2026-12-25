import * as THREE from 'three';
import { clamp, easeOutBack, easeOutCubic } from '../../utils/math';

export interface GrowEntry {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: THREE.Vector3;
  /** thứ tự xuất hiện 0..1 */
  order: number;
}

/** Cho các instance "mọc" lần lượt theo thứ tự (cành từ gốc lên ngọn, hạt cườm theo dây...) */
export class InstancedGrower {
  private m = new THREE.Matrix4();
  private s = new THREE.Vector3();
  private last = -1;
  private lastReverse = false;

  constructor(
    readonly mesh: THREE.InstancedMesh,
    readonly entries: GrowEntry[],
    private window = 0.14,
    private overshoot = true,
  ) {
    this.set(1, false, true);
    mesh.computeBoundingSphere();
    this.set(0, false, true);
  }

  /** progress 0..1; reverse = thu lại từ ngọn xuống gốc */
  set(progress: number, reverse = false, force = false) {
    if (!force && progress === this.last && reverse === this.lastReverse) return;
    this.last = progress;
    this.lastReverse = reverse;
    const w = this.window;
    const e = this.entries;
    for (let i = 0; i < e.length; i++) {
      const o = reverse ? 1 - e[i].order : e[i].order;
      const k = clamp((progress * (1 + w) - o) / w);
      const f = k <= 0 ? 0.0001 : k >= 1 ? 1 : this.overshoot ? easeOutBack(k, 1.4) : easeOutCubic(k);
      this.s.copy(e[i].s).multiplyScalar(f);
      this.m.compose(e[i].p, e[i].q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = progress > 0.0001;
  }

  baseMatrix(i: number, target: THREE.Matrix4) {
    const en = this.entries[i];
    return target.compose(en.p, en.q, en.s);
  }
}
