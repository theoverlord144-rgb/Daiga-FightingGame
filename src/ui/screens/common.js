// Drawing helpers shared by the menu screens.
import { placeholderColors } from '../../render/palette.js';

export const FONT = 'system-ui, sans-serif';
export const INK = '#f2ecdf';
export const DIM = '#8f86a3';
export const GOLD = '#ffd36b';

// DAIGA menu look (ui-design/02_design-system/tokens.json; "Slash bars", chosen Dec 3 2026). Drawing only.
export const DISPLAY = "Anton, Impact, 'Arial Narrow', sans-serif"; // Anton once its font file is in the game
export const UI = {
  abyss: '#0e0a17', violet: '#1b142a', haze: '#3a2f55', mist: '#b3a8cc', white: '#f6f2ff',
  coral: '#ee8581', lavender: '#b9acf4', periwinkle: '#a7b4f4', disabled: '#6e6488',
};
const ENERGY = ['#efb0a5', '#ee8581', '#ec899a', '#ef9ac5', '#ebb0f5', '#b9acf4', '#a7b4f4', '#a9cdf7'];
const BAR_H = 28; // game px; the mockup is 2x
const SLANT = 10; // 20 degrees over the bar's height
const SLIDE = 12; // the selected bar sits this far right
const SLIDE_MS = 100; // about 6 frames
const slides = new Map(); // per menu (by position): which item is selected and since when

function slashPath(ctx, x, y, w, h, s = SLANT) {
  ctx.beginPath();
  ctx.moveTo(x + s, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - s, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function energyFill(ctx, x, w) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  ENERGY.forEach((c, i) => g.addColorStop(i / (ENERGY.length - 1), c));
  return g;
}

/** The selected item's marker: one slanted energy streak just left of its bar, leaning with it. */
function sideStreak(ctx, x, top) {
  const g = ctx.createLinearGradient(0, top, 0, top + BAR_H);
  g.addColorStop(0, UI.coral);
  g.addColorStop(1, UI.lavender);
  ctx.save();
  ctx.shadowColor = 'rgba(238,133,129,0.9)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = g;
  slashPath(ctx, x - 14, top, 4 + SLANT, BAR_H);
  ctx.fill();
  ctx.restore();
}

function slashText(ctx, text, x, mid, color, align = 'left') {
  ctx.save();
  ctx.translate(x, mid);
  ctx.transform(1, 0, -0.18, 1, 0, 0); // lean the letters forward
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/**
 * A vertical menu of slash bars. items: [{ label, value?, disabled? }] or plain strings.
 * x is the menu's centre (align 'center') or left edge (align 'left'); y is the first row's text line, as before.
 * enter: game frames since the menu appeared, to slide the bars in from the left one after another (omit = already in).
 */
export function drawMenu(ctx, items, index, x, y, { width = 320, gap = 36, align = 'center', enter = null } = {}) {
  const key = `${x},${y}`;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  let slide = slides.get(key);
  if (!slide || slide.index !== index) slides.set(key, (slide = { index, since: now, from: slide ? slide.index : -1 }));
  const k = Math.min(1, (now - slide.since) / SLIDE_MS);
  const ease = 1 - (1 - k) * (1 - k);
  const left = align === 'left' ? x : x - width / 2;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = `17px ${DISPLAY}`;
  items.forEach((item, i) => {
    const it = typeof item === 'string' ? { label: item } : item;
    const top = y + i * gap - 20;
    const mid = top + BAR_H / 2 + 1;
    const on = i === index;
    const out = on ? ease : i === slide.from ? 1 - ease : 0; // sliding out, or back in
    const e = enter === null ? 1 : Math.max(0, Math.min(1, (enter - i * 2) / 10)); // 2 frames apart, 10 frames each
    if (e <= 0) return;
    const ein = 1 - (1 - e) ** 3;
    ctx.globalAlpha = ein;
    const bx = left + SLIDE * out - (1 - ein) * (width + 80);
    const w = width + 20 * out;
    if (on) {
      ctx.save();
      ctx.shadowColor = 'rgba(238,133,129,0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = energyFill(ctx, bx, w);
      slashPath(ctx, bx + 3, top + 2, w, BAR_H); // the energy shadow: small enough to clear the next bar (3 px apart on the title)
      ctx.fill();
      ctx.shadowColor = 'rgba(185,172,244,0.6)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = UI.white;
      slashPath(ctx, bx, top, w, BAR_H);
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = ease * ein;
      sideStreak(ctx, bx, top);
      ctx.globalAlpha = ein;
    } else {
      ctx.fillStyle = it.disabled ? 'rgba(14,10,23,0.5)' : 'rgba(14,10,23,0.78)';
      slashPath(ctx, bx, top, w, BAR_H);
      ctx.fill();
      if (!it.disabled) {
        ctx.fillStyle = UI.haze;
        slashPath(ctx, bx, top, SLANT + 3, BAR_H);
        ctx.fill();
      }
    }
    const color = on ? UI.violet : it.disabled ? UI.disabled : UI.mist;
    slashText(ctx, it.label, bx + 20, mid, color);
    if (it.value !== undefined) {
      ctx.font = `600 14px ${FONT}`;
      slashText(ctx, on ? `◀ ${it.value} ▶` : String(it.value), bx + w - SLANT - 12, mid, on ? UI.violet : UI.mist, 'right');
      ctx.font = `17px ${DISPLAY}`;
    }
  });
  ctx.restore();
}

/**
 * The bottom bar of a menu screen: what the selected item does on the left, the buttons on the right.
 * keys: [[button, action], ...]
 */
export function hintBar(ctx, W, H, { label = '', text = '', keys = [] } = {}) {
  const h = 32;
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,23,0.82)';
  ctx.fillRect(0, H - h, W, h);
  ctx.fillStyle = 'rgba(58,47,85,0.9)';
  ctx.fillRect(0, H - h, W, 1);
  ctx.textBaseline = 'middle';
  const mid = H - h / 2 + 1;
  let x = 48;
  if (label) {
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = UI.coral;
    ctx.textAlign = 'left';
    ctx.fillText(label.split('').join(' '), x, mid);
    x += ctx.measureText(label.split('').join(' ')).width + 10;
  }
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = UI.mist;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, mid);
  let r = W - 48;
  for (let i = keys.length - 1; i >= 0; i--) {
    const [button, action] = keys[i];
    ctx.font = `500 12px ${FONT}`;
    ctx.fillStyle = UI.white;
    ctx.textAlign = 'right';
    ctx.fillText(action, r, mid);
    r -= ctx.measureText(action).width + 8;
    ctx.font = `600 10px ${FONT}`;
    const bw = Math.max(16, ctx.measureText(button).width + 10);
    ctx.strokeStyle = UI.mist;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(r - bw, mid - 8, bw, 16, 8);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(button, r - bw / 2, mid);
    r -= bw + 18;
  }
  ctx.restore();
}

/** A darkened panel behind menus drawn over a fight. */
export function shade(ctx, W, H, alpha = 0.6) {
  ctx.fillStyle = `rgba(8, 5, 12, ${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

export function title(ctx, text, x, y, size = 40, color = INK) {
  ctx.textAlign = 'center';
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.lineWidth = Math.max(4, size / 8);
  ctx.strokeStyle = '#0b0910';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** A character portrait: the placeholder figure in a palette (until characters have art). */
export function drawPortrait(ctx, def, pal, x, y, scale = 1, facing = 1) {
  const c = placeholderColors(def.palettes, pal);
  const w = 52 * scale;
  const h = 150 * scale;
  const r = 17 * scale;
  ctx.fillStyle = c.body;
  ctx.fillRect(x - w / 2, y - h + r * 2, w, h - r * 2);
  ctx.beginPath();
  ctx.arc(x, y - h + r, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.dark;
  ctx.fillRect(x + facing * r * 0.4 - 3 * scale, y - h + r - 3 * scale, 6 * scale, 6 * scale);
  ctx.strokeStyle = c.limb;
  ctx.lineWidth = 10 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.68);
  ctx.lineTo(x + facing * w * 0.9, y - h * 0.62);
  ctx.stroke();
}

/** Footer hint line. */
export function hint(ctx, W, H, text) {
  ctx.textAlign = 'center';
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = DIM;
  ctx.fillText(text, W / 2, H - 16);
}
