// Avner (the Lampbearer): turns the drawn sheets (data/characters/avner/Avner_*.png) into game-ready sheets,
// previews and a manifest.
//
//   node scripts/avner-prep.mjs                 every sheet in the table below
//   node scripts/avner-prep.mjs --only 5H,jump  just those
//   node scripts/avner-prep.mjs --analyze       print what was found in each sheet, write nothing
//   node scripts/avner-prep.mjs --char malik    another character: the table is scripts/malik-sheets.mjs (SHEETS, and
//                                               MEASURE = 'area': no lantern, so a drawing's size is read from how
//                                               much of the sheet its body covers). JPEG sheets are read through ffmpeg.
//
// For every sheet it writes:
//   data/characters/avner/sheets/<name>.png          the sheet the game draws (2 sheet px per game px)
//   data/characters/avner/previews/<name>.png        a contact sheet: every drawing, the ground line and the anchor
//   data/characters/avner/previews/<name>.gif        the drawings played with their holds (needs ffmpeg)
//   data/characters/avner/sheets/manifest.json       the "sprite" block of every sheet, the holds, and where the
//                                                    lantern is in each drawing (for effects pinned to it)
//
// Body sheets come on magenta (not perfectly flat), on white, or already transparent. The background is removed
// with a soft edge and the magenta / pink tint is taken back out of the outline pixels. Drawings are split by
// connected shapes and read in rows, left to right. Ground drawings stand on one ground line; air drawings are
// lined up on the body's centre (the middle of head and torso). Every drawing of the character is brought to one
// body size, measured by the lantern (the one thing that is in every drawing).
//
// Effect sheets are light on black, drawn additive. Whatever is outside the effect (white, or see-through with a
// black blob around each drawing) becomes pure black first; brightness then becomes opacity.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { decodePng, encodePng } from './png.mjs';

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const optv = (n) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : null);
const CHAR = optv('char') ?? 'avner';
const OTHER = CHAR === 'avner' ? null : await import(`./${CHAR}-sheets.mjs`);
const BY_AREA = OTHER?.MEASURE === 'area';
const DIR = `data/characters/${CHAR}/`;
const OUT = `${DIR}sheets/`;
const PREVIEWS = `${DIR}previews/`;
const RES = 2; // sheet px per game px
const STAND = 186; // game px: how tall he stands in his idle (the same body size as Malik)
const AIR_CENTRE = 92; // game px above the fighter's position where an air drawing's body centre sits

// name: the sheet's file name. file: the drawn sheet. n: drawings on it. rows: how many rows they are drawn in.
// ref: [drawing, game px]: a drawing whose height is known (a standing one is 186), which sets the sheet's size;
// without it the lantern's size does. fix: a last multiplier, set by eye.
// crop: [x0, y0, x1, y1] the part of the drawn sheet to read. lineFrom (a part): the drawings that stand on the ground
// (when most of the row is in the air). lines: [y per row] = each row's ground line in sheet px, when it is drawn.
// fx parts: use: [first, last] drawing.
// mode: ground | air | fx. anchor (ground): core = body centre, rear = the back foot. holds: game frames per
// drawing (also written into the character file). parts: several game sheets cut from one drawn sheet.
// bb: true = the newer sheets (owner, Nov 24, BlazBlue style): sized from their own idle (scaleRef + bb, stand = its
// height in game px). anchor upper = the centre of the top 40% of the body. measureOnly: read for its size, never cut.
// A ground part's air: [drawings] = those drawings are in the air (cut about the body; the game supplies the height).
// fx variants: [{ name, flip: 'v' | turn: true }]: the same effect stored upside down, or laid flat (a quarter turn).
// fx sheets: feather: px (a dark drawing on white: fade its pale rim away); arc: 'right' (see processEffect).
// fx sheets: anchor = centre | ground (bottom centre) | bright (the brightest point); size = game px of the
// largest drawing's longer side.
const GUARD_H = 170; // the empty-hand idle's height, game px (its median drawn height 480 x its head-size scale 0.709 / 2)
// The empty-hand set (set: 'E', one stance for the whole sheet) came out about 8% too big: his head, forehead under the
// locs to chin, is 27.5 px in the empty-hand idle against 25.4 in the lantern idle (owner, Nov 27: match the heads).
// Every such sheet's own size is multiplied by this one factor. Sheets that mix stances (sets: '...') are sized by
// their lantern drawings and keep their size; only their swapped-in last drawing (e-base) shrinks with it.
const E_FIX = 0.92;
// The new look (Nov 29): his crouch-idle height and his tucked air height in game px, read off Avner_Crouching.png
// at its own scale (sized by its standing drawing 1 = 190); the air block's tucked height by eye.
const NEW_CROUCH = 136, NEW_TUCK = 112;
// The crouch pose redrawn Nov 29 (Avner_Crouching.png drawing 5, cut at that sheet's scale: 123 px), which the newer
// crouch sheets are sized by (their crouch-pose drawing).
const CROUCH_POSE = 123;
// The upright air pose (Avner_Jump.png drawing 3, legs hanging) is 189 px; the redrawn air dashes have no standing
// drawing, so their first drawings are sized against it by eye: forward (knees bent) 176, back (legs straighter) 183.
const AIRDASH_F1 = 176, AIRDASH_B1 = 183;
// Jay's Nov 30 brief: every frame canvas is drawn at one scale, standing Avner 700 px (= 190 game px); game px per drawn
// px. CROUCH_TOE: game px from his front toe back to his position on the stand -> crouch sheet's standing drawing (TOE=1
// prints it), which the crouch sheets lined up on the toe are placed by.
const NOV30 = 190 / 700, CROUCH_TOE = 49.1;
const HIT7_PX = 0.14, KD7_PX = 0.18, LAUNCH7_PX = 0.17, SLIDE7_PX = 0.19, BOUNCE7_PX = 0.195; // the Dec 7 air hit and knockdown sheets (by eye)
// CROUCH_FIX (Jay, Nov 30: 'makes him slightly bigger'): his crouch drawings are drawn about 1 / 0.82 the size of his
// standing ones (head, clasp and shoes, by eye against the idle); they are cut at this much of the sheet's scale.
const CROUCH_FIX = 0.82;
// Jay's Dec 1 sheets: the top LABELS px hold the title bar and frame labels; DEC1_CROUCH = the crouch idle's height in
// game px since the Nov 30 size fix (crouch-idle-new drawing 1).
const LABELS = 125, DEC1_CROUCH = 108;
// Air normals redrawn Nov 29 (j.L, j.M: one canvas, lined up on the chest clasp). Their first drawing is the jump's
// air neutral (Avner_Jump.png drawing 6) and is sized to match it (AIR_NEUTRAL game px tall); CLASP_DROP = game px
// from the clasp down to where the jump's air drawings put the body centre (measured on that drawing).
// (Avner_Jump.png drawing 6: 186 px; its clasp 7 px above its body centre, which is 20 px behind the clasp.)
const AIR_NEUTRAL = 186, CLASP_DROP = 7, CLASP_BACK = 20;
// Phase 2 (Nov 29): the Lunar Stance pose's height (measured off the Light follow-up, whose drawing 8 stands 190) and
// j.236's first drawing (by eye, against the jump's tucked drawings).
const WANING_LOW = 171; // 214's low pose: the recovery's drawing 1 (the same pose as the stab's drawing 1) measures 171
const STANCE_H = 140, TWIN_H = 140; // the stance pose measured 134 / 142 / 147 off the Light / Heavy / Feint sheets' standing ends // NEW_TUCK set by eye: heads and torso matched to the idle
const AVNER_SHEETS = [
  // The older idle: only measured. It sets the size of the older sheets further down (specials, throws, hit reactions).
  // Its drawn file is gone (owner, Nov 29: the new look's idle took the name Avner_Idle.png; the old one is in git
  // history). Restore it to old/ to recut the older sheets.
  { name: 'idle-old', file: 'old/Avner_Idle.png', n: 6, scaleRef: true, measureOnly: true },
  // ---- The newer sheets (owner, Nov 24, BlazBlue style). The holds are the owner's, drawing by drawing. Most are
  // already cut out (real transparency); a few are on magenta. He stands 190 px. ----
  { name: 'idle', bb: true, scaleRef: true, stand: 190, file: 'Avner_Test_Idle.png', n: 12, rows: 3, anchor: 'upper', holds: [8, 6, 5, 5, 6, 8, 5, 5, 5, 8, 6, 6] },
  // ---- The new look (owner, Nov 29: cape and sword, no lantern). Each sheet is sized by its own first drawing, which
  // stands 190 px (never the scaleRef, so the older sheets keep their size). Cut under new names; the lantern-look
  // sheets stay on disk. No holds came with them: these are mine, fitted to the states' lengths. ----
  // Idle, redrawn again Nov 29 17:52 (8 drawings, 4 x 2, all different). No holds came with it: 5 each (40 frames,
  // about the pace of Jay's holds on the 16:39 version).
  { ref: [1, 190], bb: true, file: 'Avner_Idle.png', n: 8, rows: 2, parts: [
    { name: 'idle-test', frames: [1, 2, 3, 4, 5, 6, 7, 8], anchor: 'upper', holds: [5, 5, 5, 5, 5, 5, 5, 5] },
  ] },
  // Walks redrawn Nov 29 17:15 (8 drawings each, 4 x 2; was 10). No holds came with them: 5 each, the old pace.
  { ref: [1, 190], bb: true, file: 'Avner_Forward_Walk.png', n: 8, rows: 2, parts: [
    { name: 'walk-new', frames: [1, 2, 3, 4, 5, 6, 7, 8], anchor: 'upper', holds: [5, 5, 5, 5, 5, 5, 5, 5] },
  ] },
  { ref: [1, 190], name: 'walk-back-new', bb: true, file: 'Avner_Back_Walk.png', n: 8, rows: 2, anchor: 'upper', holds: [5, 5, 5, 5, 5, 5, 5, 5] },
  // Stand -> crouch (Jay's brief, Nov 30): Avner_Crouching.png, cells of the 530 x 706 canvas lined up on his front foot,
  // 01 = standing idle (the position: its upper body, like every standing sheet). Down: 02-09 held 2 1 1 1 1 2 3 3, then
  // the crouch loop. Up: 07 to 02, 1 frame each, then the idle. Played as art.exit (look only). Placed by the front toe
  // (the standing drawing's own distance), shrunk toward CROUCH_FIX as he sinks (low), recoloured to the idle's colours.
  { ref: [1, 190], px: NOV30, toe: CROUCH_TOE, low: CROUCH_FIX, colour: 'crouch', bb: true, file: 'Avner_Crouching.png', n: 10, rows: 2, canvas: [530, 706], parts: [
    { name: 'crouch-new', frames: [2, 3, 4, 5, 6, 7, 8, 9], anchor: 'canvas', holds: [2, 1, 1, 1, 1, 2, 3, 3] },
    { name: 'crouch-up-new', frames: [7, 6, 5, 4, 3, 2], anchor: 'canvas', holds: [1, 1, 1, 1, 1, 1] },
  ] },
  // Jump (redrawn Nov 29 17:18, 8 drawings, 4 x 2; was 10): 2 the squat, 3-6 in the air (picked by vertical speed),
  // 7-8 the landing.
  { ref: [1, 190], bb: true, file: 'Avner_Jump.png', n: 8, rows: 2, parts: [
    { name: 'jumpsquat-new', frames: [2], anchor: 'upper', lineFrom: [1, 2], holds: [3] },
    { name: 'jump-new', frames: [3, 4, 5, 6], mode: 'air', holds: [5, 5, 5, 5] },
    { name: 'land-new', frames: [7, 8], anchor: 'upper', lineFrom: [7, 8], holds: [4, 4] },
  ] },
  // Air normals redrawn Nov 29 (~20:15): one canvas, lined up on the chest clasp (Jay: do not re-centre or re-scale),
  // drawing 1 = air neutral, sized to the jump's. j.M (Jay's spec): 2 anticipation 2, 3 coil 5, 4 rising smear 1 (the
  // first active frame, 8), 5 blade high 15 (3 active, 12 recovery); 6 = 1, unused. j.L (no spec; fitted to j.L's
  // 5 / 3 / 10): 2 coil 4, 3 thrust 2 (hit), 4 thrust 1, 5 follow-through 5, 6 recovering 5; 1 and 7 (neutral) unused.
  { ref: [1, AIR_NEUTRAL], bb: true, file: 'Avner_Air_Medium.png', n: 6, rows: 2, cells: [625, 714], parts: [
    { name: 'jM-new', frames: [2, 3, 4, 5], mode: 'air', anchor: 'clasp', holds: [2, 5, 1, 15] },
  ] },
  { ref: [1, AIR_NEUTRAL], bb: true, file: 'Avner_Air_Light.png', n: 7, rows: 2, parts: [
    { name: 'jL-new', frames: [2, 3, 4, 5, 6], mode: 'air', anchor: 'clasp', holds: [4, 2, 1, 5, 5] },
  ] },
  // j.H rising slash (Jay's brief, Nov 30; replaces the Nov 29 version): Avner_air_Heavy.png, 6 cells of the brief's
  // 599 x 788 canvas, lined up on the clasp (drawing 1, air idle, hangs from its clasp; the rest keep their place).
  // 02 windup 9, 03 slash 5 (active), 04 follow-through 7, 05 return 6; 01 / 06 air idle unused. The windup is held 8:
  // the brief's startup 9 counts the first active frame (as 214's).
  { ref: [1, AIR_NEUTRAL], px: NOV30, bb: true, file: 'Avner_air_Heavy.png', n: 6, rows: 2, canvas: [599, 788], parts: [
    { name: 'jH-new', frames: [2, 3, 4, 5], mode: 'air', anchor: 'canvas', holds: [8, 5, 7, 6] },
  ] },
  // Dashes: drawings off the ground keep their drawn height (lineFrom = the drawings standing on it).
  // Dashes redrawn Nov 29 17:20 / 17:24 (6 drawings each, 3 x 2; were 10), fitted to the unchanged lengths (dash 12 +
  // stop 3, back dash 14 + stop 6). Forward: 2-4 the lunge, 5-6 the stop. Back: 2 the push, 3-4 in the air, 5-6 the stop.
  { ref: [1, 190], bb: true, file: 'Avner_Forward_Dash.png', n: 6, rows: 2, parts: [
    { name: 'dash-new', frames: [2, 3, 4], anchor: 'upper', lineFrom: [1, 2, 3, 4, 5, 6], holds: [4, 4, 4] },
    { name: 'dash-stop-new', frames: [5, 6], anchor: 'upper', lineFrom: [5, 6], holds: [3, 3] }, // 6's feet are drawn lower than the lunges'
  ] },
  { ref: [1, 190], bb: true, file: 'Avner_Back_Dash.png', n: 6, rows: 2, parts: [
    { name: 'backdash-new', frames: [2, 3, 4], anchor: 'upper', lineFrom: [1, 2, 5, 6], holds: [4, 5, 5] },
    { name: 'backdash-stop-new', frames: [5, 6], anchor: 'upper', lineFrom: [1, 2, 5, 6], holds: [3, 3] },
  ] },
  // Standing hit (light and medium; the engine has one standing reaction), redrawn Nov 29 17:34 as 4 drawings in a
  // row (drawn larger than the idle; sized by drawing 4, the stance): 1-2 the recoil, 2 held while stunned; 3-4 the
  // recovery, played as the exit once he can act. The heavy sheet is not cut (no per-strength reaction yet).
  { ref: [4, 190], bb: true, file: 'Avner_HitReaction_Light_And_Medium.png', n: 4, rows: 1, parts: [
    { name: 'hit-stand-new', frames: [1, 2], anchor: 'upper', lineFrom: [1, 2, 3, 4], holds: [4, 1] },
    { name: 'hit-recover-new', frames: [3, 4], anchor: 'upper', lineFrom: [1, 2, 3, 4], holds: [3, 3] },
  ] },
  // Crouch loop (10 drawings). Same canvas as Avner_Crouching.png, so cut at that sheet's scale, given here as drawing
  // 1's height (NEW_CROUCH game px). Every new sheet whose first drawing is this crouch is sized by it too.
  // Redrawn Nov 29 17:33 (8 drawings, 4 x 2): the crouch itself, looped. Its drawing 1 is the pose of
  // Avner_Crouching.png's drawing 5, which comes out 123 px tall at that sheet's scale.
  // Redrawn again Nov 30 (Jay's brief): 10 cells of the 510 x 518 canvas on his front foot; loop 01-09 (10 = 01). Placed
  // by the front toe at the stand -> crouch sheet's distance (CROUCH_TOE), so going down meets the loop.
  { ref: [1, CROUCH_POSE], px: NOV30, toe: CROUCH_TOE, scales: Array(10).fill(CROUCH_FIX), colour: 'crouch', bb: true, file: 'Avner_Crouching_Idle.png', n: 10, rows: 2, canvas: [510, 518], parts: [
    { name: 'crouch-idle-new', frames: [1, 2, 3, 4, 5, 6, 7, 8, 9], anchor: 'canvas', holds: [6, 6, 6, 8, 8, 6, 6, 8, 6] },
  ] },
  // Attacks: each sheet's drawing 5 is the hit, held for the move's active frames; holds fit the unchanged frame data.
  // 5M is a three-hit string (owner, Nov 29): Part1 = 5M, Part2 (drawings 1-9; 10 dropped) = 5M2, Part3 = 5M3.
  { ref: [1, 190], name: '5M-new', bb: true, file: 'Avner_Medium_Part1.png', n: 10, rows: 2, anchor: 'upper', holds: [1, 2, 2, 2, 3, 3, 3, 3, 3, 2] },
  { ref: [1, 190], bb: true, file: 'Avner_Medium_Part2.png', n: 10, rows: 2, parts: [
    { name: '5M2-new', frames: [1, 2, 3, 4, 5, 6, 7, 8, 9], anchor: 'upper', holds: [2, 2, 2, 2, 3, 4, 4, 4, 4] },
  ] },
  { ref: [1, 190], name: '5M3-new', bb: true, file: 'Avner_Medium_Part3.png', n: 10, rows: 2, anchor: 'upper', holds: [2, 3, 3, 3, 4, 4, 4, 4, 5, 5] },
  // 5M spin sweep (Jay's brief, Nov 30; replaces the two-hit 5M): Avner_Medium.png, 8 cells of the 790 x 710 canvas
  // lined up on his front foot (01 idle sets the position). As Jay's animation.gif.mp4 plays it: 02 turn away 4, 03 spin
  // 6, then 05 (arm out behind) under the sweep effect for the 4 active frames + 8, 06 follow-through 6, 07 return 6;
  // 04 (the drawn smear) is not played, the effect replaces it. 03 held 5: the brief's startup 10 counts the first
  // active frame.
  { ref: [1, 190], px: NOV30, bb: true, file: 'Avner_Medium.png', n: 8, rows: 2, canvas: [790, 710], parts: [
    { name: '5M-spin-new', frames: [2, 3, 5, 6, 7], anchor: 'canvas', holds: [4, 5, 12, 6, 6] },
  ] },
  // 4H Crescent Withdraw: 3-4 are off the ground (the spin) and keep their drawn height.
  { ref: [1, 190], bb: true, file: 'Avner_Back_Heavy.png', n: 10, rows: 2, parts: [
    { name: '4H-new', frames: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], anchor: 'upper', lineFrom: [1, 2, 5, 6, 7, 8, 9, 10], holds: [2, 3, 3, 3, 4, 4, 4, 4, 4, 4] },
  ] },
  // 5H, redrawn (Jay, Nov 29 19:32; 8 drawings 4 x 2 on magenta): stance, ready, wind-up (blade raised), the downward
  // slash with its smear = the hit, the thrust out, deep follow-through (cape flaring), recovering, stance. No spec:
  // fitted to the move's timing (44 frames): ready 6 + wind-up 9 = startup 15, slash 3 + thrust 2 = active 5,
  // follow-through 10 + recovering 8 + stance 6 = recovery 24. Anchored by his back foot, like 5L and 5M.
  { ref: [1, 190], bb: true, file: 'Avner_Heavy.png', n: 8, rows: 2, cells: [1143, 758], parts: [
    { name: '5H-new', frames: [2, 3, 4, 5, 6, 7, 8], anchor: 'backFoot', lineFrom: [1, 2, 3, 4, 5, 6, 7, 8], holds: [6, 9, 3, 2, 10, 8, 6] },
  ] },
  // 6M Waning Hop: 3-4 are off the ground and keep their drawn height.
  { ref: [1, 190], bb: true, file: 'Avner_Forward_Medium.png', n: 10, rows: 2, parts: [
    { name: 'waning-hop-new', frames: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], anchor: 'upper', lineFrom: [1, 2, 5, 6, 7, 8, 9, 10], holds: [4, 5, 6, 6, 3, 4, 3, 3, 3, 3] },
  ] },
  // 6L (ForwardLight, the rising anti-air swipe): drawing 5 is the hit. Also drawn for 5L until 5L has its own art.
  { ref: [1, 190], name: '6L-new', bb: true, file: 'Avner_ForwardLight.png', n: 10, rows: 2, anchor: 'upper', holds: [2, 2, 2, 2, 4, 4, 4, 4, 3, 3] },
  // 5L, the diagonal stab (Jay's spec v2, Nov 29 18:10; 8 drawings on flat grey: stance, frame_02 pull-in,
  // frame_03 chamber, frame_04 overshoot + smear, frame_05 hit, frame_06 follow-through, frame_02 again, stance).
  // Plays 02 2, 03 4, 04 1, 05 2, 06 6, 02 4 (drawing 2 reused, as Jay asked); anchored by his back foot.
  // 02, 03 and 05 will be redrawn later on the same layout: re-run --only 5L-new.
  { ref: [1, 190], bb: true, file: 'Avner_Light.png', n: 8, rows: 1, cells: [375, 327], parts: [
    { name: '5L-new', frames: [2, 3, 4, 5, 6, 2], anchor: 'backFoot', lineFrom: [1, 2, 3, 4, 5, 6, 7, 8], holds: [2, 4, 1, 2, 6, 4] },
  ] },
  // The Rite (owner's Moon kit, Nov 29): 2-5 trace the circle, 7 the palm out as the Moon appears, 8-9 settle. One
  // sheet for all four directions; each Rite move sets its own holds (the Moon appears at a different frame).
  { ref: [1, 190], name: 'rite-new', bb: true, file: 'Avner_Rite_Neutral.png', n: 9, rows: 3, perRow: [4, 4, 1], anchor: 'upper', holds: [2, 3, 3, 3, 4, 4, 8, 5, 5] },
  // ---- Phase 2 specials (owner's Moon kit brief, Nov 29). No holds came with them: mine, fitted to the brief's frame
  // data (the moves set their own). Every stance sheet is sized by its stance drawing (STANCE_H), so the Lunar Stance
  // pose is one size in all of them. j.236 is sized like a tucked jump.
  // 214 Waning (Nov 29, Jay's redraw in three sheets: entry, stab, recovery). Cut apart, then joined into 214-new by
  // node scripts/sheet-join.mjs avner 214-new 214a-new:1-3 214b-new:1-6 214c-new:1-6. Entry and recovery are sized by
  // their standing drawings; the stab by its first drawing, the same low pose that starts the recovery (WANING_LOW).
  { ref: [1, 190], name: '214a-new', bb: true, file: 'Avner_SpecialMove_WanningEntry.png', n: 3, rows: 1, anchor: 'upper', holds: [2, 2, 2] },
  { ref: [1, WANING_LOW], name: '214b-new', bb: true, file: 'Avner_SpecialMove_WanningStab.png', n: 6, rows: 2, anchor: 'upper', holds: [2, 2, 2, 1, 2, 2] },
  { ref: [6, 190], name: '214c-new', bb: true, file: 'Avner_SpecialMove_WanningRecovery.png', n: 6, rows: 2, anchor: 'upper', holds: [2, 2, 2, 2, 2, 2] },
  // 214 Waning, the no-look back-stab (Jay's final brief, Nov 29 ~22:35; replaces 214-new above in the moves):
  // Avner_SpecialMove_Wanning.png, 10 drawings 5 x 2 on magenta, each cell the brief's 899 x 710 frame canvas (its
  // blade tip, drawing 5, is at canvas (801, 268) as the brief says). Cut on the canvas, no re-centring; 02-09 used
  // (01 and 10 are the idle). Holds are L's; M and H hold drawing 03 longer (set in their moves).
  { ref: [1, 190], px: NOV30, bb: true, file: 'Avner_SpecialMove_Wanning.png', n: 10, rows: 2, canvas: [899, 710], parts: [
    { name: 'waning-new', frames: [2, 3, 4, 5, 6, 7, 8, 9], anchor: 'canvas', holds: [3, 3, 3, 3, 4, 3, 3, 4] },
  ] },
  { ref: [1, STANCE_H], bb: true, file: 'Avner_SpecialMove_LunarStance_Light.png', n: 8, rows: 2, parts: [
    { name: '236L-new', frames: [2, 3, 4, 5, 6, 7, 8], anchor: 'upper', holds: [4, 3, 3, 3, 3, 3, 3] },
  ] },
  { ref: [9, STANCE_H], bb: true, file: 'Avner_SpecialMove_LunarStance.png', n: 9, rows: 3, perRow: [4, 4, 1], parts: [
    { name: '236-new', frames: [1, 2, 3, 4, 5, 6, 7, 8, 9], anchor: 'upper', lineFrom: [1, 3, 5, 6, 7, 8, 9], holds: [4, 6, 2, 3, 3, 2, 4, 4, 1] },
    { name: '236-stance-new', frames: [9], anchor: 'upper', lineFrom: [1, 3, 5, 6, 7, 8, 9], holds: [40] },
  ] },
  { ref: [1, STANCE_H], bb: true, file: 'Avner_SpecialMove_LunarStance_Medium.png', n: 6, rows: 2, parts: [
    { name: '236M-new', frames: [2, 3, 4, 5, 6], anchor: 'upper', lineFrom: [1, 2, 3], air: [4, 5, 6], holds: [9, 2, 3, 5, 6] },
  ] },
  { ref: [1, STANCE_H], bb: true, file: 'Avner_SpecialMove_LunarStance_Heavy.png', n: 8, rows: 2, parts: [
    { name: '236H-new', frames: [2, 3, 4, 5, 6, 7, 8], anchor: 'upper', holds: [7, 7, 9, 3, 5, 5, 6] },
  ] },
  { ref: [1, STANCE_H], bb: true, file: 'Avner_SpecialMove_LunarStance_Feint.png', n: 4, rows: 1, parts: [
    { name: '236-feint-new', frames: [2, 3, 4], anchor: 'upper', holds: [3, 3, 4] },
  ] },
  { ref: [1, TWIN_H], name: 'j236-new', bb: true, file: 'Avner_SpecialMove_Aircrescent.png', n: 7, rows: 2, perRow: [4, 3], mode: 'air', holds: [3, 5, 4, 3, 4, 5, 6] },
  // 2L low kick (Jay's brief, Nov 30): Avner_Crouching_Light.png, 5 cells of the 715 x 533 canvas lined up on his back
  // knee, 01 = crouch idle, placed by its front toe like the crouch loop. 02 chamber 4, 03 kick 3 (active), 04 chamber
  // 6; 02 held 3 (the brief's startup 4 counts the first active frame).
  { ref: [1, CROUCH_POSE], px: NOV30, toe: CROUCH_TOE, scales: Array(5).fill(CROUCH_FIX), colour: 'crouch', bb: true, file: 'Avner_Crouching_Light.png', n: 5, rows: 1, canvas: [715, 533], parts: [
    { name: '2L-kick-new', frames: [2, 3, 4], anchor: 'canvas', holds: [3, 3, 6] },
  ] },
  // Jay's Dec 1 brief: one labelled sheet per move on magenta (title bar and frame labels cropped off, LABELS), his
  // face one size through each; sized by drawing 1 = the crouch idle's pose (108 game px) or the standing idle (190).
  // The first and last drawings are the idle the move starts and ends in (not played: the game is already there).
  // 2M / 2H: drawn in the crouch idle sheet's own colours (2M's drawing 1 is that sheet's drawing 1, pixel for pixel),
  // so they take its colour fix (colour: 'crouch').
  // shift (game px per drawing of the sheet, its idle drawing 1 included; by eye: the brief's placement.json files never arrived): the planted foot held where the move
  // starts. 2M, Rites 1 and 2: the front toe at the crouch idle's (49) / standing idle's (52). 2H: the windup's front
  // toe at the crouch idle's, then his supporting (left) foot held. Rite 3: the pivot foot's centre held at the coil's.
  { ref: [1, DEC1_CROUCH], bb: true, file: 'Avner_Crouching_Medium.png', colour: 'crouch', n: 5, labels: LABELS, anchor: 'upper', parts: [{ name: '2M-dec1', frames: [2, 3, 4], holds: [12, 3, 18], shift: [0, 9, 4, -11] }] },
  { ref: [1, DEC1_CROUCH], bb: true, file: 'Avner_Crouching_Heavy.png', colour: 'crouch', n: 5, labels: LABELS, anchor: 'upper', parts: [{ name: '2H-dec1', frames: [2, 3, 4], holds: [12, 20, 8], shift: [0, 26, 4, 1] }] },
  // 236 Crescent Throw (an underhand throw; the sheet came with no holds: chosen, the release at drawing 4's start).
  { ref: [1, 190], bb: true, file: 'Avner_SpecialMove_CrescentThrow.png', n: 7, labels: LABELS, anchor: 'upper', parts: [{ name: 'crescent-throw', frames: [2, 3, 4, 5, 6], holds: [6, 5, 3, 10, 9] }], shift: [0, -3, -30, -10, 0, 10] }, // front toe at the idle's 52 // front toe at the idle's 52
  { ref: [1, 190], bb: true, file: 'Avner_Rite_RisingCrescent.png', n: 8, labels: LABELS, anchor: 'upper', shift: [0, 8, 8, 8, 8, 8, 5], parts: [{ name: 'rite1-charge', frames: [2], holds: [8] }, { name: 'rite1-go', frames: [3, 4, 5, 6], air: [3, 4, 5, 6], holds: [4, 3, 8, 12] }, { name: 'rite1-land', frames: [7], holds: [8] }] },
  { ref: [1, 190], bb: true, file: 'Avner_Rite_HalfMoon.png', n: 8, labels: LABELS, anchor: 'upper', shift: [0, -31, -28, -41, -38, -26, 4], parts: [{ name: 'rite2-charge', frames: [2, 3], holds: [4, 6] }, { name: 'rite2-wind', frames: [3], holds: [9] }, { name: 'rite2-go', frames: [4, 5, 6, 7], holds: [3, 8, 10, 6] }] },
  { ref: [1, 190], bb: true, file: 'Avner_Rite_Fullmoon.png', n: 9, labels: LABELS, anchor: 'upper', shift: [0, -2, 0, 42, 37, 41, -28, 27], parts: [{ name: 'rite3-charge', frames: [2, 3], holds: [5, 10] }, { name: 'rite3-coil', frames: [3], holds: [8] }, { name: 'rite3-go', frames: [4, 5, 6, 7, 8], holds: [3, 2, 2, 16, 10] }] },
  // Blocks: drawing 4 the impact, 5 the guard (held through blockstun; also art.guard), 7-8 lowering it (art.exit).
  { ref: [1, 190], bb: true, file: 'Avner_Block_Standing.png', n: 10, rows: 2, parts: [
    { name: 'block-stand-new', frames: [4, 5, 7, 8], anchor: 'upper', lineFrom: [1, 2, 9, 10], holds: [60] },
  ] },
  { ref: [10, NEW_CROUCH], bb: true, file: 'Avner_Block_Crouching.png', n: 10, rows: 2, parts: [
    { name: 'block-crouch-new', frames: [4, 5, 7, 8], anchor: 'upper', lineFrom: [1, 2, 9, 10], holds: [60] },
  ] },
  // Air block: no standing drawing; sized by its tucked first drawing (NEW_TUCK game px, set by eye).
  { ref: [1, NEW_TUCK], bb: true, file: 'Avner_Block_Air.png', n: 10, rows: 2, parts: [
    { name: 'block-air-new', frames: [4, 5, 7, 8], mode: 'air', holds: [60] },
  ] },
  // Heavy standing hit (Nov 29 17:34, 6 drawings, 3 x 2; sized by drawing 6, the stance): 1 knocked off his feet
  // (keeps its drawn height), 2-3 the stagger, 3 held while stunned; 4-6 the recovery (art.exit).
  { ref: [6, 190], bb: true, file: 'Avner_HitReaction_Heavy.png', n: 6, rows: 2, parts: [
    { name: 'hit-heavy-new', frames: [1, 2, 3], anchor: 'upper', lineFrom: [2, 3, 4, 5, 6], holds: [3, 3, 1] },
    { name: 'hit-heavy-recover-new', frames: [4, 5, 6], anchor: 'upper', lineFrom: [2, 3, 4, 5, 6], holds: [3, 3, 3] },
  ] },
  // Crouching hit, redrawn Nov 29 17:34 (4 drawings in a row; sized by drawing 4, the crouch pose): 1-2 the recoil,
  // 2 held while stunned; 3-4 the recovery (art.exit into the crouch).
  { ref: [4, CROUCH_POSE], bb: true, file: 'Avner_HitReaction_Crouching.png', n: 4, rows: 1, parts: [
    { name: 'hit-crouch-new', frames: [1, 2], anchor: 'upper', lineFrom: [1, 2, 3, 4], holds: [4, 1] },
    { name: 'hit-crouch-recover-new', frames: [3, 4], anchor: 'upper', lineFrom: [1, 2, 3, 4], holds: [3, 3] },
  ] },
  // Air dashes, redrawn Nov 29 17:35 (5 drawings in a row each). Forward: 1 the start, 2 the wind-up, 3-4 the dash
  // (looped), 5 its end (art.exit). Back: 1 the start, 2-4 the cape swirl, 5 its end (art.exit).
  { ref: [1, AIRDASH_F1], name: 'airdash-new', bb: true, file: 'Avner_Forward_AirDash.png', n: 5, rows: 1, mode: 'air', holds: [2, 3, 3, 3, 4] },
  { ref: [1, AIRDASH_B1], name: 'airdash-back-new', bb: true, file: 'Avner_Back_Airdash.png', n: 5, rows: 1, mode: 'air', holds: [2, 3, 4, 3, 3] },
  // Launched and in the air: 2-3 the air hit, 4-5-6 looped as the tumble (7-10 turn him upside down: not used).
  { ref: [1, 190], bb: true, file: 'Avner_HitReaction_Launch_And_Air.png', n: 10, rows: 2, parts: [
    { name: 'tumble-new', frames: [4, 5, 6, 5], mode: 'air', holds: [6, 6, 6, 6] },
  ] },
  // Redrawn Dec 7 (Jay): the air hit (1 the hit, 2 falling) and the knockdown (1 landing, legs up; 2 lying flat,
  // also the KO), two drawings each on magenta, no standing drawing to size them by: HIT7_PX game px per drawn px, set
  // by eye (his head matched to the earlier air hit's); the knockdown is drawn smaller on its sheet (his head about
  // 3/4 the air hit's), so KD7_PX matches the heads (Jay: "he gets very small while he is on the ground"). Facing (Jay:
  // every drawing faces the opponent): his locs always hang behind his head, so the side they are on says which way
  // he looks. Air hit drawing 2 and knockdown drawing 1 look the other way from the rest: those are stored mirrored.
  // Launched (hitLaunch), Slide and Ground bounce (hitBounce) came after, all already facing the opponent; each
  // sized by its head against the knockdown's.
  { px: HIT7_PX, bb: true, file: 'Avner_HitReaction_Air.png', n: 2, rows: 1, parts: [
    { name: 'hit-air-new', frames: [1, 2], mode: 'air', holds: [5, 1], mirror: [2] },
  ] },
  { px: KD7_PX, bb: true, file: 'Avner_KnockedDown.png', n: 2, rows: 1, parts: [
    { name: 'knockdown-new', frames: [1, 2], anchor: 'upper', holds: [13, 27], mirror: [1], sink: [12, 18] },
  ] },
  { px: LAUNCH7_PX, bb: true, file: 'Avner_HitReaction_Launched.png', n: 3, rows: 1, parts: [
    { name: 'hit-launch-new', frames: [1, 2, 3], mode: 'air', holds: [4, 6, 1] },
  ] },
  { px: SLIDE7_PX, bb: true, file: 'Avner_HitReaction_Slide.png', n: 2, rows: 1, parts: [
    { name: 'slide-new', frames: [1, 2], anchor: 'upper', holds: [12, 1], sink: [10, 12] },
  ] },
  // Ground bounce: 1 slammed down (unused: the fall into the bounce is the move's own air hit), 2 hitting the floor,
  // 3 bouncing up. See-through, with a soft glow round him (drawn as it is).
  { px: BOUNCE7_PX, bb: true, file: 'Avner_HitReaction_Groundbounce.png', n: 3, rows: 1, parts: [
    { name: 'hit-bounce-new', frames: [2, 3], anchor: 'upper', lineFrom: [2], air: [3], holds: [5, 1] }, // 2 on the floor, 3 in the air
  ] },
  // Parry (Jay, Dec 7): 5 drawings on one 700 x 495 canvas on flat grey: 1 the idle (sizes and places the sheet, not
  // played), 2 the guard ready, 3 the blade up (the catch), 4 the deflecting swing, 5 recovering. The parry (2 frames up
  // + a 6-frame window + stuck after a miss = 27) holds 2 through the window, then 5; a catch (parry_success, 8 free
  // frames) plays 3, 4, 5.
  // Drawings 2-5 are drawn about 0.87 the size of the idle (belt-to-shoe, head and body measured against it): scaled up.
  { ref: [1, 190], bb: true, file: 'Avner_Parry.png', n: 5, rows: 1, canvas: [700, 495], scales: [1, 1.15, 1.15, 1.15, 1.15], parts: [
    { name: 'parry-new', frames: [2, 5], anchor: 'canvas', holds: [8, 19] },
    { name: 'parry-catch-new', frames: [3, 4, 5], anchor: 'canvas', holds: [2, 3, 3] },
  ] },
  // Getting up (Jay, Dec 7; replaces the getting-up drawings of Avner_HitReaction_Knockdown_And_Getup.png): 6 drawings
  // on one 700 x 495 canvas on flat grey, all standing on the same floor: 1 sitting up, 2 pushing off, 3-4 on one knee,
  // 5 risen, 6 the idle (sizes and places the sheet, not played: wakeup goes to idle). Fitted to the shared 12-frame
  // wakeup.
  { ref: [6, 190], bb: true, file: 'Avner_Getup.png', n: 6, rows: 1, canvas: [700, 495], parts: [
    { name: 'wakeup-new', frames: [1, 2, 3, 4, 5], anchor: 'canvas', holds: [2, 2, 3, 3, 2] },
  ] },
  { ref: [3, 190], name: 'walk', bb: true, file: 'Avner_Test_Walk_Forward.png', n: 10, rows: 2, anchor: 'upper', holds: [5, 6, 5, 5, 5, 5, 6, 5, 5, 5] },
  { ref: [4, 190], name: 'walk-back', bb: true, file: 'old/Avner_Back_Walk.png', n: 8, rows: 2, anchor: 'upper', holds: [6, 6, 6, 6, 6, 6, 6, 6] },
  // Crouch: 5 drawings (the owner's list says 6: 4, 4, then loop 2-6). Wired as 1 going down for 4, then 2-5 looped
  // at 10, 8, 8, 10; standing up plays 2 then 1, 4 each (art.exit in his file).
  { ref: [2, 138], name: 'crouch', bb: true, file: 'Avner_Crouch.png', n: 5, rows: 2, anchor: 'upper', holds: [4, 10, 8, 8, 10] },
  // Jump: 1 the squat, 2-7 in the air (the game picks one by vertical speed), 8-9 the landing.
  { ref: [9, 190], bb: true, file: 'Avner_Jump.png', n: 9, rows: 3, parts: [
    { name: 'jumpsquat', frames: [1], anchor: 'upper', lineFrom: [1], holds: [3] },
    { name: 'jump', frames: [2, 3, 4, 5, 6, 7], mode: 'air', holds: [3, 4, 5, 6, 5, 7] },
    { name: 'land', frames: [8, 9], anchor: 'upper', lineFrom: [8, 9], holds: [4, 4] },
  ] },
  { ref: [7, 190], bb: true, file: 'Avner_Forward_Dash.png', n: 7, rows: 2, parts: [
    { name: 'dash', frames: [1, 2, 3, 4, 5], anchor: 'upper', holds: [3, 3, 2, 2, 2] },
    { name: 'dash-stop', frames: [6, 7], anchor: 'upper', holds: [5, 5] },
  ] },
  { ref: [6, 190], bb: true, file: 'Avner_Back_Dash.png', n: 6, rows: 2, parts: [
    { name: 'backdash', frames: [1, 2, 3, 4], anchor: 'upper', holds: [3, 3, 5, 3] },
    { name: 'backdash-stop', frames: [5, 6], anchor: 'upper', holds: [5, 5] },
  ] },
  { name: 'airdash', bb: true, file: 'Avner_Forward_AirDash.png', n: 5, rows: 2, mode: 'air', holds: [2, 3, 3, 3, 3] },
  { name: 'airdash-back', bb: true, file: 'Avner_Back_AirDash.png', n: 4, mode: 'air', holds: [2, 4, 3, 3] },
  { ref: [1, 190], name: 'turnaround', bb: true, file: 'Avner_Turnaround.png', n: 3, anchor: 'upper', holds: [2, 2, 2] }, // cut, not used: the engine has no turnaround state
  // 5L: 7 drawings where the owner's list says 6, so his holds are not applied; these are the earlier ones.
  { ref: [7, 190], name: '5L', bb: true, file: 'Avner_Test_LightPunch.png', n: 7, rows: 2, anchor: 'upper', holds: [2, 2, 2, 3, 2, 2, 2] },
  { ref: [8, 190], name: '5M', bb: true, file: 'Avner_MediumPunch.png', n: 8, rows: 2, anchor: 'upper', holds: [2, 3, 2, 3, 3, 4, 3, 4] },
  // 5H Pendulum (redrawn Nov 25: 10 drawings, an overhead swing). No holds came with it: 1-4 are the 11 frames before the
  // hit, 5 is held for the 4 hitting frames, 6 follows through, 7-10 are the recovery (35 frames in all). Its arc is the effect 'pendulum-arc', below.
  { ref: [10, 190], name: '5H', bb: true, file: 'Avner_HeavyPunch.png', n: 10, rows: 3, anchor: 'upper', holds: [3, 3, 3, 2, 4, 4, 5, 4, 4, 3], shift: [0, -18, -61, -49, 45, 32, -4, -6, 3, -4] },
  // The arc is one circle drawn in stages, so every drawing is placed by the circle's middle (`centres`, sheet px, read off the sheet by eye).
  // It plays as 5H's layer, in step with the move (so it freezes in hitstop with him): 12 cells spread over the move's 35 frames, the arc from frame 6, its second drawing (the leading edge out past the lantern) on the hit frame.
  { name: 'pendulum-arc', file: 'Avner_HeavyPunch_Effect.png', n: 7, rows: 2, perRow: [4, 3], mode: 'fx', anchor: 'centre', size: 230, centres: [[269, 358], [896, 358], [1577, 358], [2285, 358], [475, 1111], [1254, 1120], [2016, 1111]], blank: [2, 3], holds: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] },
  { ref: [8, 190], name: '5S', bb: true, file: 'Avner_SLauncher.png', n: 8, rows: 2, anchor: 'upper', holds: [3, 3, 3, 4, 4, 6, 6, 6] },
  // 4H Crescent Withdraw: a hop back. Drawings 2-6 are off the ground and keep their drawn height.
  { ref: [8, 190], bb: true, file: 'Avner_Back_HeavyPunch.png', n: 8, rows: 2, parts: [
    { name: '4H', frames: [1, 2, 3, 4, 5, 6, 7, 8], anchor: 'upper', lineFrom: [1, 7, 8], holds: [4, 4, 3, 4, 4, 6, 6, 4] },
  ] },
  { ref: [8, 190], bb: true, file: 'Avner_WaningHop.png', n: 8, rows: 2, parts: [
    { name: 'waning-hop', frames: [1, 2, 3, 4, 5, 6, 7, 8], anchor: 'upper', lineFrom: [1, 5, 6, 7, 8], holds: [7, 7, 7, 3, 4, 4, 4, 4] },
  ] },
  // Crouching attacks: cut at the crouch sheet's scale (0.49 sheet px per drawn px, from the lantern's size), given here as drawing 1's height.
  { ref: [1, 137], name: '2L', bb: true, file: 'Avner_Crouching_LightPunch.png', n: 6, rows: 2, anchor: 'upper', holds: [2, 2, 2, 2, 3, 4] },
  { ref: [1, 124], name: '2M', bb: true, file: 'Avner_Crouching_MediumPunch.png', n: 7, rows: 2, anchor: 'upper', holds: [2, 3, 2, 3, 4, 5, 6] },
  { ref: [1, 127], name: '2H', bb: true, file: 'Avner_Crouching_HeavyPunch.png', n: 8, rows: 2, anchor: 'upper', holds: [4, 4, 3, 3, 4, 7, 7, 6] },
  { ref: [8, 190], name: 'lantern-drag', bb: true, file: 'Avner_LanternDrag.png', n: 8, rows: 2, anchor: 'upper', holds: [6, 5, 4, 3, 3, 8, 8, 8] },
  // Rebound move (j.2H; owner, Nov 25: his air down sheet, a downward lantern swing): 1-2 the wind-up, 3-4 the dive
  // (looped), 5-6 the rebound after it touches. A miss lands in the Lantern Crash landing drawings.
  { bb: true, file: 'Avner_Air_DownMedium.png', n: 6, rows: 2, perRow: [4, 2], parts: [
    { name: 'j2H', frames: [1, 2, 3, 4], mode: 'air', holds: [6, 5, 3, 3] },
    { name: 'j2H-rebound', frames: [5, 6], mode: 'air', holds: [6, 6] },
  ] },
  // Moon Phase Assault (j.236, a three-part air rekka; owner, Nov 25, his holds). Full Moon: 1-6 the swing, 7 held
  // until he lands, 8 the landing. Moonfall Smash (the EX finish): 1-4 the smash, 5 held until he lands, 6-7 the landing.
  { name: 'waxing', bb: true, file: 'Avner_SpecialMove_WaxingCrescent.png', n: 8, rows: 2, mode: 'air', holds: [7, 3, 2, 3, 2, 3, 6, 8] },
  { name: 'half-moon', bb: true, file: 'Avner_SpecialMove_HalfMoon.png', n: 9, rows: 3, mode: 'air', holds: [7, 2, 2, 2, 3, 3, 5, 6, 6] },
  { bb: true, file: 'Avner_SpecialMove_FullMoon.png', n: 8, rows: 2, parts: [
    { name: 'full-moon-swing', frames: [1, 2, 3, 4, 5, 6, 7], mode: 'air', holds: [4, 5, 3, 3, 4, 6, 90] },
    { name: 'full-moon-land', frames: [8], anchor: 'upper', lineFrom: [8], holds: [10] },
  ] },
  { bb: true, file: 'Avner_SpecialMove_MoonFallSmash.png', n: 7, rows: 2, parts: [
    { name: 'moon-smash', frames: [1, 2, 3, 4, 5], mode: 'air', holds: [4, 3, 4, 3, 90] },
    { name: 'moon-smash-land', frames: [6, 7], anchor: 'upper', lineFrom: [6, 7], holds: [10, 8] },
  ] },
  { name: 'three-crescents', file: 'Avner_SpecialMove_WaxingCrescent_Effect.png', n: 8, rows: 2, mode: 'fx', anchor: 'centre', feather: 26, size: 190, holds: [2, 3, 2, 3, 2, 3, 4, 4] },
  { name: 'half-moon-arc', file: 'Avner_SpecialMove_HalfMoon_Effect.png', n: 7, mode: 'fx', anchor: 'centre', arc: 'right', size: 250, holds: [4, 3, 2, 3, 3, 4, 4] },
  { name: 'full-moon-burst', file: 'Avner_SpecialMove_FullMoon_Effect.png', n: 10, rows: 2, mode: 'fx', anchor: 'centre', size: 280, holds: [2, 2, 2, 3, 3, 3, 1, 2, 3, 4] },
  { name: 'moon-crash', file: 'Avner_SpecialMove_MoonFallSmash_Effect.png', n: 7, rows: 2, perRow: [4, 3], mode: 'fx', anchor: 'ground', size: 330, holds: [2, 1, 2, 3, 3, 4, 4] },
  { name: 'drag-sparks', file: 'Avner_LanternDrag_Effect.png', n: 6, mode: 'fx', anchor: 'bright', size: 150, cuts: [[365, 745, 1325, 1820, 2290]], holds: [3, 3, 3, 3, 3, 3] },
  { name: 'drag-dust', file: 'Avner_LanternDrag_Effect2.png', n: 6, mode: 'fx', anchor: 'ground', size: 160, holds: [4, 4, 4, 4, 4, 4] },
  { name: 'hop-crescent', file: 'Avner_WaningHop_Effect.png', n: 5, mode: 'fx', anchor: 'centre', size: 190, holds: [2, 2, 2, 2, 2], variants: [{ name: 'hop-crescent-up', flip: 'v' }, { name: 'hop-crescent-flat', turn: true }] },
  { name: 'j2H-trail', file: 'Avner_MoonFall_Effect.png', n: 4, mode: 'fx', anchor: 'bright', size: 230, cuts: [[698, 1384, 2019]], holds: [3, 3, 3, 3] },
  // Air normals (owner, Nov 24, the newer style; his holds). j.S: 1-4 the slam, 5 held until he lands, 6-7 its own landing.
  { name: 'jL', bb: true, file: 'Avner_Air_LightPunch.png', n: 6, rows: 2, mode: 'air', holds: [2, 2, 3, 3, 3, 4] },
  { name: 'jM', bb: true, file: 'Avner_Air_MediumPunch.png', n: 6, rows: 2, mode: 'air', holds: [3, 3, 4, 4, 4, 6] },
  { ref: [1, 162], name: 'jH', bb: true, file: 'Avner_Air_HeavyPunch.png', n: 8, rows: 2, mode: 'air', holds: [3, 3, 3, 4, 4, 5, 5, 4] },
  { bb: true, file: 'Avner_Air_S.png', n: 7, rows: 2, parts: [
    { name: 'jS', frames: [1, 2, 3, 4, 5], mode: 'air', holds: [4, 4, 3, 4, 90] },
    { name: 'jS-land', frames: [6, 7], anchor: 'upper', lineFrom: [6, 7], holds: [8, 6] },
  ] },
  // ---- Specials (owner, Nov 25): the newer drawings with his holds. ----
  { ref: [8, 190], name: 'rising-moon', bb: true, file: 'Avner_SpecialMove_RisingMoon.png', n: 8, rows: 2, anchor: 'upper', holds: [5, 4, 4, 4, 5, 8, 7, 6] },
  // Lunar Halo: 1 crouched on the ground, 2-6 in the air (the game lifts him, so those are cut about his body, not the
  // ground line), 7-8 the landing.
  { ref: [8, 190], bb: true, file: 'Avner_SpecialMove_LunarHalo.png', n: 8, rows: 2, parts: [
    { name: 'lunar-halo', frames: [1, 2, 3, 4, 5, 6], anchor: 'upper', lineFrom: [1], air: [2, 3, 4, 5, 6], holds: [2, 2, 3, 3, 6, 90] },
    { name: 'lunar-halo-land', frames: [7, 8], anchor: 'upper', lineFrom: [7, 8], holds: [8, 6] },
  ] },
  { ref: [8, 190], name: 'tide', bb: true, file: 'Avner_SpecialMove_Tide.png', n: 8, rows: 2, anchor: 'upper', holds: [5, 5, 5, 4, 5, 6, 7, 6] },
  // Rite: Moonlit. Row 1 in front and far (R, 6R), row 2 over himself (2R), row 3 from the air (j.R).
  { ref: [1, 190], bb: true, file: 'Avner_SpecialMove_Moonlit_InFrontAndFar_Overhimself_Air.png', n: 14, rows: 3, parts: [
    { name: 'moonlit-5', frames: [1, 2, 3, 4, 5], anchor: 'upper', holds: [4, 4, 4, 10, 8] },
    { name: 'moonlit-2', frames: [6, 7, 8, 9, 10], anchor: 'upper', holds: [4, 4, 4, 10, 8] },
    { name: 'moonlit-j', frames: [11, 12, 13], mode: 'air', holds: [4, 4, 8] }, // drawing 14 is not used: the jump's falling drawing follows
  ] },
  { ref: [7, 190], name: 'moon-snap', bb: true, file: 'Avner_SpecialMove_Moonlit_Snap.png', n: 7, rows: 2, anchor: 'upper', holds: [4, 4, 3, 10, 6, 6, 6] },
  // Their effects, light on black. The orb: 1-3 appearing, 4-7 flying (looped), 8-10 bursting.
  { name: 'moon', file: 'Avner_SpecialMove_RisingMoon_Projectile.png', n: 10, rows: 2, mode: 'fx', anchor: 'bright', size: 150, holds: [3, 3, 3, 3, 3, 3, 3, 2, 3, 4] },
  { name: 'lantern-flare', file: 'Avner_SpecialMove_RisingMoon_Projectile_Effect1.png', n: 6, mode: 'fx', anchor: 'bright', size: 150, holds: [2, 2, 3, 4, 5, 6] },
  { name: 'halo-burst', file: 'Avner_SpecialMove_LunarHalo_Effect1.png', n: 8, rows: 2, mode: 'fx', anchor: 'centre', size: 300, holds: [2, 2, 3, 3, 3, 4, 4, 4] },
  // The wave: 1-3 rising, 4-7 rolling (looped), 8-10 drawn back when he pulls.
  { name: 'tide-wave', file: 'Avner_SpecialMove_Tide_Effect1.png', n: 10, rows: 3, perRow: [4, 4, 2], mode: 'fx', anchor: 'ground', size: 230, holds: [3, 3, 3, 3, 3, 3, 3, 3, 3, 4] },
  // The moonlit zone: 1-3 appearing, 4-7 while it lasts (looped), 8-10 fading.
  { name: 'crescent', file: 'Avner_SpecialMove_Moonlit_Effect.png', n: 10, rows: 2, mode: 'fx', anchor: 'ground', size: 330, holds: [4, 4, 4, 6, 6, 6, 6, 4, 4, 4] },
  { name: 'moonbeam', file: 'Avner_SpecialMove_Moonlit_Snap_Effect.png', n: 8, rows: 2, mode: 'fx', anchor: 'ground', size: 360, holds: [3, 2, 3, 3, 3, 3, 4, 4] },
  { name: 'moonmark', file: 'Avner_SpecialMove_Moonlit_Mark.png', n: 6, rows: 2, mode: 'fx', anchor: 'centre', size: 70, holds: [6, 6, 6, 6, 6, 6] },
  // Supers. New Moon's sheet has two rows of the same 15 drawings with timing numbers written under them: the top row is read.
  { ref: [1, 186], name: 'new-moon', file: 'Avner_SuperMove_NewMoon.png', n: 15, crop: [0, 150, 2687, 650], holds: [3, 3, 3, 3, 3, 3, 4, 3, 3, 4, 5, 5, 5, 5, 8] },
  { file: 'Avner_SuperMove_NewMoon_Effect.png', n: 10, rows: 2, mode: 'fx', parts: [
    { name: 'eclipse', use: [1, 5], anchor: 'centre', size: 300, holds: [4, 4, 4, 8, 8] },
    { name: 'moon-slash', use: [6, 10], anchor: 'centre', size: 240, holds: [2, 2, 3, 3, 4] },
  ] },
  // Throws: the grab is the move's own sheet (drawings 1, 2 and the idle for a miss); the hold (the drawings shown
  // while the throw can still be broken) and the finish are the shared throw states, per throw (art.throws). The back
  // throw turns him round, so its first two finish drawings are stored mirrored.
  // ---- The newer drawings for blocks, hit reactions, throws and the universal systems (owner, Nov 25). No holds
  // came with these: each keeps the length the rules give its state, and the holds below are fitted to that. ----
  // Blocks: 1 the impact, 2 the guard, 3 coming out of it (4 is the plain stance, not used).
  { ref: [4, 190], bb: true, file: 'Avner_Block_Standing_Pushback.png', n: 4, parts: [{ name: 'block-stand', frames: [1, 2, 3], anchor: 'upper', lineFrom: [1, 2, 3, 4], holds: [4, 8, 3] }] },
  { ref: [4, 138], bb: true, file: 'Avner_Crouch_Block.png', n: 4, parts: [{ name: 'block-crouch', frames: [1, 2, 3], anchor: 'upper', lineFrom: [1, 2, 3, 4], holds: [4, 8, 3] }] },
  { name: 'block-air', bb: true, file: 'Avner_Block_Air_Pushback.png', n: 3, mode: 'air', holds: [4, 8, 4] },
  // Hit reactions, one row each: a hit high, a hit to the body, a hit while crouching (the third of each row is the plain stance).
  { ref: [3, 190], bb: true, file: 'Avner_Ground_HitReactions_Crouch_HitReactions.png', n: 9, rows: 3, parts: [
    { name: 'hit-stand', frames: [1, 2], anchor: 'upper', holds: [6, 1] },
    { name: 'hit-stand-gut', frames: [4, 5], anchor: 'upper', holds: [6, 1] },
    { name: 'hit-crouch', frames: [7, 8], anchor: 'upper', holds: [6, 1] },
  ] },
  // In the air: 1-2 the hit, 3-4 falling (not used: the tumble has its own sheet), 5-6 landing on his back and lying.
  { bb: true, file: 'Avner_Being_Launched_Air_HitReaction.png', n: 6, rows: 2, parts: [
    { name: 'hit-air', frames: [1, 2], mode: 'air', holds: [5, 1] },
    { name: 'knockdown', frames: [5, 6], lineFrom: [5, 6], holds: [6, 34] },
  ] },
  { name: 'spin', bb: true, file: 'Avner_Spin.png', n: 4, mode: 'air', holds: [3, 3, 3, 3] },
  { ref: [1, 180], name: 'tumble', bb: true, file: 'Avner_Tumble.png', n: 4, mode: 'air', holds: [6, 6, 6, 6] },
  { ref: [5, 58], name: 'slide', bb: true, file: 'Avner_Slide.png', n: 5, rows: 2, holds: [4, 8, 8, 8, 1] },
  { ref: [1, 190], name: 'crumple', bb: true, file: 'Avner_Crumple.png', n: 6, rows: 2, holds: [5, 6, 7, 8, 9, 10] },
  // Getting up, a row each: on the spot (the wake-up), rolling forward (no state for it yet), rolling back (the ground tech).
  { ref: [4, 190], bb: true, file: 'Avner_Getup_Neutral_Forward_Back.png', n: 12, rows: 3, parts: [
    { name: 'wakeup', frames: [1, 2, 3, 4], holds: [3, 3, 3, 3] },
    { name: 'getup-forward', frames: [5, 6, 7, 8], holds: [4, 4, 4, 4] },
    { name: 'ground-tech', frames: [9, 10, 11, 12], holds: [4, 4, 4, 4] },
  ] },
  { name: 'air-tech', bb: true, file: 'Avner_Forward_And_Back_AirTech.png', n: 4, mode: 'air', holds: [3, 3, 3, 3] },
  // Thrown: 1-2 grabbed, 3 lifted, 4 flung (5, lying, is not used: the knockdown follows).
  { bb: true, file: 'Avner_Being_Thrown.png', n: 5, rows: 2, parts: [{ name: 'thrown', frames: [1, 2, 3, 4], lineFrom: [1, 2], holds: [7, 7, 6, 40] }] },
  // Throws: the grab is the move's own sheet (drawings 1, 2 and the stance for a miss); the hold (shown while the throw
  // can still be broken) and the finish are the shared throw states, per throw (art.throws). The back throw turns him
  // round, so its first two finish drawings are stored mirrored.
  { ref: [7, 190], bb: true, file: 'Avner_Forward_Throw.png', n: 7, rows: 2, parts: [
    { name: 'throw-forward', frames: [1, 2, 7], anchor: 'upper', holds: [4, 10, 11] },
    { name: 'throw-forward-hold', frames: [1, 2, 3], anchor: 'upper', holds: [4, 4, 6] },
    { name: 'throw-forward-finish', frames: [4, 5, 6, 7], anchor: 'upper', holds: [6, 6, 10, 8] },
  ] },
  { ref: [7, 190], bb: true, file: 'Avner_Back_Throw.png', n: 7, rows: 2, parts: [
    { name: 'throw-back', frames: [1, 2, 7], anchor: 'upper', holds: [4, 10, 11] },
    { name: 'throw-back-hold', frames: [1, 2, 3], anchor: 'upper', holds: [4, 4, 6] },
    { name: 'throw-back-finish', frames: [4, 5, 6, 7], anchor: 'upper', holds: [8, 8, 7, 7], mirror: [1, 2] },
  ] },
  // Vow: 1 the guard coming up, 2-4 holding it, 5 a hit absorbed, 6 settling.
  { bb: true, file: 'Avner_Vow_Guard.png', n: 6, rows: 2, parts: [
    { name: 'vow-start', frames: [1, 2], anchor: 'upper', holds: [2, 2] },
    { name: 'vow-hold', frames: [2, 3, 4, 3], anchor: 'upper', holds: [9, 9, 9, 9] },
    { name: 'vow-absorb', frames: [5, 6], anchor: 'upper', holds: [8, 6] },
  ] },
  // The Vow strike: only the full one was drawn; the quick and the middle strike play the same drawings faster.
  { ref: [7, 190], bb: true, file: 'Avner_Vow_Strike_Full.png', n: 7, rows: 2, parts: [
    { name: 'vow-quick', frames: [1, 2, 3, 4, 5, 6, 7], anchor: 'upper', holds: [5, 4, 3, 5, 5, 5, 5] },
    { name: 'vow-strike', frames: [1, 2, 3, 4, 5, 6, 7], anchor: 'upper', holds: [7, 6, 3, 6, 6, 5, 5] },
    { name: 'vow-full', frames: [1, 2, 3, 4, 5, 6, 7], anchor: 'upper', holds: [8, 7, 4, 6, 6, 6, 6] },
  ] },
  { ref: [5, 190], name: 'repel', bb: true, file: 'Avner_Repel.png', n: 5, rows: 2, anchor: 'upper', holds: [2, 3, 9, 4, 4] },
  { ref: [6, 138], name: 'draw', bb: true, file: 'Avner_Draw.png', n: 6, rows: 2, anchor: 'upper', holds: [2, 3, 3, 3, 3, 3] },
  // Absolve: 1-5 the burst (3-5 off the ground), 6-7 coming down from it.
  { ref: [7, 190], bb: true, file: 'Avner_Absolve.png', n: 7, rows: 2, parts: [
    { name: 'absolve', frames: [1, 2, 3, 4, 5], anchor: 'upper', lineFrom: [1, 2, 6, 7], holds: [4, 4, 4, 4, 4] },
    { name: 'absolve-recovery', frames: [6, 7], anchor: 'upper', lineFrom: [6, 7], holds: [20, 20] },
  ] },
  // Not used by the game yet (there is no intro or win state): cut so they are ready.
  { ref: [1, 190], name: 'win-pose', bb: true, file: 'Avner_WinPose.png', n: 8, rows: 2, anchor: 'upper', holds: [6, 6, 6, 8, 8, 6, 6, 30] },
  { ref: [8, 190], name: 'intro', bb: true, file: 'Avner_Intro.png', n: 8, rows: 2, anchor: 'upper', holds: [8, 8, 6, 8, 8, 8, 6, 20] },
  { ref: [5, 186], name: 'throw-tech', file: 'Avner_Throw_Tech.png', n: 5, holds: [3, 4, 5, 4, 4] },
  // Universal systems.
  // ---- The Lantern-Bearer kit (owner, Nov 27). Sized by his HEAD (by: 'hair': no lantern in half of them, and the
  // low stances are shorter), feet planted (anchor: 'foot'). set: 'E' = the empty-hand set, placed by its own idle. ----
  { name: 'e-idle', by: 'hair', set: 'E', footRef: true, file: 'Avner_NoLantern_Idle.png', n: 12, rows: 3, anchor: 'foot', holds: [7, 6, 5, 5, 6, 7, 6, 5, 7, 6, 5, 5] },
  { ref: [1, GUARD_H], name: 'e-base', set: 'E', file: 'Avner_NoLantern_BaseSprite.png', n: 1, anchor: 'foot', holds: [10] }, // his empty-hand base sprite: replaces a move's last drawing where it does not match (endWith)
  { by: 'hair', set: 'E', file: 'Avner_NoLantern_Jump.png', n: 12, rows: 3, parts: [
    { name: 'e-jumpsquat', frames: [1, 2, 3, 4], anchor: 'foot', lineFrom: [1, 2, 3], holds: [1, 1, 1, 1] },
    { name: 'e-jump', frames: [5, 6, 7, 8, 9, 10], mode: 'air', holds: [3, 4, 5, 6, 5, 7] },
    { name: 'e-land', frames: [11, 12], anchor: 'foot', lineFrom: [11, 12], holds: [2, 2] },
  ] },
  { ref: [12, GUARD_H], name: 'e5L', set: 'E', file: 'Avner_NoLantern_Light.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 2] },
  { ref: [12, GUARD_H], name: 'e5M', set: 'E', file: 'Avner_NoLantern_Medium.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 2, 2, 2, 1, 1, 1, 2, 2, 3, 3, 4] },
  { ref: [12, GUARD_H], name: 'e5H', set: 'E', file: 'Avner_NoLantern_Heavy.png', n: 12, rows: 3, anchor: 'foot', holds: [2, 2, 2, 2, 2, 2, 2, 3, 3, 4, 4, 5] },
  { ref: [12, GUARD_H], name: 'e4H', set: 'E', file: 'Avner_NoLantern_BackHeavy.png', n: 12, rows: 3, anchor: 'foot', holds: [2, 2, 2, 2, 2, 2, 2, 2, 4, 4, 5, 7] },
  { ref: [14, GUARD_H], name: 'e6H', set: 'E', file: 'Avner_NoLantern_ForwardHeavy.png', n: 14, rows: 2, anchor: 'foot', holds: [3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 4, 5, 6, 7] },
  { ref: [12, GUARD_H], name: 'e5S', set: 'E', file: 'Avner_NoLantern_SLauncher.png', n: 12, rows: 3, anchor: 'foot', holds: [2, 2, 2, 2, 1, 2, 2, 3, 4, 4, 5, 6] },
  { name: 'e2L', by: 'hair', set: 'E', file: 'Avner_NoLantern_Crouch_Light.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 2] },
  { name: 'e2M', by: 'hair', set: 'E', file: 'Avner_NoLantern_Crouch_Medium.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 2, 2, 2, 1, 1, 1, 2, 3, 3, 3, 4] },
  { name: 'e2H', by: 'hair', set: 'E', file: 'Avner_NoLantern_Crouch_Heavy.png', n: 12, rows: 3, anchor: 'foot', holds: [2, 2, 2, 2, 1, 2, 2, 1, 4, 5, 6, 7] },
  { name: 'e3H', by: 'hair', set: 'E', file: 'Avner_NoLantern_Crouch_DownforwardHeavy.png', n: 12, rows: 3, anchor: 'foot', holds: [2, 2, 2, 2, 3, 1, 1, 1, 4, 5, 6, 7] },
  { name: 'ejL', by: 'hair', set: 'E', file: 'Avner_NoLantern_Air_Light.png', n: 12, rows: 3, mode: 'air', holds: [1, 1, 2, 1, 1, 1, 1, 1, 2, 2, 2, 2] },
  { name: 'ejM', by: 'hair', set: 'E', file: 'Avner_NoLantern_Air_Medium.png', n: 12, rows: 3, mode: 'air', holds: [1, 1, 2, 2, 1, 1, 2, 2, 2, 3, 3, 4] },
  { name: 'ejH', by: 'hair', set: 'E', file: 'Avner_NoLantern_Air_Heavy.png', n: 12, rows: 3, mode: 'air', holds: [2, 2, 2, 2, 1, 2, 2, 1, 3, 4, 5, 6] },
  // Commands to a lantern that is already set: empty-handed from the first drawing.
  { ref: [12, GUARD_H], name: 'rite-recall', set: 'E', file: 'Avner_NoLantern_Rite_Recall.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 1, 1, 2, 2, 1, 1, 1, 2, 2, 2, 2] },
  { ref: [12, GUARD_H], name: 'rite-pendulum', set: 'E', file: 'Avner_NoLantern_Rite_Pendulum.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2] },
  { ref: [12, GUARD_H], name: 'pulse', set: 'E', file: 'Avner_NoLantern_Rite_Pulse.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3] },
  // The catch: 6 drawings (the brief's holds list 8), refitted. It ends in the lantern stance.
  { ref: [6, 190], name: 'rite-catch', set: 'E', sets: 'LLLLLL', file: 'Avner_NoLantern_Rite_Catch.png', n: 6, rows: 2, anchor: 'foot', holds: [1, 2, 2, 2, 2, 3] },
  // Setting the lantern: these start in the lantern stance (set: 'L', placed by the lantern idle).
  // The lantern Rite drawing: the new look took its file name (Nov 29); the old drawing is in git history.
  { ref: [1, 190], name: 'rite-hang', set: 'L', sets: 'LLLLLEEEEEEE', endWith: ['e-base', 0], file: 'old/Avner_Rite_Neutral.png', n: 12, rows: 3, anchor: 'foot', holds: [2, 2, 2, 1, 2, 1, 1, 1, 2, 2, 2, 2] },
  { ref: [1, 190], name: 'rite-lob', set: 'L', sets: 'LLLLLEEEEEEE', endWith: ['e-base', 0], file: 'Avner_Rite_Forward.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4] },
  { ref: [12, 190], name: 'rite-slide', set: 'L', sets: 'LLLLLEEEEEEE', endWith: ['e-base', 0], file: 'Avner_Rite_Down.png', n: 12, rows: 3, anchor: 'foot', holds: [1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4] },
  { name: 'rite-leave', bb: true, set: 'L', file: 'Avner_Air_Rite_Neutral.png', n: 12, rows: 3, mode: 'air', holds: [1, 1, 1, 2, 2, 1, 1, 1, 2, 2, 2, 2] },
  // Moonstruck: the owner's GIF (Nov 27; Avner_SpecialMove_Moonstruck.png is a GIF under that name, 12 frames at 0.2 s,
  // 288 px), laid out 6 x 2 into Avner_SpecialMove_Moonstruck_Gif.png by ffmpeg. The holds stay fitted to the move.
  { ref: [12, 190], name: 'moonstruck', set: 'L', file: 'Avner_SpecialMove_Moonstruck_Gif.png', n: 12, rows: 2, anchor: 'foot', holds: [2, 2, 2, 2, 2, 1, 2, 2, 4, 5, 5, 6] },
  // The Sliver (236 with the lantern set or coming home; owner, Nov 27): his GIF Avner_SpecialMove_Silver.gif, 9 frames,
  // laid out 9 x 1 into Avner_SpecialMove_Silver_Gif.png by ffmpeg. His holds list 12; fitted to the 9 drawings with the
  // same timing: the push (7) on frames 13-14, the shot on 13, free on 36.
  { name: 'sliver', by: 'hair', set: 'E', file: 'Avner_SpecialMove_Silver_Gif.png', n: 9, anchor: 'foot', holds: [2, 2, 2, 2, 2, 2, 2, 10, 12] },
  { ref: [1, 190], name: '6H', set: 'L', file: 'Avner_ForwardHeavy.png', n: 14, rows: 2, anchor: 'foot', holds: [2, 2, 2, 2, 3, 3, 3, 4, 2, 2, 4, 5, 6, 7] },
  // The lantern as its own object: front, 3/4, side, 3/4 the other way, dark, struck. Placed by the middle of its ring.
  { name: 'lantern-object', bb: true, file: 'Lantern_Idle.png', n: 6, anchor: 'ring', holds: [2, 2, 2, 2, 2, 6] },
  // Effects, light on black, cut on a grid.
  { file: 'Lantern_LightLevelsEffect.png', n: 9, rows: 3, mode: 'fx', parts: [
    { name: 'lantern-light-3', use: [1, 3], anchor: 'centre', size: 96, holds: [6, 6, 6] },
    { name: 'lantern-light-2', use: [4, 6], anchor: 'centre', size: 48, holds: [6, 6, 6] },
    { name: 'lantern-light-1', use: [7, 9], anchor: 'centre', size: 30, holds: [6, 6, 6] },
  ] },
  { file: 'Lantern_SnuffAndRelight.png', n: 8, rows: 2, mode: 'fx', parts: [
    { name: 'flame-snuff', use: [1, 4], anchor: 'ground', size: 64, holds: [2, 2, 3, 4] },
    { name: 'flame-relight', use: [5, 8], anchor: 'ground', size: 64, holds: [1, 2, 2, 3] },
  ] },
  { name: 'moonstruck-mark', file: 'MoonstruckMark.png', n: 10, rows: 2, mode: 'fx', anchor: 'centre', size: 74, holds: [1, 2, 6, 6, 6, 6, 2, 2, 3, 4] },
  { name: 'pulse-fx', file: 'Avner_NoLantern_Rite_Pulse_Effect.png', n: 9, rows: 3, mode: 'fx', anchor: 'centre', size: 300, holds: [1, 1, 2, 2, 2, 3, 3, 3, 4] },
  { name: 'full-crescent', file: 'Lantern_FullCrescent.png', n: 10, rows: 2, mode: 'fx', anchor: 'centre', size: 210, holds: [2, 2, 3, 3, 3, 3, 2, 3, 3, 4] },
  // Moonstruck's arc (owner, Nov 27): 6 drawings evenly spaced in one row, each placed by its cell's middle so the swing
  // does not drift. Played as the move's layer (spread over its 36 frames): 18 cells of 2 frames, the arc from frame
  // 10, its second drawing on frame 12, the hit.
  // The Sliver's shot: 1 the spark, 2-6 the thin crescent flying, 7-8 the hit, 9 the fade. Placed by its brightest point.
  { name: 'sliver-fx', file: 'Avner_SpecialMove_Silver_effect.png', n: 9, mode: 'fx', anchor: 'bright', size: 90, holds: [2, 2, 3, 3, 3, 3, 2, 3, 4] },
  // The pendulum (owner, Nov 27). Trail: one pass of the swing, 6 drawings that are pieces of one circle, each cell
  // centred on that circle (read off the sheet), so the arc stays put; played once a pass, flipped on the way back.
  { name: 'pendulum-trail', file: 'Avner_NoLantern_Rite_Pendulum_Effect1.png', n: 6, mode: 'fx', anchor: 'centre', size: 90, centres: [[224, 745], [672, 745], [1120, 745], [1568, 745], [2016, 745], [2464, 745]], holds: [5, 5, 5, 5, 5, 5] },
  // Its hit: spark, burst, fade. Played where each swing hits.
  { name: 'pendulum-hit', file: 'Avner_NoLantern_Rite_Pendulum_Effect2.png', n: 5, mode: 'fx', anchor: 'bright', size: 110, holds: [2, 2, 3, 3, 4] },
  { name: 'moonstruck-arc', file: 'Avner_SpecialMove_Moonstruck_Effect.png', n: 6, mode: 'fx', anchor: 'centre', size: 200, centres: [[224, 760], [672, 760], [1120, 760], [1568, 760], [2016, 760], [2464, 760]], blank: [5, 7], holds: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] },
];

const SHEETS = OTHER?.SHEETS ?? AVNER_SHEETS;
const ONLY = optv('only')?.split(',') ?? null;
const ANALYZE = flag('analyze');

/** A drawn sheet as pixels. A JPEG (whatever its file name says) is converted by ffmpeg first. */
/** The file at `path`, or the one in the same folder whose name differs only in capitals (the owner's sheets are named on a
 * computer that ignores case; the table may spell a name differently). */
function findCase(path) {
  if (existsSync(path)) return path;
  const dir = path.slice(0, path.lastIndexOf('/') + 1), base = path.slice(dir.length).toLowerCase();
  const hit = existsSync(dir) && readdirSync(dir).find((f) => f.toLowerCase() === base);
  return hit ? dir + hit : path;
}
function readSheet(path) {
  path = findCase(path);
  const raw = readFileSync(path);
  if (raw[0] === 0x89 && raw[1] === 0x50) return decodePng(raw);
  return decodePng(execFileSync('ffmpeg', ['-loglevel', 'error', '-i', path, '-f', 'image2pipe', '-vcodec', 'png', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 }));
}

// ---------- Background ----------

/** Returns { W, H, a (0..1), rgb (straight colour) } with the background gone. */
function keyBody(img) {
  const { width: W, height: H, data } = img;
  const N = W * H;
  const a = new Float32Array(N);
  const rgb = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { rgb[i * 3] = data[i * 4]; rgb[i * 3 + 1] = data[i * 4 + 1]; rgb[i * 3 + 2] = data[i * 4 + 2]; a[i] = data[i * 4 + 3] / 255; }
  let seeThrough = 0;
  for (let i = 0; i < N; i += 97) if (a[i] < 0.02) seeThrough++;
  const transparent = seeThrough > N / 97 / 4;
  const corner = [data[0], data[1], data[2]];
  const white = !transparent && corner[0] > 235 && corner[1] > 235 && corner[2] > 235;
  const magentaness = (i) => Math.min(rgb[i * 3], rgb[i * 3 + 2]) - rgb[i * 3 + 1]; // high for magenta and pink
  // Flat: one plain colour that is neither white nor magenta (Avner_Light.png, Nov 29: grey 190 190 198).
  const flat = !transparent && !white && magentaness(0) < 60;
  let kind = 'transparent';
  if (transparent) {
    for (let i = 0; i < N; i++) if (a[i] < 0.06) a[i] = 0; // a faint haze left by the cut-out
  } else if (flat) {
    kind = 'flat';
    // Like white: only what is joined to the picture's edge through that colour is background (his hair is grey too).
    const B = corner;
    const dist = (i) => Math.max(Math.abs(rgb[i * 3] - B[0]), Math.abs(rgb[i * 3 + 1] - B[1]), Math.abs(rgb[i * 3 + 2] - B[2]));
    const bg = floodFromEdges(W, H, (i) => dist(i) < 5); // the grey is perfectly flat; his silver blade is close to it
    for (let i = 0; i < N; i++) if (bg[i]) a[i] = 0;
    // Pockets the edge can't reach (inside a smear's arc, Avner_Medium.png): patches of the exact background colour,
    // (5 px or more: nothing he wears is that exact grey; Jay, Nov 29: grey left between and under the dreadlocks), are background too.
    const seen = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0++) {
      if (seen[s0] || a[s0] === 0 || dist(s0) >= 3) continue;
      const patch = [s0]; seen[s0] = 1;
      for (let k = 0; k < patch.length; k++) {
        const i = patch[k], x = i % W;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && a[j] !== 0 && dist(j) < 3) { seen[j] = 1; patch.push(j); }
      }
      if (patch.length >= 5) for (const i of patch) a[i] = 0; // also the gaps between his dreadlocks (20-65 px) and under them
    }
    // Edge pixels are a mix of drawing and background. Only the band that touches the background is mixed: it is
    // worked through one ring at a time from the background inward (a ring goes on only past pixels that turned out
    // mostly background), so it stops at his dark outline and never reaches the light hair behind it (Jay, Nov 29:
    // hair near the edge went see-through when this looked 3 px deep). How much of a pixel is drawing is read against
    // the drawing's own colour right there: the pixel within 3 that differs most from the grey, on the same side of
    // it (his silver blade is lighter than the grey, its outline darker). A pixel only faintly off the grey with
    // nothing stronger on its side nearby is the faint halo the sheet has around its outlines.
    const touches = (i, open) => { const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W, x > 0 ? i - W - 1 : -1, x < W - 1 ? i - W + 1 : -1, x > 0 ? i + W - 1 : -1, x < W - 1 ? i + W + 1 : -1]) if (j >= 0 && j < N && open[j]) return true; return false; };
    let open = Uint8Array.from(a, (v) => (v === 0 ? 1 : 0)); // background, or decided mostly background
    const done = new Uint8Array(N);
    for (let ring = 0; ring < 3; ring++) {
      const next = Uint8Array.from(open);
      for (let i = 0; i < N; i++) {
        if (a[i] === 0 || done[i] || !touches(i, open)) continue;
        done[i] = 1;
        const x = i % W, y = (i / W) | 0;
        const side = (j) => { let d = 0; for (let c = 0; c < 3; c++) d += (rgb[j * 3 + c] - B[c]) * (rgb[i * 3 + c] - B[c]); return d; };
        let best = i, bd = dist(i);
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (a[j] !== 0 && dist(j) > bd && side(j) > 0) { bd = dist(j); best = j; }
        }
        let cover = 1;
        if (bd < 30) cover = 0;
        else if (best !== i) {
          let num = 0, den = 0;
          for (let c = 0; c < 3; c++) { const r = rgb[best * 3 + c] - B[c]; num += (rgb[i * 3 + c] - B[c]) * r; den += r * r; }
          cover = den > 0 ? Math.max(0, Math.min(1, num / den)) : 1;
        }
        if (cover < 0.5) next[i] = 1; // mostly background: the next ring goes on past it
        if (cover >= 0.98) continue;
        if (cover < 0.06) { a[i] = 0; continue; }
        a[i] = cover;
        for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.max(0, Math.min(255, B[c] + (rgb[i * 3 + c] - B[c]) / cover));
      }
      open = next;
    }
  } else if (white) {
    kind = 'white';
    // White: only what is joined to the picture's edge through near-white is background (the scarf is white too).
    const isBg = (i) => rgb[i * 3] > 232 && rgb[i * 3 + 1] > 232 && rgb[i * 3 + 2] > 232;
    const bg = floodFromEdges(W, H, isBg);
    for (let i = 0; i < N; i++) if (bg[i]) a[i] = 0;
  } else {
    kind = 'magenta';
    // Magenta: the background's own colour is read from the picture (it is never perfectly flat).
    let br = 0, bgc = 0, bb = 0, n = 0;
    for (let i = 0; i < N; i += 13) if (magentaness(i) > 150) { br += rgb[i * 3]; bgc += rgb[i * 3 + 1]; bb += rgb[i * 3 + 2]; n++; }
    const B = [br / n, bgc / n, bb / n];
    const full = Math.min(B[0], B[2]) - B[1];
    for (let i = 0; i < N; i++) if (magentaness(i) > full * 0.5) a[i] = 0;
    // Edge pixels are a mix of drawing and background: work out how much is drawing, and take the background out.
    const near = dilate(W, H, (i) => a[i] === 0, 3);
    for (let i = 0; i < N; i++) {
      if (a[i] === 0 || !near[i]) continue;
      const m = magentaness(i);
      if (m <= 12) continue;
      const cover = Math.max(0, Math.min(1, 1 - (m - 12) / (full - 12)));
      if (cover < 0.08) { a[i] = 0; continue; }
      a[i] = cover;
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.max(0, Math.min(255, (rgb[i * 3 + c] - (1 - cover) * B[c]) / cover));
    }
  }
  despill(W, H, a, rgb);
  return { W, H, a, rgb, kind };
}

/** Outline pixels next to the cut edge: no pink or magenta tint, and no bright fringe outside the dark outline. */
function despill(W, H, a, rgb) {
  const N = W * H;
  const edge = dilate(W, H, (i) => a[i] < 0.5, 3);
  let fixed = 0, fringe = 0;
  for (let i = 0; i < N; i++) {
    if (a[i] === 0 || !edge[i]) continue;
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const m = Math.min(r, b) - g;
    if (m > 14) { // pink: pull red and blue down to green
      rgb[i * 3] = r - (m - 6); rgb[i * 3 + 2] = b - (m - 6); fixed++;
    }
  }
  // A bright rim outside the outline: a nearly see-through, bright pixel right at the edge whose inner neighbour is dark.
  const outer = dilate(W, H, (i) => a[i] === 0, 1);
  for (let i = 0; i < N; i++) {
    if (a[i] === 0 || !outer[i] || a[i] > 0.75) continue;
    const lum = (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2]) / 3;
    if (lum < 150) continue;
    const x = i % W, y = (i / W) | 0;
    let dark = 0, solid = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const j = yy * W + xx;
      if (a[j] > 0.9) { solid++; if ((rgb[j * 3] + rgb[j * 3 + 1] + rgb[j * 3 + 2]) / 3 < 70) dark++; }
    }
    if (solid && dark / solid > 0.6) { rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = 20; fringe++; }
  }
  return { fixed, fringe };
}

/** Effect sheets: everything outside the effect becomes black; then brightness is the opacity (drawn additive). */
function keyEffect(img, feather = 0) {
  const { width: W, height: H, data } = img;
  const N = W * H;
  const a = new Float32Array(N);
  const rgb = new Float32Array(N * 3);
  const src = new Float32Array(N * 3);
  let seeThrough = 0;
  for (let i = 0; i < N; i++) {
    const al = data[i * 4 + 3] / 255;
    if (al < 0.5) seeThrough++;
    for (let c = 0; c < 3; c++) src[i * 3 + c] = data[i * 4 + c] * al; // see-through = black
  }
  let kind = seeThrough > N / 4 ? 'black blobs on transparent' : 'black';
  const sat = (i) => Math.max(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]) - Math.min(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]);
  if (data[0] > 200 && data[1] > 200 && data[2] > 200 && data[3] > 200) {
    // On white: flood from the edges through bright, colourless pixels; all of that is outside the effect.
    kind = 'white';
    const outside = floodFromEdges(W, H, (i) => sat(i) < 28 && src[i * 3 + 1] > 90);
    for (let i = 0; i < N; i++) if (outside[i]) src[i * 3] = src[i * 3 + 1] = src[i * 3 + 2] = 0;
    // feather: a dark drawing on white fades to the paper through pale pixels, which would be left as a bright rim.
    // Dim everything by its distance from the outside, to nothing at the edge and untouched `feather` px in.
    if (feather > 0) {
      const dist = new Float32Array(N).fill(feather + 1);
      let ring = [];
      for (let i = 0; i < N; i++) if (outside[i]) { dist[i] = 0; ring.push(i); }
      for (let d = 1; d <= feather && ring.length; d++) {
        const next = [];
        for (const i of ring) {
          const x = i % W;
          for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && dist[j] > d) { dist[j] = d; next.push(j); }
        }
        ring = next;
      }
      for (let i = 0; i < N; i++) if (!outside[i] && dist[i] <= feather) { const t = dist[i] / feather, k = t * t * (3 - 2 * t); for (let c = 0; c < 3; c++) src[i * 3 + c] *= k; }
    }
  }
  // The blob each drawing sits in (for splitting): where the source was opaque, or lit.
  const blob = new Uint8Array(N);
  for (let i = 0; i < N; i++) blob[i] = seeThrough > N / 4 ? (data[i * 4 + 3] > 40 ? 1 : 0) : Math.max(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]) > 10 ? 1 : 0;
  for (let i = 0; i < N; i++) {
    const m = Math.max(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]);
    const al = m < 12 ? 0 : Math.min(1, (m - 9) / 246); // the faint dark surround of each drawing is dropped
    a[i] = al;
    if (al > 0) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, src[i * 3 + c] / al);
  }
  return { W, H, a, rgb, kind, blob };
}

function floodFromEdges(W, H, pass) {
  const out = new Uint8Array(W * H);
  const stack = [];
  const push = (i) => { if (!out[i] && pass(i)) { out[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % W;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (i >= W) push(i - W);
    if (i < W * (H - 1)) push(i + W);
  }
  return out;
}

/** Pixels within r of a pixel where `is` holds (a square neighbourhood, two passes). */
function dilate(W, H, is, r) {
  const N = W * H;
  const row = new Uint8Array(N);
  const out = new Uint8Array(N);
  for (let y = 0; y < H; y++) {
    let last = -1e9;
    for (let x = 0; x < W; x++) { if (is(y * W + x)) last = x; if (x - last <= r) row[y * W + x] = 1; }
    last = 1e9;
    for (let x = W - 1; x >= 0; x--) { if (is(y * W + x)) last = x; if (last - x <= r) row[y * W + x] = 1; }
  }
  for (let x = 0; x < W; x++) {
    let last = -1e9;
    for (let y = 0; y < H; y++) { if (row[y * W + x]) last = y; if (y - last <= r) out[y * W + x] = 1; }
    last = 1e9;
    for (let y = H - 1; y >= 0; y--) { if (row[y * W + x]) last = y; if (last - y <= r) out[y * W + x] = 1; }
  }
  return out;
}

// ---------- Splitting into drawings ----------

/** Connected shapes of a mask: [{ id, n, x0, y0, x1, y1 }], and the label of every pixel. */
function components(W, H, mask) {
  const label = new Int32Array(W * H);
  const list = [];
  const stack = new Int32Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (!mask[s] || label[s]) continue;
    const id = list.length + 1;
    const c = { id, n: 0, x0: W, y0: H, x1: 0, y1: 0 };
    let top = 0;
    stack[top++] = s; label[s] = id;
    while (top) {
      const i = stack[--top];
      const x = i % W, y = (i / W) | 0;
      c.n++;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (mask[j] && !label[j]) { label[j] = id; stack[top++] = j; }
      }
    }
    list.push(c);
  }
  return { label, list };
}

/**
 * The n drawings on a sheet: the n biggest shapes; every smaller shape (a spark, a loose streak) joins the drawing
 * it is nearest to. Read in rows, top to bottom, left to right. Returns [{ x0, y0, x1, y1, owner (label -> index) }].
 */
function drawings(W, H, mask, n, rows) {
  const { label, list } = components(W, H, mask);
  const big = [...list].sort((p, q) => q.n - p.n).slice(0, n);
  if (big.length < n) throw new Error(`found ${big.length} drawings, expected ${n}`);
  // Rows: cut the vertical centres into `rows` groups at the widest gaps.
  const byY = [...big].sort((p, q) => (p.y0 + p.y1) - (q.y0 + q.y1));
  const gaps = byY.slice(1).map((c, i) => ({ i: i + 1, gap: (c.y0 + c.y1) - (byY[i].y0 + byY[i].y1) })).sort((p, q) => q.gap - p.gap).slice(0, rows - 1).map((g) => g.i).sort((p, q) => p - q);
  const ordered = [];
  let start = 0;
  for (const cut of [...gaps, byY.length]) { ordered.push(...byY.slice(start, cut).sort((p, q) => (p.x0 + p.x1) - (q.x0 + q.x1))); start = cut; }
  const owner = new Int32Array(list.length + 1).fill(-1);
  ordered.forEach((c, i) => { owner[c.id] = i; });
  const boxes = ordered.map((c) => ({ x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 }));
  const dist = (c, b) => Math.hypot(Math.max(0, b.x0 - c.x1, c.x0 - b.x1), Math.max(0, b.y0 - c.y1, c.y0 - b.y1));
  for (const c of list) {
    if (owner[c.id] >= 0 || c.n < 6) continue; // specks under 6 px are dropped
    let best = 0;
    for (let i = 1; i < ordered.length; i++) if (dist(c, ordered[i]) < dist(c, ordered[best])) best = i;
    if (dist(c, ordered[best]) > 140) continue; // too far from any drawing: stray
    owner[c.id] = best;
    const b = boxes[best];
    b.x0 = Math.min(b.x0, c.x0); b.y0 = Math.min(b.y0, c.y0); b.x1 = Math.max(b.x1, c.x1); b.y1 = Math.max(b.y1, c.y1);
  }
  return { label, owner, boxes };
}

/** Effect sheets: cut the sheet into rows and each row into drawings along its darkest lines. */
/** Loose pieces of one grid cell that touch its edge and are small: unlabelled (see gridDrawings' scraps). */
function dropScraps(a, W, label, id, x0, y0, x1, y1, share) {
  const seen = new Uint8Array((x1 - x0) * (y1 - y0)), comps = [];
  let total = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const k = (y - y0) * (x1 - x0) + (x - x0);
    if (seen[k] || a[y * W + x] < 0.05) continue;
    const px = [], stack = [[x, y]]; seen[k] = 1; let edge = false;
    while (stack.length) {
      const [cx, cy] = stack.pop(); px.push(cy * W + cx);
      if (cx <= x0 + 1 || cx >= x1 - 2 || cy <= y0 + 1 || cy >= y1 - 2) edge = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < x0 || nx >= x1 || ny < y0 || ny >= y1) continue;
        const nk = (ny - y0) * (x1 - x0) + (nx - x0);
        if (!seen[nk] && a[ny * W + nx] >= 0.05) { seen[nk] = 1; stack.push([nx, ny]); }
      }
    }
    total += px.length; comps.push({ px, edge });
  }
  for (const c of comps) if (c.edge && c.px.length < share * total) for (const p of c.px) label[p] = 0;
}

function gridDrawings(K, n, rows, hand = null, perRow = null, rowCuts = null, scraps = 0) {
  const { W, H, a } = K;
  const cuts = (profile, parts, near = null) => {
    // Smooth, then take the parts-1 darkest places that are far enough apart; lit ends are trimmed first.
    let lo = 0, hi = profile.length - 1;
    while (lo < hi && profile[lo] < 0.5) lo++;
    while (hi > lo && profile[hi] < 0.5) hi--;
    const span = hi - lo + 1, r = Math.max(2, Math.round(span / parts / 14));
    const sm = new Float64Array(profile.length);
    for (let i = lo; i <= hi; i++) { let t = 0, c = 0; for (let j = Math.max(lo, i - r); j <= Math.min(hi, i + r); j++) { t += profile[j]; c++; } sm[i] = t / c; }
    // Drawings are laid out evenly: each cut is the darkest place near where an even split would put it.
    const out = [];
    const step = span / parts;
    for (let c = 1; c < parts; c++) {
      const mid = near ? near[c - 1] : lo + step * c;
      const reach = near ? 30 : step * 0.3; // near = where the cuts are, by hand (drawings of very different sizes)
      let best = Math.round(mid);
      for (let i = Math.round(mid - reach); i <= Math.round(mid + reach); i++) if (sm[i] < sm[best]) best = i;
      // A truly empty gap near there wins: the cut goes through the middle of the widest one (the smoothed darkest place
      // can land in a hair tip when two rows nearly touch, and the drawing comes out with its top cut off).
      let run = 0, bestRun = 0;
      for (let i = Math.round(mid - reach); i <= Math.round(mid + reach) + 1; i++) {
        if (i <= Math.round(mid + reach) && profile[i] < 0.5) { run++; continue; }
        if (run > bestRun) { bestRun = run; best = i - 1 - (run >> 1); }
        run = 0;
      }
      out.push(best);
    }
    return [lo, ...out, hi + 1];
  };
  const rowP = new Float64Array(H);
  for (let y = 0; y < H; y++) { let t = 0; for (let x = 0; x < W; x++) t += a[y * W + x]; rowP[y] = t; }
  // rowCuts: [y, ..] where the rows meet, by hand (rows drawn so close that the darkest place is in the wrong spot)
  const ys = rowCuts ? [0, ...rowCuts, H] : cuts(rowP, rows);
  const label = new Int32Array(W * H);
  const boxes = [];
  for (let r = 0; r < rows; r++) {
    const per = perRow?.[r] ?? n / rows; // perRow: [drawings in each row] when the rows are not equally full
    const colP = new Float64Array(W);
    for (let x = 0; x < W; x++) { let t = 0; for (let y = ys[r]; y < ys[r + 1]; y++) t += a[y * W + x]; colP[x] = t; }
    const xs = cuts(colP, per, hand?.[r] ?? null);
    for (let c = 0; c < per; c++) {
      const id = boxes.length + 1;
      const box = { x0: W, y0: H, x1: 0, y1: 0 };
      for (let y = ys[r]; y < ys[r + 1]; y++) for (let x = xs[c]; x < xs[c + 1]; x++) label[y * W + x] = id;
      // scraps: [share]: a loose piece touching the cell's edge and smaller than that share of the cell's drawing is a
      // bit of the neighbouring drawing (a foot, a fingertip) caught by the cut: it is left out of this drawing.
      if (scraps) dropScraps(a, W, label, id, xs[c], ys[r], xs[c + 1], ys[r + 1], scraps);
      for (let y = ys[r]; y < ys[r + 1]; y++) for (let x = xs[c]; x < xs[c + 1]; x++) {
        if (label[y * W + x] === id && a[y * W + x] >= 0.05) { if (x < box.x0) box.x0 = x; if (x > box.x1) box.x1 = x; if (y < box.y0) box.y0 = y; if (y > box.y1) box.y1 = y; }
      }
      boxes.push(box);
    }
  }
  const owner = new Int32Array(n + 1).fill(-1);
  for (let i = 0; i < n; i++) owner[i + 1] = i;
  return { label, owner, boxes };
}

/** canvas: [w, h] (Jay's frame canvases, Nov 29-30): every cell of the grid is one drawing, already in its place; a
 * drawing is whatever is in its cell (a smear drawn apart from the body stays with it). */
function cellDrawings(K, spec) {
  const { W, H, a } = K, [cw, ch] = spec.canvas, cols = Math.round(W / cw), n = spec.n;
  const label = new Int32Array(W * H), boxes = [];
  for (let i = 0; i < n; i++) {
    const x0 = (i % cols) * cw, y0 = Math.floor(i / cols) * ch, box = { x0: W, y0: H, x1: 0, y1: 0 };
    for (let y = y0; y < Math.min(H, y0 + ch); y++) for (let x = x0; x < Math.min(W, x0 + cw); x++) {
      label[y * W + x] = i + 1;
      if (a[y * W + x] >= 0.05) { if (x < box.x0) box.x0 = x; if (x > box.x1) box.x1 = x; if (y < box.y0) box.y0 = y; if (y > box.y1) box.y1 = y; }
    }
    if (box.x1 < box.x0) throw new Error(`${spec.file}: cell ${i + 1} is empty`);
    boxes.push(box);
  }
  const owner = new Int32Array(n + 1).fill(-1);
  for (let i = 0; i < n; i++) owner[i + 1] = i;
  return { label, owner, boxes };
}

/** low: [factor] (Jay, Nov 30: his crouch drawings come out bigger than his standing ones, head, clasp and shoes about
 * 1 / CROUCH_FIX; by eye, heads matched to the idle): a drawing's scale is multiplied by the factor in proportion to how
 * far it has sunk from the sheet's tallest drawing to its lowest (1 standing, the factor fully crouched). */
function lowFix(spec, ms, i) {
  if (!spec.low) return 1;
  const hs = ms.map((m) => m.height), hi = Math.max(...hs), lo = Math.min(...hs);
  const t = hi === lo ? 1 : (hi - ms[i].height) / (hi - lo);
  return 1 - (1 - spec.low) * Math.min(1, Math.max(0, t));
}

/** colour: 'crouch' (Jay, Nov 30: the crouch sheets are drawn greener and yellower than the idle): a colour map fitted
 * on the one pose both sheets have, Avner_Crouching.png drawing 1 against Avner_Idle.png drawing 1 (standing idle), by
 * least squares over matching flat-coloured pixels (the worst 30% dropped twice): out = M . [r, g, b, 255]. */
const COLOURS = {};
const crouchColours = () => fitColours('Avner_Idle.png', [0, 0, 672, 760], 'Avner_Crouching.png', [0, 0, 530, 706]); // the idle: 4 x 2 cells of 672 x 760
/** The colour map taking sheet B's drawing (inside rect rb) to sheet A's (inside ra): the same pose in both. */
function fitColours(fa, ra, fb, rb) {
  const id = fa + ra + fb + rb;
  if (COLOURS[id]) return COLOURS[id];
  const A = readSheet(DIR + fa), B = readSheet(DIR + fb);
  const bg = (d, q) => d[q + 3] < 128 || (d[q] > 200 && d[q + 2] > 200 && d[q + 1] < 90);
  const bbox = (I, r) => { let a = 1e9, b = 1e9, c = -1, d = -1; for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) if (!bg(I.data, (y * I.width + x) * 4)) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } return [a, b, c, d]; };
  const ba = bbox(A, ra), bb = bbox(B, rb), s = (ba[3] - ba[1]) / (bb[3] - bb[1]);
  const pairs = [];
  for (let y = bb[1] + 3; y <= bb[3] - 3; y += 2) for (let x = bb[0] + 3; x <= bb[2] - 3; x += 2) {
    const q = (y * B.width + x) * 4;
    if (bg(B.data, q)) continue;
    let flat = true;
    for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const o = ((y + dy) * B.width + x + dx) * 4; if (bg(B.data, o) || Math.abs(B.data[o] - B.data[q]) + Math.abs(B.data[o + 1] - B.data[q + 1]) + Math.abs(B.data[o + 2] - B.data[q + 2]) > 30) flat = false; }
    if (!flat) continue;
    const ax = Math.round((ba[0] + ba[2]) / 2 + (x - (bb[0] + bb[2]) / 2) * s), ay = Math.round(ba[3] - (bb[3] - y) * s), p = (ay * A.width + ax) * 4;
    if (ax < ra[0] || ay < ra[1] || ax >= ra[2] || ay >= ra[3] || bg(A.data, p)) continue;
    pairs.push([B.data[q], B.data[q + 1], B.data[q + 2], A.data[p], A.data[p + 1], A.data[p + 2]]);
  }
  const solve = (P) => [0, 1, 2].map((c) => {
    const X = Array.from({ length: 4 }, () => new Array(5).fill(0));
    for (const p of P) { const v = [p[0], p[1], p[2], 255]; for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) X[i][j] += v[i] * v[j]; X[i][4] += v[i] * p[3 + c]; } }
    for (let i = 0; i < 4; i++) { let m = i; for (let k = i + 1; k < 4; k++) if (Math.abs(X[k][i]) > Math.abs(X[m][i])) m = k; [X[i], X[m]] = [X[m], X[i]]; for (let k = 0; k < 4; k++) if (k !== i) { const f = X[k][i] / X[i][i]; for (let j = i; j < 5; j++) X[k][j] -= f * X[i][j]; } }
    return X.map((row, i) => row[4] / row[i]);
  });
  const ap = (M, p) => M.map((m) => m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3] * 255);
  let P = pairs, M = solve(P);
  for (let it = 0; it < 2; it++) {
    const e = P.map((p) => { const o = ap(M, p); return Math.abs(o[0] - p[3]) + Math.abs(o[1] - p[4]) + Math.abs(o[2] - p[5]); });
    const cut = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.7)];
    P = P.filter((_, i) => e[i] <= cut);
    M = solve(P);
  }
  console.log('colours', fb, '->', fa, JSON.stringify(M.map((r) => r.map((v) => +v.toFixed(3)))));
  return (COLOURS[id] = M);
}
function recolour(out, M) {
  for (let p = 0; p < out.length; p += 4) {
    if (!out[p + 3]) continue;
    const r = out[p], g = out[p + 1], b = out[p + 2];
    for (let c = 0; c < 3; c++) out[p + c] = Math.max(0, Math.min(255, Math.round(M[c][0] * r + M[c][1] * g + M[c][2] * b + M[c][3] * 255)));
  }
}

/** The front toe of a drawing (drawn px): the right-most of its pixels in its lowest 12 rows. */
function toeOf(K, D, i) {
  const b = D.boxes[i];
  let t = -1;
  for (let y = b.y1 - 11; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (K.a[y * K.W + x] > 0.5 && D.owner[D.label[y * K.W + x]] === i && x > t) t = x;
  return t;
}

// ---------- Measuring a body drawing ----------

const isHair = (r, g, b) => r >= 44 && r <= 112 && r >= g + 10 && g >= b && b >= 16 && b <= 64 && g <= 78; // his dark brown locks
// The new look's chest clasp: bright gold (stricter than isGold, which lit skin passes).
const isClasp = (r, g, b) => r > 190 && g > 150 && b < 110 && g > b + 70 && r - g < 70;
/** The clasp's centre: the gold pixels' median, then twice again over only those within 30 px of it (stray glints out). */
function claspOf(gx, gy) {
  if (gx.length < 20) return null;
  let c = [median(gx), median(gy)];
  for (let k = 0; k < 2; k++) {
    const near = gx.map((x, j) => j).filter((j) => Math.abs(gx[j] - c[0]) < 30 && Math.abs(gy[j] - c[1]) < 30);
    if (near.length < 10) break;
    c = [median(near.map((j) => gx[j])), median(near.map((j) => gy[j]))];
  }
  return c;
}
const isGold = (r, g, b) => r > 170 && g > 120 && b < 110 && r > b + 80; // the lantern's ring and cap
const isLantern = (r, g, b) => b > r + 18 && b > g + 22 && b > 62 && b < 135 && r > 30 && r < 95; // the lantern's indigo glass

/** Distance (px, capped) from every drawing pixel to the nearest pixel outside the drawing: thick parts score high. */
function thickness(W, H, inside, box, cap) {
  const w = box.x1 - box.x0 + 3, h = box.y1 - box.y0 + 3;
  const d = new Float32Array(w * h);
  const at = (x, y) => inside((y + box.y0 - 1) * W + (x + box.x0 - 1), x + box.x0 - 1, y + box.y0 - 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !at(x, y)) { d[y * w + x] = 0; continue; }
    d[y * w + x] = Math.min(cap, d[y * w + x - 1] + 1, d[(y - 1) * w + x] + 1, d[(y - 1) * w + x - 1] + 1.4, d[(y - 1) * w + x + 1] + 1.4);
  }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) {
    const i = y * w + x;
    if (!d[i]) continue;
    d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + 1.4, d[i + w - 1] + 1.4);
  }
  return { d, w, h };
}

function measureBody(K, D, i) {
  const { W, a, rgb } = K;
  const box = D.boxes[i];
  const inside = (p) => a[p] > 0.5 && D.owner[D.label[p]] === i;
  let lan = 0, lx = 0, ly = 0, bottom = 0, hair = 0;
  const bodyRow = new Int32Array(box.y1 - box.y0 + 1); // per row: pixels that are body, not painted effect (EVEN.skip)
  const gx = [], gy = []; // every gold pixel: the chest clasp (his only gold since the new look)
  const ring = { x0: W, y0: K.H, x1: 0, y1: 0 }, ringTo = box.y0 + (box.y1 - box.y0) * 0.24, hairTo = box.y0 + (box.y1 - box.y0) * 0.55;
  for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) {
    const p = y * W + x;
    if (!inside(p)) continue;
    if (y > bottom) bottom = y;
    if (OTHER?.EVEN?.skip && !OTHER.EVEN.skip(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2])) bodyRow[y - box.y0]++;
    if (y <= hairTo && isHair(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2])) hair++;
    if (isClasp(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2])) { gx.push(x); gy.push(y); }
    if (y <= ringTo && isGold(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2])) { if (x < ring.x0) ring.x0 = x; if (x > ring.x1) ring.x1 = x; if (y < ring.y0) ring.y0 = y; if (y > ring.y1) ring.y1 = y; }
    if (BY_AREA || isLantern(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2])) { lan++; lx += x; ly += y; }
  }
  // The body's core: the thickest part (head, torso, hips), limbs and streaks eroded away.
  const cap = 60;
  const T = thickness(W, K.H, inside, box, cap);
  let max = 0;
  for (let k = 0; k < T.d.length; k++) if (T.d[k] > max) max = T.d[k];
  const cut = max * 0.55;
  let cx = 0, cy = 0, cn = 0;
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) if (T.d[y * T.w + x] >= cut) { cx += x; cy += y; cn++; }
  // The upper body: the centre of the top 40% of the drawing (head and chest), which stays put while limbs move.
  let ux = 0, un = 0;
  const upTo = box.y0 + (bottom - box.y0) * 0.4;
  for (let y = box.y0; y <= upTo; y++) for (let x = box.x0; x <= box.x1; x++) if (inside(y * W + x)) { ux += x; un++; }
  // Feet: what touches the lowest band of the drawing.
  const band = bottom - 14;
  let fx0 = W, fx1 = 0;
  for (let y = band; y <= bottom; y++) for (let x = box.x0; x <= box.x1; x++) if (inside(y * W + x)) { if (x < fx0) fx0 = x; if (x > fx1) fx1 = x; }
  // bodyBottom: the lowest row with some body in it (a swirl or dust drawn under the feet is not the feet)
  let bodyBottom = bottom;
  if (OTHER?.EVEN?.skip) for (let r = bodyRow.length - 1; r >= 0; r--) if (bodyRow[r] >= 6) { bodyBottom = box.y0 + r; break; }
  if (process.env.CLASP_DEBUG) console.log('clasp', i + 1, gx.length, Math.min(...gx), Math.max(...gx), Math.min(...gy), Math.max(...gy), 'box', box.x0, box.y0, box.x1, box.y1);
  return { bodyBottom, clasp: claspOf(gx, gy), hair, ring: ring.x1 > ring.x0 ? [(ring.x0 + ring.x1) / 2, (ring.y0 + ring.y1) / 2] : [(box.x0 + box.x1) / 2, box.y0], box, bottom, lantern: lan, lanternAt: lan > 40 ? [lx / lan, ly / lan] : null, core: [box.x0 - 1 + cx / cn, box.y0 - 1 + cy / cn], upper: un ? ux / un : (box.x0 + box.x1) / 2, thick: max, feet: [fx0, fx1], height: bottom - box.y0 + 1 };
}

// ---------- Drawing into a sheet ----------

/** Copy one drawing, scaled by k (sheet px per drawn px), so that drawn point (ax, ay) lands on (ox, oy). Area-averaged. */
function blit(K, D, i, out, OW, OH, cell, ax, ay, ox, oy, k) {
  const { W, H, a, rgb } = K;
  const box = D.boxes[i];
  const X0 = Math.max(0, Math.floor(ox + (box.x0 - ax) * k)), X1 = Math.min(cell.w - 1, Math.ceil(ox + (box.x1 + 1 - ax) * k));
  const Y0 = Math.max(0, Math.floor(oy + (box.y0 - ay) * k)), Y1 = Math.min(cell.h - 1, Math.ceil(oy + (box.y1 + 1 - ay) * k));
  for (let Y = Y0; Y <= Y1; Y++) for (let X = X0; X <= X1; X++) {
    // The drawn rectangle this sheet pixel covers.
    const sx0 = ax + (X - ox) / k, sx1 = ax + (X + 1 - ox) / k, sy0 = ay + (Y - oy) / k, sy1 = ay + (Y + 1 - oy) / k;
    let r = 0, g = 0, b = 0, al = 0, wsum = 0;
    for (let y = Math.max(0, Math.floor(sy0)); y < Math.min(H, Math.ceil(sy1)); y++) {
      const wy = Math.min(sy1, y + 1) - Math.max(sy0, y);
      for (let x = Math.max(0, Math.floor(sx0)); x < Math.min(W, Math.ceil(sx1)); x++) {
        const w = wy * (Math.min(sx1, x + 1) - Math.max(sx0, x));
        wsum += w;
        const p = y * W + x;
        if (a[p] === 0 || (D.owner && D.owner[D.label[p]] !== i)) continue;
        const wa = w * a[p];
        r += rgb[p * 3] * wa; g += rgb[p * 3 + 1] * wa; b += rgb[p * 3 + 2] * wa; al += wa;
      }
    }
    if (al <= 0 || wsum <= 0) continue;
    const q = ((cell.y + Y) * OW + cell.x + X) * 4;
    out[q] = Math.round(r / al); out[q + 1] = Math.round(g / al); out[q + 2] = Math.round(b / al); out[q + 3] = Math.round(255 * Math.min(1, al / wsum));
  }
}

const median = (list) => [...list].sort((p, q) => p - q)[list.length >> 1];

// ---------- Previews ----------

function contactSheet(sheet, W, H, cols, cell, origin, fx) {
  const pad = 6;
  const OW = cols * (cell.w + pad) + pad, OH = cell.h + pad * 2;
  const out = new Uint8Array(OW * OH * 4);
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
    const v = fx ? 14 : ((x >> 4) + (y >> 4)) & 1 ? 96 : 122;
    const q = (y * OW + x) * 4; out[q] = out[q + 1] = v; out[q + 2] = fx ? 20 : v; out[q + 3] = 255;
  }
  for (let c = 0; c < cols; c++) for (let y = 0; y < cell.h; y++) for (let x = 0; x < cell.w; x++) {
    const p = (y * W + c * cell.w + x) * 4, q = ((y + pad) * OW + pad + c * (cell.w + pad) + x) * 4;
    const al = sheet[p + 3] / 255;
    for (let k = 0; k < 3; k++) out[q + k] = fx ? Math.min(255, out[q + k] + sheet[p + k] * al) : sheet[p + k] * al + out[q + k] * (1 - al);
    if (y === origin.y || (x === origin.x && Math.abs(y - origin.y) < 14)) { out[q] = 255; out[q + 1] = 60; out[q + 2] = 60; }
  }
  return { width: OW, height: OH, data: out };
}

let FFMPEG = null;
function ffmpeg() {
  if (FFMPEG !== null) return FFMPEG;
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); FFMPEG = 'ffmpeg'; } catch { FFMPEG = ''; }
  return FFMPEG;
}

function gif(name, sheet, W, cols, cell, holds, fx) {
  if (!ffmpeg()) return false;
  const tmp = `${PREVIEWS}.tmp-${name}/`;
  mkdirSync(tmp, { recursive: true });
  let list = '';
  for (let c = 0; c < cols; c++) {
    const out = new Uint8Array(cell.w * cell.h * 4);
    for (let y = 0; y < cell.h; y++) for (let x = 0; x < cell.w; x++) {
      const p = (y * W + c * cell.w + x) * 4, q = (y * cell.w + x) * 4;
      const al = sheet[p + 3] / 255, bg = fx ? [14, 14, 20] : [112, 116, 124];
      for (let k = 0; k < 3; k++) out[q + k] = fx ? Math.min(255, bg[k] + sheet[p + k] * al) : sheet[p + k] * al + bg[k] * (1 - al);
      out[q + 3] = 255;
    }
    writeFileSync(`${tmp}${c}.png`, encodePng({ width: cell.w, height: cell.h, data: out }));
    list += `file '${c}.png'\nduration ${((holds[c] ?? 4) / 60).toFixed(4)}\n`;
  }
  list += `file '${cols - 1}.png'\n`;
  writeFileSync(`${tmp}list.txt`, list);
  try {
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-i', `${tmp}list.txt`, '-vf', 'split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none', '-loop', '0', `${PREVIEWS}${name}.gif`]);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return true;
}

// ---------- One sheet ----------

let SCALE = null; // sheet px per drawn px for a drawing whose lantern is as big as the idle's
let IDLE_LANTERN = null;

let BB_LANTERN = 0, BB_SCALE = 0; // the same two measures for the newer sheets (bb: true), taken from their own idle
function bodyScale(ms, bb = false) {
  if (bb) {
    const sizes = ms.map((m) => m.lantern).filter((n) => n > 200);
    return sizes.length && BB_LANTERN ? BB_SCALE * Math.sqrt(BB_LANTERN / median(sizes)) : BB_SCALE || null;
  }
  // The lantern's area says how big the drawing was made; the idle sets what that should be.
  const sizes = ms.map((m) => m.lantern).filter((n) => n > 200);
  if (!sizes.length || !IDLE_LANTERN) return null;
  return SCALE * Math.sqrt(IDLE_LANTERN / median(sizes));
}

/** A scaleRef sheet sets how big its family of sheets is drawn: its lantern's size and its standing height. */
// by: 'hair': the empty-hand sheets have no lantern and no upright drawing, so they are sized by his head: the area of
// his hair, which must come to E_HAIR sheet px. That number is read off the Catch sheet, the one sheet with both
// stances at one size: its last drawing stands 190 px, and the hair of its five empty-hand drawings (median 12786
// drawn px) is then 3098 sheet px.
// Checked against the three sheets that show both stances in one picture (Catch, Hang, Lob/Slide): the guard there
// stands 7% taller than 3098 gave, so the figure is raised by that (area: x 1.15).
const E_HAIR = 3563;
// The moves that end back in his empty-hand guard are sized by that last drawing instead: it stands as tall as the
// empty-hand idle (game px). Head-size readings swing with the head's angle; a matching end pose does not.

const hairScale = (ms) => Math.sqrt(E_HAIR / median(ms.map((m) => m.hair).filter((n) => n > 50)));
// foot anchor: how far in front of his rear foot the fighter's position is, game px, per stance: L read off the
// lantern idle, E off the empty-hand idle (its wide guard puts his middle further forward). A drawing is placed by its
// own stance (spec.set, or per drawing: sets: 'LLEE...'). Where a move changes stance, its data moves him by the
// difference (warp) on the frame the stance changes, so his rear foot stays put and his boxes follow his body.
const FOOT = {};
function setScale(spec, ms) {
  if (spec.bb) { FOOT.L = (median(ms.map((m) => m.upper - m.feet[0])) * (((spec.stand ?? STAND) * RES) / median(ms.map((m) => m.height)))) / RES; }
  if (spec.bb) { BB_LANTERN = median(ms.map((m) => m.lantern)); BB_SCALE = ((spec.stand ?? STAND) * RES) / median(ms.map((m) => m.height)); return; }
  IDLE_LANTERN = median(ms.map((m) => m.lantern));
  SCALE = (STAND * RES) / median(ms.map((m) => m.height));
}

// even: the owner's sheets are not drawn at one size from drawing to drawing (the action drawings of a move are often
// bigger than the pose it ends in). A body's area changes little with the pose, so each drawing's area (sash left out:
// it flaps) is compared with the table's target for its stance (EVEN.stand / crouch / air, sheet px, square root of
// the area); smoothed over neighbours so a run of drawings moves together, and only what falls outside EVEN.band is
// corrected, back to the band's edge (a lunge really does show more body than a stance).
const isSash = (r, g, b) => r > 140 && g < 85 && b < 95 && r > 2.2 * g;
function evenScales(spec, K, D, ms, k) {
  const E = OTHER?.EVEN;
  // even: one stance for the sheet, or a list with one per drawing (a sheet that holds a jump squat and a jump, or a
  // standing, crouching and air block); a drawing whose stance has no target is left alone.
  const st = (i) => (Array.isArray(spec.even) ? spec.even[i] : spec.even);
  if (!E || !ms.some((_, i) => E[st(i)])) return ms.map(() => k);
  const skip = E.skip ?? isSash; // a table's own rule for what is not body (painted light, a flapping sash)
  const q = ms.map((m, i) => {
    const T = E[st(i)];
    if (!T) return null;
    let n = 0;
    for (let y = m.box.y0; y <= m.box.y1; y++) for (let x = m.box.x0; x <= m.box.x1; x++) {
      const p = y * K.W + x;
      if (K.a[p] > 0.5 && D.owner[D.label[p]] === i && !skip(K.rgb[p * 3], K.rgb[p * 3 + 1], K.rgb[p * 3 + 2])) n++;
    }
    return (Math.sqrt(n) * k) / T;
  });
  if (process.env.EVEN_DEBUG) console.log(`  even ${spec.name ?? spec.file} raw ${q.map((v, i) => (v === null ? '-' : Math.round(v * E[st(i)]))).join(' ')}`);
  return q.map((v0, i) => {
    if (v0 === null) return k;
    // smoothed over neighbours of the same stance, so a run of drawings moves together (EVEN.single: each by itself)
    const near = (E.single ? [i] : [i - 1, i, i + 1]).filter((j) => j >= 0 && j < q.length && q[j] !== null && st(j) === st(i)).map((j) => q[j]);
    const v = median(near);
    const c = Math.min(E.band[1], Math.max(E.band[0], v)) / v;
    return k * Math.min(E.cap?.[1] ?? 9, Math.max(E.cap?.[0] ?? 0, c));
  });
}

// tone: his colours drift from sheet to sheet (pants from maroon to purple, skin lighter or darker). Each class of
// colour is measured over the sheet (a drawing that strays from its sheet is measured by itself) and multiplied to the
// table's PALETTE. Classes blend into each other, so no hard edge appears. Outline, gi, wraps, gold and painted
// light are left alone. pantsBand: [from, to] (shares of the cell's height): dark brown inside it is pants too, for a
// sheet whose pants are painted so brown the colour rule reads them as hair.
function tone(out, OW, cell, count, spec) {
  const P = OTHER.PALETTE, NAMES = ['pants', 'skin', 'hair', 'sash'];
  const band = spec.pantsBand ? [cell.h * spec.pantsBand[0], cell.h * spec.pantsBand[1]] : null;
  const sm = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
  // weights [pants, skin, hair, sash] of one pixel, or null when it is none of them
  const weights = (r, g, b, y) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx <= 24 || g > r || b > r) return null;
    if (mx > 185 && mx - mn < 70) return null;
    if (r > 190 && g > 150 && b < 130) return null;
    if (isSash(r, g, b)) return [0, 0, 0, 1];
    let wp = sm((b - g - 1) / 7);
    if (band && y >= band[0] && y <= band[1] && mx <= 105) wp = 1;
    const ws = sm((mx - 90) / 30);
    return [wp, (1 - wp) * ws, (1 - wp) * (1 - ws), 0];
  };
  const sums = Array.from({ length: count + 1 }, () => NAMES.map(() => [0, 0, 0, 0])); // per drawing, then the sheet
  for (let n = 0; n < count; n++) for (let y = 0; y < cell.h; y++) for (let x = 0; x < cell.w; x++) {
    const p = (y * OW + n * cell.w + x) * 4;
    if (out[p + 3] < 200) continue;
    const w = weights(out[p], out[p + 1], out[p + 2], y);
    if (!w) continue;
    const c = w.indexOf(Math.max(...w));
    if (w[c] < 0.75) continue; // only clear members set the measure
    for (const a of [sums[n][c], sums[count][c]]) { a[0]++; a[1] += out[p]; a[2] += out[p + 1]; a[3] += out[p + 2]; }
  }
  const mean = (a) => (a[0] >= 300 ? [a[1] / a[0], a[2] / a[0], a[3] / a[0]] : null);
  const sheet = sums[count].map(mean);
  for (let n = 0; n < count; n++) {
    const gain = NAMES.map((name, c) => {
      let m = sheet[c];
      const own = mean(sums[n][c]);
      if (own && m && own.some((v, ch) => Math.abs(v - m[ch]) > 0.06 * Math.max(m[ch], 40))) m = own;
      m ??= own;
      return m ? P[name].map((t, ch) => Math.min(1.7, Math.max(0.65, t / m[ch]))) : [1, 1, 1];
    });
    for (let y = 0; y < cell.h; y++) for (let x = 0; x < cell.w; x++) {
      const p = (y * OW + n * cell.w + x) * 4;
      if (out[p + 3] === 0) continue;
      const w = weights(out[p], out[p + 1], out[p + 2], y);
      if (!w) continue;
      for (let ch = 0; ch < 3; ch++) {
        let g = 0;
        for (let c = 0; c < 4; c++) g += w[c] * gain[c][ch];
        out[p + ch] = Math.min(255, Math.round(out[p + ch] * g));
      }
    }
  }
}

/** E_FIX for a sheet of the empty-hand set alone; 1 for everything else. */
const eFix = (spec) => (spec.set === 'E' && !spec.sets ? E_FIX : 1);

/** A body sheet as drawn. labels: px (Jay's Dec 1 sheets): the title bar and frame labels above that row are painted
 * over with the background just below them, so the sheet reads as plain magenta (its corner sets the background). */
function readBody(spec) {
  const img = readSheet(DIR + spec.file);
  if (spec.labels) { const b = spec.labels * img.width * 4; for (let q = 0; q < b; q += 4) for (let c = 0; c < 4; c++) img.data[q + c] = img.data[b + c]; }
  return img;
}

function processBody(spec, manifest) {
  const K = keyBody(readBody(spec));
  if (spec.crop) for (let y = 0; y < K.H; y++) for (let x = 0; x < K.W; x++) if (x < spec.crop[0] || y < spec.crop[1] || x > spec.crop[2] || y > spec.crop[3]) K.a[y * K.W + x] = 0;
  const mask = new Uint8Array(K.W * K.H);
  for (let i = 0; i < mask.length; i++) mask[i] = K.a[i] > 0.5 ? 1 : 0;
  // seams: [[x, y0, y1]] (drawn-sheet px): two drawings that touch at one small spot are parted by a one-pixel cut on
  // column x from row y0 to y1; the cut pixels are given back to the drawing on their left afterwards.
  for (const [x, y0, y1] of spec.seams ?? []) for (let y = y0; y <= y1; y++) mask[y * K.W + x] = 0;
  const D = spec.canvas ? cellDrawings(K, spec) : spec.grid ? gridDrawings(K, spec.n, spec.rows ?? 1, spec.cuts, spec.perRow, spec.rowCuts, spec.scraps) : drawings(K.W, K.H, mask, spec.n, spec.rows ?? 1); // grid: drawings packed so tight they touch
  for (const [x, y0, y1] of spec.seams ?? []) for (let y = y0; y <= y1; y++) if (K.a[y * K.W + x] > 0.5) D.label[y * K.W + x] = D.label[y * K.W + x - 1];
  // join: [[keep, loose]]: a shape drawn apart from its body (a slash arc) that was counted as a drawing of its own.
  for (const [keep, loose] of spec.join ?? []) {
    for (let i = 0; i < D.owner.length; i++) if (D.owner[i] === loose - 1) D.owner[i] = keep - 1;
    const b = D.boxes[keep - 1], c = D.boxes[loose - 1];
    D.boxes[keep - 1] = { x0: Math.min(b.x0, c.x0), y0: Math.min(b.y0, c.y0), x1: Math.max(b.x1, c.x1), y1: Math.max(b.y1, c.y1) };
  }
  const ms = D.boxes.map((_, i) => measureBody(K, D, i));
  if (spec.scaleRef) setScale(spec, ms);
  const byHair = spec.by === 'hair' ? hairScale(ms) : null;
  // px: game px per drawn px, given (Jay's Nov 30 brief: every canvas drawn at one scale, standing Avner 700 px = 190).
  const k = spec.px ? spec.px * RES : (byHair ?? (spec.ref ?(spec.ref[1] * RES) / ms[spec.ref[0] - 1].height : bodyScale(ms, spec.bb) ?? SCALE)) * (spec.fix ?? 1) * eFix(spec);
  if (spec.footRef) FOOT[spec.set] = (median(ms.map((m) => m.upper - m.feet[0])) * k) / RES;
  // one scale per drawing: k, corrected where the drawing was made too big or too small (even), then by the table's
  // own hand-given factor per drawing of the sheet (scales: [..], 1 = leave)
  const ks = evenScales(spec, K, D, ms, k).map((v, i) => v * (spec.scales?.[i] ?? 1) * lowFix(spec, ms, i));
  if (ANALYZE) {
    console.log(`${(spec.name ?? spec.file).padEnd(14)} ${K.kind.padEnd(11)} scale ${k.toFixed(3)}  hair ${ms.map((m) => m.hair).join(' ')}  heights ${ms.map((m) => m.height).join(' ')}  clasp-to-core ${ms.map((m) => (m.clasp ? (((m.core[1] - m.clasp[1]) * k) / RES).toFixed(0) + '/' + (((m.core[0] - m.clasp[0]) * k) / RES).toFixed(0) : '-')).join(' ')}  game-h ${ms.map((m) => ((m.height * k) / RES).toFixed(0)).join(' ')}  lantern ${ms.map((m) => m.lantern).join(' ')}${spec.even ? '  even ' + ks.map((v) => (v / k).toFixed(2)).join(' ') : ''}`);
    return;
  }
  // The ground line of each row: drawings whose lowest point is close to it stand exactly on it; the rest are in the air.
  const rowOf = ms.map((m) => m.box.y0 + m.box.y1);
  const parts = spec.parts ?? [{ name: spec.name, frames: ms.map((_, i) => i + 1), mode: spec.mode, holds: spec.holds }];
  for (const part of parts) {
    const mode = part.mode ?? spec.mode ?? 'ground';
    const idx = part.frames.map((f) => f - 1);
    const anchor = part.anchor ?? spec.anchor ?? 'core';
    const pts = idx.map((i, n) => {
      const m = ms[i];
      // clasp (Jay, Nov 29: air attacks drawn on one canvas, lined up on the chest clasp): every drawing hangs from its
      // clasp, which sits CLASP_DROP game px above where the jump's air drawings put their body centre; no re-centring.
      if (mode === 'air' && anchor === 'clasp') {
        if (!m.clasp) throw new Error(`${part.name}: drawing ${i + 1} has no clasp`);
        return { ax: m.clasp[0] - (CLASP_BACK * RES) / ks[i], ay: m.clasp[1] + (CLASP_DROP * RES) / ks[i] };
      }
      // canvas (Jay, Nov 29, 214 Waning): every cell of the sheet is the same frame canvas ([w, h] drawn px), already
      // aligned: each drawing keeps its place in its cell. The fighter's position is the reference drawing's upper
      // body over its feet, at that same canvas point in every cell; no re-centring.
      // toe: [game px] (Nov 30, the crouch sheets, lined up on his front toe): the position is that far behind the
      // reference drawing's front toe instead (the stand -> crouch sheet's own standing position, so they meet).
      // In the air, the reference drawing hangs from its clasp, as in 'clasp' (j.H, lined up on the clasp).
      if (anchor === 'canvas') {
        const [cw, chh] = spec.canvas, cols = spec.n / (spec.rows ?? 1), r = (spec.ref?.[0] ?? 1) - 1;
        const cx = (j) => (j % cols) * cw, cy = (j) => Math.floor(j / cols) * chh;
        const R = ms[r];
        if (mode === 'air') return { ax: R.clasp[0] - (CLASP_BACK * RES) / ks[r] - cx(r) + cx(i), ay: R.clasp[1] + (CLASP_DROP * RES) / ks[r] - cy(r) + cy(i) };
        // (toe: the front toe stays at its canvas place in every drawing, also one drawn at another scale: ks[i])
        if (spec.toe !== undefined) return { ax: toeOf(K, D, r) - cx(r) + cx(i) - (spec.toe * RES) / ks[i], ay: R.bottom + 1 - cy(r) + cy(i) };
        return { ax: R.upper - cx(r) + cx(i), ay: R.bottom + 1 - cy(r) + cy(i) };
      }
      if (mode === 'air') return { ax: m.core[0], ay: m.core[1] };
      if (anchor === 'ring') return { ax: m.ring[0], ay: m.ring[1] };
      // air: [drawings]: he has left the ground there and the game lifts him, so the drawing hangs from his body.
      if (part.air?.includes(i + 1)) return { ax: anchor === 'upper' ? m.upper : m.core[0], ay: m.core[1] + (AIR_CENTRE * RES) / ks[i] };
      // lineFrom: only its drawings in this drawing's own row count (a sheet of two rows has two ground lines).
      const sameRow = (part.lineFrom ?? []).filter((f) => Math.abs(rowOf[f - 1] - rowOf[i]) < 700);
      const mates = part.lineFrom ? (sameRow.length ? sameRow : part.lineFrom).map((f) => ms[f - 1].bottom) : ms.filter((_, j) => Math.abs(rowOf[j] - rowOf[i]) < 300).map((o) => o.bottom);
      // lines: [sheet px per row]: the ground line of each row, as drawn (a row whose drawings are all in the air has no other way to know it).
      const line = spec.lines ? spec.lines[Math.floor(i / Math.ceil(spec.n / (spec.rows ?? 1)))] : median(mates);
      // planted: every drawing stands on the line (a sheet whose moves never leave the floor), but keepLift: [drawings].
      const planted = (part.planted ?? spec.planted) && !(part.keepLift ?? spec.keepLift ?? []).includes(i + 1);
      const ay = planted ? m.bodyBottom + 1 : Math.abs(m.bottom - line) <= 16 ? m.bottom + 1 : line + 1;
      // shift: [game px per drawing]: moves a drawing forward (+) or back from where its anchor put it, for a move whose feet must stay planted.
      const sh = ((part.shift ?? spec.shift)?.[i] ?? 0) * RES / ks[i];
      // foot: the rear foot stays where it is; the fighter's position is the set's idle offset in front of it.
      const stance = (part.sets ?? spec.sets)?.[i] ?? spec.set ?? 'L';
      const footAt = anchor === 'foot' ? (part.footOf ? ms[part.footOf - 1] : m).feet[0] + ((FOOT[stance] ?? FOOT.L) * RES) / ks[i] : 0;
      // backFoot (Jay, Nov 29): every drawing stands on his back (left) heel, with the fighter's position as far in front
      // of it as in the sheet's reference drawing (its stance); no drawing is re-centred by its width.
      const r = ms[(spec.ref?.[0] ?? 1) - 1], ri = (spec.ref?.[0] ?? 1) - 1;
      const backAt = anchor === 'backFoot' ? m.feet[0] + ((r.upper - r.feet[0]) * ks[ri]) / ks[i] : 0;
      // sink: [game px per drawing of the part]: lowers a drawing that far below the ground line (a body lying on the
      // floor whose sword, drawn nearer the viewer, reaches lower than his back: the back rests on the floor).
      const sk = ((part.sink ?? spec.sink)?.[n] ?? 0) * RES / ks[i];
      return { ax: (anchor === 'foot' ? footAt : anchor === 'backFoot' ? backAt : anchor === 'rear' ? m.feet[0] + 60 : anchor === 'upper' ? m.upper : m.core[0]) - sh, ay: ay - sk };
    });
    // One cell that holds every drawing with the anchor in the same place.
    let left = 0, right = 0, up = 0, down = 0;
    idx.forEach((i, n) => {
      const b = ms[i].box, p = pts[n];
      left = Math.max(left, (p.ax - b.x0) * ks[i]); right = Math.max(right, (b.x1 + 1 - p.ax) * ks[i]);
      up = Math.max(up, (p.ay - b.y0) * ks[i]); down = Math.max(down, (b.y1 + 1 - p.ay) * ks[i]);
    });
    if (part.mirror) left = right = Math.max(left, right); // mirrored drawings turn about the anchor: keep it in the middle
    const originX = Math.ceil(left) + 2, originY = Math.ceil(up) + 2;
    const cell = { w: originX + Math.ceil(right) + 2, h: originY + Math.ceil(down) + 2 };
    const OW = cell.w * idx.length, OH = cell.h;
    const out = new Uint8Array(OW * OH * 4);
    idx.forEach((i, n) => blit(K, D, i, out, OW, OH, { x: n * cell.w, y: 0, w: cell.w, h: cell.h }, pts[n].ax, pts[n].ay, originX, originY, ks[i]));
    if (spec.tone && OTHER?.PALETTE) tone(out, OW, cell, idx.length, spec);
    if (spec.colour === 'crouch') recolour(out, crouchColours());
    // mirror: [drawings of this part, counted from 1] stored flipped left to right (a throw that turns him round: the
    // engine flips his facing when it lands, so the drawings made before the turn are stored already flipped).
    for (const m of part.mirror ?? []) {
      const x0 = (m - 1) * cell.w;
      for (let y = 0; y < OH; y++) for (let x = 0; x < cell.w >> 1; x++) {
        const p = (y * OW + x0 + x) * 4, q = (y * OW + x0 + cell.w - 1 - x) * 4;
        for (let c = 0; c < 4; c++) { const t = out[p + c]; out[p + c] = out[q + c]; out[q + c] = t; }
      }
    }
    // In the game the origin is the fighter's position: the ground under him, or (air) AIR_CENTRE below his centre.
    const oy = mode === 'air' ? originY + AIR_CENTRE * RES : originY;
    const lantern = idx.map((i, n) => (ms[i].lanternAt ? [Math.round(((ms[i].lanternAt[0] - pts[n].ax) * ks[i]) / RES), Math.round(((pts[n].ay - ms[i].lanternAt[1]) * ks[i]) / RES) + (mode === 'air' ? AIR_CENTRE : 0)] : null));
    for (let n = 0; n < lantern.length; n++) if (!lantern[n]) lantern[n] = lantern[n - 1] ?? lantern.find((p) => p) ?? [0, 60];
    for (const m of part.mirror ?? []) lantern[m - 1] = [-lantern[m - 1][0], lantern[m - 1][1]];
    // Where each drawing reaches, in game px from the fighter's position (x forward, y up): [x0, y0, x1, y1].
    const up0 = mode === 'air' ? AIR_CENTRE : 0;
    const reach = idx.map((i, n) => { const b = ms[i].box, p = pts[n]; const kk = ks[i]; return [Math.round(((b.x0 - p.ax) * kk) / RES), Math.round(((p.ay - b.y1) * kk) / RES) + up0, Math.round(((b.x1 - p.ax) * kk) / RES), Math.round(((p.ay - b.y0) * kk) / RES) + up0]; });
    // canvas / cells: [w, h]: where each drawing's frame canvas sits in the game, so a point Jay gives on the canvas
    // (an effect's pivot, a blade tip) can be turned into game px: game = ((cx - at[0]) * k, (at[1] - cy) * k).
    const grid = spec.canvas ?? spec.cells;
    const canvas = grid && { k: +(ks[idx[0]] / RES).toFixed(5), at: idx.map((i, n) => { const cols = Math.round(K.W / grid[0]); return [+(pts[n].ax - (i % cols) * grid[0]).toFixed(1), +(pts[n].ay - Math.floor(i / cols) * grid[1] + (up0 * RES) / ks[i]).toFixed(1)]; }) };
    if (spec.toe === undefined && anchor === 'canvas' && mode !== 'air' && process.env.TOE) console.log(`${part.name}: position ${((ms[(spec.ref?.[0] ?? 1) - 1].upper - toeOf(K, D, (spec.ref?.[0] ?? 1) - 1)) * ks[0] / RES).toFixed(1)} game px from drawing ${spec.ref?.[0] ?? 1}'s front toe`);
    finish(part.name, out, OW, OH, idx.length, cell, { x: originX, y: originY }, { originX, originY: oy }, part.holds, false, manifest, { lantern, reach, from: spec.file, drawings: part.frames, canvas });
  }
}

function processEffect(spec, manifest) {
  const K = keyEffect(readSheet(DIR + spec.file), spec.feather ?? 0);
  // Split on the blobs; a lit sheet on plain black has loose sparks, so join what is close first.
  // Split by the dark gaps: rows first, then the darkest columns between the drawings of each row (glows may touch).
  const D = gridDrawings(K, spec.n, spec.rows ?? 1, spec.cuts, spec.perRow, spec.rowCuts);
  if (ANALYZE) { console.log(`${(spec.name ?? spec.file).padEnd(14)} ${K.kind}  boxes ${D.boxes.map((b) => `${b.x1 - b.x0}x${b.y1 - b.y0}`).join(' ')}`); return; }
  const pts = D.boxes.map((box, i) => {
    let x0 = K.W, x1 = 0, y0 = K.H, y1 = 0, bx = 0, by = 0, bw = 0, gx0 = K.W, gx1 = 0;
    for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) {
      const p = y * K.W + x;
      if (D.owner[D.label[p]] !== i || K.a[p] < 0.12) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (K.a[p] > 0.85) { bx += x; by += y; bw++; }
    }
    for (let y = y1 - 12; y <= y1; y++) for (let x = x0; x <= x1; x++) if (K.a[y * K.W + x] >= 0.12 && D.owner[D.label[y * K.W + x]] === i) { if (x < gx0) gx0 = x; if (x > gx1) gx1 = x; }
    const lit = { x0, y0, x1, y1 };
    if (spec.centres) return { lit, ax: spec.centres[i][0], ay: spec.centres[i][1] }; // placed by hand: a point that is the same place in every drawing
    const anchor = (spec.parts?.find((q) => i + 1 >= q.use[0] && i + 1 <= q.use[1]) ?? spec).anchor;
    if (anchor === 'ground') return { lit, ax: (gx0 + gx1) / 2, ay: y1 + 1 };
    if (anchor === 'bright' && bw) return { lit, ax: bx / bw, ay: by / bw };
    return { lit, ax: (x0 + x1) / 2, ay: (y0 + y1) / 2 };
  });
  // arc: 'right': every drawing is a piece of the right side of one circle (a crescent growing and fading), so each is
  // placed by that circle's middle: the tallest drawing gives the radius, and the middle is that far in from a
  // drawing's right edge.
  if (spec.arc === 'right') {
    const R = Math.max(...pts.map((p) => (p.lit.y1 - p.lit.y0) / 2));
    for (const p of pts) { p.ax = p.lit.x1 - R; p.ay = (p.lit.y0 + p.lit.y1) / 2; }
  }
  for (const part of spec.parts ?? [spec]) {
  const use = part.use ? pts.map((_, i) => i).filter((i) => i + 1 >= part.use[0] && i + 1 <= part.use[1]) : pts.map((_, i) => i);
  const biggest = Math.max(...use.map((i) => Math.max(pts[i].lit.x1 - pts[i].lit.x0, pts[i].lit.y1 - pts[i].lit.y0)));
  const k = (part.size * RES) / biggest;
  let left = 0, right = 0, up = 0, down = 0;
  use.forEach((i) => {
    const b = D.boxes[i], p = pts[i];
    left = Math.max(left, (p.ax - b.x0) * k); right = Math.max(right, (b.x1 + 1 - p.ax) * k);
    up = Math.max(up, (p.ay - b.y0) * k); down = Math.max(down, (b.y1 + 1 - p.ay) * k);
  });
  const originX = Math.ceil(left) + 2, originY = Math.ceil(up) + 2;
  const cell = { w: originX + Math.ceil(right) + 2, h: originY + Math.ceil(down) + 2 };
  // blank: [before, after] adds empty cells, so an effect played as a move's layer (spread evenly over the move) starts and ends when it should.
  const lead = part.blank?.[0] ?? 0, cells = use.length + lead + (part.blank?.[1] ?? 0);
  const OW = cell.w * cells, OH = cell.h;
  const out = new Uint8Array(OW * OH * 4);
  use.forEach((i, n) => blit(K, D, i, out, OW, OH, { x: (n + lead) * cell.w, y: 0, w: cell.w, h: cell.h }, pts[i].ax, pts[i].ay, originX, originY, k));
  finish(part.name, out, OW, OH, cells, cell, { x: originX, y: originY }, { originX, originY }, part.holds, true, manifest, { from: spec.file, additive: true });
  // The same effect stored another way up: upside down (flip: 'v') or laid flat (turn: a quarter turn clockwise).
  for (const v of part.variants ?? []) {
    const c2 = v.turn ? { w: cell.h, h: cell.w } : cell;
    const o2 = v.turn ? { originX: cell.h - 1 - originY, originY: originX } : { originX, originY: cell.h - 1 - originY };
    const W2 = c2.w * use.length, out2 = new Uint8Array(W2 * c2.h * 4);
    for (let n = 0; n < use.length; n++) for (let y = 0; y < cell.h; y++) for (let x = 0; x < cell.w; x++) {
      const [x2, y2] = v.turn ? [cell.h - 1 - y, x] : [x, cell.h - 1 - y];
      const p = (y * OW + n * cell.w + x) * 4, q = (y2 * W2 + n * c2.w + x2) * 4;
      for (let c = 0; c < 4; c++) out2[q + c] = out[p + c];
    }
    finish(v.name, out2, W2, c2.h, use.length, c2, { x: o2.originX, y: o2.originY }, o2, part.holds, true, manifest, { from: spec.file, additive: true });
  }
  }
}

// density (a table entry's field, 0 to 1): the finished sheet is stored at that fraction of the usual 2 sheet px per game
// px, for drawings that came in small (their detail would only be blown up): the sprite's `scale` makes up for it, so
// the drawing is just as big in the game. Each cell is area-averaged on its own (premultiplied alpha).
const DENSITY = {};
// clearBelow (a table entry's field): [drawings] whose pixels under the ground line are erased (a piece of the drawing
// below it on the owner's sheet that was cut in with it).
const CLEAR = {};
function thin(out, OW, OH, count, cell, d) {
  const w2 = Math.max(1, Math.round(cell.w * d)), h2 = Math.max(1, Math.round(OH * w2 / cell.w)), fx = cell.w / w2, fy = OH / h2;
  const W2 = count * w2, o2 = new Uint8Array(W2 * h2 * 4);
  for (let n = 0; n < count; n++) for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const sx0 = x * fx, sx1 = sx0 + fx, sy0 = y * fy, sy1 = sy0 + fy; let r = 0, g = 0, b = 0, a = 0, wt = 0;
    for (let sy = Math.floor(sy0); sy < Math.min(OH, Math.ceil(sy1)); sy++) for (let sx = Math.floor(sx0); sx < Math.min(cell.w, Math.ceil(sx1)); sx++) {
      const w = (Math.min(sx1, sx + 1) - Math.max(sx0, sx)) * (Math.min(sy1, sy + 1) - Math.max(sy0, sy)); if (w <= 0) continue;
      const k = (sy * OW + n * cell.w + sx) * 4, al = out[k + 3] / 255;
      r += out[k] * al * w; g += out[k + 1] * al * w; b += out[k + 2] * al * w; a += al * w; wt += w;
    }
    const q = (y * W2 + n * w2 + x) * 4;
    if (a > 0) { o2[q] = Math.round(r / a); o2[q + 1] = Math.round(g / a); o2[q + 2] = Math.round(b / a); }
    o2[q + 3] = Math.round((a / wt) * 255);
  }
  return { out: o2, OW: W2, OH: h2, cell: { ...cell, w: w2, h: h2 }, k: w2 / cell.w };
}

function finish(name, out, OW, OH, count, cell, mark, origin, holds, fx, manifest, extra) {
  mkdirSync(OUT, { recursive: true });
  let res = RES;
  if (DENSITY[name] && DENSITY[name] < 1) {
    writeFileSync(`${PREVIEWS}${name}.png`, encodePng(contactSheet(out, OW, OH, count, cell, mark, fx)));
    const t = thin(out, OW, OH, count, cell, DENSITY[name]);
    origin = { ...origin, originX: Math.round(origin.originX * t.k), originY: Math.round(origin.originY * t.k) };
    res = RES * t.k; ({ out, OW, OH, cell } = t);
    for (const n of CLEAR[name] ?? []) for (let y = origin.originY + 4; y < OH; y++) for (let x = 0; x < cell.w; x++) out[(y * OW + (n - 1) * cell.w + x) * 4 + 3] = 0;
    writeFileSync(`${OUT}${name}.png`, encodePng({ width: OW, height: OH, data: out }));
    const sprite = { image: `sheets/${name}.png`, columns: count, rows: 1, count, frameW: cell.w, frameH: cell.h, originX: origin.originX, originY: origin.originY, scale: +(1 / res).toFixed(5), holds };
    if (extra.additive) sprite.additive = true;
    manifest[name] = { sprite, from: extra.from, drawings: extra.drawings ?? null, lantern: extra.lantern ?? null, reach: extra.reach ?? null };
    console.log(`${name.padEnd(14)} ${count} drawings, ${cell.w}x${cell.h} (density ${DENSITY[name]})`);
    return;
  }
  mkdirSync(PREVIEWS, { recursive: true });
  writeFileSync(`${OUT}${name}.png`, encodePng({ width: OW, height: OH, data: out }));
  writeFileSync(`${PREVIEWS}${name}.png`, encodePng(contactSheet(out, OW, OH, count, cell, mark, fx)));
  const made = gif(name, out, OW, count, cell, holds, fx);
  const sprite = { image: `sheets/${name}.png`, columns: count, rows: 1, count, frameW: cell.w, frameH: cell.h, originX: origin.originX, originY: origin.originY, scale: 1 / RES, holds };
  if (extra.additive) sprite.additive = true;
  manifest[name] = { sprite, from: extra.from, drawings: extra.drawings ?? null, lantern: extra.lantern ?? null, reach: extra.reach ?? null, ...(extra.canvas ? { canvas: extra.canvas } : {}) };
  console.log(`${name.padEnd(14)} ${count} drawings, ${cell.w}x${cell.h}${made ? '' : '  (no gif: ffmpeg not found)'}`);
}

// ---------- Run ----------

const manifestPath = `${OUT}manifest.json`;
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
for (const spec of SHEETS) if (spec.density) for (const n of spec.parts ? spec.parts.map((p) => p.name) : [spec.name]) DENSITY[n] = spec.density;
for (const spec of SHEETS) if (spec.clearBelow) CLEAR[spec.name] = spec.clearBelow;
for (const spec of SHEETS) {
  const names = spec.parts ? spec.parts.map((p) => p.name) : [spec.name];
  const wanted = !ONLY || names.some((n) => ONLY.includes(n));
  if (!wanted && !spec.scaleRef && !spec.footRef) continue;
  if (!existsSync(findCase(DIR + spec.file))) { console.log(`${names.join(', ')}: ${spec.file} is not there (skipped)`); continue; }
  if (spec.measureOnly) { processBodyQuiet(spec); continue; } // an older sheet kept only because it sets its family's size
  if (spec.mode === 'fx') processEffect(spec, manifest);
  else if (!wanted) { const was = ANALYZE; processBodyQuiet(spec); void was; } else processBody(spec, manifest);
}
// endWith: [sheet, drawing]: the move's last drawing does not match the stance it returns to, so it is replaced by
// that drawing of an already cut sheet (his base sprite), placed by its origin.
for (const spec of SHEETS) {
  if (!spec.endWith || ANALYZE || (ONLY && !ONLY.includes(spec.name))) continue;
  const m = manifest[spec.name].sprite, s = manifest[spec.endWith[0]].sprite;
  const out = decodePng(readFileSync(OUT + spec.name + '.png')), src = decodePng(readFileSync(OUT + spec.endWith[0] + '.png'));
  const x0 = (m.count - 1) * m.frameW;
  for (let y = 0; y < m.frameH; y++) for (let x = 0; x < m.frameW; x++) {
    const q = (y * out.width + x0 + x) * 4, sx = x - m.originX + s.originX, sy = y - m.originY + s.originY;
    const inside = sx >= 0 && sy >= 0 && sx < s.frameW && sy < s.frameH;
    const p = inside ? (sy * src.width + spec.endWith[1] * s.frameW + sx) * 4 : -1;
    for (let c = 0; c < 4; c++) out.data[q + c] = inside ? src.data[p + c] : 0;
  }
  writeFileSync(OUT + spec.name + '.png', encodePng(out));
  writeFileSync(PREVIEWS + spec.name + '.png', encodePng(contactSheet(out.data, out.width, out.height, m.count, { w: m.frameW, h: m.frameH }, { x: m.originX, y: m.originY }, false)));
  manifest[spec.name].swappedLast = spec.endWith;
  console.log(`${spec.name}: last drawing swapped for ${spec.endWith[0]} drawing ${spec.endWith[1] + 1}`);
}
if (FOOT.L && FOOT.E) { manifest._foot = { L: Math.round(FOOT.L), E: Math.round(FOOT.E), note: 'game px from his rear foot to his position, per stance; a move that changes stance moves him by E - L' }; console.log('foot offsets', JSON.stringify(manifest._foot)); }
if (!ANALYZE) writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 1)}\n`);

/** The idle is always measured (it sets the body size), even when only other sheets are asked for. */
function processBodyQuiet(spec) {
  const K = keyBody(readBody(spec));
  const mask = new Uint8Array(K.W * K.H);
  for (let i = 0; i < mask.length; i++) mask[i] = K.a[i] > 0.5 ? 1 : 0;
  const D = drawings(K.W, K.H, mask, spec.n, spec.rows ?? 1);
  const ms = D.boxes.map((_, i) => measureBody(K, D, i));
  if (spec.scaleRef) setScale(spec, ms);
  if (spec.footRef) FOOT[spec.set] = (median(ms.map((m) => m.upper - m.feet[0])) * hairScale(ms) * eFix(spec)) / RES;
}
