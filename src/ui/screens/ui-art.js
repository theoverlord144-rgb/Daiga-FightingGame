// The menus' own art: pictures and layout files under data/ui/ (key art, portraits). Drawing only.
// Vite fills these in when it builds; under plain Node (the tests) there are none, and screens draw without art.
let URLS = {};
let DATA = {};
try {
  URLS = import.meta.glob('../../../data/ui/**/*.{png,jpg,webp}', { eager: true, query: '?url', import: 'default' });
  DATA = import.meta.glob('../../../data/ui/*.json', { eager: true, import: 'default' });
} catch { /* plain Node */ }
const images = new Map();

/** A layout file from data/ui/, e.g. 'title.json'; null when there is none. */
export function uiData(name) {
  return Object.entries(DATA).find(([k]) => k.endsWith(`/ui/${name}`))?.[1] ?? null;
}

/** A picture from data/ui/ by its path there, e.g. 'portraits/avner.png'; null until it has loaded. */
export function uiPicture(name) {
  if (!name || typeof Image === 'undefined') return null;
  const url = Object.entries(URLS).find(([k]) => k.endsWith(`/ui/${name}`))?.[1];
  if (!url) return null;
  let img = images.get(name);
  if (!img) { img = new Image(); img.src = url; images.set(name, img); }
  return img.complete && img.naturalWidth ? img : null;
}

// Fonts the menus use, from data/ui/fonts/ (loaded once; until then the fallback in the font stack draws).
let FONT_URLS = {};
try { FONT_URLS = import.meta.glob('../../../data/ui/fonts/*.{ttf,otf,woff,woff2}', { eager: true, query: '?url', import: 'default' }); } catch { /* plain Node */ }
const fontsAsked = new Set();

/** Start loading a font file from data/ui/fonts/ under the given family name. Safe to call every time. */
export function uiFont(family, file) {
  if (fontsAsked.has(family) || typeof FontFace === 'undefined' || typeof document === 'undefined') return;
  fontsAsked.add(family);
  const url = Object.entries(FONT_URLS).find(([k]) => k.endsWith(`/fonts/${file}`))?.[1];
  if (!url) return;
  new FontFace(family, `url(${url})`).load().then((f) => document.fonts.add(f)).catch(() => {});
}
