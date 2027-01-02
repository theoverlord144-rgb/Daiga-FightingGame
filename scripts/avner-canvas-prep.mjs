// Avner's moves drawn on whole frame canvases (Jay's zips, Dec 3 on): each zip is unpacked beside his sheets into
// data/characters/avner/<zip name>/ with frames/ (RGBA canvases at the idle's scale: standing Avner 700 px = 190 game
// px, all lined up on one point) and vfx/ (cells on black, additive, placed by the brief's pivot, scale and angle).
// The frames are cut whole (no re-centring, one scale), the effect cells too, and the sprite blocks and the effect's
// `at` / `angle` are printed for the character file.
//   node scripts/avner-canvas-prep.mjs [5L|5M|5H|5S|5S-dec3|j236|jS|advent]
//
// 5S-dec3 (Avner_5S/Avner_5S_Brief.md): lined up on the back heel (420, 960). The brief puts the heel on his position, but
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
import { recolour } from './augustus-palette.mjs';

const DIR = 'data/characters/avner/';
const K = 190 / 700; // game px per canvas px
const STORE = 2 * K; // sheets are stored at twice game size, drawn at scale 0.5

// A move: body sheets (each its own anchor: the canvas point, and the game point it goes to, px from his position)
// and effects (cells on black: the cell pivot, one for all or one per cell, goes on the canvas point `canvas`, read on
// the first body sheet's anchor).
const numbered = (n) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0')); // 01, 02, ...
const MOVES = {
  // 5L (Dec 23, Avner_Kling_Slash/Avner_Slash_Brief.md; a sample cut from a video): one 850 x 706 canvas, floor = its
  // bottom edge, the brief's origin x 316. Its idle_reference stands 11 game px ahead of the game's idle on that origin,
  // so the origin goes 11 px behind his position. 01 and 15 (nearly the idle) are left out to fit 5L's 19 frames.
  '5L': {
    src: 'Avner_Kling_Slash/',
    bodies: [{ out: '5L-kling.png', anchor: [316, 706], at: [-11, 0], frames: ['02_draw_back', '03_raise', '04_windup', '05_windup_lift', '06_smear', '07_cut', '08_hold_a', '09_hold_b', '10_return_a', '11_return_b', '12_return_c', '13_return_d', '14_return_e', '16_settle'] }],
  },
  // 5M, 5H, 5S (Dec 24, second pass, Avner_Kling_Normals_v2/Avner_Normals_Brief.md; the Dec 23 pass is in
  // Avner_Kling_Normals/): cut from videos like 5L, each move on its own canvas (floor = its bottom edge, the brief's
  // origin). Their idle_reference is 5L's, so the same 11 px back. 5M's 09 (a repeat of 08) is left out to fit its 33 frames.
  '5M': {
    src: 'Avner_Kling_Normals_v2/5M/',
    bodies: [{ out: '5M-kling2.png', anchor: [438, 704], at: [-11, 0], frames: numbered(18).filter((f) => f !== '09') }],
    // the second cut's arc of light: the flat sweep (slash-fx-prep.mjs) mirrored, so it ends in front of him
    mirrorSheet: { from: 'sweep-medium-flat.png', out: 'sweep-medium-flat-fwd.png', cells: 5 },
  },
  '5H': {
    src: 'Avner_Kling_Normals_v2/5H/',
    bodies: [{ out: '5H-kling2.png', anchor: [414, 963], at: [-11, 0], frames: numbered(20) }],
  },
  '5S': {
    src: 'Avner_Kling_Normals_v2/5S/',
    bodies: [{ out: '5S-kling2.png', anchor: [298, 1047], at: [-11, 0], frames: numbered(15) }],
  },
  // the 5S before it (Dec 3), kept so its sheet can be cut again
  '5S-dec3': {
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
  // neta-new (Dec 26): 5S and its Daiga column, j.S and its ring (back / front halves) and spike, the throw (grab, hit with
  // its wrap-and-blast effect, break). Anchors are each JSON's origin_in_canvas / anchor_in_cell (raw/<name>/<name>.json).
  'neta-new': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [
      ...[['5S', 21, [277, 717]], ['jS', 28, [353, 557]], ['throw_whiff', 12, [269, 706]], ['throw_hit', 26, [332, 740]], ['throw_break', 19, [468, 714]]].map(([n, count, anchor]) => ({
        out: `${n.replace('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
      // the throw's own two sheets: drawings 1-4 while the hold lasts (the lift), 5-26 after
      { out: 'throw-hit-a.png', anchor: [332, 740], at: [0, 0], frames: numbered(4).map((f) => `throw_hit/frames/${f}`) },
      { out: 'throw-hit-b.png', anchor: [332, 740], at: [0, 0], frames: numbered(26).slice(4).map((f) => `throw_hit/frames/${f}`) },
      { out: 'fx-5S.png', anchor: [-51, 865], at: [0, 0], frames: numbered(20).map((f) => `5S/fx/${f}`) },
      { out: 'fx-jS-back.png', anchor: [409, 542], at: [0, 0], frames: numbered(28).map((f) => `jS/fx/back/${f}`) },
      { out: 'fx-jS-front.png', anchor: [409, 542], at: [0, 0], frames: numbered(9).map((f) => `jS/fx/front/${f}`) },
      { out: 'fx-throw.png', anchor: [357, 265], at: [0, 0], frames: numbered(23).map((f) => `throw_hit/fx/${f}`) },
    ],
  },
  // augustus (Dec 27; second package Dec 28, raw/Augustus_Brief.md): every body sheet is cut twice, black and gold from
  // raw/<move>/frames and crimson from raw/<move>/frames_key recoloured with the crimson palette of
  // raw/augustus_palettes.json (scripts/augustus-palette.mjs); same cells, so one sprite block serves both
  // (sheets/<move>.png and <move>-crimson.png). Drawing counts and anchors are read from each move's own JSON
  // (origin_in_canvas). The three lightning effects (raw/fx) are cut on their anchor; the arc also upside down (2H).
  'augustus': {
    dir: 'data/characters/augustus/', src: 'raw/', flat: true,
    get bodies() {
      const json = (f) => JSON.parse(fs.readFileSync('data/characters/augustus/raw/' + f, 'utf8'));
      const body = ['idle', 'walk_forward', 'walk_back', 'crouch_enter', 'crouch_loop', 'crouch_exit', '5L', '5M', '5H', '5S', '2L', '2M', '2H', '5R_plant', '236_attract', '214_repel', '2R_recall', '623_groundwire', 'jump_start', 'jump_air', 'jump_land', 'jL', 'jM', 'jH', 'jS', '623_groundwire_throw', 'dash_forward', 'dash_back', 'air_dash', 'air_backdash', '214M_repel', '214H_repel', '214L_repel_rod', 'jR', 'j236_skyhook', 'j236_skyhook_throw',
        // Dec 30: hit reactions, knockdown, get-up, parry, Absolve (whole clips)
        'throw_attempt', 'absolve', 'air_hit', 'crouch_hit', 'getup', 'hit_stand_high', 'hit_stand_low', 'knockdown', 'launch', 'parry', 'tumble',
        // Jan 1: the forward knee, and two new hit states (backflip tumble, air spin: raw/Backflip_Tumble_and_6M_Brief.md)
        '6M', 'backflip_enter', 'backflip_loop', 'air_spin_enter', 'air_spin_loop'].flatMap((n) => {
        const j = json(`${n}/${n}.json`), files = j.frames.map((f) => f.file.replace(/^frames\/|\.png$/g, ''));
        return [['frames', '', null], ['frames_key', '-crimson', 'crimson']].map(([set, tag, recolour]) => ({
          out: `${n.replaceAll('_', '-')}${tag}.png`, anchor: j.origin_in_canvas, at: [0, 0], recolour, frames: files.map((f) => `${n}/${set}/${f}`),
          // Repel M / H: the travelling drawings are drawn that far above his origin (the engine supplies the height)
          ...(j.loop_drawn_lift_px ? { lifts: files.map((_, i) => (i + 1 >= j.travel_loop_frames[0] && i + 1 <= j.travel_loop_frames[1] ? -j.loop_drawn_lift_px : 0)) } : {}) }));
      });
      const fx = [['spark_crackle', 'spark-crackle.png', false], ['spark_streak', 'spark-streak.png', false], ['spark_arc', 'spark-arc.png', false], ['spark_arc', 'spark-arc-rise.png', true], ['rod_column', 'rod-column.png', false], ['rod_tether', 'rod-tether.png', false], ['repel_blast', 'repel-blast.png', false],
        // the second effect set (Dec 28): lightning (additive) and three dust sheets (normal blending)
        ['rod_ground_burst', 'rod-ground-burst.png', false], ['rod_crackle', 'rod-crackle.png', false], ['rod_shock_burst', 'rod-shock-burst.png', false], ['attract_pull', 'attract-pull.png', false], ['launch_blast', 'launch-blast.png', false], ['recall_catch', 'recall-catch.png', false], ['dust_stomp', 'dust-stomp.png', false], ['dust_impact', 'dust-impact.png', false], ['dust_skid', 'dust-skid.png', false], ['grab_clamp', 'grab-clamp.png', false], ['skyhook_sweep', 'skyhook-sweep.png', false], ['heavy_hit', 'heavy-hit.png', false], ['repel_pushoff_L', 'repel-pushoff-l.png', false], ['repel_pushoff_M', 'repel-pushoff-m.png', false], ['repel_pushoff_H', 'repel-pushoff-h.png', false],
        // Dec 29: the overclocked rod's smoke and its explosion (normal blending)
        ['rod_overclock_warning', 'rod-overclock-warning.png', false], ['rod_overclock_explosion', 'rod-overclock-explosion.png', false],
        // Dec 30: Live Guard (an Awakening): the discharge and the three body sparks
        ['guard_discharge', 'guard-discharge.png', false], ['guard_spark_arc', 'guard-spark-arc.png', false], ['guard_spark_crawl', 'guard-spark-crawl.png', false], ['guard_spark_knot', 'guard-spark-knot.png', false]].map(([n, out, flipV]) => {
        const j = json(`fx/${n}/${n}.json`);
        return { out, anchor: j.anchor_in_cell, at: [0, 0], flipV, frames: j.frames.map((f) => `fx/${n}/${f.file.replace('.png', '')}`) };
      });
      // the rod: one still picture; the key-colour one goes through the palette like his body (anchor = where it meets the ground)
      const rj = json('rod/rod.json');
      const rod = [{ out: 'rod.png', anchor: rj.anchor_in_cell, at: [0, 0], frames: ['rod/' + rj.files.frames.replace('.png', '')] },
        { out: 'rod-crimson.png', anchor: rj.anchor_in_cell, at: [0, 0], recolour: 'crimson', frames: ['rod/' + rj.files.frames_key.replace('.png', '')] }];
      // Dec 30: clips the game plays in pieces (art.block enter / loop / hit, the spin's start and loop, the parry's catch):
      // [folder, out, first drawing, last drawing], cut on the folder's own origin, in both colours
      const parts = [['block_stand', 'block-stand-enter', 1, 2], ['block_stand', 'block-stand-loop', 3, 5], ['block_stand', 'block-stand-hit', 6, 9],
        ['crouch_block', 'crouch-block-enter', 1, 1], ['crouch_block', 'crouch-block-loop', 2, 4], ['crouch_block', 'crouch-block-hit', 5, 8],
        ['air_block', 'air-block-enter', 1, 3], ['air_block', 'air-block-loop', 4, 7],
        ['throw', 'throw-a', 1, 9], ['throw', 'throw-b', 10, 31], ['spin', 'spin-start', 1, 4], ['spin', 'spin-loop', 5, 11], ['parry', 'parry-success', 5, 9]].flatMap(([n, out, a, b]) => {
        const j = json(`${n}/${n}.json`), files = j.frames.map((f) => f.file.replace(/^frames\/|\.png$/g, '')).slice(a - 1, b);
        return [['frames', '', null], ['frames_key', '-crimson', 'crimson']].map(([set, tag, recolour]) => ({ out: `${out}${tag}.png`, anchor: j.origin_in_canvas, at: [0, 0], recolour, frames: files.map((f) => `${n}/${set}/${f}`) }));
      });
      const value = [...body, ...fx, ...rod, ...parts];
      Object.defineProperty(this, 'bodies', { value });
      return value;
    },
  },
  // augustus-fx (Dec 28): only his second effect set, so new effects can be cut without re-cutting every body sheet.
  'augustus-fx': {
    dir: 'data/characters/augustus/', src: 'raw/', flat: true,
    get bodies() { return MOVES.augustus.bodies.filter((b) => ['rod-ground-burst.png', 'rod-crackle.png', 'rod-shock-burst.png', 'attract-pull.png', 'launch-blast.png', 'recall-catch.png', 'dust-stomp.png', 'dust-impact.png', 'dust-skid.png', 'grab-clamp.png', 'skyhook-sweep.png', 'heavy-hit.png', 'repel-pushoff-l.png', 'repel-pushoff-m.png', 'repel-pushoff-h.png'].includes(b.out) || b.out.startsWith('rod-overclock-')); },
  },
  // augustus-hitfx (Jay, Dec 31): three yellow impact sparks drawn on top of his strikes' hits (raw/hit_fx, brief and
  // augustus_hit_fx.json there; anchors = anchor_in_cell, the point of impact; they fan to the right).
  'augustus-hitfx': {
    dir: 'data/characters/augustus/', src: 'raw/hit_fx/', flat: true,
    bodies: [['light', 14, [73, 218]], ['medium', 18, [118, 298]], ['heavy', 22, [262, 296]]].map(([k, n, anchor]) => ({ out: `hit-spark-${k}.png`, anchor, at: [0, 0], frames: numbered(n).map((f) => `${k}/${f}`) })),
  },
  // augustus-circuit (Jay, Jan 1): his super Full Circuit (raw/full_circuit, briefs there): the body in both colours and
  // four lightning effects, each one sheet of its segments in order (start, loop, end / travel, fade), in rows.
  'augustus-circuit': {
    dir: 'data/characters/augustus/', src: 'raw/', flat: true,
    bodies: [
      ...[['frames', '', null], ['frames_key', '-crimson', 'crimson']].map(([set, tag, recolour]) => ({ out: `full-circuit${tag}.png`, anchor: [265, 724], at: [0, 0], recolour, columns: 9, frames: numbered(34).map((f) => `full_circuit/motion/super_full_circuit/${set}/${f}`) })),
      ...[['arm_crackle', 'circuit-arm', [62, 239], [['start', 6], ['loop', 10], ['end', 5]], 21], ['fist_burst', 'circuit-fist', [423, 266], [['start', 6], ['loop', 10], ['end', 6]], 6],
        ['rod_column', 'circuit-column', [540, 841], [['start', 6], ['loop', 10], ['end', 7]], 6], ['floor_surge', 'circuit-surge', [5, 134], [['travel', 7], ['fade', 6]], 1]]
        .map(([n, out, anchor, segs, columns]) => ({ out: out + '.png', anchor, at: [0, 0], columns, frames: segs.flatMap(([s, c]) => numbered(c).map((f) => `full_circuit/effects/${n}/${s}/${f}`)) })),
    ],
  },
  // augustus-new: only the newest body sheet(s), so one new move can be cut without re-cutting them all.
  'augustus-new': {
    dir: 'data/characters/augustus/', src: 'raw/', flat: true,
    get bodies() { return MOVES.augustus.bodies.filter((b) => ['6M', 'backflip-enter', 'backflip-loop', 'air-spin-enter', 'air-spin-loop'].includes(b.out.replace(/(-crimson)?\.png$/, ''))); }, // (Jan 1; before: the throw sheets and guard-*)
  },
  // neta-cashout (Dec 27): his Rite Cashout, the Daiga dome (raw/rite_cashout; body anchor = origin_in_canvas, both effect
  // layers share one cell and one anchor = his origin).
  'neta-cashout': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [
      { out: 'rite-cashout.png', anchor: [370, 714], at: [0, 0], frames: numbered(23).map((f) => `rite_cashout/frames/${f}`) },
      { out: 'fx-cashout-gather.png', anchor: [923, 905], at: [0, 0], frames: numbered(8).map((f) => `rite_cashout/fx/gather/${f}`) },
      { out: 'fx-cashout-dome.png', anchor: [923, 905], at: [0, 0], frames: numbered(14).map((f) => `rite_cashout/fx/dome/${f}`) },
    ],
  },
  // neta-block (Dec 26): his nine block clips (enter / loop / hit, standing, crouching, in the air); anchors are each
  // JSON's origin_in_canvas (raw/<name>/<name>.json).
  'neta-block': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['block_enter', 6, [243,716]], ['block_loop', 4, [214,709]], ['block_hit', 13, [433,716]], ['crouch_block_enter', 6, [366,431]], ['crouch_block_loop', 4, [269,428]], ['crouch_block_hit', 14, [410,443]], ['air_block_enter', 4, [298,489]], ['air_block_loop', 4, [279,489]], ['air_block_hit', 10, [374,489]]]
      .map(([n, count, anchor]) => ({ out: `${n.replaceAll('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
  },
  // neta-hit (Dec 26): getting hit on the ground (raw/hit_high, hit_low, crouch_hit; anchors = origin_in_canvas).
  'neta-hit': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['hit_high', 14, [358, 706]], ['hit_low', 19, [451, 716]], ['crouch_hit', 13, [520, 479]]]
      .map(([n, count, anchor]) => ({ out: `${n.replaceAll('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
  },
  // neta-airdash (Dec 26): air dash and air back dash (raw/air_dash, raw/air_backdash; anchors = origin_in_canvas).
  'neta-airdash': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['air_dash', 21, [395, 528]], ['air_backdash', 20, [306, 509]]]
      .map(([n, count, anchor]) => ({ out: `${n.replaceAll('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
  },
  // neta-sonic (Dec 26): the third hit layer, sonic rings (raw/hitfx3/hitfx/neta_hitfx_sonic.json; no heavy cells).
  'neta-sonic': {
    dir: 'data/characters/neta/', src: 'raw/hitfx3/hitfx/', flat: true,
    bodies: [['light', 11, 169], ['medium', 11, 243]].map(([k, n, c]) => ({ out: `sonic-${k}.png`, anchor: [c, c], at: [0, 0], frames: numbered(n).map((f) => `sonic_${k}/${f}`) })),
  },
  // neta-react (Dec 27): launched, falling, knockdown, get-up, crumple, spin, landing on his feet (raw/<name>; anchors = origin_in_canvas).
  'neta-react': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['launch', 8, [274, 713]], ['launch_fall', 7, [270, 730]], ['air_recover', 9, [311, 706]], ['knockdown', 11, [335, 706]], ['getup_back', 13, [295, 706]], ['crumple', 17, [304, 706]], ['spin_start', 3, [336, 706]], ['spin_loop', 8, [290, 722]]]
      .map(([n, count, anchor]) => ({ out: `${n.replaceAll('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
  },
  // neta-whirl (Jan 1): two new hit states, the backflip tumble and the air spin (raw/<name>; anchors = origin_in_canvas;
  // brief raw/Backflip_Tumble_and_6M_Brief.md).
  'neta-whirl': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['backflip_enter', 7, [285, 706]], ['backflip_loop', 9, [297, 706]], ['air_spin_enter', 6, [376, 509]], ['air_spin_loop', 11, [378, 480]]]
      .map(([n, count, anchor]) => ({ out: `${n.replaceAll('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).map((f) => `${n}/frames/${f}`) })),
  },
  // neta-parry (Dec 27): the parry attempt and the successful parry (raw/parry, raw/parry_success; anchors = origin_in_canvas).
  'neta-parry': {
    dir: 'data/characters/neta/', src: 'raw/', flat: true,
    bodies: [['parry', 19, [261, 722]], ['parry_success', 17, [261, 722]]]
      .map(([n, count, anchor]) => ({ out: `${n.replaceAll('_', '-')}.png`, anchor, at: [0, 0], frames: numbered(count).slice(n === 'parry' ? 1 : 0).map((f) => `${n}/frames/${f}`) })), // the attempt's drawing 1 (his idle) is left out: the palm is out by the catch window's first frame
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
    if (B.centre) body = body.map((im) => { // centre: cells of different sizes, each one's middle on the anchor
      const [w, h] = B.centre, data = new Uint8Array(w * h * 4), x0 = (w - im.width) >> 1, y0 = (h - im.height) >> 1;
      for (let y = 0; y < im.height; y++) data.set(im.data.subarray(y * im.width * 4, (y + 1) * im.width * 4), ((y + y0) * w + x0) * 4);
      return { ...im, width: w, height: h, data };
    });
    if (B.recolour) { // a colour made from key-colour drawings and a palette (Augustus)
      const spec = JSON.parse(fs.readFileSync(SRC + 'augustus_palettes.json', 'utf8'));
      body = body.map((im) => ({ ...im, data: recolour(Uint8Array.from(im.data), im.ch, spec, B.recolour) }));
    }
    if (B.flipV) { // upside down, about the anchor's height (an effect that rises instead of falling)
      body = body.map((im) => { const row = im.width * im.ch, data = new Uint8Array(im.data.length);
        for (let y = 0; y < im.height; y++) data.set(im.data.subarray(y * row, (y + 1) * row), (im.height - 1 - y) * row);
        return { ...im, data }; });
      B.anchor = [B.anchor[0], body[0].height - 1 - B.anchor[1]];
    }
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
  if (M.mirrorSheet) {
    const { from, out, cells } = M.mirrorSheet, im = read(MDIR + 'sheets/' + from), w = im.width / cells;
    sheet(Array.from({ length: cells }, (_, n) => { const c = moveTo(crop(im, [n * w, 0, (n + 1) * w, im.height]), [0, 0], [0, 0], true, w); return { w, h: im.height, data: c.data }; }), out, MDIR);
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
