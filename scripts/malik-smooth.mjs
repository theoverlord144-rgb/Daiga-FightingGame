// Smooth timing for Malik's medium and heavy moves (owner, Nov 29: "they're coming out too jolty"):
//
//   node scripts/malik-smooth.mjs check|write
//
// The frame data never changes, and neither does the frame each move's hit (or release) drawing starts on. Inside the
// startup and the recovery the frames are shared out again so neighbouring drawings differ by at most one frame:
// the startup eases in (the first drawings a little longer), the recovery eases out (the last ones a little longer),
// instead of runs like 1-1-2-2-1-2 and a last drawing held 7 to 14 frames.
// A recovery drawing that still shows 5 frames or more gets cross-fade drawings into the next one (one game frame
// each, written into a sheet of its own, sheets/<sheet>-smooth.png), so the slow end of a move dissolves instead of
// stepping. Moves whose sheet is shared keep their own smooth sheet (sheets/<sheet>-<move>-smooth.png).
// Writes the move's sprite (image, count, holds) and a hand entry in data/snap/malik.json (its own holds, every role
// neutral) so the "snap" polish neither re-times it nor nudges it. Its source of truth is data/characters/malik/smooth.json (the move's sheet and its fitted holds
// before smoothing): run scripts/malik-smooth.mjs again after a recut or a new fit (fit first, then smooth).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';
import { editJSON } from './json-edit.mjs';

const DIR = 'data/characters/malik/';
const F = DIR + 'malik.toska.json';
const SRC = DIR + 'smooth.json';
const SNAP = 'data/snap/malik.json';
// the medium and heavy moves (normals, specials) and the hit drawings' first frame: startup - 1, or the spawn frame
const MOVES = ['5M', '5H', '2M', '2H', 'j.M', 'j.H', '5S', 'backHeavy', 'stomp', 'j.S', 'j.2H', 'spiritOrbM', 'spiritOrbH', 'spearM', 'spearH', 'airBurstM', 'rite_4'];
const FADE_FROM = 5;
// its snap entry: the same holds and every drawing 'neutral' (no re-timing, no impact or overshoot nudges)
const ROLES = (h) => h.map(() => 'neutral');
const NOTE = 'smoothed by scripts/malik-smooth.mjs: snap = its own holds, every role neutral (no re-timing or nudges)'; // a recovery drawing held this long or more dissolves into the next

const sum = (a) => a.reduce((x, y) => x + y, 0);
const text = readFileSync(F, 'utf8');
const doc = JSON.parse(text);
const src = existsSync(SRC) ? JSON.parse(readFileSync(SRC, 'utf8')) : {};

/** frames shared over k drawings, weights from w0 to w1, neighbours at most 1 apart, each at least 1 */
function ease(frames, k, w0, w1) {
  if (k <= 0) return [];
  if (k === 1) return [frames];
  const w = Array.from({ length: k }, (_, i) => w0 + ((w1 - w0) * i) / (k - 1));
  const tw = sum(w);
  const out = w.map((x) => Math.max(1, Math.floor((x / tw) * frames)));
  // hand out what is left to the drawings whose share was cut most, then even out steps bigger than one
  let left = frames - sum(out);
  const order = w.map((x, i) => [(x / tw) * frames - out[i], i]).sort((a, b) => b[0] - a[0]).map((p) => p[1]);
  for (let n = 0; left > 0; n++, left--) out[order[n % k]]++;
  for (let pass = 0; pass < 50; pass++) {
    let moved = false;
    for (let i = 0; i + 1 < k; i++) {
      if (out[i] - out[i + 1] > 1 && out[i] > 1) { out[i]--; out[i + 1]++; moved = true; }
      else if (out[i + 1] - out[i] > 1 && out[i + 1] > 1) { out[i + 1]--; out[i]++; moved = true; }
    }
    if (!moved) break;
  }
  return out;
}

const ops = [], report = [], snapAdd = {};
const sheets = {}; // image -> decoded
const load = (img) => (sheets[img] ??= decodePng(readFileSync(DIR + img)));
for (const id of MOVES) {
  const i = doc.moves.findIndex((m) => m.id === id);
  if (i < 0) { report.push(`${id}: not in the file`); continue; }
  const mv = doc.moves[i], sp = mv.sprite;
  // the source: the fitted holds on the cut sheet (kept in smooth.json the first time this runs on a move)
  const fresh = !sp.image.endsWith('-smooth.png');
  const s0 = fresh ? { image: sp.image, holds: sp.holds } : src[id];
  if (!s0) { report.push(`${id}: its sheet is a smooth one but smooth.json has no source for it: refit it first`); continue; }
  src[id] = s0;
  const H = s0.holds, T = sum(H);
  const spawnAt = (mv.timeline ?? []).find((e) => e.spawn !== undefined);
  const hitAt = !(mv.active > 0) && spawnAt ? spawnAt.at ?? spawnAt.from : mv.startup - 1; // a move with no hit of its own: its release
  const starts = []; H.reduce((t, h, n) => { starts[n] = t; return t + h; }, 0);
  const a = starts.findIndex((s) => s >= hitAt);
  const activeEnd = hitAt + Math.max(1, mv.active || 1);
  let b = a; while (b + 1 < H.length && starts[b + 1] < activeEnd) b++;
  const during = H.slice(a, b + 1);
  const before = ease(starts[a], a, 1.25, 0.8);
  const after = ease(T - starts[a] - sum(during), H.length - b - 1, 0.85, 1.25);
  const holds = [...before, ...during, ...after];
  if (sum(holds) !== T) throw new Error(`${id}: ${sum(holds)} != ${T}`);
  // cross-fades in the recovery: a drawing held FADE_FROM or more gives its last frames to fades into the next
  const plan = []; // [drawing index, weight toward the next (0 = itself), hold]
  holds.forEach((h, n) => {
    const fadeable = n > b && n + 1 < holds.length && h >= FADE_FROM;
    if (!fadeable) { plan.push([n, 0, h]); return; }
    const f = h >= 7 ? 2 : 1;
    plan.push([n, 0, h - f]);
    for (let q = 1; q <= f; q++) plan.push([n, q / (f + 1), 1]);
  });
  const fades = plan.filter((p) => p[1] > 0).length;
  report.push(`${id.padEnd(11)} ${JSON.stringify(H)} -> ${JSON.stringify(holds)}${fades ? `, ${fades} fade drawing${fades > 1 ? 's' : ''}` : ''}`);
  // the sheet: the cut drawings, then the fades; one row
  const shared = doc.moves.filter((m) => (src[m.id]?.image ?? m.sprite?.image) === s0.image).length > 1; // (counted by source, so a rerun names it the same)
  const base = s0.image.replace(/\.png$/, '');
  const out = fades ? `${base}${shared ? '-' + id.replace(/\./g, '') : ''}-smooth.png` : s0.image;
  if (fades && process.argv[2] === 'write') {
    const img = load(s0.image), fw = sp.frameW, fh = sp.frameH, cols = Math.round(img.width / fw);
    const extra = plan.filter((p) => p[1] > 0);
    const W = fw * (cols + extra.length), data = new Uint8Array(W * fh * 4);
    for (let y = 0; y < fh; y++) data.set(img.data.subarray(y * img.width * 4, (y * img.width + cols * fw) * 4), y * W * 4);
    extra.forEach(([n, t], e) => {
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
        const p = (y * img.width + n * fw + x) * 4, q = (y * img.width + (n + 1) * fw + x) * 4, o = (y * W + (cols + e) * fw + x) * 4;
        const a0 = img.data[p + 3] / 255, a1 = img.data[q + 3] / 255, al = a0 * (1 - t) + a1 * t;
        if (al <= 0) continue;
        for (let c = 0; c < 3; c++) data[o + c] = Math.round((img.data[p + c] * a0 * (1 - t) + img.data[q + c] * a1 * t) / al);
        data[o + 3] = Math.round(al * 255);
      }
    });
    writeFileSync(DIR + out, encodePng({ width: W, height: fh, data }));
  }
  // the drawing each planned frame shows: cut drawings keep their index; fade k is cell cols + k
  const cols = fades ? Math.round(load(s0.image).width / sp.frameW) : null;
  let e = 0;
  const order = plan.map(([n, t]) => (t > 0 ? cols + e++ : n));
  // the sprite plays its cells in sheet order, so a planned order out of sheet order needs timeline sprite events:
  // instead the smooth sheet is written in play order (below)
  if (fades) {
    if (process.argv[2] === 'write') {
      // rewrite the smooth sheet in play order: cell k = order[k]
      const img = decodePng(readFileSync(DIR + out)), fw = sp.frameW, fh = sp.frameH;
      const W = fw * order.length, data = new Uint8Array(W * fh * 4);
      order.forEach((c, k) => { for (let y = 0; y < fh; y++) data.set(img.data.subarray((y * img.width + c * fw) * 4, (y * img.width + (c + 1) * fw) * 4), (y * W + k * fw) * 4); });
      writeFileSync(DIR + out, encodePng({ width: W, height: fh, data }));
    }
    const ph = plan.map((p) => p[2]);
    ops.push({ op: 'set', path: ['moves', i, 'sprite', 'image'], value: out });
    ops.push({ op: 'set', path: ['moves', i, 'sprite', 'columns'], value: order.length });
    ops.push({ op: 'set', path: ['moves', i, 'sprite', 'count'], value: order.length });
    ops.push({ op: 'set', path: ['moves', i, 'sprite', 'holds'], value: ph });
    snapAdd[id] = { hand: true, holds: ph, snap: ph, roles: ROLES(ph), note: NOTE };
  } else {
    if (sp.image !== s0.image) ops.push({ op: 'set', path: ['moves', i, 'sprite', 'image'], value: s0.image });
    ops.push({ op: 'set', path: ['moves', i, 'sprite', 'holds'], value: holds });
    snapAdd[id] = { hand: true, holds, snap: holds, roles: ROLES(holds), note: NOTE };
  }
}
console.log(report.join('\n'));
if (process.argv[2] === 'write') {
  writeFileSync(F, editJSON(text, ops));
  writeFileSync(SRC, JSON.stringify(src, null, 1) + '\n');
  const snap = JSON.parse(readFileSync(SNAP, 'utf8'));
  for (const [id, v] of Object.entries(snapAdd)) snap.moves[id] = v;
  writeFileSync(SNAP, JSON.stringify(snap, null, 1) + '\n');
  console.log('written');
}
