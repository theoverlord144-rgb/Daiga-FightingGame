// Avner's live normals that moon.test.js used to carry (moved out Dec 1, unchanged, when the Moon kit was archived).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';

const FILE = 'data/characters/avner/avner.toska.json';
const A = loadChar(FILE);
const W = loadWorld(FILE, 'tests/fixtures/dummy/dummy.toska.json');
W.battle.maxGapUnits = 0;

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

test('4H (Crescent Withdraw) wall bounces, once per combo', () => {
  const st = A.states.backHeavy.move;
  assert.ok(st.wallBounce, 'it has a wall bounce');
  assert.equal(st.bounceLimit, 1);
  const edge = W.battle.halfWidthUnits;
  const corner = () => { const g = createGame(W); g.players[1].x = edge - px(40); g.players[0].x = edge - px(140); return g; };
  const g = corner();
  let bounces = 0, hits = 0, wb = null;
  for (const r of script('4+H 5*120')) { step(g, [r, 0], W); if (g.cues.some((c) => c.type === 'wallbounce')) wb = g.players[1].combo.wb; bounces += g.cues.filter((c) => c.type === 'wallbounce').length; hits += g.cues.filter((c) => c.type === 'hit').length; }
  assert.equal(hits, 1, '4H hits from outside throw range');
  assert.equal(bounces, 1, 'it bounces off the wall');
  assert.equal(wb, 1, 'the combo has used its one wall bounce');
  // A second one in the same combo is refused by the engine's per-combo limit (combo-rules.test.js "bounces");
  // a real second 4H cannot reach: they bounce back and land in a knockdown before he recovers.
});

// Jay's Nov 30 brief (replacing the Nov 29 two-hit 5M) and his animation.gif.mp4: 5M is the spin sweep, one hit. The
// video plays drawing 05 under the sweep effect; drawing 04 (the drawn smear) is not played. Dec 1 (Jay): it hits twice,
// the blade's sweep, then the crescent ring on 14-15 (stun shortened by the gap, so its advantage is unchanged).
// Dec 23 (Jay's Avner_Kling_Normals): the drawings are now the two cuts from the video (front to behind, then forward), with
// the streak painted in, so the sweep of light is gone; the frame data and both hits are as they were.
// Dec 24 (second pass): clean drawings with no streak, two crossing diagonals; each cut has its own arc of light again.
test('5M is the double cut: one sheet in order, two hits (the sweep, the forward cut), 10 / 4 / 20, each on its own hit drawing', () => {
  const st = A.states['5M'], mv = st.move;
  assert.deepEqual([mv.startup, mv.active, mv.recovery], [10, 4, 20]);
  const idx = st.frames.map((f) => f.sprite.index);
  assert.equal(new Set(idx).size, A.sheets[st.frames[0].sprite.sheet].count, 'every drawing of the sheet shows');
  assert.ok(idx.every((v, i) => i === 0 || v >= idx[i - 1]), 'in order, never back to idle');
  assert.equal(A.sheets[st.frames[0].sprite.sheet].count, 17, 'the brief\'s 18 drawings without 09 (a repeat of 08)');
  const hits = [...new Set(st.frames.filter((f) => f.hit.length).map((f) => f.hitId))];
  assert.equal(hits.length, 2, 'two hits');
  assert.deepEqual(st.frames.map((f, i) => (f.hit.length ? i : -1)).filter((i) => i >= 0), [9, 10, 11, 12, 14, 15], 'active on 9-12, the crescent on 14-15');
  const raw = loadJSON(FILE);
  assert.equal(idx[9], 4, 'the first cut (05) on the first active frame');
  assert.equal(idx[14], 8, 'the forward cut (10) on the second hit');
  assert.deepEqual(raw.moves.find((m) => m.id === '5M').timeline.filter((e) => e.fx).map((e) => [e.at, e.fx]), [[9, 'cut5MA'], [14, 'cut5MB']], 'each cut\'s arc starts with its hit');
  assert.ok(!raw.moves.some((m) => m.id === '5M2' || m.id === '5M3'), 'the old press-three-times string is gone');
  for (const [what, p2] of [['hit', ''], ['block', '3*120']]) { // down-back: blocks without walking away
    const r = run('5+M 5*60', p2, 90);
    assert.equal(r.at(what).length, 2, `it connects twice on ${what}`);
    assert.ok(r.states.slice(0, st.frames.length - 1).every((s) => s === '5M'), `one move from start to end on ${what}`);
  }
});

test('6M is the double stab: two hits, the first high (overhead), the second mid', () => {
  const st = A.states.waningHop;
  const hits = [];
  for (const f of st.frames) if (f.hit.length && !hits.some((h) => h.hitId === f.hitId)) hits.push(f);
  assert.equal(hits.length, 2);
  assert.equal(st.move.guard, 'high');
  assert.equal(hits[1].hitProps?.guard, 'mid');
});

// Jay, Dec 1: 2M, 5M and j.H hit twice; the second hit is the crescent of light that follows the swing (its box on the
// crescent, 4-6 frames after the blade). The crescent's stun is shortened by that gap, so on hit and on block each
// move leaves both fighters free on the same frames as the one-hit version did (2M -3 / -7, 5M -5 / -11), except 5M
// on hit: its crescent holds them 26 frames (Jay, Dec 1: it is what lets charged 5H link), +8 if not cancelled.
test('2M, 5M and j.H: the crescent after the swing is a second hit; advantage unchanged but 5M on hit', () => {
  const STUN = new Set(['hitStand', 'hitCrouch', 'hitStandHeavy', 'blockStand', 'blockCrouch']);
  for (const [id, p1, low, adv] of [['2M', '2+M 2*60', true, { hit: -3, block: -7 }], ['5M', '5+M 5*60', false, { hit: 8, block: -11 }]]) {
    for (const what of ['hit', 'block']) {
      const g = createGame(W); g.players[0].x = -px(50); g.players[1].x = px(50);
      const a = script(p1), b = script(what === 'block' ? '3*80' : '5*80'); // the dummy on the right: 3 = down-back
      let n = 0, aFree = null, dFree = null;
      for (let i = 0; i < 80; i++) {
        step(g, [a[i] ?? 0, b[i] ?? 0], W);
        n += g.cues.filter((c) => c.type === what && c.move === id).length;
        if (n && aFree === null && g.players[0].state !== id) aFree = i;
        if (n && dFree === null && !STUN.has(g.players[1].state) && !g.players[1].hitstop) dFree = i;
      }
      assert.equal(n, 2, `${id} connects twice on ${what}`);
      assert.equal(dFree - aFree, adv[what], `${id} on ${what}`);
    }
    const second = A.states[id].frames.find((f, i) => f.hit.length && i > A.states[id].move.startup - 1 + A.states[id].move.active);
    assert.equal(second.hitProps.guard, low ? 'low' : 'mid', `${id}: the crescent keeps the move's guard`);
  }
  // j.H: blade then crescent on a standing opponent from a jump-in; both overhead
  const jh = A.states['j.H'];
  assert.equal(new Set(jh.frames.filter((f) => f.hit.length).map((f) => f.hitId)).size, 2);
  assert.ok(jh.frames.filter((f) => f.hit.length).every((f) => (f.hitProps?.guard ?? jh.move.guard) === 'high'), 'both overhead');
  let n = 0;
  const g = createGame(W); g.players[0].x = -px(80); g.players[1].x = px(80); // a late j.H off a forward jump
  const a = script('9 5*26 5+H 5*60');
  for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); n += g.cues.filter((c) => c.type === 'hit' && c.move === 'j.H').length; }
  assert.equal(n, 2, 'a jump-in j.H connects twice');
});

// Jay, Dec 1: 5H charges. Still holding H as the raised-sword pose ends (5H's frame 15, before the slash) branches
// (a state's `branchIf`, fighter.js) into 5HHold (the raised pose held, the charge glint on the blade tip) and 5HC: the
// same slash, harder, popping them up a little so they hit the floor and ground-bounce. A tap is 5H exactly as before.
test('5H: tapped it is the plain 5H; held as the sword is raised it is the charged 5H, which ground-bounces', () => {
  const run1 = (p1) => {
    const g = createGame(W); g.players[0].x = -px(60); g.players[1].x = px(60);
    const a = script(p1), states = [], cues = [];
    for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); states.push(g.players[0].state); for (const c of g.cues) cues.push({ ...c, at: i }); }
    return { states, cues };
  };
  const tap = run1('5+H 5*80');
  assert.ok(!tap.states.includes('5HHold') && !tap.states.includes('5HC'), 'a tap never charges');
  assert.equal(tap.cues.filter((c) => c.type === 'hit' && c.move === '5H').length, 1);
  assert.equal(tap.states.lastIndexOf('5H') + 1, A.states['5H'].frames.length + A.states['5H'].move.hitstop, 'the whole 5H plays (plus its hit pause)');
  const held = run1('5+H*20 5*80');
  assert.equal(held.states.indexOf('5HHold'), 15, 'branches as the raised pose ends');
  assert.equal(held.states.indexOf('5HC') - 15, A.states['5HHold'].frames.length, 'then the charged slash');
  assert.equal(held.cues.filter((c) => c.type === 'hit' && c.move === '5HC').length, 1);
  assert.equal(held.cues.filter((c) => c.type === 'groundbounce').length, 1, 'it ground-bounces');
  assert.ok(A.states['5HC'].move.damage > A.states['5H'].move.damage);
  // the charged slash is 5H from its slash on: same active and recovery frames
  assert.deepEqual([A.states['5HC'].move.active, A.states['5HC'].move.recovery], [A.states['5H'].move.active, A.states['5H'].move.recovery]);
  // the glint sits on the raised blade's tip and lasts while he charges
  const raw = loadJSON(FILE);
  assert.deepEqual(raw.effects.chargeGlint5H.at, [-115, 153]); // measured on the Dec 24 raised drawing (07)
  assert.ok(raw.moves.find((m) => m.id === '5HHold').timeline.some((e) => e.fx === 'chargeGlint5H' && e.at === 0));
});

// Dec 23: the new 5M and 5H swings are drawn shorter than the old arcs of light, so 5M steps in 30 px before its first cut.
test('5L > 5M (both cuts) > 5H, tapped or charged, links from point blank to 5L\'s far range, standing and crouching', () => {
  for (const h of ['5+H', '5+H*30']) for (const crouch of [false, true]) for (const gap of [60, 100, 140]) {
    const g = createGame(W); g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2);
    let best = 0;
    for (const r of script(`5+L 5*8 5+M 5*34 ${h} 5*60`)) { step(g, [r, crouch ? 8 : 0], W); best = Math.max(best, g.players[1].combo?.hits ?? 0); }
    assert.ok(best >= 4, `${h} at ${gap}${crouch ? ' crouching' : ''}: ${best} hits`);
  }
});

test('charged 5H into charged Rite 1: the bounce gives time to charge the Rite', () => {
  const g = createGame(W); g.players[0].x = -px(60); g.players[1].x = px(60);
  const a = script('5+H*20 5*14 5+R*40 5*60'), hits = [];
  for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); for (const c of g.cues) if (c.type === 'hit') hits.push(c.move); }
  assert.deepEqual(hits, ['5HC', 'rite1GoC', 'rite1GoC', 'rite1GoC']);
  assert.equal(g.players[0].vars.moonStage, 1, 'and the Moon moves up');
});

// Jay's route (Dec 1, after his videos: the Rite rises as high as he drew it, and a character who can't come down
// fast spends a bar to extend): 5L > 5M (both hits: the crescent is what lets charged 5H link) > charged 5H (ground
// bounce) > charged Rite 1 (three hits up his whole rise, ~150 px; on hit he can act in the air from its top) > j.M >
// air dash > j.M (j.M cancels into the air dash on hit) > j.S (slams them into a slide that ends in a hard knockdown) >
// Riteful Crescent Throw (five hits, it picks them up off the slide and carries them out and back to him) > 5M (both
// hits). Pinned with one working timing. The Crescent Throw was the EX (236 + M + S, one Devotion bar) until the Rite
// meter (Jay, Dec 4): now R+S Rite Cancels j.S once it has hit (in crashCarry, the state j.S hands over to on an air hit; one
// Rite bar) and the 236 M after it is the Riteful one. (Probed: the cancel works anywhere in the crashFall, and the
// route holds over a wide range of 236 timings; this one is from the middle.)
test('Jay\'s route links: 5L 5M charged-5H charged-Rite-1 j.M airdash j.M j.S, Rite Cancel, Riteful Crescent Throw, 5M (17 hits)', () => {
  // Starting left of centre: the route carries them about 540 px, and the stage is 1086 wide since Dec 25 (movement.json).
  const g = createGame(W); g.players[0].x = -px(200); g.players[1].x = -px(100);
  const a = script('5+L 5*8 5+M 5*34 5+H*30 5*8 5+R*40 5*30 5+M 5*28 6 5 6 5*3 5+M 5*6 5+S 5*30 5+RS 5*40 2 3 6+M 5*42 5+M 5*60');
  const hits = [], seen = new Set();
  let cancels = 0;
  for (let i = 0; i < a.length; i++) {
    step(g, [a[i], 0], W); seen.add(g.players[0].state);
    for (const c of g.cues) { if (c.type === 'hit') hits.push(c.move); if (c.type === 'ritecancel') cancels++; }
  }
  assert.equal(cancels, 1, 'one Rite Cancel');
  assert.ok(seen.has('crescentMThrow_rf') && !seen.has('crescentMThrow'), 'the Riteful throw');
  assert.deepEqual(hits, ['5L', '5M', '5M', '5HC', 'rite1GoC', 'rite1GoC', 'rite1GoC', 'j.M', 'j.M', 'j.S',
    'crescentEX', 'crescentEX', 'crescentEX', 'crescentEX', 'crescentEX', '5M', '5M']);
  assert.equal(g.players[1].lastCombo?.hits ?? g.players[1].combo?.hits, 17, 'one combo, never dropped');
});

test('charged Rite 1 rises as high as Jay drew it (about his own height)', () => {
  const g = createGame(W); g.players[0].x = -px(300); g.players[1].x = px(300);
  const a = script('5*4 5+R*20 5*60');
  let top = 0;
  for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); top = Math.max(top, g.players[0].y); }
  assert.ok(top >= px(140) && top <= px(160), `peak ${top / px(1)} px`);
});

test('charged Rite 1: three hits up his whole rise; on hit he can act in the air from its top; on block it plays through and lands him unsafe', () => {
  assert.equal(A.states.rite1GoC.move.onHitState ?? null, null, 'his whole rise plays (Jay, Dec 1: bring back his rise)');
  assert.equal(new Set(A.states.rite1GoC.frames.filter((f) => f.hit.length).map((f) => f.hitId)).size, 3, 'three hits');
  assert.equal(new Set(A.states.rite1Go.frames.filter((f) => f.hit.length).map((f) => f.hitId)).size, 1, 'the quick Rite 1 is unchanged');
  const run1 = (p2) => {
    const g = createGame(W); g.players[0].x = -px(40); g.players[1].x = px(40);
    const a = script('5*4 5+R*20 5*140'), b = script(p2), seen = []; // (his higher rise: a longer wait)
    let aFree = null, dFree = null, touched = false;
    for (let i = 0; i < a.length; i++) {
      step(g, [a[i], b[i] ?? 0], W); seen.push(g.players[0].state);
      if (g.cues.some((c) => c.type === 'block' || c.type === 'hit')) touched = true;
      if (touched && aFree === null && g.players[0].state === 'idle') aFree = i;
      if (touched && dFree === null && !g.players[1].stun && !g.players[1].hitstop && /^(idle|walkB)$/.test(g.players[1].state)) dFree = i;
    }
    return { seen, adv: dFree - aFree };
  };
  // on hit: j.M pressed as he tops out comes straight out of the Rite
  const g = createGame(W); g.players[0].x = -px(40); g.players[1].x = px(40);
  const a = script('5*4 5+R*20 5*30 5+M 5*40'), seen = [];
  for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); seen.push(g.players[0].state); }
  assert.equal(seen[seen.indexOf('j.M') - 1], 'rite1GoC', 'cancelled into j.M on hit');
  const blocked = run1('5*24 6*140'); // the dummy on the right: 6 = back
  assert.ok(blocked.seen.includes('rite1Land'), 'blocked: the whole Rite and its landing');
  assert.ok(blocked.adv <= -10, `unsafe on block (${blocked.adv})`);
});

// Jay's redrawn 5S (Dec 3, data/characters/avner/Avner_5S/Avner_5S_Brief.md): five drawings at his holds, the hit on
// the drawing with the blade smear and through the blade straight up, the rising crescent from the first active frame.
// Dec 24 (Avner_Kling_Normals_v2): redrawn from a new video, no streak painted in, blade straight up from 06; same frame data.
test('Avner 5S (Dec 24): hits on the two blade-up drawings, launches standing and crouching foes, chains from 5H and 2M', () => {
  const st = A.states['5S'];
  assert.equal(st.frames.length, 35);
  const hitDrawings = [...new Set(st.frames.filter((f) => f.hit.length).map((f) => f.sprite.index + 1))];
  assert.deepEqual(hitDrawings, [6, 7]);
  assert.equal(st.frames.findIndex((f) => f.hit.length), 9, 'first active frame unchanged (startup 10)');
  assert.ok(JSON.stringify(st.onEnter[9]).includes('crescent5S'), 'the crescent starts with the hit');
  for (const crouch of [false, true]) for (const gap of [70, 140]) {
    const g = createGame(W); g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2);
    const hp = g.players[1].health; let top = 0;
    for (const r of script('5*4 5+S 5*40')) { step(g, [r, crouch ? 8 : 0], W); top = Math.max(top, g.players[1].y); }
    assert.equal(hp - g.players[1].health, 700, `${crouch ? 'crouching' : 'standing'} at ${gap}`);
    assert.ok(top > px(100), 'launched');
  }
  for (const s of ['5+H 5*22 5+S 5*20', '2+M 2*16 5+S 5*20']) {
    const g = createGame(W); g.players[0].x = -px(55); g.players[1].x = px(55); const seen = [];
    for (const r of script(s)) { step(g, [r, 0], W); if (seen.at(-1) !== g.players[0].state) seen.push(g.players[0].state); }
    assert.ok(seen.includes('5S'), s);
  }
});

// Jay's redrawn j.236 (Dec 4, data/characters/avner/Avner_j236/Avner_j236_Brief.md): one rising slash. Jay, later Dec 4:
// one crescent only, and M stops his momentum and pops him straight up; M's crescent pops a hit opponent straight up.
test('Avner j.236 (Dec 4): one slash at his holds, one crescent on the slash drawing, he hangs then falls', () => {
  for (const b of ['L', 'M', 'H']) {
    const st = A.states['twin' + b];
    assert.equal(st.frames.map((f) => f.sprite.index + 1).join(''), '111111112222333334444444', b);
    const at = (type) => st.onEnter.map((e, i) => e.filter((x) => x.type === type).map((x) => [i, x.value])).flat();
    assert.deepEqual(at('spawn'), [[8, 'twin' + b + '1']]);
    assert.ok(at('spawn').every(([i]) => st.frames[i].sprite.index === 1), 'on the slash drawing');
    assert.deepEqual(at('fx'), [[8, 'flashJ236']]);
  }
  const g = createGame(W); g.players[0].x = -px(200); g.players[1].x = px(200);
  const ys = [];
  for (const r of script('5*4 8 5*7 2 3 6+L 5*30')) { step(g, [r, 0], W); if (g.players[0].state === 'twinL') ys.push(g.players[0].y); }
  assert.ok(ys.length > 15, 'the move came out in the air');
  assert.equal(new Set(ys.slice(1, 16)).size, 1, 'hangs in place');
  assert.ok(ys.at(-1) < ys[1], 'falls again at the end');
});

test('Avner j.236M (Dec 4): stops his momentum and pops him straight up; its crescent pops a standing or jumping opponent straight up', () => {
  const g = createGame(W); g.players[0].x = -px(130); g.players[1].x = px(130);
  const a = script('5*4 9 5*7 2 3 6+M 5*60'); const xs = [], ys = []; let hit = -1; const bx = [], by = [];
  a.forEach((r, i) => {
    step(g, [r, 0], W); const A = g.players[0], B = g.players[1];
    if (A.state === 'twinM') { xs.push(A.x); ys.push(A.y); }
    if (hit < 0 && g.cues.some((c) => c.type === 'hit' && c.p === 0)) hit = i;
    if (hit >= 0 && i <= hit + 20) { bx.push(B.x); by.push(B.y); }
  });
  assert.equal(new Set(xs).size, 1, 'no sideways movement: a forward jump stops');
  assert.ok(Math.max(...ys) - ys[0] > px(40), 'pops up');
  assert.ok(hit >= 0, 'the crescent hit');
  assert.equal(new Set(bx).size, 1, 'the opponent goes straight up, not back');
  assert.ok(Math.max(...by) > px(40), 'the opponent pops up');
});

// j.S carries an airborne opponent down his dive line (Jay, Dec 7): on an air hit he goes on diving in `crashCarry`
// (move field `carry`), the opponent held 75 px ahead of and 70 px below his feet (its `hold`) until they reach the floor
// and slide into the hard knockdown. The dive is 2.5x its Dec 4 speed (12.22 forward, 10.18 down a frame; was 4.89 / 4.07).
test('j.S carries an airborne opponent down along his dive angle, then they slide', () => {
  const g = createGame(W); g.players[0].x = -px(50); g.players[1].x = px(50);
  const a = script('5+L 5*8 5+M 5*34 5+H*30 5*8 5+R*40 5*30 5+M 5*28 6 5 6 5*3 5+M 5*6 5+S 5*120');
  let hit = false, carried = 0, slid = false, last = null;
  for (let i = 0; i < a.length; i++) {
    step(g, [a[i], 0], W);
    const [p, d] = g.players;
    if (g.cues.some((c) => c.type === 'hit' && c.move === 'j.S')) hit = true;
    if (!hit) continue;
    if (p.state === 'crashCarry' && d.heldBy === 0 && d.hitstop === 0) {
      carried++;
      assert.equal(d.x - p.x, px(75), 'kept ahead of his blade');
      if (d.y > 0) assert.equal(d.y - p.y, -px(70), 'and below it');
      if (last) { // moving with him, down and forward at his dive angle
        assert.equal(d.x - last.x, p.x - last.px);
        assert.ok(d.y < last.y && d.x > last.x);
      }
      last = { x: d.x, y: d.y, px: p.x };
    }
    if (d.state === 'slide') slid = true;
  }
  assert.ok(hit, 'j.S hit in the air');
  assert.ok(carried >= 10, `carried ${carried} frames`);
  assert.ok(slid, 'then slammed into the slide');
  assert.equal(g.players[1].heldBy, -1, 'and let go');
});

test('j.S on a grounded opponent still drops him straight down (no carry)', () => {
  const st = A.states['j.S'].move;
  assert.equal(st.carry, 'crashCarry');
  const g = createGame(W); g.players[0].x = -px(120); g.players[1].x = 0;
  const a = script('9 5*8 5+S 5*80'), seen = new Set();
  let hit = false;
  for (const r of a) { step(g, [r, 0], W); seen.add(g.players[0].state); if (g.cues.some((c) => c.type === 'hit' && c.move === 'j.S')) hit = true; }
  assert.ok(hit, 'j.S hit the standing opponent');
  assert.ok(seen.has('crashFall') && !seen.has('crashCarry') && g.players[1].heldBy === -1, 'a grounded hit is not carried');
});
