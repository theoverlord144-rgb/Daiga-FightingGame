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

test('Specter: his normals are wall normals, standing taller than his own, with armor through their startup, drawn as the Specter', () => {
  // (Owner, Nov 27, second batch: the Specter's own drawings for 5L, 5M, 5H, 2L and 2M. Their boxes sit on the giant
  // limbs as drawn, which are no longer than his own reach in every case, so only height is compared now.)
  for (const id of ['5L', '5M', '5H', '2L', '2M', '2H']) {
    const base = MALIK.states[id], wall = MALIK.states['specter' + id];
    assert.ok(wall, id);
    const b = base.frames.find((f) => f.hit.length).hit[0], w = wall.frames.find((f) => f.hit.length).hit[0];
    assert.ok(w[3] >= b[3], `${id}: at least as tall`);
    assert.ok(wall.frames[0].armor >= 1, `${id}: armor in its startup`);
    if (id !== '2H') assert.equal(MALIK.sheets[wall.frames[0].sprite.sheet].image, `sheets/specter-${id}.png`, `${id}: his Specter drawings`);
  }
  const g = setup(300);
  specter(g);
  run(g, '5+L');
  assert.equal(g.players[0].state, 'specter5L');
});

test('Specter traps: 5R places a dormant orb that wakes when the opponent comes near, pulls them in and bursts; three at most; each costs a Rite charge', () => {
  const g = setup(700);
  const a = g.players[0], d = g.players[1];
  specter(g);
  run(g, '5+R 5*40');
  const trap = () => g.projectiles.filter((q) => q.owner === 0 && q.kind === 'specterOrb');
  assert.equal(trap().length, 1);
  assert.equal(trap()[0].woke, -1, 'it waits');
  assert.ok(a.rite < 3, 'a Rite charge');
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
  // Four placed (waiting for a charge between them): three remain.
  const h = setup(900);
  specter(h);
  for (let k = 0; k < 4; k++) run(h, '5+R 5*90');
  h.players[1].x = px(450);
  assert.equal(h.projectiles.filter((q) => q.owner === 0 && q.kind === 'specterOrb' && !q.end).length, 3);
});

test('Specter seal: 2R seals a dome trap into the floor ahead; it waits until a grounded opponent steps on it, then the dome bursts up under them', () => {
  const g = setup(700);
  const d = g.players[1];
  specter(g);
  run(g, '2+R 5*40');
  const seal = () => g.projectiles.find((q) => q.owner === 0 && q.kind === 'specterSeal');
  assert.ok(seal(), 'the seal is down');
  assert.equal(seal().y, 0, 'on the floor');
  assert.equal(seal().woke, -1, 'it waits');
  // A jump over it does not set it off.
  d.y = px(120); d.state = 'jump';
  for (let i = 0; i < 3; i++) step(g, [0, 0], W);
  d.x = seal().x; d.y = px(120);
  step(g, [0, 0], W);
  assert.equal(seal()?.woke, -1, 'not from the air');
  // Walked onto: it wakes and bursts.
  const h = setup(700);
  specter(h);
  run(h, '2+R 5*40');
  let got = false, up = false;
  for (let i = 0; i < 200 && !got; i++) { step(h, [0, RAW.LEFT], W); got = h.cues.some((c) => HIT.includes(c.type) && c.p === 0); }
  for (let i = 0; i < 20; i++) { step(h, [0, 0], W); up ||= h.players[1].y > 0; }
  assert.ok(got, 'it bursts on them');
  assert.ok(up, 'and lifts them');
});

test("Warden's Toll: 4R claps, hits close all round him, and wakes every trap he has waiting at once", () => {
  const g = setup(900);
  const a = g.players[0];
  specter(g);
  run(g, '5+R 5*90');
  run(g, '2+R 5*90');
  assert.equal(g.projectiles.filter((q) => q.owner === 0 && q.woke === -1).length, 2);
  run(g, '4+R');
  assert.equal(a.state, 'specterToll');
  let woke = -1;
  for (let i = 0; i < 30; i++) { step(g, [0, 0], W); if (woke < 0 && g.projectiles.filter((q) => q.owner === 0).every((q) => q.woke >= 0)) woke = a.frame; }
  assert.ok(woke > 0, 'both traps woke');
  assert.equal(MALIK.states.specterToll.frames[woke].sprite.index + 1, 7, 'on the clap (drawing 7)');
  const box = MALIK.states.specterToll.frames.find((f) => f.hit.length).hit[0];
  assert.ok(box[0] < 0 && box[0] + box[2] > 0, 'its ring hits behind and in front');
  // Outside the mode, 4R is still Colossus Clap.
  const h = setup(300);
  run(h, '4+R');
  assert.equal(h.players[0].state, 'rite_4');
});

test('Specter: his Rite charges come back three times as fast while he is the Specter', () => {
  const refill = (on) => { const g = setup(900); const a = g.players[0]; if (on) specter(g); a.rite = 0; a.riteTimer = 0; let n = 0; while (a.rite < 1 && n < 400) { step(g, [0, 0], W); n++; } return n; };
  const normal = refill(false), fast = refill(true);
  assert.equal(normal, 240);
  assert.equal(fast, 80);
});

test('Specter: his crouch and blocks are drawn as the Specter, with the spirit shield on a block (drawing only)', () => {
  const v = MALIK.mechanic.vars.specter;
  assert.deepEqual(v.art, { crouch: 'specterCrouch', blockStand: 'specterBlockStand', blockCrouch: 'specterBlockCrouch' });
  for (const s of Object.values(v.art)) assert.ok(MALIK.states[s]?.frames[0].sprite, s);
  assert.equal(v.aura[0].swap.blockStand, 'specterShield');
  assert.ok(MALIK.effects.specterShield);
  for (const [s, sheet] of [['specterWalkF', 'specter-walk'], ['specterWalkB', 'specter-walk-back'], ['specterDash', 'specter-dash'], ['specterBack', 'specter-backdash']])
    assert.equal(MALIK.sheets[MALIK.states[s].frames[0].sprite.sheet].image, `sheets/${sheet}.png`, s);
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

test('Spirit Orb tuning (owner, Nov 28): the light orbs travel slower, and the medium spout shows its ring on the floor before it can hit', () => {
  const P = MALIK.projectiles;
  assert.equal(P.spiritOrb.speed, px(7), 'ground light orb: 7 px a frame (was 9)');
  assert.ok(P.airOrbL.speed < px(10) && P.airOrbL.speedY < 0, 'air light orb slower (was 10)');
  const M = P.spiritOrbM;
  assert.ok(M.phases && M.phases[0].from >= 16, 'the spout hits from 16 frames after it appears, not at once');
  const g = setup(300);
  const a = g.players[0];
  run(g, '2 3 6+M');
  let born = -1, hit = -1;
  for (let i = 0; i < 80 && hit < 0; i++) { step(g, [0, 0], W); if (born < 0 && g.projectiles.some((q) => q.kind === 'spiritOrbM')) born = i; if (g.cues.some((c) => HIT.includes(c.type) && c.p === 0)) hit = i; }
  assert.ok(born >= 0 && hit - born >= 16, `ring at ${born}, hit at ${hit}`);
});

test("Specter 2H (Nov 28): his own crouching heavy, the crystal wall bursting up on drawing 6", () => {
  const st = MALIK.states.specter2H;
  assert.equal(MALIK.sheets[st.frames[0].sprite.sheet].image, 'sheets/specter-2H.png');
  const first = st.frames.findIndex((f) => f.hit.length);
  assert.equal(st.frames[first].sprite.index + 1, 6);
  assert.equal(st.frames.length, 33, 'its timing unchanged (9 startup, 3 active, 22 recovery)');
});
