/** Bộ icon nét mảnh tự vẽ (24×24, stroke = currentColor) */
const svg = (body: string, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const icons = {
  music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  musicOff: svg('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>'),
  sound: svg('<path d="M4 9h3l5-4v14l-5-4H4z"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5"/><path d="M18.5 7a7 7 0 0 1 0 10"/>'),
  soundOff: svg('<path d="M4 9h3l5-4v14l-5-4H4z"/><path d="M17 10l4 4M21 10l-4 4"/>'),
  expand: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  compress: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  sparkles: svg('<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7zM5 16l.5 1.3 1.3.5-1.3.5L5 19.6l-.5-1.3-1.3-.5 1.3-.5z"/>'),
  orbit: svg('<circle cx="12" cy="12" r="2.6"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-20 12 12)"/><circle cx="20" cy="9" r="1" fill="currentColor"/><rect x="4.5" y="13.2" width="3.4" height="4" rx=".4" transform="rotate(-12 6 15)"/>'),
  wish: svg('<path d="M14.5 4l1.1 3 3 1.1-3 1.1-1.1 3-1.1-3-3-1.1 3-1.1z"/><path d="M11 12.5L3.5 20M8.5 11L4 15.5M12.5 15L9 18.5"/>'),
  hourglass: svg('<path d="M6.5 3h11M6.5 21h11"/><path d="M7.5 3c0 4.5 4.5 5.5 4.5 9s-4.5 4.5-4.5 9M16.5 3c0 4.5-4.5 5.5-4.5 9s4.5 4.5 4.5 9"/><path d="M9.5 18.5h5"/>'),
  postcard: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M14 9h4M14 12h4M14 15h2.5"/><path d="M8.5 15.5s-3-1.8-3-3.8A1.6 1.6 0 0 1 8.5 11a1.6 1.6 0 0 1 3 .7c0 2-3 3.8-3 3.8z"/>'),
  target: svg('<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  replay: svg('<path d="M4 4v5h5"/><path d="M4.6 14a8 8 0 1 0 1.8-7.4L4 9"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4C19 15.6 12 20 12 20z"/>'),
  envelope: svg('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6.5L20.5 7"/>'),
  snowflake: svg('<path d="M12 2.5v19M4 7l16 10M20 7L4 17"/><path d="M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2M3.6 10.3l3.2-.5L5.6 6.8M20.4 13.7l-3.2.5 1.2 3M20.4 10.3l-3.2-.5 1.2-3M3.6 13.7l3.2.5-1.2 3"/>'),
  star: svg('<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z"/>'),
  gift: svg('<rect x="3.5" y="9" width="17" height="11.5" rx="1.2"/><path d="M2.5 9h19M12 9v11.5"/><path d="M12 9S9.8 3.8 7.4 5.4C5.6 6.6 7.6 9 12 9zM12 9s2.2-5.2 4.6-3.6C18.4 6.6 16.4 9 12 9z"/>'),
  camera: svg('<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>'),
  chevronLeft: svg('<path d="M15 5l-7 7 7 7"/>'),
  chevronRight: svg('<path d="M9 5l7 7-7 7"/>'),
  chevronDown: svg('<path d="M6 9l6 6 6-6"/>'),
  download: svg('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>'),
  share: svg('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>'),
  back: svg('<path d="M10 6l-6 6 6 6M4 12h16"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/>'),
};

export type IconName = keyof typeof icons;
