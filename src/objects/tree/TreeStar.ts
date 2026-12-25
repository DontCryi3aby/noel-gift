import * as THREE from 'three';
import { glowTexture, raysTexture, sparkleTexture } from '../../utils/textures';
import { easeOutBack, clamp } from '../../utils/math';

/** Ngôi sao vàng trên đỉnh cây: khối sao vát cạnh, quầng sáng, tia sáng xoay chậm, lens flare */
export class TreeStar {
  readonly group = new THREE.Group();
  readonly light: THREE.PointLight;
  appear = 0;
  power = 1;
  /** sáng rực hơn (Scene 5) */
  boost = 0;
  private holder = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  private glow: THREE.Sprite;
  private rays: THREE.Sprite;
  private flare: THREE.Sprite;
  private flare2: THREE.Sprite;
  private t = 0;

  constructor(y: number) {
    const shape = new THREE.Shape();
    const outer = 0.42;
    const inner = 0.18;
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? outer : inner;
      const x = Math.cos(a) * r;
      const yy = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, yy);
      else shape.lineTo(x, yy);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.035,
      bevelSegments: 3,
    });
    geo.center();
    this.mat = new THREE.MeshStandardMaterial({
      color: '#ffd38a',
      metalness: 0.85,
      roughness: 0.22,
      emissive: new THREE.Color('#ffb84a'),
      emissiveIntensity: 2.2,
      envMapIntensity: 1.4,
    });
    const mesh = new THREE.Mesh(geo, this.mat);
    this.holder.add(mesh);

    const add = (tex: THREE.Texture, color: THREE.Color, scale: [number, number], order: number) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      s.scale.set(scale[0], scale[1], 1);
      s.renderOrder = order;
      this.group.add(s);
      return s;
    };
    this.glow = add(glowTexture(), new THREE.Color(1.3, 0.95, 0.5), [2.2, 2.2], 10);
    this.rays = add(raysTexture(), new THREE.Color(1.0, 0.8, 0.48), [3.6, 3.6], 10);
    this.flare = add(sparkleTexture(), new THREE.Color(1.4, 1.15, 0.75), [2.4, 2.4], 11);
    this.flare2 = add(glowTexture(), new THREE.Color(0.9, 0.72, 0.45), [5.5, 0.14], 11);

    this.light = new THREE.PointLight('#ffcf80', 0, 0, 1.4);
    this.group.add(this.light);
    this.group.add(this.holder);
    this.group.position.y = y;
  }

  update(dt: number, camera: THREE.Camera) {
    this.t += dt;
    const a = clamp(this.appear);
    const sc = a <= 0 ? 0.0001 : easeOutBack(a, 2.2);
    this.holder.scale.setScalar(sc);
    this.holder.visible = a > 0.001;
    // luôn gần như quay mặt về camera, lắc lư nhẹ
    const camAz = Math.atan2(camera.position.x - this.group.position.x, camera.position.z - this.group.position.z);
    this.holder.rotation.y = camAz + Math.sin(this.t * 0.6) * 0.35;
    const pulse = 0.88 + 0.12 * Math.sin(this.t * 2.1);
    const p = this.power * a;
    const b = 1 + this.boost * 2.2;
    this.mat.emissiveIntensity = (0.12 + 1.5 * this.power * b) * pulse;
    (this.glow.material as THREE.SpriteMaterial).opacity = p * (0.55 + this.boost * 0.35) * pulse;
    this.glow.scale.setScalar(2.2 * (1 + this.boost * 1.1));
    (this.rays.material as THREE.SpriteMaterial).opacity = p * (0.28 + this.boost * 0.5);
    (this.rays.material as THREE.SpriteMaterial).rotation = this.t * 0.08;
    this.rays.scale.setScalar(3.6 * (1 + this.boost * 1.0) * (0.96 + 0.04 * pulse));
    (this.flare.material as THREE.SpriteMaterial).opacity = p * 0.6 * pulse;
    (this.flare.material as THREE.SpriteMaterial).rotation = Math.sin(this.t * 0.3) * 0.1;
    this.flare.scale.setScalar(2.4 * (1 + this.boost * 0.8));
    (this.flare2.material as THREE.SpriteMaterial).opacity = p * 0.22 * (1 + this.boost * 1.5);
    this.light.intensity = p * 2.2 * b;
  }
}
