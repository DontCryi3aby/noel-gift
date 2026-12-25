import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { rand } from '../utils/math';

interface Streak {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  t: number;
  life: number;
  start: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  len: number;
}

/** Sao băng thỉnh thoảng vụt qua bầu trời */
export class ShootingStars {
  enabled = false;
  private pool: Streak[] = [];
  private next = 4;
  private m = new THREE.Matrix4();
  private x = new THREE.Vector3();
  private y = new THREE.Vector3();
  private z = new THREE.Vector3();
  private fwd = new THREE.Vector3();

  constructor(
    engine: Engine,
    private camera: THREE.Camera,
  ) {
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uAlpha: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; uniform float uAlpha;
          void main() {
            float along = pow(vUv.x, 3.0);
            float across = max(1.0 - abs(vUv.y - 0.5) * 2.0, 0.0);
            across = pow(across, 3.0 - 2.0 * vUv.x);
            float head = smoothstep(0.93, 1.0, vUv.x);
            float a = (along + head * 2.0) * across * uAlpha;
            gl_FragColor = vec4(vec3(1.3, 1.28, 1.15) * (1.0 + head * 1.8), a);
          }
        `,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = -7;
      engine.scene.add(mesh);
      this.pool.push({ mesh, mat, active: false, t: 0, life: 1, start: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, len: 0 });
    }
  }

  spawn() {
    const s = this.pool.find((p) => !p.active);
    if (!s) return;
    this.camera.getWorldDirection(this.fwd);
    const yaw = Math.atan2(this.fwd.x, this.fwd.z) + rand(-0.9, 0.9);
    const elev = rand(0.35, 0.95);
    const R = 240;
    s.start
      .set(Math.sin(yaw) * Math.cos(elev), Math.sin(elev), Math.cos(yaw) * Math.cos(elev))
      .multiplyScalar(R)
      .add(this.camera.position);
    const side = Math.random() < 0.5 ? -1 : 1;
    // hướng bay chéo xuống, vuông góc với hướng nhìn
    s.dir.set(Math.cos(yaw) * side, -rand(0.35, 0.6), -Math.sin(yaw) * side).normalize();
    s.speed = rand(120, 190);
    s.life = rand(0.7, 1.1);
    s.len = rand(28, 48);
    s.t = 0;
    s.active = true;
    s.mesh.visible = true;
  }

  update(dt: number) {
    if (this.enabled) {
      this.next -= dt;
      if (this.next <= 0) {
        this.spawn();
        this.next = rand(5, 11);
      }
    }
    for (const s of this.pool) {
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.mesh.position.copy(s.dir).multiplyScalar(s.speed * s.t).add(s.start);
      this.x.copy(s.dir);
      this.z.copy(this.camera.position).sub(s.mesh.position).normalize();
      this.z.addScaledVector(this.x, -this.z.dot(this.x)).normalize();
      this.y.crossVectors(this.z, this.x);
      this.m.makeBasis(this.x, this.y, this.z);
      s.mesh.quaternion.setFromRotationMatrix(this.m);
      s.mesh.scale.set(s.len * Math.min(1, k * 4), 0.55, 1);
      s.mat.uniforms.uAlpha.value = Math.sin(Math.PI * k);
    }
  }
}
