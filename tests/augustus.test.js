// Augustus (Jay, Dec 27; data/characters/augustus/raw/Augustus_Brief.md): he took Toyle's place in the cast. First
// drawings: idle and 5L / 5M / 5H, in two colours (black and gold; crimson as its own painted sheets).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';
import { createAwakeningDemo } from '../src/ui/awakening-demo.js';

const DIR = 'data/characters/augustus/';
const PATH = DIR + 'augustus.toska.json';
const brief = (n) => loadJSON(`${DIR}raw/${n}/${n}.json`);

test('Augustus: every animation plays the brief drawings for the brief holds', () => {
  const c = loadChar(PATH);
  for (const n of ['idle', '5L', '5M', '5H', '2L', '2M', '2H']) {
    const b = brief(n), frames = c.states[n].frames;
    assert.equal(frames.length, b.total_ticks, n);
    assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), n);
  }
});

test('Augustus: the walks play every brief drawing in order, at 3 frames each (the brief says 5; sped up so he is not too slow), and he is the slowest walker', () => {
  const c = loadChar(PATH), avner = loadChar('data/characters/avner/avner.toska.json');
  for (const [state, n] of [['walkF', 'walk_forward'], ['walkB', 'walk_back']]) {
    const b = brief(n);
    assert.deepEqual(c.states[state].frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(3).fill(i)), state);
  }
  assert.ok(c.stats.walkForward < avner.stats.walkForward && c.stats.walkBack < avner.stats.walkBack);
  assert.ok(c.stats.walkBack < c.stats.walkForward);
});

test('Augustus: crouch loops the brief drawings; going down and standing up play theirs; the crouch is about 58% of his height', () => {
  const c = loadChar(PATH), file = loadJSON(PATH);
  const b = brief('crouch_loop');
  assert.deepEqual(c.states.crouch.frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)));
  const down = file.art.exit.filter((r) => r.into.includes('crouch')), up = file.art.exit.find((r) => r.from === 'crouch');
  assert.deepEqual(down.map((r) => r.from).sort(), ['idle', 'walkB', 'walkF']);
  for (const r of down) assert.deepEqual(r.holds, brief('crouch_enter').frames.map((f) => f.hold_ticks));
  assert.deepEqual(up.holds, brief('crouch_exit').frames.map((f) => f.hold_ticks));
  const ratio = file.character.stats.crouchHurt[0][3] / file.character.stats.standHurt[0][3];
  assert.ok(Math.abs(ratio - 0.58) < 0.02, 'crouch height ' + ratio);
});

test('Augustus: 5S hits on the brief drawing, carries him about a body length forward and shoves them far back', () => {
  const c = loadChar(PATH), b = brief('5S'), frames = c.states['5S'].frames;
  assert.equal(frames.length, b.total_ticks);
  assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)));
  const hits = frames.map((f, i) => (f.hit.length ? i : -1)).filter((i) => i >= 0);
  assert.equal(hits[0], b.startup_ticks);
  assert.deepEqual([...new Set(hits.map((i) => frames[i].sprite.index + 1))], b.airborne_frames, 'it hits while he is in the air');
  const run = (gap) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -20000; g.players[1].x = -20000 + gap * 100;
    let hit = false;
    for (const raw of script('5*4 5+S 5*80')) { step(g, [raw, 0], world); hit ||= g.cues.some((q) => q.type === 'hit' && q.move === '5S'); }
    return { hit, moved: (g.players[0].x + 20000) / 100, apart: (g.players[1].x - g.players[0].x) / 100 };
  };
  const miss = run(500);
  assert.ok(miss.moved >= 80 && miss.moved <= 100, 'carried ' + miss.moved);
  const r = run(150);
  assert.ok(r.hit, 'reaches from 150 px');
  assert.ok(r.apart > 250, 'shoved far back: ' + r.apart);
});

test('Augustus: each attack starts hitting on the brief hit drawing; the 5H stomp does not hit and the slam is an overhead', () => {
  const c = loadChar(PATH);
  for (const n of ['5L', '5M', '5H', '5S', '2L', '2M', '2H']) {
    const b = brief(n), first = c.states[n].frames.findIndex((f) => f.hit.length);
    assert.equal(first, b.startup_ticks, n);
    assert.equal(c.states[n].frames[first].sprite.index, b.hit_frame - 1, n);
  }
  assert.ok(!c.states['5H'].frames[brief('5H').stomp.tick].hit.length, 'the stomp is not a hit');
  assert.equal(loadJSON(PATH).moves.find((m) => m.id === '5H').guard, 'high');
});

test('Augustus: 5L > 5M > 5H is a combo up close, and a crouch block loses to 5H', () => {
  const run = (keys, guard, gap = 75) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -5000; g.players[1].x = -5000 + gap * 100;
    const seen = [];
    let best = 0;
    for (const raw of script(keys)) { step(g, [raw, guard], world); for (const q of g.cues) if (q.p === 0 && ['hit', 'counter', 'block'].includes(q.type)) seen.push(q.type + ':' + q.move); best = Math.max(best, g.players[1].combo?.hits ?? 0); }
    return { seen, best };
  };
  const mash = (b) => Array.from({ length: 14 }, () => '5+' + b + ' 5').join(' ');
  const r = run(`5*4 ${mash('L')} ${mash('M').split(' ').slice(0, 20).join(' ')} ${mash('H')} 5*60`.replace(mash('L'), '5+L 5*6'), 0);
  assert.ok(r.best >= 3, 'three hits in one combo: ' + r.seen.join(' '));
  const low = run('5*4 5+H 5*60', 8 | 2); // Avner holds down-back
  assert.ok(low.seen.some((s) => s.startsWith('hit:5H') || s.startsWith('counter:5H')), 'crouch block is hit: ' + low.seen.join(' '));
  const high = run('5*4 5+H 5*60', 2);
  assert.deepEqual(high.seen, ['block:5H']);
});

test('Augustus: the crimson colour has its own painted sheet for every body sheet, cut the same way', () => {
  const c = loadChar(PATH), file = loadJSON(PATH);
  assert.deepEqual(c.palettes.colors.map((s) => [s.name, s.sheetSuffix]), [['Black and Gold', undefined], ['Crimson', '-crimson']]);
  const man = (p) => fs.statSync(DIR + p).size;
  for (const m of file.moves) { const img = m.sprite.image; assert.ok(man(img) > 0); assert.ok(man(img.replace('.png', '-crimson.png')) > 0, img + ' in crimson'); }
});

test('Augustus is in the roster where Toyle was; Toyle is hidden, his files kept', () => {
  const S = loadJSON('data/ui/select.json');
  assert.deepEqual(S.slots.map((s) => s.id), ['avner', 'warteun', 'largos', 'khairo', 'augustus', 'neta']);
  assert.deepEqual(S.hidden, ['toyle']);
  for (const k of ['portrait', 'fighter']) assert.ok(fs.existsSync('data/ui/' + S.slots[4][k]));
  assert.ok(fs.existsSync('data/characters/toyle/toyle.toska.json'));
});

// Dec 28 package: crouching normals, the palette-made crimson, strike lightning.
const fight = (keys, guard, gap) => {
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
  g.players[0].x = -5000; g.players[1].x = -5000 + gap * 100;
  const seen = [], states = new Set(), mine = new Set();
  let best = 0;
  for (const raw of script(keys)) {
    step(g, [raw, guard], world);
    for (const q of g.cues) if (q.p === 0 && ['hit', 'counter', 'block'].includes(q.type)) seen.push(q.type + ':' + q.move);
    best = Math.max(best, g.players[1].combo?.hits ?? 0); states.add(g.players[1].state); mine.add(g.players[0].state);
  }
  return { seen, best, states, mine };
};

test('Augustus: 2L and 2M are lows (a standing block is hit, a crouching block holds); 2M takes their feet', () => {
  for (const [k, gap] of [['L', 100], ['M', 120]]) {
    assert.deepEqual(fight(`5*4 2+${k} 2*60`, 2, gap).seen, ['hit:2' + k], '2' + k + ' against a standing block');
    assert.deepEqual(fight(`5*4 2+${k} 2*60`, 8 | 2, gap).seen, ['block:2' + k], '2' + k + ' against a crouching block');
  }
  assert.ok(fight('5*4 2+M 2*90', 0, 120).states.has('knockdown'), '2M knocks down');
  assert.ok(!fight('5*4 2+L 2*60', 0, 100).states.has('knockdown'));
});

// Jay made 2H a soft launch in the editor (Dec 27 evening: x 1, y 17): up on the hit is a jump cancel now, not the
// launcher's super jump.
test('Augustus: 2H launches, and holding up on the hit follows them into the air', () => {
  const r = fight('5*4 2+H 2*10 8*40 5*40', 0, 75);
  assert.deepEqual(r.seen, ['hit:2H']);
  assert.ok(r.states.has('hitAir') || r.states.has('hitTumble'), 'they are launched: ' + [...r.states].join(' ')); // Jay set 2H's reaction to a tumble in the editor (Dec 29)
  assert.ok(r.mine.has('jump'), 'he follows: ' + [...r.mine].join(' '));
});

test('Augustus: 2L chains into 2M and into 2H as combos', () => {
  for (const next of ['M', 'H']) {
    const r = fight(`5*4 2+L 2*7 2+${next} 2*90`, 0, 80);
    assert.deepEqual(r.seen, ['hit:2L', 'hit:2' + next]);
    assert.equal(r.best, 2, '2L > 2' + next);
  }
});

test('Augustus: every arm strike plays its lightning on the hit drawing, hit or miss, placed from the brief\'s strike point; the 2L kick has none', () => {
  const file = loadJSON(PATH);
  const G = (190 / 700) * (0.55 / 0.5); // game px per brief canvas px, at the size he is shown
  const sheetOf = { spark_crackle: 'sheets/spark-crackle.png', spark_streak: 'sheets/spark-streak.png', spark_arc: 'sheets/spark-arc.png' };
  for (const n of ['5L', '5M', '5H', '5S', '2L', '2M', '2H']) {
    const b = brief(n), move = file.moves.find((m) => m.id === n), calls = (move.timeline ?? []).filter((e) => e.fx && /^(crackle|streak|arc)/.test(e.fx)); // (the second effect set adds dust: its own test)
    assert.equal(calls.length, (b.sparks ?? []).length, n);
    for (const e of calls) assert.equal(e.at, b.startup_ticks, n + ' ' + e.fx);
    for (const s of b.sparks ?? []) {
      const e = calls.map((q) => file.effects[q.fx]).find((x) => x.sprite.image.replace('-rise', '') === sheetOf[s]);
      assert.ok(e, n + ' ' + s);
      assert.ok(e.sprite.additive && e.follow);
      assert.deepEqual(e.holds, loadJSON(`${DIR}raw/fx/${s}/${s}.json`).frames.map((f) => f.hold_ticks));
      if (s === 'spark_crackle') { assert.ok(Math.abs(e.at[0] - b.strike_point.x * G) <= 1 && Math.abs(e.at[1] + b.strike_point.y * G) <= 1, n + ' crackle at ' + e.at); }
    }
  }
  assert.ok(file.effects.arc2H.sprite.image.endsWith('spark-arc-rise.png'), 'the 2H arc is the upside-down one');
  for (const name of Object.keys(file.effects)) if (file.effects[name].sprite.additive && name !== 'rodCrackle' && !name.startsWith('hitSpark')) // (the rod's standing crackle: the brief says about half strength; the impact sparks: Jay set them to 100%, Dec 31)
    assert.equal(file.art.opacity[name], 0.8, name + ' starts at 80%'); // (every lightning effect; the sinking rod is not one)
});

test('Augustus: black and gold made from the key colours matches the painted frames (the brief\'s check on the palette swap)', async () => {
  const { decodePng } = await import('../scripts/png.mjs'), { recolour } = await import('../scripts/augustus-palette.mjs');
  const spec = loadJSON(DIR + 'raw/augustus_palettes.json');
  for (const f of ['idle/@/01.png', '2M/@/07.png']) {
    const key = decodePng(fs.readFileSync(DIR + 'raw/' + f.replace('@', 'frames_key'))), want = decodePng(fs.readFileSync(DIR + 'raw/' + f.replace('@', 'frames')));
    const ch = key.data.length / (key.width * key.height);
    recolour(key.data, ch, spec, 'black and gold');
    let sum = 0, n = 0;
    for (let i = 0; i < key.data.length; i += ch) { if (ch === 4 && key.data[i + 3] === 0) continue; for (let k = 0; k < 3; k++) { sum += Math.abs(key.data[i + k] - want.data[i + k]); n++; } }
    assert.ok(sum / n < 1.5, f + ' average difference ' + sum / n);
  }
  assert.ok(spec.palettes.crimson);
});

// Dec 28, later: the bodies of three specials (Plant 5R, Attract 236, Repel 214). The rod is a placeholder marker.
const spar = (keys, { gap = 300, guard = 0, each } = {}) => {
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
  g.players[0].x = -20000; g.players[1].x = -20000 + gap * 100;
  const cues = [];
  for (const raw of script(keys)) { step(g, [raw, guard], world); for (const q of g.cues) cues.push(q.type); if (each) each(g); }
  return { g, cues };
};

test('Augustus: Plant, Attract and Repel play the brief drawings for the brief holds', () => {
  const c = loadChar(PATH);
  for (const [id, n] of [['plant', '5R_plant'], ['attractL', '236_attract'], ['attractM', '236_attract'], ['attractH', '236_attract'], ['repelL', '214_repel'], ['repelLRod', '214L_repel_rod']]) {
    const b = brief(n), frames = c.states[id].frames;
    assert.equal(frames.length, b.total_ticks, id);
    assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), id);
  }
});

test('Augustus: Plant (5R) costs a Rite bar and sets a rod at the fist on the tick it lands; a third rod replaces the oldest', () => {
  const b = brief('5R_plant'), G = (190 / 700) * (0.55 / 0.5);
  let at = 0, f = 0;
  const one = spar('5*2 5+R 5*30', { each: (g) => { f++; if (!at && g.projectiles.length) at = f; } });
  assert.equal(at - 3, b.startup_ticks, 'the rod appears on the fist tick');
  assert.equal(one.g.projectiles.length, 1);
  assert.ok(Math.abs((one.g.projectiles[0].x - one.g.players[0].x) / 100 - b.fist_on_ground.x * G) <= 1, 'at the fist');
  assert.equal(one.g.players[0].rite, one.g.players[0].riteMax - 1);
  assert.ok(one.cues.includes('fx'), 'the crackle plays');
  // walk forward between plants so the three rods stand in different places
  const three = spar('5*2 5+R 5*50 6*30 5+R 5*50 6*30 5+R 5*50');
  const xs = three.g.projectiles.filter((q) => !q.end).map((q) => q.x);
  assert.equal(xs.length, 2, 'never more than two');
  assert.ok(xs[0] > -20000 + 4200 + 100 && xs[1] > xs[0], 'the first one is gone, the later two stay');
});

test('Augustus: Attract (236) pulls the opponent toward him with no rod out: L a short tug, M further, never a hit; guarding does not stop it', () => {
  const end = (b, o) => spar('5*2 2 3 6+' + b + ' 5*60', o);
  const L = end('L'), M = end('M');
  const xL = L.g.players[1].x, xM = M.g.players[1].x;
  assert.ok(xL < 10000 && xM < xL, 'M pulls further than L');
  assert.equal(10000 - xL, 6000); assert.equal(10000 - xM, 11000);
  assert.ok(!L.cues.includes('hit') && !M.cues.includes('hit') && !L.cues.includes('block'));
  assert.equal(L.g.players[1].health, L.g.players[1].healthMax ?? L.g.players[1].health);
  const far = spar('5*2 2 3 6+M 5*60', { gap: 120 });
  assert.ok((far.g.players[1].x - far.g.players[0].x) >= 9000, 'never closer than the gap in front of him');
});

test('Augustus: Attract H also stuns for a moment (a hit that can be guarded), and pulls either way', () => {
  let stunned = false;
  const H = spar('5*2 2 3 6+H 5*60', { each: (g) => { if (g.players[1].state === 'hitStand') stunned = true; } });
  assert.ok(stunned && H.cues.includes('hit'));
  assert.equal(H.g.players[1].x, 10000 - 11000);
  const B = spar('5*2 2 3 6+H 5*30', { guard: 2 });
  assert.ok(B.cues.includes('block') && !B.cues.includes('hit'));
  const still = spar('5*35', { guard: 2 });
  assert.ok(B.g.players[1].x < still.g.players[1].x - 5000, 'a guarding opponent is still pulled');
});

test('Augustus: with a rod out, Attract pulls the opponent toward the rod, not him, and never past it', () => {
  const L = spar('5*2 5+R 5*50 2 3 6+L 5*60', { gap: 400 }), M = spar('5*2 5+R 5*50 2 3 6+M 5*60', { gap: 400 });
  assert.equal(L.g.players[1].x, 20000 - 18000);
  // M pulls up to 360 px (Dec 28, for the side switch; was 300): from here that is all the way to the rod, which stands
  // 42 px in front of him, so their bodies touch and they settle a pixel short of it
  const short = M.g.players[1].x - M.g.projectiles[0].x;
  assert.ok(short >= 0 && short <= 200, 'M brings them to the rod: ' + short);
  // (he walks back first, so his own body is not in the way) standing 30 px past the rod they stop on it
  const near = spar('5*2 5+R 5*50 4*40 2 3 6+M 5*60', { gap: 400, each: (g) => { if (g.frame === 93) g.players[1].x = g.projectiles[0].x + 3000; } });
  assert.equal(near.g.players[1].x, near.g.projectiles[0].x, 'they stop at the rod');
  // a rod behind the opponent pulls them away from him
  const away = spar('5*2 5+R 5*50 4*40 2 3 6+L 5*60', { gap: 400, each: (g) => { if (g.frame === 93) g.players[1].x = g.projectiles[0].x - 2000; } });
  assert.equal(away.g.players[1].x, away.g.projectiles[0].x);
});

test('Augustus: Repel (214): L skids him forward along the ground, M shoots him up and forward, H straight up; none of them hits', () => {
  const fly = (b) => { let top = 0; const r = spar('5*2 2 1 4+' + b + ' 5*75', { gap: 700, each: (g) => { top = Math.max(top, g.players[0].y); } }); return { r, top, moved: r.g.players[0].x - -20000 }; };
  const [L, M, H] = ['L', 'M', 'H'].map(fly);
  for (const v of [L, M, H]) { assert.equal(v.r.g.players[0].state, 'idle'); assert.ok(!v.r.cues.includes('hit') && !v.r.cues.includes('block')); }
  assert.equal(L.moved, 12600); assert.equal(L.top, 0); // (Jay, Dec 28: short without a rod out)
  assert.ok(M.top > 4000 && M.top < 7000 && M.moved > 10000 && M.moved < 16000, 'M goes up and forward: ' + M.top + ' / ' + M.moved);
  assert.ok(Math.abs(M.moved / 100 - M.top / 100 * 2.8) < 60, 'about 45 degrees at the start');
  assert.ok(H.top > M.top && H.moved === 0, 'H goes straight up, higher');
});

test('Augustus: Repel M and H play the brief start drawings up to the launch, the raised travelling drawings while he flies (cut back down to his feet), and land on the landing drawing', () => {
  const c = loadChar(PATH), file = loadJSON(PATH);
  for (const [id, n] of [['repelM', '214M_repel'], ['repelH', '214H_repel']]) {
    const b = brief(n), frames = c.states[id].frames, launch = b.launch_tick - 1;
    assert.deepEqual(frames.slice(0, launch).map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)).slice(0, launch), id + ' start');
    const m = file.moves.find((x) => x.id === id);
    assert.ok(m.timeline.some((e) => e.at === launch && e.vel && e.vel.y > 0), id + ' launches on the brief tick');
    const loop = frames.slice(launch, launch + 18).map((f) => f.sprite.index + 1);
    assert.ok(loop.every((d) => d >= b.travel_loop_frames[0] && d <= b.travel_loop_frames[1]), id + ' travels on the loop drawings');
    assert.equal(c.states[id + 'Land'].frames[0].sprite.index + 1, b.lands_frame);
    assert.equal(c.states[id + 'Land'].frames.at(-1).sprite.index + 1, b.frames.length);
    for (const tag of ['', '-crimson']) assert.ok(fs.existsSync(DIR + 'sheets/' + n.replace('_', '-') + tag + '.png'), n + tag);
  }
});

test('Augustus: the jump plays the brief drawings: the crouch before take-off, the air drawings by rise / peak / fall, the landing', () => {
  const file = loadJSON(PATH), c = loadChar(PATH), air = brief('jump_air');
  assert.deepEqual(c.states.jumpSquat.frames.map((f) => f.sprite.index), brief('jump_start').frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)));
  const picks = file.art.byVy.pick;
  assert.deepEqual(picks.map((p) => p.index), air.frames.map((_, i) => i), 'every air drawing, in order');
  const [r0, r1] = air.sections.rise, [f0] = air.sections.fall;
  for (const p of picks.slice(r0 - 1, r1)) assert.ok(p.above > 0, 'rise drawings while moving up');
  for (const p of picks.slice(f0 - 1, -1)) assert.ok(p.above < 0, 'fall drawings while moving down');
  for (const s of ['jump', 'superJump', 'airJump', 'fall']) assert.ok(file.art.byVy.states.includes(s) && file.moves.find((m) => m.id === s).sprite.image.endsWith('jump-air.png'), s);
  const land = file.moves.find((m) => m.id === 'land'), exit = file.art.exit.find((e) => e.from === 'land');
  assert.deepEqual([...land.sprite.holds.map((_, i) => i), ...exit.frames], brief('jump_land').frames.map((_, i) => i), 'the landing drawings: the first in the landing itself, the rest over idle');
  const r = spar('5*2 8*3 5*60');
  assert.equal(r.g.players[0].state, 'idle');
});

test('Augustus: the rod is the drawn one, in his colour, rising out of the ground; the bolt climbs it once it is up', () => {
  const file = loadJSON(PATH), rod = file.projectiles.rod;
  assert.ok(rod.sprite.image.endsWith('sheets/rod.png') && rod.sprite.paletted && rod.sprite.noFlip && rod.behind);
  assert.equal(rod.sprite.rise, 6);
  for (const f of ['rod.png', 'rod-crimson.png', 'rod-column.png', 'rod-tether.png', 'repel-blast.png']) assert.ok(fs.existsSync(DIR + 'sheets/' + f), f);
  assert.ok(!fs.existsSync(DIR + 'sheets/rod-placeholder.png'));
  const plant = file.moves.find((m) => m.id === 'plant');
  assert.ok(plant.timeline.some((e) => e.fx === 'rodColumn' && e.at === brief('5R_plant').startup_ticks + rod.sprite.rise));
  assert.deepEqual(file.effects.rodColumn.at, [rod.spawn[0], 0]);
  const fxj = (n) => loadJSON(`${DIR}raw/fx/${n}/${n}.json`);
  assert.deepEqual(file.effects.rodColumn.holds, fxj('rod_column').frames.map((f) => f.hold_ticks));
  // Repel's blast: at the push point, on the first skid drawing
  const G = (190 / 700) * (0.55 / 0.5), rb = brief('214_repel');
  assert.ok(file.moves.find((m) => m.id === 'repelL').timeline.some((e) => e.fx === 'pushoffL' && e.at === rb.startup_ticks)); // (the second effect set's push-offs replaced repel_blast)
  for (const [id, n] of [['repelM', '214M_repel'], ['repelH', '214H_repel']]) assert.ok(file.moves.find((m) => m.id === id).timeline.some((e) => e.fx === 'pushoff' + id.at(-1) && e.at === brief(n).launch_tick - 1), id);
  assert.ok(Math.abs(file.effects.pushoffL.at[0] - rb.push_point.x * G) <= 1 && Math.abs(file.effects.pushoffL.at[1] + rb.push_point.y * G) <= 1);
  // Attract's bolt: its drawings split as the brief says, tied to the rod's fork
  const t = file.art.tether, tj = fxj('rod_tether');
  assert.deepEqual(t.holds, tj.frames.map((f) => f.hold_ticks));
  for (const k of ['appear', 'loop', 'snap']) assert.deepEqual(t.sections[k], tj.sections[k].map((n) => n - 1), k);
  assert.ok(Math.abs(t.rodAt[1] - 360 * G) <= 1);
  assert.ok(Math.abs(t.span - (tj.right_end_in_cell[0] - tj.anchor_in_cell[0]) * (190 / 700) * 2) < 1);
});

test('Augustus: Attract tells the drawing where its bolt starts: the rod it pulls to, or himself', () => {
  const cueOf = (keys, o) => { let q = null; spar(keys, { ...o, each: (g) => { for (const c of g.cues) if (c.type === 'tug') q = { ...c, rodX: g.projectiles[0]?.x, px: g.players[0].x }; } }); return q; };
  const none = cueOf('5*2 2 3 6+L 5*30'), rod = cueOf('5*2 5+R 5*50 2 3 6+L 5*30', { gap: 400 });
  assert.ok(none && none.rod === 0 && none.x === none.px);
  assert.ok(rod && rod.rod === 1 && rod.x === rod.rodX);
});

test('Augustus: Recall (2R) with no rod only plays; each rod out flies back to his arm, hits once on the way, and gives one jolt', () => {
  const b = brief('2R_recall'), hold = b.frames.map((f) => f.hold_ticks), sum = (a) => a.reduce((x, y) => x + y, 0);
  const length = (keys, o) => { let n = 0, hits = 0, flown = 0; const r = spar(keys, { ...o, each: (g) => { if (g.players[0].state.startsWith('recall')) n++; for (const c of g.cues) { if (c.type === 'hit' && c.p === 0) hits++; if (c.type === 'projectileEnd' && c.why === 'taken') flown++; } if (o?.each2) o.each2(g); } }); return { n, hits, flown, r }; };
  const jolt = sum(hold.slice(10, 15));
  const none = length('5*2 2+R 5*70');
  assert.equal(none.n, b.total_ticks - 2 * jolt, 'no rod: neither jolt');
  assert.equal(none.flown + none.hits, 0);
  assert.equal(none.r.g.players[0].rite, none.r.g.players[0].riteMax - 1);
  // one rod, the opponent standing between it and him (he walks back from the rod first)
  const one = length('5*2 5+R 5*50 4*60 2+R 5*70', { gap: 100, each2: (g) => { if (g.frame === 112) g.players[1].x = g.players[0].x + 4000; } });
  assert.equal(one.n, b.total_ticks - jolt, 'one rod: one jolt');
  assert.deepEqual([one.flown, one.hits], [1, 1]);
  assert.equal(one.r.g.projectiles.length, 0, 'the rod is gone at his arm');
  const two = length('5*2 5+R 5*50 4*40 5+R 5*50 4*40 2+R 5*70', { gap: 500, each2: (g) => { if (g.frame === 184) g.players[1].x = g.players[0].x + 6000; } });
  assert.equal(two.n, b.total_ticks, 'two rods: the whole animation');
  assert.deepEqual([two.flown, two.hits], [2, 2]);
  assert.equal(two.r.g.projectiles.length, 0);
  // each rod reaches his arm as its jolt drawing starts
  const file = loadJSON(PATH), m = file.moves.find((x) => x.id === 'recall'), sends = m.timeline.filter((e) => e.recall);
  assert.deepEqual(sends.map((e) => e.at + e.recall.frames), b.jolt_frames.map((f) => sum(hold.slice(0, f - 1))));
});

test('Augustus: Ground Wire (623) is a grab attempt: it cannot be guarded, misses a jumping opponent, knocks them away; L is fastest and shortest, H slowest and longest', () => {
  const c = loadChar(PATH), b = brief('623_groundwire');
  assert.deepEqual(c.states.groundWireL.frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), 'L plays the brief holds');
  const first = (id) => c.states[id].frames.findIndex((f) => f.hit && f.hit.length);
  assert.equal(first('groundWireL'), b.startup_ticks);
  assert.ok(first('groundWireL') < first('groundWireM') && first('groundWireM') < first('groundWireH'));
  for (const id of ['groundWireL', 'groundWireM', 'groundWireH']) assert.equal(c.states[id].frames[first(id)].sprite.index, b.grab_frame - 1, id + ' grabs on the brief drawing');
  const lands = (k, gap, o) => spar('5*2 6 2 3+' + k + ' 5*150', { gap, ...o });
  const guarded = lands('L', 110, { guard: 2 });
  assert.ok(guarded.cues.includes('hit') && !guarded.cues.includes('block'), 'holding back does not guard it');
  assert.ok(guarded.g.players[1].x - guarded.g.players[0].x > 25000, 'they are thrown far forward');
  // Jay switched "Hits airborne" on for Ground Wire L in the editor (Dec 29): L takes a jumping opponent now, M and H still miss one.
  const air = (k) => { let got = false; const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -20000; g.players[1].x = -9000;
    const up = script('5*3 8*30'), keys = script('5*2 6 2 3+' + k + ' 5*50');
    keys.forEach((raw, i) => { step(g, [raw, up[i] ?? 0], world); if (g.cues.some((q) => q.type === 'hit')) got = true; }); return got; };
  assert.ok(!air('M') && !air('H'), 'a jumping opponent is not grabbed by M or H');
  assert.equal(air('L'), loadJSON(PATH).moves.find((m) => m.id === 'groundWireL').hitsAirborne !== false, 'L follows its own switch');
  const reach = (k) => { let far = 0; for (let gap = 100; gap <= 260; gap += 5) if (lands(k, gap).cues.includes('hit')) far = gap; return far; };
  const [L, M, H] = ['L', 'M', 'H'].map(reach);
  assert.ok(L < M && M < H, `reach ${L} < ${M} < ${H}`);
});

test('Augustus: Ground Wire H plants a rod where the grabbed opponent lands', () => {
  let landed = null;
  const r = spar('5*2 6 2 3+H 5*150', { gap: 160, each: (g) => { if (landed === null && g.players[1].state.startsWith('knockdown')) landed = g.players[1].x; } });
  const rods = r.g.projectiles.filter((q) => q.kind === 'rod');
  assert.equal(rods.length, 1);
  assert.equal(rods[0].x, landed);
  assert.equal(spar('5*2 6 2 3+L 5*150', { gap: 110 }).g.projectiles.length, 0, 'L plants none');
  assert.equal(spar('5*2 6 2 3+H 5*90', { gap: 400 }).g.projectiles.length, 0, 'a miss plants none');
});

// Dec 28, fourth drop: the air normals and the Ground Wire throw.
test('Augustus: the air normals play the brief drawings and start hitting on the brief hit drawing; all four must be guarded standing', () => {
  const c = loadChar(PATH), file = loadJSON(PATH);
  for (const [id, n, hitDrawing] of [['j.L', 'jL', 4], ['j.M', 'jM', 6], ['j.H', 'jH', 7], ['j.S', 'jS', 5]]) { // j.H remade Dec 29 (the axe kick): its JSON's hit_frame 7 // (jS: the brief's table says drawing 5, its JSON 4; the stomp is out on 5)
    const b = brief(n), frames = c.states[id].frames;
    assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), id);
    const first = frames.findIndex((f) => f.hit && f.hit.length);
    assert.equal(frames[first].sprite.index, hitDrawing - 1, id + ' hits on its hit drawing');
    assert.equal(first === 0 ? -1 : frames[first - 1].sprite.index, hitDrawing - 2, id + ' from that drawing\'s first frame');
    assert.equal(file.moves.find((m) => m.id === id).guard, 'high', id);
  }
  const G = (190 / 700) * (0.55 / 0.5), jm = brief('jM'), e = file.effects.crackleJM;
  assert.ok(Math.abs(e.at[0] - jm.strike_point.x * G) <= 1 && Math.abs(e.at[1] + jm.strike_point.y * G) <= 1, 'j.M lightning at its strike point');
  assert.ok(file.moves.find((m) => m.id === 'j.M').timeline.some((q) => q.fx === 'crackleJM' && q.at === jm.startup_ticks));
});

test('Augustus: a jump-in j.M beats a crouching guard and is stopped by a standing one; j.L, j.H and j.S all reach a standing opponent from a jump', () => {
  const jumpIn = (k, wait, gap, guard) => spar('5*2 9*3 5*' + wait + ' 5+' + k + ' 5*50', { gap, guard });
  const low = [12, 14, 16, 18, 20, 22].map((w) => jumpIn('M', w, 80, 2 | 8).cues);
  assert.ok(low.some((c) => c.includes('hit')) && !low.some((c) => c.includes('block')), 'a crouching guard is hit, never blocks it');
  const stood = jumpIn('M', 10, 80, 2);
  assert.ok(stood.cues.includes('block') && !stood.cues.includes('hit'));
  for (const [k, wait, gap] of [['L', 20, 80], ['H', 12, 80], ['S', 12, 80]]) assert.ok(jumpIn(k, wait, gap, 0).cues.includes('hit'), 'j.' + k);
});

test('Augustus: j.H is the axe kick (Dec 29: one hit at the heel under and in front of him, no longer the both-sides dive), j.S spikes an airborne opponent into a knockdown, j.L chains into j.M in the air', () => {
  const c = loadChar(PATH), box = c.states['j.H'].frames.find((f) => f.hit && f.hit.length).hit[0];
  const heel = brief('jH').strike_point.map((v) => v * (190 / 700) * (0.55 / 0.5) * 100); // forward, DOWN from his origin
  assert.ok(box[0] <= heel[0] && box[0] + box[2] >= heel[0] && box[1] <= -heel[1] && box[1] + box[3] >= -heel[1], 'the box holds the heel at the bottom of the chop');
  assert.equal(c.states['j.H'].frames.findIndex((f) => f.hit && f.hit.length), brief('jH').hit_tick - 1, 'out on the brief hit tick');
  assert.ok(spar('5*2 9*3 5*10 5+H 5*50', { gap: 110 }).cues.includes('hit'), 'it hits a standing opponent in front from a jump');
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json');
  const air = (keys, gap) => { const g = createGame(world); g.players[0].x = -20000; g.players[1].x = -20000 + gap * 100; const up = script('8*3 5*90'), seen = new Set(); let best = 0;
    script(keys).forEach((raw, i) => { step(g, [raw, up[i] ?? 0], world); seen.add(g.players[1].state); best = Math.max(best, g.players[1].combo?.hits ?? 0); }); return { seen, best }; };
  const spike = air('5*2 9*3 5*8 5+S 5*80', 80);
  assert.ok(spike.seen.has('hitAir') && spike.seen.has('knockdown'), 'spiked down: ' + [...spike.seen].join(' '));
  assert.ok(air('5*2 8*3 5*6 5+L 5*8 5+M 5*60', 60).best >= 2, 'j.L > j.M');
});

test('Augustus: Ground Wire that connects is the throw: hauled in, held overhead and shocked, thrown far forward', () => {
  const c = loadChar(PATH), file = loadJSON(PATH), b = brief('623_groundwire_throw'), G = (190 / 700) * (0.55 / 0.5);
  for (const id of ['groundWireThrow', 'groundWireThrowH']) assert.deepEqual(c.states[id].frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), id);
  const fr = c.states.groundWireThrow.frames, startOf = (drawing) => fr.findIndex((f) => f.sprite.index === drawing - 1);
  const lift = fr[startOf(b.lift_frame)].hold, pt = b.hold_points.frame_6_lift;
  const under = -pt.y * G - lift.y / 100; // his fist holds them by the waist: their feet hang below it
  assert.ok(Math.abs(lift.x / 100 - pt.x * G) <= 12 && under >= 40 && under <= 110, 'held up at his raised fist');
  assert.ok(fr[startOf(b.release_frame)].hold && !fr[startOf(b.release_frame) + 1].hold, 'let go on the release drawing');
  const [o0, o1] = b.overhead_hold_frames;
  let top = 0, hits = 0, grabbed = 0, shockOn = [];
  const r = spar('5*2 6 2 3+L 5*150', { gap: 110, each: (g) => { const o = g.players[1]; if (o.state === 'grabbed') { grabbed++; top = Math.max(top, o.y); }
    for (const q of g.cues) if (q.type === 'hit' && q.p === 0) { hits++; if (g.players[0].state === 'groundWireThrow') shockOn.push(fr[g.players[0].frame].sprite.index + 1); } } });
  assert.ok(grabbed > 30 && top > 10000, 'lifted overhead');
  assert.equal(hits, 4, 'the grab, two shocks, the throw');
  assert.ok(shockOn.slice(1, 3).every((d) => d >= o0 && d <= o1), 'both shocks during the overhead hold: ' + shockOn);
  assert.ok(r.g.players[1].x - r.g.players[0].x > 25000 && r.g.players[1].health < 9200, 'thrown forward, hurt');
  assert.ok(file.moves.find((m) => m.id === 'groundWireThrow').timeline.some((e) => e.fx === 'shockOverhead'));
  // in the corner he still throws them forward (away from where he faces), never behind
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
  g.players[0].x = 30000; g.players[1].x = 41000;
  for (const raw of script('5*2 6 2 3+L 5*150')) step(g, [raw, 0], world);
  assert.ok(g.players[1].x > g.players[0].x, 'the thrown fighter ends in front of him');
});

// Dec 28, fifth drop: the dashes (drawing only; the shared dash rules are untouched).
test('Augustus: dashes show the brief drawings in order, the travelling pose through the travel; the back dash and air dashes are the shared ones (the forward dash is his own since Dec 29)', () => {
  const c = loadChar(PATH), file = loadJSON(PATH), other = loadChar('data/characters/avner/avner.toska.json');
  for (const [state, n, stop] of [['dashF', 'dash_forward', 'dashStop'], ['backdash', 'dash_back', 'backdashStop'], ['airdashF', 'air_dash', null], ['airdashB', 'air_backdash', null]]) {
    const b = brief(n), seq = c.states[state].frames.map((f) => f.sprite.index), [l0, l1] = b.dash_loop_frames;
    if (state !== 'dashF') assert.equal(seq.length, other.states[state].duration, state + ' keeps the shared length');
    assert.deepEqual([...new Set(seq)], Array.from({ length: l1 }, (_, i) => i), state + ' plays drawings 1 to the last travelling one in order');
    assert.ok(seq.filter((s) => s >= l0 - 1).length >= seq.length / 2, state + ' is mostly the travelling pose');
    assert.ok(seq[0] === 0 && seq.at(-1) === l1 - 1);
    const rest = [...(stop ? c.states[stop].frames.map((f) => f.sprite.index) : []), ...file.art.exit.find((e) => e.from === (stop ?? state)).frames];
    assert.deepEqual([...new Set(rest)], Array.from({ length: b.frames.length - l1 }, (_, i) => l1 + i), state + ' ends on the rest of the drawings');
  }
  for (const k of ['dashSpeed', 'dashFrames', 'backdashSpeed', 'backdashFrames', 'airdashSpeed', 'airdashFrames', 'airdashBackSpeed', 'airdashBackFrames']) assert.equal(c.stats[k], other.stats[k], k);
});

// Dec 29 (Jay: "lets work on his dash"): a grappler's forward dash. A short crouch that barely moves, then a heavy charge, a longer brake.
test('Augustus: his forward dash is a commitment: a four-frame crouch, a slower and slightly shorter charge than Avner, no attack before frame 7, no blocking until it is over', () => {
  const dash = (path, keys = '5*3 6 5 6 5*60', p2 = () => 0) => {
    const world = loadWorld(path, 'data/characters/avner/avner.toska.json'), g = createGame(world); world.battle.maxGapUnits = 0;
    g.players[0].x = 0; g.players[1].x = 45000;
    const xs = [], st = []; script(keys).forEach((raw, f) => { step(g, [raw, p2(g, f)], world); xs.push(g.players[0].x); st.push(g.players[0].state); });
    const a = st.indexOf('dashF'), z = st.indexOf('idle', a);
    return { a, len: z - a, dist: xs.at(-1) / 100, st, xs, peak: Math.max(...xs.slice(a + 1, z).map((x, i) => x - xs[a + i])) / 100 };
  };
  const aug = dash(PATH), av = dash('data/characters/avner/avner.toska.json');
  assert.equal(aug.len, 23, 'the crouch, the charge and the brake');
  assert.ok(aug.len > av.len && aug.dist < av.dist && aug.dist > av.dist - 40, `longer and a little shorter than Avner: ${aug.len}f ${aug.dist}px vs ${av.len}f ${av.dist}px`);
  assert.ok(aug.peak < av.peak, 'never as fast');
  assert.ok(aug.xs[aug.a + 3] - aug.xs[aug.a - 1] <= 400, 'the crouch barely moves him');
  const first = (path) => { for (let w = 0; w < 30; w++) { const r = dash(path, '5*3 6 5 6 5*' + w + ' 5+L 5*12'); const i = r.st.indexOf('5L'); if (i >= 0) return i - r.a; } return -1; };
  assert.equal(first(PATH), 7, 'the first frame he can attack out of it');
  assert.ok(first('data/characters/avner/avner.toska.json') < 7);
  const c = loadChar(PATH);
  assert.ok(!c.states.dashF.free && !c.states.dashStop.free, 'no guard anywhere in the dash');
});

// Dec 28, sixth drop: Jay's combo and rod rules (the pasted "Augustus: combo and rod rules"), Repel M / H, Drop (j.R), Skyhook (j.236).
// drive: a list of [when(game), keys]: each entry's keys are fed once its condition is true, in order. Returns what happened.
const drive = (plan, { gap = 100, x = -200, frames = 320, p2 = () => 0, each } = {}) => {
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
  g.players[0].x = x * 100; g.players[1].x = (x + gap) * 100;
  const hits = []; let q = [], i = 0, best = 0, free = [-1, -1];
  for (let f = 0; f < frames; f++) {
    if (!q.length && i < plan.length && plan[i][0](g)) { q = script(plan[i][1]); i++; }
    step(g, [q.length ? q.shift() : 0, p2(g, f)], world);
    for (const c of g.cues) if (c.type === 'hit' || c.type === 'counter' || c.type === 'block') hits.push({ f, type: c.type, move: c.move ?? c.name ?? '', hits: g.players[1].combo?.hits ?? 0, stun: g.players[1].stun, state: g.players[1].state });
    best = Math.max(best, g.players[1].combo?.hits ?? 0);
    if (each) each(g, f);
  }
  return { g, hits, best, world };
};
const now = () => true, onHit = (g) => g.cues.some((c) => c.type === 'hit'), onTouch = (g) => g.cues.some((c) => c.type === 'hit' || c.type === 'block');
const inState = (s, fr = 0) => (g) => g.players[0].state === s && g.players[0].frame >= fr, idle = inState('idle');
const LOOP = [[onHit, '5*2 5+S 5'], [onHit, '5*2 5+R 5'], [inState('plant', 9), '2 3 6+M 5']];

test('Augustus: the chains go light, medium, heavy, S and never back (lights also chain into lights, by their own later window: Jay, Dec 31); Plant is not one of the "specials" a normal cancels into', () => {
  const file = loadJSON(PATH), c = loadChar(PATH);
  assert.deepEqual(file.gatlings, { '5L': ['6M', '5M', '2M', '5H', '2H', '5S'], '2L': ['6M', '5M', '2M', '5H', '2H', '5S'], '5M': ['6M', '5H', '5S', '2H'] /* Jay added 5M > 6M on the CANCELS page, Jan 1 */, '5H': ['5S'], '6M': ['5H', '2H', '5S'], 'j.L': ['j.M', 'j.H'], 'j.M': ['j.H'] });
  const into = (id, on) => c.states[id].cancels.filter((w) => w[on]).flatMap((w) => [...w.into]);
  for (const id of ['5S', '2M', '5H']) { assert.ok(into(id, 'hit').includes('plant'), id + ' > Plant on hit'); assert.ok(!into(id, 'block').includes('plant'), id + ' > Plant never on block'); }
  assert.deepEqual(into('5S', 'hit'), ['plantBack', 'plant'], '5S cancels into nothing else (the two Plants: in front, or behind him with back held)');
  assert.deepEqual(into('5S', 'block'), []);
  assert.deepEqual(into('2M', 'hit'), ['plantBack', 'plant']);
  for (const id of ['5S', '2M', '5H']) assert.ok(!into(id, 'block').includes('plantBack'), id + ' > Plant behind him never on block either');
  assert.deepEqual(into('2H', 'hit'), ['#jump']);
  assert.deepEqual(into('2H', 'block'), []);
  assert.deepEqual(into('j.H', 'hit'), ['drop']);
  assert.deepEqual(into('j.S', 'hit'), []);
  for (const id of ['5L', '2L', '5M']) assert.ok(into(id, 'block').includes('#special') && !into(id, 'block').includes('plant'));
  // a jab that hits cannot go into Plant, though Plant is a special by kind
  const r = drive([[now, '5*5 5+L 5'], [onHit, '5*2 5+R 5*30']], { gap: 90, frames: 60 });
  assert.equal(r.g.projectiles.length, 0);
});

test('Augustus: the core combo connects on a standing opponent mid-screen, every hit: 5M > 5S > Plant > Attract > 5M > 2H > jump > j.M > j.H > Drop', () => {
  for (const gap of [80, 100, 130]) {
    const free = [-1, -1];
    const r = drive([[now, '5*10 5+M 5'], ...LOOP, [idle, '5+M 5'], [onHit, '5*2 2+H 2*14'], [onHit, '5*2 9*12'],
      [(g) => g.players[0].state === 'jump' && g.players[0].frame >= 3, '5+M 5'], [onHit, '5*2 5+H 5'], [onHit, '5*2 5+R 5']], { gap, frames: 380, // (380: the line's extra hit keeps them down longer than the old 300 saw)
      each: (g, f) => { if (f > 200) { if (free[0] < 0 && g.players[0].state === 'idle') free[0] = f; if (free[1] < 0 && g.players[1].state === 'idle') free[1] = f; } } });
    assert.deepEqual(r.hits.map((h) => h.hits), [1, 2, 3, 4, 5, 6, 7, 8, 9], 'gap ' + gap + ': one combo, nine hits (the shock is the third, the dropped rod the eighth, the line between the two rods the ninth)');
    assert.equal(r.hits[8].move, 'rodLine', 'the dropped rod is his second: the line fires between them (Jay, Dec 28)');
    assert.ok(r.hits.every((h) => h.type === 'hit'));
    const rods = r.g.projectiles.filter((q) => q.kind === 'rod');
    assert.equal(rods.length, 2, 'the Plant rod and the Drop rod');
    const [a, o] = r.g.players;
    assert.ok(rods[1].x > rods[0].x && rods[1].x < o.x, 'the dropped rod stands past the first, short of where they fell');
    assert.ok(free[0] > 0 && free[1] - free[0] >= 20, 'he lands and is free well before they are up: ' + (free[1] - free[0]));
    assert.ok(a.rite <= 2);
  }
});

test('Augustus: 5S makes a standing opponent skid away for about 40 frames, still standing; the pull then catches them at the rod, where the shock stuns them in place', () => {
  const c = loadChar(PATH), m = c.states['5S'].move;
  assert.equal(m.hitstun, 44); assert.equal(m.pushbackFrames, 40);
  { // the skid by itself
    const xs = [], r = drive([[now, '5*10 5+S 5']], { gap: 100, frames: 90, each: (g) => xs.push([g.players[1].x, g.players[1].state]) }), hit = r.hits[0].f;
    assert.ok(xs.slice(hit, hit + 40).every(([, s]) => s === 'hitStand'), 'standing the whole skid');
    const skid = xs.slice(hit + m.hitstop, hit + m.hitstop + 40).map(([v]) => v);
    assert.ok(skid.every((v, i) => i === 0 || v >= skid[i - 1]) && skid[30] > skid[20], 'still sliding away late in the skid');
    assert.ok(skid.at(-1) - xs[hit][0] > 15000, 'a long way: ' + (skid.at(-1) - xs[hit][0]) / 100);
    assert.ok(skid.at(-1) - r.g.players[0].x > 4200 + 10000, 'a rod at his fist would stand well between them');
  }
  const xs = [];
  const r = drive([[now, '5*10 5+S 5'], [onHit, '5*2 5+R 5'], [inState('plant', 9), '2 3 6+M 5']], { gap: 100, frames: 130, each: (g) => xs.push(g.players[1].x) });
  const rod = r.g.projectiles.find((q) => q.kind === 'rod'), shock = r.hits[1];
  assert.ok(rod.x > r.g.players[0].x);
  assert.equal(shock.hits, 2, 'the shock is part of the combo');
  assert.equal(shock.stun, 36); assert.equal(shock.state, 'hitStand');
  assert.ok(Math.abs(xs[shock.f] - rod.x) <= 3000, 'they are at the rod');
  assert.equal(xs[shock.f + 30], xs[shock.f], 'stunned in place');
  assert.equal(loadJSON(PATH).projectiles.rodShock.damage, loadJSON(PATH).moves.find((x) => x.id === '5M').damage, 'the shock does about what 5M does');
});

test('Augustus: a second rod loop still connects; each shock in one combo stuns less (36, 26, then 10), and a third loop drops', () => {
  assert.deepEqual(loadJSON(PATH).projectiles.rodShock.hitstunByUse, [36, 26, 10]);
  const r = drive([[now, '5*10 5+M 5'], ...LOOP, [idle, '5+M 5'], ...LOOP, [idle, '5+M 5'], ...LOOP, [idle, '5+M 5']], { gap: 100, x: -600, frames: 420 });
  const n = r.hits.map((h) => h.hits);
  assert.deepEqual(n.slice(0, 8), [1, 2, 3, 4, 5, 6, 7, 8], 'two loops and the 5M after them are one combo');
  assert.equal(r.hits[2].stun, 36);
  assert.ok(r.hits[5].stun < 36 && r.hits[5].stun >= 20 && r.hits[5].stun <= 26, 'second shock ' + r.hits[5].stun);
  assert.equal(n[8], 1, 'the third loop drops: its shock starts a new count (' + n.slice(8).join(',') + ')');
  assert.equal(r.best, 8);
});

test('Augustus: walking into a rod does nothing; one pull shocks once; a pull that does not reach the rod does not shock', () => {
  const walk = drive([[now, '5*2 5+R 5*60']], { gap: 300, frames: 200, p2: (g, f) => (f > 60 ? 1 : 0) });
  assert.equal(walk.hits.length, 0);
  assert.ok(walk.g.players[1].x < walk.g.projectiles[0].x + 3000, 'they walked onto it');
  const pull = drive([[now, '5*2 5+R 5*50 2 3 6+M 5']], { gap: 250, frames: 160 });
  assert.equal(pull.hits.length, 1); assert.equal(pull.hits[0].stun, 36);
  const far = drive([[now, '5*2 5+R 5*50 2 3 6+L 5']], { gap: 400, frames: 160 });
  assert.equal(far.hits.length, 0, 'L pulls 180 px: not all the way from here');
  const held = drive([[now, '5*2 5+R 5*50 2 3 6+M 5']], { gap: 250, frames: 160, p2: (g, f) => (f > 65 ? 2 : 0) });
  assert.equal(held.hits.length, 1); assert.equal(held.hits[0].type, 'block', 'holding back guards the shock');
});

test('Augustus: 5S on block cannot be cancelled into Plant, pushes him far back and leaves him 6 frames behind', () => {
  let a = -1, o = -1, was = ['', ''];
  const r = drive([[now, '5*10 5+S 5'], [onTouch, '5+R 5+R 5+R 5+R 5+R 5+R 5+R 5+R 5+R 5+R 5+R 5+R 5']], { gap: 100, frames: 110, p2: (g) => (g.players[1].state === 'blockStand' || g.frame < 30 ? 2 : 0),
    each: (g, f) => { g.players.forEach((p, k) => { if (was[k] !== p.state && was[k] === (k ? 'blockStand' : '5S')) { if (k) o = f; else a = f; } was[k] = p.state; }); } });
  assert.equal(r.hits[0].type, 'block');
  assert.equal(r.g.projectiles.length, 0, 'no rod');
  assert.equal(a - o, 6, 'he is free 6 frames after them');
  assert.ok(r.g.players[0].x < -20000 - 10000, 'pushed well back from where he started: ' + r.g.players[0].x / 100);
  assert.ok(r.g.players[1].x - r.g.players[0].x > 30000, 'about a third of the screen apart');
});

test('Augustus: the 2M sweep is a hard knockdown he can cancel into Plant on hit, and he is free before they are; 5H bounces them off the ground', () => {
  let a = -1, o = -1;
  const r = drive([[now, '5*10 2+M 2'], [onHit, '5*2 5+R 5']], { gap: 110, frames: 160, each: (g, f) => { if (a < 0 && f > 40 && g.players[0].state === 'idle') a = f; if (o < 0 && f > 40 && g.players[1].state === 'idle') o = f; } });
  assert.equal(r.hits[0].state, 'knockdown');
  assert.equal(r.g.projectiles.filter((q) => q.kind === 'rod').length, 1);
  assert.ok(o - a >= 3, 'he can guard before their fastest wake-up attack: free ' + (o - a) + ' frames first');
  const states = new Set();
  const h = drive([[now, '5*10 5+H 5']], { gap: 100, frames: 120, each: (g) => states.add(g.players[1].state) });
  assert.equal(h.hits.length, 1);
  // (Jay took the small pop off 5H in the editor, Dec 28: a standing opponent stays standing; the bounce is for one already in the air)
  assert.ok(loadJSON(PATH).moves.find((m) => m.id === '5H').groundBounce.y > 0);
  assert.ok(states.has('hitStandHeavy') || states.has('hitStand'), 'standing: ' + [...states].join(','));
});

test('Augustus: his rods go when he is hit; a third rod, planted or dropped, replaces the oldest', () => {
  let before = 0;
  const r = drive([[now, '5*5 5+R 5*60']], { gap: 100, frames: 130, p2: (g, f) => (f === 80 ? 16 : 0), each: (g, f) => { if (f === 75) before = g.projectiles.length; } });
  assert.equal(before, 1); assert.equal(r.g.projectiles.length, 0);
  const three = drive([[now, '5*5 5+R 5*50 6*20 5+R 5*50 8*22 5+R 5*60']], { gap: 700, x: -500, frames: 240 });
  const rods = three.g.projectiles.filter((q) => q.kind === 'rod');
  assert.equal(rods.length, 2);
  assert.ok(rods.every((q) => q.x !== -50000 + 4200), 'the first rod is the one that went');
});

test('Augustus: Drop (j.R) plays the brief drawings, costs a Rite bar and fires a rod straight down on the brief tick; it plants where it lands', () => {
  const c = loadChar(PATH), b = brief('jR'), frames = c.states.drop.frames;
  assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)));
  assert.equal(loadJSON(PATH).moves.find((m) => m.id === 'drop').timeline.find((e) => e.spawn).at, b.fire_tick - 1);
  let first = null, started = -1;
  const r = drive([[now, '5*5 8*20 5+R 5']], { gap: 600, x: -500, frames: 90, each: (g, f) => { if (started < 0 && g.players[0].state === 'drop') started = f; const d = g.projectiles.find((q) => q.kind === 'rodDrop'); if (d && !first) first = { f, x: d.x, y: d.y, py: g.players[0].y }; if (d) assert.equal(d.x, first.x, 'straight down'); } });
  assert.equal(first.f - started, b.fire_tick - 1);
  assert.ok(first.y > 0);
  const rod = r.g.projectiles.find((q) => q.kind === 'rod');
  assert.ok(rod && rod.x === first.x && rod.y === 0);
  assert.equal(r.g.players[0].rite, 2);
  for (const f of ['jR.png', 'jR-crimson.png', 'j236-skyhook.png', 'j236-skyhook-crimson.png']) assert.ok(fs.existsSync(DIR + 'sheets/' + f), f);
});

test('Augustus: Skyhook (j.236) grabs on the brief drawings, only an airborne opponent, cannot be guarded, and goes into the throw', () => {
  const c = loadChar(PATH), b = brief('j236_skyhook');
  for (const k of 'LMH') {
    const frames = c.states['skyhook' + k].frames;
    assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), k);
    assert.deepEqual([...new Set(frames.filter((f) => f.hit.length).map((f) => f.sprite.index + 1))], [b.grab_frame, b.grab_frame + 1], k + ' is out on drawings 5 and 6');
  }
  const G = (190 / 700) * (0.55 / 0.5), [bx, by, bw, bh] = loadJSON(PATH).moves.find((m) => m.id === 'skyhookL').hitboxes[0];
  assert.ok(bx <= b.grab_point[0] * G && bx + bw >= b.grab_point[0] * G && by <= -b.grab_point[1] * G && by + bh >= -b.grab_point[1] * G, 'the box is round the grab point');
  const states = [];
  const air = drive([[now, '5*5 9*10 2 3 6+L 5']], { gap: 120, frames: 110, p2: (g, f) => (f < 20 ? 4 : 2), each: (g) => states.push(g.players[1].state) });
  assert.equal(air.hits.length, 2, 'catches a jumping opponent who is holding back: the catch, then the throw');
  assert.ok(air.hits.every((h) => h.type === 'hit'));
  assert.ok(states.includes('grabbed') && states.includes('knockdown'), 'held, then a hard knockdown');
  const ground = drive([[now, '5*5 9*10 2 3 6+L 5']], { gap: 120, frames: 110 });
  assert.equal(ground.hits.length, 0, 'a standing opponent is not caught');
});

test('Augustus: in the corner the 5S skid stops at the wall, he is not pushed back off it, and the core combo still connects', () => {
  const xs = [];
  const solo = drive([[now, '5*10 5+S 5']], { gap: 60, x: 470, frames: 80, each: (g) => xs.push(g.players[0].x) });
  assert.equal(solo.hits.length, 1);
  assert.ok(xs.at(-1) >= xs[solo.hits[0].f] - 100, 'he stays where he landed: ' + xs[solo.hits[0].f] / 100 + ' -> ' + xs.at(-1) / 100);
  for (const x of [300, 400, 470]) {
    const r = drive([[now, '5*10 5+M 5'], ...LOOP, [idle, '5+M 5'], [onHit, '5*2 2+H 2*14'], [onHit, '5*2 9*12'],
      [(g) => g.players[0].state === 'jump' && g.players[0].frame >= 3, '5+M 5'], [onHit, '5*2 5+H 5'], [onHit, '5*2 5+R 5']], { gap: 60, x, frames: 300 });
    assert.deepEqual(r.hits.slice(0, 8).map((h) => h.hits), [1, 2, 3, 4, 5, 6, 7, 8], 'from x ' + x);
    // then the line between the planted rod and the dropped one: one hit, or both where the wall keeps them inside it
    const extra = r.hits.slice(8);
    assert.ok(extra.length >= 1 && extra.length <= 2 && extra.every((h, i) => h.move === 'rodLine' && h.type === 'hit' && h.hits === 9 + i), 'from x ' + x + ': ' + extra.map((h) => h.hits + ':' + h.move).join(' '));
  }
});

// Dec 28, later: the slingshot (Repel beside a rod) and Drop's recoil and hit.
test('Augustus: Repel beside one of his rods is the long one, always forward; away from a rod, or with none, it is the short plain Repel', () => {
  const go = (k, pre) => { let top = 0, rodX = null; const r = drive([[now, pre + ' 2 1 4+' + k + ' 5']], { gap: 900, x: -300, frames: 200, each: (g) => { top = Math.max(top, g.players[0].y); const rod = g.projectiles.find((q) => q.kind === 'rod'); if (rod) rodX = rod.x; } }); return { x: r.g.players[0].x, top, from: pre.includes('6*26') ? rodX + 200 : pre.includes('6*120') ? null : -30000 }; };   // the rod's place is noted while it stands: it blows before the run ends
  const behind = '5*2 5+R 5*50 6*26 5', front = '5*2 5+R 5*50', far = '5*2 5+R 5*50 6*120 5';
  const L0 = go('L', '5*5'), L1 = go('L', behind), L2 = go('L', front);
  assert.equal(L0.x - -30000, 12600);
  assert.ok(L1.x - L1.from > 35000, 'off a rod behind him he skids much further forward: ' + (L1.x - L1.from) / 100);
  assert.ok(L2.x - -30000 > 35000, 'off a rod in front of him too: never backward (Jay, Dec 28): ' + L2.x / 100);
  const M0 = go('M', '5*5'), M1 = go('M', behind), M2 = go('M', front);
  assert.ok(M1.top > M0.top && M1.x - M1.from > M0.x - -30000, 'M flies higher and further');
  assert.ok(M2.x > -30000 + 15000 && M2.top === M1.top, 'M off a rod in front goes up and forward as well');
  const H0 = go('H', '5*5'), H1 = go('H', front);
  assert.ok(H1.top > H0.top + 5000, 'H goes much higher: ' + H0.top / 100 + ' -> ' + H1.top / 100);
  assert.equal(H1.x, -30000, 'still straight up');
  // only a rod he is standing next to counts (Jay, Dec 28: "while standing next to a rod")
  assert.equal(go('M', far).top, M0.top);
  assert.ok(H0.top < 8000 && M0.top < 6000, 'short without a rod');
});

// Dec 28: Overclock (Jay): a Repel off a rod hits, and the rod it was pushed off flashes red and blows.
test('Augustus: Overclock: a Repel beside a rod has an electrified hit (L wall bounces near the wall, M and H pop them up), a plain Repel has none', () => {
  const run = (k, rod, x = -200, gap = 150) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = x * 100; g.players[1].x = (x + gap) * 100;
    if (rod !== null) g.projectiles.push({ owner: 0, kind: 'rod', x: (x + rod) * 100, y: 0, facing: 1, age: 30 });
    const ins = script('5*5 2 1 4+' + k + ' 5*250'), cues = []; let top = 0, hot = -1;
    for (let f = 0; f < ins.length; f++) {
      step(g, [ins[f], 0], world);
      for (const c of g.cues) if (['hit', 'block', 'wallbounce', 'projectileEnd'].includes(c.type)) cues.push(c.type + ':' + (c.move ?? c.name ?? '') + (c.why ? ':' + c.why : ''));
      top = Math.max(top, g.players[1].y); if (g.cues.some((c) => c.type === 'sling')) hot = g.projectiles.find((q) => q.kind === 'rod')?.chg ?? 0; // how charged the rod is on the frame he pushes off it
    }
    return { cues, top, hot, dmg: world.chars[1].stats.health - g.players[1].health };
  };
  for (const k of 'LMH') {
    const plain = run(k, null, -200, k === 'H' ? 60 : 150);
    assert.ok(!plain.cues.some((c) => c.startsWith('hit') || c.startsWith('block')), k + ' without a rod touches nothing');
    const on = run(k, 30, -200, k === 'H' ? 60 : 150);
    assert.equal(on.cues[0], 'hit:repel' + (k === 'L' ? 'LRod' : k), k + ' off a rod hits'); // L beside a rod is its own move with its own drawings (Dec 29)
    assert.ok(on.top > 3000, k + ' sends them into the air');
    assert.equal(on.hot, loadJSON(PATH).projectiles.rod.charge.full, 'and the rod is overclocked at once');
  }
  const corner = run('L', 30, 400, 150); // the wall is close: they bounce off it
  assert.ok(corner.cues.includes('wallbounce:') || corner.cues.some((c) => c.startsWith('wallbounce')), corner.cues.join(' '));
  const far = run('L', -300);
  assert.ok(!far.cues.some((c) => c.startsWith('hit')), 'a rod he is not standing next to does nothing');
});

test('Augustus: a rod counting down blows when the count ends and the blast hits anyone standing by it; a fresh rod charges, is overclocked for a while, then counts down and blows too', () => {
  const c = loadChar(PATH);
  assert.equal(c.projectiles.rod.hotInto, 'rodBlast');
  const run = (heat, frames = 120) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -40000; g.players[1].x = 1000;
    g.projectiles.push({ owner: 0, kind: 'rod', x: 0, y: 0, facing: 1, age: 30, ...(heat ? { hot: heat } : {}) });
    const seen = [];
    for (let f = 0; f < frames; f++) { step(g, [0, 0], world); for (const q of g.cues) if (q.type === 'hit' || (q.type === 'projectileEnd' && q.name === 'rod')) seen.push(f + ':' + q.type + ':' + (q.move ?? q.name) + (q.why ? ':' + q.why : '')); }
    return { seen, rods: g.projectiles.filter((q) => q.kind === 'rod').length, dmg: world.chars[1].stats.health - g.players[1].health };
  };
  const hot = run(60);
  assert.deepEqual(hot.seen.map((s) => s.split(':').slice(1).join(':')), ['projectileEnd:rod:hot', 'hit:rodBlast']);
  assert.equal(Number(hot.seen[0].split(':')[0]), 59, 'on the frame the count runs out');
  assert.equal(hot.rods, 0, 'the rod is used up');
  assert.equal(hot.dmg, loadJSON(PATH).projectiles.rodBlast.damage);
  const cold = run(0);
  assert.deepEqual(cold.seen, []);
  assert.equal(cold.rods, 1);
  // Jay, Dec 28 (the gauge): 3 s charging, 4 s overclocked, 1.5 s red, then the blast
  const C = loadJSON(PATH).projectiles.rod.charge, whole = run(0, C.full + C.hold + C.hot + 20);
  assert.deepEqual(whole.seen.map((s) => s.split(':').slice(1).join(':')), ['projectileEnd:rod:hot', 'hit:rodBlast']);
  assert.equal(Number(whole.seen[0].split(':')[0]), C.full + C.hold + C.hot - 1, 'on the last frame of the three stages');
});

test('Augustus: pulled onto an overclocked rod they are stunned half again as long as on a charging one', () => {
  const run = (chg) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -20000; g.players[1].x = 5000;
    g.projectiles.push({ owner: 0, kind: 'rod', x: -5000, y: 0, facing: 1, age: 30, chg });
    const ins = script('5*5 2 3 6+L 5*60'), seen = [];
    for (let f = 0; f < ins.length; f++) { step(g, [ins[f], 0], world); for (const q of g.cues) if (q.type === 'hit') seen.push({ move: q.move ?? q.name, stun: g.players[1].stun }); }
    return seen;
  };
  const P = loadJSON(PATH).projectiles, cold = run(0), over = run(P.rod.charge.full);
  assert.deepEqual(cold.map((s) => s.move), ['rodShock']);
  assert.deepEqual(over.map((s) => s.move), ['rodShockOver']);
  assert.equal(cold[0].stun, P.rodShock.hitstun);
  assert.equal(over[0].stun, P.rodShockOver.hitstun);
  assert.ok(P.rodShockOver.hitstun * 2 >= P.rodShock.hitstun * 3, 'half again as long');
});

test('Augustus: two rods fire a line of lightning across the gap between them, two hits, once; again, stronger, when both are overclocked; none when they stand too far apart', () => {
  const run = (a, b, chg = [0, 0], frames = 60, foe = 0) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -45000; g.players[1].x = foe * 100;
    g.projectiles.push({ owner: 0, kind: 'rod', x: a * 100, y: 0, facing: 1, age: 30, chg: chg[0] }, { owner: 0, kind: 'rod', x: b * 100, y: 0, facing: 1, age: 30, chg: chg[1] });
    const hits = [], links = [];
    for (let f = 0; f < frames; f++) { step(g, [0, 0], world); for (const q of g.cues) { if (q.type === 'hit') hits.push(q.move ?? q.name); if (q.type === 'link') links.push(q.level); } }
    return { hits, links, dmg: world.chars[1].stats.health - g.players[1].health };
  };
  const P = loadJSON(PATH).projectiles;
  const near = run(-100, 100);
  assert.deepEqual(near.links, [1], 'once for the pair');
  assert.deepEqual(near.hits, ['rodLine', 'rodLine'], 'two hits on someone standing between them');
  const wide = run(-200, 200, [0, 0], 60, 150);
  assert.deepEqual(wide.hits, ['rodLine', 'rodLine'], 'the line is as long as the gap: it reaches them anywhere between the rods');
  assert.deepEqual(run(-100, 100, [0, 0], 60, 250).hits, [], 'and not outside them');
  assert.deepEqual(run(-300, 300).links, [], 'rods more than ' + P.rod.link.max + ' px apart make no line');
  const full = P.rod.charge.full, both = run(-100, 100, [full, full]);
  assert.deepEqual(both.links, [2]);
  assert.deepEqual(both.hits, ['rodLineOver', 'rodLineOver']);
  assert.ok(both.dmg > near.dmg, 'the overclocked line does more: ' + near.dmg + ' -> ' + both.dmg);
  assert.ok(P.rodLineOver.hitstun > P.rodLine.hitstun, 'and stuns longer');
  const later = run(-100, 100, [full - 100, full - 100], 160);
  assert.deepEqual(later.links, [1, 2], 'the plain line when the second rod lands, the strong one when both have charged');
  assert.deepEqual(run(-100, 100, [full, 0]).links, [1], 'one overclocked rod is not enough');
});

test('Augustus: firing Drop kicks him a little upward and he keeps his forward speed; the falling rod hits, then plants where it hit', () => {
  const ys = [], xs = [];
  const r = drive([[now, '5*5 9*14 5+R 5']], { gap: 500, x: -300, frames: 70, each: (g) => { ys.push(g.players[0].y); xs.push(g.players[0].x); } });
  const shot = 19 + 6;
  assert.ok(ys[shot + 4] > ys[shot], 'he rises after the shot: ' + ys[shot] / 100 + ' -> ' + ys[shot + 4] / 100);
  assert.ok(xs[shot + 10] - xs[shot] >= (xs[shot] - xs[shot - 10]) - 100, 'forward speed kept');
  const hit = drive([[now, '5*5 9*14 5+R 5']], { gap: 75, x: -300, frames: 90 });
  assert.equal(hit.hits.length, 1); assert.equal(hit.hits[0].type, 'hit');
  const rod = hit.g.projectiles.find((q) => q.kind === 'rod');
  assert.ok(rod && rod.y === 0, 'it plants after hitting');
  const guarded = drive([[now, '5*5 9*14 5+R 5']], { gap: 75, x: -300, frames: 90, p2: () => 2 });
  assert.ok(guarded.hits.length <= 1 && guarded.hits.every((h) => h.type === 'block'), 'it can be guarded');
});

test('Augustus: he can act out of the Repels: ground moves and a jump out of the L skid, air normals, Drop and Skyhook out of M and H, once he is moving', () => {
  const out = (k, press, at = 19) => { const seen = []; drive([[now, '5*5 2 1 4+' + k + ' 5'], [(g) => g.players[0].state === 'repel' + k && g.players[0].frame >= at, press + ' 5']], { gap: 600, x: -300, frames: 70, each: (g) => { if (seen.at(-1) !== g.players[0].state) seen.push(g.players[0].state); } }); return seen; };
  assert.ok(out('L', '5+M').includes('5M'));
  assert.ok(out('L', '5+S').includes('5S'));
  assert.ok(out('L', '5+R').includes('plant'));
  assert.ok(out('L', '9').includes('jump'));
  assert.ok(out('M', '5+H').includes('j.H'));
  assert.ok(out('M', '5+R').includes('drop'));
  assert.ok(out('H', '5+L').includes('j.L'));
  assert.ok(out('H', '2 3 6+L').includes('skyhookL'));
  assert.ok(!out('L', '5+M', 3).includes('5M') || out('L', '5+M', 3).indexOf('5M') > 0, 'not before the skid');
  const c = loadChar(PATH);
  const open = (id) => c.states[id].cancels.filter((w) => w.whiff).map((w) => w.from);
  assert.deepEqual([open('repelL'), open('repelLRod'), open('repelM'), open('repelH')], [[12], [12], [12], [18]]); // M: 6 frames after its launch, which the Dec 29 drawings put on frame 6 (was 11)
  for (const id of ['repelL', 'repelLRod']) assert.ok(!c.states[id].cancels.some((w) => [...w.into].some((n) => n.startsWith('repel') || n === '#special')), 'no Repel into Repel');
});

// Dec 29 (Jay's new drawings): Repel L beside a rod is its own move, the shoulder charge; the plain skid is what comes out anywhere else.
test('Augustus: Repel L beside a rod is the shoulder charge (further, faster, the forearm hits); away from a rod it is the plain skid with no hit', () => {
  const run = (rod) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -40000; g.players[1].x = 30000;
    if (rod !== null) g.projectiles.push({ owner: 0, kind: 'rod', x: -40000 + rod * 100, y: 0, facing: 1, age: 30 });
    const ins = script('5*5 2 1 4+L 5*60'), seen = new Set();
    for (let f = 0; f < ins.length; f++) { step(g, [ins[f], 0], world); seen.add(g.players[0].state); }
    return { seen, moved: (g.players[0].x + 40000) / 100 };
  };
  const plain = run(null), far = run(-300), by = run(60), file = loadJSON(PATH), mv = (id) => file.moves.find((m) => m.id === id);
  assert.ok(plain.seen.has('repelL') && !plain.seen.has('repelLRod'));
  assert.ok(far.seen.has('repelL') && !far.seen.has('repelLRod'), 'a rod he is not standing by changes nothing');
  assert.ok(by.seen.has('repelLRod') && !by.seen.has('repelL'));
  assert.ok(by.moved > plain.moved * 1.5, `further: ${by.moved} vs ${plain.moved}`);
  assert.ok(!mv('repelL').hitboxes && !mv('repelL').timeline.some((e) => e.sling), 'the plain skid has no hit');
  const b = brief('214L_repel_rod'), rodMove = mv('repelLRod');
  assert.equal(rodMove.startup - 1, b.skid_start_tick - 1, 'the forearm is out from the tick the skid starts');
  assert.ok(rodMove.timeline.some((e) => e.fx === 'pushoffLRod' && e.at === b.skid_start_tick - 1) && rodMove.timeline.some((e) => e.fx === 'dustSkid' && e.at === b.skid_start_tick - 1));
  for (const tag of ['', '-crimson']) assert.ok(fs.existsSync(DIR + 'sheets/214L-repel-rod' + tag + '.png'));
});

// Dec 29: the overclocked rod's smoke and its explosion (raw/fx/rod_overclock_*).
test('Augustus: an overclocked rod loops the warning smoke; when it blows the explosion plays and the rod stays for its first two drawings', () => {
  const file = loadJSON(PATH), fxj = (n) => loadJSON(`${DIR}raw/fx/${n}/${n}.json`);
  for (const [e, n] of [['rodWarning', 'rod_overclock_warning'], ['rodExplosion', 'rod_overclock_explosion']]) {
    const fx = file.effects[e], j = fxj(n);
    assert.deepEqual(fx.holds, j.frames.map((f) => f.hold_ticks), e);
    assert.ok(!fx.sprite.additive && fs.existsSync(DIR + fx.sprite.image), e + ' is a plain picture');
  }
  assert.equal(file.projectiles.rod.sprite.overFx, 'rodWarning');
  assert.deepEqual(file.projectiles.rod.endFx.hot, ['rodExplosion']);
  const blast = file.projectiles.rodBlast, ex = fxj('rod_overclock_explosion');
  assert.ok(blast.sprite.image.endsWith('sheets/rod.png') && blast.sprite.paletted, 'the blast is drawn as the rod');
  assert.equal(blast.lifetime, ex.frames[0].hold_ticks + ex.frames[1].hold_ticks, 'the rod goes on the third drawing');
});

// Dec 28: the second effect set (raw/fx, fifteen folders; the brief's "More effects").
test('Augustus: the second effect set is cut and wired where the brief says: lightning as light, dust as plain pictures behind the feet', () => {
  const file = loadJSON(PATH), E = file.effects, mv = (id) => file.moves.find((m) => m.id === id), plays = (id, fx) => (mv(id).timeline ?? []).find((e) => e.fx === fx);
  const fxj = (n) => loadJSON(`${DIR}raw/fx/${n}/${n}.json`);
  const from = { rodGroundBurst: 'rod_ground_burst', rodGroundBurstThere: 'rod_ground_burst', rodCrackle: 'rod_crackle', rodShockBurst: 'rod_shock_burst', attractPull: 'attract_pull', recallCatch: 'recall_catch',
    pushoffL: 'repel_pushoff_L', pushoffM: 'repel_pushoff_M', pushoffH: 'repel_pushoff_H', grabClampWire: 'grab_clamp', grabClampSky: 'grab_clamp', skyhookSweep: 'skyhook_sweep',
    dustStomp: 'dust_stomp', dustStomp5H: 'dust_stomp', dustImpact: 'dust_impact', dustImpactPlant: 'dust_impact', dustImpact5H: 'dust_impact', dustSkid: 'dust_skid', dustSkidThem: 'dust_skid' };
  for (const [name, n] of Object.entries(from)) {
    const e = E[name], j = fxj(n);
    assert.ok(e, name);
    assert.ok(fs.existsSync(DIR + e.sprite.image), e.sprite.image);
    assert.equal(e.sprite.count, j.frames.length, name);
    assert.deepEqual(e.holds, j.frames.map((f) => f.hold_ticks), name);
    assert.equal(!!e.sprite.additive, j.blend === 'additive', name + ' blend');
    if (j.blend === 'normal') assert.ok(e.behind, name + ' behind the feet');
  }
  assert.ok(fs.existsSync(DIR + 'sheets/launch-blast.png'), 'the spare is cut');
  // Plant: the burst and the dust on the fist tick, at the fist
  const pb = brief('5R_plant');
  for (const fx of ['rodGroundBurst', 'dustImpactPlant']) { assert.equal(plays('plant', fx).at, pb.startup_ticks); assert.deepEqual(E[fx].at, [file.projectiles.rod.spawn[0], 0]); }
  // a standing rod crackles, at half strength; a dropped rod bursts where it lands; the shock bursts under them, with the column
  assert.equal(file.projectiles.rod.sprite.loopFx, 'rodCrackle'); assert.ok(E.rodCrackle.loop); assert.equal(file.art.opacity.rodCrackle, 0.5);
  assert.equal(file.projectiles.rodDrop.endFx.ground, 'rodGroundBurstThere');
  assert.deepEqual(file.projectiles.rodShock.endFx.hit, ['rodShockFx', 'rodShockBurst']);
  assert.equal(file.projectiles.rodFly.endFx.edge, 'recallCatch');
  // Attract: at the hand, from the reach drawing
  const ab = brief('236_attract'), G = (190 / 700) * (0.55 / 0.5);
  for (const k of 'LMH') assert.equal(plays('attract' + k, 'attractPull').at, plays('attract' + k, 'crackleAttract').at);
  assert.ok(Math.abs(E.attractPull.at[0] - ab.hand_point.x * G) <= 1 && Math.abs(E.attractPull.at[1] + ab.hand_point.y * G) <= 1);
  // the grabs: the clamp only on a catch, at the grab point; the sweep on the Skyhook's grab frame
  const gw = brief('623_groundwire'), sk = brief('j236_skyhook');
  assert.ok(E.grabClampWire.onHit && E.grabClampSky.onHit);
  assert.ok(Math.abs(E.grabClampWire.at[0] - gw.grab_point.x * G) <= 1 && Math.abs(E.grabClampWire.at[1] + gw.grab_point.y * G) <= 1);
  assert.ok(Math.abs(E.grabClampSky.at[0] - sk.grab_point[0] * G) <= 1 && Math.abs(E.grabClampSky.at[1] + sk.grab_point[1] * G) <= 1);
  for (const k of 'LMH') { assert.equal(plays('groundWire' + k, 'grabClampWire').at, mv('groundWire' + k).startup - 1); assert.equal(plays('skyhook' + k, 'skyhookSweep').at, mv('skyhook' + k).startup - 1); assert.ok(plays('skyhook' + k, 'grabClampSky')); }
  // heavy hits: their own spark, on hit only
  for (const id of ['5H', '2H', '5S']) assert.ok(mv(id).hitFx.sprite.image.endsWith('heavy-hit.png') && mv(id).hitFx.sprite.additive, id);
  // dust
  assert.equal(plays('5H', 'dustStomp5H').at, brief('5H').stomp.tick);
  assert.equal(plays('5H', 'dustImpact5H').at, brief('5H').startup_ticks);
  assert.equal(plays('repelL', 'dustSkid').at, brief('214_repel').startup_ticks);
  assert.ok(plays('5S', 'dustSkid') && plays('5S', 'dustSkidThem') && E.dustSkidThem.onHit && E.dustSkidThem.onOpponent);
  assert.deepEqual(file.art.enterFx.land, { play: 'dustStomp', only: true });
  for (const id of ['groundWireThrow', 'groundWireThrowH', '5H']) assert.equal(file.art.groundFx[id].play, 'dustImpact');
});

// Dec 28: the Skyhook throw (zip Augustus_AirCommandGrab, raw/j236_skyhook_throw): what plays when Skyhook catches.
test('Augustus: the Skyhook throw plays the brief drawings, holds them to the release tick, then hurls them down and forward into a hard knockdown', () => {
  const c = loadChar(PATH), b = brief('j236_skyhook_throw'), st = c.states.skyhookThrow;
  assert.deepEqual(st.frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)));
  assert.equal(st.frames.length, b.total_ticks);
  const rel = b.release_tick - 1;
  assert.ok(st.frames.slice(0, rel).every((f) => f.hold), 'held on every frame before the release');
  assert.ok(st.frames.slice(rel).every((f) => !f.hold), 'let go from the release on');
  assert.deepEqual(st.frames.map((f, i) => (f.hit.length ? i : -1)).filter((i) => i >= 0), [rel], 'the throw lands on the release tick');
  // the spin: in front of him on drawings 6 and 8, behind him on 7 and 9
  const depth = (d) => st.frames.find((f) => f.sprite.index === d - 1).hold.front;
  assert.deepEqual([6, 7, 8, 9].map(depth), [true, false, true, false]);
  for (const k of 'LMH') assert.equal(c.states['skyhook' + k].move.onHitState, 'skyhookThrow');
  for (const f of ['j236-skyhook-throw.png', 'j236-skyhook-throw-crimson.png']) assert.ok(fs.existsSync(DIR + 'sheets/' + f), f);
  const seen = []; let thrown = null;
  const r = drive([[now, '5*5 9*10 2 3 6+L 5']], { gap: 120, frames: 130, p2: (g, f) => (f < 20 ? 4 : 2), each: (g) => {
    const [a, d] = g.players; seen.push(d.state);
    if (!thrown && a.state === 'skyhookThrow' && d.state !== 'grabbed') thrown = { vx: d.vx, vy: d.vy, ahead: d.x > a.x };
  } });
  assert.ok(thrown && thrown.ahead && thrown.vx > 0 && thrown.vy < 0 && thrown.vx === -thrown.vy, 'thrown down and forward at 45 degrees');
  assert.equal(seen.at(-1) === 'knockdown' || seen.includes('knockdown'), true);
  assert.ok(r.g.players[0].y === 0 && r.g.players[0].state !== 'skyhookThrow', 'he falls and lands after it');
});

test('Augustus: with a rod planted ahead, the Skyhook throw sends them onto it and the rod shocks them; a rod too close under them is not aimed at', () => {
  const run = (rodX) => {
    const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
    g.players[0].x = -20000; g.players[1].x = -8000;
    g.projectiles.push({ owner: 0, kind: 'rod', x: rodX * 100, y: 0, facing: 1, age: 30, vx: 0, vy: 0 });
    const ins = script('5*5 9*10 2 3 6+L 5*120'), hits = [], aims = [];
    for (let f = 0; f < ins.length; f++) {
      step(g, [ins[f], f < 20 ? 4 : 2], world);
      for (const q of g.cues) { if (q.type === 'hit') hits.push(q.move ?? q.name); if (q.type === 'aim') aims.push(q.on); }
    }
    return { hits, aims, x: g.players[1].x / 100, combo: g.players[1].lastCombo?.hits ?? g.players[1].combo?.hits };
  };
  for (const x of [40, 150, 300]) {
    const r = run(x);
    assert.deepEqual(r.aims, [1], 'aimed at the rod at ' + x);
    assert.deepEqual(r.hits, ['skyhookL', 'skyhookThrow', 'rodShock'], 'the rod at ' + x + ' shocks them');
  }
  const near = run(-60); // just under them at the release: out of the 30 degrees the throw may turn
  assert.deepEqual(near.aims, [0]);
  assert.deepEqual(near.hits, ['skyhookL', 'skyhookThrow']);
});

// Dec 28, night (Jay: a back-to-the-corner combo): Plant with back held puts the rod behind him, and the opponent
// Attract pulls to it slides through him, so he trades places with them.
test('Augustus: Plant with back held puts the rod behind him; Attract then pulls them through him onto it, and from his own corner the combo ends with them in the corner', () => {
  const B = [[now, '5*10 5+M 5'], [onHit, '5*2 5+S 5'], [onHit, '4*2 4+R 4*16'], [inState('plantBack', 9), '2 3 6+M 5']];
  let at = null;
  const sw = drive([...B, [idle, '5+M 5'], [onHit, '5*2 5+H 5']], { gap: 60, x: -300, frames: 260, each: (g) => { if (!at && g.projectiles.some((q) => q.kind === 'rod')) at = { rod: g.projectiles.find((q) => q.kind === 'rod').x, he: g.players[0].x }; } });
  assert.ok(at && at.rod < at.he, 'the rod stands behind him: ' + at.rod / 100 + ' vs ' + at.he / 100);
  assert.deepEqual(sw.hits.map((h) => h.hits + ':' + h.move), ['1:5M', '2:5S', '3:rodShock', '4:5M', '5:5H'], 'one combo through the switch');
  assert.ok(sw.g.players[1].x < sw.g.players[0].x, 'they end up on the side he started on');
  // from his own corner, with the air part (jumping toward the corner he now faces)
  const full = drive([...B, [idle, '5+M 5'], [onHit, '5*2 2+H 2*14'], [onHit, '5*2 7*12'], [(g) => g.players[0].state === 'jump' && g.players[0].frame >= 3, '5+M 5'], [onHit, '5*2 5+H 5'], [onHit, '5*2 5+R 5']], { gap: 60, x: -470, frames: 330 });
  assert.deepEqual(full.hits.map((h) => h.hits), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'ten hits: the line between the two rods hits twice against the wall');
  assert.ok(full.hits.every((h) => h.type === 'hit'));
  assert.ok(full.g.players[1].x < full.g.players[0].x && full.g.players[1].x < -50000, 'the opponent is the one in the corner now');
  // a rod in front still works as before: they stop on it, in front of him
  const front = drive([[now, '5*10 5+M 5'], ...LOOP], { gap: 60, x: -300, frames: 130 });
  assert.ok(front.g.players[1].x > front.g.players[0].x);
});

// Dec 29 (Jay: "lets build them all for now and see how we like it"): the Riteful versions of his four specials.
const rfRun = (keys, { x = -200, gap = 150, rods = [], p2 = () => 0 } = {}) => {
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
  world.battle.maxGapUnits = 0;
  g.players[0].x = x * 100; g.players[1].x = (x + gap) * 100; g.players[0].riteful = 180; // as a Rite Cancel leaves him
  for (const r of rods) g.projectiles.push({ owner: 0, kind: 'rod', x: r * 100, y: 0, facing: 1, age: 30, vx: 0, vy: 0 });
  const ins = script(keys), ev = [], mine = new Set(), theirs = [];
  for (let f = 0; f < ins.length; f++) {
    step(g, [ins[f], p2(g, f)], world);
    mine.add(g.players[0].state); theirs.push(g.players[1].state);
    for (const c of g.cues) if (['hit', 'wallbounce', 'spawn', 'projectileEnd'].includes(c.type)) ev.push(c.type + ':' + (c.move ?? c.name ?? '') + (c.why ? ':' + c.why : ''));
  }
  return { g, ev, mine, theirs, x: g.players[0].x / 100, ox: g.players[1].x / 100, hits: g.players[1].combo?.hits ?? g.players[1].lastCombo?.hits ?? 0 };
};

test('Augustus: Riteful Attract (Live Wire) drags them all the way to a far rod, a lying opponent too, and the shock there pops them up', () => {
  const far = rfRun('5*5 2 3 6+M 5*60', { rods: [450] }); // the rod is 500 px from them: the normal pull stops at 360
  assert.ok(far.mine.has('attractM_rf'));
  assert.equal(far.ox, 450, 'brought all the way');
  assert.ok(far.ev.includes('hit:rodShockRf') && far.theirs.includes('hitAir'), far.ev.join(' '));
  const down = rfRun('5*5 2+M 5*44 2 3 6+M 5*60', { gap: 70, rods: [300] }); // 2M knocks them down; then the pull
  assert.deepEqual(down.ev.filter((e) => e.startsWith('hit')), ['hit:2M', 'hit:rodShockRf'], 'it picks them up off the floor');
  assert.equal(down.hits, 2, 'one combo');
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world); // the normal one leaves a lying opponent alone
  g.players[0].x = -20000; g.players[1].x = -13000; g.projectiles.push({ owner: 0, kind: 'rod', x: 30000, y: 0, facing: 1, age: 30, vx: 0, vy: 0 });
  let moved = false; script('5*5 2+M 5*44 2 3 6+M 5*60').forEach((raw) => { const was = g.players[1].x, st = g.players[1].state; step(g, [raw, 0], world); if (st === 'knockdown' && g.players[0].state === 'attractM' && g.players[1].x !== was) moved = true; });
  assert.ok(!moved);
});

test('Augustus: Riteful Repel (Rebound) needs no rod: it plants an overclocked one where he pushes off and is the hitting version; L wall bounces from mid-screen, M is steered by holding forward or back', () => {
  const full = loadJSON(PATH).projectiles.rod.charge.full;
  const L = rfRun('5*5 2 1 4+L 5*120', { x: -300, gap: 250 });
  assert.ok(L.mine.has('repelL_rf') && L.ev.includes('hit:repelL_rf') && L.ev.includes('wallbounce:'), L.ev.join(' '));
  const rod = L.g.projectiles.find((q) => q.kind === 'rod' && !q.end);
  assert.ok(rod && rod.x === -30000 && rod.chg === full, 'a rod where he started, overclocked');
  const fwd = rfRun('5*5 2 1 4+M 6*30 5*40', { x: -300, gap: 250 }), back = rfRun('5*5 2 1 4+M 4*30 5*40', { x: -300, gap: 250 });
  assert.ok(fwd.ev.includes('hit:repelM_rf'), 'forward: the knee reaches them');
  assert.ok(!back.ev.some((e) => e.startsWith('hit')) && back.x < fwd.x - 150 && back.x < -50, 'back: a short hop that lands in front of them: ' + back.x);
  const plain = rfRun('5*5 2 1 4+M 5*70', { x: -300, gap: 250 }); plain.g; // (Riteful is on in rfRun: neutral keeps the long flight)
  assert.ok(plain.mine.has('repelM_rf'));
});

test('Augustus: Riteful Ground Wire (Hard Ground) grabs sooner and from further, and leaves them standing stunned beside an overclocked rod', () => {
  const c = loadChar(PATH), first = (id) => c.states[id].frames.findIndex((f) => f.hit && f.hit.length);
  assert.ok(first('groundWireL_rf') < first('groundWireL'));
  const normal = (() => { const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world); g.players[0].x = -20000; g.players[1].x = -2000; let hit = false; script('5*5 6 2 3+L 5*40').forEach((raw) => { step(g, [raw, 0], world); if (g.cues.some((q) => q.type === 'hit')) hit = true; }); return hit; })();
  const r = rfRun('5*5 6 2 3+L 5*110', { gap: 180 });
  assert.ok(!normal && r.mine.has('groundWireThrowRf'), 'it reaches where the normal grab does not');
  const at = r.theirs.indexOf('hitStand');
  assert.ok(at > 0 && r.theirs.slice(at, at + 60).every((s) => s === 'hitStand'), 'on their feet and stunned for over a second');
  const free = [...r.theirs.keys()].find((f) => f > at && r.g && r.theirs[f] === 'hitStand' && f - at >= 26); // he is free 25 frames after the release
  assert.ok(free, 'still stunned when he can act');
  const rod = r.g.projectiles.find((q) => q.kind === 'rod' && !q.end);
  assert.ok(rod && Math.abs(rod.x / 100 - r.ox) < 5 && rod.chg === loadJSON(PATH).projectiles.rod.charge.full, 'a rod under them, overclocked');
});

test('Augustus: Riteful Skyhook (Lightning Rod) throws them at a rod ahead and it blows as they arrive; with no rod, one is planted where they come down', () => {
  const p2 = (g, f) => (f < 20 ? 4 : 2);
  for (const rodX of [-60, 100]) {
    const r = rfRun('5*5 9*10 2 3 6+L 5*120', { gap: 120, rods: [rodX], p2 });
    assert.deepEqual(r.ev.filter((e) => e.startsWith('hit')), ['hit:skyhookL_rf', 'hit:skyhookThrowRf', 'hit:rodBlast'], 'rod at ' + rodX + ': ' + r.ev.join(' '));
    assert.equal(r.hits, 3);
    assert.ok(r.ev.includes('projectileEnd:rod:hot'));
  }
  const none = rfRun('5*5 9*10 2 3 6+L 5*120', { gap: 120, p2 });
  assert.ok(none.ev.includes('spawn:rod') && none.g.projectiles.some((q) => q.kind === 'rod' && !q.end && q.x > none.g.players[0].x), 'a rod ahead of him where they fell');
});

// Dec 29 (Jay: "for his repels I want a dark yellow afterimages to follow him during the movement"). Drawing only.
test('Augustus: every Repel, Riteful ones too, trails dark yellow afterimages from the frame he starts moving', () => {
  const c = loadChar(PATH), A = loadJSON(PATH).art.afterimages;
  for (const id of ['repelL', 'repelLRod', 'repelM', 'repelH']) for (const s of [id, id + '_rf']) {
    const r = A[s], st = c.states[s];
    assert.ok(st && r, s + ' has a rule and is a real state');
    assert.ok(r.lags.length >= 3 && r.lags.length === r.alpha.length && r.alpha.every((a, i) => a > 0 && a <= 0.5 && (i === 0 || a < r.alpha[i - 1])), s + ' copies fade');
    const [R, G, B] = r.color.match(/\d+/g).map(Number);
    assert.ok(R > G && G > 2 * B && R < 210 && Math.abs(R - G) < 70, s + ' is a dark yellow');
    const moves = st.onEnter.findIndex((evs) => (evs ?? []).some((e) => e.type === 'vel' || e.vel));
    assert.ok(r.from >= 0 && r.from < st.duration && r.from <= Math.max(moves, 0) + 12, s + ' starts with the movement');
  }
});

// Dec 30 (zip Augustus_hitreactions_blocks_Absolve_parry_Knockdown): blocks, hit reactions, launch / tumble, knockdown, get-up, spin, parry, Absolve. Drawing only.
test('Augustus: his blocks, hit reactions, knockdown, get-up, parry and Absolve are drawn from the brief clips, in both colours, and fit the shared state lengths', async () => {
  const fs = await import('node:fs');
  const c = loadChar(PATH), file = loadJSON(PATH), art = file.art, dir = 'data/characters/augustus/';
  const sheet = (s) => { for (const tag of ['', '-crimson']) assert.ok(fs.existsSync(dir + s.image.replace('.png', tag + '.png')), s.image + tag); };
  const clipOk = (k, name) => { sheet(k.sprite); assert.equal(k.holds.length, k.sprite.count, name + ' has a hold for every drawing'); };
  for (const pose of ['stand', 'crouch', 'air']) { for (const part of ['enter', 'loop', 'hit']) clipOk(art.block[pose][part], 'block ' + pose + ' ' + part); assert.ok(art.block[pose].hit.brace < art.block[pose].hit.holds.length); }
  // the standing and crouching guards jolt on drawings 6-8 / 5-7 of the brief, then return
  assert.equal(art.block.stand.hit.sprite.count, brief('block_stand').jolt_frames[1] - brief('block_stand').jolt_frames[0] + 2);
  for (const [k, n] of [[art.hit.stand.high, 'hit_stand_high'], [art.hit.stand.low, 'hit_stand_low'], [art.hit.crouch.high, 'crouch_hit']]) {
    const b = brief(n); clipOk(k, n);
    assert.deepEqual(k.holds, b.frames.map((f) => f.hold_ticks), n + ' plays on the brief holds');
    assert.equal(k.hold, b.hold_frames[1] - 1, n + ' holds on the last held drawing'); assert.equal(k.recover, b.recover_from_frame - 1);
  }
  clipOk(art.hit.air.rise, 'launch'); clipOk(art.hit.air.fall, 'tumble'); clipOk(art.hit.spin.start, 'spin start'); clipOk(art.hit.spin.loop, 'spin loop');
  assert.equal(art.hit.air.fall.loopFrom, brief('tumble').fall_loop_frames[0] - 1, 'the fall cycles the brief loop');
  assert.equal(art.hit.spin.start.sprite.count + art.hit.spin.loop.sprite.count, brief('spin').frames.length);
  // system states: every one has his art, and the length of the state is untouched
  const other = loadChar('data/characters/avner/avner.toska.json');
  for (const s of ['hitStand', 'hitCrouch', 'hitAir', 'hitTumble', 'tumble', 'hitSpin', 'knockdown', 'knockdownSoft', 'koDown', 'slide', 'wakeup', 'groundTech', 'thrown', 'grabbed', 'blockStand', 'blockCrouch', 'blockAir', 'parry_start', 'parry_success', 'absolve', 'absolve_air', 'absolve_recovery']) {
    const m = file.moves.find((x) => x.id === s); assert.ok(m, s + ' has an art entry'); sheet(m.sprite);
    assert.ok(c.states[s].frames.every((f) => f.sprite && f.sprite.index < m.sprite.count), s + ' shows real drawings');
    for (const k of ['wakeup', 'parry_start', 'parry_success', 'absolve', 'knockdown']) if (s === k) assert.equal(c.states[s].duration, other.states[s].duration, s + ' keeps the shared length');
  }
  // the parry still catches (a character's own timeline on parry_start once removed the window), hand out through it
  const P = c.states.parry_start, win = P.frames.map((f, i) => (f.catch ? i : -1)).filter((i) => i >= 0);
  assert.ok(win.length >= 6, 'the catch window is there');
  assert.equal(P.frames[win.at(-1)].sprite.index, brief('parry').contact_frame - 1, 'the hand is out as the window ends');
  // Absolve: the burst drawing on the frame the burst hits
  const Ab = c.states.absolve, hit = Ab.frames.findIndex((f) => f.hit && f.hit.length);
  assert.equal(Ab.frames[hit].sprite.index, brief('absolve').burst_frame - 1);
  // knockdown ends lying; the get-up plays every drawing between the state and its exit
  assert.ok(c.states.knockdown.frames.at(-1).sprite.index >= brief('knockdown').lying_loop_frames[0] - 1);
  const up = [...new Set(c.states.wakeup.frames.map((f) => f.sprite.index)), ...art.exit.find((e) => e.from === 'wakeup').frames];
  assert.deepEqual(up, Array.from({ length: brief('getup').frames.length }, (_, i) => i));
});

// ---- Dec 30: the normal throw and the three Awakenings (Jay's brief "Awakening, Augustus's throw and Live Guard") ----
const AVNER = 'data/characters/avner/avner.toska.json';
const RAW_ = { L: 16, M: 32, H: 64, B: 1 }; // B: left = back for Player 1 facing right
/** Augustus (P1) against Avner with an Awakening picked; hp = his share of health at the start. */
function awkGame(awk, { gap = 100, hp = 0.25, opts = {} } = {}) {
  const world = loadWorld(PATH, AVNER, opts);
  world.awakening = { healthPct: 30, always: false, stays: true };
  world.awk = [awk, -1];
  world.battle.maxGapUnits = 0;
  const g = createGame(world);
  g.players[0].x = -20000; g.players[1].x = -20000 + gap * 100;
  g.players[0].health = Math.round(world.chars[0].stats.health * hp);
  return { world, g };
}
const runKeys = (world, g, keys, p2 = () => 0, each = () => {}) => { const ins = script(keys); for (let f = 0; f < ins.length; f++) { step(g, [ins[f], p2(g, f)], world); each(g, f); } };

test('Augustus: the throw holds them through two shocks and the kick sends them far (and 4H swaps sides)', () => {
  const { world, g } = awkGame(-1, { gap: 70, hp: 1 });
  const [a, d] = g.players, hits = [];
  let held = 0, thrownAt = -1;
  runKeys(world, g, '5*3 6+H 5*130', undefined, (gm, f) => {
    if (d.state === 'thrown') { held++; if (thrownAt < 0) thrownAt = f; }
    for (const c of gm.cues) if (c.type === 'hit' || c.type === 'throw') hits.push([f - thrownAt, world.chars[1].stats.health - d.health, d.state]);
  });
  const dmg = hits.map((h) => h[1]).filter((v, i, l) => v > 0 && v !== l[i - 1]);
  assert.deepEqual(dmg, [200, 400, 1100], 'shock, shock, kick');
  assert.ok(held >= 18 + 35, 'held until the boot lands: ' + held);
  assert.ok((d.x - a.x) / 100 > 300, 'kicked far enough to plant a rod: ' + (d.x - a.x) / 100);
  const b = awkGame(-1, { gap: 70, hp: 1 });
  runKeys(b.world, b.g, '5*3 4+H 5*130');
  assert.ok(b.g.players[1].x < b.g.players[0].x, 'the back throw puts them behind him');
});

test('Awakening: it switches on once, the first time health is at or under 30%, stays on if he heals, and is off again next round', () => {
  const { world, g } = awkGame(1, { gap: 300, hp: 0.5 });
  const a = g.players[0];
  let cues = 0;
  const tick = (n) => { for (let i = 0; i < n; i++) { step(g, [0, 0], world); cues += g.cues.filter((c) => c.type === 'awakening').length; } };
  tick(10);
  assert.equal(a.awake, 0, 'not at half health');
  a.health = Math.round(world.chars[0].stats.health * 0.3);
  tick(10);
  assert.equal(a.awake, 1, 'on at 30%');
  a.health = world.chars[0].stats.health;
  tick(60);
  assert.equal(a.awake, 1, 'stays on after healing');
  assert.equal(cues, 1, 'announced once');
  assert.equal(g.players[1].awake, 0, 'a player with no pick never awakens');
  assert.equal(createGame(world).players[0].awake, 0, 'a new round starts with it off');
  assert.equal(createGame(world).players[0].awk, 1, 'and the pick carried');
  const none = awkGame(-1, { hp: 0.1 });
  runKeys(none.world, none.g, '5*10');
  assert.equal(none.g.players[0].awake, 0, 'no pick, no Awakening');
});

test('Iron Grip: every Ground Wire can be followed up while it is on (not L when it is off), the grabs reach further, the throw kicks further', () => {
  const c = loadChar(PATH);
  for (const k of ['L', 'M', 'H']) {
    assert.equal(c.states['groundWire' + k + '_aw1'].move.reach, Math.round((c.states['groundWire' + k].move.reach / 100) * 1.35) * 100, k);
    assert.equal(c.states['skyhook' + k + '_aw1'].move.reach, Math.round((c.states['skyhook' + k].move.reach / 100) * 1.35) * 100, k);
    assert.equal(c.states['groundWire' + k + '_aw1'].move.startup, c.states['groundWire' + k].move.startup, 'start-up unchanged ' + k);
  }
  const follow = (awk, k) => {
    const { world, g } = awkGame(awk, { gap: 100 });
    const [a, d] = g.players; let best = -1, grabbed = false;
    runKeys(world, g, '5*3 6 2 3+' + k + ' 5*150', undefined, () => {
      if (d.state === 'grabbed') grabbed = true;
      if (grabbed && a.state === 'idle' && d.stun > 0 && world.chars[1].states[d.state].stance !== 'air' && d.state === 'hitStand') best = Math.max(best, d.stun);
    });
    assert.ok(grabbed, 'the grab landed ' + k);
    return best;
  };
  for (const k of ['L', 'M', 'H']) assert.ok(follow(1, k) >= 38, k + ': free with about 40 frames of their stun left: ' + follow(1, k));
  assert.equal(follow(-1, 'L'), -1, 'off: Ground Wire L throws them away');
  // the throw's kick
  const far = (awk) => { const { world, g } = awkGame(awk, { gap: 70 }); runKeys(world, g, '5*3 6+H 5*130'); return (g.players[1].x - g.players[0].x) / 100; };
  assert.ok(far(1) > far(-1) * 1.15, 'kicked further: ' + far(1) + ' vs ' + far(-1));
});

test('Overclock: a third rod, a rod outlasts one beating, and the blast and shocks are half again as big', () => {
  const c = loadChar(PATH), P = c.projectiles;
  assert.equal(P.rodBlastBig.hitbox[0][2], P.rodBlast.hitbox[0][2] * 1.5);
  assert.equal(P.rodBlastBig.hitbox[0][3], P.rodBlast.hitbox[0][3] * 1.5);
  assert.equal(P.rodShockBig.hitbox[0][2], P.rodShock.hitbox[0][2] * 1.5);
  const rods = (g) => g.projectiles.filter((q) => q.kind === 'rod' && !q.end).length;
  for (const [awk, n] of [[-1, 2], [0, 3]]) {
    const { world, g } = awkGame(awk, { gap: 500 });
    g.players[0].rite = 3;
    runKeys(world, g, '5*3 5+R 5*60 5+R 5*60 5+R 5*60');
    assert.equal(rods(g), n, 'rods out with pick ' + awk);
  }
  // Avner hits him twice (two separate combos): the rod is there after the first, gone after the second.
  const after = (awk) => {
    const { world, g } = awkGame(awk, { gap: 110 });
    const out = [];
    runKeys(world, g, '5*3 5+R 5*250', (gm, f) => (f === 70 || f === 170 ? RAW_.L : 0), (gm, f) => { if (f === 140 || f === 245) out.push(rods(gm)); });
    return out;
  };
  assert.deepEqual(after(-1), [0, 0], 'off: the first hit takes the rod');
  assert.deepEqual(after(0), [1, 0], 'on: it survives one');
});

test('Live Guard: blocked hits fill it, a hit halves it, full it stuns the next attacker and empties, a throw goes through', () => {
  const { world, g } = awkGame(2, { gap: 110 });
  const [a, d] = g.players;
  const seen = []; let stunned = 0, discharged = 0;
  // He holds back; Avner swings 5H every 60 frames.
  // He holds back; Avner walks in and swings 5H every 70 frames.
  runKeys(world, g, '4*520', (gm, f) => (f % 70 === 5 ? RAW_.H : f % 70 > 45 ? 1 : 0), (gm) => {
    for (const c of gm.cues) { if (c.type === 'block') seen.push(a.vars.liveGuard); if (c.type === 'guardDischarge') { discharged++; stunned = d.stun; } }
  });
  assert.deepEqual(seen.slice(0, 5), [24, 48, 72, 96, 100], 'a heavy adds 24, capped at 100');
  assert.equal(discharged, 1, 'the sixth block set it off');
  assert.equal(stunned, 40, 'the attacker is stunned 40 frames');
  assert.equal(seen[5], 0, 'and it is empty again');
  // a hit takes half
  const h = awkGame(2, { gap: 110 });
  h.g.players[0].awake = 1; h.g.players[0].vars.liveGuard = 80;
  runKeys(h.world, h.g, '5*60', (gm, f) => (f === 5 ? RAW_.L : 0));
  assert.equal(h.g.players[0].vars.liveGuard, 40);
  // lights and mediums add less
  const c = loadChar(PATH).awakenings[2].guard.gain;
  assert.deepEqual([c.L, c.M, c.H, c.special], [10, 16, 24, 24]);
  // a throw ignores a full charge
  const t = awkGame(2, { gap: 60 });
  t.g.players[0].awake = 1; t.g.players[0].vars.liveGuard = 100;
  let thrown = false;
  runKeys(t.world, t.g, '4*60', (gm, f) => (f === 5 ? RAW_.H | 2 : 0), (gm) => { if (gm.players[0].state === 'thrown') thrown = true; });
  assert.ok(thrown, 'thrown through a full Live Guard');
  assert.equal(t.g.players[0].vars.liveGuard > 0, true, 'and the charge was not spent on it');
});

test('Awakening art: the aura sheets, the throw and Live Guard sheets exist and every awakened move is drawn like its move', () => {
  const c = loadChar(PATH), sys = loadJSON('data/system/awakening.json');
  for (const k of ['ignite', 'loop']) {
    assert.ok(fs.existsSync('data/effects/' + sys.aura[k].sprite.image), k);
    assert.equal(sys.aura[k].holds.length, sys.aura[k].sprite.count, k);
  }
  for (const n of ['throw-attempt', 'throw-a', 'throw-b', 'guard-discharge', 'guard-spark-arc', 'guard-spark-crawl', 'guard-spark-knot']) assert.ok(fs.existsSync(DIR + 'sheets/' + n + '.png'), n);
  for (const A of c.awakenings) for (const [from, to] of Object.entries(A.swap)) assert.equal(c.sheets[to]?.image, c.sheets[from]?.image, to);
  assert.equal(c.awakenings.length, 3);
});

test('Augustus: each Awakening card has a demonstration that shows its change and loops (Jay, Dec 30)', () => {
  const run = (k) => {
    const world = loadWorld(PATH, PATH);
    const d = createAwakeningDemo({ world, def: world.chars[0], k });
    const seen = { rods: 0, hits: 0, cues: new Set(), foe: new Set(), awake: 0, frames: 0 };
    for (; seen.frames < 900 && d.loops < 1; seen.frames++) {
      d.step();
      const g = d.game;
      if (d.loops) break; // a fresh go has begun
      seen.rods = Math.max(seen.rods, g.projectiles.filter((p) => p.kind === 'rod').length);
      seen.hits = Math.max(seen.hits, g.players[1].combo?.hits ?? 0);
      seen.awake = Math.max(seen.awake, g.players[0].awake);
      seen.foe.add(g.players[1].state);
      for (const c of g.cues) seen.cues.add(c.type);
    }
    assert.equal(d.loops, 1, 'the demonstration comes round again');
    assert.equal(seen.awake, 1, 'the Awakening is on in it');
    assert.ok(seen.cues.has('awakening'), 'the aura lights at the start');
    return seen;
  };
  const c = loadChar(PATH);
  assert.deepEqual(c.awakenings.map((A) => A.id), ['overclock', 'ironGrip', 'liveGuard']);
  for (const A of c.awakenings) {
    assert.ok(A.demo?.steps?.length, A.id + ' has a demonstration');
    for (const s of A.demo.steps) for (const id of [typeof s === 'string' ? s : s.move, s.foe].filter(Boolean)) assert.ok(c.states[id], A.id + ': ' + id);
    assert.ok(A.text.length <= 100, A.id + ': the explanation fits the card');
  }
  assert.equal(run(0).rods, 3, 'Overclock: three rods stand at once');
  const grip = run(1);
  assert.ok(grip.foe.has('grabbed') && grip.foe.has('hitStand'), 'Iron Grip: grabbed, then set down standing');
  assert.ok(grip.hits >= 5, 'Iron Grip: the follow-up combos (' + grip.hits + ' hits)');
  assert.ok(run(2).cues.has('guardDischarge'), 'Live Guard: the full charge goes off on a blocked strike');
});

// ---------- Lights chain into lights, three times (Jay, Dec 31) ----------

test('Augustus: a light chains into itself and the other light, three times in a string, on hit and on block', async () => {
  const { RAW } = await import('../src/core/input.js');
  const file = loadJSON('data/characters/augustus/augustus.toska.json');
  assert.deepEqual(file.chainUses, { L: 3 }, 'his own limit; the game\'s is two');
  // Not in the chain table: a window of their own that opens 6 frames after the light touches, so they don't machine-gun
  // (Jay: "maybe not that fast"), and the light keeps its full hitstun when repeated so the three still combo.
  for (const [id, hit] of [['5L', 4], ['2L', 5]]) {
    const m = file.moves.find((x) => x.id === id);
    assert.deepEqual(m.cancels.map((w) => [w.from, w.into, w.on]), [[hit + 6, ['5L', '2L'], ['hit', 'block']]], `${id}'s light window`);
    assert.equal(m.repeatHitstun, 10000);
    assert.ok(!file.gatlings[id].includes('5L') && !file.gatlings[id].includes('2L'));
  }
  /** Press light (standing or crouching) five times, each right after the one before touches. */
  const mash = (low, guard) => {
    const W = loadWorld('data/characters/augustus/augustus.toska.json', 'data/characters/avner/avner.toska.json');
    const g = createGame(W), [a, d] = g.players;
    a.x = -3000; d.x = 3000; d.holdGround = 1;
    let touched = 0, best = 0, first = -1, second = -1;
    for (let f = 0; f < 60; f++) {
      step(g, [f >= 6 && f % 2 === 0 ? RAW.L | low : low, guard], W); // mashing
      if (g.cues.some((c) => (c.type === 'hit' || c.type === 'block') && c.p === 0)) { touched++; if (first < 0) first = f; else if (second < 0) second = f; }
      best = Math.max(best, d.combo?.hits ?? 0);
    }
    assert.ok(second - first >= 18, `mashed lights land ${second - first} frames apart (8 of them the hit pause): not a machine gun`);
    return { touched, best };
  };
  assert.deepEqual(mash(0, 0), { touched: 3, best: 3 }, '5L three times is a three-hit combo; a fourth does not come out');
  assert.deepEqual(mash(RAW.DOWN, 0), { touched: 3, best: 3 }, '2L the same');
  assert.equal(mash(0, RAW.RIGHT).touched, 3, 'three blocked 5Ls');
  assert.equal(mash(RAW.DOWN, RAW.RIGHT | RAW.DOWN).touched, 3, 'three blocked 2Ls');
  // Everyone else keeps the game's limit of two.
  assert.equal(loadChar('data/characters/neta/neta.toska.json').chainUses, null);
});

test('Augustus: his yellow impact sparks sit on top of his strikes\' hits, at the brief\'s sizes and timing (Jay, Dec 31)', () => {
  const file = loadJSON(`${DIR}augustus.toska.json`), B = loadJSON(`${DIR}raw/hit_fx/augustus_hit_fx.json`);
  const HP = file.art.hitPulse;
  assert.ok(!HP.only && !HP.other, 'on top of what he has: the usual sparks and his lightning stay, and only the listed strikes get it');
  for (const [k, name] of [['light', 'hitSparkLight'], ['medium', 'hitSparkMedium'], ['heavy', 'hitSparkHeavy']]) {
    const fx = file.effects[name], b = B.effects[k];
    assert.ok(fs.existsSync(new URL(`../${DIR}${fx.sprite.image}`, import.meta.url)), fx.sprite.image);
    assert.equal(fx.sprite.count, b.frames);
    assert.deepEqual(fx.holds, Array(b.frames).fill(b.ticks_per_frame), 'two ticks a drawing');
    assert.equal(fx.sprite.additive, true);
    assert.equal(fx.faces, 1, 'fans out the way the attack travels, whichever way he faces (Jay, Dec 31, second word: reversed again)');
    assert.equal(file.art.opacity[name], 0.7, 'Jay, Dec 31: lowered from full strength');
  }
  // Light, medium and heavy strikes each get their own size; throws, rods and shocks get none.
  const size = (id) => HP.moves[id]?.replace('hitSpark', '');
  assert.deepEqual(['5L', '2L', 'j.L'].map(size), ['Light', 'Light', 'Light']);
  assert.deepEqual(['5M', '2M', 'j.M', '5S'].map(size), Array(4).fill('Medium')); // 5S: the medium one (Jay, Dec 31)
  assert.deepEqual(['5H', '2H', 'j.H', 'j.S'].map(size), Array(4).fill('Heavy'));
  for (const id of Object.keys(HP.moves)) assert.ok(file.moves.some((m) => m.id === id), id);
  // Turned to the way each blow travels (Jay, Dec 31): the rising knee sprays down and back, the two-hand smash up
  // and back, the upward elbow straight down. Only moves that get a spark carry an angle.
  assert.ok(HP.angles['j.L'] > 0 && HP.angles['j.L'] < 90, 'j.L: a rising blow');
  assert.ok(HP.angles['j.M'] < 0 && HP.angles['j.M'] > -90, 'j.M: a falling blow');
  assert.equal(HP.angles['2H'], 90, '2H: straight up');
  for (const id of Object.keys(HP.angles)) assert.ok(HP.moves[id], id);
  assert.ok(file.effects.hitSparkHeavy.sprite.scale < file.effects.hitSparkLight.sprite.scale, 'the heavy one is drawn smaller than cut (Jay: "too much")');
  for (const id of ['6H', '4H', 'groundWireThrow', 'skyhookThrow', 'rodShock', 'rodBlast', 'rodFly']) assert.equal(HP.moves[id], undefined);
});

// ---- Jan 1 (Jay: "added full circuit"): the level 1 super, raw/full_circuit (briefs there) ----
import { cutinFrame } from '../src/render/cutin.js';
const FC = DIR + 'raw/full_circuit/';
/** Augustus at x with a bar of Devotion and rods standing at the given places ([x, overclocked]); Avner `gap` px in front. */
const circuit = (keys, { x = -300, gap = 100, rods = [], bars = 1, p2 = () => 0 } = {}) => {
  const world = loadWorld(PATH, 'data/characters/avner/avner.toska.json'), g = createGame(world);
  world.battle.maxGapUnits = 0;
  const full = loadJSON(PATH).projectiles.rod.charge.full;
  g.players[0].x = x * 100; g.players[1].x = (x + gap) * 100; g.players[0].meter = bars * 10000;
  for (const [r, over] of rods) g.projectiles.push({ owner: 0, kind: 'rod', x: r * 100, y: 0, facing: 1, age: 30, vx: 0, vy: 0, hit: 0, ...(over ? { chg: full } : {}) });
  const ins = script(keys), ev = [], mine = new Set(), theirs = new Set(), hp0 = g.players[1].health;
  let flashAt = -1, flash = 0, spans = [];
  for (let f = 0; f < ins.length; f++) {
    step(g, [ins[f], p2(g, f)], world);
    mine.add(g.players[0].state); theirs.add(g.players[1].state);
    for (const c of g.cues) {
      if (c.type === 'superflash') { flashAt = g.players[0].frame; flash = c.frames; }
      if (['hit', 'block', 'spawn', 'projectileEnd', 'fire'].includes(c.type)) ev.push(c.type + ':' + (c.move ?? c.name ?? c.count ?? '') + (c.why ? ':' + c.why : ''));
    }
    for (const q of g.projectiles) if (q.kind === 'circuitSurge' && q.age === 0) spans.push([q.x / 100, q.facing, q.span / 100]);
  }
  return { g, world, ev, mine, theirs, flashAt, flash, spans, dmg: hp0 - g.players[1].health, meter: g.players[0].meter, rodsLeft: g.projectiles.filter((q) => q.kind === 'rod').length };
};
const SUPER = '5*5 2 3 6 2 3 6+S 5*260';

test('Full Circuit: the brief\'s 34 drawings on the brief\'s holds, the freeze on drawing 5, the hit on drawing 9, one bar', () => {
  const c = loadChar(PATH), b = loadJSON(FC + 'motion/super_full_circuit/super_full_circuit.json'), file = loadJSON(PATH);
  const frames = c.states.fullCircuit.frames;
  assert.equal(frames.length, b.total_ticks);
  assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)));
  const firstHit = frames.findIndex((f) => f.hit?.length);
  assert.equal(firstHit, b.startup_ticks, 'the fists hit on the slam tick');
  assert.equal(frames[firstHit].sprite.index, b.hit_frame - 1);
  for (let i = 0; i <= firstHit; i++) assert.ok(frames[i].invStrike && frames[i].invThrow, 'invincible through the slam, frame ' + i);
  const move = file.moves.find((m) => m.id === 'fullCircuit'), flash = move.timeline.find((e) => e.superFlash);
  assert.equal(frames[flash.at].sprite.index, 4, 'the freeze holds the raised pose');
  assert.equal(move.kind, 'super'); assert.equal(move.level, 1);
  const none = circuit(SUPER, { bars: 0 }), one = circuit(SUPER, { gap: 700 }); // (out of reach: a hit would pay Devotion back)
  assert.ok(!none.mine.has('fullCircuit'), 'no bar, no super');
  assert.ok(one.mine.has('fullCircuit')); assert.equal(one.meter, 0, 'it costs the bar');
  assert.equal(one.flashAt, flash.at);
  // the film: its freeze is the short cut's length at 60 a second plus the two white flashes, and the file is there
  const cut = loadJSON(FC + 'cinematic/full_circuit_cinematic.json'), C = file.art.cutins.fullCircuit;
  assert.equal(one.flash, Math.round(cut.cuts.short.frames.length / cut.frames_per_second * 60) + 2 * C.flash);
  assert.ok(fs.existsSync(DIR + 'cinematic/' + C.video));
  // every effect sheet holds the brief's cells, two frames each
  const fx = loadJSON(FC + 'effects/full_circuit_fx.json').effects, cells = (n) => Object.values(fx[n].segments).reduce((s, g) => s + g.frames, 0);
  assert.equal(file.effects.circuitFist.sprite.count, cells('fist_burst')); assert.deepEqual(file.effects.circuitFist.holds, Array(cells('fist_burst')).fill(2));
  assert.equal(file.projectiles.circuitColumn.sprite.count, cells('rod_column')); assert.equal(file.projectiles.circuitColumn.lifetime, 2 * cells('rod_column'));
  assert.equal(file.projectiles.circuitSurge.sprite.count, cells('floor_surge')); assert.equal(file.projectiles.circuitSurge.lifetime, 2 * cells('floor_surge'));
  const G = (190 / 700) * (0.55 / 0.5);
  assert.ok(Math.abs(file.effects.circuitFist.at[0] - b.fists_on_ground.centre.x * G) <= 1, 'the burst sits between his fists');
});

test('Full Circuit: with no rod out it is one burst round his fists: a hard knockdown up close, nothing far away, and it can be guarded', () => {
  const near = circuit(SUPER, { gap: 100 });
  assert.deepEqual(near.ev.filter((e) => /^(hit|block)/.test(e)), ['hit:fullCircuit']);
  assert.equal(near.dmg, 1500);
  assert.ok(near.theirs.has('knockdown'), [...near.theirs].join(' '));
  const far = circuit(SUPER, { gap: 400 });
  assert.equal(far.dmg, 0); assert.ok(!far.ev.some((e) => e.startsWith('spawn')), 'nothing is made without a rod');
  const held = circuit(SUPER, { gap: 100, p2: () => 2 }); // Avner holds away from him
  assert.deepEqual(held.ev.filter((e) => /^(hit|block)/.test(e)), ['block:fullCircuit']);
});

test('Full Circuit: a bolt runs from his fists to every rod on the slam, then each rod fires a column and is used up', () => {
  const r = circuit(SUPER, { gap: 400, rods: [[100, 0]] }); // he is at -300, Avner at 100, standing on the rod
  const at = r.g.players[0].x / 100 + 18; // between his fists (he stands where the motion's forward steps left him)
  assert.deepEqual(r.spans, [[at, 1, 100 - at]], 'one bolt, from between his fists to the rod');
  assert.ok(r.ev.includes('projectileEnd:rod:recall') && r.ev.includes('spawn:circuitColumn') && r.ev.includes('fire:1'), r.ev.join(' '));
  assert.deepEqual(r.ev.filter((e) => e.startsWith('hit')), ['hit:circuitColumn']);
  assert.equal(r.dmg, 1500); assert.equal(r.rodsLeft, 0);
  assert.ok(r.theirs.has('knockdown'));
  const behind = circuit(SUPER, { gap: 400, rods: [[-500, 0]] }); // a rod behind him: its bolt runs the other way
  assert.deepEqual(behind.spans, [[at, -1, at + 500]]);
  assert.equal(behind.dmg, 0);
});

test('Full Circuit: caught between two rods they take both columns and the line between them; an overclocked rod blows instead', () => {
  const two = circuit(SUPER, { gap: 400, rods: [[0, 0], [200, 0]] }); // Avner at 100, a rod 100 px to each side
  const hits = two.ev.filter((e) => e.startsWith('hit'));
  assert.ok(hits.includes('hit:circuitColumn') && two.ev.includes('spawn:rodLine') && two.ev.includes('fire:2'), two.ev.join(' '));
  assert.ok(two.dmg > 1500, 'more than one burst: ' + two.dmg);
  assert.equal(two.rodsLeft, 0);
  const hot = circuit(SUPER, { gap: 400, rods: [[100, 1]] });
  assert.ok(hot.ev.includes('projectileEnd:rod:hot') && hot.ev.includes('hit:rodBlast') && !hot.ev.includes('spawn:circuitColumn'), hot.ev.join(' '));
});

test('Full Circuit: the film covers the freeze: white in, the film with its name, white out (drawing only)', () => {
  const C = { flash: 3 }, T = 139;
  assert.deepEqual(cutinFrame(0, T, C), { white: 1, film: false, time: 0, title: 0 });
  const mid = cutinFrame(60, T, C);
  assert.ok(mid.film && mid.white === 0 && mid.title === 1); assert.equal(mid.time, 57 / 60);
  assert.equal(cutinFrame(T - 1, T, C).white, 1); assert.equal(cutinFrame(T - 3, T, C).white, 1);
  assert.ok(cutinFrame(T - 4, T, C).white === 0 && cutinFrame(T - 4, T, C).film);
  assert.deepEqual(cutinFrame(T, T, C), { white: 0, film: false, time: 0, title: 0 });
});

// Jay, Jan 1: his 2H charges, like Avner's 5H. Still holding H on the last wind-up frame branches (branchIf) into 2HHold
// (he stays coiled) and then 2HC: the same rising fist from its hit drawing on, harder, sending them higher in a tumble.
test('Augustus 2H: a tap is the plain 2H; H held through the wind-up is the charged one, which sends them up in the backflip tumble; 5H does not charge', () => {
  const A = loadChar(PATH), W = loadWorld(A, loadChar(AVNER));
  const play = (keys) => {
    const g = createGame(W); g.players[0].x = -3700; g.players[1].x = 3700;
    const ins = script(keys), states = [], cues = [], victim = []; let top = 0;
    for (let f = 0; f < ins.length; f++) { step(g, [ins[f], 0], W); states.push(g.players[0].state); victim.push(g.players[1].state); top = Math.max(top, g.players[1].y); for (const c of g.cues) cues.push(c); }
    return { states, cues, victim, top, air: victim.filter((s) => s !== 'idle' && !s.startsWith('knockdown') && s !== 'wakeup').length };
  };
  const tap = play('2*16 2+H 2 5*100');
  assert.ok(!tap.states.includes('2HHold') && !tap.states.includes('2HC'), 'a tap never charges');
  assert.equal(tap.cues.filter((c) => c.type === 'hit' && c.move === '2H').length, 1);
  const held = play('2*16 2+H*16 5*110');
  const start = held.states.indexOf('2H'), at = A.states['2H'].move.startup - 2;
  assert.equal(held.states.indexOf('2HHold') - start, at, 'branches on the last wind-up frame');
  assert.equal(held.states.indexOf('2HC') - held.states.indexOf('2HHold'), A.states['2HHold'].frames.length, 'then the charged fist');
  assert.equal(held.cues.filter((c) => c.type === 'hit' && c.move === '2H').length, 0, 'the plain one never comes out');
  assert.equal(held.cues.filter((c) => c.type === 'hit' && c.move === '2HC').length, 1);
  assert.ok(held.victim.includes('hitBackflip'), 'they go up in the backflip tumble: ' + [...new Set(held.victim)].join(','));
  assert.ok(!tap.victim.includes('hitBackflip'), 'the plain 2H keeps its tumble');
  assert.ok(held.top > tap.top, 'sent higher than the plain 2H');
  assert.ok(held.air > tap.air, 'and in the air longer: floatier');
  const C = A.states['2HC'].move, H = A.states['2H'].move;
  assert.ok(C.damage > H.damage);
  assert.deepEqual([C.active, C.recovery, C.guard], [H.active, H.recovery, H.guard], 'the fist itself is 2H from its hit drawing on');
  assert.equal(A.states['2HC'].frames[0].sprite.index, A.states['2H'].frames[H.startup - 1].sprite.index, 'it opens on the hit drawing');
  assert.equal(A.states['2HHold'].frames[0].sprite.index, A.states['2H'].frames[at].sprite.index, 'the hold shows the coiled drawing');
  assert.ok(A.states['2HC'].cancels.some((w) => w.hit && [...w.into].includes('#jump')), 'up on hit still follows');
  const early = play('2*16 2+H*5 5*100');
  assert.ok(!early.states.includes('2HHold'), 'let go early: the plain 2H');
  assert.equal((A.states['5H'].branchIf ?? []).length, 0, '5H is as it was');
  assert.ok(!A.states['5HC'] && !A.states['5HHold']);
});

// Jay, Jan 1 (raw/Backflip_Tumble_and_6M_Brief.md): the forward knee, and drawings for the two new hit states.
test('Augustus 6M: the forward knee on the brief\'s holds and hit drawing, steps in, chains from lights and into heavies; he and Neta have drawings for the backflip tumble and the air spin', () => {
  const file = loadJSON(PATH), A = loadChar(PATH), W = loadWorld(A, loadChar(AVNER));
  const j = brief('6M'), m = file.moves.find((x) => x.id === '6M');
  assert.deepEqual(m.sprite.holds, j.frames.map((f) => f.hold_ticks));
  assert.equal(m.startup - 1, j.startup_ticks, 'hits on tick 13');
  assert.equal(m.startup - 1 + m.active + m.recovery, j.total_ticks);
  assert.equal(A.states['6M'].frames[m.startup - 1].sprite.index, j.hit_frame - 1, 'the hit drawing on the first active frame');
  assert.ok(file.moves.findIndex((x) => x.id === '6M') < file.moves.findIndex((x) => x.id === '5M'), 'listed before 5M so forward + M is the knee');
  const g = createGame(W); g.players[0].x = -5000; g.players[1].x = 5000;
  const seen = []; let moved = 0; const x0 = g.players[0].x;
  for (const raw of script('5*4 6+M 6 5*60')) { step(g, [raw, 0], W); for (const c of g.cues) if (c.type === 'hit') seen.push(c.move); if (g.players[0].state === '6M') moved = g.players[0].x - x0; }
  assert.deepEqual(seen, ['6M'], 'it hits from 100 px');
  assert.ok(moved >= 3000 && moved <= 4200, 'about 36 px forward (the brief\'s 120 canvas px): ' + moved / 100);
  const g2 = createGame(W); g2.players[0].x = -4000; g2.players[1].x = 4000; let best = 0; const hits = [];
  for (const raw of script('5*4 5+L 5*6 6+M 6*8 5*12 5+H 5*70')) { step(g2, [raw, 0], W); best = Math.max(best, g2.players[1].combo?.hits ?? 0); for (const c of g2.cues) if (c.type === 'hit') hits.push(c.move); }
  // (forward is held through the jab's hit pause: the buffered press reads the direction when it comes out)
  assert.ok(best >= 2 && hits[0] === '5L' && hits[1] === '6M', '5L > 6M combos: ' + hits.join(' '));
  for (const [id, F] of [['augustus', file], ['neta', loadJSON('data/characters/neta/neta.toska.json')]]) {
    for (const [k, st, folder] of [['backflip', 'hitBackflip', 'backflip'], ['airSpin', 'hitAirSpin', 'air_spin']]) {
      const H = F.art.hit[k];
      assert.deepEqual(H.states, [st]);
      for (const [part, n] of [['start', folder + '_enter'], ['loop', folder + '_loop']]) {
        const b = loadJSON(`data/characters/${id}/raw/${n}/${n}.json`);
        assert.deepEqual(H[part].holds, b.frames.map((f) => f.hold_ticks), id + ' ' + n + ': the brief\'s holds');
        assert.equal(H[part].sprite.count, b.frames.length);
        assert.ok(fs.existsSync(`data/characters/${id}/${H[part].sprite.image}`), H[part].sprite.image);
        if (id === 'augustus') assert.ok(fs.existsSync(DIR + H[part].sprite.image.replace('.png', '-crimson.png')), 'the crimson sheet too');
      }
      assert.ok(F.moves.some((x) => x.id === st), id + ' has a ' + st + ' entry for the editor');
    }
  }
});
