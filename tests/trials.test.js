// Combo trials (Jay, Dec 31): the trial data and the checker (src/ui/trials.js). Every trial is played through
// with real inputs against the training dummy, the way the trial screen runs it, pressing buttons like a player
// (every other frame while the moment is right).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { createTraining, defaultSettings, OPTIONS } from '../src/ui/training/training.js';
import { createTrial, trialSettings, trialsFor, TRIALS } from '../src/ui/trials.js';
import { loadWorld, script } from './helpers.js';

const worlds = {};
const worldOf = (id) => (worlds[id] ??= loadWorld(`data/characters/${id}/${id}.toska.json`, 'data/characters/avner/avner.toska.json'));
const named = (id, name) => trialsFor(id).find((t) => t.name === name);

/**
 * Plays a trial. policy(p, o, game, f) says what to press: a key like '5+M' (pressed every other frame), a whole
 * script after '!' (fed once), or nothing. Returns the trial after `frames`.
 */
function play(id, trial, policy, frames = 420) {
  const world = worldOf(id);
  const tr = createTraining(world, trialSettings(defaultSettings(), trial));
  const t = createTrial(world, trial);
  const g = tr.newGame();
  const [p, o] = g.players;
  if (trial.gap != null) { p.x = -px(trial.gap / 2); o.x = px(trial.gap / 2); }
  let q = [];
  const fed = new Set();
  for (let f = 0; f < frames && !t.done; f++) {
    let raw = 0;
    if (q.length) raw = q.shift();
    else {
      const k = policy(p, o, g, f);
      if (k && k[0] === '!') { if (!fed.has(k)) { fed.add(k); q = script(k.slice(1)); raw = q.shift(); } }
      else if (k) raw = f % 2 ? script(k)[0] : script(k.split('+')[0])[0];
    }
    step(g, tr.inputs(g, [raw, 0]), world);
    tr.afterStep(g);
    t.update(g);
  }
  return t;
}
const first = (p, o, f, key) => (f >= 6 && f < 14 && p.state === 'idle' && !o.combo ? key : null);
const chain = (map) => (p) => (p.contact && map[p.state]) || null;

// How each trial is done. A trial without an entry here fails the test below: every trial must be shown possible.
const HOW = {
  augustus: {
    'Light chain': (p, o, g, f) => first(p, o, f, '5+L') ?? (p.state === '5L' && (o.combo?.hits ?? 0) < 3 ? '5+L' : chain({ '5L': '5+M', '5M': '5+S' })(p)),
    'Launch and air combo': (p, o, g, f) => first(p, o, f, '5+M') ?? chain({ '5M': '2+H', '2H': '9', 'j.M': '5+H' })(p) ?? (p.state === 'jump' && p.frame >= 3 ? '5+M' : null),
    'Ground Wire': (p, o, g, f) => (f === 6 ? '!6 2 3+L 5' : null),
    'Rod and pull': (p, o, g, f) => first(p, o, f, '5+M') ?? (p.state === 'plant' && p.frame >= 9 ? '!2 3 6+M 5' : p.state === 'idle' && o.combo ? '5+M' : chain({ '5M': '5+S', '5S': '5+R' })(p)),
    'The core combo': (p, o, g, f) => first(p, o, f, '5+M')
      ?? (p.state === 'plant' && p.frame >= 9 ? '!2 3 6+M 5' : p.state === 'idle' && o.combo ? '5+M' : null)
      ?? (p.state === '5M' && p.contact ? ((o.combo?.hits ?? 0) >= 3 ? '2+H' : '5+S') : chain({ '5S': '5+R', '2H': '9', 'j.M': '5+H', 'j.H': '5+R' })(p))
      ?? (p.state === 'jump' && p.frame >= 3 ? '5+M' : null),
  },
  neta: {
    'Chain into the launcher': (p, o, g, f) => first(p, o, f, '5+L') ?? chain({ '5L': '5+M', '5M': '5+H', '5H': '5+S' })(p),
    'Launcher air combo': (p, o, g, f) => first(p, o, f, '5+L') ?? chain({ '5L': '5+M', '5M': '5+H', '5H': '5+S', '5S': '9', 'j.M': '5+S' })(p) ?? (p.state === 'superJump' && p.frame >= 1 ? '5+M' : null),
    'Catalyst into Burial': (p, o, g, f) => (f === 6 ? '!2 1 4+L 5' : p.state.startsWith('turningSwipe') && p.frame >= 20 ? '5+R' : p.state === 'stanceEnter' && p.frame >= 4 ? '5+H' : null),
    'Back Heavy air combo': (p, o, g, f) => first(p, o, f, '5+L') ?? chain({ '5L': '5+M', '5M': '5+H', '5H': '4+H', backHeavy: '9', 'j.L': '5+M', 'j.M': '5+H' })(p) ?? (p.state === 'jump' && !o.combo?.used?.['j.L'] ? '5+L' : null),
    'The full route': (p, o, g, f) => first(p, o, f, '5+L') ?? chain({ '5L': '5+M', '5M': '5+H', '5H': '4+H', backHeavy: '9', 'j.L': '5+M', 'j.M': '5+S' })(p) ?? (p.state === 'jump' && !o.combo?.used?.['j.L'] ? '5+L' : null),
  },
};

test('trials are well formed: every step shows something and checks a real move, projectile or state of that character', () => {
  for (const [id, list] of Object.entries(TRIALS.characters)) {
    const def = worldOf(id).chars[0];
    assert.ok(list.length >= 3, id);
    for (const t of list) {
      assert.ok(t.name && t.text && t.steps.length >= 2, `${id}: ${t.name}`);
      assert.ok(t.steps[0].moves, `${id} ${t.name}: starts with a hit`);
      for (const [k, v] of Object.entries(t.dummy ?? {})) assert.ok(OPTIONS[k]?.includes(v), `${id} ${t.name}: dummy ${k}`);
      for (const s of t.steps) {
        assert.ok(s.show && (s.moves || s.states || s.note), `${id} ${t.name}: step ${s.show}`);
        for (const m of [...(s.moves ?? []), ...(s.states ?? [])]) assert.ok(def.states[m] || def.projectiles?.[m], `${id} ${t.name}: ${m}`);
      }
      for (const m of t.extra ?? []) assert.ok(def.states[m] || def.projectiles?.[m], `${id} ${t.name}: extra ${m}`);
    }
  }
});

test('every trial can be done: played with real inputs, each one clears in one go', () => {
  for (const [id, list] of Object.entries(TRIALS.characters)) {
    for (const trial of list) {
      const how = HOW[id]?.[trial.name];
      assert.ok(how, `${id}: "${trial.name}" has no worked answer in this test`);
      const t = play(id, trial, how);
      assert.ok(t.done, `${id}: "${trial.name}" stopped at step ${t.at + 1} (${trial.steps[t.at]?.show}) after ${t.drops} restarts`);
      assert.equal(t.drops, 0, `${id}: "${trial.name}" in one go`);
    }
  }
});

test('a trial starts over when the combo is dropped or a wrong hit lands, and extra hits of a multi-hit move are fine', () => {
  const trial = named('neta', 'Chain into the launcher');
  // 5L, 5M, then nothing: the combo ends and the trial starts over.
  const dropped = play('neta', trial, (p, o, g, f) => first(p, o, f, '5+L') ?? chain({ '5L': '5+M' })(p), 200);
  assert.ok(!dropped.done);
  assert.equal(dropped.at, 0);
  assert.equal(dropped.drops, 1);
  assert.ok(dropped.steps.every((s) => !s.done));
  // 5L then 5H (skipping 5M): a wrong hit.
  const wrong = play('neta', trial, (p, o, g, f) => first(p, o, f, '5+L') ?? chain({ '5L': '5+H', '5H': '5+S' })(p), 200);
  assert.ok(!wrong.done);
  assert.ok(wrong.drops >= 1);
  // A combo that does not open with the first step never starts the trial part-way.
  const late = play('neta', trial, (p, o, g, f) => first(p, o, f, '5+M') ?? chain({ '5M': '5+H', '5H': '5+S' })(p), 200);
  assert.equal(late.at, 0);
  // j.S hits four times: one step.
  const multi = play('neta', named('neta', 'Launcher air combo'), HOW.neta['Launcher air combo']);
  assert.ok(multi.done);
});

test('a character with no trials yet has an empty list', () => {
  assert.deepEqual(trialsFor('avner'), []);
});
