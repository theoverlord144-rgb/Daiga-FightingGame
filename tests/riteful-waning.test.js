// Avner's Riteful Waning (Jay's brief, Dec 12: data/characters/avner/Avner_RitefulWaning/Riteful_Waning_Brief.md and
// riteful_waning.json). While Riteful, 214 + L / M / H plays the 31-frame back-turned thrust: hit frames 14-19 (ticks
// 15-20), drawings and effects placed from the brief's data, a 109 canvas px (29.6 game px) step forward on its last
// frame. Guard pierce: a block the blade's last fifth (the frame's `tip` boxes) touches is broken (the hit lands with
// the move's `tipBreak`); nearer, it is blocked; a parry still catches it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const A = loadChar('data/characters/avner/avner.toska.json');
const W = loadWorld('data/characters/avner/avner.toska.json', 'tests/fixtures/dummy/dummy.toska.json');
const RIGHT = 2;

function run({ gap = 180, riteful = true, guard = 0, button = 'L', dummy = null } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(100);
  g.players[1].x = -px(100) + px(gap);
  if (riteful) g.players[0].riteful = 180;
  const a = script(`2 1 4+${button} 5*70`);
  const states = [], cues = [];
  let startX = null;
  for (let i = 0; i < a.length; i++) {
    // the dummy holds back only from the step the thrust comes out (16), so it does not walk away first
    step(g, [a[i], dummy ? dummy(i) : i >= 16 ? guard : 0], W);
    const p = g.players[0];
    states.push(p.state);
    if (startX === null && p.state.startsWith('waning')) startX = p.x;
    for (const c of g.cues) if (c.p === 0 || c.type === 'catch' || c.type === 'parry') cues.push({ ...c, i, frame: p.frame, state: p.state });
  }
  return { g, states, cues, startX };
}

test('Riteful 214 plays the Riteful Waning for L, M and H; not Riteful it is the normal Waning', () => {
  for (const b of ['L', 'M', 'H']) {
    const st = A.states[`waning${b}_rf`];
    assert.ok(st, `waning${b}_rf exists`);
    assert.equal(st.duration, 31);
    const hit = st.frames.map((f, i) => (f.hit.length ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(hit, [14, 15, 16, 17, 18, 19], 'active on ticks 15-20');
    assert.equal(new Set(hit.map((i) => st.frames[i].hitId)).size, 1, 'one hit');
    assert.ok(run({ button: b }).states.includes(`waning${b}_rf`));
    const plain = run({ button: b, riteful: false }).states;
    assert.ok(plain.includes(`waning${b}`) && !plain.some((s) => s.endsWith('_rf')));
  }
  assert.equal(A.states.waningL.duration, 26, 'the normal Waning is unchanged');
});

test('he ends 109 canvas px (about 30 game px) ahead of where he started', () => {
  const r = run({ gap: 400 });
  assert.equal(r.g.players[0].state, 'idle');
  assert.equal(r.g.players[0].x - r.startX, px(29.6));
});

test('guard pierce: the tip breaks a block, one body-width closer it is blocked', () => {
  const far = run({ gap: 180, guard: RIGHT });
  const hitFar = far.cues.find((c) => ['hit', 'counter', 'witness', 'block'].includes(c.type));
  assert.equal(hitFar.type, 'hit', 'the tip zone broke the guard');
  assert.equal(hitFar.guardBreak, 1);
  assert.equal(hitFar.stun >= 30, true, 'stagger hitstun');

  const near = run({ gap: 95, guard: RIGHT });
  const hitNear = near.cues.find((c) => ['hit', 'counter', 'witness', 'block'].includes(c.type));
  assert.equal(hitNear.type, 'block', 'only the near four fifths: blocked');

  const clean = run({ gap: 180 }).cues.find((c) => c.type === 'hit');
  assert.ok(clean && !clean.guardBreak, 'an unblocked hit is a plain hit');
  assert.ok(clean.stun < 30);
});

test('a parry catches it even at the tip', () => {
  // the move's first active frame is about 17 steps after the button; parry (M+H) a few frames before it
  const MH = 32 | 64;
  const r = run({ gap: 180, dummy: (i) => (i === 14 ? MH : 0) });
  assert.ok(r.cues.some((c) => c.type === 'catch' || c.type === 'parry'), 'parried');
  assert.ok(!r.cues.some((c) => c.type === 'hit' || c.type === 'block'));
});
