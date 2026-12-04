// sameHit (Nov 29): a timeline `hit` that only changes the shape of the hit already out, partway through the active
// frames: it keeps the hit's id, so it never strikes twice, and its own reach counts. (A new box on the first active
// frame needs no flag: the move's own box never had a frame to land on.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileCharacter } from '../src/core/character.js';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadJSON, script, SYSTEM } from './helpers.js';

/** The test fighter with its 5L (2 active frames) given a much longer box on its second active frame. */
function fighter(sameHit) {
  const f = loadJSON('tests/fixtures/fighter.toska.json');
  const m = f.moves.find((x) => x.id === '5L');
  const first = m.startup; // the second active frame
  m.timeline = [...(m.timeline || []), { from: first, to: first, hit: [[0, 40, 260, 80]], ...(sameHit ? { sameHit: true } : {}) }];
  return { c: compileCharacter(f, SYSTEM), first };
}

test('sameHit keeps the hit already out: one id across the active frames', () => {
  const { c, first } = fighter(true);
  const fr = c.states['5L'].frames;
  assert.ok(fr[first].hitId > 0);
  assert.equal(fr[first - 1].hitId, fr[first].hitId);
  assert.ok(fr[first].hit[0][2] > fr[first - 1].hit[0][2], 'the second active frame has the longer box');
  // Without the flag the same event is a second hit.
  const plain = fighter(false);
  assert.notEqual(plain.c.states['5L'].frames[plain.first - 1].hitId, plain.c.states['5L'].frames[plain.first].hitId);
});

function hits(c, gap) {
  const W = loadWorld(c, c);
  W.battle.maxGapUnits = 0;
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  let n = 0;
  for (const r of script('5+L 5*40')) { step(g, [r, 0], W); n += g.cues.filter((e) => e.type === 'hit' && e.p === 0).length; }
  return n;
}

test('sameHit strikes once up close and reaches further on its frame', () => {
  const { c } = fighter(true);
  assert.equal(hits(c, 70), 1, 'one hit, not one per box shape');
  assert.equal(hits(c, 220), 1, 'the longer box reaches where the move\'s own does not');
  const plain = fighter(false);
  assert.equal(hits(plain.c, 70), 2, 'control: without the flag it is two hits');
});
