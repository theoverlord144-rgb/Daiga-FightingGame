// Block drawings (Jay, Dec 26; drawing only): src/render/block-art.js and Neta's art.block.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { braceHolds, drawingAt, guardDrawing, leaveDrawing, stunDrawing, recoverDrawing, cycleDrawing } from '../src/render/block-art.js';
import { loadJSON } from './helpers.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const FILE = loadJSON('data/characters/neta/neta.toska.json');
const raw = (n) => loadJSON(`data/characters/neta/raw/${n}/${n}.json`);

test('a blockstun longer than the clip holds the brace drawing for the extra frames', () => {
  const h = [2, 2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2];
  const out = braceHolds(h, 5, 40);
  assert.equal(sum(out), 40);
  assert.equal(out[5], 3 + 12);
  assert.deepEqual(out.filter((_, i) => i !== 5), h.filter((_, i) => i !== 5));
});

test('a shorter blockstun takes frames off the drawings round the brace first, then drops drawings, never the brace', () => {
  const h = [2, 2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2];
  const a = braceHolds(h, 5, 24);
  assert.equal(sum(a), 24);
  assert.deepEqual(a.slice(0, 2), [2, 2], 'the start of the clip is untouched');
  assert.deepEqual(a.slice(-2), [2, 2], 'and so is its end');
  assert.ok(a[5] >= 1 && a[4] < 3);
  for (const t of [13, 10, 6, 1]) {
    const b = braceHolds(h, 5, t);
    assert.equal(sum(b), t, 'fits ' + t);
    assert.ok(b[5] >= 1, 'the brace is always shown');
  }
  assert.equal(drawingAt(braceHolds(h, 5, 6), 99, false), 12, 'ends on the last drawing still in the clip');
});

test('the guard: the enter clip once, then the loop; letting go plays the enter clip backwards from where it got to', () => {
  const set = { enter: { holds: [1, 1, 2, 2, 2, 2] }, loop: { holds: [6, 6, 6, 6] } };
  assert.deepEqual(guardDrawing(set, 0), { part: 'enter', index: 0 });
  assert.deepEqual(guardDrawing(set, 9), { part: 'enter', index: 5 });
  assert.deepEqual(guardDrawing(set, 10), { part: 'loop', index: 0 });
  assert.deepEqual(guardDrawing(set, 10 + 24 + 7), { part: 'loop', index: 1 });
  assert.deepEqual(leaveDrawing(set, 99, 0), { part: 'enter', index: 5 });
  assert.deepEqual(leaveDrawing(set, 99, 9), { part: 'enter', index: 0 });
  assert.equal(leaveDrawing(set, 99, 10), null);
  assert.deepEqual(leaveDrawing(set, 3, 0), { part: 'enter', index: 2 }, 'let go early: back from there');
});

test('Neta: his nine block clips are cut and carry the brief\'s holds and brace drawings', () => {
  const B = FILE.art.block;
  for (const [stance, pre] of [['stand', ''], ['crouch', 'crouch_'], ['air', 'air_']]) for (const k of ['enter', 'loop', 'hit']) {
    const j = raw(`${pre}block_${k}`), part = B[stance][k];
    assert.deepEqual(part.holds, j.frames.map((f) => f.hold_ticks), stance + ' ' + k);
    assert.equal(sum(part.holds), j.total_ticks);
    assert.equal(part.sprite.count, j.frames.length);
    assert.ok(existsSync('data/characters/neta/' + part.sprite.image));
    if (k === 'hit') assert.equal(part.brace, j.brace_frame - 1);
  }
});

// ---- Getting hit (art.hit) ----

test('a hit reaction plays from its start, holds on its hold drawing through the stun, then recovers from its recover drawing', () => {
  const clip = { holds: [2, 2, 2, 3, 3, 3, 2, 2], hold: 4, recover: 6 };
  assert.deepEqual([0, 1, 2, 5, 6, 8, 9, 30, 500].map((t) => stunDrawing(clip, t)), [0, 0, 1, 2, 3, 3, 4, 4, 4]);
  assert.deepEqual([0, 1, 2, 3].map((t) => recoverDrawing(clip, t)), [6, 6, 7, 7]);
  assert.equal(recoverDrawing(clip, 4), null);
});

test('Neta: hit high, hit low and the crouching hit are cut, on the brief\'s holds, hold and recover drawings', () => {
  const H = FILE.art.hit;
  for (const [clip, n] of [[H.stand.high, 'hit_high'], [H.stand.low, 'hit_low'], [H.crouch.high, 'crouch_hit']]) {
    const j = raw(n);
    assert.deepEqual(clip.holds, j.frames.map((f) => f.hold_ticks), n);
    assert.deepEqual([clip.hold, clip.recover], [j.hold_frame - 1, j.recover_from_frame - 1]);
    assert.ok(existsSync('data/characters/neta/' + clip.sprite.image));
  }
});

// ---- Launched, knocked down, crumple, spin (Dec 27) ----

test('a rising or falling clip plays once, then cycles its loop drawings', () => {
  const h = [2, 2, 2, 2, 3, 3, 3, 3];
  assert.deepEqual([0, 7, 8, 19, 20, 23, 31, 32].map((t) => cycleDrawing(h, 4, t)), [0, 3, 4, 7, 4, 5, 7, 4]);
});

test('Neta: launch, fall and spin are on the brief\'s holds and loop drawings; knockdown starts where his back hits the ground', () => {
  const H = FILE.art.hit, st = (id) => FILE.moves.find((m) => m.id === id);
  for (const [clip, n] of [[H.air.rise, 'launch'], [H.air.fall, 'launch_fall']]) {
    const j = raw(n);
    assert.deepEqual(clip.holds, j.frames.map((f) => f.hold_ticks));
    assert.equal(clip.loopFrom, j.loop_frames[0] - 1);
  }
  assert.deepEqual(H.air.states, ['hitAir', 'hitTumble', 'tumble']);
  assert.deepEqual(H.spin.loop.holds, raw('spin_loop').frames.map((f) => f.hold_ticks));
  assert.deepEqual(H.spin.start.holds, raw('spin_start').frames.map((f) => f.hold_ticks));
  assert.equal(st('knockdown').timeline[0].sprite, raw('knockdown').ground_contact_frame - 1);
  assert.deepEqual(st('knockdownSoft').timeline, st('knockdown').timeline);
  // every reaction state has a drawing now (no placeholder figure)
  for (const id of ['hitAir', 'hitTumble', 'tumble', 'hitSpin', 'grabbed', 'slide', 'knockdown', 'knockdownSoft', 'koDown', 'wakeup', 'groundTech', 'airTech', 'thrown', 'crumple']) {
    assert.ok(st(id)?.sprite && existsSync('data/characters/neta/' + st(id).sprite.image), id);
  }
});

test('Neta: getting up and the crumple fit their states, the rest finishing as he stands', async () => {
  const { loadChar } = await import('./helpers.js');
  const c = loadChar('data/characters/neta/neta.toska.json'), shown = (s) => c.states[s].frames.map((f) => f.sprite.index);
  assert.equal(c.states.wakeup.duration, 12);
  assert.deepEqual([shown('wakeup')[0], shown('wakeup').at(-1)], [0, 8]);
  assert.deepEqual(FILE.art.exit.find((r) => r.from === 'wakeup').frames, [9, 10, 11, 12]);
  const cr = FILE.moves.find((m) => m.id === 'crumple'), j = raw('crumple');
  assert.equal(cr.sprite.holds[0], 45, 'the crumple stun');
  const seen = cr.timeline.map((e) => e.sprite);
  assert.equal(seen.at(-1), j.knees_frames[1] - 1, 'ends on his knees: the face-down drop is not played');
  assert.equal(seen.filter((i) => i === j.hunch_frames[0] - 1).length, 2, 'hunched twice round');
});

// ---- Parry drawings and the universal parry / tech effects (Dec 27) ----

test('Neta: his parry shows the palm out through the catch window, and the catch finishes over idle', async () => {
  const { loadChar } = await import('./helpers.js');
  const c = loadChar('data/characters/neta/neta.toska.json'), s = c.states.parry_start, j = raw('parry');
  const shown = s.frames.map((f) => f.sprite.index);
  assert.equal(shown.length, 27, 'the shared parry length is unchanged');
  s.frames.forEach((f, i) => { if (f.catch) assert.ok(shown[i] >= j.guard_frames[0] - 2 && shown[i] <= j.guard_frames[1] - 2, 'frame ' + i + ' shows the guard'); }); // the sheet leaves out drawing 1
  assert.equal(shown.at(-1), j.frames.length - 2);
  const ex = FILE.art.exit.find((r) => r.from === 'parry_success');
  assert.equal(ex.continue, true);
  assert.deepEqual(ex.holds, raw('parry_success').frames.map((f) => f.hold_ticks));
});

test('the universal parry, throw tech and recovery tech effects are on the brief\'s holds and never mirrored', () => {
  const E = JSON.parse(readFileSync('data/system/effects.json', 'utf8'));
  const src = (n) => JSON.parse(readFileSync('data/UniversalEffects/Parry_Tech_FX/' + n + '/' + n + '.json', 'utf8'));
  for (const [sheet, n] of [[E.slots.sheets.parry_burst, 'parry'], [E.slots.sheets.throw_tech, 'throw_tech'], [E.motion.sheets.techRing, 'recovery_tech']]) {
    assert.deepEqual(sheet.holds, src(n).cells.map((c) => c.hold_ticks), n);
    assert.ok(sheet.additive && sheet.fixed, n);
    assert.ok(existsSync('data/effects/' + sheet.sprite.image), n);
  }
  // (Jan 1: Jay's parry shield replaced the parry burst on the parry cue; its sheet stays, unused. The tech effects are unchanged.)
  assert.equal(E.slots.cues.parry, undefined, 'the old parry effect no longer plays');
  const P = E.parryFx, J = JSON.parse(readFileSync('data/UniversalEffects/Parry_FX/parry_fx/parry_fx.json', 'utf8')), K = 190 / 700;
  assert.ok(P.on);
  assert.deepEqual(P.states, ['parry_start']);
  assert.deepEqual(P.at, [Math.round(240 * K), Math.round(400 * K)], 'the brief\'s anchor: 240 px in front, 400 up, on its 700 px fighter');
  const seg = J.effects.parry_shield.segments;
  assert.deepEqual(P.shield.parts, { start: [0, seg.start.frames], loop: [seg.start.frames, seg.loop.frames], end: [seg.start.frames + seg.loop.frames, seg.end.frames] });
  assert.equal(P.shield.sprite.count, seg.start.frames + seg.loop.frames + seg.end.frames);
  assert.equal(P.success.sprite.count, J.effects.parry_success.segments.play.frames);
  for (const [s, n] of [[P.shield, 'parry_shield'], [P.success, 'parry_success']]) {
    assert.equal(s.hold, J.ticks_per_frame, n);
    assert.ok(s.sprite.additive, n);
    assert.deepEqual([s.sprite.originX, s.sprite.originY], J.effects[n].anchor_in_cell.map((v) => Math.round(v / 2)), n + ': cut on the brief\'s anchor');
    assert.ok(Math.abs(s.sprite.scale - 2 * K) < 0.001, n + ': at the brief\'s size');
    assert.ok(existsSync('data/effects/' + s.sprite.image), n);
  }
  // a short window skips the loop: start + end = 20 frames, inside the parry's own length
  const R = JSON.parse(readFileSync('data/system/systems.json', 'utf8')).parry;
  assert.ok(R.startup + R.window <= seg.start.ticks, 'the catch window closes before the start drawings end, so the loop is skipped');
  assert.ok(seg.start.ticks + seg.end.ticks <= R.startup + R.window + R.recovery);
  assert.deepEqual(E.slots.cues.tech.map((r) => [r.play, r.on, r.at]), [['throw_tech', 'between', 'body']]);
  for (const s of ['airTech', 'groundTech']) assert.equal(E.motion.enter[s].trail, 'techRing', s + ': the ring follows the fighter');
  assert.equal(E.motion.sheets.techRing.once, true);
});

// ---- Dash effects and dash afterimages (Dec 27) ----

test('the dash lines and air dash ring are on the brief\'s holds, behind the fighter, left where the dash began', () => {
  const E = JSON.parse(readFileSync('data/system/effects.json', 'utf8')), M = E.motion;
  const src = (n) => JSON.parse(readFileSync('data/UniversalEffects/Dash_FX/' + n + '/' + n + '.json', 'utf8'));
  for (const [sheet, n] of [[M.sheets.dashLines, 'ground_dash'], [M.sheets.airDashRing, 'air_dash']]) {
    const j = src(n);
    assert.deepEqual(sheet.holds, j.cells.map((c) => c.hold_ticks), n);
    assert.ok(sheet.additive && sheet.behind && !sheet.fixed && !sheet.once, n + ': behind, turns with the dash, not a trail');
    assert.deepEqual([sheet.sprite.originX * 2, sheet.sprite.originY * 2], j.anchor_in_cell, n + ': its own anchor');
    assert.ok(existsSync('data/effects/' + sheet.sprite.image), n);
  }
  assert.equal(M.sheets.dashLines.sprite.offset[1], 68, 'about 250 brief px above the ground');
  const names = (r) => [].concat(r.also ?? []).map((a) => (typeof a === 'string' ? [a, false] : [a.play, !!a.back]));
  assert.deepEqual(names(M.enter.dashF).at(-1), ['dashLines', false]);
  assert.deepEqual(names(M.enter.backdash).at(-1), ['dashLines', true], 'a back dash turns the lines round');
  assert.equal(M.enter.airdashF.play, 'airDashRing');
  assert.deepEqual([M.enter.airdashB.play, M.enter.airdashB.back], ['airDashRing', true]);
});

test('every dash leaves subtle afterimages', () => {
  const D = JSON.parse(readFileSync('data/system/effects.json', 'utf8')).dashAfterimages;
  assert.equal(D.on, true);
  for (const s of ['dashF', 'backdash', 'airdashF', 'airdashB']) {
    const r = D.states[s];
    assert.equal(r.lags.length, r.alpha.length, s);
    assert.ok(r.alpha.every((a, i) => a <= 0.2 && (i === 0 || a < r.alpha[i - 1])), s + ': faint, each fainter than the last');
  }
});
