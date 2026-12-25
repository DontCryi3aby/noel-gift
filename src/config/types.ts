/**
 * Kiểu dữ liệu cho file cá nhân hóa `love.config.ts`.
 * Bạn không cần sửa file này — chỉ cần sửa `love.config.ts`.
 */

export type SfxName =
  | 'chime'
  | 'sparkle'
  | 'bells'
  | 'whoosh'
  | 'open'
  | 'magic'
  | 'heartbeat'
  | 'firework'
  | 'wish'
  | 'click'
  | 'pop';

export interface PhotoMemory {
  /** Đường dẫn ảnh, tính từ thư mục `public/`. VD: 'photos/01.jpg' */
  src: string;
  /** Dòng chữ viết tay ở mép dưới khung polaroid (ngắn thôi) */
  title: string;
  /** Lời kể hiện ra khi em mở bức ảnh */
  caption: string;
  /** Ngày chụp, tuỳ chọn. VD: '14.02.2024' */
  date?: string;
  /**
   * Điểm lấy nét khi cắt ảnh thành khung vuông trên polaroid (0 = mép trên/trái, 1 = mép dưới/phải).
   * Ảnh dọc có mặt người ở nửa trên thì để focusY khoảng 0.3–0.4. Mặc định 0.5 (chính giữa).
   * Khi mở ảnh lớn, ảnh luôn hiện đầy đủ không bị cắt.
   */
  focusX?: number;
  focusY?: number;
  /** Phóng to khi cắt vuông (1 = vừa khung, 1.5 = cắt chặt hơn quanh điểm lấy nét). Mặc định 1. */
  zoom?: number;
}

export interface LetterNote {
  title: string;
  body: string;
}

export interface StoryTexts {
  intro: { lines: string[]; button: string };
  santa: { line: string; hint: string };
  tree: { line: string };
  explore: {
    hint: string;
    gestureTouch: string;
    gestureMouse: string;
    /** {x} và {y} sẽ được thay bằng số */
    progress: string;
    complete: string;
  };
  finalGift: { line: string; hint: string };
  finale: { button: string; lines: string[]; closing: string };
  epilogue: { forgot: string; final: string };
  end: { replay: string; explore: string };
}

export interface FinalLetter {
  greeting: string;
  paragraphs: string[];
  closing: string;
  signature: string;
}

export interface FeatureFlags {
  magicMode: boolean;
  photoGalaxy: boolean;
  makeAWish: boolean;
  timeTogether: boolean;
  postcard: boolean;
  hiddenHeart: boolean;
  /** "À, anh còn quên mất một điều..." + tên em trên bầu trời */
  epilogue: boolean;
  skipIntro: boolean;
}

export interface AudioSettings {
  /** File nhạc nền trong `public/music/`. Để trống => dùng hộp nhạc tự tạo (Silent Night) */
  music?: string;
  musicVolume: number;
  sfxVolume: number;
  /** Có phát hộp nhạc tự tạo khi không có file nhạc không */
  proceduralMusic: boolean;
  /** Ghi đè từng hiệu ứng âm thanh bằng file trong `public/sounds/` */
  sounds: Partial<Record<SfxName, string>>;
}

export interface ModelOverride {
  /** File .glb/.gltf trong `public/models/` */
  src: string;
  scale?: number;
  rotationY?: number;
  offset?: [number, number, number];
}

export interface LoveConfig {
  boyfriendName: string;
  girlfriendName: string;
  /** Chữ sẽ ghép trên bầu trời ở cuối. Mặc định = girlfriendName */
  skyName?: string;
  /** Ngày bắt đầu yêu nhau (ISO). VD: '2024-02-14T20:00:00+07:00' */
  loveStartDate: string;
  photos: PhotoMemory[];
  reasons: string[];
  wishes: string[];
  letters: LetterNote[];
  /** Mỗi bông tuyết hiện một lời ngẫu nhiên trong danh sách này */
  snowflakeMessages: string[];
  snowflakeCount: number;
  secret: { title: string; message: string };
  finalLetter: FinalLetter;
  story: StoryTexts;
  /**
   * Khi nào món quà cuối hiện ra (trái tim bí mật không bao giờ bắt buộc):
   * { photos: 5 } = xem đủ 5 ảnh · 20 = mở đủ 20 món bất kỳ · 'all' = mở hết
   */
  unlockFinalGiftAfter: 'all' | number | { photos: number };
  postcard: { title: string; messages: string[] };
  audio: AudioSettings;
  features: FeatureFlags;
  models?: { santaSleigh?: ModelOverride };
}
