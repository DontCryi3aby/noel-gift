import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { cloudTexture } from '../utils/textures';
import { mulberry32, TAU } from '../utils/math';

/** Sương mỏng sát mặt tuyết + những đốm bokeh ấm trôi lơ lửng */
export class Atmosphere {
  private fog = new THREE.Group();
  private fogSprites: { s: THREE.Sprite; base: number; speed: number }[] = [];
  private bokehMat: THREE.ShaderMaterial;
  private fogLevel = 0;

  constructor(engine: Engine, fogCount: number, bokehCount: number) {
    const rng = mulberry32(23);
    const tex = cloudTexture();
    let made = 0;
    let guard = 0;
    while (made < fogCount && guard++ < fogCount * 30) {
      const r = 10 + rng() * 62;
      const a = rng() * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (z > 4 && z < 62 && Math.abs(x) < 9) continue;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: new THREE.Color(0.5, 0.58, 0.78),
        transparent: true,
        depthWrite: false,
        opacity: 0,
        fog: true,
      });
      mat.rotation = rng() * TAU;
      const s = new THREE.Sprite(mat);
      const scale = 14 + rng() * 16;
      s.scale.set(scale * 1.6, scale * 0.55, 1);
      s.position.set(x, 0.9 + rng() * 2.4, z);
      s.renderOrder = 1;
      this.fog.add(s);
      this.fogSprites.push({ s, base: 0.06 + rng() * 0.09, speed: (rng() - 0.5) * 0.04 });
      made++;
    }
    engine.scene.add(this.fog);

    const pos = new Float32Array(bokehCount * 3);
    const rnd = new Float32Array(bokehCount * 4);
    const col = new Float32Array(bokehCount * 3);
    const palette = [new THREE.Color('#ffcf8a'), new THREE.Color('#ffe2b5'), new THREE.Color('#ff9fb0'), new THREE.Color('#ffd9a8')];
    for (let i = 0; i < bokehCount; i++) {
      const r = 3 + rng() * 20;
      const a = rng() * TAU;
      pos.set([Math.cos(a) * r, 0.3 + rng() * 9, Math.sin(a) * r], i * 3);
      rnd.set([rng(), rng(), rng(), rng()], i * 4);
      const c = palette[rng() < 0.62 ? Math.floor(rng() * 2) : rng() < 0.4 ? 2 : 3];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    this.bokehMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uViewportScale: engine.uniforms.uViewportScale,
        uOpacity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aRand; attribute vec3 aColor;
        uniform float uTime; uniform float uViewportScale; uniform float uOpacity;
        varying vec3 vColor; varying float vA;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.11 + aRand.x * 6.28) * 1.2;
          p.y += sin(uTime * 0.17 + aRand.y * 6.28) * 0.6;
          p.z += cos(uTime * 0.13 + aRand.z * 6.28) * 1.2;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = -mv.z;
          gl_PointSize = clamp((0.16 + aRand.w * 0.3) * uViewportScale / dist, 2.0, 70.0);
          vColor = aColor;
          vA = uOpacity * (0.05 + aRand.w * 0.07) * smoothstep(2.5, 7.0, dist) * (0.7 + 0.3 * sin(uTime * 0.5 + aRand.x * 30.0));
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float disc = smoothstep(0.5, 0.43, d);
          float rim = 0.65 + 0.35 * smoothstep(0.2, 0.47, d);
          gl_FragColor = vec4(vColor * 1.3, disc * rim * vA);
        }
      `,
    });
    const bokeh = new THREE.Points(g, this.bokehMat);
    bokeh.frustumCulled = false;
    bokeh.renderOrder = 6;
    engine.scene.add(bokeh);
  }

  setFog(v: number) {
    this.fogLevel = v;
  }

  setBokeh(v: number) {
    this.bokehMat.uniforms.uOpacity.value = v;
  }

  update(dt: number) {
    for (const f of this.fogSprites) {
      (f.s.material as THREE.SpriteMaterial).opacity = f.base * this.fogLevel;
      (f.s.material as THREE.SpriteMaterial).rotation += f.speed * dt;
    }
    this.fog.rotation.y += dt * 0.004;
  }
}
