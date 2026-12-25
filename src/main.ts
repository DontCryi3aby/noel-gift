import './styles/main.css';
// Font tự host (giấy phép OFL), có đủ dấu tiếng Việt
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/be-vietnam-pro/300.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/dancing-script/500.css';
import '@fontsource/dancing-script/600.css';
import '@fontsource/great-vibes/400.css';
import { loveConfig } from './config/love.config';
import { detectQuality, hasWebGL } from './utils/device';
import { renderFallback } from './ui/fallback';
import { nextFrame, sleep } from './utils/math';

const BASE = import.meta.env.BASE_URL;
const app = document.getElementById('app')!;
const loader = document.getElementById('loader');
const bar = loader?.querySelector<HTMLElement>('.loader-bar span');
const progress = (p: number) => {
  if (bar) bar.style.width = `${Math.round(p * 100)}%`;
};

function hideLoader() {
  loader?.classList.add('is-hidden');
  setTimeout(() => loader?.remove(), 1600);
}

async function boot() {
  progress(0.08);
  if (!hasWebGL()) {
    hideLoader();
    renderFallback(app, loveConfig, BASE);
    return;
  }
  const quality = detectQuality();
  const fonts = Promise.all([
    document.fonts.load('italic 400 32px "Cormorant Garamond"', 'Chúc mừng Giáng sinh'),
    document.fonts.load('400 32px "Be Vietnam Pro"', 'Đã khám phá'),
    document.fonts.load('600 32px "Dancing Script"', 'Kỷ niệm'),
    document.fonts.load('400 32px "Great Vibes"', loveConfig.skyName || loveConfig.girlfriendName),
  ]).catch(() => undefined);
  await Promise.race([fonts, sleep(3500)]);
  progress(0.3);

  const { Experience } = await import('./story/Experience');
  progress(0.55);
  await nextFrame();

  let x: InstanceType<typeof Experience>;
  try {
    x = new Experience(app, loveConfig, quality, BASE);
  } catch (e) {
    console.error('[boot] Không khởi tạo được WebGL, chuyển sang bản 2D.', e);
    hideLoader();
    renderFallback(app, loveConfig, BASE);
    return;
  }
  progress(0.8);
  await nextFrame();
  x.prewarm();
  x.engine.start();
  void document.fonts.ready.then(() => x.tree.redrawAllPhotos());
  progress(1);
  await sleep(450);
  hideLoader();
  x.begin();
  if (import.meta.env.DEV) (window as unknown as { __cwy: unknown }).__cwy = x;
}

void boot();
