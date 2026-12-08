// Avner's Moon kit, Phase 2: the specials (owner's brief, Nov 29: docs/specs/avner-moon-kit.md, section 4b-4d).
// 214 Waning through the Moon, 236 Lunar Stance and its follow-ups, j.236 Twin Crescents. The rules are in
// src/core/moon.js (moonMoves, moonProjectiles' throughMoon, moonSpawn "On"), fighter.js (warp toMoon) and
// combat.js (a state's guardFrom).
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

/** Avner (P1, left) against the dummy (P2, right), `gap` px apart. `watch(g, i, before)` sees every frame. */
function run(p1, p2 = '', gap = 400, watch = () => {}) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  const a = script(p1), b = p2 ? script(p2) : [];
  const cues = [], states = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const before = { state: g.players[0].state, frame: g.players[0].frame };
    step(g, [a[i] ?? 0, b[i] ?? 0], W);
    for (const c of g.cues) cues.push({ ...c, at: i });
    states.push(g.players[0].state);
    watch(g, i, before);
  }
  const of = (type, name) => cues.filter((c) => c.type === type && (name === undefined || c.name === name || c.move === name || c.why === name));
  return { g, cues, states, of };
}
const RITE = '5+R 5*40'; // 5R, then idle until it has recovered (the Moon is out 19 frames in)

test('214L through the Moon: the stab turns it into a beam (2 hits), a Full Moon into a longer one (3 hits); used up', () => {
  let cool = null;
  const r = run(`${RITE} 2 1 4+L 5*60`, '', 400, (g) => { if (cool === null && g.cues.some((c) => c.type === 'moonUse')) cool = g.players[0].moon.cool; });
  assert.equal(cool, M.cooldown, 'its cooldown starts');
  const [use] = r.of('moonUse');
  assert.equal(use?.name, 'moonBeam');
  assert.equal(r.of('moonShatter', 'used').length, 1, 'the Moon is used up');
  assert.equal(r.of('hit', 'moonBeam').length, 2);
  assert.equal(r.g.players[0].moon.on, 0);
  const full = run('5+R 5*105 2 1 4+L 5*60'); // Full at 90 frames on the timer since Nov 29 (was 45)
  assert.equal(full.of('moonUse')[0]?.name, 'moonBeamFull');
  assert.equal(full.of('hit', 'moonBeamFull').length, 3);
  const pb = A.projectiles;
  assert.ok(pb.moonBeamFull.hitbox[0][2] > pb.moonBeam.hitbox[0][2] && pb.moonBeamFull.hitbox[0][3] > pb.moonBeam.hitbox[0][3], 'longer and thicker');
  // It happens on the stab, not before: the same frame the stab is active.
  assert.ok(A.states.waningL.frames[use.at - r.states.indexOf('waningL')]?.hit.length, 'made on an active frame of the stab');
});

test('214M knocks the Moon forward as a slow projectile; 214H bursts it and launches anyone near it', () => {
  const m = run(`${RITE} 2 1 4+M 5*120`, '', 600);
  assert.equal(m.of('moonUse')[0]?.name, 'moonShot');
  assert.equal(m.of('hit', 'moonShot').length, 1, 'it flies across and hits');
  assert.ok(A.projectiles.moonShotFull.speed > A.projectiles.moonShot.speed, 'faster when Full');
  const h = run(`${RITE} 2 1 4+H 5*60`, '', 200);
  assert.equal(h.of('moonUse')[0]?.name, 'moonBurst');
  const burst = h.of('hit', 'moonBurst');
  assert.equal(burst.length, 1);
  assert.ok(A.projectiles.moonBurst.move.launcher, 'a launcher');
  assert.ok(A.projectiles.moonBurstFull.move.launch.y > A.projectiles.moonBurst.move.launch.y, 'higher when Full');
  // M and H quietly replace the shatter with their own effect; L shatters as usual.
  assert.equal(h.of('moonShatter', 'used')[0].quiet, 1);
  assert.equal(run(`${RITE} 2 1 4+L 5*60`).of('moonShatter', 'used')[0].quiet, 0);
});

test('214 with no Moon out is just the stab: nothing is made', () => {
  const r = run('2 1 4+L 5*40', '', 200);
  assert.ok(r.states.includes('waningL'));
  assert.equal(r.of('moonUse').length + r.of('spawn').length, 0);
});

test('236: dash slash then stab; the stab staggers on hit only, and he enters the Lunar Stance on hit and block', () => {
  let reacted = null;
  const r = run('2 3 6+L 5*60', '', 150, (g, i) => { if (g.cues.some((c) => c.type === 'hit') && g.players[1].state === 'crumple') reacted ??= i; });
  assert.equal(r.of('hit', 'lunarL').length, 2, 'both hits connect');
  assert.ok(reacted >= 0, 'the stab staggers (the system\'s crumple)');
  assert.ok(r.states.includes('lunarStance'));
  const b = run('2 3 6+L 5*60', '3*80', 150); // down-back: blocks without walking away
  assert.equal(b.of('block').length, 2, 'both blocked');
  assert.notEqual(b.g.players[1].state, 'crumple', 'no stagger on block');
  assert.ok(b.states.includes('lunarStance'), 'still into the stance');
  for (const k of ['lunarM', 'lunarH']) assert.equal(A.states[k].frames.length, A.states.lunarL.frames.length, `${k} is the same move`);
});

test('236 staggers once per combo: a stab in a combo that already staggered gives a normal hit', () => {
  // After the slash lands, the combo's stagger is marked spent (as after an earlier 236); the stab then lands.
  const after = [];
  run('2 3 6+L 5*60', '', 150, (g) => {
    if (!g.cues.some((c) => c.type === 'hit')) return;
    const d = g.players[1];
    after.push(d.state);
    if (after.length === 1) d.combo.crumple = 1;
  });
  assert.equal(after.length, 2, 'both hits land');
  assert.notEqual(after[1], 'crumple', 'no second stagger in the combo');
  assert.equal(W.system?.hitStates?.reactions?.crumple?.perCombo ?? 1, 1);
});

// The follow-up presses wait for the stance: 236's two hits freeze 3 + 4 frames longer since Nov 30 (specials feel pass),
// and the launch's own freeze 4 longer, so M watches 10 frames more for his air state.
test('Lunar Stance follow-ups: L slides them, M launches and ends in the air free, R draws the Moon on them', () => {
  const l = run('2 3 6+L 5*53 5+L 5*40', '', 150);
  assert.ok(l.of('hit', 'lunarStab').length && l.g.players[1].state !== 'idle', 'the stab hits');
  assert.equal(l.cues.find((c) => c.type === 'hit' && c.move === 'lunarStab').reaction ?? A.states.lunarStab.move.hitReaction, 'slide');
  const m = run('2 3 6+L 5*53 5+M 5*50', '', 150);
  assert.ok(m.of('hit', 'lunarRise').length, 'the launch hits');
  assert.ok(m.states.indexOf('fall') > m.states.indexOf('lunarRise'), 'he ends in his air state (free to act)');
  assert.equal(A.states.lunarRise.next, 'fall');
  // R: the Moon right on them; it does not pop on them while they are inside it.
  const rr = run('2 3 6+L 5*53 5+R 5*30', '', 150);
  const [sp] = rr.of('moonSpawn');
  assert.equal(sp?.key, 'On');
  assert.ok(Math.abs(sp.x - rr.g.players[1].x) < px(60), 'on the opponent');
  assert.equal(rr.of('moonShatter').length, 0, 'not popped on them');
});

test('Lunar Stance H: Moonstep with a Moon (out of the Moon, the Moon used up), a slow overhead without', () => {
  let moonX = null;
  const s = run('6+R 5*40 2 3 6+L 5*51 5+H 5*60', '', 600, (g) => { if (g.players[0].moon.on) moonX = g.players[0].moon.x; });
  const [w] = s.of('warp');
  assert.ok(w?.toMoon, 'he warps');
  assert.equal(w.x, moonX, 'to the Moon');
  assert.equal(s.of('moonShatter', 'step')[0]?.quiet, 1, 'the Moon is used up (Moonstep\'s own effect)');
  assert.ok(s.states.includes('lunarStep'));
  const o = run('2 3 6+L 5*53 5+H 5*60', '', 150);
  assert.ok(o.states.includes('lunarOverhead') && !o.states.includes('lunarStep'));
  assert.equal(A.states.lunarOverhead.move.guard, 'high', 'an overhead');
  assert.ok(A.states.lunarOverhead.move.startup > A.states.lunarStep.move.startup, 'slow');
});

test('no follow-up: the stance ends in the feint, which can block from its 4th frame', () => {
  const r = run('2 3 6+L 5*90', '', 600);
  const s = r.states.indexOf('lunarStance');
  assert.equal(r.states.indexOf('lunarFeint') - s, A.states.lunarStance.frames.length, 'after its 40 frames');
  assert.equal(A.states.lunarFeint.frames.length, 10);
  assert.equal(A.states.lunarFeint.guardFrom, 3);
  // the dummy walks in and jabs as the feint plays; Avner holds back.
  const meet = (at) => {
    let out = null;
    run('2 3 6+L 5*28 4*80', `4*${at} 5+L 5*40`, 600, (g, i, before) => {
      const c = g.cues.find((x) => x.type === 'hit' || x.type === 'block');
      if (c && out === null && before.state === 'lunarFeint') out = { type: c.type, frame: before.frame + 1 }; // the frame it was on when struck
    });
    return out;
  };
  const seen = [];
  for (let at = 64; at <= 76; at++) { const m = meet(at); if (m) seen.push(m); }
  assert.ok(seen.some((m) => m.type === 'hit' && m.frame < 3), 'hit in its first frames');
  assert.ok(seen.some((m) => m.type === 'block' && m.frame >= 3), 'blocked from its 4th');
  assert.ok(seen.every((m) => (m.type === 'block') === (m.frame >= 3)));
});

test('j.236 throws two crescents at the button\'s angles; one through the Moon becomes a Full Crescent and uses it up', () => {
  const r = run('9 5*6 2 3 6+L 5*80');
  assert.deepEqual(r.of('spawn').map((c) => c.name), ['twinL1', 'twinL2']);
  const P = A.projectiles;
  assert.ok(!P.twinL1.speedY && !P.twinL2.speedY, 'L: both straight forward');
  assert.ok(P.twinL1.spawn[1] !== P.twinL2.spawn[1], 'one high, one low');
  assert.ok(!P.twinM1.speedY && P.twinM2.speedY < 0, 'M: one forward, one diagonal down');
  assert.ok(P.twinH1.speedY < 0 && P.twinH2.speedY < 0 && Math.abs(P.twinH1.speedY) > P.twinH1.speed, 'H: both steeply down');
  const m = run(`${RITE} 9 5*6 2 3 6+L 5*80`);
  // Which of the two goes through depends on the Moon's height (5R: chest height since Nov 29, the low one).
  const full = m.of('moonUse')[0]?.name;
  assert.ok(full === 'twinL1Full' || full === 'twinL2Full', `a crescent turns Full (${full})`);
  assert.equal(m.of('moonShatter', 'used').length, 1);
  assert.ok(m.of('hit', full).length >= 2, 'more hits');
  assert.ok(P.twinL1Full.hits > P.twinL1.hits && P.twinL1Full.hitbox[0][2] > P.twinL1.hitbox[0][2]);
  assert.equal(m.of('moonUse').length, 1, 'the second crescent finds no Moon');
});
