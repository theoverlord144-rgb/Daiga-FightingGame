// Avner's three-part Rite (Jay's Dec 1 brief, data/characters/avner/Avner_Brief_Dec1.md section 3; it replaces the
// Nov 29 placing Rites). R plays the Rite of his Moon's stage (the var moonStage: 0 Dark -> Rite 1, 1 Crescent ->
// Rite 2, 2 Half -> Rite 3, 3 Full = the summon armed, not built yet). Still holding R at the end of its opening =
// the charged version (a branch on `held`, fighter.js meets); only a charged Rite that hits moves the stage up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const FILE = 'data/characters/avner/avner.toska.json';
const A = loadChar(FILE);
const W = loadWorld(FILE, 'tests/fixtures/dummy/dummy.toska.json');
W.battle.maxGapUnits = 0;

/** Avner (P1, left) against the dummy (P2, right), `gap` px apart, Avner's Moon at `stage`. */
function run(p1, { gap = 90, stage = 0, p2 = '' } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  g.players[0].vars.moonStage = stage;
  const a = script(p1), b = p2 ? script(p2) : [];
  const cues = [], states = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    step(g, [a[i] ?? 0, b[i] ?? 0], W);
    for (const c of g.cues) cues.push({ ...c, at: i });
    states.push(g.players[0].state);
  }
  return { g, cues, states, hits: (move) => cues.filter((c) => c.type === 'hit' && c.move === move) };
}
const TAP = '5+R 5*70', HOLD = '5+R*20 5*60';

test('R plays the Rite of his Moon stage; at Full (the summon, not built yet) R does nothing', () => {
  for (const [stage, rite] of [[0, 'rite1'], [1, 'rite2'], [2, 'rite3']]) {
    const r = run(TAP, { gap: 400, stage });
    assert.ok(r.states.includes(rite), `stage ${stage}: ${rite}`);
    for (const other of ['rite1', 'rite2', 'rite3'].filter((x) => x !== rite)) assert.ok(!r.states.includes(other), `stage ${stage}: not ${other}`);
  }
  const full = run(TAP, { gap: 400, stage: 3 });
  assert.ok(!full.states.some((s) => s.startsWith('rite')), 'nothing at Full');
});

test('charging: let go of R before the opening ends = the quick version; still holding it = the charged one', () => {
  for (const rite of ['rite1', 'rite2', 'rite3']) {
    const stage = Number(rite.slice(-1)) - 1;
    const tap = run(TAP, { gap: 400, stage }), held = run(HOLD, { gap: 400, stage });
    assert.ok(tap.states.includes(`${rite}Go`) && !tap.states.includes(`${rite}Hold`) && !tap.states.includes(`${rite}GoC`), `${rite}: tapped`);
    assert.ok(held.states.includes(`${rite}Hold`) && held.states.includes(`${rite}GoC`) && !held.states.includes(`${rite}Go`), `${rite}: held`);
    // The charged one starts later by exactly its held charge pose.
    assert.equal(held.states.indexOf(`${rite}GoC`) - tap.states.indexOf(`${rite}Go`), A.states[`${rite}Hold`].frames.length, `${rite}: the charge's length`);
  }
  // The brief's holds: Rite 1's charge pose 8 / 15 charged, Rite 2's wind-up 6 / 15, Rite 3's coil 10 / 18.
  assert.equal(A.states.rite1.frames.length + A.states.rite1Hold.frames.length, 15);
  assert.equal(A.states.rite2Hold.frames.length + 6, 15);
  assert.equal(A.states.rite3Hold.frames.length + 10, 18);
});

test('only a charged Rite that hits moves the Moon up a stage', () => {
  const stage = (r) => r.g.players[0].vars.moonStage;
  // Rite 1: anti-air, rising; it launches.
  const c1 = run(HOLD, { stage: 0 });
  assert.equal(c1.hits('rite1GoC').length, 3, 'charged Rite 1 hits three times up his rise (Jay, Dec 1)');
  assert.equal(stage(c1), 1, 'Dark -> Crescent, once for all three hits');
  assert.equal(A.states.rite1GoC.move.launchType, 'hard');
  const u1 = run(TAP, { stage: 0 });
  assert.equal(u1.hits('rite1Go').length, 1, 'quick Rite 1 hits');
  assert.equal(stage(u1), 0, 'a quick one does not move it');
  assert.equal(stage(run(HOLD, { stage: 0, gap: 400 })), 0, 'nor a charged one that misses');
  assert.equal(stage(run(HOLD, { stage: 0, p2: '1*90' })), 0, 'nor one that is blocked');
  // Rite 2: charged, it wall-bounces.
  const c2 = run(HOLD, { stage: 1 });
  assert.equal(c2.hits('rite2GoC').length, 1);
  assert.equal(stage(c2), 2, 'Crescent -> Half');
  assert.ok(A.states.rite2GoC.move.wallBounce && !A.states.rite2Go.move.wallBounce, 'only the charged one wall-bounces');
  // Rite 3: charged, a hard knockdown, and the summon is armed (moonUp: its Full Moon stays up).
  const c3 = run(HOLD, { stage: 2 });
  assert.equal(c3.hits('rite3GoC').length, 1);
  assert.equal(stage(c3), 3, 'Half -> Full');
  assert.equal(c3.g.players[0].vars.moonUp, 99, 'armed');
  assert.equal(A.states.rite3GoC.move.knockdown, true);
  assert.equal(A.states.rite3Go.move.knockdown, false);
});

test('Rite 3 cuts both sides: it hits an opponent behind him', () => {
  const g = createGame(W);
  g.players[0].x = px(40); g.players[1].x = -px(40); // the dummy behind... and Avner facing away from him
  g.players[0].facing = 1; g.players[0].vars.moonStage = 2;
  const box = A.states.rite3GoC.move.hitboxes ?? A.states.rite3GoC.frames.find((f) => f.hit.length).hit;
  assert.ok(box.some((b) => b[0] < 0), 'its hitbox reaches behind him');
});

test('2M (low) cancels into Rite 1 on hit: the low confirm', () => {
  const r = run('2+M 2*14 5+R 5*70', { stage: 0 }); // R just after 2M's hit (frame 13)
  assert.equal(r.hits('2M').length, 1, '2M hits');
  assert.ok(r.states.includes('rite1'), 'into Rite 1');
  assert.ok(r.hits('rite1Go').length === 1, 'and it connects');
});
