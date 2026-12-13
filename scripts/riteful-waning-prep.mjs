// Riteful Waning (Jay's brief, Dec 12: data/characters/avner/Avner_RitefulWaning/Riteful_Waning_Brief.md and its
// riteful_waning.json, the placement data). Every body frame and effect cell is placed tick by tick from the move's
// origin (the ground under his idle hip at the start = his position in the game: the brief's idle_reference spans
// -289..191 canvas px about it, the game idle -77..53 game px). 700 canvas px = 190 game px; stored at twice that.
//
// Out (data/characters/avner/sheets/):
//   rw-body.png       his drawings, one cell per distinct (drawing, place), all on the origin; the last cell is the
//                     return drawing moved back 109 px, because the move steps him 109 px forward on its last frame
//   rw-<layer>.png    one sheet per effect layer, one cell per distinct (cell, place, scale), on the origin; the
//                     brightness is baked into the colour. Smoke is light on black too, drawn with blend 'screen'.
// It prints the sprite blocks and holds for the character file.
//   node scripts/riteful-waning-prep.mjs
import fs from 'node:fs';
import { runs, cut as cutIn, save as saveTo, sprite as spriteOf } from './place-cells.mjs';

const DIR = 'data/characters/avner/';
const SRC = DIR + 'Avner_RitefulWaning/';
const J = JSON.parse(fs.readFileSync(SRC + 'riteful_waning.json', 'utf8'));
const END = J.end_offset_x; // 109 canvas px
const cut = (rs, lit) => cutIn(SRC, rs, lit);
const save = (c, out) => saveTo(c, DIR + 'sheets/' + out);
const sprite = (c, out, extra) => spriteOf(c, 'sheets/' + out, extra);

// Layers by the brief's table; the front-foot smoke is two effects, in front of him to tick 28 and behind from 29.
const LAYERS = [
  { name: 'rwCone', out: 'rw-cone.png', dir: 'cone/', behind: true },
  { name: 'rwLance', out: 'rw-lance.png', dir: 'lance/', behind: true },
  { name: 'rwSmokeBack', out: 'rw-smoke-back.png', dir: 'smoke/', behind: true, smoke: 'back' },
  { name: 'rwSpiral', out: 'rw-spiral.png', dir: 'spiral/' },
  { name: 'rwLanceFront', out: 'rw-lance-front.png', dir: 'lance_front/' },
  { name: 'rwConeFront', out: 'rw-cone-front.png', dir: 'cone_front/' },
  { name: 'rwSmokeFront', out: 'rw-smoke-front.png', dir: 'smoke/', smoke: 'front', until: 28 },
  { name: 'rwSmokeFrontBack', out: 'rw-smoke-front-back.png', dir: 'smoke/', behind: true, smoke: 'front', from: 29 },
];

// Each tick's entries, sorted into body / layers. The two smoke clouds are told apart by scale (0.875 back foot,
// 0.6125 front foot).
const body = [], perLayer = new Map(LAYERS.map((L) => [L.name, []]));
for (const t of J.ticks) {
  for (const d of t.draw) {
    if (d.type === 'body') { if (d.file !== 'ENGINE_IDLE') body.push({ tick: t.tick, file: d.file, at: d.topleft_from_origin }); continue; }
    const dir = d.file.split('/')[1] + '/';
    const L = LAYERS.find((L) => L.dir === dir && (!L.smoke || (L.smoke === 'back') === (d.scale > 0.7)) && (L.from ?? 0) <= t.tick && t.tick <= (L.until ?? 99));
    if (!L) throw new Error(`tick ${t.tick}: no layer for ${d.file}`);
    perLayer.get(L.name).push({ tick: t.tick, file: d.file, at: d.topleft_from_origin, scale: d.scale, bright: d.brightness ?? 1 });
  }
}
// The last tick of the move: the move steps him END px forward there, so that drawing is moved back by as much.
const lastTick = J.total_move_ticks;
for (const b of body) if (b.tick === lastTick) b.at = [b.at[0] - END, b.at[1]];

// Body: holds per run, cells in order of first use (a run may come back to a cell).
{
  const rs = runs(body.map((b) => ({ ...b, scale: 1, bright: 1 })));
  const c = cut(rs, false);
  save(c, 'rw-body.png');
  console.log('body', JSON.stringify({ sprite: sprite(c, 'rw-body.png'), cells: rs.map((r) => c.keys.indexOf(r.key)), holds: rs.map((r) => r.n), first: rs.map((r) => r.start) }));
}
for (const L of LAYERS) {
  const rs = runs(perLayer.get(L.name));
  const c = cut(rs, true);
  save(c, L.out);
  const extra = L.dir === 'smoke/' ? { blend: 'screen' } : { additive: true };
  console.log(L.name, JSON.stringify({ firstTick: rs[0].start, cells: rs.map((r) => c.keys.indexOf(r.key)), holds: rs.map((r) => r.n), sprite: sprite(c, L.out, extra), behind: !!L.behind }));
}
