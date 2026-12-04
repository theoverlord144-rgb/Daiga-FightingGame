// Avner's 236 Crescent Throw and the 22R Lunar Stance (Jay's Dec 1 brief, data/characters/avner/Avner_Brief_Dec1.md).
// The crescent flies a baked path (`path`, written by scripts/arc-path.mjs: the core reads a table, never does
// trigonometry); L / M / H curl tighter to wider. Lunar Stance is now entered straight from 22R.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';
import { ARCS, arcPath, BOOMERANGS, boomerangPath } from '../scripts/arc-path.mjs';

const FILE = 'data/characters/avner/avner.toska.json';
const A = loadChar(FILE);
const W = loadWorld(FILE, 'data/characters/malik/malik.toska.json');
W.battle.maxGapUnits = 0;

function run(p1, { gap = 200, p2 = '', watch = () => {} } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  const a = script(p1), b = p2 ? script(p2) : [];
  const cues = [], states = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    step(g, [a[i] ?? 0, b[i] ?? 0], W);
    for (const c of g.cues) cues.push({ ...c, at: i });
    states.push(g.players[0].state);
    watch(g, i);
  }
  return { g, cues, states, of: (type, name) => cues.filter((c) => c.type === type && (c.name === name || c.move === name)) };
}

test('236 L / M / H throw their own crescent on frame 11 of the throw', () => {
  for (const b of ['L', 'M', 'H']) {
    const r = run(`2 3 6+${b} 5*60`, { gap: 600 });
    const [s] = r.of('spawn', `crescent${b}`);
    assert.ok(s, `${b}: thrown`);
    assert.equal(s.at - r.states.indexOf(`crescent${b}Throw`), 11, `${b}: on frame 11`);
  }
});

test('the crescent follows its baked path exactly, and the path is the brief\'s curl', () => {
  for (const b of ['L', 'M', 'H']) {
    const d = A.projectiles[`crescent${b}`];
    // the file's table is the one arc-path.mjs makes (in px; the game stores units)
    assert.deepEqual(d.path, arcPath(ARCS[`crescent${b}`], d.lifetime).map(([x, y]) => [px(x), px(y)]), `${b}: path up to date`);
    const seen = [];
    run(`2 3 6+${b} 5*80`, { gap: 900, watch: (g) => { const pr = g.projectiles.find((q) => q.kind === `crescent${b}`); if (pr) seen.push([pr.age, pr.x - pr.x0, pr.y - pr.y0]); } });
    assert.ok(seen.length > 20, `${b}: it flies`);
    for (const [age, x, y] of seen) { const q = d.path[Math.min(age, d.path.length - 1)]; assert.deepEqual([x, y], q, `${b} at age ${age}`); }
  }
  // tighter to wider: by frame 40, L has turned the most (highest up), H gone the farthest
  const at40 = (b) => A.projectiles[`crescent${b}`].path[40];
  assert.ok(at40('L')[1] > at40('M')[1] && at40('M')[1] > at40('H')[1], 'L curls up soonest');
  assert.ok(at40('H')[0] > at40('M')[0] && at40('M')[0] > at40('L')[0], 'H travels farthest');
  // it ends before curling back over his head
  for (const b of ['L', 'M', 'H']) { const p = A.projectiles[`crescent${b}`].path; assert.ok(p.every(([x], i) => i === 0 || x >= 0), `${b}: never behind him`); }
});

test('the crescent hits: a standing opponent 200 px away, and H reaches farther than L', () => {
  for (const b of ['L', 'M', 'H']) assert.equal(run(`2 3 6+${b} 5*80`).of('hit', `crescent${b}`).length, 1, `${b} hits at 200`);
  assert.equal(run('2 3 6+L 5*80', { gap: 300 }).of('hit', 'crescentL').length, 0, 'L falls short at 300');
  assert.equal(run('2 3 6+H 5*80', { gap: 300 }).of('hit', 'crescentH').length, 1, 'H reaches 300');
  // its trail: two fading echoes behind it, drawing only
  assert.deepEqual(A.projectiles.crescentL.echoes.map((e) => e.lag), [5, 10]);
});

// The Lunar Stance test that stood here ("22R goes straight into Lunar Stance") is gone with the stance: Jay's 22R
// Moonrise brief (Dec 1, data/characters/avner/Avner_22R_Moonrise_Brief.md) replaces it, a design change. The stance
// is archived in data/characters/_archive/avner_lunar/; 22R is tested in tests/moonrise.test.js.

// Riteful Crescent Throw (Jay, Dec 1: "characters who can't descend and extend their combos may need to spend an EX
// bar"; it was the EX, 236 + an attack button + S for one bar, until the Rite meter, Dec 4: now it is the 236 that
// comes out in the Riteful state after a Rite Cancel, which is what pays). A bigger crescent flies straight out 300 px, slows, and comes back past where
// it was thrown, like a boomerang (a baked `path`, scripts/arc-path.mjs boomerangPath). Five hits; it can pick a
// fighter up off a hard knockdown (otg); once it hits it carries them (projectile `carry`, combat.js moveProjectiles).
test('Riteful Crescent Throw: a boomerang, five hits, and carries the opponent out and back; only in the Riteful state', () => {
  const d = A.projectiles.crescentEX;
  assert.deepEqual(d.path, boomerangPath(BOOMERANGS.crescentEX, d.lifetime).map(([x, y]) => [px(x), px(y)]), 'path up to date');
  assert.equal(d.path[BOOMERANGS.crescentEX.turn][0], px(300), 'out 300 px');
  assert.ok(d.path.at(-1)[0] < 0, 'and back past where it was thrown');
  assert.ok(d.carry > 0 && d.move.otg && d.hits === 5);
  for (const b of ['L', 'M', 'H']) assert.equal(A.states[`crescent${b}Throw_rf`]?.move.riteful, true, `236${b} has a Riteful version`);
  // (The Riteful state is set by hand here, as a Rite Cancel leaves it: tests/rite-meter.test.js tests the cancel.)
  const fire = (riteful, input = '2 3 6+M 5*80') => {
    const g = createGame(W); g.players[0].x = -px(125); g.players[1].x = px(125); g.players[0].meter = 10000; g.players[0].riteful = riteful;
    const a = script(input), seen = [], xs = [];
    for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); seen.push(g.players[0].state); for (const c of g.cues) if (c.type === 'hit') xs.push(g.players[1].x); }
    return { g, seen, xs };
  };
  const ex = fire(60);
  assert.ok(ex.seen.includes('crescentMThrow_rf'), 'the Riteful version');
  assert.equal(ex.xs.length, 5, 'five hits');
  assert.equal(ex.g.players[0].riteful, 0, 'the Riteful state is used up');
  assert.ok(ex.g.players[0].meter >= 10000, 'no Devotion spent');
  assert.ok(ex.xs[2] > px(125) + px(100), 'carried out with it');
  assert.ok(ex.g.players[1].x - ex.g.players[0].x < px(160), `and back in front of him (${(ex.g.players[1].x - ex.g.players[0].x) / px(1)} px)`);
  for (const input of ['2 3 6+M 5*80', '2 3 6+MS 5*80']) {
    const plain = fire(0, input);
    assert.ok(!plain.seen.includes('crescentMThrow_rf') && plain.seen.includes('crescentMThrow'), `not Riteful: the plain throw (${input})`);
  }
});

test('j.M cancels into an air dash on hit (Jay\'s route: j.M, air dash, j.M)', () => {
  const ok = A.states['j.M'].cancels.some((w) => w.hit && !w.block && w.into.has('#dash'));
  assert.ok(ok);
});
