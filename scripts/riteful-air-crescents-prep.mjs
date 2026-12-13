// Riteful Air Crescents (Jay's brief, Dec 12: data/characters/avner/Avner_RitefulAirCrescents/
// Riteful_Air_Crescents_Brief.md and riteful_air_crescents.json, the placement data).
//
// Size (owner, Dec 12: "he becomes extremely small"): the brief says its art is at the 700 px idle's scale, but it is
// drawn ART = 1.6 times smaller (measured on his face against Riteful Waning's idle_reference, which is truly 700: the
// earring, eye to earring and the moon clasp all 1.6x). So every image, offset, speed and the hip heights are scaled
// by ART here.
// The JSON places everything from his HIP. The game's hip point: the brief's air pose reference has its hip 33 canvas
// px behind and 95 below his gold chest clasp (x ART), and the game's air attacks hang the clasp 20 game px forward
// and 99 up from his position (avner-prep's clasp anchor), so the hip is HIP = (5.7, 57.7) game px from his position. Every offset is turned into canvas px from his position and cut like
// Riteful Waning's (scripts/place-cells.mjs).
//
// Out (data/characters/avner/sheets/):
//   rwc-body.png    the coil, up swipe, blade high, down slash (ticks 1-16)
//   rwc-hold.png    the hold drawing (tick 17 on)
//   rwc-<fx>.png    effects. Body-attached runs (attach body) follow him: one effect, cells placed from his position.
//                   World-attached runs are left where his hip was on tick N: one effect played on tick N (his place
//                   then), its first cell empty, so it shows from tick N + 1 as the brief has it.
//   rwc-crescent.png  the thrown crescent: cells 1-3 (flight loop) and 4-5 (fade), each centred on its own pivot
//                   (the blur ring's centre), at the brief's scale, so the game spins it about that point.
// Prints the sprite blocks and holds for the character file.
//   node scripts/riteful-air-crescents-prep.mjs
import fs from 'node:fs';
import { K, STORE, load, litBox, runs, cut as cutIn, save as saveTo, sprite as spriteOf } from './place-cells.mjs';

const DIR = 'data/characters/avner/';
const SRC = DIR + 'Avner_RitefulAirCrescents/';
const J = JSON.parse(fs.readFileSync(SRC + 'riteful_air_crescents.json', 'utf8'));
// Speed (owner, Dec 12: "a bit too fast, slow it down about 30%"): brief tick t starts on game frame
// FRAME(t) = round((t - 1) x SLOW); holds, effect start frames and the rise follow it. The crescents' flight is not slowed.
const SLOW = 1.3;
const FRAME = (t) => Math.round((t - 1) * SLOW);
const held = (r) => FRAME(r.start + r.n) - FRAME(r.start);
const ART = 1.6; // the brief's art and numbers x ART = the 700 px scale
const HIP = [20 - 33 * ART * K, 99 - 95 * ART * K]; // game px from his position (forward, up)
const FROM_HIP = [HIP[0] / K, -HIP[1] / K]; // the hip in canvas px from his position (y down)
const cut = (rs, lit) => cutIn(SRC, rs, lit);
const save = (c, out) => saveTo(c, DIR + 'sheets/' + out);
const sprite = (c, out, extra) => spriteOf(c, 'sheets/' + out, extra);
const fromPos = ([x, y]) => [x * ART + FROM_HIP[0], y * ART + FROM_HIP[1]];

// Sort every tick's entries: body; effects by folder, split where they change from following him to staying behind.
const body = [], hold = [], fx = new Map(); // fx key: `${folder}:${anchor}` (anchor 'body' or the hip tick)
for (const t of J.ticks) {
  for (const d of t.draw) {
    const at = fromPos(d.topleft_from_hip);
    if (d.type === 'body') { (d.file === J.hold_frame ? hold : body).push({ tick: t.tick, file: d.file, at, scale: ART, bright: 1 }); continue; }
    const folder = d.file.split('/')[1];
    const anchor = d.attach === 'world' ? d.hip_of_tick : 'body';
    const key = `${folder}:${anchor}`;
    if (!fx.has(key)) fx.set(key, { folder, anchor, behind: false, list: [] });
    fx.get(key).list.push({ tick: t.tick, file: d.file, at, scale: (d.scale ?? 1) * ART, bright: d.brightness ?? 1 });
  }
  // behind = listed before the body on its ticks
  const bi = t.draw.findIndex((d) => d.type === 'body');
  t.draw.forEach((d, i) => { if (d.type !== 'body' && i < bi) fx.get(`${d.file.split('/')[1]}:${d.attach === 'world' ? d.hip_of_tick : 'body'}`).behind = true; });
}
// The air burst plays twice from two hips (ticks 6 and 13): two effects already (anchor 6 and 13). A swipe that
// follows him for 3 ticks and then stays is two effects (anchor body, anchor 9 / 16).
const names = { flare: 'Flare', air_burst: 'Burst', swipe_up: 'SwipeUp', swipe_down: 'SwipeDown' };

{
  const rs = runs(body), c = cut(rs, false);
  save(c, 'rwc-body.png');
  console.log('body', JSON.stringify({ sprite: sprite(c, 'rwc-body.png', { holds: rs.map(held) }), cells: rs.map((r) => c.keys.indexOf(r.key)) }));
  const hs = runs(hold.slice(0, 1)), ch = cut(hs, false);
  save(ch, 'rwc-hold.png');
  console.log('hold', JSON.stringify({ sprite: sprite(ch, 'rwc-hold.png') }));
}
for (const F of fx.values()) {
  let list = F.list;
  // A world effect is played on its hip's tick (where he is then): an empty first cell that tick.
  if (F.anchor !== 'body') list = [{ tick: F.anchor, file: null, at: [0, 0], scale: 1, bright: 1 }, ...list];
  const rs = runs(list), c = cut(rs, true);
  const name = 'rwc' + names[F.folder] + (F.anchor === 'body' ? (F.folder === 'flare' ? '' : 'On') : F.anchor);
  const out = 'rwc-' + F.folder.replace('_', '-') + '-' + (F.anchor === 'body' ? 'on' : F.anchor) + '.png';
  save(c, out);
  console.log(name, JSON.stringify({ playTick: rs[0].start, playFrame: FRAME(rs[0].start), follow: F.anchor === 'body', behind: F.behind, cells: rs.map((r) => c.keys.indexOf(r.key)),
    holds: rs.map(held), sprite: sprite(c, out, { additive: true }) }));
}

// The crescent: every cell centred on its own pivot, one shared size (the largest reach from a pivot).
{
  const C = J.crescents, files = [...C.cells, ...C.fade_cells], s = C.scale * STORE * ART;
  const ims = files.map((f) => load(SRC + f));
  const pv = files.map((f) => C.pivot_in_cell[f.replace(/^.*\//, '').replace('.png', '')]);
  const rel = ims.map((im, n) => { const b = litBox(im, true); return [b[0] - pv[n][0], b[1] - pv[n][1], b[2] - pv[n][0], b[3] - pv[n][1]]; });
  const r = Math.ceil(Math.max(...rel.flat().map(Math.abs))); // square about the pivot, so a turn never leaves the cell
  const w = Math.ceil(2 * r * s), N = 3;
  const cells = ims.map((im, n) => {
    const data = new Uint8Array(w * w * 4);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      let R = 0, G = 0, B = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const sx = Math.floor(pv[n][0] - r + (x + (i + 0.5) / N) / s), sy = Math.floor(pv[n][1] - r + (y + (j + 0.5) / N) / s);
        if (sx < 0 || sy < 0 || sx >= im.width || sy >= im.height) continue;
        const k = (sy * im.width + sx) * im.ch; R += im.data[k]; G += im.data[k + 1]; B += im.data[k + 2];
      }
      const o = (y * w + x) * 4; data[o] = R / (N * N); data[o + 1] = G / (N * N); data[o + 2] = B / (N * N); data[o + 3] = 255;
    }
    return data;
  });
  save({ w, h: w, imgs: cells }, 'rwc-crescent.png');
  const sp = (pt) => [Math.round((pt[0] * ART * K + HIP[0]) * 10) / 10, Math.round((-pt[1] * ART * K + HIP[1]) * 10) / 10];
  console.log('crescent', JSON.stringify({ sprite: { image: 'sheets/rwc-crescent.png', columns: files.length, rows: 1, count: files.length, frameW: w, frameH: w,
    originX: w / 2, originY: w / 2, scale: 0.5, additive: true }, spawnPx: C.spawn.map((q) => [q.tick, sp(q.pivot_from_hip)]),
    speed: Math.round(C.speed_px_per_tick * ART * K * Math.cos((C.angle_deg_below_level * Math.PI) / 180) * 100) / 100,
    speedY: -Math.round(C.speed_px_per_tick * ART * K * Math.sin((C.angle_deg_below_level * Math.PI) / 180) * 100) / 100,
    radius: Math.round(105 * ART * K) }));
}
// His movement: the preview's hip heights as one-frame vertical speeds (game px a frame, up positive).
{
  let prev = 0; const v = [];
  for (const t of J.ticks) { v.push([t.tick, Math.round(-(t.hip_dy_preview - prev) * ART * K * 100) / 100]); prev = t.hip_dy_preview; }
  console.log('vy', JSON.stringify(v));
  // per game frame: each tick's rise shared over its frames
  const perFrame = [];
  for (const [t, d] of v) { const n = FRAME(t + 1) - FRAME(t); for (let i = 0; i < n; i++) perFrame.push(Math.round((d / n) * 100) / 100); }
  console.log('vyFrames', JSON.stringify(perFrame));
  console.log('frames', JSON.stringify({ length: FRAME(17), spawns: J.crescents.spawn.map((q) => FRAME(q.tick)), holdMin: FRAME(17 + J.hold_min_ticks) - FRAME(17), hang: FRAME(21) - FRAME(17) }));
}
