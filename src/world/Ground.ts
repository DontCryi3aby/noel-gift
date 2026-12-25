import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { groundHeight } from './terrain';
import { mulberry32 } from '../utils/math';

/** Mặt tuyết nhấp nhô + những hạt tuyết lấp lánh dưới ánh trăng */
export class Ground {
  readonly mesh: THREE.Mesh;
  private glintMat: THREE.ShaderMaterial;

  constructor(engine: Engine, glintCount: number, segments: number) {
    const geo = new THREE.PlaneGeometry(460, 460, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#aab9d6'),
      roughness: 0.93,
      metalness: 0,
      envMapIntensity: 0.25,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    engine.scene.add(this.mesh);

    // tuyết lấp lánh
    const rng = mulberry32(3);
    const pos = new Float32Array(glintCount * 3);
    const rnd = new Float32Array(glintCount * 2);
    for (let i = 0; i < glintCount; i++) {
      const r = Math.sqrt(rng()) * 38 + 1.2;
      const a = rng() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r + (i % 3 === 0 ? 14 : 0);
      pos.set([x, groundHeight(x, z) + 0.025, z], i * 3);
      rnd.set([rng(), rng()], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 2));
    this.glintMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uPixelRatio: engine.uniforms.uPixelRatio,
        uOpacity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aRand;
        uniform float uTime; uniform float uPixelRatio; uniform float uOpacity;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float f = pow(max(0.0, sin(uTime * (0.8 + aRand.x * 2.2) + aRand.y * 40.0)), 22.0);
          float dist = -mv.z;
          gl_PointSize = (2.0 + aRand.x * 2.6) * uPixelRatio * clamp(14.0 / dist, 0.6, 1.6);
          vA = f * uOpacity * smoothstep(48.0, 10.0, dist);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          float a = smoothstep(0.5, 0.0, d);
          float cr = max(0.0, 1.0 - abs(p.x) * 10.0) * max(0.0, 1.0 - abs(p.y) * 2.0)
                   + max(0.0, 1.0 - abs(p.y) * 10.0) * max(0.0, 1.0 - abs(p.x) * 2.0);
          gl_FragColor = vec4(vec3(1.6, 1.75, 2.1), (a * a + cr * 0.6) * vA);
        }
      `,
    });
    const glints = new THREE.Points(g, this.glintMat);
    glints.frustumCulled = false;
    engine.scene.add(glints);
  }

  setGlints(v: number) {
    this.glintMat.uniforms.uOpacity.value = v;
  }
}
