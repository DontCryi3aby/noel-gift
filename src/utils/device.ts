export type Tier = 'low' | 'medium' | 'high';

export interface Quality {
  tier: Tier;
  isMobile: boolean;
  isTouch: boolean;
  reducedMotion: boolean;
  maxPixelRatio: number;
  minPixelRatio: number;
  msaa: number;
  bloomStrength: number;
  counts: {
    treeParticles: number;
    heartParticles: number;
    snow: number;
    stars: number;
    sparkles: number;
    trail: number;
    fireworks: number;
    forestTrees: number;
    tiers: number;
    subFronds: number;
    beads: number;
    bulbs: number;
    innerBulbs: number;
    baubles: number;
    fog: number;
    bokeh: number;
    forestLights: number;
    groundGlints: number;
  };
}

const PRESETS: Record<Tier, Omit<Quality, 'tier' | 'isMobile' | 'isTouch' | 'reducedMotion'>> = {
  high: {
    maxPixelRatio: 2,
    minPixelRatio: 1,
    msaa: 4,
    bloomStrength: 1,
    counts: {
      treeParticles: 10000,
      heartParticles: 7000,
      snow: 5200,
      stars: 3400,
      sparkles: 3200,
      trail: 3200,
      fireworks: 3600,
      forestTrees: 360,
      tiers: 14,
      subFronds: 4,
      beads: 1500,
      bulbs: 280,
      innerBulbs: 120,
      baubles: 110,
      fog: 22,
      bokeh: 60,
      forestLights: 440,
      groundGlints: 2200,
    },
  },
  medium: {
    maxPixelRatio: 1.75,
    minPixelRatio: 0.85,
    msaa: 0,
    bloomStrength: 0.95,
    counts: {
      treeParticles: 6500,
      heartParticles: 4500,
      snow: 3200,
      stars: 2500,
      sparkles: 2200,
      trail: 2000,
      fireworks: 2400,
      forestTrees: 230,
      tiers: 12,
      subFronds: 3,
      beads: 1000,
      bulbs: 220,
      innerBulbs: 80,
      baubles: 85,
      fog: 14,
      bokeh: 40,
      forestLights: 320,
      groundGlints: 1400,
    },
  },
  low: {
    maxPixelRatio: 1.3,
    minPixelRatio: 0.7,
    msaa: 0,
    bloomStrength: 0.9,
    counts: {
      treeParticles: 3600,
      heartParticles: 2600,
      snow: 1700,
      stars: 1600,
      sparkles: 1300,
      trail: 1200,
      fireworks: 1400,
      forestTrees: 140,
      tiers: 10,
      subFronds: 2,
      beads: 620,
      bulbs: 160,
      innerBulbs: 40,
      baubles: 60,
      fog: 8,
      bokeh: 24,
      forestLights: 200,
      groundGlints: 700,
    },
  },
};

function gpuInfo(): string {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const s = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return s;
  } catch {
    return '';
  }
}

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const ok = !!gl;
    (gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

export function detectQuality(): Quality {
  const params = new URLSearchParams(location.search);
  const ua = navigator.userAgent;
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const isIPad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || isIPad;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const gpu = gpuInfo().toLowerCase();

  const software = /swiftshader|llvmpipe|software|basic render/.test(gpu);
  const weakGpu =
    software ||
    /intel.*(hd|uhd) graphics (4|5|6)\d\d|mali-[4t]|adreno[^0-9]*[2-5]\d\d|powervr|sgx/.test(gpu);

  let tier: Tier;
  if (software) tier = 'low';
  else if (!isMobile) tier = weakGpu || cores < 4 ? 'medium' : 'high';
  else if (/iphone|ipad|ipod/i.test(ua) || isIPad) tier = 'medium';
  else tier = cores >= 8 && memory >= 6 && !weakGpu ? 'medium' : 'low';

  const forced = params.get('quality');
  if (forced === 'low' || forced === 'medium' || forced === 'high') tier = forced;

  const preset = PRESETS[tier];
  return {
    tier,
    isMobile,
    isTouch,
    reducedMotion,
    ...preset,
    counts: { ...preset.counts },
  };
}
