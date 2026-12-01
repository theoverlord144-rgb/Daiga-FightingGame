// Largos: the table of drawn sheets for the cutting tool (owner, Nov 29: the full set, 72 sheets from the chat).
//
//   node scripts/avner-prep.mjs --char largos [--only idle,5L] [--analyze]
//   node scripts/paint-fx.mjs largos <effect>     (his effects are painted, see-through, drawn with normal blending)
//
// Raw sheets: data/characters/largos/raw/Largos_<name>.png (webp from the chat saved as PNG). Every sheet is cut on its
// grid. Each is sized from his own body: ref = the height drawing 1 must have so its body area (white and blue light
// left out) matches the idle's at 205 px standing; the Feral sheets are 8% bigger (FERAL: he is bulkier there, his head
// the same size). lines = each row's ground line (drawing 1's feet, the same height in every row of the grid), so
// leaping drawings keep the height they were drawn at. Holds here are placeholders: the character file has the real ones.
export const MEASURE = 'area';
const R = (f) => `raw/Largos_${f}.png`;
// the back throw's slam drawings, stored mirrored: the engine turns him round when the hold ends (throwSwap)
const MIRROR_BACK = [1, 2, 3, 4, 5];
export const SHEETS = [
  { name: 'idle-ref', bb: true, scaleRef: true, stand: 190, grid: true, file: R('idle'), n: 12, rows: 3, lines: [365, 742, 1119], anchor: 'upper', holds: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  { name: 'idle', noEven: true, ref: [1, 206.9], bb: true, grid: true, file: R('Idle_v2'), n: 6, rows: 1, anchor: 'upper', holds: [10, 8, 10, 10, 8, 8] }, // owner, Dec 1: four drawings played 1-2-3-4-3-2
  { name: 'walk', ref: [1, 200.5], bb: true, grid: true, file: R('walk'), n: 12, rows: 3, lines: [273, 555, 838], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'walk-back', ref: [1, 210.4], bb: true, grid: true, file: R('walkback'), n: 12, rows: 3, lines: [368, 745, 1122], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { ref: [1, 154.4], bb: true, grid: true, file: R('dash'), n: 9, rows: 3, lines: [261, 543, 826], parts: [
    { name: 'dash', frames: [1, 2, 3, 4, 5, 6], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1] },
    { name: 'dash-stop', frames: [7, 8, 9], anchor: 'upper', holds: [1, 1, 1] },
  ] },
  { ref: [1, 180.1], bb: true, grid: true, file: R('backdash'), n: 9, rows: 3, lines: [370, 747, 1124], parts: [
    { name: 'backdash', frames: [1, 2, 3, 4, 5], anchor: 'upper', holds: [1, 1, 1, 1, 1] },
    { name: 'backdash-stop', frames: [6, 7, 8, 9], anchor: 'upper', holds: [1, 1, 1, 1] },
  ] },
  { ref: [1, 147.9], bb: true, grid: true, file: R('jump'), n: 9, rows: 3, lines: [376, 753, 1130], parts: [
    { name: 'jumpsquat', frames: [1], anchor: 'upper', holds: [1] },
    { name: 'jump', frames: [2, 3, 4, 5, 6], mode: 'air', holds: [1, 1, 1, 1, 1] },
    { name: 'fall', frames: [7, 8], mode: 'air', holds: [1, 1] },
    { name: 'land', frames: [9], anchor: 'upper', holds: [1] },
  ] },
  { name: 'crouch', ref: [1, 190], bb: true, grid: true, file: R('crouch_v2'), n: 6, rows: 2, anchor: 'upper', holds: [1, 1, 1, 1, 1, 1] },
  { ref: [1, 207.7], bb: true, grid: true, file: R('airdash'), n: 12, rows: 3, perRow: [4, 2, 6], parts: [
    { name: 'airdash', frames: [1, 2, 3, 4], mode: 'air', holds: [1, 1, 1, 1] },
    { name: 'airdash-end', frames: [5, 6], mode: 'air', holds: [1, 1] },
    { name: 'airdash-back', frames: [7, 8, 9, 10, 11, 12], mode: 'air', holds: [1, 1, 1, 1, 1, 1] },
  ] },
  { ref: [1, 220.3], bb: true, grid: true, file: R('block'), n: 6, rows: 2, lines: [555, 1120], parts: [
    { name: 'block-stand', frames: [1, 2], anchor: 'upper', holds: [1, 1] },
    { name: 'block-crouch', frames: [3, 4], anchor: 'upper', holds: [1, 1] },
    { name: 'block-air', frames: [5, 6], mode: 'air', holds: [1, 1] },
  ] },
  { ref: [1, 207.0], bb: true, grid: true, file: R('hit'), n: 8, rows: 2, lines: [563, 1128], parts: [
    { name: 'hit-stand', frames: [1, 2], anchor: 'upper', holds: [1, 1] },
    { name: 'hit-crouch', frames: [3, 4], anchor: 'upper', holds: [1, 1] },
    { name: 'hit-air', frames: [5, 6], mode: 'air', holds: [1, 1] },
    { name: 'tumble', frames: [7, 8], mode: 'air', holds: [1, 1] },
  ] },
  { name: 'knockdown', ref: [1, 213.2], bb: true, grid: true, file: R('knockdown'), n: 8, rows: 2, lines: [564, 1129], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'wakeup', ref: [1, 92.1], bb: true, grid: true, file: R('wakeup'), n: 8, rows: 2, lines: [496, 1061], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { ref: [1, 198.4], bb: true, grid: true, file: R('thrown'), n: 8, rows: 2, lines: [564, 1129], parts: [
    { name: 'thrown', frames: [1, 2], anchor: 'upper', holds: [1, 1] },
  ] },
  { name: 'throw-tech', ref: [1, 208.0], bb: true, grid: true, file: R('throwtech'), n: 8, rows: 2, lines: [409, 833], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { ref: [1, 199.1], bb: true, grid: true, file: R('throw_forward'), n: 12, rows: 3, lines: [281, 563, 846], parts: [
    { name: 'throw-forward', frames: [1, 2, 12], anchor: 'upper', holds: [1, 1, 1] },
    { name: 'throw-hold', frames: [3, 4, 5], anchor: 'upper', holds: [1, 1, 1] },
    { name: 'throw-finish', frames: [6, 7, 8, 9, 10, 11, 12], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1] },
  ] },
  { ref: [1, 194.4], bb: true, grid: true, file: R('throw_back'), n: 12, rows: 3, lines: [278, 560, 843], parts: [
    { name: 'throw-back', frames: [1, 2, 12], anchor: 'upper', holds: [1, 1, 1] },
    { name: 'throw-back-hold', frames: [3, 4, 5, 6], anchor: 'upper', holds: [1, 1, 1, 1] },
    { name: 'throw-back-finish', frames: [7, 8, 9, 10, 11, 12], anchor: 'upper', mirror: MIRROR_BACK, holds: [1, 1, 1, 1, 1, 1] },
  ] },
  { name: '5L', noEven: true, ref: [3, 196.3], bb: true, grid: true, file: R('5L_v2'), n: 4, rows: 1, anchor: 'upper', holds: [2, 3, 3, 8] },
  { name: '5M', ref: [1, 190], bb: true, grid: true, file: R('5M_v3'), n: 5, rows: 1, anchor: 'upper', holds: [2, 4, 2, 7, 10] },
  { name: '5H', noEven: true, ref: [1, 204.6], bb: true, grid: true, file: R('5H_v2'), n: 5, rows: 1, anchor: 'upper', holds: [3, 4, 6, 8, 15] },
  { name: '2H', ref: [1, 185.0], bb: true, grid: true, file: R('2H'), n: 12, rows: 3, lines: [281, 563, 846], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: '5S', noEven: true, ref: [1, 174], bb: true, grid: true, file: R('5S_v2'), n: 5, rows: 1, anchor: 'upper', holds: [4, 6, 8, 9, 10] },
  { name: '2M', noEven: true, ref: [1, 142.4], bb: true, grid: true, file: R('2M_v2'), n: 5, rows: 1, anchor: 'upper', holds: [2, 3, 2, 6, 13] },
  { name: '6M', noEven: true, keepLift: [3, 4], ref: [1, 153.9], bb: true, grid: true, file: R('6M_v3'), n: 5, rows: 1, anchor: 'upper', holds: [4, 8, 8, 7, 10] },
  { name: 'bear-trap', ref: [1, 207.9], bb: true, grid: true, file: R('4H'), n: 8, rows: 2, lines: [423, 847], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'jL', ref: [1, 202.8], bb: true, grid: true, file: R('jL'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'jM', ref: [1, 205.8], bb: true, grid: true, file: R('jM'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'jH', ref: [1, 194.2], bb: true, grid: true, file: R('jH'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  // j.S Cannonball Drop (owner, Nov 30; replaces the belly flop): the tuck and the drop in the air, then the crash and the get-up on the floor
  { ref: [1, 190], bb: true, grid: true, file: R('jS_cannonball'), n: 8, rows: 2, parts: [
    { name: 'jS', frames: [1, 2, 3, 4], mode: 'air', holds: [1, 1, 1, 1] },
    { name: 'jS-land', frames: [5, 6, 7, 8], anchor: 'upper', holds: [1, 1, 1, 1] },
  ] },
  { name: 'j2H', ref: [1, 203.1], bb: true, grid: true, file: R('j2H'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'bull-rush', ref: [1, 190], bb: true, grid: true, file: R('214_lariat'), n: 12, rows: 3, anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'cork', ref: [1, 192.0], bb: true, grid: true, file: R('cork'), n: 12, rows: 3, lines: [374, 751, 1128], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'toss', ref: [1, 191.4], bb: true, grid: true, file: R('toss'), n: 12, rows: 3, lines: [371, 748, 1125], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'rite-5', ref: [1, 190], bb: true, grid: true, file: R('5R_v2'), n: 8, rows: 2, anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'rite-2', ref: [1, 190], bb: true, grid: true, file: R('2R_v2'), n: 8, rows: 2, anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'rite-4', ref: [1, 190], bb: true, grid: true, file: R('4R_v2'), n: 8, rows: 2, anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'rite-6', ref: [1, 190], bb: true, grid: true, file: R('6R_v2'), n: 8, rows: 2, anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'rite-j', ref: [1, 190], bb: true, grid: true, file: R('jR_v2'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'last-call', ref: [1, 182.5], bb: true, grid: true, file: R('super1'), n: 16, rows: 4, lines: [211, 423, 635, 847], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { ref: [1, 191.2], bb: true, grid: true, rowCuts: [212, 425, 634], file: R('drink'), n: 16, rows: 4, lines: [211, 423, 635, 847], parts: [
    { name: 'drink', frames: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], anchor: 'upper', holds: Array(16).fill(1) },
    // the turn into Feral alone: the end of the level 3 Vial Barrage (owner, Nov 30)
    { name: 'feral-turn', frames: [9, 10, 11, 12, 13, 14, 15, 16], anchor: 'upper', holds: Array(8).fill(1) },
  ] },
  { name: 'comedown', ref: [1, 193.8], bb: true, grid: true, file: R('comedown'), n: 8, rows: 2, lines: [421, 845], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-idle', ref: [1, 202.8], bb: true, grid: true, file: R('feral_idle'), n: 8, rows: 2, lines: [411, 835], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-5L', ref: [1, 210.4], bb: true, grid: true, file: R('feral_5L'), n: 8, rows: 2, lines: [382, 806], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-5M', ref: [1, 209.0], bb: true, grid: true, file: R('feral_5M'), n: 8, rows: 2, lines: [395, 819], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-5H', ref: [1, 204.7], bb: true, grid: true, file: R('feral_5H'), n: 8, rows: 2, lines: [398, 822], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-2L', ref: [1, 195.0], bb: true, grid: true, file: R('feral_2L'), n: 8, rows: 2, lines: [384, 808], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-2M', ref: [1, 174.5], bb: true, grid: true, file: R('feral_2M'), n: 8, rows: 2, lines: [512, 1077], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-2H', ref: [1, 197.5], bb: true, grid: true, file: R('feral_2H'), n: 8, rows: 2, lines: [377, 801], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-5S', ref: [1, 206.9], bb: true, grid: true, file: R('feral_5S'), n: 8, rows: 2, lines: [410, 834], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-jL', ref: [1, 219.1], bb: true, grid: true, file: R('feral_jL'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-jM', ref: [1, 216.9], bb: true, grid: true, file: R('feral_jM'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'feral-jH', ref: [1, 209.2], bb: true, grid: true, file: R('feral_jH'), n: 8, rows: 2, mode: 'air', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'frenzy', ref: [1, 193.6], bb: true, grid: true, file: R('feral_frenzy'), n: 16, rows: 4, lines: [206, 418, 630, 842], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'pounce', ref: [1, 200.4], bb: true, grid: true, file: R('feral_pounce'), n: 12, rows: 3, lines: [272, 554, 837], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: 'rending-upper', ref: [1, 210.0], bb: true, grid: true, file: R('feral_upper'), n: 12, rows: 3, lines: [203, 415, 627], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { ref: [1, 187.6], bb: true, grid: true, file: R('feral_maul'), n: 16, rows: 4, lines: [211, 423, 635, 847], parts: [
    { name: 'maul-grab', frames: [1, 2, 3, 4], anchor: 'upper', holds: [1, 1, 1, 1] },
    { name: 'maul-savage', frames: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  ] },
  { name: '2L', noEven: true, ref: [1, 148.8], bb: true, grid: true, file: R('2L_v2'), n: 4, rows: 1, anchor: 'upper', holds: [2, 2, 3, 9] },
  { ref: [1, 196.2], bb: true, grid: true, file: R('bottle'), n: 12, rows: 3, lines: [281, 563, 846], parts: [
    { name: 'bottle-grab', frames: [1, 2, 3, 4], anchor: 'upper', holds: [1, 1, 1, 1] },
    { name: 'bottle-smash', frames: [5, 6, 7, 8, 9, 10, 11, 12], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  ] },
  { name: 'barrage', ref: [1, 190], bb: true, grid: true, file: R('super3_barrage'), n: 16, rows: 4, anchor: 'upper', holds: Array(16).fill(1) },
  { name: 'flask-swat', noEven: true, ref: [1, 206], bb: true, grid: true, file: R('6S_FlaskSwat_v2'), n: 5, rows: 1, anchor: 'upper', holds: [3, 4, 5, 10, 15] }, // 6S (owner, Nov 30: five single drawings)
  // owner, Nov 30: the air lariat's own drawings, and the lariat dash covered in each element (taken up from a spill)
  { name: 'air-lariat', ref: [1, 190], bb: true, grid: true, file: R('Air_Lariat'), n: 10, rows: 2, cuts: [[234, 495, 780, 1114], [356, 677, 953, 1232]], mode: 'air', holds: Array(10).fill(1) },
  { name: 'bull-rush-fire', ref: [1, 190], bb: true, grid: true, file: R('214_Lariat_Fire'), n: 12, rows: 3, anchor: 'upper', holds: Array(12).fill(1) },
  { name: 'bull-rush-frost', ref: [1, 190], bb: true, grid: true, file: R('214_Lariat_Frost'), n: 12, rows: 3, anchor: 'upper', holds: Array(12).fill(1) },
  { name: 'bull-rush-hex', ref: [1, 190], bb: true, grid: true, file: R('214_Lariat_Hex'), n: 12, rows: 3, anchor: 'upper', holds: Array(12).fill(1) },
  { name: 'feral-jS', ref: [1, 200], bb: true, grid: true, file: R('feral_jS'), n: 8, rows: 2, mode: 'air', holds: Array(8).fill(1) },
  { name: 'feral-5R', ref: [1, 200], bb: true, grid: true, file: R('feral_5R'), n: 8, rows: 2, anchor: 'upper', holds: Array(8).fill(1) },
  { name: 'feral-4H', ref: [1, 200], bb: true, grid: true, file: R('feral_4H'), n: 8, rows: 2, anchor: 'upper', holds: Array(8).fill(1) },
  { name: 'feral-2R', ref: [1, 200], bb: true, grid: true, file: R('feral_2R'), n: 8, rows: 2, anchor: 'upper', holds: Array(8).fill(1) },
  { ref: [1, 200], bb: true, grid: true, file: R('feral_jR'), n: 8, rows: 2, parts: [
    { name: 'feral-jR', frames: [1, 2, 3, 4, 5], mode: 'air', holds: [1, 1, 1, 1, 1] },
    { name: 'feral-jR-land', frames: [6, 7, 8], anchor: 'upper', holds: [1, 1, 1] },
  ] },
  { ref: [1, 184.6], bb: true, grid: true, file: R('feral_walk'), n: 16, rows: 4, lines: [206, 418, 630, 842], parts: [
    { name: 'feral-walk', frames: [1, 2, 3, 4, 5, 6, 7, 8], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
    { name: 'feral-walk-back', frames: [9, 10, 11, 12, 13, 14, 15, 16], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1, 1, 1] },
  ] },
  { ref: [1, 195.9], bb: true, grid: true, file: R('feral_dash'), n: 12, rows: 3, lines: [275, 557, 840], parts: [
    { name: 'feral-dash', frames: [1, 2, 3, 4, 5, 6], anchor: 'upper', holds: [1, 1, 1, 1, 1, 1] },
    { name: 'feral-dash-stop', frames: [7, 8], anchor: 'upper', holds: [1, 1] },
    { name: 'feral-back', frames: [9, 10, 11, 12], anchor: 'upper', holds: [1, 1, 1, 1] },
  ] },
  { ref: [1, 192.5], bb: true, grid: true, file: R('feral_crouchjump'), n: 12, rows: 3, lines: [268, 550, 833], parts: [
    { name: 'feral-crouch', frames: [1, 2, 3], anchor: 'upper', holds: [1, 1, 1] },
    { name: 'feral-jumpsquat', frames: [4], anchor: 'upper', holds: [1] },
    { name: 'feral-jump', frames: [5, 6, 7, 8], mode: 'air', holds: [1, 1, 1, 1] },
    { name: 'feral-fall', frames: [9, 10], mode: 'air', holds: [1, 1] },
    { name: 'feral-land', frames: [11, 12], anchor: 'upper', holds: [1, 1] },
  ] },
];

// even (owner, Nov 30: "his idle size is the target size"): every drawing of every sheet is brought to the idle's
// body size. A drawing's body area (motion swooshes, dust and white sparks left out) is compared with the idle's;
// stand = his normal body, feral = the Feral body (the idle's x FERAL). Each drawing by itself (single), so one big pose in a move is caught; see avner-prep.mjs.
const isFx = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mn > 200) return true; // white light, sparks
  if (mx > 110 && mx - mn < 45) return true; // grey / beige swooshes and dust
  if (b > r + 20 && mx > 120) return true; // blue light, frost
  return false;
};
// measured at 205 px: the idle 244-251 (median 246.5), the Feral idle 261-275; x 190/205 since the owner's Nov 30 resize; a drawing more than 3% off is brought back to that
// edge, never by more than 40% down or 40% up (the wake-up was drawn 50% too big, the knockdown 25% too small).
export const EVEN = { stand: 229, feral: 247.5, band: [0.97, 1.03], cap: [0.6, 1.4], single: true, skip: isFx };
const FERAL_SHEET = (sh) => /feral/.test(sh.file) || /^(primal|maul)/.test(sh.name ?? '');
for (const sh of SHEETS) if (!sh.noEven) sh.even = FERAL_SHEET(sh) && !/super3/.test(sh.file) ? 'feral' : 'stand'; // noEven: drawings already sized to one another by face (single-drawing sets)

// head (owner, Nov 30: "too big when he crouches", "the jump S sprite size is too big"): body area reads a folded body
// (crouching, tucked in the air) as smaller than it is, so those drawings came out with his head 20-30% bigger than the
// idle's. For those sheets alone, the size is set from his head (the black hair at the top of the figure against the
// idle's) on top of the area evening, never more than 20% down. Standing sheets keep the area measure: a head seen from
// above shows more hair, so the head measure reads them too big. The Feral sheets take their normal-form match's factor.
const F8 = (v, n = 8) => Array(n).fill(v);
const HEAD = {
  crouch: F8(0.8, 6), '2L': F8(0.82, 12), '2M': F8(0.8), '2H': F8(0.9, 12), jL: F8(0.8), jM: F8(0.8), jH: F8(0.82), j2H: F8(0.82),
  jR: F8(0.8), jS: [0.8, 1, 1, 1, 1, 1, 0.8, 0.8], block: [1, 1, 0.82, 0.82, 0.86, 0.86], hit: [1, 1, 0.92, 0.92, 1, 1, 1, 1],
  jump: [0.85, 1, 1, 1, 1, 1, 1, 1, 0.85],
  feral_crouchjump: [0.8, 0.8, 0.8, 0.85, 1, 1, 1, 1, 1, 1, 0.85, 0.85], feral_2L: F8(0.82), feral_2M: F8(0.8), feral_2H: F8(0.9),
  feral_jL: F8(0.8), feral_jM: F8(0.8), feral_jH: F8(0.82),
  // owner, Nov 30: the new j.S Cannonball and air vial toss came out too big (head 25-30% over the idle's)
  jS_cannonball: [0.79, 0.79, 0.79, 0.79, 0.82, 0.85, 0.86, 0.88], jR_v2: F8(0.82),
};
for (const sh of SHEETS) {
  const h = HEAD[sh.file.replace('raw/Largos_', '').replace('.png', '')];
  if (h) sh.scales = h.map((v, i) => v * (sh.scales?.[i] ?? 1));
}
// planted (owner, Nov 30: "he stays grounded when he does moves on the ground"): no ground move of his leaves the floor
// in the game, so every drawing of a ground sheet stands on it (feet on the line), whatever height it was drawn at;
// keepLift names the drawings that really are off the floor (the wake-up's flip).
for (const sh of SHEETS) { sh.planted = true; sh.scraps ??= 0.04; } // and scraps: bits of a neighbour at the cell's edge are dropped
SHEETS.find((sh) => sh.name === 'wakeup').keepLift = [3, 4];

// owner, Nov 30 (second pass): "his idle, command throw, jump S (way too big, especially when he's hitting the
// opponent), walk forward and back, jump, air dash forward and back, crouching heavy and launcher are too big": the
// whole of him is 190 px standing now (was 205, the idle's stand above), and these sheets come down further against
// the idle, set by eye on the line-up.
const SMALLER = { '214_Lariat_Frost': 0.8, walk: 0.95, walkback: 0.95, bottle: 0.9, jS: [0.92, 0.9, 0.82, 0.82, 0.82, 0.9, 0.92, 0.92], jump: 0.92, airdash: 0.92, '2H': 0.94, '5S': 0.94 };
for (const sh of SHEETS) {
  const f = SMALLER[sh.file.replace('raw/Largos_', '').replace('.png', '')];
  if (f === undefined) continue;
  sh.scales = Array.from({ length: sh.n }, (_, i) => (Array.isArray(f) ? f[i] : f) * (sh.scales?.[i] ?? 1));
}

// owner, Nov 30: the element lariat dashes shrank him during the charge (their fire, ice and smoke fooled the size
// measure); per-drawing factors set by eye against the plain Bull Rush, drawing for drawing.
const RUSH_FIX = {
  '214_Lariat_Fire': [1.03, 1.12, 1.18, 1.2, 1.2, 1.2, 1.2, 1.22, 1.22, 1.18, 1.08, 1.0],
  '214_Lariat_Frost': [1.15, 1.0, 1.0, 0.98, 0.98, 0.98, 0.98, 1.0, 1.0, 1.05, 1.12, 1.15],
  '214_Lariat_Hex': [1.05, 1.1, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.12, 1.06, 1.03],
};
for (const sh of SHEETS) {
  const f = RUSH_FIX[sh.file.replace('raw/Largos_', '').replace('.png', '')];
  if (f) sh.scales = f.map((v, i) => v * (sh.scales?.[i] ?? 1));
}
