// Block pushback (Jay, Dec 31): battle.json blockPushbackPct scales every blocked attack's own pushback, with one
// share for a blocker on the ground and one for a blocker in the air.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { RAW } from '../src/core/input.js';
import { loadWorld, loadJSON } from './helpers.js';

/** P1's 5L blocked by P2 (guarding on the spot, or jumping first): how far P2 was pushed, px. */
function pushed(share, air) {
  const W = loadWorld();
  W.battle = { ...W.battle, blockPushbackPct: share };
  const g = createGame(W), [a, d] = g.players;
  a.x = -3000; d.x = 3000; d.holdGround = 1;
  let from = null;
  for (let f = 0; f < 120; f++) {
    step(g, [f === (air ? 4 : 10) ? RAW.L : 0, air && f < 2 ? RAW.UP : RAW.RIGHT], W);
    if (from === null && g.cues.some((c) => c.type === 'block')) { from = d.x; assert.equal(d.state, air ? 'blockAir' : 'blockStand'); }
    if (from !== null && !d.state.startsWith('block')) return (d.x - from) / 100;
  }
  assert.fail('the attack was never blocked');
}

test('block pushback: the ground share scales a blocked attack\'s pushback, and leaves it alone at 100%', () => {
  const plain = pushed(undefined, false);
  assert.ok(plain > 0, 'a blocked attack pushes the blocker back');
  assert.equal(pushed({ ground: 10000, air: 10000 }, false), plain);
  assert.equal(pushed({ ground: 20000, air: 10000 }, false), plain * 2);
  assert.equal(pushed({ ground: 10000, air: 30000 }, false), plain, 'the air share does not touch a ground block');
});

test('block pushback: a blocker in the air uses the air share', () => {
  const plain = pushed({ ground: 10000, air: 10000 }, true);
  assert.ok(plain > 0, 'an air block is pushed back too');
  assert.equal(pushed({ ground: 30000, air: 10000 }, true), plain);
  assert.equal(pushed({ ground: 10000, air: 20000 }, true), plain * 2);
});

test('block pushback: the game\'s shares are 140% on the ground and 150% in the air', () => {
  assert.deepEqual(loadJSON('data/system/battle.json').blockPushbackPct, { ground: 14000, air: 15000 });
});
