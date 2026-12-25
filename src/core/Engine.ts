import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { Quality } from '../utils/device';

export type Updater = (dt: number, t: number) => void;

const CinematicShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 1 },
    uGrain: { value: 0.045 },
    uFade: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uFade;
    varying vec2 vUv;
    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float len = length(vUv - 0.5) * 1.414;
      c.rgb *= mix(1.0 - 0.55 * uVignette, 1.0, smoothstep(1.0, 0.32, len));
      float n = hash(vUv * vec2(1931.0, 1087.0) + fract(uTime * 11.0) * 97.0) - 0.5;
      c.rgb *= 1.0 + n * uGrain;
      c.rgb *= uFade;
      gl_FragColor = c;
    }
  `,
};

export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly composer: EffectComposer;
  readonly bloom: UnrealBloomPass;
  readonly fx: ShaderPass;
  readonly uniforms = {
    uTime: { value: 0 },
    uViewportScale: { value: 800 },
    uPixelRatio: { value: 1 },
  };
  /** Cộng thêm vào bloom cho các khoảnh khắc loé sáng */
  readonly bloomBoost = { value: 0 };
  readonly bloomBase = { strength: 0.78, radius: 0.55, threshold: 0.86 };
  time = 0;
  pixelRatio: number;
  width = 1;
  height = 1;
  onContextLost?: () => void;

  private updaters: Updater[] = [];
  private resizeListeners: Array<() => void> = [];
  private captureQueue: Array<(c: HTMLCanvasElement) => void> = [];
  private running = false;
  private fps = { frames: 0, elapsed: 0, warmup: 4, downgrades: 0 };
  private resizeQueued = false;

  constructor(
    private container: HTMLElement,
    readonly quality: Quality,
  ) {
    const renderer = (this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    }));
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
    renderer.setPixelRatio(this.pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setClearColor(0x050b18, 1);
    renderer.domElement.classList.add('scene-canvas');
    container.prepend(renderer.domElement);

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;
    renderer.setSize(this.width, this.height);

    this.camera = new THREE.PerspectiveCamera(45, this.width / this.height, 0.1, 1400);
    this.camera.position.set(0, 2.6, 46);

    this.scene.fog = new THREE.FogExp2(0x0d1a33, 0.017);

    const rt = new THREE.WebGLRenderTarget(this.width * this.pixelRatio, this.height * this.pixelRatio, {
      type: THREE.HalfFloatType,
      samples: quality.msaa,
    });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      this.bloomBase.strength,
      this.bloomBase.radius,
      this.bloomBase.threshold,
    );
    this.composer.addPass(this.bloom);
    this.fx = new ShaderPass(CinematicShader);
    this.composer.addPass(this.fx);
    this.composer.addPass(new OutputPass());

    this.scene.environment = createEnvironment(renderer);

    renderer.domElement.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        this.onContextLost?.();
      },
      false,
    );

    const onResize = () => {
      if (this.resizeQueued) return;
      this.resizeQueued = true;
      requestAnimationFrame(() => {
        this.resizeQueued = false;
        this.resize();
      });
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
    this.resize();
  }

  add(fn: Updater) {
    this.updaters.push(fn);
    return () => this.remove(fn);
  }

  remove(fn: Updater) {
    const i = this.updaters.indexOf(fn);
    if (i >= 0) this.updaters.splice(i, 1);
  }

  onResize(fn: () => void) {
    this.resizeListeners.push(fn);
  }

  start() {
    if (this.running) return;
    this.running = true;
    gsap.ticker.add(this.tick);
  }

  stop() {
    this.running = false;
    gsap.ticker.remove(this.tick);
  }

  /** Chụp khung hình kế tiếp (dùng cho thiệp Giáng sinh) */
  capture(): Promise<HTMLCanvasElement> {
    return new Promise((resolve) => this.captureQueue.push(resolve));
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.width = w;
    this.height = h;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.8 ? 55 : aspect < 1.2 ? 50 : 45;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.updateScale();
    this.resizeListeners.forEach((fn) => fn());
  }

  setPixelRatio(pr: number) {
    this.pixelRatio = pr;
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.resize();
  }

  private updateScale() {
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    this.uniforms.uViewportScale.value = (this.height * this.pixelRatio) / (2 * Math.tan(fov / 2));
    this.uniforms.uPixelRatio.value = this.pixelRatio;
  }

  private tick = (_time: number, deltaMs: number) => {
    const dt = Math.min(deltaMs / 1000, 1 / 20);
    this.time += dt;
    this.uniforms.uTime.value = this.time;
    this.fx.uniforms.uTime.value = this.time;
    this.bloom.strength = this.bloomBase.strength * this.quality.bloomStrength + this.bloomBoost.value;
    this.bloom.radius = this.bloomBase.radius;
    this.bloom.threshold = this.bloomBase.threshold;

    for (let i = 0; i < this.updaters.length; i++) this.updaters[i](dt, this.time);

    this.composer.render(dt);

    if (this.captureQueue.length) {
      const src = this.renderer.domElement;
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      c.getContext('2d')!.drawImage(src, 0, 0);
      this.captureQueue.splice(0).forEach((r) => r(c));
    }

    this.adapt(dt);
  };

  /** Tự giảm độ phân giải khi máy yếu */
  private adapt(dt: number) {
    if (document.hidden) return;
    const f = this.fps;
    if (f.warmup > 0) {
      f.warmup -= dt;
      return;
    }
    f.frames++;
    f.elapsed += dt;
    if (f.elapsed < 2.5) return;
    const fps = f.frames / f.elapsed;
    f.frames = 0;
    f.elapsed = 0;
    if (fps < 42 && this.pixelRatio > this.quality.minPixelRatio + 0.01) {
      const next = Math.max(this.quality.minPixelRatio, this.pixelRatio - 0.25);
      f.downgrades++;
      this.setPixelRatio(next);
      f.warmup = 1.5;
    }
  }
}

/** Env map nhỏ: bầu trời đêm + vài đốm sáng ấm để quả châu có phản chiếu lung linh */
function createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene();
  const disposables: Array<{ dispose(): void }> = [];
  const skyGeo = new THREE.SphereGeometry(20, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vP;
      void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      void main() {
        float h = vP.y;
        vec3 c = mix(vec3(0.05, 0.06, 0.09), vec3(0.04, 0.07, 0.16), smoothstep(-0.4, 0.9, h));
        c += vec3(0.22, 0.15, 0.08) * smoothstep(0.3, -0.6, h) * 0.5;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  env.add(new THREE.Mesh(skyGeo, skyMat));
  disposables.push(skyGeo, skyMat);

  const blob = new THREE.SphereGeometry(1, 16, 12);
  disposables.push(blob);
  const add = (color: string, k: number, pos: [number, number, number], s: number) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
    disposables.push(m);
    const mesh = new THREE.Mesh(blob, m);
    mesh.position.set(...pos);
    mesh.scale.setScalar(s);
    env.add(mesh);
  };
  // trăng lạnh
  add('#cfdcff', 5, [-8, 9, -10], 1.6);
  // đèn ấm quanh đường chân trời
  const warm = ['#ffd38a', '#ffc070', '#fff1d0', '#ffb060'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    add(warm[i % warm.length], 6 + (i % 3) * 3, [Math.cos(a) * 12, 1 + (i % 4) * 1.5, Math.sin(a) * 12], 0.45 + (i % 3) * 0.2);
  }
  // ánh đỏ nhẹ
  add('#ff5a6a', 3, [9, -1, 8], 0.8);
  // mặt tuyết hắt sáng
  add('#d8e2ff', 0.6, [0, -14, 0], 7);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.035);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return rt.texture;
}
