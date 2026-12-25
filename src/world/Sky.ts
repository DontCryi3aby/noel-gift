import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import { glowTexture, moonTexture } from '../utils/textures';
import { mulberry32 } from '../utils/math';

/** Bầu trời đêm: gradient, ngàn sao lấp lánh, mặt trăng có quầng. Luôn đi theo camera (ở "vô cực"). */
export class Sky {
  readonly group = new THREE.Group();
  readonly moonDir = new THREE.Vector3(-0.32, 0.37, -1).normalize();
  readonly moonGroup = new THREE.Group();
  private domeMat: THREE.ShaderMaterial;
  private starMat: THREE.ShaderMaterial;
  private moonCore: THREE.Sprite;
  private moonHalo: THREE.Sprite;
  private moonHalo2: THREE.Sprite;

  constructor(engine: Engine, starCount: number) {
    // vòm trời
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color('#050B18') },
        uMid: { value: new THREE.Color('#0b1833') },
        uHorizon: { value: new THREE.Color('#1d3157') },
        uMoonDir: { value: this.moonDir },
        uMoon: { value: 0 },
        uReveal: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uMoonDir;
        uniform float uMoon; uniform float uReveal;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.28, h));
          col = mix(col, uTop, smoothstep(0.22, 0.9, h));
          col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.25, h));
          float m = max(dot(d, uMoonDir), 0.0);
          col += vec3(0.42, 0.52, 0.85) * (pow(m, 12.0) * 0.07 + pow(m, 80.0) * 0.16) * uMoon;
          // dải sáng ấm rất nhẹ phía chân trời đối diện trăng
          col += vec3(0.18, 0.1, 0.12) * smoothstep(0.25, 0.0, h) * smoothstep(-0.1, 0.05, h) * 0.18;
          col *= mix(0.12, 1.0, uReveal);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 24), this.domeMat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);

    // sao
    const rng = mulberry32(42);
    const pos = new Float32Array(starCount * 3);
    const size = new Float32Array(starCount);
    const phase = new Float32Array(starCount);
    const color = new Float32Array(starCount * 3);
    const bandNormal = new THREE.Vector3(0.4, 0.7, 0.6).normalize();
    const tmp = new THREE.Vector3();
    const palette = [new THREE.Color('#ffffff'), new THREE.Color('#cfe0ff'), new THREE.Color('#fff1d6'), new THREE.Color('#ffe3b0')];
    for (let i = 0; i < starCount; i++) {
      // 35% tụ thành một dải ngân hà mờ
      let ok = false;
      while (!ok) {
        tmp.set(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1);
        if (tmp.lengthSq() > 1 || tmp.lengthSq() < 0.01) continue;
        tmp.normalize();
        if (tmp.y < -0.04) continue;
        if (i % 3 === 0 && Math.abs(tmp.dot(bandNormal)) > 0.14 + rng() * 0.1) continue;
        ok = true;
      }
      tmp.multiplyScalar(480);
      pos.set([tmp.x, tmp.y, tmp.z], i * 3);
      const big = rng() < 0.06;
      size[i] = big ? 3.2 + rng() * 2.4 : 1.1 + rng() * 1.8;
      phase[i] = rng();
      const c = palette[Math.floor(rng() * palette.length)];
      const b = big ? 1.6 + rng() * 1.2 : 0.45 + rng() * 0.9;
      color.set([c.r * b, c.g * b, c.b * b], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    sg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    sg.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    this.starMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: engine.uniforms.uTime,
        uPixelRatio: engine.uniforms.uPixelRatio,
        uOpacity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aPhase; attribute vec3 aColor;
        uniform float uTime; uniform float uPixelRatio; uniform float uOpacity;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.6 + 0.4 * sin(uTime * (0.5 + fract(aPhase * 13.7) * 2.6) + aPhase * 6.2831);
          gl_PointSize = aSize * uPixelRatio * (0.8 + 0.3 * tw);
          vColor = aColor;
          vAlpha = uOpacity * tw;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          float a = smoothstep(0.5, 0.0, d);
          a *= a;
          float cr = max(0.0, 1.0 - abs(p.x) * 16.0) * max(0.0, 1.0 - abs(p.y) * 2.1)
                   + max(0.0, 1.0 - abs(p.y) * 16.0) * max(0.0, 1.0 - abs(p.x) * 2.1);
          a += cr * 0.3;
          gl_FragColor = vec4(vColor, a * vAlpha);
        }
      `,
    });
    const stars = new THREE.Points(sg, this.starMat);
    stars.frustumCulled = false;
    stars.renderOrder = -9;
    this.group.add(stars);

    // mặt trăng
    this.moonCore = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: moonTexture(), color: new THREE.Color(1.45, 1.42, 1.34), fog: false, depthWrite: false, transparent: true }),
    );
    this.moonCore.scale.setScalar(28);
    this.moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: new THREE.Color(0.55, 0.65, 1.0),
        fog: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        opacity: 0.5,
      }),
    );
    this.moonHalo.scale.setScalar(110);
    this.moonHalo2 = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: new THREE.Color(0.35, 0.42, 0.75),
        fog: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        opacity: 0.35,
      }),
    );
    this.moonHalo2.scale.setScalar(260);
    this.moonGroup.add(this.moonHalo2, this.moonHalo, this.moonCore);
    this.moonGroup.position.copy(this.moonDir).multiplyScalar(430);
    this.moonGroup.renderOrder = -8;
    [this.moonCore, this.moonHalo, this.moonHalo2].forEach((s) => (s.renderOrder = -8));
    this.group.add(this.moonGroup);
    engine.scene.add(this.group);
  }

  setState(reveal: number, stars: number, moon: number) {
    this.domeMat.uniforms.uReveal.value = reveal;
    this.domeMat.uniforms.uMoon.value = moon;
    this.starMat.uniforms.uOpacity.value = stars;
    (this.moonCore.material as THREE.SpriteMaterial).opacity = moon;
    (this.moonHalo.material as THREE.SpriteMaterial).opacity = 0.26 * moon;
    (this.moonHalo2.material as THREE.SpriteMaterial).opacity = 0.12 * moon;
    this.moonGroup.visible = moon > 0.001;
  }

  /** Màn hình dọc có góc ngang hẹp: kéo trăng vào gần giữa để vẫn thấy trăng lên ở cảnh đầu */
  setAspect(aspect: number, light?: THREE.DirectionalLight) {
    const portrait = aspect < 0.8;
    this.moonDir.set(portrait ? -0.16 : -0.32, portrait ? 0.43 : 0.37, -1).normalize();
    this.moonGroup.position.copy(this.moonDir).multiplyScalar(430);
    light?.position.copy(this.moonDir).multiplyScalar(80);
  }

  /** Vị trí mặt trăng trong không gian (để ông già Noel bay ngang qua) */
  moonWorldPosition(camera: THREE.Camera, target = new THREE.Vector3()) {
    return target.copy(this.moonDir).multiplyScalar(430).add(camera.position);
  }

  update(camera: THREE.Camera) {
    this.group.position.copy(camera.position);
  }
}
