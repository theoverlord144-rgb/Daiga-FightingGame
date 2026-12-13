// Avner's Riteful Air Crescents (Jay's brief, Dec 12: data/characters/avner/Avner_RitefulAirCrescents/
// Riteful_Air_Crescents_Brief.md and riteful_air_crescents.json). While Riteful, j.236 + L / M / H: coil, up-swipe
// (pop 1 on tick 7), blade high, down-slash (pop 2 on tick 14), a crescent thrown on ticks 9 and 16, then the hold
// pose (twinRfHold) until a button (not before 6 ticks of it; pressed earlier it is kept) or the ground. His height
// follows the preview's hip_dy_preview as one-frame speeds, set fresh whatever he was doing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const A = loadChar('data/characters/avner/avner.toska.json');
const W = loadWorld('data/characters/avner/avner.toska.json', 'tests/fixtures/dummy/dummy.toska.json');
// Slowed 30% (owner, Dec 12): brief tick t starts on game frame round((t - 1) x 1.3); in the log (counted from 1)
// the end of brief tick t is entry FRAME(t + 1).
const FRAME = (t) => Math.round((t - 1) * 1.3);
const K = (190 / 700) * 1.6; // the brief's art is drawn 1.6x smaller than its stated 700 px scale (owner: "extremely small")

/** Jump, wait, then j.236 + button; `after(tick)` gives Player 1's input from the move's first tick on. */
function run({ wait = 8, gap = 600, button = 'L', riteful = true, after = () => 0, steps = 120 } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(250);
  g.players[1].x = -px(250) + px(gap);
  const a = script(`8 5*${wait} 2 3 6+${button}`);
  const log = [];
  let start = -1, y0 = 0, before = 0, oppTop = 0;
  for (let i = 0; i < a.length + steps; i++) {
    if (i === a.length - 3 && riteful) g.players[0].riteful = 180;
    const tick = start >= 0 ? i - start + 1 : 0;
    step(g, [i < a.length ? a[i] : after(tick), 0], W);
    const p = g.players[0];
    oppTop = Math.max(oppTop, g.players[1].y);
    if (start < 0 && p.state.startsWith('twin')) { start = i; y0 = p.y; }
    if (start < 0) before = p.vy; // his vertical speed going into the move
    if (start >= 0) log.push({ tick: i - start + 1, state: p.state, dy: (p.y - y0) / 100, vy: p.vy, cues: g.cues.filter((c) => c.p === 0).map((c) => c.type + (c.name ? ':' + c.name : '')) });
  }
  return { g, log, before, oppTop, at: (t) => log[t - 1] };
}

test('Riteful j.236 L / M / H is the Riteful version; not Riteful it is the normal one', () => {
  for (const b of ['L', 'M', 'H']) {
    assert.equal(A.states[`twin${b}_rf`].duration, 21);
    assert.equal(A.states[`twin${b}_rf`].next, 'twinRfHold');
    assert.equal(run({ button: b }).at(1).state, `twin${b}_rf`);
    const plain = run({ button: b, riteful: false });
    assert.equal(plain.at(1).state, `twin${b}`);
    assert.ok(!plain.log.some((l) => l.state === 'twinRfHold'));
  }
  assert.equal(A.states.twinL.duration, 24, 'the normal version is unchanged');
});

test('two pops: he gains height from both, rising or falling when he started, as in the preview', () => {
  for (const wait of [4, 30]) { // early in the jump (rising) and late (falling)
    const r = run({ wait });
    assert.ok(r.before > 0 === wait < 15, `wait ${wait}: ${wait < 15 ? 'rising' : 'falling'} going in`);
    // the preview: 10 canvas px down by tick 6, 86 up by tick 11, 158 up by tick 17 (canvas px x 190/700 = game px)
    assert.ok(Math.abs(r.at(FRAME(7)).dy - -10 * K) < 1, `coil sinks (${r.at(FRAME(7)).dy})`);
    assert.ok(Math.abs(r.at(FRAME(12)).dy - 86 * K) < 1.5, `pop 1 (${r.at(FRAME(12)).dy})`);
    assert.ok(Math.abs(r.at(FRAME(18)).dy - 158 * K) < 1.5, `pop 2 (${r.at(FRAME(18)).dy})`);
  }
});

test('a crescent on brief ticks 9 and 16 (game frames 11 and 21), flying forward and down; once per jump', () => {
  const r = run();
  assert.deepEqual(r.log.filter((l) => l.cues.some((c) => c.startsWith('spawn'))).map((l) => l.tick), [FRAME(9) + 1, FRAME(16) + 1]);
  const d = W.chars[0].projectiles.rfCrescentA;
  assert.ok(d.speed > 0 && d.speedY < 0, 'forward and down');
  assert.equal(A.states.twinL_rf.move.perJump, 'twin', 'once per jump (kept from the normal version)');
});

test('the hold: no button = the pose to the ground; an attack pressed on the 2nd frame of the hold comes out on its 9th (8 frames of hold)', () => {
  const idle = run();
  const held = idle.log.filter((l) => l.state === 'twinRfHold');
  assert.ok(held.length > 6);
  assert.ok(idle.log.some((l) => l.state === 'land'), 'lands out of it');
  assert.equal(idle.log[idle.log.findIndex((l) => l.state === 'land') - 1].state, 'twinRfHold', 'held all the way down');

  const M = 32; // RAW.M
  const r = run({ after: (t) => (t === 23 ? M : 0) });
  const out = r.log.find((l) => l.tick > 22 && l.state !== 'twinRfHold');
  assert.equal(out.tick, 30);
  assert.equal(out.state, 'j.M');
});

test('its crescents pop a standing opponent up', () => {
  const r = run({ gap: 250 });
  assert.ok(r.log.some((l) => l.cues.includes('hit')));
  assert.ok(r.oppTop > px(10), 'off the ground');
});
