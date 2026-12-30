// Neta's names and voice (Jay's brief, Dec 25): the shown names, and which line src/ui/voice-plan.js calls for and when.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { commandList } from '../src/ui/command-list.js';
import { reversalChoices } from '../src/ui/training/reversal.js';
import { RANK, createVoiceWatch, roundLine } from '../src/ui/voice-plan.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';

const PATH = 'data/characters/neta/neta.toska.json', DUMMY = 'tests/fixtures/dummy/dummy.toska.json';
const FILE = loadJSON(PATH), N = loadChar(PATH), V = FILE.art.voice;
const W = loadWorld(PATH, DUMMY);
const files = (x) => (x == null ? [] : typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(files) : files(x.play));
const base = (f) => f.replace('Voices/', '').replace(/\.mp3.*$/, '');

/** Plays P1's keys and lists his lines: [frame, line, rank]. A line lasts `long` frames. */
function lines(keys, { random = () => 0, long = 0, world = W, prep } = {}) {
  const g = createGame(world), out = [], v = createVoiceWatch({ random });
  g.players[0].x = -px(150); g.players[1].x = px(150);
  prep?.(g);
  let rank = 0, left = 0;
  script(keys).forEach((r, i) => {
    step(g, [r, 0], world);
    if (left > 0) left--;
    for (const l of v.update(g, world, (s) => (s === 0 && left > 0 ? rank : 0))) {
      if (l.p !== 0) continue;
      if (l.stop) { left = 0; out.push([i, 'stop']); continue; }
      rank = l.rank; left = long;
      out.push([i, base(l.file), l.rank, l.file]);
    }
  });
  return out;
}

test('Neta: the command list shows the brief\'s names, the stance attacks in a group of their own', () => {
  const list = commandList(FILE, N), rows = (t) => list.find((g) => g.title === t).rows.map((r) => [r.name, r.input]);
  assert.deepEqual(rows('Rite').sort(), [['Abide', 'R'], ['Black Sun', '2R'], ['Rite Cashout', 'H+R']]); // the Cashout joined them (Dec 27)
  assert.deepEqual(rows('From Abide'), [['Reclaim', 'L'], ['Verdict', 'M'], ['Burial', 'H']]);
  assert.deepEqual(rows('Specials').sort(), [['Catalyst', '214 L / M / H'], ['Gehenna', '236 L / M / H']]);
  assert.deepEqual(rows('Supers'), [['Forty Days', '236236S']]);
  assert.equal(rows('Normals').length, 7); // 5S joined them (Dec 26)
  assert.deepEqual(rows('Throws').map((r) => r[1]).sort(), ['4H', '6H']);
  assert.ok(!reversalChoices(N, FILE).some((c) => /Reclaim|Verdict|Burial/.test(c.label)), 'not reversals: they need the stance');
});

test('Neta: every voice file named exists, every state named exists, and the unmatched files stay out', () => {
  const used = files([...V.say, ...Object.values(V.round)]);
  // `awaiting`: wired before its files exist (the Riteful lines, Dec 26); nothing else may name a missing file.
  assert.deepEqual(V.say.filter((s) => s.awaiting).map((s) => s.play), [['Voices/Riteful_1.mp3', 'Voices/Riteful_2.mp3']]);
  for (const f of files([...V.say.filter((s) => !s.awaiting), ...Object.values(V.round)])) assert.ok(fs.existsSync('data/characters/neta/' + f.split('#')[0]), f);
  for (const s of V.say) { assert.ok(RANK[s.rank], s.rank); for (const id of s.in) assert.ok(N.states[id], id); }
  const left = fs.readdirSync('data/characters/neta/Voices').map((f) => base(f)).filter((f) => !used.some((u) => base(u) === f));
  assert.deepEqual(left, ['GettingHit_1', 'GettingHit_2']);
});

test('Neta: each special says one of its own lines, on its first frame (Gehenna on frame 14)', () => {
  for (const [keys, id, names] of [['5+R', 'stanceEnter', ['Abide_1', 'Abide_1']], ['2+R', 'daigaBall2R', ['BlackSun_1', 'BlackSun_3']],
    ['2 1 4+M', 'turningSwipeM', ['Catalyst_1', 'Catalyst_2']], ['2 3 6+H', 'laughingPoolH', ['Gehenna_1', 'Gehenna_2']]]) {
    const at = 2 + keys.split(' ').length + (id === 'laughingPoolH' ? 14 : 0);
    [0, 0.99].forEach((r, k) => {
      const out = lines(`5*3 ${keys} 5*40`, { random: () => r });
      assert.deepEqual(out.map((l) => l.slice(0, 2)), [[at, names[k]]], id);
    });
  }
});

test('Neta: a stance attack speaks over Abide; the same rank does not cut in, and a normal never cuts a special', () => {
  const said = (keys, o) => lines(keys, { long: 200, ...o }).map((l) => l[1]);
  for (const [b, line] of [['L', 'Reclaim_1'], ['M', 'Verdict_1'], ['H', 'Burial_1']]) assert.deepEqual(said(`5*3 5+R 5*30 5+${b} 5*20`), ['Abide_1', line]);
  assert.deepEqual(said('5*3 2 1 4+L 5*70 2 1 4+L 5*30'), ['Catalyst_1'], 'one special over another waits its turn');
  assert.deepEqual(said('5*3 2 1 4+L 5*70 5+H 5*30'), ['Catalyst_1']);
});

test('Neta: normals speak about one time in three; a heavy plays one take, not the whole file; mediums have no file yet', () => {
  for (const b of ['L', 'H']) {
    assert.equal(lines(`5*3 5+${b} 5*50`, { random: () => 0.32 }).length, 1);
    assert.equal(lines(`5*3 5+${b} 5*50`, { random: () => 0.34 }).length, 0);
    assert.match(lines(`5*3 5+${b} 5*50`)[0][3], /#t=[\d.]+,[\d.]+$/);
  }
  assert.equal(lines('5*3 5+M 5*50').length, 0);
});

test('Neta: never the same line twice in a row where there are several', () => {
  const said = lines('5*3 ' + '2 1 4+L 5*80 '.repeat(5).trim()).map((l) => l[1]);
  assert.deepEqual(said, ['Catalyst_1', 'Catalyst_2', 'Catalyst_1', 'Catalyst_2', 'Catalyst_1']);
});

test('Neta: Forty Days laughs as his arms go up, then the rain line takes over; being hit out of it ends the laugh', () => {
  const world = W, full = (g) => { g.players[0].meter = N.meterMax; };
  const out = lines('5*3 2 3 6 2 3 6+S 5*300', { long: 800, prep: full });
  assert.deepEqual(out.map((l) => l[1]), ['FortyDays_1', 'FortyDays_2']);
  assert.equal(out[1][0] - out[0][0], 87);
  const g = createGame(world), v = createVoiceWatch({ random: () => 0 }), seen = [];
  full(g);
  for (const r of script('5*3 2 3 6 2 3 6+S 5*70')) { step(g, [r, 0], world); seen.push(...v.update(g, world)); }
  assert.equal(base(seen.at(-1).file), 'FortyDays_1');
  g.cues = [{ type: 'hit', p: 1, raw: 300 }];
  assert.ok(v.update(g, world, () => RANK.super).some((l) => l.stop && l.p === 0));
});

test('a file\'s hurt lines: light one time in three, heavy and launched every time, over anything but a round line', () => {
  const chars = [{ ...N, art: { ...N.art, voice: { hurt: { light: { play: 'a', chance: 0.33 }, heavy: { play: 'b' }, launch: { play: 'c' } } } } }, W.chars[1]];
  const world = { ...W, chars };
  const say = (raw, state, { r = 0.5, now = 0 } = {}) => {
    const g = createGame(world), v = createVoiceWatch({ random: () => r });
    v.update(g, world);
    g.players[0].state = state; g.cues = [{ type: 'hit', p: 1, raw }];
    return v.update(g, world, () => now).map((l) => l.file).join();
  };
  assert.equal(say(300, 'hitStand'), '');
  assert.equal(say(300, 'hitStand', { r: 0.1 }), 'a');
  assert.equal(say(600, 'hitStand'), '', 'mediums have no line in the brief');
  assert.equal(say(900, 'hitStand', { now: RANK.super }), 'b');
  assert.equal(say(900, 'hitAir'), 'c');
  assert.equal(say(900, 'hitAir', { now: RANK.round }), '');
});

test('round lines: who says what when a round or the match ends', () => {
  const m = (o) => ({ phase: 'ko', roundWinner: 0, winner: -1, wins: [0, 0], ...o });
  assert.deepEqual([0, 1].map((i) => roundLine(m(), i, 2)), ['win', 'lose']);
  assert.deepEqual([0, 1].map((i) => roundLine(m({ phase: 'timeup' }), i, 2)), ['win', 'timeLoss']);
  assert.deepEqual([0, 1].map((i) => roundLine(m({ wins: [1, 0] }), i, 2)), [null, 'matchLose']);
  assert.deepEqual([0, 1].map((i) => roundLine(m({ phase: 'end', winner: 0 }), i, 2)), ['matchWin', null]);
  assert.deepEqual([0, 1].map((i) => roundLine(m({ roundWinner: 2 }), i, 2)), [null, null]);
});

test('Neta: a whole match: the start line each round (after the last line finishes), then the win lines', () => {
  const world = loadWorld(PATH, DUMMY, { match: loadJSON('data/system/match.json') });
  const g = createGame(world), v = createVoiceWatch({ random: () => 0 }), said = [];
  let left = 0, fought = 0;
  for (let i = 0; i < 1200 && g.match.phase !== 'end'; i++) {
    fought = g.match.phase === 'fight' ? fought + 1 : 0;
    if (fought === 120) g.players[1].health = 0;
    step(g, [0, 0], world);
    if (left > 0) left--;
    for (const l of v.update(g, world, (s) => (s === 0 && left > 0 ? RANK.round : 0))) if (l.p === 0) { said.push(base(l.file)); left = 170; }
  }
  // The match ends 150 frames after the last KO; its line comes on that frame.
  assert.deepEqual(said, ['RoundStart_1', 'WinningRound', 'RoundStart_1', 'WinningMatdh']);
});
