// Moon Trace + Waxing (Jay's brief, Nov 29; numbers are first guesses). Rules in src/core/moon.js (resolveMoons:
// the trace starts on a hit, waxing, damage; moveTrace: the trace plays and the Moon appears; moonProjectiles: a Half
// Moon stops two). Collision (Jay, same evening): the Moon has no body; only the opponent's attacks and projectiles
// damage it (Crescent 1, Half 2, Full never), his own never do; waxing = the opponent's hurtbox centre within 1.5x
// the Moon's width when his hit connects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const FILE = 'data/characters/_archive/avner_moon/avner.toska.json'; // the Moon kit, archived Dec 1 (Jay's three-part Rite replaced it)
const A = loadChar(FILE);
const W = loadWorld(FILE, 'tests/fixtures/dummy/dummy.toska.json');
W.battle.maxGapUnits = 0;
const M = A.moon;

/** Avner (P1, left) against the dummy (P2, right), `gap` px apart. `setup(g)` runs before the first frame. */
function run(p1, p2 = '', gap = 120, watch = () => {}, setup = () => {}) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  setup(g);
  const a = script(p1), b = p2 ? script(p2) : [];
  const cues = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const before = { state: g.players[0].state, frame: g.players[0].frame, x: g.players[0].x, y: g.players[0].y, facing: g.players[0].facing };
    step(g, [a[i] ?? 0, b[i] ?? 0], W);
    for (const c of g.cues) cues.push({ ...c, at: i });
    watch(g, i, before);
  }
  const of = (type, why) => cues.filter((c) => c.type === type && (why === undefined || c.why === why || c.key === why || c.move === why));
  return { g, cues, of };
}

test('5H, j.H and 4H carry a Moon Trace at the end of their smear drawing', () => {
  for (const [id, after] of [['5H', 17], ['j.H', 12], ['backHeavy', 26]]) { // j.H 12: Jay's Nov 30 brief holds its slash drawing 5 frames from frame 8 (was 14 on the Nov 29 timing)
    const t = A.states[id].move.moonTrace;
    assert.ok(t, `${id} traces`);
    assert.equal(t.after, after);
    // `after` is the last frame of the drawing with the smear (the drawing showing on its first active frame).
    const fr = A.states[id].frames;
    const smear = fr[A.states[id].move.startup - 1].sprite.index;
    assert.equal(fr[after].sprite.index, smear, `${id}: frame ${after} still shows the smear`);
    assert.notEqual(fr[after + 1].sprite.index, smear, `${id}: the next frame does not`);
  }
  assert.ok(!A.states['5L'].move.moonTrace && !A.states['5M'].move.moonTrace, 'no other normal traces');
});

test('a 5H that hits: the trace starts once the smear has ended, centred on it, and a Crescent appears 16 frames later', () => {
  let start = null;
  const r = run('5+H 5*80', '', 120, (g, i, before) => {
    if (g.cues.some((c) => c.type === 'moonTrace')) start = { i, ...before };
  });
  const [hit] = r.of('hit', '5H');
  const [tr] = r.of('moonTrace');
  assert.ok(hit && tr && tr.at > hit.at, 'the trace follows the hit');
  assert.equal(start.state, '5H');
  assert.equal(start.frame, 17, 'the frame before it started was the smear\'s last');
  const at = A.states['5H'].move.moonTrace.at;
  assert.equal(tr.x, start.x + start.facing * at[0], 'centred on the smear');
  assert.equal(tr.y, start.y + at[1]);
  const [sp] = r.of('moonSpawn', 'trace');
  assert.equal(sp.at - tr.at, M.traceFrames, '16 frames of trace, then the Moon');
  assert.deepEqual([sp.x, sp.y], [tr.x, tr.y], 'where the trace was');
  assert.equal(r.g.players[0].moon.ph, 1, 'a Crescent');
  let left = null;
  run('5+H 5*80', '', 120, (g) => { if (g.cues.some((c) => c.type === 'moonSpawn')) left = g.players[0].moon.left; });
  assert.equal(left, M.life, 'the same life as the Rite\'s');
});

test('no trace on a whiff or a block', () => {
  assert.equal(run('5+H 5*80', '', 500).of('moonTrace').length, 0, 'a whiff');
  const b = run('5+H 5*80', '3*80', 120); // down-back for the right-hand player
  assert.ok(b.of('block').length, 'blocked');
  assert.equal(b.of('moonTrace').length, 0);
});

test('j.H and 4H (Crescent Withdraw) trace too; their Moon appears where their swing passed', () => {
  const j = run('8 5*26 5+H 5*80', '', 60); // 26 (was 14): the redrawn j.H (Nov 29) swings at head height, so it reaches a standing fighter only late in the jump (waits 24-30)
  assert.equal(j.of('hit', 'j.H').length, 1);
  assert.equal(j.of('moonSpawn', 'trace').length, 1);
  assert.ok(j.of('moonSpawn', 'trace')[0].y > px(150), 'up in the air');
  const b = run('4+H 5*90', '', 100);
  assert.equal(b.of('hit', 'backHeavy').length, 1);
  assert.equal(b.of('moonSpawn', 'trace').length, 1);
});

test('no trace with a Moon out, during the cooldown, or twice in one combo', () => {
  // A Rite's Moon is out: 5H hits, no trace.
  const out = run('5+R 5*40 5+H 5*80', '', 120);
  assert.ok(out.of('hit', '5H').length);
  assert.equal(out.of('moonTrace').length, 0);
  // The cooldown runs: no trace.
  const cool = run('5+H 5*80', '', 120, () => {}, (g) => { g.players[0].moon.cool = 200; });
  assert.ok(cool.of('hit', '5H').length);
  assert.equal(cool.of('moonTrace').length, 0);
  // Once per combo: 5M into 5H traces; the same combo marked as having traced already (after 5M's first hit) does not.
  const chain = `5+M 5*15 ${Array(10).fill('5 5+H').join(' ')} 5*80`;
  const once = run(chain, '', 90);
  assert.ok(once.of('hit', '5H').length && once.of('hit', '5M').length, '5M into 5H, one combo');
  assert.equal(once.of('moonTrace').length, 1, 'the combo\'s 5H traces');
  let marked = false;
  const twice = run(chain, '', 90, (g) => { if (!marked && g.players[1].combo) { g.players[1].combo.used.moonTrace = 1; marked = true; } });
  assert.ok(twice.of('hit', '5H').length);
  assert.equal(twice.of('moonTrace').length, 0, 'the combo had used its trace');
  // A new combo later can trace again (once the first Moon is gone and the cooldown over).
  let traced = 0;
  run('5+H 5*80 5+H 5*80', '', 120, (g) => { traced += g.cues.filter((c) => c.type === 'moonTrace').length; if (g.players[0].moon.on) { g.players[0].moon.on = 0; g.players[0].moon.ph = 0; } });
  assert.equal(traced, 2, 'one per combo, two combos');
});

test('waxing: each of his hits with the opponent near the Moon adds 1 wax; 3 make it Half, with a pulse cue each', () => {
  // 5H leaves the Moon by the dummy; four jabs land near it.
  const r = run('5+H 5*60 5+L 5*14 5+L 5*14 5+L 5*14 5+L 5*40', '', 120);
  const wax = r.of('moonWax');
  assert.ok(wax.length >= 3, `waxed by the jabs (${wax.length})`);
  assert.deepEqual(wax.map((c) => c.wax), wax.map((_, i) => i + 1), 'one wax a hit');
  const half = r.of('moonHalf');
  assert.equal(half.length, 1);
  const third = wax[2];
  // Third wax turns it Half, unless the timer got there first.
  if (half[0].by === 'wax') { assert.equal(half[0].at, third.at); assert.equal(third.changed, 1); assert.equal(third.phase, 2); }
  else assert.ok(half[0].at <= third.at, 'the timer was first');
  assert.ok(r.of('hit', '5L').every((h) => r.of('moonWax').some((w) => w.at === h.at)), 'every jab waxed it');
});

test('waxing: 3 wax turn a Crescent Half and 6 turn it Full, sooner than the timer', () => {
  for (const [start, phase, cue] of [[2, 2, 'moonHalf'], [5, 3, 'moonFull']]) {
    // The Moon right on the dummy (5R from close), with `start` wax already; one jab adds the last.
    const r = run('5+R 5*40 5+L 5*30', '', 100, (g, i) => { if (i === 20) g.players[0].moon.wax = start; });
    const [w] = r.of('moonWax');
    assert.ok(w, 'the jab waxed it');
    assert.equal(w.phase, phase);
    assert.equal(w.changed, 1);
    const [c] = r.of(cue);
    assert.equal(c.by, 'wax');
    assert.ok(c.at - r.of('moonSpawn')[0].at < M.halfAt, 'before the timer would have');
  }
});

test('waxing checks distance: no wax when the opponent is far from the Moon; none once it is Full', () => {
  // 6R puts the Moon 280 px ahead; the dummy is 100 px away: his hurtbox centre is well past 1.5x the Moon's width.
  const far = run('6+R 5*48 5+L 5*30', '', 100);
  assert.ok(far.g.players[0].moon.on && far.of('hit', '5L').length, 'the jab lands with a Moon out');
  assert.equal(far.of('moonWax').length, 0);
  // Control: the same jab with the Moon right by the dummy (5R) waxes it.
  assert.equal(run('5+R 5*40 5+L 5*30', '', 100).of('moonWax').length, 1, 'near: it waxes');
  const full = run('5+R 5*40 5+L 5*30', '', 100, (g, i) => { if (i === 20) g.players[0].moon.wax = 6; });
  assert.equal(full.of('moonWax').length, 0, 'a Full Moon takes no more wax');
});

test('his own hitboxes and projectiles never damage his Moon', () => {
  // 5R's Moon is right where his 5H swings.
  const r = run('5+R 5*25 5+H 5*60', '', 500);
  assert.equal(r.of('moonShatter').length + r.of('moonStruck').length, 0);
  assert.equal(r.g.players[0].moon.on, 1);
});

test('breaking: a Crescent breaks on 1 opponent hit; a Half Moon on 2 (each hit counted once); Full never', () => {
  const cr = run('5+R 5*120', '5*22 5+H 5*60', 240);
  assert.equal(cr.of('moonShatter', 'broken').length, 1);
  // Half (3 wax given as it appears, so the timer's Full at 90 is far off): the dummy's first 5H only cracks it, his
  // second breaks it.
  const half = (g, i) => { if (i === 20) g.players[0].moon.wax = M.wax.half; };
  const h = run('5+R 5*200', '5*22 5+H 5*40 5+H 5*60', 240, half);
  assert.equal(h.of('moonHalf').length, 1, 'Half before the hits');
  const [st] = h.of('moonStruck');
  assert.ok(st && st.dmg === 1, 'the first hit cracks it');
  const [br] = h.of('moonShatter', 'broken');
  assert.ok(br && br.at > st.at, 'the second breaks it');
  assert.equal(h.of('moonStruck').length, 1, 'one hit (several active frames) counted once');
});

test('projectiles: a Crescent stops 1 and breaks; a Half Moon stops 2, then breaks (Full absorbing: moon.test.js)', () => {
  const cr = run('5*10 5+R 5*100', '2 1 4+L 5*120', 500);
  assert.equal(cr.of('moonShatter', 'projectile').length, 1);
  // Half: two orbs, both stopped; the second breaks it.
  // (the dummy's orb is one at a time: the second comes once the first is gone, still before the timer's Full at 90.)
  const h = run('5+R 5*200', '2 1 4+L 5*45 2 1 4+L 5*80', 400, (g, i) => { if (i === 20) g.players[0].moon.wax = M.wax.half; });
  assert.ok(h.of('moonHalf')[0].at < h.of('moonStruck', 'projectile')[0]?.at, 'Half before the first orb');
  assert.equal(h.of('moonStruck', 'projectile').length, 1, 'the first orb is stopped, the Moon holds');
  assert.equal(h.of('moonShatter', 'projectile').length, 1, 'the second is stopped and breaks it');
  assert.equal(h.of('hit').length, 0, 'neither orb reaches Avner');
});
