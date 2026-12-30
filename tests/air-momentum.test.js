// Air normal momentum (Jay's AIR NORMAL MOMENTUM brief, Nov 29; numbers are first guesses, all in Avner's file):
// each air normal pushes him forward on its first frame (capped), he falls at half gravity while he swings, and an
// air-to-air hit lifts him (x0.85 per earlier air hit this combo) and carries the opponent on with him. Jump-ins on a
// standing fighter, whiffs and blocks get no lift (Jay's yes: lift on air-to-air hits only). Landing keeps his
// forward speed 4 frames. Rules: enterState / move / land in fighter.js, applyStrike in combat.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px, pct } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const FILE = 'data/characters/avner/avner.toska.json';
const A = loadChar(FILE);
const W = loadWorld(FILE, 'tests/fixtures/dummy/dummy.toska.json');
W.battle.maxGapUnits = 0;
const AM = A.airMomentum;

/** Avner (P1) and the dummy (P2) `gap` px apart; `watch(g, i, before)` after each frame. */
function run(p1, p2 = '', gap = 80, watch = () => {}) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  const a = script(p1), b = p2 ? script(p2) : [];
  const hits = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const before = { ...g.players[0] };
    step(g, [a[i] ?? 0, b[i] ?? 0], W);
    for (const c of g.cues) if (c.type === 'hit' || c.type === 'block') hits.push({ ...c, at: i, A: { ...g.players[0] }, M: { ...g.players[1] } });
    watch(g, i, before);
  }
  return { g, hits };
}

test('the numbers are in his file: push / lift per air normal, and the shared rules', () => {
  assert.deepEqual(AM, { decay: 8500, extra: px(1), max: px(6), gravity: 5000, landKeep: 4 });
  assert.deepEqual(A.states['j.L'].move.airMomentum, { push: px(2), lift: px(4) });
  assert.deepEqual(A.states['j.M'].move.airMomentum, { push: px(2.5), lift: px(5) });
  assert.deepEqual(A.states['j.H'].move.airMomentum, { push: px(3), lift: px(2) });
  assert.equal(loadChar('tests/fixtures/dummy/dummy.toska.json').airMomentum, null, 'only Avner has it');
});

test('push: each air normal adds its forward speed on its first frame, hit or not', () => {
  for (const [b, id] of [['L', 'j.L'], ['M', 'j.M'], ['H', 'j.H']]) {
    let vx = null;
    run(`8 5*10 5+${b} 5*40`, '', 600, (g, i, before) => { if (before.state !== id && g.players[0].state === id) vx = g.players[0].vx; });
    assert.equal(vx, A.states[id].move.airMomentum.push, `${id}: from a straight-up jump`);
  }
  // A forward jump: the push adds to his jump speed.
  let jump = null, vx = null;
  run('9 5*10 5+M 5*40', '', 600, (g, i, before) => {
    const p = g.players[0];
    if (p.state === 'jump' && jump === null && p.vx) jump = p.vx;
    if (before.state !== 'j.M' && p.state === 'j.M') vx = p.vx;
  });
  assert.ok(jump > 0);
  assert.equal(vx, Math.min(jump + px(2.5), AM.max));
});

test('half gravity during startup and active frames, full in recovery', () => {
  const mv = A.states['j.H'].move;
  const g0 = A.stats.arcs.jump >> 8; // the normal jump's own gravity (movement.json), whole units; the leftover part adds 1 on some frames
  const drops = {};
  run('8 5*4 5+H 5*60', '', 600, (g, i, before) => {
    const p = g.players[0];
    if (before.state === 'j.H' && p.state === 'j.H' && p.frame === before.frame + 1) drops[p.frame] = before.vy - p.vy; // gravity of the frame he is on
  });
  assert.equal(drops[1], pct(g0, AM.gravity), 'startup');
  assert.equal(drops[mv.startup - 1 + mv.active - 1], pct(g0, AM.gravity), 'the last active frame');
  assert.ok([g0, g0 + 1].includes(drops[mv.startup - 1 + mv.active]), 'the first recovery frame');
});

test('an air-to-air hit lifts him by the move\'s lift; the opponent takes his forward speed and his lift + 1.0', () => {
  const { hits } = run('8 5*8 5+M 5*60', '8 5*80');
  const h = hits.find((x) => x.type === 'hit' && x.move === 'j.M');
  assert.ok(h, 'j.M hits the dummy in the air');
  assert.equal(h.A.vy, px(5), 'he rises at 5.0');
  assert.equal(h.A.airHits, 1);
  assert.equal(h.M.vx, h.A.vx, 'the dummy drifts with him');
  assert.equal(h.M.vy, px(5) + px(1), '1.0 faster up');
  assert.ok(h.A.hitstop > 0 && h.M.hitstop > 0, 'set during the freeze; they move when play resumes');
});

test('the air string: each earlier air hit shrinks the lift x0.85; forward speed capped at 6.0; the count resets on landing', () => {
  let landed = null;
  const { hits } = run('8 5*4 5+L 5*7 5+M 5*12 5+H 5*80', '8 5*80', 80, (g, i, before) => {
    const p = g.players[0];
    if (landed === null && before.y > 0 && p.y === 0) landed = { keep: p.landKeep, vx: p.landVx, n: p.airHits };
  });
  const lifts = hits.filter((x) => x.type === 'hit').slice(0, 3).map((x) => [x.move, x.A.vy, x.A.airHits, x.M.vy]);
  assert.deepEqual(lifts, [
    ['j.L', px(4), 1, px(5)],
    ['j.M', pct(px(5), 8500), 2, pct(px(5), 8500) + px(1)], // 4.25, the brief's example
    ['j.H', pct(pct(px(2), 8500), 8500), 3, pct(pct(px(2), 8500), 8500) + px(1)],
  ]);
  // j.H's crescent (its second hit, Jay Dec 1) lifts no one: airMomentum null in its hitProps, the count stays 3;
  // the opponent takes the crescent's own pop (up 12, Jay Dec 1: so his route's landing normals reach them).
  const crescent = hits.filter((x) => x.type === 'hit')[3];
  const pop = A.states['j.H'].frames.find((fr) => fr.hitProps?.airHit).hitProps.airHit.y; // (compiled: units already)
  assert.deepEqual([crescent.move, crescent.A.airHits, crescent.M.vy], ['j.H', 3, pop]);
  assert.equal(pop, px(12));
  assert.ok(crescent.A.vy < 0, 'he keeps falling');
  assert.equal(hits.at(-1).A.vx, AM.max, '2.0 + 2.5 + 3.0 = 7.5, capped at 6.0');
  assert.ok(landed, 'he lands');
  assert.deepEqual([landed.keep, landed.vx, landed.n], [4, AM.max, 0], 'speed kept for 4 frames; the air-hit count resets');
});

test('landing out of a pushed jump slides on 4 frames at his air speed, then stops; a plain jump stops dead', () => {
  for (const [s, slide] of [['9 5*30 5+M 5*80', true], ['9 5*80', false]]) {
    let landed = null;
    const xs = [];
    run(s, '', 900, (g, i, before) => {
      const p = g.players[0];
      if (landed === null && before.y > 0 && p.y === 0) landed = { vx: before.vx, x: p.x, i };
      else if (landed && i <= landed.i + 7) xs.push(p.x);
    });
    assert.ok(landed, s);
    const steps = xs.map((x, k) => x - (k ? xs[k - 1] : landed.x));
    if (slide) {
      assert.deepEqual(steps.slice(0, 4), [landed.vx, landed.vx, landed.vx, landed.vx], 'slides 4 frames (far from the dummy: nothing in the way)');
      assert.ok(steps.slice(4).every((d) => d === 0), 'then stops');
    } else assert.ok(steps.every((d) => d === 0), 'no air normal: stops on landing as before');
  }
});

test('no lift on a jump-in that hits a standing fighter, on a whiff or on a block', () => {
  // Jump-in on a standing the dummy (j.H late in the jump connects): his fall is untouched.
  const jin = run('8 5*26 5+H 5*80', '', 60).hits.find((x) => x.type === 'hit' && x.move === 'j.H');
  assert.ok(jin, 'the jump-in hits');
  assert.ok(jin.A.vy < 0, 'still falling');
  assert.equal(jin.A.airHits, 0);
  // Whiff: far away, no hit, no lift (the push still happens: tested above).
  let rose = false;
  run('8 5*8 5+M 5*60', '', 600, (g, i, before) => { if (before.state === 'j.M' && g.players[0].vy > before.vy) rose = true; });
  assert.ok(!rose, 'a whiff never lifts him');
  // Block: the dummy blocks in the air (up-back held).
  const blk = run('8 5*8 5+M 5*60', '8 6*80').hits.find((x) => x.type === 'hit' || x.type === 'block'); // P2 is on the right: 6 is back
  assert.ok(blk && blk.type === 'block', 'blocked in the air');
  // Early in his jump he still rises: compare with the same jump and j.M touching nobody.
  let free = null;
  run('8 5*8 5+M 5*60', '', 900, (g, i) => { if (i === blk.at) free = g.players[0].vy; });
  assert.equal(blk.A.vy, free, 'no lift: his speed is what it would be with nobody there');
  assert.equal(blk.A.airHits, 0);
});

test('the air-hit count resets when the combo ends, even with him still in the air', () => {
  let seen = null, freed = false;
  run('8 5*8 5+M 5*80', '8 5*80', 80, (g) => {
    const [p, m] = g.players;
    if (!freed && p.airHits === 1 && m.hitstop === 0) { m.state = 'idle'; m.frame = 0; m.y = 0; m.vx = m.vy = 0; freed = true; return; } // the dummy gets free
    if (freed && seen === null) seen = { n: p.airHits, y: p.y };
  });
  assert.ok(freed);
  assert.ok(seen.y > 0, 'still in the air');
  assert.equal(seen.n, 0);
});
