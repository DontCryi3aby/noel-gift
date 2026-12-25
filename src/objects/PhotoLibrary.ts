import type { PhotoMemory } from '../config/types';
import { drawPlaceholderArt } from '../utils/placeholderArt';

export interface PhotoItem {
  cfg: PhotoMemory;
  index: number;
  image: HTMLImageElement | null;
  status: 'pending' | 'loaded' | 'error';
  url: string;
}

/**
 * Tải ảnh kỷ niệm ở chế độ lazy (sau khi cảnh đầu đã chạy).
 * Ảnh lỗi / thiếu => dùng tranh giữ chỗ, không bao giờ làm hỏng trải nghiệm.
 */
export class PhotoLibrary {
  readonly items: PhotoItem[];
  private listeners = new Set<(item: PhotoItem) => void>();
  private placeholders = new Map<number, string>();
  private started = false;

  constructor(photos: PhotoMemory[], baseUrl: string) {
    this.items = photos.map((cfg, index) => ({
      cfg,
      index,
      image: null,
      status: 'pending',
      url: cfg.src ? (/^(https?:|data:|blob:)/.test(cfg.src) ? cfg.src : baseUrl + cfg.src.replace(/^\//, '')) : '',
    }));
  }

  onChange(fn: (item: PhotoItem) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  async loadAll(concurrency = 3) {
    if (this.started) return;
    this.started = true;
    const queue = [...this.items];
    const worker = async () => {
      while (queue.length) {
        const item = queue.shift()!;
        await this.loadOne(item);
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  }

  private loadOne(item: PhotoItem): Promise<void> {
    if (!item.url) {
      item.status = 'error';
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        item.image = img;
        item.status = 'loaded';
        this.listeners.forEach((fn) => fn(item));
        resolve();
      };
      img.onerror = () => {
        item.status = 'error';
        console.warn(`[photos] Không tải được ảnh "${item.cfg.src}" — dùng ảnh giữ chỗ.`);
        resolve();
      };
      img.src = item.url;
    });
  }

  /** URL để hiển thị trong lightbox (ảnh thật hoặc tranh giữ chỗ) */
  displayUrl(i: number): string {
    const item = this.items[i];
    if (item?.status === 'loaded') return item.url;
    let p = this.placeholders.get(i);
    if (!p) {
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 800;
      drawPlaceholderArt(c.getContext('2d')!, 0, 0, 800, i);
      p = c.toDataURL('image/jpeg', 0.9);
      this.placeholders.set(i, p);
    }
    return p;
  }
}
