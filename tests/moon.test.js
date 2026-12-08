// Avner's Moon kit, Phase 1 (owner's brief, Nov 29: docs/specs/avner-moon-kit.md; section 8 is the test list).
// The Moon's rules live in src/core/moon.js; every number comes from the `moon` block of his file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';

// Archived Dec 1 when Jay's three-part Rite replaced the placed Moon (Avner_Brief_Dec1.md): the Moon's rules stay in
// src/core/moon.js for the coming summon, tested against the kit as it was.
const FILE = 'data/characters/_archive/avner_moon/avner.toska.json';
const A = loadChar(FILE);
const W = loadWorld(FILE, 'tests/fixtures/dummy/dummy.toska.json');
W.battle.maxGapUnits = 0;
const M = A.moon;

/** Avner (P1, left) against the dummy (P2, right), `gap` px apart; returns the game, every cue by frame, and P1's states. */
function run(p1, p2 = '', gap = 400, watch = () => {}) {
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
  return { g, cues, states, at: (type, why) => cues.filter((c) => c.type === type && (why === undefined || c.why === why)).map((c) => c.at) };
}

// Jay, Nov 29 (Moon Trace + Waxing): the timer now goes Crescent → Half at 45 → Full at 90 (was Full at 45), and the
// Moon has no body (the touch hit is dropped). The trace and waxing are tested in moon-trace.test.js.
test('the Moon block: 210 frames of life, Half at 45 and Full at 90, a 60-frame cooldown, 60 frames per absorbed projectile', () => {
  assert.equal(M.life, 210);
  assert.equal(M.halfAt, 45);
  assert.equal(M.fullAt, 90);
  assert.deepEqual(M.wax, { half: 3, full: 6, range: (px(96) * 150) / 100 }, '3 / 6 wax, 1.5x its width');
  assert.deepEqual(M.breaks, { crescent: 1, half: 2 });
  assert.equal(M.traceFrames, 16);
  assert.ok(!('touch' in M) && !('touchFull' in M), 'no touch hit');
  assert.equal(M.cooldown, 60);
  assert.equal(M.absorbCost, 60);
  assert.equal(M.size, px(96), 'moonScale 96 px');
  assert.equal(M.box, (px(96) * 80) / 100, 'its box is 80% of its size');
  for (const k of ['5R', '2R', '6R', 'JR']) assert.ok(M.offsets[k], `a place for the ${k} Rite`);
  const raw = loadJSON(FILE);
  assert.deepEqual(raw.rite.moves, ['rite5R', 'rite2R', 'rite6R', 'riteJR']);
  assert.ok(!('relic' in raw), 'the lantern kit\'s relic is gone');
  // Phase 2 brought projectiles of its own (the Moon's specials); none of the lantern kit's is left.
  const lantern = Object.keys(loadJSON('data/characters/_archive/avner_lantern/avner.toska.json').projectiles);
  assert.ok(lantern.length && lantern.every((k) => !(k in (raw.projectiles ?? {}))), 'the lantern kit\'s projectiles are gone');
  assert.ok(loadJSON('data/characters/_archive/avner_lantern/avner.toska.json').relic, 'the lantern kit is archived whole');
});

test('5R draws the Moon on its startup frame; it turns Half 45 frames later, Full at 90, and fades after exactly 210 frames', () => {
  const r = run('5+R 5*300');
  const [spawn] = r.at('moonSpawn');
  assert.equal(spawn + 1, A.states.rite5R.move.startup, 'it appears on the Rite\'s startup frame');
  assert.deepEqual(r.at('moonHalf'), [spawn + M.halfAt]);
  assert.deepEqual(r.at('moonFull'), [spawn + M.fullAt]);
  assert.deepEqual(r.at('moonFade', 'expired'), [spawn + M.life], 'alive for 210 frames, the first one included');
  assert.equal(r.g.players[0].moon.cool, 0, 'no cooldown after a fade');
  // Each Rite puts it in its own place, the air one too.
  for (const [input, key] of [['2+R', '2R'], ['6+R', '6R'], ['8 5*8 5+R', 'JR']]) {
    const q = run(`${input} 5*40`);
    const c = q.cues.find((x) => x.type === 'moonSpawn');
    assert.ok(c, `${key} draws a Moon`);
    assert.equal(c.key, key);
  }
});

test('a Crescent breaks when the opponent strikes it, or when a projectile touches it (and stops that projectile)', () => {
  const hit = run('5+R 5*60', '5*22 5+H 5*40', 240);
  assert.equal(hit.at('moonShatter', 'broken').length, 1, 'struck by the dummy\'s 5H');
  assert.equal(hit.g.players[0].moon.on, 0);
  const pr = run('5*10 5+R 5*100', '2 1 4+L 5*120', 500);
  assert.equal(pr.at('moonShatter', 'projectile').length, 1, 'Spirit Orb breaks it');
  assert.equal(pr.at('hit').length, 0, 'and the orb never reaches Avner');
});

test('a Full Moon cannot be broken by attacks; each projectile it absorbs costs it 60 frames of life', () => {
  const hit = run('5+R 5*170', '5*111 5+H 5*40', 270);
  assert.equal(hit.at('moonShatter').length + hit.at('moonStruck').length, 0, 'the dummy\'s 5H on a Full Moon does nothing to it');
  assert.equal(hit.g.players[0].moon.on, 1);
  // Control: the same 5H from the same place reaches it; thrown while it is still a Crescent, it breaks it.
  assert.equal(run('5+R 5*170', '5*21 5+H 5*40', 270).at('moonShatter', 'broken').length, 1, 'the 5H does reach it');
  // The orb reaches it some frames after it turned Full; it would otherwise fade 120 frames later.
  const pr = run('5+R 5*220', '5*75 2 1 4+L 5*140', 500);
  const [full] = pr.at('moonFull'), [absorb] = pr.at('moonAbsorb');
  assert.ok(absorb > full, 'absorbed while Full');
  assert.equal(pr.at('hit').length, 0, 'the orb is gone');
  const spawn = pr.at('moonSpawn')[0];
  assert.deepEqual(pr.at('moonFade', 'expired'), [spawn + M.life - M.absorbCost], 'it fades 60 frames early');
});

test('one Moon at a time: a new Rite replaces the old one, which fades (no cooldown)', () => {
  const r = run('5+R 5*40 2+R 5*40', '', 400, (g) => assert.ok(g.players[0].moon.on <= 1));
  assert.equal(r.at('moonSpawn').length, 2);
  assert.equal(r.at('moonFade', 'replaced').length, 1);
  assert.equal(r.at('moonFade', 'replaced')[0], r.at('moonSpawn')[1], 'the old one goes the frame the new one comes');
});

test('cooldown: 60 frames after the Moon is broken or used, no Rite works; after a fade there is none', () => {
  // Broken by the orb, then a Rite 30 frames later (nothing) and another after the cooldown (a Moon).
  const r = run('5*10 5+R 5*60 5+R 5*50 5+R 5*60', '2 1 4+L 5*170', 500);
  const [broke] = r.at('moonShatter', 'projectile');
  const spawns = r.at('moonSpawn');
  assert.equal(spawns.length, 2, `only the Rite after the cooldown draws one (${spawns})`);
  assert.ok(spawns[1] >= broke + M.cooldown, 'not before the 60 frames are up');
  // The Rite itself cannot even start during the cooldown (it requires moonCool 0).
  const busy = run('5*10 5+R 5*45 5+R 5*5', '2 1 4+L 5*120', 500);
  assert.ok(!busy.states.slice(60).includes('rite5R'), 'the second Rite does not come out');
  // A Moon that fades leaves no cooldown: a Rite right after draws a new one.
  const fade = run(`5+R 5*${M.life + 25} 5+R 5*30`);
  assert.equal(fade.at('moonSpawn').length, 2);
});

test('the Moon has no body: the opponent walks through it untouched, at every phase (Jay, Nov 29: touch hit dropped)', () => {
  for (const wait of [20, 65, 110]) { // through a Crescent, a Half and a Full Moon
    let through = false;
    const r = run('5+R 5*180', `5*${wait} 4*100`, 300, (g) => {
      const m = g.players[0].moon, o = g.players[1];
      if (m.on && Math.abs(o.x - m.x) < px(20)) through = true;
    });
    assert.ok(through, `the dummy walks right through it (from frame ${wait})`);
    assert.equal(r.at('hit').length, 0, 'nobody is hit');
    assert.equal(r.at('moonShatter').length + r.at('moonStruck').length, 0, 'and it is not used or damaged');
  }
});
