import type { LoveConfig } from '../config/types';
import { drawPlaceholderArt } from '../utils/placeholderArt';

/** Phiên bản 2D khi trình duyệt không hỗ trợ WebGL — vẫn đủ ảnh, lời yêu và bức thư */
export function renderFallback(root: HTMLElement, cfg: LoveConfig, baseUrl: string) {
  root.innerHTML = '';
  const page = document.createElement('div');
  page.className = 'fallback';
  const snow = document.createElement('div');
  snow.className = 'fb-snow';
  const h1 = document.createElement('h1');
  h1.textContent = 'Merry Christmas';
  const intro = document.createElement('p');
  intro.className = 'fb-intro';
  intro.textContent = cfg.story.santa.line;
  const grid = document.createElement('div');
  grid.className = 'fb-photos';
  cfg.photos.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'fb-photo';
    const img = document.createElement('img');
    img.alt = p.title;
    img.loading = 'lazy';
    img.style.objectPosition = `${(p.focusX ?? 0.5) * 100}% ${(p.focusY ?? 0.5) * 100}%`;
    img.src = baseUrl + p.src;
    img.onerror = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 400;
      drawPlaceholderArt(c.getContext('2d')!, 0, 0, 400, i);
      img.onerror = null;
      img.src = c.toDataURL('image/jpeg', 0.85);
    };
    const b = document.createElement('b');
    b.textContent = p.title;
    const s = document.createElement('span');
    s.textContent = p.caption;
    card.append(img, b, s);
    grid.append(card);
  });
  const list = document.createElement('div');
  list.className = 'fb-list';
  [...cfg.reasons, ...cfg.wishes].forEach((r) => {
    const p = document.createElement('p');
    p.textContent = '✦ ' + r;
    list.append(p);
  });
  const letter = document.createElement('div');
  letter.className = 'fb-letter';
  const l = cfg.finalLetter;
  [l.greeting, ...l.paragraphs, l.closing, l.signature].filter(Boolean).forEach((t) => {
    const p = document.createElement('p');
    p.textContent = t;
    letter.append(p);
  });
  const end = document.createElement('p');
  end.className = 'fb-intro';
  end.textContent = cfg.story.epilogue.final;
  page.append(snow, h1, intro, grid, list, letter, end);
  root.append(page);
}
