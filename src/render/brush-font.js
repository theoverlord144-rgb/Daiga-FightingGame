// The Daiga brush font (Jay, Dec 31; data/ui/fonts/daiga/: one white picture per glyph and font.json with the
// spacing; brief Font_Brief.md there). Drawing only. Digits, capitals and ! ? % & + / # and x (a small times cross;
// '×' is read as it). Lower-case letters and the small marks are not drawn yet: writable() says whether a text can
// be set in it, so a caller can fall back to an ordinary font.

let URLS = {};
try { URLS = import.meta.glob('../../data/ui/fonts/daiga/glyphs/*.png', { eager: true, query: '?url', import: 'default' }); } catch { /* plain Node */ }
const images = new Map();
const glyphKeys = new Map();
function glyphImage(file) {
  if (typeof Image === 'undefined') return null;
  let key = glyphKeys.get(file);
  if (key === undefined) { key = Object.keys(URLS).find((k) => k.endsWith(`/daiga/${file}`)) ?? null; glyphKeys.set(file, key); }
  if (!key) return null;
  let img = images.get(key);
  if (!img) { img = new Image(); img.src = URLS[key]; images.set(key, img); }
  return img.complete && img.naturalWidth ? img : null;
}

const glyphOf = (font, ch) => font.glyphs[ch === '×' ? 'x' : ch] ?? null;

/** Whether every character of the text (spaces aside) has a glyph. */
export function writable(font, text) {
  return [...String(text)].every((ch) => ch === ' ' || glyphOf(font, ch));
}

/**
 * Where each glyph of a line goes, for capitals `cap` px tall. Returns { width, glyphs: [{ file, x, y, w, h }] }:
 * x from the line's left end, y from the baseline (negative = above it), w / h the picture's drawn size; width = how
 * far the pen travelled (brush tails reach a little past it, on purpose).
 *   fixedDigits: every digit takes the same room (font.digit_advance), centred in it, so a number that changes every
 *   frame keeps its width.
 */
export function layoutText(font, text, { cap = font.cap_height, fixedDigits = false } = {}) {
  const k = cap / font.cap_height, glyphs = [];
  let pen = 0;
  for (const ch of String(text)) {
    const g = glyphOf(font, ch);
    if (!g) { pen += font.space_advance; continue; } // a space, or a character with no glyph
    const digit = fixedDigits && ch >= '0' && ch <= '9';
    const adv = digit ? font.digit_advance : g.advance;
    const lead = digit ? (font.digit_advance - g.advance) / 2 : 0;
    glyphs.push({ file: g.file, x: (pen + lead + g.x_offset) * k, y: -g.top_above_baseline * k, w: g.width * k, h: g.height * k });
    pen += adv;
  }
  return { width: pen * k, glyphs };
}

/**
 * A writer on a canvas. write(text, x, baseline, opts) draws one line and returns true, or false when it can't yet
 * (pictures still loading, no real canvas, a character without a glyph): the caller then writes it its old way.
 *   opts: cap (px), align 'left' | 'center' | 'right', color (one colour, or a list = a gradient across the line),
 *   outline { color, px } (a dark edge so it reads over the fight), alpha, fixedDigits.
 * The coloured line is made once per text / size / colour and kept, at the screen's real resolution.
 */
export function createBrushText(ctx, font) {
  const kept = new Map(); // key -> { canvas, pad, res }
  for (const g of Object.values(font.glyphs)) glyphImage(g.file); // start loading them all now, so the first line is ready
  function line(text, cap, color, outline, fixedDigits, res) {
    const key = `${text}|${cap}|${color}|${outline ? `${outline.color}${outline.px}` : ''}|${fixedDigits}|${res}`;
    let made = kept.get(key);
    if (made) return made;
    const lay = layoutText(font, text, { cap, fixedDigits });
    const pics = lay.glyphs.map((g) => glyphImage(g.file));
    if (!pics.length || pics.some((p) => !p)) return null;
    const pad = Math.ceil(cap * 0.45 + (outline?.px ?? 0) + 2); // room for the tails and the edge
    const w = Math.ceil((lay.width + pad * 2) * res), h = Math.ceil((cap + pad * 2) * res);
    const shape = document.createElement('canvas');
    shape.width = w; shape.height = h;
    const s = shape.getContext('2d');
    s.scale(res, res);
    lay.glyphs.forEach((g, i) => s.drawImage(pics[i], pad + g.x, pad + cap + g.y, g.w, g.h));
    const fill = (c) => {
      // The white shape, filled with a colour or a left-to-right gradient.
      const o = document.createElement('canvas');
      o.width = w; o.height = h;
      const q = o.getContext('2d');
      q.drawImage(shape, 0, 0);
      q.globalCompositeOperation = 'source-in';
      if (Array.isArray(c)) {
        const grad = q.createLinearGradient(pad * res, 0, w - pad * res, 0);
        c.forEach((col, i) => grad.addColorStop(c.length > 1 ? i / (c.length - 1) : 0, col));
        q.fillStyle = grad;
      } else q.fillStyle = c;
      q.fillRect(0, 0, w, h);
      return o;
    };
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const o = out.getContext('2d');
    if (outline) {
      const dark = fill(outline.color), r = outline.px * res;
      for (let a = 0; a < 12; a++) o.drawImage(dark, Math.round(Math.cos((a * Math.PI) / 6) * r), Math.round(Math.sin((a * Math.PI) / 6) * r));
    }
    o.drawImage(fill(color), 0, 0);
    made = { canvas: out, pad, width: lay.width };
    if (kept.size > 80) kept.delete(kept.keys().next().value); // a counter makes a new line per number: the oldest goes
    kept.set(key, made);
    return made;
  }
  return {
    write(text, x, baseline, { cap = 32, align = 'left', color = '#ffffff', outline = null, alpha = 1, fixedDigits = false } = {}) {
      text = String(text);
      if (typeof document === 'undefined' || !ctx.getTransform || !writable(font, text)) return false;
      const res = Math.min(4, Math.max(1, Math.abs(ctx.getTransform().a) || 1));
      const made = line(text, cap, color, outline, fixedDigits, Math.round(res * 4) / 4);
      if (!made) return false;
      const left = align === 'right' ? x - made.width : align === 'center' ? x - made.width / 2 : x;
      const keep = ctx.globalAlpha;
      ctx.globalAlpha = keep * alpha;
      ctx.drawImage(made.canvas, left - made.pad, baseline - cap - made.pad, made.canvas.width / (Math.round(res * 4) / 4), made.canvas.height / (Math.round(res * 4) / 4));
      ctx.globalAlpha = keep;
      return true;
    },
    /** How wide a line would be (px), for laying things out beside it. */
    width: (text, cap, fixedDigits = false) => layoutText(font, text, { cap, fixedDigits }).width,
  };
}
