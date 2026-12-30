// Neta's Riteful Catalyst (214) and Riteful Gehenna (236) (owner's brief, Dec 26): two hits with a gap between them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { applyTuning } from '../src/core/tuning.js';
import { compileCharacter } from '../src/core/character.js';
import { cleanTuning, addTuning } from '../src/ui/movement-tuning.js';
import { commandList } from '../src/ui/command-list.js';
import { createVoiceWatch } from '../src/ui/voice-plan.js';
import { SYSTEM, loadWorld, loadChar, loadJSON, script } from './helpers.js';

const DIR = 'data/characters/neta/', PATH = DIR + 'neta.toska.json', AVNER = 'data/characters/avner/avner.toska.json';
const FILE = loadJSON(PATH), POOL = loadJSON(DIR + 'raw/236/236.json').fx, SWIPE = loadJSON(DIR + 'raw/214/214.json');
const PX = 190 / 700, HITS = ['hit', 'counter', 'witness'];
const kinds = (g) => g.projectiles.map((q) => q.kind);
const has = (g, k) => g.projectiles.find((q) => q.kind.startsWith(k));

/** A Riteful special from `gap` px: play(n, opponent's keys, each) steps n frames; t = the move's own frame. */
function start(keys, gap, { foe = '5', at = 0, world = loadWorld(PATH, AVNER) } = {}) {
  const g = createGame(world), [p, o] = g.players;
  p.x = at * 100 - gap * 50; o.x = at * 100 + gap * 50;
  const m = { g, p, o, world, t: -1, log: [], most: 0 };
  const one = (raw, hold) => {
    step(g, [raw, script(hold)[0]], world);
    if (m.t >= 0 || p.state.endsWith('_rf')) m.t++;
    for (const c of g.cues) if (c.p === 0 && [...HITS, 'block'].includes(c.type)) m.log.push([m.t, c.type === 'block' ? 'block' : 'hit', c.move]);
    m.most = Math.max(m.most, o.combo?.hits ?? 0);
  };
  m.play = (n, hold = foe, each = () => {}) => { for (let i = 0; i < n; i++) { one(0, hold); each(); } };
  m.press = (k, hold = foe) => { for (const raw of script(k)) one(raw, hold); };
  m.play(4);
  p.riteful = 180;
  m.press(keys);
  return m;
}

test('Neta Riteful: by the same rule as Avner: a Rite Cancel, then the special; it costs nothing more, and only once', () => {
  for (const [path, keys, id, normal] of [[PATH, '2 1 4+M', 'turningSwipeM_rf', 'turningSwipeM'], [PATH, '2 3 6+H', 'laughingPoolH_rf', 'laughingPoolH'], [AVNER, '2 1 4+M', 'waningM_rf', 'waningM']]) {
    const world = loadWorld(path, AVNER), g = createGame(world), [p, o] = g.players;
    p.x = -4000; o.x = 4000;
    const run = (s) => { for (const raw of script(s)) step(g, [raw, 0], world); };
    run('5*4 ' + keys + ' 5');
    assert.equal(p.state, normal, 'the plain one without a Rite Cancel');
    for (let i = 0; i < 400 && !(p.state === 'idle' && o.state === 'idle' && !g.projectiles.length); i++) run('5');
    p.rite = p.riteMax;
    p.x = -4000; o.x = 4000;
    run('5*2 5+L');
    for (let i = 0; i < 20 && !p.contact; i++) run('5');
    run('5+RS');
    for (let i = 0; i < 20 && !p.riteful; i++) run('5');
    run('5*12');
    const paid = p.riteMax - p.rite;
    assert.equal(paid, 1, id);
    assert.ok(p.riteful > 0);
    run(keys + ' 5');
    assert.equal(p.state, id);
    assert.equal(p.riteMax - p.rite, paid, 'nothing more to pay');
    assert.equal(p.riteful, 0, 'used up');
  }
});

test('Riteful Catalyst: two balls, two bolts, two puddles and spikes, the second set 330 px on and 15 ticks later', () => {
  for (const k of 'LMH') {
    const m = start('2 1 4+' + k, 700), seen = {};
    m.play(80, '5', () => { for (const q of m.g.projectiles) if (q.age === 0) seen[q.kind] ??= [m.t, (q.x - m.p.x) / 100]; });
    const f = SWIPE.fx, late = 15, off = 330 * PX;
    const near = (kind, t, x) => { assert.equal(seen[kind][0], t, kind); assert.ok(Math.abs(seen[kind][1] - x) < 0.1, kind + ' ' + seen[kind][1]); };
    const strike = FILE.projectiles['daigaGround' + k].spawn[0];
    near('daigaBallRf', f.ball.start_tick + late, off);
    near('daigaBolt' + k, f.bolt.start_tick, 0);
    near('daigaBoltRf' + k, f.bolt.start_tick + late, off);
    near('daigaGroundRfA' + k, f.ground.start_tick, strike);
    near('daigaGroundRfB' + k, f.ground.start_tick + late, strike + off);
    const s = m.world.chars[0].states['turningSwipe' + k + '_rf'];
    assert.equal(s.frames.length, SWIPE.total_ticks, 'the brief body, unchanged');
    assert.ok(s.frames.length < f.ground.spike_active_from_tick, 'free before the first spike');
  }
});

test('Riteful Catalyst: each spike hits once and the first carries into the second, one combo, at every range', () => {
  for (const [k, gaps] of [['L', [60, 110, 180]], ['M', [120, 200, 290]], ['H', [200, 280, 370]]]) for (const gap of gaps) for (const foe of ['5', '2']) {
    const m = start('2 1 4+' + k, gap, { foe });
    m.play(90);
    const spikes = m.log.filter((l) => l[2].startsWith('daigaGround'));
    assert.deepEqual(spikes, [[40, 'hit', 'daigaGroundRfA' + k], [55, 'hit', 'daigaGroundRfB' + k]], `${k} ${gap} ${foe}`);
    assert.equal(m.most, m.log.length, 'one combo');
    assert.ok(!m.log.some((l) => l[2].startsWith('daigaBoltRf')), 'the second bolt does not hit');
  }
});

test('Riteful Catalyst: by the wall the second set strikes at the edge, ball and bolt with it', () => {
  for (const flip of [1, -1]) {
    const world = loadWorld(PATH, AVNER), half = world.battle.halfWidthUnits, g = createGame(world), [p, o] = g.players;
    p.x = flip * (half - 25000); o.x = flip * (half - 5000);
    const run = (s, f) => { for (const raw of script(s)) { step(g, [raw, 0], world); f?.(); } };
    run('5*4');
    assert.equal(p.facing, flip);
    p.riteful = 180;
    const at = {};
    run((flip > 0 ? '2 3 6+H' : '2 1 4+H').replace(...(flip > 0 ? ['2 3 6', '2 1 4'] : ['2 1 4', '2 3 6'])));
    run('5*60', () => { for (const q of g.projectiles) at[q.kind] = q.x; });
    assert.equal(at.daigaGroundRfBH, flip * (half - 3000));
    assert.ok(Math.abs(at.daigaBoltRfH + flip * FILE.projectiles.daigaGroundH.spawn[0] * 100 - at.daigaGroundRfBH) <= 1, 'the bolt lands where the spike comes up');
    assert.equal(at.daigaBallRf, at.daigaBoltRfH);
  }
});

test('Riteful Catalyst: hit before the second bolt falls, the second set goes; the stance does not stop it', () => {
  const a = start('2 1 4+L', 500);
  a.play(10);
  a.p.combo = { hits: 1 };
  a.play(2);
  assert.ok(!has(a.g, 'daigaBallRf'));
  const b = start('2 1 4+L', 500);
  b.play(21);
  b.press('5+R');
  assert.equal(b.p.state, 'stanceEnter');
  b.play(20);
  assert.ok(has(b.g, 'daigaGroundRfBL'));
});

test('Riteful Gehenna: the spike hits, sinks, waits the gap and hits again over the pool, then sends them toward him', () => {
  for (const [k, x] of [['L', 81], ['M', 170], ['H', 250]]) for (const off of [-50, 0, 50]) for (const foe of ['5', '2']) {
    const m = start('2 3 6+' + k, x + off, { foe });
    let from = null, high = 0;
    m.play(82 - m.t, foe, () => { high = Math.max(high, m.o.y); if (m.log.length === 1) { from ??= m.o.x; assert.ok(Math.abs(m.o.x - from) <= 100, 'straight up'); } });
    m.play(20);
    assert.deepEqual(m.log.map((l) => l.slice(1)), [['hit', 'daigaPoolRfA'], ['hit', 'daigaPoolRfB']], `${k} ${off} ${foe}`);
    assert.equal(m.most, 2);
    assert.ok(high < 9000, 'a short way up');
    assert.ok(m.o.y > 0 && (m.o.x - from) * m.p.facing < 0, 'toward Neta');
  }
});

test('Riteful Gehenna: drawn as the brief: flare and spike, two ticks sinking, the rest loop for the gap, the whole trigger again', () => {
  const m = start('2 3 6+M', 170), P = m.world.chars[0].projectiles, h = POOL.triggered.cells.map((c) => c.hold_ticks);
  const A = P.daigaPoolRfA, B = P.daigaPoolRfB, sum = (l) => l.reduce((a, b) => a + b, 0);
  assert.deepEqual(A.anim.wake, [...h.slice(0, 11), 1, 1]);
  assert.deepEqual(A.anim.wakeCells, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 4, 3]);
  assert.deepEqual([B.anim.from, B.anim.loop, B.anim.wake], [POOL.form.cells.length, POOL.rest.cells.map((c) => c.hold_ticks), h]);
  let woke = null, turned = null, again = null, gone = null;
  m.play(140, '5', () => {
    const a = has(m.g, 'daigaPoolRfA'), b = has(m.g, 'daigaPoolRfB');
    if (a?.woke >= 0) woke ??= m.t;
    if (b) turned ??= m.t;
    if (b?.woke >= 0) again ??= m.t;
    if (turned !== null && !b) gone ??= m.t;
  });
  assert.equal(turned - woke, sum(A.anim.wake));
  assert.equal(again - turned, 30, 'the gap');
  assert.equal(gone - again, sum(h));
});

test('Riteful Gehenna: blocked, the second must be blocked too; missed, the second still comes', () => {
  const m = start('2 3 6+M', 120, { foe: '6' });
  let loose = false;
  m.play(90, '6', () => { if (m.log.length === 1 && m.o.state !== 'blockStand') loose = true; });
  assert.deepEqual(m.log.map((l) => l.slice(1)), [['block', 'daigaPoolRfA'], ['block', 'daigaPoolRfB']]);
  assert.ok(!loose, 'held in between');
  const n = start('2 3 6+M', 170);
  for (let i = 0; i < 60 && !(has(n.g, 'daigaPoolRfA')?.woke >= 0); i++) n.play(1);
  n.o.x += 30000;
  let second = false;
  n.play(80, '5', () => { second ||= has(n.g, 'daigaPoolRfB')?.woke >= 0; });
  assert.ok(second);
  assert.equal(n.log.length, 0);
});

test('Riteful Gehenna: Neta hit while it waits, during the first spike or in the gap: the pool goes and no second spike comes', () => {
  for (const when of [(m) => has(m.g, 'daigaPoolRfA'), (m) => m.log.length === 1, (m) => has(m.g, 'daigaPoolRfB')]) {
    const m = start('2 3 6+M', when.length && 170);
    for (let i = 0; i < 90 && !when(m); i++) m.play(1);
    assert.ok(when(m));
    m.p.combo = { hits: 1, used: {} };
    m.play(2);
    assert.deepEqual(kinds(m.g), []);
  }
});

test('Riteful Gehenna: one pool at a time, normal and Riteful counted together', () => {
  const m = start('2 3 6+L', 700);
  m.play(60);
  assert.deepEqual(kinds(m.g), ['daigaPoolRfA']);
  m.press('2 3 6+H');
  m.play(20);
  assert.deepEqual(kinds(m.g), ['daigaPool']);
  m.play(40);
  m.p.riteful = 180;
  m.press('2 3 6+H');
  m.play(20);
  assert.deepEqual(kinds(m.g), ['daigaPoolRfA']);
});

test('Neta tuning: the three settings hold the brief numbers, the defaults change nothing, and each one works', () => {
  const S = FILE.tuning.settings, by = Object.fromEntries(S.map((s) => [s.key, s.value]));
  assert.deepEqual(by, { riteful_catalyst_offset_x: 330, riteful_catalyst_delay_ticks: 15, riteful_gehenna_gap_ticks: 30 });
  assert.deepEqual(applyTuning(FILE, by), FILE);
  assert.equal(applyTuning(FILE, { jump_height: 9 }), FILE);
  addTuning(FILE.tuning);
  assert.deepEqual(cleanTuning({ riteful_gehenna_gap_ticks: 500, riteful_catalyst_offset_x: 330, nonsense: 4 }), { riteful_gehenna_gap_ticks: 90 });
  const world = (over) => loadWorld(compileCharacter(applyTuning(FILE, over), SYSTEM), AVNER);
  for (const gap of [10, 20, 45, 60, 90]) { // both hits land and both blocks hold whatever the gap
    for (const [foe, x, what] of [['5', 170, 'hit'], ['6', 120, 'block']]) {
      const m = start('2 3 6+M', x, { foe, world: world({ riteful_gehenna_gap_ticks: gap }) });
      m.play(75 + gap);
      assert.deepEqual(m.log.map((l) => l[1]), [what, what], `gap ${gap} ${foe}`);
      if (what === 'hit') assert.equal(m.most, 2, 'gap ' + gap);
    }
  }
  const m = start('2 1 4+L', 700, { world: world({ riteful_catalyst_delay_ticks: 25, riteful_catalyst_offset_x: 500 }) });
  let at = null;
  m.play(60, '5', () => { const q = has(m.g, 'daigaGroundRfBL'); if (q?.age === 0) at = [m.t, (q.x - m.p.x) / 100]; });
  assert.equal(at[0], 19 + 25);
  assert.ok(Math.abs(at[1] - 103 - 500 * PX) < 0.1);
});

test('Neta Riteful: listed by name, and they say a Riteful line in place of the normal one', () => {
  const list = commandList(FILE, loadChar(PATH)).find((x) => x.title === 'Riteful').rows;
  assert.deepEqual(list.map((r) => [r.name, r.input, r.tag]).sort(), [['Riteful Catalyst', '214 L / M / H', 'while Riteful'], ['Riteful Gehenna', '236 L / M / H', 'while Riteful']]);
  for (const keys of ['2 1 4+L', '2 3 6+H']) {
    const m = start('5', 700), v = createVoiceWatch({ random: () => 0 }), said = [];
    m.p.riteful = 180;
    for (const raw of script(keys + ' 5*40')) { step(m.g, [raw, 0], m.world); for (const l of v.update(m.g, m.world, () => 0)) said.push(l.file); }
    assert.deepEqual(said, ['Voices/Riteful_1.mp3']);
  }
});
