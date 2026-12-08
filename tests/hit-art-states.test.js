// Optional hit states for drawings (Jay, Dec 7: Avner's launched and ground-bounce drawings). An S normal that launches
// a fighter standing on the ground puts one whose file has `hitLaunch` there (move field launchPose; it takes over from
// a tumble reaction); a ground bounce puts one with `hitBounce` there. Both act as hitAir (combo, tech out, Absolve,
// carry). Any other launch, and a fighter without them (the dummy), goes to hitAir as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const AVNER = 'data/characters/avner/avner.toska.json', DUMMY = 'tests/fixtures/dummy/dummy.toska.json';

/** P1 runs `p1` against P2, `gap` px apart; returns every state P2 was in. */
function seen(world, p1, gap) {
  const g = createGame(world); g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2);
  const out = new Set();
  for (const r of script(p1)) { step(g, [r, 0], world); out.add(g.players[1].state); }
  return out;
}

test('S normals carry launchPose; other moves do not', () => {
  const M = loadChar(DUMMY);
  assert.equal(M.states['5S'].move.launchPose, true);
  assert.equal(M.states.backHeavy.move.launchPose, false);
});

test('the dummy\'s 5S launching Avner off the ground shows his launched drawings (hitLaunch), even though 5S tumbles', () => {
  const s = seen(loadWorld(DUMMY, AVNER), '5+S 5*60', 80);
  assert.ok(s.has('hitLaunch') && !s.has('hitTumble') && !s.has('hitAir'), [...s].join(' '));
  const self = seen(loadWorld(DUMMY, DUMMY), '5+S 5*60', 80); // the dummy has no hitLaunch: the tumble as before
  assert.ok(self.has('hitTumble') && !self.has('hitLaunch'), [...self].join(' '));
});

test('a launch that is not an S normal (the dummy\'s 2M) is the plain air hit', () => {
  const s = seen(loadWorld(DUMMY, AVNER), '4+H 5*60', 120);
  assert.ok(s.has('hitAir') && !s.has('hitLaunch'), [...s].join(' '));
});

test('a ground bounce puts Avner in his bounce drawings (hitBounce)', () => {
  // Launched by the dummy's Back Heavy, with a ground bounce armed (as a bounce move would), he bounces when he comes down.
  const W = loadWorld(DUMMY, AVNER);
  const g = createGame(W); g.players[0].x = -px(60); g.players[1].x = px(60);
  const out = [];
  let armed = false;
  for (const [n, r] of script('4+H 5*120').entries()) { // a high launch: he needs the longer wait to come down
    step(g, [r, 0], W);
    if (g.players[1].state === 'hitAir' && !armed) { g.players[1].gbY = px(10); armed = true; }
    out.push(g.players[1].state);
    if (g.cues.some((c) => c.type === 'groundbounce')) assert.equal(g.players[1].state, 'hitBounce', 'frame ' + n);
  }
  assert.ok(out.includes('hitBounce'), out.join(' '));
});
