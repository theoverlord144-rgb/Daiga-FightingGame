// The Forward Rite Cancel (Jay's brief, Dec 13; working name in systems.json rite.cancel.forward.name): forward +
// Rite Cancel (R+S) out of a 5S that hit jumps straight through the launched opponent, turns as he passes their
// centre and arrives behind them, level, free to act. Anything else is a plain Rite Cancel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, script } from './helpers.js';

const DUMMY = 'tests/fixtures/dummy/dummy.toska.json';
const worlds = {};
const world = (ch) => (worlds[ch] ??= loadWorld(`data/characters/${ch}/${ch}.toska.json`, DUMMY));

/**
 * P1 (char) does `move` at x0 against the dummy `gap` px away (to the right, or to the left with left: true),
 * then Rite Cancels with `dir` held, `at` frames after the hit (negative = before it), then holds `after` (a script
 * token per frame, the last one repeated). `dummy` = the dummy's input. Returns the per-frame log from the cancel on.
 */
function run(ch, { move = '5+S', gap = 100, x0 = -100, left = false, at = 3, dir = 6, after = ['5'], dummy = 0, frames = 90 } = {}) {
  const W = world(ch);
  const g = createGame(W);
  const p = g.players[0], o = g.players[1];
  p.x = px(x0); o.x = px(left ? x0 - gap : x0 + gap);
  p.facing = left ? -1 : 1; o.facing = -p.facing;
  p.rite = 3;
  const fwd = (d) => (left ? { 6: 4, 3: 1, 9: 7, 4: 6 }[d] ?? d : d);
  const startTok = move.replace(/^\d/, (d) => String(fwd(+d)));
  const rc = script(`${fwd(dir)}+RS`)[0];
  const tail = after.map((t) => script(t.replace(/^\d/, (d) => String(fwd(+d))))[0]);
  let hit = -1, cancel = null;
  const log = [];
  const pressAt = (i) => (hit >= 0 ? i === hit + at : false);
  // A press before the hit (at < 0): found by a dry run that times the hit first.
  let early = -1;
  if (at < 0) { const t = run(ch, { move, gap, x0, left, at: 3, dir, after, dummy, frames: 0 }); early = t.hit + at; }
  for (let i = 0; i < 200 + frames; i++) {
    let inp = i === 0 ? script(startTok)[0] : 0;
    if ((at >= 0 && pressAt(i)) || i === early) inp = rc;
    else if (cancel) inp = tail[Math.min(tail.length - 1, log.length - 1)] ?? 0;
    step(g, [inp, dummy], W);
    if (hit < 0 && g.cues.some((c) => c.p === 0 && (c.type === 'hit' || c.type === 'block'))) hit = i;
    const c = g.cues.find((c) => c.type === 'ritecancel' && c.p === 0);
    if (c) cancel = { ...c, i };
    if (cancel) {
      log.push({ state: p.state, vault: p.vault, facing: p.facing, x: p.x, y: p.y, ox: o.x, oy: o.y, ostate: o.state, ostun: o.stun,
        cues: g.cues.map((q) => ({ ...q })), airJ: p.airJumpsUsed, airD: p.airDashesUsed, combo: o.combo && { ...o.combo } });
      if (log.length > frames) break;
    }
  }
  return { g, p, o, hit, cancel, log, W };
}

/** The frame of the log on which he arrived (steering over: vault back to 0 while still in the jump). */
const arrival = (r) => r.log.findIndex((f, i) => i > 0 && r.log[i - 1].vault && !f.vault);

test('Avner: 5S hits, forward + Rite Cancel: he jumps through, turns as he passes, arrives behind and level, one bar', () => {
  const r = run('avner');
  assert.ok(r.cancel?.forward, 'the cancel is the forward one');
  assert.equal(r.cancel.forward, r.W.sys.rite.cancel.forward.name);
  assert.equal(r.log[0].state, 'jump', 'straight into his jump: no pre-jump');
  const passed = r.log.findIndex((f) => f.vault === 2);
  assert.ok(passed > 0);
  for (const f of r.log.slice(0, passed)) assert.equal(f.facing, 1, 'facing them until he passes');
  assert.ok(r.log[passed].x > r.log[passed].ox && r.log[passed - 1].x <= r.log[passed - 1].ox, 'he turns on the frame he passes their centre');
  assert.equal(r.log[passed].facing, -1);
  const a = arrival(r);
  assert.ok(a > passed);
  const f = r.log[a - 1];
  const W = r.W, F = W.sys.rite.cancel.forward, [, , bw, bh] = W.chars[0].stats.standHurt[0];
  const behind = (f.x - f.ox) / 100;
  assert.ok(Math.abs(behind - (bw * F.behindPct) / 1e6) <= 1, `about half his body width behind (${behind} px)`);
  assert.ok(Math.abs(f.y - f.oy) <= (bh * F.levelPct) / 1e4, `level with them (${(f.y - f.oy) / 100} px)`);
  assert.ok(f.ostun >= F.followUp, 'they still have hitstun for a follow-up');
  assert.ok(['hitTumble', 'hitAir', 'hitLaunch'].includes(f.ostate));
});

test('it costs one Rite Cancel (the same bars) and gives Riteful, like a plain one', () => {
  const W = world('avner');
  const g = createGame(W);
  g.players[0].x = px(-100); g.players[1].x = px(0);
  g.players[0].rite = 3;
  const s = script('5+S');
  let hit = -1;
  for (let i = 0; i < 80; i++) {
    const inp = i === 0 ? s[0] : hit >= 0 && i === hit + 3 ? script('6+RS')[0] : 0;
    step(g, [inp, 0], W);
    if (hit < 0 && g.cues.some((c) => c.type === 'hit')) hit = i;
    if (g.cues.some((c) => c.type === 'ritecancel')) {
      assert.equal(g.players[0].rite, 3 - W.sys.rite.cancel.cost);
      assert.ok(g.players[0].riteful > 0);
      assert.equal(g.players[0].vault, 1);
      return;
    }
  }
  assert.fail('no cancel');
});

test('he can\'t act until he is past them; then he can air dash, or air jump; this jump uses neither', () => {
  const r = run('avner', { after: ['5'] });
  const passed = r.log.findIndex((f) => f.vault === 2);
  for (const f of r.log.slice(0, passed)) assert.equal(f.state, 'jump');
  assert.equal(r.log[passed].airJ, 0);
  assert.equal(r.log[passed].airD, 0);
  // Air dash toward them right after passing (he faces back: 6 is toward them = screen left).
  const dashKeys = Array(passed).fill('9').concat(['5', '4', '5', '4', '5']);
  const d = run('avner', { after: dashKeys });
  assert.ok(d.log.slice(passed).some((f) => f.state === 'airdashF'), 'air dash');
  const jumpKeys = Array(passed).fill('9').concat(['5', '7', '7']);
  const j = run('avner', { after: jumpKeys });
  assert.ok(j.log.slice(passed).some((f) => f.state === 'airJump'), 'air jump');
});

test('an air normal after he arrives hits and carries the combo on (its scaling too)', () => {
  const r0 = run('avner');
  const a = arrival(r0);
  const scale = r0.log[a].combo.scale;
  const r = run('avner', { after: [...Array(a).fill('5'), '5+M', '5'] });
  const hits = r.log.slice(a).filter((f) => f.cues.some((c) => c.p === 0 && c.type === 'hit'));
  assert.ok(hits.length, 'j.M connects');
  const after = hits[0].combo;
  assert.equal(after.hits, 2, 'the same combo: 5S then j.M');
  assert.ok(after.scale < scale, 'scaling carried on');
});

test('5S blocked, 5M on hit, or too late: forward + Rite Cancel is a plain Rite Cancel', () => {
  const blocked = run('avner', { dummy: script('6')[0] });
  assert.ok(blocked.cancel && !blocked.cancel.forward);
  assert.equal(blocked.log[0].state, 'idle');
  const fiveM = run('avner', { move: '5+M', gap: 80, x0: -80 });
  assert.ok(fiveM.cancel && !fiveM.cancel.forward);
  assert.equal(fiveM.log[0].state, 'idle');
  const H = world('avner').chars[0].states['5S'].move.hitstop;
  const ok = run('avner', { at: H + 5 }); // 5 frames after the freeze ends
  assert.ok(ok.cancel?.forward, '5 frames after the freeze: the forward one');
  const late = run('avner', { at: H + 8 });
  assert.ok(late.cancel && !late.cancel.forward, '8 frames after: plain');
  assert.equal(late.log[0].state, 'idle');
  // R+S pressed before the hit is the whiff Rite Cancel at once (5S has touched nothing yet), as it always was: the
  // brief's 4-frame early buffer would need the whiff cancel held back (Jay to decide).
  const early = run('avner', { at: -2 });
  assert.ok(early.cancel?.whiff && !early.cancel.forward);
  const neutral = run('avner', { dir: 5 });
  assert.ok(neutral.cancel && !neutral.cancel.forward, 'without forward: plain');
});

test('facing left it all mirrors', () => {
  const r = run('avner', { left: true, x0: 100 });
  const f = r.log[arrival(r) - 1];
  assert.ok(r.cancel?.forward);
  assert.ok(Math.abs((f.ox - f.x) / 100 - 38) <= 1, `behind them on the left (${(f.ox - f.x) / 100})`);
  assert.equal(f.facing, 1);
});

test('opponent in the corner: he takes the wall, they are pushed out in front, nobody overlaps', () => {
  const half = world('avner').battle.halfWidthUnits / 100;
  const r = run('avner', { x0: half - 120, gap: 100, frames: 120 });
  assert.ok(r.cancel?.forward);
  const passed = r.log.findIndex((f) => f.vault === 2);
  assert.ok(passed > 0);
  const end = r.log[r.log.length - 1];
  assert.ok(end.x > end.ox, 'he is between them and the wall');
  assert.equal(end.facing, -1);
  assert.ok(end.x / 100 >= half - 30, `his back to the wall (${end.x / 100})`);
  assert.ok((end.x - end.ox) / 100 >= 40, `no overlap once they are both down (${(end.x - end.ox) / 100} px apart)`);
});

test('attacker in the corner, opponent in front: the escape works the same', () => {
  const r = run('avner', { x0: 20 - world('avner').battle.halfWidthUnits / 100, gap: 100 });
  assert.ok(r.cancel?.forward);
  const f = r.log[arrival(r) - 1];
  assert.ok(f.x > f.ox && f.facing === -1);
});

test('every character with a 5S can do it, with their own jump', () => {
  for (const ch of ['avner', 'khairo', 'largos', 'warteun']) {
    const r = run(ch, { gap: 90 });
    assert.ok(r.cancel?.forward, ch);
    const passed = r.log.findIndex((f) => f.vault === 2);
    assert.ok(passed > 0, `${ch} passes`);
    assert.equal(r.log[passed].facing, -1, `${ch} turns`);
    const a = arrival(r);
    assert.ok(r.log[a - 1].x > r.log[a - 1].ox, `${ch} arrives behind`);
    assert.ok(r.log[a - 1].ostun > 0, `${ch}: they are still in hitstun`);
  }
});
