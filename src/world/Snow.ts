import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { mulberry32 } from '../utils/math';

/** Tuyết rơi hoàn toàn trên GPU: hộp tuyết bao quanh camera, tự quấn vòng khi camera di chuyển */
export class Snow {
  private mat: THREE.ShaderMaterial;

  constructor(engine: Engine, count: number) {
    const rng = mulberry32(17);
    const BOX = 46;
    const H = 27;
    const pos = new Float32Array(count * 3);
    const rnd = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos.set([rng() * BOX, rng() * H, rng() * BOX], i * 3);
      rnd.set([rng(), rng(), rng(), rng()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uViewportScale: engine.uniforms.uViewportScale,
        uCam: { value: new THREE.Vector3() },
        uOpacity: { value: 0 },
        uBox: { value: BOX },
        uHeight: { value: H },
        uWind: { value: 0.25 },
        uSpeed: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aRand;
        uniform float uTime; uniform float uViewportScale; uniform vec3 uCam;
        uniform float uOpacity; uniform float uBox; uniform float uHeight; uniform float uWind; uniform float uSpeed;
        varying float vA;
        void main() {
          vec3 p = position;
          float speed = (0.45 + aRand.x * 0.75) * uSpeed;
          p.y = mod(p.y - uTime * speed, uHeight);
          p.x += sin(uTime * (0.35 + aRand.y * 0.6) + aRand.w * 6.28) * 0.7 + uTime * uWind;
          p.z += cos(uTime * (0.3 + aRand.y * 0.5) + aRand.w * 4.0) * 0.7;
          vec2 rel = mod(p.xz - uCam.xz + uBox * 0.5, uBox) - uBox * 0.5;
          vec3 world = vec3(uCam.x + rel.x, p.y - 1.0, uCam.z + rel.y);
          vec4 mv = viewMatrix * vec4(world, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = -mv.z;
          float size = 0.03 + aRand.z * 0.06;
          gl_PointSize = clamp(size * uViewportScale / dist, 1.0, 64.0);
          vA = uOpacity * smoothstep(0.25, 1.4, dist) * (1.0 - smoothstep(uBox * 0.32, uBox * 0.5, length(rel)));
          vA *= 0.5 + aRand.z * 0.5;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.12, d);
          gl_FragColor = vec4(vec3(0.9, 0.94, 1.0), a * vA);
        }
      `,
    });
    const pts = new THREE.Points(g, this.mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    engine.scene.add(pts);
  }

  setOpacity(v: number) {
    this.mat.uniforms.uOpacity.value = v;
  }

  setSpeed(v: number) {
    this.mat.uniforms.uSpeed.value = v;
  }

  update(camera: THREE.Camera) {
    (this.mat.uniforms.uCam.value as THREE.Vector3).copy(camera.position);
  }
}
