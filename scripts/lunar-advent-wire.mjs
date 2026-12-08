// One-time wiring of Avner's Lunar's Advent (Jay's brief, Dec 7: data/characters/avner/Avner_LunarsAdvent/) into his
// file in place of Halved Moon (archived whole in data/characters/_archive/avner_halved/). Edits the file's text, so the
// rest keeps its layout. Run once; after that edit the file by hand or in the editor (it refuses a second run).
import fs from 'node:fs';

const F = 'data/characters/avner/avner.toska.json';
let s = fs.readFileSync(F, 'utf8');
if (s.includes('"lunarAdvent0"')) throw new Error('already wired');

/** End (index after the closing brace) of the object starting at s[i] === '{'. */
function objEnd(i) {
  let depth = 0, str = false;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (str) { if (c === '\\') k++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return k + 1;
  }
  throw new Error('unbalanced');
}
/** Cut `, <key>: {...}` (an object member) or `, {...}` starting at the text `head`. */
function cut(head, withComma = true) {
  const at = s.indexOf(head);
  if (at < 0 || s.indexOf(head, at + 1) >= 0) throw new Error('not unique: ' + head);
  const open = s.indexOf('{', at + (head.startsWith('{') ? 0 : head.length - 1));
  let from = at;
  if (withComma) { from = s.lastIndexOf(',', at); if (s.slice(from + 1, at).trim()) throw new Error('no comma before ' + head); }
  const end = objEnd(open);
  s = s.slice(0, from) + s.slice(end);
  return from;
}

// The body sheet (avner-canvas-prep.mjs advent) and the drawings: 0 into freeze, 1 freeze, 2 dash, 3 slice 1, 4 spin,
// 5 slice 2, 6 raise, 7 judgment, 8 lower, 9 recovery.
const SHEET = { image: 'sheets/lunar-advent-new.png', columns: 10, rows: 1, count: 10, frameW: 960, frameH: 460, originX: 295, originY: 455, scale: 0.5 };
// Brief frames -> game frames: the super freeze (29) holds drawing 1 on frame 2 for 30 frames in all, so from the dash
// on a game frame is the brief's less 29. The hit branch starts on the dash (frame 3), so its frames are 3 less again.
const B = (b) => (b <= 2 ? b : b - 29);
const C = (b) => B(b) - 3;
const JUDGE = (n) => (n ? 12 + 8 * n + (n === 3 ? 30 : 0) : 0); // drawing 7's hold
const LOWER = (n) => (n ? 59 + JUDGE(n) : 55); // brief frame drawing 8 starts
const END = (n) => LOWER(n) + 5 + 30; // brief frames in all
const DASH = 315; // 1160 canvas px x 190 / 700
const SPOT = 149; // the opponent's feet, 550 canvas px in front of where he started
const CHEST = 119; // 440 canvas px up
const HOLD = { still: true, pose: 'hitStand' };

const slash1 = { damage: 900, hitstun: 30, untech: 40, blockstun: 20, hitstop: 0, pushbackHit: 0, pushbackBlock: 20, guard: 'mid', hitFx: 'slash', slashSize: 0.9, cutAngle: 0, sparkAt: CHEST };
const slash2 = { damage: 900, hitFx: 'slash', slashSize: 0.9, cutAngle: 10, sparkAt: CHEST, hitstop: 0 };
const cres = { damage: 330, hitFx: 'none', hitstop: 0, cutAngle: null };
const boom = { damage: 800 }; // the explosion (3 Moonrite)
const last = { hitReaction: 'hardKD', airReaction: 'hardKD', airHit: { x: 2, y: 6 }, untech: 40 };
const box = [[0, 0, 10, 10]]; // a remote hit's box (it lands wherever the opponent is)
const ghosts = (dash, fade) => ({ ghosts: [
  { drawing: 1, from: dash, alpha: [0.3, 0.3] },
  { drawing: 1, from: fade, alpha: [0.18, 0.15, 0.12, 0.09, 0.06, 0.03] },
  { drawing: 2, from: fade, alpha: [0.32, 0.27, 0.21, 0.16, 0.11, 0.05] },
] });

const moves = [], afterimages = {};
for (const n of [0, 1, 2, 3]) {
  const id = `lunarAdvent${n}`, hitId = `${id}Hit`;
  // The super: the freeze, the dash cut (hit 1, which takes hold of the opponent and goes on in the hit branch), then
  // on a miss or a block the rest plays out with slice 2 as a plain hit.
  moves.push({
    id, name: `Lunar's Advent (${n} Moonrite)`, input: '236236S', kind: 'super', level: 1, requires: { vars: { moonStage: [n, n] } },
    startup: 4, active: 2, recovery: END(0) - 29 - 5, ...slash1, lock: true, noFallOut: true, onHitState: hitId,
    hitboxes: [[0, 20, 330, 150]],
    sprite: { ...SHEET, holds: [END(0) - 29] },
    timeline: [
      { at: 0, setVar: { moonStage: 0, moonUp: 0 } }, // all of his Moonrite is spent at once
      { at: 0, sprite: 0 }, { at: 2, sprite: 1 }, { at: 2, superFlash: 29 }, { at: 3, sprite: 2 },
      { from: 0, to: 4, invuln: { strike: true, throw: true } }, { from: 3, to: 4, push: [] },
      { at: B(34), sprite: 3 }, { at: B(34), warp: { x: DASH, face: true } }, { at: B(42), sprite: 4 }, { at: B(45), sprite: 5 },
      { at: B(45), hit: [[0, 20, 190, 150]], hitProps: { ...slash2, ...last, hitstun: 30, blockstun: 16, pushbackBlock: 20, lock: false, onHitState: null } }, { at: B(45) + 2, hit: [] },
      { at: B(55), sprite: 8 }, { at: B(60), sprite: 9 },
    ],
  });
  // The hit branch: the opponent is held still, standing hit, where the brief puts them; slice 2, the crescents (2 per
  // Moonrite spent) and, at 3, the explosion; the last hit lets go with a hard knockdown.
  const t = [
    { at: 0, sprite: 2 }, { from: 0, to: C(LOWER(n)) - 1, invuln: { strike: true, throw: true } }, { from: 0, to: 1, push: [] },
    { at: 1, hold: { x: SPOT, pose: 'hitStand' } }, { at: 2, hold: HOLD },
    { at: C(34), sprite: 3 }, { at: C(34), warp: { x: DASH, face: true } }, { at: C(42), sprite: 4 }, { at: C(45), sprite: 5 },
  ];
  const hits = [C(45)];
  for (let p = 0; p < n; p++) {
    t.push({ at: C(65 + 8 * p), fx: 'adventCresA' }, { at: C(67 + 8 * p), fx: 'adventCresB' });
    hits.push(C(67 + 8 * p), C(69 + 8 * p));
  }
  if (n === 3) { t.push({ at: C(89), fx: 'adventBoom' }); hits.push(C(91)); }
  hits.forEach((h, i) => {
    const final = i === hits.length - 1;
    t.push({ at: h, hit: box, hitProps: { ...(i === 0 ? slash2 : cres), ...(n === 3 && final ? boom : {}), ...(final ? last : {}) } }, { at: h + 1, hit: [] });
    if (final) t.push({ at: h, hold: null });
  });
  if (n) t.push({ at: C(55), sprite: 6 }, { at: C(59), sprite: 7 });
  t.push({ at: C(LOWER(n)), sprite: 8 }, { at: C(LOWER(n) + 5), sprite: 9 });
  t.sort((a, b) => (a.at ?? a.from) - (b.at ?? b.from));
  moves.push({
    id: hitId, name: `Lunar's Advent (${n} Moonrite): the cuts`, neutral: false, kind: 'super', level: 1, remote: true, noFallOut: true,
    startup: C(45) + 1, active: 1, recovery: C(END(n)) - C(45) - 1, damage: 900, hitstun: 30, blockstun: 0, hitstop: 0, pushbackHit: 0, pushbackBlock: 0, guard: 'mid',
    hitboxes: box, sprite: { ...SHEET, holds: [C(END(n))] }, timeline: t,
  });
  afterimages[id] = ghosts(B(32), B(34));
  afterimages[hitId] = ghosts(0, C(34));
}

// Halved Moon out (the move, its half-moons, their opacities, its hidden var), Lunar's Advent in where it was.
const at = cut('{ "id": "halvedMoon"');
s = s.slice(0, at) + moves.map((m) => ', ' + JSON.stringify(m)).join('') + s.slice(at);
for (const k of ['hmG0', 'hmG1', 'hmG2', 'hmG3', 'hmA0', 'hmA1', 'hmA2', 'hmA3']) {
  cut(`"${k}": {`);
  s = s.replace(`, "${k}": 1`, '');
}
cut('"moonSpent": {');

// Effects: the crescents (left one first, right one 2 frames later, each turned 16 degrees outward) and the explosion,
// from the opponent's feet; additive cells on black from avner-canvas-prep.mjs advent.
const CRES = { image: 'sheets/advent-crescent.png', columns: 8, rows: 1, count: 8, frameW: 475, frameH: 537, originX: 236, originY: 440, scale: 0.5, additive: true };
const effects = {
  adventCresA: { at: [12, 0.5], onOpponent: true, behind: true, holds: [1, 1, 2, 2, 2, 3, 3, 3], sprite: { ...CRES, angle: 16 } },
  adventCresB: { at: [-12, 0.5], onOpponent: true, behind: true, holds: [1, 1, 2, 2, 2, 3, 3, 3], sprite: { ...CRES, angle: -16 } },
  adventBoom: { at: [0, 0.5], onOpponent: true, behind: true, holds: [2, 2, 3, 4, 4, 4, 5, 6], wash: { from: 2, to: 4, alpha: 0.2 },
    sprite: { image: 'sheets/advent-boom.png', columns: 8, rows: 1, count: 8, frameW: 538, frameH: 619, originX: 269, originY: 500, scale: 0.5, additive: true } },
};
const eAt = s.indexOf('"effects": {');
const eEnd = objEnd(s.indexOf('{', eAt)) - 1;
s = s.slice(0, eEnd).replace(/\s*$/, '') + Object.entries(effects).map(([k, v]) => `, "${k}": ${JSON.stringify(v)}`).join('') + ' ' + s.slice(eEnd);
s = s.replace('"opacity": {', '"opacity": {"adventCresA": 0.85, "adventCresB": 0.85, "adventBoom": 0.9, ');
const aAt = s.indexOf('"afterimages": {');
const aEnd = objEnd(s.indexOf('{', aAt)) - 1;
s = s.slice(0, aEnd) + Object.entries(afterimages).map(([k, v]) => `, "${k}": ${JSON.stringify(v)}`).join('') + s.slice(aEnd);

JSON.parse(s); // still a valid file
fs.writeFileSync(F, s);
console.log('wired', moves.map((m) => m.id).join(' '));
