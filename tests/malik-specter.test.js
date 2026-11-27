// Malik's level 3, Ancestral Specter (owner, Nov 27), and his Air Spirit Orb (j.236L).
// Super: 236236S, three bars; an 18-drawing transformation, invincible; then 10 seconds in which he walks slowly,
// cannot jump, glides instead of dashing, keeps his footing, takes half pushback, his normals are wall normals with
// armor through their startup, and R places up to three dormant trap orbs that wake when the opponent comes near,
// pull them in and burst; when the mode ends, every trap still waiting bursts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { RAW } from '../src/core/input.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const MALIK = loadChar('data/characters/malik/malik.toska.json');
const W = loadWorld(MALIK, MALIK);
const HIT = ['hit', 'counter', 'witness'];
function setup(gap = 300) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  return g;
}
const run = (g, s, p2 = '') => { const a = script(s), b = p2 ? script(p2) : []; for (let i = 0; i < Math.max(a.length, b.length); i++) step(g, [a[i] ?? 0, b[i] ?? 0], W); };
const specter = (g, who = 0) => { g.players[who].vars.specter = 600; g.players[who].state = 'specterIdle'; g.players[who].frame = 0; };

test('Specter: 236236S costs three bars, is invincible through the transformation, then runs for 600 frames', () => {
  const g = setup(400);
  const a = g.players[0];
  a.meter = 30000;
  run(g, '2 3 6 2 3 6+S');
  assert.equal(a.state, 'specter');
  assert.equal(a.meter, 0, 'three bars');
  const st = MALIK.states.specter;
  assert.equal(st.frames.length, 58);
  assert.ok(st.frames.slice(0, 57).every((f) => f.invStrike && f.invThrow), 'invincible through the transformation');
  for (let i = 0; i < 140 && a.vars.specter === 0; i++) step(g, [0, 0], W); // (the super flash freezes the game 40 frames)
  assert.ok(a.vars.specter > 590, 'the mode starts as he plants');
  for (let i = 0; i < 70; i++) step(g, [0, 0], W);
  assert.equal(a.state, 'specterIdle', 'he stands as the Specter');
  for (let i = 0; i < 600; i++) step(g, [0, 0], W);
  assert.equal(a.vars.specter, 0);
  assert.equal(a.state, 'idle', 'and back to himself when it ends');
});

test('Specter: he walks slower, cannot jump, and his dashes are short glides', () => {
  const walk = (on) => { const g = setup(600); g.players[0].x = -px(400); if (on) specter(g); const x0 = g.players[0].x; for (let i = 0; i < 40; i++) step(g, [RAW.RIGHT, 0], W); return g.players[0].x - x0; };
  const normal = walk(false), slow = walk(true);
  assert.ok(slow > 0 && slow <= normal * 0.65, `walks ${slow / 100} px against ${normal / 100}`);
  const g = setup(600);
  specter(g);
  const a = g.players[0];
  for (let i = 0; i < 20; i++) step(g, [RAW.UP, 0], W);
  assert.equal(a.y, 0, 'up does nothing');
  run(g, '5*3 6 5 6 5*2');
  assert.equal(a.state, 'specterDash');
  run(g, '5*40');
  run(g, '4 5 4 5*2');
  assert.equal(a.state, 'specterBack');
});

test("Specter: a hit that would knock him down or launch him leaves him on his feet, and he takes half the pushback", () => {
  const hitBy = (on, move) => {
    const g = setup(90);
    if (on) specter(g, 1);
    const d = g.players[1], x0 = d.x;
    run(g, move);
    let down = false, air = false;
    for (let i = 0; i < 40; i++) { step(g, [0, 0], W); down ||= d.state.startsWith('knockdown'); air ||= d.y > 0; }
    return { down, air, slid: d.x - x0, hit: d.health < MALIK.stats.health };
  };
  const sweep = hitBy(false, '2+H'), held = hitBy(true, '2+H');
  assert.ok(sweep.hit && held.hit);
  assert.ok(sweep.down, 'his 2H knocks a normal opponent down');
  assert.ok(!held.down && !held.air, 'but not the Specter');
  const lift = hitBy(false, '5+S'), stood = hitBy(true, '5+S');
  assert.ok(lift.air, 'the launcher sends a normal opponent up');
  assert.ok(!stood.air, 'but not the Specter');
  const push = hitBy(false, '5+L'), half = hitBy(true, '5+L');
  assert.ok(half.slid > 0 && half.slid <= push.slid * 0.6, `pushed ${half.slid / 100} px against ${push.slid / 100}`);
});

test('Specter: his normals are wall normals, reaching further and standing taller, with armor through their startup', () => {
  for (const id of ['5L', '5M', '5H', '2L', '2M', '2H']) {
    const base = MALIK.states[id], wall = MALIK.states['specter' + id];
    assert.ok(wall, id);
    const b = base.frames.find((f) => f.hit.length).hit[0], w = wall.frames.find((f) => f.hit.length).hit[0];
    assert.ok(w[0] + w[2] > b[0] + b[2], `${id}: reaches further`);
    assert.ok(w[3] >= b[3], `${id}: at least as tall`);
    assert.ok(wall.frames[0].armor >= 1, `${id}: armor in its startup`);
  }
  const g = setup(300);
  specter(g);
  run(g, '5+L');
  assert.equal(g.players[0].state, 'specter5L');
});

test('Specter traps: R places a dormant orb that wakes when the opponent comes near, pulls them in and bursts; three at most', () => {
  const g = setup(700);
  const a = g.players[0], d = g.players[1];
  specter(g);
  run(g, '5+R 5*40');
  const trap = () => g.projectiles.filter((q) => q.owner === 0 && q.kind === 'specterOrb');
  assert.equal(trap().length, 1);
  assert.equal(trap()[0].woke, -1, 'it waits');
  assert.equal(a.rite, 3, 'no Rite charge');
  // The opponent walks into it.
  let got = false, pulled = false, prev = d.x;
  for (let i = 0; i < 200 && !got; i++) {
    step(g, [0, RAW.LEFT], W);
    if (trap()[0]?.woke >= 0 && d.x < prev - px(5)) pulled = true;
    prev = d.x;
    got = g.cues.some((c) => HIT.includes(c.type) && c.p === 0);
  }
  assert.ok(got, 'it bursts on them');
  assert.ok(pulled, 'after pulling them in');
  // Four placed: three remain.
  const h = setup(900);
  specter(h);
  for (let k = 0; k < 4; k++) run(h, k % 2 ? '2+R 5*40' : '5+R 5*40');
  h.players[1].x = px(450);
  assert.equal(h.projectiles.filter((q) => q.owner === 0 && q.kind === 'specterOrb' && !q.end).length, 3);
});

test('Specter traps: when the mode ends, every waiting trap bursts', () => {
  const g = setup(900);
  specter(g);
  run(g, '5+R 5*40');
  g.players[0].vars.specter = 2;
  let burst = false;
  for (let i = 0; i < 60; i++) { step(g, [0, 0], W); burst ||= g.cues.some((c) => c.type === 'projectileEnd' && c.name === 'specterOrb' && c.why === 'burst'); }
  assert.ok(burst);
  assert.equal(g.projectiles.filter((q) => q.kind === 'specterOrb').length, 0);
});

test('Air Spirit Orb (j.236L): he hangs and throws an orb down and forward; once per jump', () => {
  const st = MALIK.states.airOrbL;
  assert.ok(st);
  const P = MALIK.projectiles.airOrbL;
  assert.ok(P.speed > 0 && P.speedY < 0, 'down and forward');
  const g = setup(500);
  const a = g.players[0];
  run(g, '8 5*7 2 3 6+L');
  assert.equal(a.state, 'airOrbL');
  let y0 = a.y, seen = false;
  for (let i = 0; i < 20; i++) { step(g, [0, 0], W); seen ||= g.projectiles.some((q) => q.kind === 'airOrbL'); if (i < 12) assert.equal(a.y, y0, 'he hangs'); }
  assert.ok(seen, 'the orb comes out');
  assert.equal(MALIK.commands.find((c) => c.move === 'airOrbL').perJump, 'airOrb');
});
