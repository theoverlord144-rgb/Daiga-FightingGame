// Avner's moves drawn on whole frame canvases (Jay's zips, Dec 3 on): each zip is unpacked beside his sheets into
// data/characters/avner/<zip name>/ with frames/ (RGBA canvases at the idle's scale: standing Avner 700 px = 190 game
// px, all lined up on one point) and vfx/ (cells on black, additive, placed by the brief's pivot, scale and angle).
// The frames are cut whole (no re-centring, one scale), the effect cells too, and the sprite blocks and the effect's
// `at` / `angle` are printed for the character file.
//   node scripts/avner-canvas-prep.mjs [5S|j236|jS|advent]
//
// 5S (Avner_5S/Avner_5S_Brief.md): lined up on the back heel (420, 960). The brief puts the heel on his position, but
// his game idle (idle-test) stands 61 game px further back than the brief's 00_idle on that canvas (-77..53 vs
// -16..113 from his position), so the move would jump forward on its first frame: the heel goes 61 px behind it, and
// the brief's idle then sits exactly on the game's. Crescent pivot (364, 700) at (+536, -370) from the heel, scale
// 0.66, -42 degrees.
// j236 (Avner_j236/Avner_j236_Brief.md, placement.json): lined up on the chest clasp (700, 400), which goes where his
// other air attacks (j.L, j.M, j.H, cut by avner-prep's clasp anchor) have it in their first drawing, the air idle:
// 20 game px forward, 99 up from his position. Slash flash pivot (364, 700) at canvas (450.9, 744), scale 1.121,
// +26.3 degrees.
import fs from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const K = 190 / 700; // game px per canvas px
const STORE = 2 * K; // sheets are stored at twice game size, drawn at scale 0.5

// A move: body sheets (each its own anchor: the canvas point, and the game point it goes to, px from his position)
// and effects (cells on black: the cell pivot, one for all or one per cell, goes on the canvas point `canvas`, read on
// the first body sheet's anchor).
const numbered = (n) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0')); // 01, 02, ...
const MOVES = {
  '5S': {
    src: 'Avner_5S/',
    bodies: [{ out: '5S-new.png', anchor: [420, 960], at: [-61, 0], frames: ['01_keyA_coil', '02_pushup', '03_keyB_hit', '04_keyC_top', '05_recovery'] }],
    fx: [{ name: 'crescent5S', out: 'crescent-5S.png', cells: [1, 2, 3, 4, 5, 6].map((i) => `5S_rising_crescent_${i}`), pivot: [364, 700], canvas: [420 + 536, 960 - 370], scale: 0.66, angle: -42 }],
  },
  j236: {
    src: 'Avner_j236/',
    bodies: [{ out: 'j236-slash-new.png', anchor: [700, 400], at: [20, 99], frames: ['01_windup', '02_slash', '03_follow_through', '04_recovery'] }],
    fx: [{ name: 'flashJ236', out: 'flash-j236.png', cells: [1, 2, 3, 4, 5, 6].map((i) => `j236_flash_${i}`), pivot: [364, 700], canvas: [450.9, 744], scale: 1.121, angle: 26.3 }],
  },
  // jS (Avner_jS/Avner_jS_Brief.md, Dec 4): air drawings on the clasp as j236; the landing on the back heel, placed so
  // the heel is 369 canvas px (100 game px) behind where the air clasp was (the brief's hand-off): 20 - 100 = -80.
  // Both pierce sheets sit on the dive drawing's blade tip (961, 677), each cell by its own spear-tip pivot.
  jS: {
    src: 'Avner_jS/',
    bodies: [
      { out: 'jS-dive-new.png', anchor: [700, 400], at: [20, 99], frames: ['01_windup', '02_thrust_start', '03_dive_stab', '04_dive_loop_b'] },
      { out: 'jS-land-new.png', anchor: [420, 960], at: [-80, 0], frames: ['05_landing', '06_rising'] },
    ],
    fx: [
      { name: 'pierceJS', out: 'pierce-js.png', cells: [1, 2, 3, 4, 5, 6].map((i) => `jS_pierce_burst_${i}`), pivots: [[814, 388], [817, 387], [821, 389], [818, 362], [807, 363], [805, 363]], canvas: [961, 677], scale: 1.105, angle: 40 },
      { name: 'pierceTrailJS', out: 'pierce-trail-js.png', cells: [1, 2, 3, 4].map((i) => `jS_pierce_loop_${i}`), pivots: [[1193, 396], [1190, 396], [1196, 397], [1197, 396]], canvas: [961, 677], scale: 0.78, angle: 40 },
    ],
  },
  // advent (Avner_LunarsAdvent/Avner_LunarsAdvent_Brief.md, Dec 7): Lunar's Advent, the super. His root stays on the
  // canvas point (700, 960) in the brief while the art crosses the canvas; in the game he warps 1160 canvas px (315 game
  // px) forward on drawing 04 and turns round, so drawings 04-10 are lined up on (1860, 960), the root after the dash,
  // and stored mirrored (he faces the other way then; the game mirrors them back). One sheet, every cell on one root.
  // The crescents and the explosion are drawn from the opponent's feet (effect field onOpponent) while he faces back at
  // them, so their cells are stored mirrored too; `at` and angles are in the character file (see the brief, section 4).
  advent: {
    src: 'Avner_LunarsAdvent/',
    bodies: [{ out: 'lunar-advent-new.png', anchor: [700, 960], at: [0, 0], frames: ['01_into_freeze', '02_keyA_freeze', '03_dash'],
      more: { anchor: [1860, 960], mirror: true, frames: ['04_keyB_slice1', '05_spin', '06_keyC_slice2', '07_raise', '08_keyD_judgment', '09_lower', '10_recovery'] } }],
    fx: [
      { name: 'adventCrescent', out: 'advent-crescent.png', cells: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `crescent/cres_${i}`), pivot: [338, 625], canvas: [1250, 958], scale: 1.3, angle: 0, mirror: true },
      { name: 'adventBoom', out: 'advent-boom.png', cells: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `explosion/boom_${i}`), pivot: [338, 615], canvas: [1250, 958], scale: 1.5, angle: 0, mirror: true },
    ],
  },
  // toyle (Dec 10, the restyled Toyle_Base_Movement_Brief.md, unpacked into data/characters/toyle/raw/base-movement-restyled/): idle and
  // the two shuffle walks, every canvas 2688 x 1520 with the boot soles on y 1465. One scale: the idle's top of the
  // breath (1369 canvas px) stands 185 game px (owner, Dec 10: 205 was too big). All on one anchor, the idle's middle (x 1309, its
  // body's centre of mass) on the floor, so each walk drawing keeps its place on the canvas and the walk's steps
  // (the brief's x_offsets, a timeline of one-frame `vel` steps in his file) move him like the brief says.
  // Idle is a ping-pong (1 2 3 4 5 4 3 2), stored as eight cells. Each walk ends on idle 1.
  toyle: {
    dir: 'data/characters/toyle/', src: 'raw/base-movement-restyled/', flat: true, k: 185 / 1369,
    bodies: [
      { out: 'idle-v2.png', anchor: [1309, 1465], at: [0, 0], frames: [1, 2, 3, 4, 5, 4, 3, 2].map((i) => `idle/toyle_idle_${i}`) },
      { out: 'walk-v2.png', anchor: [1309, 1465], at: [0, 0], frames: ['walk_forward/1_F1_front_steps', 'walk_forward/2_FN_slide_start', 'walk_forward/3_F2_weight_forward', 'walk_forward/4_F3_back_foot_up', 'idle/toyle_idle_1'] },
      { out: 'walk-back-v2.png', anchor: [1309, 1465], at: [0, 0], frames: ['walk_back/1_B1', 'walk_back/2_BX', 'walk_back/3_B2', 'walk_back/4_B3', 'idle/toyle_idle_1'] },
    ],
  },
  // toyle-dash (Dec 10, Toyle_Dashes_Brief.md in data/characters/toyle/raw/dashes/): same canvas, scale and anchor. The
  // forward dash's repeated shoot drawing is one cell (his steps place it); the back hop's air drawing is one cell per
  // entry, each raised by the brief's `lift`, so the hop's arc is in the drawings (the rules keep him on the ground).
  // toyle-cj (Dec 10, Toyle_Crouch_Jump_Brief.md in data/characters/toyle/raw/crouch-jump/): the crouch on the idle's
  // canvas (soles on 1465); the jump on a taller canvas (2688 x 2200, soles on 2145), same x. Crouch: the going-down
  // drawing, then the breathing loop as a ping-pong (1 2 3 4 5 4 3 2). Jump: pre-jump / landing, rise, top, fall.
  'toyle-cj': {
    dir: 'data/characters/toyle/', src: 'raw/crouch-jump/', flat: true, k: 185 / 1369,
    bodies: [
      { out: 'crouch-v2.png', anchor: [1309, 1465], at: [0, 0], frames: ['crouch/crouch_0_down', ...[1, 2, 3, 4, 5, 4, 3, 2].map((i) => `crouch/crouch_idle_${i}`)] },
      { out: 'jump-v2.png', anchor: [1309, 2145], at: [0, 0], frames: ['jump/jump_1_prejump_land', 'jump/jump_2_rise', 'jump/jump_3_top', 'jump/jump_4_fall'] },
    ],
  },
  // toyle-air (Dec 10, Toyle_AirDash_Brief.md in data/characters/toyle/raw/air-dashes/): on the jump canvas and anchor.
  'toyle-air': {
    dir: 'data/characters/toyle/', src: 'raw/air-dashes/', flat: true, k: 185 / 1369,
    bodies: [
      { out: 'airdash-v2.png', anchor: [1309, 2145], at: [0, 0], frames: ['airdash_forward/1_KeyA_burst', 'airdash_forward/2_KeyB_travel'] },
      { out: 'airdash-back-v2.png', anchor: [1309, 2145], at: [0, 0], frames: ['airdash_back/1_KeyA_pullback', 'airdash_back/2_KeyB_drift'] },
    ],
  },
  // toyle-normals (Dec 10, Toyle_Standing_Normals_Brief.md in data/characters/toyle/raw/standing-normals/): every
  // canvas shares the idle's top-left corner and floor (wider ones only reach further right), so one anchor. The
  // drawings carry a faint haze of specks: `speck` [alpha, px] clears pixels fainter than alpha that are more than px
  // from solid ink. Effects (`canvasFx`) are whole canvases on black, lined up with the body: cut on the same anchor.
  'toyle-normals': {
    dir: 'data/characters/toyle/', src: 'raw/standing-normals/', flat: true, k: 185 / 1369,
    bodies: [
      { out: '5L-v2.png', anchor: [1309, 1465], at: [0, 0], speck: [64, 10], frames: ['5L/1_chamber', '5L/2_forehand', '5L/3_backhand'] },
      { out: '5M-v2.png', anchor: [1309, 1465], at: [0, 0], speck: [64, 10], frames: ['5M/1_windup', '5M/2_release', '5M/3_full_reach', '5M/4_yank_up', '5M/5_swipe_down', '5M/6_snap_back'] },
      { out: '5H-v2.png', anchor: [1309, 1465], at: [0, 0], speck: [64, 10], frames: ['5H/1_windup', '5H/2_thrust', '5H/3_pullback', '5H/4_recovery'] },
    ],
    canvasFx: [
      { name: 'streak5M', out: 'fx-5M-streak.png', anchor: [1309, 1465], at: [0, 0], frames: [1, 2, 3, 4, 5, 6].map((i) => `fx/5M/streak_${i}`) },
      { name: 'rope5M', out: 'fx-5M-rope.png', anchor: [1309, 1465], at: [0, 0], frames: [1, 2, 3, 4, 5, 6].map((i) => `fx/5M/rope_trail_${i}`) },
      { name: 'impact5M', out: 'fx-5M-impact.png', anchor: [1309, 1465], at: [0, 0], frames: [1, 2, 3, 4, 5, 6].map((i) => `fx/5M/impact_${i}`) },
      { name: 'streak5H', out: 'fx-5H-streak.png', anchor: [1309, 1465], at: [0, 0], frames: [1, 2, 3, 4, 5, 6].map((i) => `fx/5H/streak_${i}`) },
    ],
  },
  'toyle-dash': {
    dir: 'data/characters/toyle/', src: 'raw/dashes/', flat: true, k: 185 / 1369,
    bodies: [
      { out: 'dash-v2.png', anchor: [1309, 1465], at: [0, 0], frames: ['1_KeyA_drop', '2_launch', '3_KeyB_shoot', '4_pullup', '5_KeyC_recover'].map((n) => 'dash_forward/' + n) },
      { out: 'backdash-v2.png', anchor: [1309, 1465], at: [0, 0], frames: ['1_KeyA_pushoff', ...Array(6).fill('2_KeyB_air'), '3_touchdown', '4_KeyC_land'].map((n) => 'dash_back/' + n),
        lifts: [0, 20, 35, 44, 44, 35, 20, 0, 0] },
    ],
  },
};

const read =(f) => { const im = decodePng(fs.readFileSync(f)); const ch = im.data.length / (im.width * im.height); return { ...im, ch }; };

/** Box of everything visible over a list of images (alpha, or brightness for black-ground art). */
function bounds(ims, lit) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (const { width: W, height: H, data, ch } of ims) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * ch;
    const on = lit ? data[i] + data[i + 1] + data[i + 2] > 12 : data[i + 3] > 0;
    if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return [x0, y0, x1 + 1, y1 + 1];
}

/** Downscale a crop by s with 4 x 4 supersampling, premultiplied alpha. Returns RGBA. */
function shrink(im, box, s, lit) {
  // neta (Dec 24, Neta_Brief.md in data/characters/neta/raw/first-set/): each animation on its own canvas, floor = its bottom
  // edge, the brief's origin (the ground under his idle hip) on his position. Same scale as Avner: the idle stands
  // 700 canvas px = 190 game px. stance-exit is mine: the stance's own opening drawings, played back to the idle.
  neta: {
    dir: 'data/characters/neta/', src: 'raw/first-set/', flat: true,
    bodies: [
      { out: 'idle.png', anchor: [253, 724], at: [0, 0], frames: numbered(32).map((n) => `idle/frames/${n}`) },
      { out: '5L.png', anchor: [267, 706], at: [0, 0], frames: numbered(13).map((n) => `5L/frames/${n}`) },
      { out: '5M.png', anchor: [286, 706], at: [0, 0], frames: numbered(22).map((n) => `5M/frames/${n}`) },
      { out: '5H.png', anchor: [329, 740], at: [0, 0], frames: numbered(24).map((n) => `5H/frames/${n}`) },
      { out: '4H.png', anchor: [358, 706], at: [0, 0], frames: numbered(23).map((n) => `4H/frames/${n}`) },
      { out: 'stance-enter.png', anchor: [370, 710], at: [0, 0], frames: numbered(14).map((n) => `stance_enter/frames/${n}`) },
      { out: 'stance.png', anchor: [221, 707], at: [0, 0], frames: numbered(34).map((n) => `stance_idle/frames/${n}`) },
      { out: 'stance-exit.png', anchor: [370, 710], at: [0, 0], frames: ['06', '02', '01'].map((n) => `stance_enter/frames/${n}`) },
    ],
  },
  // neta-stance (Dec 24, raw/stance-attacks/Neta_Brief.md): the stance's L / M / H (second version, no whips), 214
  // with its Daiga (ball, one bolt per button, the ground spike; each on the brief's anchor), and the dark pulse of his hits.
  'neta-stance': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [
      { out: 'stance-L.png', anchor: [292, 713], at: [0, 0], frames: numbered(28).map((n) => `stance-attacks/stance_L/frames/${n}`) },
      { out: 'stance-M.png', anchor: [296, 709], at: [0, 0], frames: numbered(22).map((n) => `stance-attacks/stance_M/frames/${n}`) },
      { out: 'stance-H.png', anchor: [318, 743], at: [0, 0], frames: numbered(27).map((n) => `stance-attacks/stance_H/frames/${n}`) },
      { out: '214.png', anchor: [401, 706], at: [0, 0], frames: numbered(21).map((n) => `214/frames/${n}`) },
      { out: '214-ball.png', anchor: [87, 95], at: [0, 0], speck: [90, 6], frames: ['214/fx/ball_01', '214/fx/ball_02'] },
      ...[['L', [96, 112]], ['M', [96, 117]], ['H', [109, 125]]].map(([k, anchor]) => ({ out: `214-bolt-${k}.png`, anchor, at: [0, 0], speck: [90, 6], frames: [`214/fx/bolt_${k}`] })),
      { out: '214-ground.png', anchor: [329, 701], at: [0, 0], speck: [90, 6], frames: ['01_splash', '02_puddle', '03_spike_rise', '04_spike_full', '05_spike_break'].map((n) => `214/fx/ground_${n}`) },
      ...[['light', 8, 163], ['medium', 9, 269], ['heavy', 12, 269]].map(([k, n, c]) => ({ out: `pulse-${k}.png`, anchor: [c, c], at: [0, 0], frames: numbered(n).map((f) => `hit-pulse/${k}/${f}`) })),
    ],
  },
  // neta-236 (Dec 24, raw/236/236.json): the throw of the hand, and the pool: forming 8, burning 24, set off 20, its anchor
  // 18 canvas px below the ground line.
  'neta-236': {
    dir: 'data/characters/neta/', src: 'raw/236/', flat: true,
    bodies: [
      { out: '236.png', anchor: [329, 740], at: [0, 0], frames: numbered(24).map((n) => `frames/${n}`) },
      { out: '236-pool.png', anchor: [489, 628], at: [0, -18 * K], columns: 8, frames: [['form', 8], ['rest', 24], ['trigger', 20]].flatMap(([d, n]) => numbered(n).map((f) => `fx/${d}/${f}`)) },
    ],
  },
  // neta-2R (Dec 24): 2R and its Daiga ball (every cell's middle is the ball), the two walks, and stance M's shot and spike
  // (cells already placed on his origin). Briefs: raw/2R/2R.json, raw/walk_*/, raw/stance-attacks/stance_M/stance_M.json.
  'neta-2R': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [
      { out: '2R.png', anchor: [321, 707], at: [0, 0], frames: numbered(22).map((n) => `2R/frames/${n}`) },
      { out: 'walk-forward.png', anchor: [234, 710], at: [0, 0], frames: numbered(12).map((n) => `walk_forward/frames/${n}`) },
      { out: 'walk-back.png', anchor: [241, 706], at: [0, 0], frames: numbered(18).map((n) => `walk_back/frames/${n}`) },
      { out: '2R-ball.png', anchor: [161, 161], at: [0, 0], centre: [322, 322], frames: [['form', 8], ['float', 12], ['warning', 5]].flatMap(([d, n]) => numbered(n).map((f) => `2R/fx/${d}/${f}`)) },
      { out: '2R-dart.png', anchor: [142, 142], at: [0, 0], frames: numbered(8).map((f) => `2R/fx/dart/${f}`) },
      { out: '2R-pop.png', anchor: [161, 161], at: [0, 0], frames: numbered(15).map((f) => `2R/fx/pop/${f}`) },
      { out: 'stance-M-shot.png', anchor: [314, 1057], at: [0, 0], columns: 6, frames: numbered(33).map((f) => `stance-attacks/stance_M/fx/shot/${f}`) },
    ],
  },
  // neta-crouch (Dec 24): his crouch (going down, the loop) and 2L / 2M / 2H (raw/<name>/<name>.json).
  'neta-crouch': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['crouch_enter', 7, [332, 706]], ['crouch_idle', 28, [287, 706]], ['2L', 13, [325, 428]], ['2M', 20, [442, 458]], ['2H', 23, [397, 463]]].map(([n, count, anchor]) => ({
      out: `${n.replace('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
  },
  // neta-stance-fx (Dec 25): stance L's pull and stance H's wave, every cell on his origin (raw/stance-attacks/stance_L|H/).
  'neta-stance-fx': {
    dir: 'data/characters/neta/', src: 'raw/stance-attacks/', flat: true,
    bodies: [['L', 25, [-213, 856]], ['H', 30, [-222, 502]]].map(([k, n, anchor]) => ({ out: `stance-${k}-shot.png`, anchor, at: [0, 0], columns: 5, frames: numbered(n).map((f) => `stance_${k}/fx/${f}`) })),
  },
  // neta-super / neta-storm (Dec 25): the Daiga storm (raw/super/super.json). The storm is stored at half the canvas size and is cut
  // smaller still (1.43 sheet px per game px, drawn at scale 0.69956): 54 cells of a 510 x 313 px picture.
  'neta-super': {
    dir: 'data/characters/neta/', src: 'raw/super/', flat: true,
    bodies: [{ out: 'super.png', anchor: [389, 740], at: [0, 0], columns: 12, frames: numbered(36).map((f) => 'frames/' + f) }],
  },
  'neta-storm': {
    dir: 'data/characters/neta/', src: 'raw/super/fx/', flat: true, k: 0.388,
    bodies: [['form', 10], ['rain_start', 8], ['rain_loop', 24], ['end', 12]].map(([n, count]) => ({ out: `storm-${n.replace('_', '-')}.png`, anchor: [16, 506.5], at: [0, 0], columns: 4, frames: numbered(count).map((f) => `${n}/${f}`) })),
  },
  // neta-air (Dec 25): j.L, j.M, j.H (his feet in the first drawing are his position) and j.H's blast (raw/<name>/<name>.json).
  'neta-air': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [
      ...[['jL', 12, [311, 480]], ['jM', 18, [314, 616]], ['jH', 21, [279, 565]]].map(([n, count, anchor]) => ({ out: `${n}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
      { out: 'fx-jH-blast.png', anchor: [322, 322], at: [0, 0], frames: numbered(20).map((f) => `jH/fx/${f}`) },
    ],
  },
  // neta-lightning (Dec 25): the second layer of his hit effect, over the pulse (raw/hit-pulse/neta_hitfx_lightning.json).
  'neta-lightning': {
    dir: 'data/characters/neta/', src: 'raw/hit-pulse/', flat: true,
    bodies: [['light', 9, 152], ['medium', 10, 255], ['heavy', 13, 267]].map(([k, n, c]) => ({ out: `lightning-${k}.png`, anchor: [c, c], at: [0, 0], frames: numbered(n).map((f) => `lightning_${k}/${f}`) })),
  },
  // neta-move (Dec 25): jump (squat, air: feet on his position, landing) and both dashes (raw/<name>/<name>.json).
  'neta-move': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['dash_forward', 16, [399, 706]], ['backdash', 19, [306, 706]], ['jump_start', 2, [266, 703]], ['jump_air', 12, [343, 918]], ['jump_land', 6, [302, 703]]].map(([n, count, anchor]) => ({
      out: `${n.replace('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
  },
  // neta-glow (Dec 24): the lightning of 214's ball, bolts and ground (whole cells on black, the same anchors as the black
  // sheets above; light, each the `over` of its sheet), and the stance's aura (raw/stance-aura/stance_fx.json).
  'neta-glow': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['circle', 30, [283, 189]], ['circle_front', 30, [283, 0]], ['balls', 24, [321, 290]]].map(([n, count, anchor]) => ({
      out: `aura-${n.replace('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `stance-aura/${n}/${f}`) })),
    canvasFx: [
      { name: 'ball', out: '214-ball-glow.png', anchor: [87, 95], at: [0, 0], frames: ['214/fx/ball_01_glow', '214/fx/ball_02_glow'] },
      ...[['L', [96, 112]], ['M', [96, 117]], ['H', [109, 125]]].map(([k, anchor]) => ({ name: 'bolt' + k, out: `214-bolt-${k}-glow.png`, anchor, at: [0, 0], frames: [`214/fx/bolt_${k}_glow`] })),
      { name: 'ground', out: '214-ground-glow.png', anchor: [329, 701], at: [0, 0], frames: ['01_splash', '02_puddle', '03_spike_rise', '04_spike_full', '05_spike_break'].map((n) => `214/fx/ground_${n}_glow`) },
    ],
  },
  const [x0, y0, x1, y1] = box ?? [0, 0, im.width, im.height];
  const w = Math.ceil((x1 - x0) * s), h = Math.ceil((y1 - y0) * s), out = new Uint8Array(w * h * 4), N = 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const sx = Math.min(x1 - 1, Math.floor(x0 + (x + (i + 0.5) / N) / s)), sy = Math.min(y1 - 1, Math.floor(y0 + (y + (j + 0.5) / N) / s));
      const k = (sy * im.width + sx) * im.ch, al = lit ? 255 : im.data[k + 3];
      r += im.data[k] * al; g += im.data[k + 1] * al; b += im.data[k + 2] * al; a += al;
    }
    const o = (y * w + x) * 4;
    // Light on black, drawn additively: plain colour, fully opaque (black adds nothing). Using the brightness as the
    // alpha too would count it twice when the game adds it (a pixel 40% bright would add 16%), so the glow went dark.
    if (lit) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = 255; continue; }
    if (a) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = a / (N * N); }
  }
  return { w, h, data: out };
}

function sheet(cells, name, dir = DIR, columns = cells.length) { // columns: fewer than the cells = several rows (a long sheet would be wider than a graphics card takes)
  const w = Math.max(...cells.map((c) => c.w)), h = Math.max(...cells.map((c) => c.h)), W = w * columns, rows = Math.ceil(cells.length / columns);
  const data = new Uint8Array(W * h * rows * 4);
  cells.forEach((c, n) => { for (let y = 0; y < c.h; y++) data.set(c.data.subarray(y * c.w * 4, (y + 1) * c.w * 4), ((y + Math.floor(n / columns) * h) * W + (n % columns) * w) * 4); });
  fs.writeFileSync(dir + 'sheets/' + name, encodePng({ width: W, height: h * rows, data }));
  return { w, h };
}

for (const id of process.argv[2] ? [process.argv[2]] : Object.keys(MOVES)) {
  const M = MOVES[id], MDIR = M.dir ?? DIR, SRC = MDIR + M.src, MK = M.k ?? K, MSTORE = 2 * MK;
  const frameFile = (f) => SRC + (M.flat ? '' : 'frames/') + f + '.png';
  // canvas point -> game px from his position (x forward, y up), on an anchor
  const gameOf = (anchor, at) => ([x, y]) => [at[0] + (x - anchor[0]) * MK, at[1] + (anchor[1] - y) * MK];
  for (const B of M.bodies) {
    // One crop for every drawing of a sheet, so each keeps its place on the canvas.
    const cache = new Map(), load = (f) => { if (!cache.has(f)) cache.set(f, read(frameFile(f))); return cache.get(f); };
    let body = B.frames.map((f, n) => (B.lifts?.[n] ? moveTo(load(f), [0, 0], [0, -B.lifts[n]]) : load(f))); // lifts: canvas px raised off the floor
    if (B.speck) body = body.map((im) => despeck(im, ...B.speck));
    if (B.more) body = body.concat(B.more.frames.map((f) => moveTo(load(f), B.more.anchor, B.anchor, B.more.mirror)));
    const bb = bounds(body, false);
    const pad = [bb[0] - 4, bb[1] - 4, bb[2] + 4, bb[3] + 4];
    const bs = sheet(body.map((im) => shrink(im, pad, MSTORE, false)), B.out, MDIR, B.columns);
    const [ox, oy] = gameOf(B.anchor, B.at)([pad[0], pad[1]]); // the crop's top-left corner, game px from his position
    const n = body.length, nc = B.columns ?? n;
    console.log(B.out, JSON.stringify({ image: 'sheets/' + B.out, columns: nc, rows: Math.ceil(n / nc), count: n, frameW: bs.w, frameH: bs.h,
      originX: Math.round(-ox * 2), originY: Math.round(oy * 2), scale: 0.5 }));
  }
  // Whole-canvas effects on black (Toyle's normals): one crop of everything lit, cut like a body, drawn additive.
  for (const C of M.canvasFx ?? []) {
    const fx = C.frames.map((f) => read(frameFile(f)));
    const bb = bounds(fx, true), pad = [bb[0] - 2, bb[1] - 2, bb[2] + 2, bb[3] + 2];
    const fs2 = sheet(fx.map((im) => shrink(crop(im, pad), null, MSTORE, true)), C.out, MDIR);
    const [ox, oy] = gameOf(C.anchor, C.at)([pad[0], pad[1]]);
    console.log(C.name, JSON.stringify({ image: 'sheets/' + C.out, columns: fx.length, rows: 1, count: fx.length, frameW: fs2.w, frameH: fs2.h,
      originX: Math.round(-ox * 2), originY: Math.round(oy * 2), scale: 0.5, additive: true }));
  }
  // Effects: stored at their drawn size, origin at the pivot; each cell is cropped about its own pivot.
  const B0 = M.bodies[0] ?? M.canvasFx[0], game = gameOf(B0.anchor, B0.at);
  for (const F of M.fx ?? []) {
    let fx = F.cells.map((f) => read(SRC + 'vfx/' + f + '.png'));
    let pv = F.pivots ?? fx.map(() => F.pivot);
    if (F.mirror) { fx = fx.map((im) => moveTo(im, [0, 0], [0, 0], true, im.width)); pv = pv.map(([x, y], n) => [fx[n].width - 1 - x, y]); }
    if (B.centre) body = body.map((im) => { // centre: cells of different sizes, each one's middle on the anchor
      const [w, h] = B.centre, data = new Uint8Array(w * h * 4), x0 = (w - im.width) >> 1, y0 = (h - im.height) >> 1;
      for (let y = 0; y < im.height; y++) data.set(im.data.subarray(y * im.width * 4, (y + 1) * im.width * 4), ((y + y0) * w + x0) * 4);
      return { ...im, width: w, height: h, data };
    });
    const rel = fx.map((im, n) => { const b = bounds([im], true); return [b[0] - pv[n][0], b[1] - pv[n][1], b[2] - pv[n][0], b[3] - pv[n][1]]; });
    const u = [Math.min(...rel.map((r) => r[0])), Math.min(...rel.map((r) => r[1])), Math.max(...rel.map((r) => r[2])), Math.max(...rel.map((r) => r[3]))];
    const s = MSTORE * F.scale;
    const fz = sheet(fx.map((im, n) => shrink(crop(im, [pv[n][0] + u[0], pv[n][1] + u[1], pv[n][0] + u[2], pv[n][1] + u[3]]), null, s, true)), F.out, MDIR);
    console.log(F.name, JSON.stringify({ at: game(F.canvas).map(Math.round), sprite: { image: 'sheets/' + F.out, columns: F.cells.length, rows: 1, count: F.cells.length,
      frameW: fz.w, frameH: fz.h, originX: Math.round(-u[0] * s), originY: Math.round(-u[1] * s), scale: 0.5, angle: F.angle, additive: true } }));
  }
}

/** A crop of an image as its own image (outside the image = black). */
function crop(im, [x0, y0, x1, y1]) {
  const w = x1 - x0, h = y1 - y0, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x0 + x, sy = y0 + y; if (sx < 0 || sy < 0 || sx >= im.width || sy >= im.height) continue;
    const k = (sy * im.width + sx) * im.ch, o = (y * w + x) * 4;
    data[o] = im.data[k]; data[o + 1] = im.data[k + 1]; data[o + 2] = im.data[k + 2]; data[o + 3] = 255;
  }
  return { width: w, height: h, data, ch: 4 };
}

/**
 * An image moved so its point `from` lands on `to` (same size, outside = see-through), mirrored about that point when
 * asked. With `w` given, a plain left-right mirror of the whole image.
 */
function moveTo(im, from, to, mirror, w) {
  const W = im.width, H = im.height, data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = w ? w - 1 - x : mirror ? from[0] - (x - to[0]) : from[0] + (x - to[0]), sy = y + from[1] - to[1];
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const k = (sy * W + sx) * im.ch, o = (y * W + x) * 4;
    data[o] = im.data[k]; data[o + 1] = im.data[k + 1]; data[o + 2] = im.data[k + 2]; data[o + 3] = im.ch === 4 ? im.data[k + 3] : 255;
  }
  return { width: W, height: H, data, ch: 4 };
}

/** Faint specks cleared: a pixel under alpha `a` with no pixel of at least `a` within `r` px becomes see-through. */
function despeck(im, a, r) {
  const W = im.width, H = im.height, solid = new Uint8Array(W * H), near = new Uint8Array(W * H), tmp = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) solid[i] = im.data[i * im.ch + 3] >= a ? 1 : 0;
  for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (solid[y * W + x]) last = x; if (x - last <= r) tmp[y * W + x] = 1; }
    last = 1e9; for (let x = W - 1; x >= 0; x--) { if (solid[y * W + x]) last = x; if (last - x <= r) tmp[y * W + x] = 1; } }
  for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (tmp[y * W + x]) last = y; if (y - last <= r) near[y * W + x] = 1; }
    last = 1e9; for (let y = H - 1; y >= 0; y--) { if (tmp[y * W + x]) last = y; if (last - y <= r) near[y * W + x] = 1; } }
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { const k = i * im.ch; if (!near[i]) continue; data.set([im.data[k], im.data[k + 1], im.data[k + 2], im.ch === 4 ? im.data[k + 3] : 255], i * 4); }
  return { width: W, height: H, data, ch: 4 };
}
