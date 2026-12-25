import gsap from 'gsap';
import type { FinalLetter, LoveConfig } from '../config/types';
import type { OrnamentKind } from '../objects/tree/Ornaments';
import { icons, type IconName } from './icons';

export type DockAction = 'magic' | 'galaxy' | 'wish' | 'time' | 'postcard' | 'reset' | 'replay';

export interface CategoryProgress {
  kind: OrnamentKind;
  label: string;
  found: number;
  total: number;
}

export interface CardContent {
  kind: OrnamentKind;
  kicker: string;
  title?: string;
  body: string;
}

export interface LightboxItem {
  url: string;
  title: string;
  caption: string;
  date?: string;
}

export interface UIHandlers {
  onSkip(): void;
  onMusic(on: boolean): void;
  onSfx(on: boolean): void;
  onDock(a: DockAction): void;
  onCategory(kind: OrnamentKind): void;
  click(): void;
}

export type NarrationVariant = 'intro' | 'default' | 'small' | 'script' | 'final';

export const KIND_ICON: Record<OrnamentKind, IconName> = {
  photo: 'camera',
  reason: 'heart',
  wish: 'star',
  letter: 'envelope',
  snowflake: 'snowflake',
  secret: 'gift',
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

function iconButton(icon: IconName, label: string, cls = 'icon-btn') {
  const b = el('button', cls, icons[icon]);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.title = label;
  return b;
}

export function formatDateVi(d: Date) {
  return `${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
}

/** Toàn bộ giao diện phủ trên cảnh 3D: tối giản, kính mờ, không che cây thông */
export class UI {
  readonly root: HTMLElement;
  private fade: HTMLElement;
  private narration: HTMLElement;
  private action: HTMLElement;
  private hint: HTMLElement;
  private top: HTMLElement;
  private pill: HTMLButtonElement;
  private pillText: HTMLElement;
  private legend: HTMLElement;
  private musicBtn: HTMLButtonElement;
  private sfxBtn: HTMLButtonElement;
  private fsBtn: HTMLButtonElement | null = null;
  private dock: HTMLElement;
  private dockButtons = new Map<DockAction, HTMLButtonElement>();
  private skip: HTMLButtonElement;
  private coach: HTMLElement;
  private modal: HTMLElement;
  private galaxyUi: HTMLElement;
  private endEl: HTMLElement;
  private toasts: HTMLElement;
  private modalOnClose: (() => void) | null = null;
  private modalCleanup: (() => void) | null = null;
  private modalDismissable = true;
  private coachTimer: number | null = null;
  private lightboxNav: ((d: number) => void) | null = null;
  private musicOn: boolean;
  private sfxOn: boolean;

  constructor(
    container: HTMLElement,
    private cfg: LoveConfig,
    private h: UIHandlers,
    opts: { touch: boolean; musicOn: boolean; sfxOn: boolean },
  ) {
    this.musicOn = opts.musicOn;
    this.sfxOn = opts.sfxOn;
    const root = (this.root = el('div', `ui ${opts.touch ? 'is-touch' : 'is-mouse'}`));
    this.fade = el('div', 'fade-black');
    this.narration = el('div', 'narration');
    this.narration.setAttribute('aria-live', 'polite');
    this.action = el('div', 'center-action');
    this.hint = el('div', 'hint');

    // —— thanh trên ——
    this.top = el('header', 'hud-top');
    const left = el('div', 'hud-left');
    this.pill = el('button', 'progress-pill glass');
    this.pill.type = 'button';
    this.pill.setAttribute('aria-expanded', 'false');
    this.pill.innerHTML = `<span class="pill-star">${icons.star}</span><span class="pill-text"></span><span class="pill-chev">${icons.chevronDown}</span>`;
    this.pillText = this.pill.querySelector('.pill-text')!;
    this.legend = el('div', 'legend glass');
    this.legend.hidden = true;
    this.pill.addEventListener('click', () => {
      h.click();
      const open = this.legend.hidden;
      this.legend.hidden = !open;
      this.pill.setAttribute('aria-expanded', String(open));
      if (open) gsap.fromTo(this.legend, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
    });
    left.append(this.pill, this.legend);
    const right = el('div', 'hud-right');
    this.musicBtn = iconButton(this.musicOn ? 'music' : 'musicOff', 'Nhạc nền');
    this.musicBtn.addEventListener('click', () => {
      this.setMusic(!this.musicOn);
      h.onMusic(this.musicOn);
    });
    this.sfxBtn = iconButton(this.sfxOn ? 'sound' : 'soundOff', 'Hiệu ứng âm thanh');
    this.sfxBtn.addEventListener('click', () => {
      this.setSfx(!this.sfxOn);
      h.onSfx(this.sfxOn);
      h.click();
    });
    right.append(this.musicBtn, this.sfxBtn);
    const doc = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (document.fullscreenEnabled || doc.webkitRequestFullscreen) {
      const fs = (this.fsBtn = iconButton('expand', 'Toàn màn hình'));
      fs.addEventListener('click', () => {
        h.click();
        const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
        if (document.fullscreenElement || d.webkitFullscreenElement) (document.exitFullscreen ?? d.webkitExitFullscreen)?.call(document);
        else (doc.requestFullscreen ?? doc.webkitRequestFullscreen)?.call(doc);
      });
      const sync = () => {
        const on = !!(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement);
        fs.innerHTML = icons[on ? 'compress' : 'expand'];
      };
      document.addEventListener('fullscreenchange', sync);
      document.addEventListener('webkitfullscreenchange', sync);
      right.append(fs);
    }
    this.top.append(left, right);

    // —— dock ——
    this.dock = el('nav', 'dock glass');
    this.dock.setAttribute('aria-label', 'Điều khiển');
    const f = cfg.features;
    const items: [DockAction, IconName, string, boolean][] = [
      ['magic', 'sparkles', 'Phép màu', f.magicMode],
      ['galaxy', 'orbit', 'Thiên hà ảnh', f.photoGalaxy],
      ['wish', 'wish', 'Ước nguyện', f.makeAWish],
      ['time', 'hourglass', 'Bên nhau', f.timeTogether],
      ['postcard', 'postcard', 'Tạo thiệp', f.postcard],
      ['reset', 'target', 'Góc nhìn', true],
      ['replay', 'replay', 'Xem lại', true],
    ];
    for (const [act, icon, label, on] of items) {
      if (!on) continue;
      const b = el('button', 'dock-btn', `${icons[icon]}<span class="dock-label">${label}</span>`);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.addEventListener('click', () => {
        h.click();
        h.onDock(act);
      });
      this.dock.append(b);
      this.dockButtons.set(act, b);
    }

    this.skip = el('button', 'skip-btn glass', `Bỏ qua phần mở đầu ${icons.chevronRight}`);
    this.skip.type = 'button';
    this.skip.addEventListener('click', () => {
      h.click();
      h.onSkip();
    });

    this.coach = el('div', 'coach');
    this.modal = el('div', 'modal-layer');
    this.galaxyUi = el('div', 'galaxy-ui');
    this.endEl = el('div', 'end-actions');
    this.toasts = el('div', 'toasts');

    root.append(this.narration, this.action, this.hint, this.top, this.dock, this.skip, this.coach, this.galaxyUi, this.endEl, this.modal, this.toasts, this.fade);
    container.append(root);
    this.top.inert = true;
    this.dock.inert = true;
    this.skip.inert = true;
    this.pill.parentElement!.inert = true;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal.classList.contains('is-open') && this.modalDismissable) void this.closeModal();
      if (this.lightboxNav && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) this.lightboxNav(e.key === 'ArrowLeft' ? -1 : 1);
    });
  }

  // ——— màn tối đầu phim ———
  fadeFromBlack(duration = 2.4) {
    return gsap.to(this.fade, { opacity: 0, duration, ease: 'power1.inOut', onComplete: () => (this.fade.style.pointerEvents = 'none') });
  }

  setBlack(on: boolean) {
    gsap.killTweensOf(this.fade);
    this.fade.style.opacity = on ? '1' : '0';
  }

  // ——— lời dẫn ———
  narrate(
    lines: string[],
    variant: NarrationVariant = 'default',
    position: 'center' | 'lower' | 'upper' | 'mid' | 'bottom' = 'lower',
  ): Promise<void> {
    gsap.killTweensOf(this.narration);
    this.narration.innerHTML = '';
    this.narration.className = `narration narration--${variant} narration--${position}`;
    const tl = gsap.timeline();
    gsap.set(this.narration, { opacity: 1 });
    lines.forEach((line, li) => {
      const p = el('p', 'line');
      const words: HTMLElement[] = [];
      line.split(' ').forEach((w, i, arr) => {
        const s = el('span', 'w');
        s.textContent = w;
        p.append(s);
        if (i < arr.length - 1) p.append(' ');
        words.push(s);
      });
      this.narration.append(p);
      const per = variant === 'script' ? 0.16 : variant === 'small' ? 0.06 : 0.085;
      tl.fromTo(
        words,
        { opacity: 0, y: 14, filter: 'blur(10px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: variant === 'script' ? 1.8 : 1.3, stagger: per, ease: 'power2.out' },
        li === 0 ? 0 : '-=0.5',
      );
    });
    return new Promise((r) => void tl.then(() => r()));
  }

  clearNarration(duration = 1.1): Promise<void> {
    return new Promise((r) => {
      gsap.killTweensOf(this.narration);
      gsap.to(this.narration, {
        opacity: 0,
        duration,
        ease: 'power1.in',
        onComplete: () => {
          this.narration.innerHTML = '';
          r();
        },
      });
    });
  }

  // ——— nút chính ———
  showAction(label: string, onClick: () => void, variant: 'primary' | 'ghost' = 'primary') {
    this.action.innerHTML = '';
    const b = el('button', `magic-btn magic-btn--${variant}`);
    b.type = 'button';
    b.innerHTML = `<span class="magic-btn-glow"></span><span class="magic-btn-label"></span>`;
    b.querySelector('.magic-btn-label')!.textContent = label;
    b.addEventListener(
      'click',
      () => {
        this.h.click();
        onClick();
      },
      { once: true },
    );
    this.action.append(b);
    this.action.classList.add('is-visible');
    gsap.fromTo(b, { opacity: 0, y: 18, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.2, ease: 'power3.out' });
  }

  hideAction() {
    const b = this.action.firstElementChild;
    this.action.classList.remove('is-visible');
    if (b) gsap.to(b, { opacity: 0, y: 10, duration: 0.5, onComplete: () => b.remove() });
  }

  showHint(text: string) {
    this.hint.textContent = text;
    this.hint.classList.add('is-visible');
  }

  hideHint() {
    this.hint.classList.remove('is-visible');
  }

  setSkip(visible: boolean) {
    const on = visible && this.cfg.features.skipIntro;
    this.skip.classList.toggle('is-visible', on);
    this.skip.inert = !on;
  }

  setTop(visible: boolean) {
    this.top.classList.toggle('is-visible', visible);
    this.top.inert = !visible;
  }

  setProgressVisible(visible: boolean) {
    this.pill.parentElement!.classList.toggle('is-visible', visible);
    this.pill.parentElement!.inert = !visible;
    if (!visible) {
      this.legend.hidden = true;
      this.pill.setAttribute('aria-expanded', 'false');
    }
  }

  setDock(visible: boolean) {
    this.dock.classList.toggle('is-visible', visible);
    this.dock.inert = !visible;
  }

  setDockEnabled(enabled: boolean) {
    this.dock.classList.toggle('is-disabled', !enabled);
    this.dockButtons.forEach((b) => (b.disabled = !enabled));
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    this.musicBtn.innerHTML = icons[on ? 'music' : 'musicOff'];
    this.musicBtn.classList.toggle('is-off', !on);
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    this.sfxBtn.innerHTML = icons[on ? 'sound' : 'soundOff'];
    this.sfxBtn.classList.toggle('is-off', !on);
  }

  setProgress(x: number, y: number, cats: CategoryProgress[], complete: boolean) {
    const tpl = complete ? this.cfg.story.explore.complete : this.cfg.story.explore.progress;
    this.pillText.textContent = tpl.replace('{x}', String(x)).replace('{y}', String(y));
    this.pill.classList.toggle('is-complete', complete);
    this.legend.innerHTML = '';
    for (const c of cats) {
      const row = el('button', `legend-row${c.found >= c.total ? ' is-done' : ''}`);
      row.type = 'button';
      const secretHidden = c.kind === 'secret' && c.found === 0;
      row.innerHTML = `<span class="legend-icon">${icons[KIND_ICON[c.kind]]}</span><span class="legend-label"></span><span class="legend-count"></span>`;
      row.querySelector('.legend-label')!.textContent = c.label;
      row.querySelector('.legend-count')!.textContent = secretHidden ? '?' : `${c.found}/${c.total}`;
      row.addEventListener('click', () => {
        this.h.click();
        this.h.onCategory(c.kind);
      });
      this.legend.append(row);
    }
  }

  flashProgress() {
    gsap.fromTo(this.pill, { scale: 1.08, boxShadow: '0 0 30px rgba(255,211,138,0.55)' }, { scale: 1, boxShadow: '0 0 0px rgba(255,211,138,0)', duration: 0.9, ease: 'power2.out' });
  }

  // ——— hướng dẫn ———
  showCoach(main: string, gesture: string) {
    this.coach.innerHTML = `<div class="coach-main"></div><div class="coach-sub"></div>`;
    this.coach.querySelector('.coach-main')!.textContent = main;
    this.coach.querySelector('.coach-sub')!.textContent = gesture;
    this.coach.classList.add('is-visible');
    if (this.coachTimer) clearTimeout(this.coachTimer);
    this.coachTimer = window.setTimeout(() => this.hideCoach(), 9000);
  }

  hideCoach() {
    this.coach.classList.remove('is-visible');
  }

  // ——— modal chung ———
  get modalOpen() {
    return this.modal.classList.contains('is-open');
  }

  private openModal(content: HTMLElement, o: { variant: string; onClose?: () => void; dismissable?: boolean; cleanup?: () => void }) {
    this.closeModalNow();
    this.modal.className = `modal-layer is-open modal--${o.variant}`;
    const backdrop = el('div', 'modal-backdrop');
    this.modal.append(backdrop, content);
    this.modalDismissable = o.dismissable !== false;
    backdrop.addEventListener('click', () => {
      if (this.modalDismissable) void this.closeModal();
    });
    this.modalOnClose = o.onClose ?? null;
    this.modalCleanup = o.cleanup ?? null;
    gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.5 });
    gsap.fromTo(content, { opacity: 0, y: 26, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: 'power3.out' });
  }

  private closeModalNow() {
    this.modalCleanup?.();
    this.modalCleanup = null;
    this.lightboxNav = null;
    gsap.killTweensOf(Array.from(this.modal.children));
    this.modal.className = 'modal-layer';
    this.modal.innerHTML = '';
  }

  closeModal(): Promise<void> {
    if (!this.modalOpen) return Promise.resolve();
    const cb = this.modalOnClose;
    this.modalOnClose = null;
    this.modal.classList.add('is-closing');
    return new Promise((res) => {
      gsap.to(Array.from(this.modal.children), {
        opacity: 0,
        y: 10,
        duration: 0.35,
        ease: 'power2.in',
        onComplete: () => {
          this.closeModalNow();
          cb?.();
          res();
        },
      });
    });
  }

  // ——— thẻ nội dung (quả châu, phong thư, bông tuyết...) ———
  openCard(c: CardContent, onClose: () => void) {
    const card = el('div', `card card--${c.kind}`);
    card.setAttribute('role', 'dialog');
    card.innerHTML = `
      <div class="card-icon">${icons[KIND_ICON[c.kind]]}</div>
      <div class="card-kicker"></div>
      <h2 class="card-title"></h2>
      <p class="card-body"></p>
    `;
    const close = iconButton('close', 'Đóng', 'icon-btn card-close');
    close.addEventListener('click', () => void this.closeModal());
    card.prepend(close);
    card.querySelector('.card-kicker')!.textContent = c.kicker;
    const title = card.querySelector('.card-title') as HTMLElement;
    if (c.title) title.textContent = c.title;
    else title.remove();
    card.querySelector('.card-body')!.textContent = c.body;
    this.openModal(card, { variant: 'card', onClose });
  }

  // ——— chú thích ảnh khi polaroid bay ra ———
  showPhotoCaption(p: { title: string; caption: string; date?: string; counter: string }, onClose: () => void) {
    const box = el('div', 'photo-cap glass');
    box.innerHTML = `<div class="photo-cap-meta"><span class="photo-cap-counter"></span><span class="photo-cap-date"></span></div><h3></h3><p></p>`;
    const close = iconButton('close', 'Đóng', 'icon-btn photo-cap-close');
    close.addEventListener('click', () => void this.closeModal());
    box.prepend(close);
    box.querySelector('.photo-cap-counter')!.textContent = p.counter;
    box.querySelector('.photo-cap-date')!.textContent = p.date ?? '';
    box.querySelector('h3')!.textContent = p.title;
    box.querySelector('p')!.textContent = p.caption;
    this.openModal(box, { variant: 'photo', onClose });
  }

  // ——— bức thư cuối ———
  openLetter(l: FinalLetter, o: { typewriter: boolean; buttonLabel?: string; onButton?: () => void; onClose?: () => void }) {
    const wrap = el('div', 'letter');
    wrap.innerHTML = `
      <div class="letter-paper">
        <div class="letter-seal">${icons.heart}</div>
        <div class="letter-scroll">
          <p class="letter-greeting"></p>
          <div class="letter-body"></div>
          <p class="letter-closing"></p>
          <p class="letter-signature"></p>
        </div>
        <div class="letter-hint">Chạm vào thư để hiện toàn bộ</div>
      </div>
      <div class="letter-actions"></div>`;
    const scroll = wrap.querySelector('.letter-scroll') as HTMLElement;
    const body = wrap.querySelector('.letter-body') as HTMLElement;
    const segs: { e: HTMLElement; text: string }[] = [{ e: wrap.querySelector('.letter-greeting')!, text: l.greeting }];
    for (const para of l.paragraphs) {
      const p = el('p');
      body.append(p);
      segs.push({ e: p, text: para });
    }
    segs.push({ e: wrap.querySelector('.letter-closing')!, text: l.closing });
    const sign = wrap.querySelector('.letter-signature') as HTMLElement;
    if (l.signature) segs.push({ e: sign, text: l.signature });
    else sign.remove();
    const actions = wrap.querySelector('.letter-actions') as HTMLElement;
    const hint = wrap.querySelector('.letter-hint') as HTMLElement;
    let timer: number | null = null;
    let finished = false;

    const showActions = () => {
      hint.style.opacity = '0';
      actions.innerHTML = '';
      if (o.buttonLabel && o.onButton) {
        const b = el('button', 'magic-btn magic-btn--primary');
        b.type = 'button';
        b.innerHTML = `<span class="magic-btn-glow"></span><span class="magic-btn-label"></span>`;
        b.querySelector('.magic-btn-label')!.textContent = o.buttonLabel;
        b.addEventListener('click', () => {
          this.h.click();
          o.onButton!();
        }, { once: true });
        actions.append(b);
        gsap.fromTo(b, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1, delay: 0.3, ease: 'power3.out' });
      }
      const c = el('button', 'text-btn', 'Đóng thư');
      c.type = 'button';
      c.addEventListener('click', () => void this.closeModal());
      if (!o.buttonLabel) actions.append(c);
      this.modalDismissable = !o.buttonLabel;
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      if (timer) clearTimeout(timer);
      segs.forEach((s) => (s.e.textContent = s.text));
      wrap.querySelector('.caret')?.remove();
      showActions();
    };

    if (!o.typewriter) {
      segs.forEach((s) => (s.e.textContent = s.text));
      finished = true;
      setTimeout(showActions, 50);
    } else {
      let si = 0;
      let ci = 0;
      const caret = el('span', 'caret');
      const step = () => {
        if (finished) return;
        const s = segs[si];
        ci++;
        s.e.textContent = s.text.slice(0, ci);
        s.e.append(caret);
        if (scroll.scrollHeight > scroll.clientHeight) scroll.scrollTop = scroll.scrollHeight;
        const ch = s.text[ci - 1];
        let delay = 38;
        if (ch === ',' ) delay = 170;
        else if (ch === '.' || ch === '!' || ch === '?' || ch === '…') delay = 360;
        if (ci >= s.text.length) {
          si++;
          ci = 0;
          delay = 560;
          if (si >= segs.length) {
            finish();
            return;
          }
        }
        timer = window.setTimeout(step, delay);
      };
      timer = window.setTimeout(step, 900);
      wrap.querySelector('.letter-paper')!.addEventListener('click', finish);
    }
    this.openModal(wrap, {
      variant: 'letter',
      dismissable: false,
      onClose: o.onClose,
      cleanup: () => {
        finished = true;
        if (timer) clearTimeout(timer);
      },
    });
  }

  // ——— ước nguyện ———
  openWish(count: number, onSubmit: (text: string) => void) {
    const p = el('div', 'panel glass');
    p.innerHTML = `
      <div class="panel-icon">${icons.wish}</div>
      <div class="card-kicker">Make a wish</div>
      <h2 class="panel-title">Gửi một điều ước lên bầu trời</h2>
      <p class="panel-text">Viết điều ước Giáng sinh của em. Nó sẽ hoá thành một ngôi sao, ở lại mãi trên bầu trời này.</p>
      <textarea class="wish-input" maxlength="220" rows="3" placeholder="Điều ước của em là…"></textarea>
      <p class="panel-note"></p>
      <div class="panel-actions"></div>`;
    const note = p.querySelector('.panel-note') as HTMLElement;
    note.textContent =
      (count > 0 ? `Bầu trời đang giữ ${count} điều ước của em. ` : '') + 'Điều ước chỉ được lưu trên máy của em, không gửi đi đâu cả.';
    const input = p.querySelector('textarea') as HTMLTextAreaElement;
    const actions = p.querySelector('.panel-actions') as HTMLElement;
    const cancel = el('button', 'text-btn', 'Để sau');
    cancel.type = 'button';
    cancel.addEventListener('click', () => void this.closeModal());
    const send = el('button', 'pill-btn', `${icons.sparkles}<span>Gửi lên bầu trời</span>`);
    send.type = 'button';
    send.disabled = true;
    input.addEventListener('input', () => (send.disabled = input.value.trim().length === 0));
    send.addEventListener('click', () => {
      const text = input.value.trim();
      if (!text) return;
      this.h.click();
      this.modalOnClose = null;
      void this.closeModal().then(() => onSubmit(text));
    });
    actions.append(cancel, send);
    const close = iconButton('close', 'Đóng', 'icon-btn card-close');
    close.addEventListener('click', () => void this.closeModal());
    p.prepend(close);
    this.openModal(p, { variant: 'panel' });
    setTimeout(() => input.focus({ preventScroll: true }), 400);
  }

  // ——— bộ đếm thời gian bên nhau ———
  openTime(start: Date, names: string) {
    const p = el('div', 'panel glass panel--time');
    p.innerHTML = `
      <div class="card-kicker">Our time together</div>
      <h2 class="panel-title">Chúng mình đã bên nhau</h2>
      <div class="time-grid">
        <div class="time-cell"><span class="time-num" data-k="d">0</span><span class="time-lbl">Ngày</span></div>
        <div class="time-cell"><span class="time-num" data-k="h">0</span><span class="time-lbl">Giờ</span></div>
        <div class="time-cell"><span class="time-num" data-k="m">0</span><span class="time-lbl">Phút</span></div>
        <div class="time-cell"><span class="time-num" data-k="s">0</span><span class="time-lbl">Giây</span></div>
      </div>
      <p class="panel-text time-since"></p>
      <p class="panel-note time-names"></p>`;
    const valid = !Number.isNaN(start.getTime());
    p.querySelector('.time-since')!.textContent = valid ? `kể từ ${formatDateVi(start)} — và anh mong những con số này cứ mãi tăng lên.` : '';
    p.querySelector('.time-names')!.textContent = names;
    const nums = {
      d: p.querySelector('[data-k="d"]') as HTMLElement,
      h: p.querySelector('[data-k="h"]') as HTMLElement,
      m: p.querySelector('[data-k="m"]') as HTMLElement,
      s: p.querySelector('[data-k="s"]') as HTMLElement,
    };
    const tick = () => {
      const diff = valid ? Math.max(0, Date.now() - start.getTime()) : 0;
      const s = Math.floor(diff / 1000);
      const vals = { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
      (Object.keys(vals) as (keyof typeof vals)[]).forEach((k) => {
        const txt = k === 'd' ? vals[k].toLocaleString('vi-VN') : String(vals[k]).padStart(2, '0');
        if (nums[k].textContent !== txt) {
          nums[k].textContent = txt;
          if (k === 's') gsap.fromTo(nums[k], { opacity: 0.4, y: -4 }, { opacity: 1, y: 0, duration: 0.4 });
        }
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    const close = iconButton('close', 'Đóng', 'icon-btn card-close');
    close.addEventListener('click', () => void this.closeModal());
    p.prepend(close);
    this.openModal(p, { variant: 'panel', cleanup: () => clearInterval(id) });
  }

  // ——— thiệp Giáng sinh ———
  openPostcard(messages: string[], generate: (msg: string) => Promise<Blob>) {
    const p = el('div', 'panel glass panel--postcard');
    p.innerHTML = `
      <div class="card-kicker">Christmas postcard</div>
      <h2 class="panel-title">Thiệp Giáng sinh của hai đứa</h2>
      <div class="postcard-preview"><div class="postcard-loading">Đang vẽ thiệp…</div><img alt="Thiệp Giáng sinh" /></div>
      <div class="postcard-msgs"></div>
      <textarea class="wish-input postcard-custom" maxlength="140" rows="2" placeholder="Hoặc tự viết lời chúc…"></textarea>
      <div class="panel-actions"></div>`;
    const img = p.querySelector('img') as HTMLImageElement;
    const loading = p.querySelector('.postcard-loading') as HTMLElement;
    const msgs = p.querySelector('.postcard-msgs') as HTMLElement;
    const custom = p.querySelector('.postcard-custom') as HTMLTextAreaElement;
    const actions = p.querySelector('.panel-actions') as HTMLElement;
    let url = '';
    let blob: Blob | null = null;
    let current = messages[0] ?? '';
    let gen = 0;
    const render = async () => {
      const my = ++gen;
      loading.style.opacity = '1';
      try {
        const b = await generate(current);
        if (my !== gen) return;
        blob = b;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(b);
        img.src = url;
        loading.style.opacity = '0';
      } catch (e) {
        console.error(e);
        loading.textContent = 'Không vẽ được thiệp, em thử lại nhé.';
      }
    };
    messages.forEach((m, i) => {
      const chip = el('button', `chip${i === 0 ? ' is-active' : ''}`);
      chip.type = 'button';
      chip.textContent = m;
      chip.addEventListener('click', () => {
        msgs.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        custom.value = '';
        current = m;
        void render();
      });
      msgs.append(chip);
    });
    let deb: number | null = null;
    custom.addEventListener('input', () => {
      if (deb) clearTimeout(deb);
      deb = window.setTimeout(() => {
        const v = custom.value.trim();
        if (!v) return;
        msgs.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
        current = v;
        void render();
      }, 600);
    });
    const save = el('button', 'pill-btn', `${icons.download}<span>Lưu thiệp</span>`);
    save.type = 'button';
    save.addEventListener('click', () => {
      if (!url) return;
      this.h.click();
      const a = document.createElement('a');
      a.href = url;
      a.download = 'thiep-giang-sinh.jpg';
      document.body.append(a);
      a.click();
      a.remove();
    });
    actions.append(save);
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
      const share = el('button', 'pill-btn pill-btn--ghost', `${icons.share}<span>Chia sẻ</span>`);
      share.type = 'button';
      share.addEventListener('click', async () => {
        if (!blob) return;
        const file = new File([blob], 'thiep-giang-sinh.jpg', { type: 'image/jpeg' });
        if (nav.canShare!({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: this.cfg.postcard.title });
          } catch {
            /* người dùng huỷ */
          }
        }
      });
      actions.append(share);
    }
    const close = iconButton('close', 'Đóng', 'icon-btn card-close');
    close.addEventListener('click', () => void this.closeModal());
    p.prepend(close);
    this.openModal(p, {
      variant: 'panel',
      cleanup: () => {
        gen++;
        if (url) URL.revokeObjectURL(url);
      },
    });
    void render();
  }

  // ——— thiên hà ảnh ———
  setGalaxy(visible: boolean, onExit?: () => void) {
    this.galaxyUi.innerHTML = '';
    this.galaxyUi.classList.toggle('is-visible', visible);
    if (!visible) return;
    const head = el('div', 'galaxy-head');
    head.innerHTML = `<div class="card-kicker">Photo galaxy</div><div class="galaxy-title">Thiên hà kỷ niệm</div><div class="galaxy-sub">Kéo để xoay · Chạm vào một bức ảnh để xem</div>`;
    const exit = el('button', 'pill-btn pill-btn--ghost galaxy-exit', `${icons.back}<span>Quay lại cây thông</span>`);
    exit.type = 'button';
    exit.addEventListener('click', () => {
      this.h.click();
      onExit?.();
    });
    this.galaxyUi.append(head, exit);
  }

  openLightbox(items: LightboxItem[], index: number, onClose?: () => void, onShow?: (index: number) => void) {
    let i = index;
    const box = el('div', 'lightbox');
    box.innerHTML = `
      <figure class="lightbox-frame">
        <div class="lightbox-img"><img alt="" /></div>
        <figcaption>
          <div class="lightbox-meta"><span class="lb-count"></span><span class="lb-date"></span></div>
          <h3></h3>
          <p></p>
        </figcaption>
      </figure>`;
    const img = box.querySelector('img') as HTMLImageElement;
    const show = (dir = 0) => {
      const it = items[i];
      img.src = it.url;
      img.alt = it.title;
      box.querySelector('.lb-count')!.textContent = `${i + 1} / ${items.length}`;
      box.querySelector('.lb-date')!.textContent = it.date ?? '';
      box.querySelector('h3')!.textContent = it.title;
      box.querySelector('p')!.textContent = it.caption;
      onShow?.(i);
      if (dir) gsap.fromTo(box.querySelector('.lightbox-frame'), { x: dir * 40, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'power2.out' });
    };
    const nav = (d: number) => {
      if (items.length < 2) return;
      i = (i + d + items.length) % items.length;
      this.h.click();
      show(d);
    };
    const prev = iconButton('chevronLeft', 'Ảnh trước', 'icon-btn lb-nav lb-prev');
    const next = iconButton('chevronRight', 'Ảnh sau', 'icon-btn lb-nav lb-next');
    prev.addEventListener('click', () => nav(-1));
    next.addEventListener('click', () => nav(1));
    const close = iconButton('close', 'Đóng', 'icon-btn lb-close');
    close.addEventListener('click', () => void this.closeModal());
    if (items.length > 1) box.append(prev, next);
    box.append(close);
    let sx = 0;
    box.addEventListener('pointerdown', (e) => (sx = e.clientX));
    box.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 50) nav(dx < 0 ? 1 : -1);
    });
    show();
    this.openModal(box, { variant: 'lightbox', onClose });
    this.lightboxNav = nav;
  }

  // ——— kết thúc ———
  showEnd(replay: string, explore: string, onReplay: () => void, onExplore: () => void) {
    this.endEl.innerHTML = '';
    const a = el('button', 'pill-btn pill-btn--ghost', `${icons.replay}<span></span>`);
    a.querySelector('span')!.textContent = replay;
    const b = el('button', 'pill-btn', `${icons.heart}<span></span>`);
    b.querySelector('span')!.textContent = explore;
    a.type = b.type = 'button';
    a.addEventListener('click', () => {
      this.h.click();
      onReplay();
    });
    b.addEventListener('click', () => {
      this.h.click();
      onExplore();
    });
    this.endEl.append(a, b);
    this.endEl.classList.add('is-visible');
    gsap.fromTo(this.endEl.children, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1, stagger: 0.15, ease: 'power3.out' });
  }

  hideEnd() {
    this.endEl.classList.remove('is-visible');
    this.endEl.innerHTML = '';
  }

  toast(text: string, ms = 3600) {
    const t = el('div', 'toast glass');
    t.textContent = text;
    this.toasts.append(t);
    gsap.fromTo(t, { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' });
    gsap.to(t, { opacity: 0, y: -8, duration: 0.6, delay: ms / 1000, onComplete: () => t.remove() });
  }

  /** Ẩn mọi lớp phủ (khi xem lại / bỏ qua) */
  resetOverlays() {
    gsap.killTweensOf(this.narration);
    this.narration.innerHTML = '';
    this.narration.style.opacity = '0';
    this.action.innerHTML = '';
    this.action.classList.remove('is-visible');
    this.hideHint();
    this.hideCoach();
    this.hideEnd();
    this.setGalaxy(false);
    this.modalOnClose = null;
    this.closeModalNow();
  }
}
