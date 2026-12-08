// Avner's Halved Moon super (Jay, Dec 2: "236236 super. if you hold the button down it'll spend the moon gauge for
// extra damage"; he picked spending one phase per stretch of holding). 236236S, level 1. During the blade raise after
// the super freeze the hold is checked three times; each time S is still held one Moon phase is spent. The cut then
// sends two half-moons (along the ground, up and forward), bigger and hitting more times per phase spent. The raise
// is the same length held or not, so holding never changes the super's timing. Engine: a timeline event's `when`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

// Halved Moon was replaced by Lunar's Advent (Jay, Dec 7): it is tested in its archived file.
const FILE = 'data/characters/_archive/avner_halved/avner.toska.json';
const A = loadChar(FILE);
const W = loadWorld(FILE, 'data/characters/malik/malik.toska.json');
W.battle.maxGapUnits = 0;
const IN = '2 3 6 2 3 6+S';
const TAP = `${IN} 5*140`, HOLD = `${IN} 5+S*90 5*60`;

function run(input, { stage = 3, meter = 40000, gap = 150 } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  g.players[0].meter = meter;
  g.players[0].vars.moonStage = stage;
  if (stage === 3) g.players[0].vars.moonUp = 99;
  const a = script(input), kinds = new Set(), hits = [];
  let frames = 0;
  for (let i = 0; i < a.length; i++) {
    step(g, [a[i], 0], W);
    if (g.players[0].state === 'halvedMoon') frames++;
    for (const q of g.projectiles) kinds.add(q.kind);
    for (const c of g.cues) if (c.type === 'hit' || c.type === 'counter') hits.push(c.move);
  }
  const p = g.players[0];
  return { g, p, kinds: [...kinds], hits, frames, dmg: 10000 - g.players[1].health };
}

test('236236S is Halved Moon, a level 1 super that costs a bar', () => {
  assert.equal(A.states.halvedMoon.move.kind, 'super');
  const r = run(TAP);
  assert.ok(r.frames > 0, 'it comes out');
  assert.ok(r.p.meter < 40000, 'a bar is spent');
  assert.equal(run(TAP, { meter: 0 }).frames, 0, 'no bar: no super');
});

test('a tap spends nothing: the plain cut and two plain half-moons', () => {
  for (const stage of [0, 1, 2, 3]) {
    const r = run(TAP, { stage });
    assert.equal(r.p.vars.moonStage, stage, `stage ${stage} kept`);
    assert.deepEqual(r.kinds.sort(), ['hmA0', 'hmG0']);
    assert.equal(r.hits[0], 'halvedMoon', 'the cut hits first');
  }
  assert.equal(run(TAP).p.vars.moonUp, 99, 'the Full Moon behind him stays');
});

test('holding spends one phase per check, never more than he has; spending from Full drops the Full Moon', () => {
  for (const stage of [0, 1, 2, 3]) {
    const r = run(HOLD, { stage });
    assert.equal(r.p.vars.moonStage, 0, `from ${stage}: all spent`);
    assert.equal(r.p.vars.moonSpent, stage, `from ${stage}: ${stage} spent`);
    assert.deepEqual(r.kinds.sort(), [`hmA${stage}`, `hmG${stage}`], 'the half-moons for that many');
  }
  assert.equal(run(HOLD).p.vars.moonUp, 0, 'Full spent: the moon behind him goes');
  // let go partway (the freeze is 40 frames; the checks come after it): what's spent stays spent
  for (const [held, left] of [[44, 3], [50, 2], [56, 1], [62, 0]]) {
    const r = run(`${IN} 5+S*${held} 5*120`);
    assert.equal(r.p.vars.moonStage, left, `held ${held} frames: Moon at ${left}`);
  }
});

test('holding never changes the super\'s timing', () => {
  const tap = run(TAP), hold = run(HOLD);
  assert.equal(hold.frames, tap.frames);
  assert.equal(A.states.halvedMoon.frames.length, 58);
});

test('damage grows with each phase spent; all three about doubles the super', () => {
  const d = [0, 1, 2, 3].map((n) => run(n ? HOLD : TAP, { stage: n }).dmg);
  assert.ok(d[0] < d[1] && d[1] < d[2] && d[2] < d[3], `grows (${d.join(' / ')})`);
  assert.ok(d[3] >= d[0] * 1.8 && d[3] <= d[0] * 2.3, `Full about doubles it (${d[0]} -> ${d[3]})`);
});

test('engine: an event\'s `when` is judged once, before its own changes (its addVar can\'t stop its setVar)', () => {
  // The first check from Full adds moonSpent 1 and clears moonUp in one event whose `when` asks for moonSpent 0.
  const r = run(`${IN} 5+S*50 5*120`);
  assert.equal(r.p.vars.moonSpent, 1);
  assert.equal(r.p.vars.moonUp, 0);
});
