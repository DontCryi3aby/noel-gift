import * as THREE from 'three';

export const MAIN_DROOP = 0.3;
export const MAIN_WIDTH = 0.36;

interface Strip {
  ox: number;
  oy: number;
  oz: number;
  angle: number;
  len: number;
  width: number;
  droop: number;
  segs: number;
}

/**
 * Một cành thông: lá chính có sống lá nhô lên + các nhánh phụ hai bên.
 * Trục cành dọc +X (dài 1), mặt trên hướng +Y. Màu chuyển từ xanh thẫm sát thân sang xanh non ở ngọn.
 */
export function branchGeometry(subPerSide: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const tip: number[] = [];
  const frond: number[] = [];
  const idx: number[] = [];
  const cBase = new THREE.Color('#072a1e');
  const cMid = new THREE.Color('#115237');
  const cTip = new THREE.Color('#3a8a57');
  const c = new THREE.Color();

  const addStrip = (o: Strip, tipBase: number) => {
    const start = pos.length / 3;
    const ca = Math.cos(o.angle);
    const sa = Math.sin(o.angle);
    for (let j = 0; j <= o.segs; j++) {
      const s = j / o.segs;
      const w = (0.14 * (1 - s) + 0.86 * Math.sin(Math.PI * Math.pow(s, 0.72))) * o.width * 0.5;
      const yC = -o.droop * s * s + 0.22 * o.width * Math.sin(Math.PI * Math.min(1, s * 1.25)) * 0.5;
      const yE = -o.droop * s * s - 0.09 * o.width;
      const ax = o.ox + ca * s * o.len;
      const az = o.oz + sa * s * o.len;
      const ay = o.oy;
      const lx = -sa * w;
      const lz = ca * w;
      pos.push(ax - lx, ay + yE, az - lz, ax, ay + yC, az, ax + lx, ay + yE, az + lz);
      const k = Math.min(1, tipBase + s * (1 - tipBase));
      if (k < 0.5) c.copy(cBase).lerp(cMid, k * 2);
      else c.copy(cMid).lerp(cTip, (k - 0.5) * 2);
      for (let v = 0; v < 3; v++) {
        const shade = v === 1 ? 1.08 : 0.86;
        col.push(c.r * shade, c.g * shade, c.b * shade);
        tip.push(k);
        // toạ độ lá: dọc theo cành (đơn vị tuyệt đối) & ngang (-1..1) → răng cưa lá kim trong shader
        frond.push(s * o.len, v - 1);
      }
    }
    for (let j = 0; j < o.segs; j++) {
      const a = start + j * 3;
      const b = a + 3;
      idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
  };

  addStrip({ ox: 0, oy: 0, oz: 0, angle: 0, len: 1, width: MAIN_WIDTH, droop: MAIN_DROOP, segs: 8 }, 0);
  const all = [0.18, 0.32, 0.46, 0.6, 0.74];
  const stations = all.slice(0, Math.max(1, Math.min(all.length, subPerSide + 1)));
  for (const s0 of stations) {
    for (const side of [-1, 1]) {
      const sj = s0 + side * 0.025;
      addStrip(
        {
          ox: sj,
          oy: -MAIN_DROOP * sj * sj - 0.012,
          oz: 0,
          angle: side * (0.58 + s0 * 0.35),
          len: 0.48 * (1 - s0 * 0.6),
          width: 0.18,
          droop: 0.08,
          segs: 4,
        },
        s0 * 0.85,
      );
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  g.setAttribute('aFrond', new THREE.Float32BufferAttribute(frond, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Vật liệu lá thông: tuyết đọng trên mặt hướng lên (theo nhiễu), ngọn lá sáng hơn một chút */
export function foliageMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    metalness: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.35,
    emissive: new THREE.Color('#03170f'),
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnow = { value: 0.5 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aTip;
        attribute vec2 aFrond;
        varying float vUp;
        varying float vTip;
        varying vec2 vFrond;
        varying vec3 vWPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFrond = aFrond;
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp;
        vWPos = wp.xyz;
        vUp = normalize(mat3(modelMatrix) * wn).y;
        vTip = aTip;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnow;
        varying float vUp;
        varying float vTip;
        varying vec2 vFrond;
        varying vec3 vWPos;
        float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float vnoise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          float n000 = hash3(i), n100 = hash3(i + vec3(1,0,0)), n010 = hash3(i + vec3(0,1,0)), n110 = hash3(i + vec3(1,1,0));
          float n001 = hash3(i + vec3(0,0,1)), n101 = hash3(i + vec3(1,0,1)), n011 = hash3(i + vec3(0,1,1)), n111 = hash3(i + vec3(1,1,1));
          return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y), mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // mép lá răng cưa như những chiếc lá kim xoè ra
        float needle = fract(vFrond.x * 34.0);
        float saw = abs(needle - 0.5) * 2.0;
        float edge = abs(vFrond.y);
        if (edge > 0.5 + 0.5 * saw) discard;
        diffuseColor.rgb *= 0.74 + 0.26 * smoothstep(0.05, 0.45, saw);
        diffuseColor.rgb *= 0.86 + 0.24 * (1.0 - edge);
        float up = gl_FrontFacing ? vUp : -vUp;
        float n = vnoise(vWPos * 2.6) * 0.7 + vnoise(vWPos * 7.0) * 0.3;
        float snow = smoothstep(0.5, 0.88, up) * smoothstep(0.42, 0.72, n) * smoothstep(0.15, 0.6, vTip) * uSnow;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.86, 0.95), snow);`,
      );
  };
  return mat;
}
