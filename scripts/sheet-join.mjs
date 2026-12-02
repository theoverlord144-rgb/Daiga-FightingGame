// Joins drawings from sheets already cut by avner-prep.mjs into one sheet, in order (a move that plays several drawn
// sheets back to back, such as Avner's three-part 5M). Every drawing keeps its place relative to its sheet's origin
// (his feet), so nothing shifts between parts. Reads and extends data/characters/<char>/sheets/manifest.json.
//
//   node scripts/sheet-join.mjs <char> <new name> <sheet>:<drawings> [<sheet>:<drawings> ...]
//   drawings: 1-based, comma list with ranges, e.g. 5M-new:1-10 5M2-new:2-9 5M3-new:2-10
//
// Holds are not written here: the move that uses the sheet sets its own.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const [char, name, ...parts] = process.argv.slice(2);
if (!char || !name || !parts.length) throw new Error('usage: node scripts/sheet-join.mjs <char> <new name> <sheet>:<drawings> ...');
const DIR = `data/characters/${char}/sheets/`;
const manifest = JSON.parse(readFileSync(`${DIR}manifest.json`, 'utf8'));
const list = (s) => s.split(',').flatMap((r) => { const [a, b] = r.split('-').map(Number); return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i); });

const cells = []; // { im, sp, index }
for (const p of parts) {
  const [sheet, which] = p.split(':');
  const e = manifest[sheet];
  if (!e) throw new Error(`${sheet} is not in the manifest`);
  const im = decodePng(readFileSync(`data/characters/${char}/${e.sprite.image}`));
  for (const d of list(which)) {
    if (d < 1 || d > e.sprite.count) throw new Error(`${sheet} has no drawing ${d}`);
    cells.push({ im, sp: e.sprite, index: d - 1, from: `${sheet} ${d}` });
  }
}
if (cells.some((c) => c.sp.scale !== cells[0].sp.scale)) throw new Error('the sheets are drawn at different scales');
// One cell size that holds every drawing with all origins on one point.
const left = Math.max(...cells.map((c) => c.sp.originX)), right = Math.max(...cells.map((c) => c.sp.frameW - c.sp.originX));
const up = Math.max(...cells.map((c) => c.sp.originY)), down = Math.max(...cells.map((c) => c.sp.frameH - c.sp.originY));
const fw = left + right, fh = up + down, W = fw * cells.length;
const out = Buffer.alloc(W * fh * 4);
cells.forEach((c, k) => {
  const { im, sp, index } = c;
  const cols = sp.columns, sx = (index % cols) * sp.frameW, sy = Math.floor(index / cols) * sp.frameH;
  const dx = k * fw + left - sp.originX, dy = up - sp.originY;
  for (let y = 0; y < sp.frameH; y++) out.set(im.data.subarray(((sy + y) * im.width + sx) * 4, ((sy + y) * im.width + sx + sp.frameW) * 4), ((dy + y) * W + dx) * 4);
});
writeFileSync(`${DIR}${name}.png`, encodePng({ width: W, height: fh, data: out }));
const sprite = { image: `sheets/${name}.png`, columns: cells.length, rows: 1, count: cells.length, frameW: fw, frameH: fh, originX: left, originY: up, scale: cells[0].sp.scale };
manifest[name] = { sprite, joined: cells.map((c) => c.from) };
writeFileSync(`${DIR}manifest.json`, JSON.stringify(manifest, null, 1) + '\n');
console.log(JSON.stringify(sprite));
