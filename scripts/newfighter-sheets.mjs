// New Fighter (placeholder name): the table of drawn sheets for the cutting tool.
//
//   node scripts/avner-prep.mjs --char newfighter [--only idle] [--analyze]
//
// The owner's idle (Nov 28, redrawn the same day; the first is NewFighter_Idle_v1.png) sits beside sheets/ in data/characters/newfighter/ (1500 x 1123, on white, two rows of
// five). Only the idle is drawn so far. Drawn 190 px tall standing, the same as Avner. Holds: 9 frames each (owner, Nov 28: slower than the first 6)
// The fields are explained at the top of the table in avner-prep.mjs.
export const MEASURE = 'area';

const S = 190; // standing height in game px
export const SHEETS = [
  { name: 'idle', bb: true, scaleRef: true, stand: S, file: 'NewFighter_Idle.png', n: 10, rows: 2, anchor: 'upper', holds: [9, 9, 9, 9, 9, 9, 9, 9, 9, 9] },
];
