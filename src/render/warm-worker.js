// Gets a sheet's drawings ready off the game's thread (fight-renderer.js, block WARM). Drawing only.
// Asked: { id, url, sheet: { columns, rows, count, frameW, frameH }, room (bytes that may still be kept),
//          colour: null | { palettes, index, image } (Player 2's colour: recoloured here, one drawing at a time) }.
// Answers: { id, cells: [[place, bitmap | null, dx, dy, w, h]], bytes } with every drawing trimmed to its own edges
// (place = sy * 65536 + sx; null = an empty cell), or { id, cells: null } when there is nothing to keep.
import { paletteWork } from './palette.js';

let canvas = null, ctx = null;

async function cut({ url, sheet, room, colour }) {
  const res = await fetch(url);
  if (!res.ok) return null;
  const whole = await createImageBitmap(await res.blob());
  try {
    const W0 = whole.width, H0 = whole.height;
    const cols = sheet.columns ?? 1, rows = sheet.rows ?? Math.max(1, Math.ceil((sheet.count ?? cols) / cols));
    const fw = sheet.frameW ?? W0 / cols, fh = sheet.frameH ?? H0 / rows;
    if (!Number.isInteger(fw) || !Number.isInteger(fh) || fw < 1 || fh < 1) return null;
    const work = colour ? paletteWork(colour.palettes, colour.index, colour.image) : null;
    if (!canvas) { canvas = new OffscreenCanvas(fw, fh); ctx = canvas.getContext('2d', { willReadFrequently: true }); }
    if (canvas.width !== fw || canvas.height !== fh) { canvas.width = fw; canvas.height = fh; }
    const cells = [];
    let bytes = 0;
    for (let i = 0, n = Math.min(sheet.count ?? cols * rows, cols * rows); i < n; i++) {
      const sx = (i % cols) * fw, sy = Math.floor(i / cols) * fh;
      if (sx + fw > W0 || sy + fh > H0) continue;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(whole, sx, sy, fw, fh, 0, 0, fw, fh);
      const d = ctx.getImageData(0, 0, fw, fh), px = d.data;
      let x0 = fw, y0 = fh, x1 = -1, y1 = -1; // the drawing's own edges inside its cell
      for (let y = 0, k = 3; y < fh; y++) for (let x = 0; x < fw; x++, k += 4) if (px[k]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) { cells.push([sy * 65536 + sx, null, 0, 0, 0, 0]); continue; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      bytes += w * h * 4;
      if (bytes > room) { for (const c of cells) c[1]?.close(); return null; }
      if (work) work(px);
      const bmp = work ? await createImageBitmap(d, x0, y0, w, h) : await createImageBitmap(whole, sx + x0, sy + y0, w, h);
      cells.push([sy * 65536 + sx, bmp, x0, y0, w, h]);
    }
    return cells.length ? { cells, bytes } : null;
  } finally { whole.close(); }
}

self.onmessage = async (e) => {
  const { id } = e.data;
  let out = null;
  try { out = await cut(e.data); } catch { out = null; }
  if (!out) { self.postMessage({ id, cells: null }); return; }
  self.postMessage({ id, cells: out.cells, bytes: out.bytes }, out.cells.map((c) => c[1]).filter(Boolean));
};
