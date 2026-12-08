// Universal systems, section 2 (docs/specs/universal-systems.md): the Devotion meter. Every source that exists so far;
// the take cap; spending; the meter's limits. The Give / Take archetypes (balanced, martyr, zealot, penitent,
// trickster) and their extras were removed with the Rite meter (Jay, Dec 4: the archetypes are told apart by their
// Rite bars now), so the rules here are the same for every character. EX moves (100 Devotion) went the same day.
// (Vow and Witness gains are tested with those systems.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { compileCharacter } from '../src/core/character.js';
import { perPercent } from '../src/core/devotion.js';
import { px } from '../src/core/fixed.js';
import { runSyncTest } from '../src/net/sync-test.js';
import { loadWorld, loadChar, loadJSON, script, lcg, SYSTEM } from './helpers.js';

const RAW_RULES = loadJSON('data/system/systems.json').devotion;
const M = SYSTEM.meter;
const D = M.unit; // game units in one Devotion point

// A small fighter: quick moves that always combo (long hitstun, no pushback), 10000 health.
const hit = (id, input, damage, more = {}) => ({ id, input, startup: 3, active: 2, recovery: 5, damage, hitstun: 40, blockstun: 12, hitboxes: [[0, 0, 300, 200]], specialCancel: false, ...more });
const fighter = (more = {}) => compileCharacter({ engine: 'Toska', version: 2, character: { id: 't', stats: {} }, ...more,
  moves: [
    hit('5L', '5L', 400),
    hit('5M', '5M', 600, { guard: 'high' }),
    hit('5H', '5H', 1000, { guard: 'low' }),
    hit('big', '5S', 2000),
    hit('huge', '2H', 4000),
    hit('huge2', '2M', 4000),
    hit('fire', '236L', 800, { riteful: { damage: 1200 } }),
    hit('lv1', '214214H', 1500, { kind: 'super' }),
    hit('lv3', '236236H', 3000, { kind: 'super', level: 3 }),
  ] }, SYSTEM);
const T = fighter();

function fight(a = T, b = T, gap = 80) {
  const w = loadWorld(a, b);
  const g = createGame(w);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  const run = (s, p2 = '') => {
    const x = script(s);
    const y = p2 ? script(p2) : [];
    for (let i = 0; i < Math.max(x.length, y.length); i++) step(g, [x[i] ?? 0, y[i] ?? 0], w);
  };
  return { w, g, run, a: g.players[0], d: g.players[1] };
}

test('the rules file: a bar is 100 Devotion, costs and gains are the spec\'s; no archetypes and no EX cost any more', () => {
  assert.equal(RAW_RULES.barSize, 100);
  assert.equal(RAW_RULES.exCost, undefined);
  assert.equal(RAW_RULES.archetypes, undefined);
  assert.deepEqual(RAW_RULES.superCost, { 1: 100, 3: 300 });
  assert.deepEqual(RAW_RULES.gain, { hitPerPct: 3, blockedPerPct: 1, special: 5, hurtPerPct: 2, vowAbsorb: 0.5 });
  assert.equal(RAW_RULES.takeCapPerCombo, 150);
  // In the game everything is a whole number.
  assert.equal(M.barSize, 100 * D);
  const whole = (o) => Object.values(o).every((v) => (v && typeof v === 'object' ? whole(v) : v === null || typeof v === 'string' || Number.isInteger(v)));
  assert.ok(whole(M));
});

test('the cast: everyone holds 400 and has no archetype; an old file that names one still loads', () => {
  for (const id of ['avner', 'malik', 'warteun', 'khairo', 'largos']) {
    const c = loadChar(`data/characters/${id}/${id}.toska.json`);
    assert.equal(c.meterMax, 400 * D, id);
    assert.equal(c.devotion, undefined, `${id}: no archetype`);
  }
  // The archived kits still say `meter: { archetype }`: it is read past, not an error.
  const old = fighter({ meter: { archetype: 'penitent' } });
  assert.equal(old.devotion, undefined);
});

test('dealing damage: 3 per 1% of the opponent\'s max health', () => {
  let f = fight();
  f.run('5+L 5*8');
  assert.equal(10000 - f.d.health, 400);
  assert.equal(f.a.meter, 12 * D, '400 damage = 4% -> 12');
  // Against more health the same damage is a smaller share.
  const tank = compileCharacter({ engine: 'Toska', version: 2, character: { id: 'tank', stats: { health: 20000 } }, moves: [hit('5L', '5L', 400)] }, SYSTEM);
  f = fight(T, tank);
  f.run('5+L 5*8');
  assert.equal(f.a.meter, 6 * D, '400 of 20000 = 2% -> 6');
});

test('your attack blocked: 1 per 1% of the damage it would have done; the defender builds nothing by blocking', () => {
  const f = fight();
  f.run('5+S 5*8', '6*12');
  assert.equal(f.d.health, 10000, 'blocked');
  assert.equal(f.a.meter, 20 * D, '2000 damage = 20% -> 20');
  assert.equal(f.d.meter, 0);
});

test('doing a special move: +5, on hit, block or whiff alike; a Riteful special too; a super gives nothing for it', () => {
  let f = fight(T, T, 1400);
  f.run('2 3 6+L 5*12');
  assert.equal(f.a.meter, 5 * D, 'whiffed special');
  f.run('2 3 6+L 5*12');
  assert.equal(f.a.meter, 10 * D, 'twice');
  f = fight(T, T, 1400);
  f.a.riteful = 60; // (as a Rite Cancel leaves it)
  const seen = new Set();
  for (const r of script('2 3 6+L 5*12')) { step(f.g, [r, 0], f.w); seen.add(f.a.state); }
  assert.ok(seen.has('fire_rf'));
  assert.equal(f.a.meter, 5 * D, 'the Riteful version costs no Devotion and gives its 5');
  f.a.meter = 100 * D;
  f.run('2 1 4 2 1 4+H 5*12');
  assert.equal(f.a.meter, 0, 'a level 1 super costs 100 and gives no 5');
});

test('whiffs give nothing: normals, and a special beyond its 5', () => {
  const f = fight(T, T, 1400);
  f.run('5+L 5*10 5+M 5*10 5+H 5*10 5+S 5*10');
  assert.equal(f.a.meter, 0);
  assert.equal(f.d.meter, 0);
});

test('taking damage: 2 per 1% of your max health lost', () => {
  const f = fight();
  f.run('5+H 5*8');
  assert.equal(10000 - f.d.health, 1000);
  assert.equal(f.d.meter, 20 * D, '10% lost -> 20');
});

test('take is capped at 150 Devotion per combo received, and a new combo starts a new count', () => {
  const f = fight();
  const lost = () => 10000 - f.d.health;
  f.run('5+S 5*10');
  assert.equal(f.d.meter, 40 * D, '2000 damage = 20% -> 40');
  f.run('2+H 5*10');
  assert.equal(f.d.combo.hits, 2);
  assert.ok(f.d.meter < 150 * D, `under the cap so far (${f.d.meter / D})`);
  assert.ok(Math.abs(f.d.meter - lost() * 2) <= 2 * 2, 'every hit so far paid in full');
  f.run('2+M 5*10 5+H 5*10 5+L 5*10');
  assert.ok(lost() * 2 > 150 * D + 10 * D, `uncapped, this combo would have given well over 150 (${lost() * 2 / D})`);
  assert.equal(f.d.meter, 150 * D, 'capped at 150');
  assert.equal(f.d.combo.took, 150 * D);
  // The attacker's side has no cap.
  assert.ok(f.a.meter > 0 && f.d.combo.gave === f.a.meter, 'the combo counts what it gave the attacker');
  // Let the combo end, then hit again.
  f.run('5*80');
  assert.equal(f.d.combo, null);
  const before = f.d.meter;
  f.run('5+L 5*8');
  assert.ok(f.d.meter > before, 'a new combo gives again');
});

test('the combo keeps a tally of Devotion per source (for the training readouts)', () => {
  const f = fight();
  f.run('5+L 5*8 2 3 6+L 5*10');
  const c = f.d.combo;
  assert.equal(c.hits, 2);
  assert.equal(c.by.special, 5 * D);
  assert.equal(c.by.hit + c.by.special, f.a.meter);
  assert.equal(c.by.hurt, f.d.meter);
  assert.equal(c.gave, f.a.meter);
});

test('no variety bonus any more (it was the trickster\'s): a repeated move and a high / low switch give the plain amount', () => {
  const f = fight();
  const base = (dmg) => perPercent(dmg, 10000, M.gain.hitPerPct);
  const dealt = (s) => { const hp = f.d.health, b = f.a.meter; f.run(s); return [hp - f.d.health, f.a.meter - b]; };
  for (const s of ['5+L 5*8', '5+L 5*8', '5+M 5*8', '5+H 5*8', '5+M 5*8']) {
    const [dmg, got] = dealt(s);
    assert.equal(got, base(dmg), s);
  }
  assert.equal(f.d.combo.hits, 5);
});

test('spending: supers 100 (level 1) or 300 (level 3), and none comes out without the meter', () => {
  const c = T;
  assert.equal(c.states.fire_rf.move.cost.meter, 0, 'a Riteful version costs no Devotion');
  assert.equal(c.states.lv1.move.cost.meter, 100 * D);
  assert.equal(c.states.lv3.move.cost.meter, 300 * D);
  assert.equal(c.states.lv1.move.level, 1);
  assert.equal(c.states.lv3.move.level, 3);
  for (const [input, id, cost] of [['2 1 4 2 1 4+H', 'lv1', 100], ['2 3 6 2 3 6+H', 'lv3', 300]]) {
    let f = fight(c, c, 1400);
    f.a.meter = cost * D - 1;
    const seen = new Set();
    for (const r of script(`${input} 5*6`)) { step(f.g, [r, 0], f.w); seen.add(f.a.state); }
    assert.ok(!seen.has(id), `${id} with one point too little`);
    f = fight(c, c, 1400);
    f.a.meter = cost * D;
    for (const r of script(`${input} 5*2`)) { step(f.g, [r, 0], f.w); seen.add(f.a.state); }
    assert.ok(seen.has(id), `${id} with exactly ${cost}`);
    assert.equal(f.a.meter, 0);
  }
  // A move can name its own cost, in Devotion; a special that costs Devotion gives no 5 for being one (War'Teun's Swap).
  const own = compileCharacter({ engine: 'Toska', version: 2, character: { id: 'o', stats: {} }, moves: [hit('s', '236236H', 100, { kind: 'super', meterCost: 250 }), hit('paid', '214L', 100, { meterCost: 100 })] }, SYSTEM);
  assert.equal(own.states.s.move.cost.meter, 250 * D);
  const f = fight(own, own, 1400);
  f.a.meter = 150 * D;
  f.run('2 1 4+L 5*12');
  assert.equal(f.a.meter, 50 * D, 'the paid special: 100 spent, nothing gained');
  assert.throws(() => compileCharacter({ engine: 'Toska', version: 2, character: { id: 'o', stats: {} }, moves: [hit('s', '236236H', 100, { kind: 'super', level: 2 })] }, SYSTEM), /level must be one of 1, 3/);
});

test('the meter never goes above 400 or below 0', () => {
  const f = fight();
  f.a.meter = 400 * D - 50;
  f.d.meter = 400 * D - 50;
  f.run('5+S 5*10');
  assert.equal(f.a.meter, 400 * D);
  assert.equal(f.d.meter, 400 * D);
  assert.equal(f.d.combo.gave, 50, 'the combo counts only what was really gained');
  // A long random fight (Rite Cancels and Riteful specials in it): always inside the limits, always whole numbers.
  const w = loadWorld(T, T);
  const rnd = lcg(404);
  const plans = ['5+L', '5+M', '5+H', '5+S', '2 3 6+L', '5+L 5*3 5+RS 5*4 2 3 6+L', '2 1 4 2 1 4+H', '2 3 6 2 3 6+H', '4*8', '6*8', '9', '5*3'];
  const queues = [[], []];
  let low = 0, spent = 0;
  const last = [0, 0];
  const r = runSyncTest(w, (g) => {
    for (const i of [0, 1]) {
      const p = g.players[i];
      assert.ok(Number.isInteger(p.meter) && p.meter >= 0 && p.meter <= 400 * D, `meter ${p.meter}`);
      if (p.meter === 0) low++;
      if (p.meter < last[i]) spent++;
      last[i] = p.meter;
      if (!queues[i].length) {
        let raws = script(plans[rnd() % plans.length]);
        if (p.facing < 0) raws = raws.map((x) => (x & ~3) | ((x & 1) << 1) | ((x & 2) >> 1));
        queues[i] = raws;
      }
    }
    return [queues[0].shift(), queues[1].shift()];
  }, { frames: 5000, distance: 8 });
  assert.ok(r.ok, `desync at ${r.failFrame}: ${r.diff}`);
  assert.ok(low > 0 && spent > 0, `meter was built and spent (${spent} spends)`);
});
