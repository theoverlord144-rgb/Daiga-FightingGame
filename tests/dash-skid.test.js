// The dash skid (Jay, Nov 29): a forward dash glides a little once it ends, normals can be pressed during that glide
// (dashStop), and a ground normal started out of a dash keeps the glide, unless the move moves by itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { pct, px } from '../src/core/fixed.js';
import { compileCharacter } from '../src/core/character.js';
import { loadWorld, loadChar, loadJSON, script, SYSTEM } from './helpers.js';

const FIGHTER = loadChar('tests/fixtures/fighter.toska.json');
const S = FIGHTER.stats;
const W = loadWorld(FIGHTER, FIGHTER);
W.battle.maxGapUnits = 0;

/** P1's state and how far they moved, per step, far from the other fighter. */
function run(s, world = W) {
  const g = createGame(world);
  g.players[0].x = -40000;
  g.players[1].x = 60000;
  const out = [];
  for (const r of script(s)) {
    const before = g.players[0].x;
    step(g, [r, 0], world);
    out.push({ state: g.players[0].state, dx: g.players[0].x - before });
  }
  return out;
}

/** The skid's speeds frame by frame, worked out on their own from the two stats. */
function skidSpeeds() {
  const out = [];
  for (let v = S.dashSkid; v; ) { out.push(v); v = pct(v, S.dashSkidKeep); if (Math.abs(v) < px(0.25)) v = 0; }
  return out;
}

test('dash skid: after a forward dash he glides a little further, slower each frame', () => {
  const snaps = run('6 5 6 5*40');
  const end = snaps.map((s) => s.state).lastIndexOf('dashF') + 1;
  const glide = snaps.slice(end, end + skidSpeeds().length).map((s) => s.dx);
  assert.deepEqual(glide, skidSpeeds());
  assert.equal(snaps[end].state, 'dashStop');
  const total = glide.reduce((a, b) => a + b, 0);
  assert.ok(total > px(10) && total < px(30), `a minor slide (${total / px(1)} px)`);
  assert.equal(snaps[end + skidSpeeds().length].dx, 0, 'then he stands still');
});

test('dash skid: a normal can be pressed during the glide and keeps it', () => {
  const snaps = run('6 5 6 5*13 5+L 5*30');
  const i = snaps.findIndex((s) => s.state === '5L');
  assert.equal(snaps[i - 1].state, 'dashStop', 'pressed in the glide, it comes out of dashStop');
  const before = snaps.slice(0, i).filter((s) => s.state === 'dashStop').length;
  assert.equal(snaps[i].dx, skidSpeeds()[before], 'the 5L carries on at the glide speed');
  assert.ok(snaps[i + 1].dx > 0 && snaps[i + 1].dx < snaps[i].dx, 'and slows the same way');
});

test('dash skid: a crouching normal out of the glide keeps it too', () => {
  const snaps = run('6 5 6 5*13 2+L 2*30');
  const i = snaps.findIndex((s) => s.state === '2L');
  assert.ok(i > 0 && snaps[i].dx > 0);
});

test('dash skid: a normal cancelled mid-dash starts the glide at the skid speed, not the dash speed', () => {
  const snaps = run('6 5 6 5*6 5+L 5*30');
  const i = snaps.findIndex((s) => s.state === '5L');
  assert.equal(snaps[i - 1].state, 'dashF');
  assert.equal(snaps[i].dx, S.dashSkid);
});

test('dash skid: walking back ends it at once', () => {
  const snaps = run('6 5 6 5*13 4*20');
  const i = snaps.findIndex((s) => s.state === 'walkB');
  assert.equal(snaps[i].dx, -S.walkBack);
});

/** A world of two copies of the test fighter with one change made to its file. */
function worldWith(change) {
  const f = loadJSON('tests/fixtures/fighter.toska.json');
  change(f);
  const c = compileCharacter(f, SYSTEM);
  const w = loadWorld(c, c);
  w.battle.maxGapUnits = 0;
  return w;
}

test('dash skid: a move that moves by itself uses its own movement instead', () => {
  // The test fighter's 5M, given a forward step of its own from frame 3.
  const WM = worldWith((f) => {
    const m = f.moves.find((x) => x.id === '5M');
    m.timeline = [...(m.timeline || []), { at: 3, vel: { x: 3 } }];
  });
  const snaps = run('6 5 6 5*13 5+M 5*30', WM);
  const i = snaps.findIndex((s) => s.state === '5M');
  assert.equal(snaps[i - 1].state, 'dashStop');
  assert.equal(snaps[i].dx, 0, 'no glide: the move starts still');
  assert.equal(snaps[i + 3].dx, px(3), 'then its own step, nothing added');
});

test('dash skid: dashSkid 0 is the old dead stop', () => {
  const W0 = worldWith((f) => { f.character.stats = { ...(f.character.stats || {}), dashSkid: 0 }; });
  const snaps = run('6 5 6 5*40', W0);
  const end = snaps.map((s) => s.state).lastIndexOf('dashF') + 1;
  assert.equal(snaps[end].state, 'dashStop');
  assert.equal(snaps[end].dx, 0);
});

test('dash jump (Jay, Dec 26): a forward jump out of a forward dash travels further than a standing one, by dashJumpBoost a frame', () => {
  const dist = (s) => {
    const snaps = run(s);
    const air = snaps.filter((x) => x.state === 'jump');
    return { frames: air.length, dx: air.reduce((n, x) => n + x.dx, 0), per: air[2].dx };
  };
  const stand = dist('5 9*3 5*70');
  const dash = dist('6 5 6 6*4 9*3 5*70');
  assert.ok(S.dashJumpBoost > 0);
  assert.equal(dash.frames, stand.frames, 'the same jump, the same time in the air');
  assert.equal(dash.per - stand.per, S.dashJumpBoost);
  // Straight up or back out of a dash: no boost.
  const up = run('6 5 6 6*4 8*3 5*70').filter((x) => x.state === 'jump');
  assert.equal(up[2].dx, 0);
  // The next jump from standing is a plain one again.
  const again = run('6 5 6 6*4 9*3 5*70 9*3 5*70').filter((x) => x.state === 'jump');
  assert.equal(again[again.length - 3].dx, stand.per);
});
