// Painted effect sheets (see-through PNGs with dark smoke, drawn with normal blending, not as light):
//
//   node scripts/paint-fx.mjs <char> <name>
//
// avner-prep's fx mode turns brightness into opacity (light on black, drawn additive), which loses dark smoke. These
// sheets are already see-through, so they are only split on an even grid, lined up on one point and resized.
// The table below lists them. Fields: file, rows x cols (grid), n (drawings used, read in rows), size (game px: see
// anchor), anchor:
//   'centre'  the middle of each cell; size = the largest drawing's longer side
//   'ground'  the row's lowest painted pixel, centred in the cell (a floor effect); size = the tallest drawing's height
//   'orb'     a ball with a tail to the left: the ball's middle (its right edge less half its height); size = the ball's
//             diameter (median of the drawings in `ball`)
// layer: a second sheet painted over the first (the same grid), each drawing centred on the first one's point and
// rowsAt: [y of each row's top, ..., the bottom] in sheet px, for rows not evenly spaced.
// from: the first cell to read (counted from 0, in rows): several effects on one sheet. sizeW (ground): size by the
// widest drawing instead (game px), for a low, wide effect.
// clipBelow: [rows]: erase what lies under each drawing of those rows (below the first dip in its paint under its widest row): bits of
// the drawing below that reach up into the cell. sized by `layerFit` (its drawings' longer side = the ball's diameter times that). eraseLines: [rows] = erase a
// painted floor line in those rows (long, thin, grey). Writes sheets/<name>.png and its sprite block in
// sheets/manifest.json (no `additive`). Density: 1.2 sheet px per game px.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const TABLE = {
  largos: {
    // Largos (owner, Nov 29): every effect is painted on a see-through sheet.
    'fire-spill': { file: 'raw/Largos_fire_fx.png', grid: [3, 4], n: 12, anchor: 'ground', sizeW: 210, rowsAt: [0, 454, 791, 1131] },
    'frost-slick': { file: 'raw/Largos_frost_fx.png', grid: [3, 4], n: 12, anchor: 'ground', sizeW: 290, rowsAt: [0, 571, 871, 1131] }, // its rows are not evenly spaced
    'hex-imp': { file: 'raw/Largos_HexImp_v2.png', grid: [4, 4], n: 16, anchor: 'ground', size: 150 }, // the pudgy imp (owner, Nov 30)
    'blast': { file: 'raw/Largos_blast_fx.png', grid: [2, 5], n: 10, anchor: 'ground', size: 150 },
    'flame-geyser': { file: 'raw/Largos_geyser_fx.png', grid: [3, 4], n: 12, anchor: 'ground', size: 400 },
    'ice-spikes': { file: 'raw/Largos_IceSpikes_v2.png', grid: [3, 4], n: 12, anchor: 'ground', sizeW: 300 }, // frozen and misty (owner, Nov 30)
    'imp-bomb': { file: 'raw/Largos_ImpBomb_v2.png', grid: [3, 4], n: 12, anchor: 'ground', size: 210 }, // the pudgy imp blowing up (owner, Nov 30)
    // Feral Rites (owner, Nov 30): the Black Howl's blast (drawings 1-8) and the Ground Rend's wave (9-16)
    'howl': { file: 'raw/Largos_feral_rite_fx.png', grid: [4, 4], n: 8, from: 0, anchor: 'centre', size: 190, rowsAt: [0, 221, 471, 660, 848] },
    'rend': { file: 'raw/Largos_feral_rite_fx.png', grid: [4, 4], n: 8, from: 8, anchor: 'ground', sizeW: 190, rowsAt: [0, 221, 471, 660, 848] },
    // Flask Swat results, Bull Rush elements, air lariat trail, cannonball shockwave (owner, Nov 30)
    'lava-orb': { file: 'raw/Largos_LavaOrb.png', grid: [2, 5], n: 10, anchor: 'centre', size: 80 },
    'ice-pillar': { file: 'raw/Largos_IcePillar.png', grid: [3, 4], n: 12, anchor: 'ground', size: 215 },
    'hex-arms-fx': { file: 'raw/Largos_HexArms.png', grid: [3, 4], n: 8, from: 2, anchor: 'centre', size: 95 },
    'double-blast': { file: 'raw/Largos_DoubleBlast.png', grid: [3, 4], n: 12, anchor: 'ground', sizeW: 330 },
    'rush-fire': { file: 'raw/Largos_Rush_Elements.png', grid: [3, 8], n: 8, from: 0, anchor: 'centre', size: 170 },
    'rush-frost': { file: 'raw/Largos_Rush_Elements.png', grid: [3, 8], n: 8, from: 8, anchor: 'centre', size: 170 },
    'rush-hex': { file: 'raw/Largos_Rush_Elements.png', grid: [3, 8], n: 8, from: 16, anchor: 'centre', size: 170 },
    'lariat-trail': { file: 'raw/Largos_AirLariat_Trail.png', grid: [2, 4], n: 8, anchor: 'centre', size: 280 },
    'cannon-shock': { file: 'raw/Largos_Cannonball_Shockwave.png', grid: [2, 5], n: 10, anchor: 'ground', sizeW: 380, rowsAt: [0, 700, 1131] },
    // the hex aura (owner, Nov 30): the orb's back (rows 1-2, behind him), its front rim (rows 3-4, over him), the circling imps
    'hex-orb-back': { file: 'raw/Largos_HexAura_Orb.png', grid: [4, 4], n: 8, from: 0, anchor: 'centre', size: 240, colsAt: [123, 437, 751, 1066, 1380] },
    'hex-orb-front': { file: 'raw/Largos_HexAura_Orb.png', grid: [4, 4], n: 8, from: 8, anchor: 'centre', size: 240, colsAt: [123, 437, 751, 1066, 1380] },
    'hex-imps': { file: 'raw/Largos_HexAura_Imps.png', grid: [3, 4], n: 12, anchor: 'centre', size: 250 },
    'air-blast': { file: 'raw/Largos_AirBlast.png', grid: [2, 5], n: 10, anchor: 'centre', size: 130 }, // a flask or bottle bursting in the air (owner, Nov 30)
    // the level 3 super's giant flask exploding
    'grand-blast': { file: 'raw/Largos_super3_explosion.png', grid: [4, 4], n: 16, anchor: 'ground', sizeW: 380 },
    'vial-red': { file: 'raw/Largos_vials_fx.png', grid: [4, 4], n: 4, from: 0, anchor: 'centre', size: 34, rowsAt: [0, 204, 415, 624, 848] },
    'vial-blue': { file: 'raw/Largos_vials_fx.png', grid: [4, 4], n: 4, from: 4, anchor: 'centre', size: 34, rowsAt: [0, 204, 415, 624, 848] },
    'vial-purple': { file: 'raw/Largos_vials_fx.png', grid: [4, 4], n: 4, from: 8, anchor: 'centre', size: 34, rowsAt: [0, 204, 415, 624, 848] },
    'vial-orange': { file: 'raw/Largos_vials_fx.png', grid: [4, 4], n: 4, from: 12, anchor: 'centre', size: 34, rowsAt: [0, 204, 415, 624, 848] },
    'shatter-red': { file: 'raw/Largos_shatter_fx.png', grid: [4, 6], n: 6, from: 0, anchor: 'centre', size: 120, rowsAt: [0, 153, 304, 465, 636] },
    'shatter-blue': { file: 'raw/Largos_shatter_fx.png', grid: [4, 6], n: 6, from: 6, anchor: 'centre', size: 120, rowsAt: [0, 153, 304, 465, 636] },
    'shatter-purple': { file: 'raw/Largos_shatter_fx.png', grid: [4, 6], n: 6, from: 12, anchor: 'centre', size: 120, rowsAt: [0, 153, 304, 465, 636] },
    'shatter-orange': { file: 'raw/Largos_shatter_fx.png', grid: [4, 6], n: 6, from: 18, anchor: 'centre', size: 120, rowsAt: [0, 153, 304, 465, 636] },
    'cocktail': { file: 'raw/Largos_super1_fx.png', grid: [4, 4], n: 16, anchor: 'ground', size: 400, rowsAt: [0, 161, 315, 472, 636] },
    'primal-roar': { file: 'raw/Largos_super3_roar_fx.png', grid: [2, 5], n: 10, anchor: 'centre', size: 420, rowsAt: [0, 440, 848] },
  },
  malik: {
    // Spirit Orb (H), owner Nov 29: the dark swirling core (back) with the spirits' faces and hands painted over it (front).
    'orb-H': { file: 'new/Malik_N_orbH_core_fx.png', grid: [4, 4], n: 16, anchor: 'orb', ball: [5, 12], size: 135, layer: 'new/Malik_N_orbH_spirits_fx.png', layerFit: 0.92 },
    // j.2H, owner Nov 29: the portal opens, hands push the stone out, it drops and shatters on the floor.
    'j2H-stone': { file: 'new/Malik_N_j2H_stone_fx.png', grid: [3, 4], n: 12, anchor: 'ground', size: 290, eraseLines: [0, 1] },
    // The Specter's seal (2R), owner Nov 29: a glyph ring, a dome of trapped hands, then the spirits erupt.
    'specter-seal': { file: 'new/Malik_N_specter_seal_fx.png', grid: [3, 4], n: 12, anchor: 'ground', size: 250, clipBelow: [1] },
  },
};

const RES = 1.2;
const [char, name] = process.argv.slice(2);
const spec = TABLE[char]?.[name];
if (!spec) { console.log(`no entry ${char} ${name}; entries: ${Object.keys(TABLE[char] ?? {}).join(', ')}`); process.exit(1); }
const DIR = `data/characters/${char}/`;
const read = (f) => decodePng(readFileSync(DIR + f));

function cells(img, [R, C], n, from = 0) {
  const out = [];
  for (let k = from; k < from + n; k++) {
    const r = Math.floor(k / C), c = k % C;
    // colsAt: [x of each column's left edge, ..., the right edge], for columns not evenly spaced
    const x0 = spec.colsAt ? spec.colsAt[c] : Math.round((c * img.width) / C), x1 = spec.colsAt ? spec.colsAt[c + 1] : Math.round(((c + 1) * img.width) / C);
    const y0 = spec.rowsAt ? spec.rowsAt[r] : Math.round((r * img.height) / R), y1 = spec.rowsAt ? spec.rowsAt[r + 1] : Math.round(((r + 1) * img.height) / R);
    out.push({ img, x0, y0, w: x1 - x0, h: y1 - y0, row: r });
  }
  return out;
}
const A = (cl, x, y) => cl.img.data[((cl.y0 + y) * cl.img.width + cl.x0 + x) * 4 + 3];
function bbox(cl, min = 24) {
  let x0 = cl.w, x1 = -1, y0 = cl.h, y1 = -1;
  for (let y = 0; y < cl.h; y++) for (let x = 0; x < cl.w; x++) if (A(cl, x, y) > min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, x1, y0, y1 };
}
// a painted floor line: rows near a cell's bottom where grey, opaque pixels cover most of the width
function eraseLine(cl) {
  const d = cl.img.data, W = cl.img.width;
  for (let y = Math.floor(cl.h * 0.6); y < cl.h; y++) {
    let grey = 0;
    for (let x = 0; x < cl.w; x++) { const p = ((cl.y0 + y) * W + cl.x0 + x) * 4; const sat = Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]); if (d[p + 3] > 60 && sat < 40) grey++; }
    if (grey > cl.w * 0.55) for (let yy = y - 3; yy <= y + 3; yy++) for (let x = 0; x < cl.w; x++) {
      const p = ((cl.y0 + yy) * W + cl.x0 + x) * 4; const sat = Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]);
      if (sat < 50) d[p + 3] = 0;
    }
  }
}
// bilinear sample in premultiplied space
function sample(cl, fx, fy) {
  const x = Math.floor(fx), y = Math.floor(fy), tx = fx - x, ty = fy - y; const o = [0, 0, 0, 0];
  for (const [dx, dy, w] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) {
    const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= cl.w || Y >= cl.h || w === 0) continue;
    const p = ((cl.y0 + Y) * cl.img.width + cl.x0 + X) * 4, a = cl.img.data[p + 3] / 255;
    o[0] += cl.img.data[p] * a * w; o[1] += cl.img.data[p + 1] * a * w; o[2] += cl.img.data[p + 2] * a * w; o[3] += a * w;
  }
  return o;
}

const base = cells(read(spec.file), spec.grid, spec.n, spec.from ?? 0);
for (const cl of base) if (spec.eraseLines?.includes(cl.row)) eraseLine(cl);
if (spec.clipBelow) for (const cl of base.filter((c) => spec.clipBelow.includes(c.row))) {
  // from the row where most of the drawing is, go down to the first (nearly) empty row and erase everything under it
  const cov = []; for (let y = 0; y < cl.h; y++) { let n = 0; for (let x = 0; x < cl.w; x++) if (A(cl, x, y) > 24) n++; cov.push(n); }
  // (the paint has a soft haze, so "empty" is the bottom of the first dip: coverage falls from the widest row, then
  // rises again by more than 3% of the width where the next drawing's top reaches in)
  let peak = cov.indexOf(Math.max(...cov)), gap = -1, low = peak;
  for (let y = peak + 1; y < cl.h; y++) { if (cov[y] < cov[low]) low = y; if (cov[y] - cov[low] > cl.w * 0.03 || cov[y] < cl.w * 0.01) { gap = low; break; } }
  if (gap >= 0) for (let y = gap; y < cl.h; y++) for (let x = 0; x < cl.w; x++) cl.img.data[((cl.y0 + y) * cl.img.width + cl.x0 + x) * 4 + 3] = 0;
}
const boxes = base.map((cl) => bbox(cl));
// the point each drawing is placed by (cell px), and the scale (sheet px per source px)
let pts, k;
if (spec.anchor === 'orb') {
  pts = boxes.map((b) => { const r = (b.y1 - b.y0) / 2; return { x: b.x1 - r, y: (b.y0 + b.y1) / 2, r }; });
  const ds = pts.slice(spec.ball[0] - 1, spec.ball[1]).map((p) => 2 * p.r).sort((a, b) => a - b);
  k = (spec.size * RES) / ds[Math.floor(ds.length / 2)];
} else if (spec.anchor === 'ground') {
  const rowBottom = {};
  base.forEach((cl, i) => { rowBottom[cl.row] = Math.max(rowBottom[cl.row] ?? 0, boxes[i].y1); });
  pts = base.map((cl) => ({ x: cl.w / 2, y: rowBottom[cl.row] + 1 }));
  k = spec.sizeW ? (spec.sizeW * RES) / Math.max(...boxes.map((b) => b.x1 - b.x0)) : (spec.size * RES) / Math.max(...base.map((cl, i) => pts[i].y - boxes[i].y0));
} else {
  pts = base.map((cl) => ({ x: cl.w / 2, y: cl.h / 2 }));
  k = (spec.size * RES) / Math.max(...boxes.map((b) => Math.max(b.x1 - b.x0, b.y1 - b.y0)));
}
// the layer: each drawing's middle on the point, sized to the ball
const layer = spec.layer ? cells(read(spec.layer), spec.grid, spec.n, spec.from ?? 0) : null;
const lay = layer?.map((cl, i) => {
  const b = bbox(cl); const d = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  const ds = pts.slice(spec.ball[0] - 1, spec.ball[1]).map((p) => 2 * p.r).sort((a, b) => a - b);
  return { cl, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, s: (ds[Math.floor(ds.length / 2)] * spec.layerFit) / d };
});
// the output cell: big enough for every drawing (and layer) about the point
let L = 0, R = 0, U = 0, D = 0;
base.forEach((cl, i) => {
  const b = boxes[i], p = pts[i];
  L = Math.max(L, (p.x - b.x0) * k); R = Math.max(R, (b.x1 + 1 - p.x) * k); U = Math.max(U, (p.y - b.y0) * k); D = Math.max(D, (b.y1 + 1 - p.y) * k);
  if (lay) { const q = lay[i], bb = bbox(q.cl), s = q.s * k; L = Math.max(L, (q.cx - bb.x0) * s); R = Math.max(R, (bb.x1 + 1 - q.cx) * s); U = Math.max(U, (q.cy - bb.y0) * s); D = Math.max(D, (bb.y1 + 1 - q.cy) * s); }
});
const ox = Math.ceil(L) + 2, oy = Math.ceil(U) + 2, cw = ox + Math.ceil(R) + 2, ch = oy + Math.ceil(D) + 2;
const W = cw * spec.n, out = new Uint8Array(W * ch * 4);
for (let i = 0; i < spec.n; i++) for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
  let [r, g, b, a] = sample(base[i], pts[i].x + (x - ox) / k, pts[i].y + (y - oy) / k);
  if (lay) { // the layer over it ("source over", premultiplied)
    const q = lay[i], s = q.s * k; const [r2, g2, b2, a2] = sample(q.cl, q.cx + (x - ox) / s, q.cy + (y - oy) / s);
    r = r2 + r * (1 - a2); g = g2 + g * (1 - a2); b = b2 + b * (1 - a2); a = a2 + a * (1 - a2);
  }
  const p = (y * W + i * cw + x) * 4;
  if (a > 0.002) { out[p] = Math.min(255, Math.round(r / a)); out[p + 1] = Math.min(255, Math.round(g / a)); out[p + 2] = Math.min(255, Math.round(b / a)); out[p + 3] = Math.round(a * 255); }
}
writeFileSync(`${DIR}sheets/${name}.png`, encodePng({ width: W, height: ch, data: out }));
const mf = `${DIR}sheets/manifest.json`, M = JSON.parse(readFileSync(mf, 'utf8'));
M[name] = { sprite: { image: `sheets/${name}.png`, columns: spec.n, rows: 1, count: spec.n, frameW: cw, frameH: ch, originX: ox, originY: oy, scale: +(1 / RES).toFixed(5), holds: new Array(spec.n).fill(2) }, from: spec.file, drawings: null, lantern: null, reach: null, painted: true };
writeFileSync(mf, JSON.stringify(M, null, 1) + '\n');
console.log(`${name}: ${spec.n} drawings, ${cw}x${ch}, origin ${ox},${oy}`);
