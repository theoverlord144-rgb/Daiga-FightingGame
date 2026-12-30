// Neta (owner, Dec 24; data/characters/neta/raw/first-set/Neta_Brief.md): idle, 5L, 5M, 5H, 4H and the stance on 5R; later the same day the
// stance's L / M / H and 214 (raw/stance-attacks/Neta_Brief.md) and the lightning on his Daiga (raw/hit-effects/BRIEF.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { enterState } from '../src/core/fighter.js';
import { overSheet } from '../src/render/over-sheet.js';
import { recolorRegions } from '../src/render/palette.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';

const DIR = 'data/characters/neta/';
const PATH = DIR + 'neta.toska.json';
const AVNER = 'data/characters/avner/avner.toska.json';
const brief = (n) => loadJSON(`${DIR}raw/first-set/${n}/${n}.json`);

test('Neta: every animation plays the brief drawings for the brief holds', () => {
  const c = loadChar(PATH);
  for (const [state, name] of [['idle', 'idle'], ['5L', '5L'], ['5M', '5M'], ['5H', '5H'], ['backHeavy', '4H'], ['stanceEnter', 'stance_enter'], ['stance', 'stance_idle']]) {
    const b = brief(name), frames = c.states[state].frames;
    assert.equal(frames.length, b.total_ticks, state);
    assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), state);
  }
});

test('Neta: each attack starts hitting on the brief hit drawing', () => {
  const c = loadChar(PATH);
  for (const [state, name] of [['5L', '5L'], ['5M', '5M'], ['5H', '5H'], ['backHeavy', '4H']]) {
    const b = brief(name), first = c.states[state].frames.findIndex((f) => f.hit.length);
    assert.equal(first, b.startup_ticks, state);
    assert.equal(c.states[state].frames[first].sprite.index, b.hit_frame - 1, state);
  }
});

const match = (gap) => {
  const world = loadWorld(PATH, AVNER), game = createGame(world), [p, o] = game.players;
  p.x = -gap * 50; o.x = gap * 50;
  const run = (s, s2 = '5') => { const b = script(s2)[0]; for (const raw of script(s)) step(game, [raw, b], world); };
  return { world, game, p, o, run };
};

test('Neta: all four attacks hit a standing fighter, 5L, 5M and 5H a crouching one, and 4H pops up', () => {
  // 4H from just outside his throw's reach: up close it is the back throw now (Dec 26), as for the rest of the cast.
  for (const [keys, state, gap] of [['5+L', '5L', 80], ['5+M', '5M', 80], ['5+H', '5H', 80], ['4+H', 'backHeavy', 120]]) for (const pose of ['5', '2']) {
    const { p, o, run } = match(gap), hp = o.health;
    run('5*20', pose); run(keys, pose);
    assert.equal(p.state, state);
    run('5*24', pose);
    assert.ok(o.health < hp, `${state} on ${pose}`);
    if (state === 'backHeavy' && pose === '5') assert.ok(o.y > 0, 'in the air');
  }
});

test('Neta: 5L > 5M > 5H > 4H is one combo', () => {
  const { game, p, o, world } = match(80);
  const seen = [];
  let most = 0;
  for (let i = 0; i < 160; i++) {
    const next = { idle: 'L', '5L': 'M', '5M': 'H', '5H': 'B' }[p.state];
    const press = next && (p.state === 'idle' ? !seen.length : p.contact) && i % 2 === 0;
    const raw = press ? script(next === 'B' ? '4+H' : '5+' + next)[0] : 0;
    step(game, [raw, 0], world);
    if (seen.at(-1) !== p.state) seen.push(p.state);
    most = Math.max(most, o.combo?.hits ?? 0);
  }
  assert.deepEqual(seen.filter((s) => s !== 'idle'), ['5L', '5M', '5H', 'backHeavy']);
  assert.equal(most, 4);
});

test('Neta: his lights chain into each other, twice each at most (Jay, Dec 25)', () => {
  const play = (keys, gap = 80) => {
    const { game, world, o } = match(gap), hits = [];
    let most = 0;
    for (const key of keys.split(' ')) { // each pressed once, as soon as the one before has hit
      const n = hits.length, press = script(key[0] + '+' + key[1])[0], hold = script(key[0])[0];
      for (let i = 0; i < 40 && hits.length === n; i++) {
        step(game, [i ? hold : press, 0], world);
        for (const q of game.cues) if (['hit', 'counter', 'witness'].includes(q.type)) hits.push(q.move);
        most = Math.max(most, o.combo?.hits ?? 0);
      }
    }
    return [hits.join(' '), most];
  };
  for (const keys of ['5L 5L', '2L 2L', '5L 2L', '2L 5L', '5L 5L 2L', '5L 2L 5M 5H', '2L 5L 5M 5H', '2L 5L 2M']) {
    assert.deepEqual(play(keys), [keys, keys.split(' ').length]);
  }
  for (const key of ['5L', '2L']) assert.equal(play(`${key} ${key} ${key}`)[1], 2, `a third ${key} never joins`);
  assert.ok(loadJSON(PATH).gatlings['j.L'].includes('j.L'));
});

test('Neta: 5R costs a Rite bar, loops the stance, and he cannot walk, jump or block in it', () => {
  const { p, o, run } = match(300);
  run('5*4 5+R');
  assert.equal(p.state, 'stanceEnter');
  assert.equal(p.rite, p.riteMax - 1);
  run('5*26');
  assert.equal(p.state, 'stance');
  const x = p.x;
  run('5*300');
  for (const keys of ['6*10', '8*3', '2*5', '5+S 5*3', '5+R 5*3']) { run(keys); assert.equal(p.state, 'stance', keys); }
  assert.equal(p.x, x);
  run('4');
  assert.equal(p.state, 'stanceExit', 'back lets go of it');
  run('5*10');
  assert.equal(p.state, 'idle');
  assert.equal(o.health, 10000);
});

test('Neta: a hit knocks him out of the stance, even holding back', () => {
  const { world, game, p, o, run } = match(120);
  run('5*4 5+R 5*30');
  assert.equal(p.state, 'stance');
  const hp = p.health;
  step(game, [0, script('5+L')[0]], world);
  for (let i = 0; i < 7; i++) step(game, [script('4')[0], 0], world);
  assert.ok(p.health < hp, 'no block while leaving it');
  assert.ok(o.contact);
});

const DAIGA = { '5L': 'daigaPoint', '5M': 'daigaUpSwipe', '5H': 'daigaDownSwipe', backHeavy: 'daigaSpike' };
test('Neta: his Daiga is part of the attack: it plays on every swing, is full-size by the hit, and the boxes reach along it', () => {
  const c = loadChar(PATH);
  for (const [id, name] of Object.entries(DAIGA)) {
    const fx = c.effects[name], frames = c.states[id].frames, first = frames.findIndex((f) => f.hit.length);
    const at = c.states[id].onEnter.findIndex((list) => JSON.stringify(list ?? null).includes(name));
    assert.ok(at > 0, `${id}: played by the move itself`);
    assert.equal(at + fx.holds[0] + fx.holds[1], first, `${id}: the full drawing is out by the hit, so the hit pause freezes on it`); // the renderer counts the frame it is played on as 1
    assert.ok(!fx.sprite.additive && !fx.onHit, id);
    const over = overSheet(fx); // the lightning: light, drawing for drawing, always the Daiga's own size and place
    assert.ok(over.additive && over.count === fx.sprite.count && over.scale === fx.sprite.scale, id);
    assert.deepEqual(overSheet({ ...fx, sprite: { ...fx.sprite, scale: 0.7, offset: [5, 6] } }).offset, [5, 6]);
    const { frameW, originX, scale } = fx.sprite, tip = fx.at[0] + (frameW - originX) * scale;
    const reach = Math.max(...frames[first].hit.map(([x, , w]) => (x + w) / 100));
    assert.ok(reach <= tip + 10 && reach > tip - 45, // (+10: the owner tunes these in the box editor; 4H ends 1 px past its drawing)
      `${id}: reach ${reach}, drawn to ${tip}`);
  }
});

test('Neta: each attack hits at the end of its Daiga, far past his hand', () => {
  for (const [keys, state, gap] of [['5+L', '5L', 215], ['5+M', '5M', 260], ['5+H', '5H', 200], ['4+H', 'backHeavy', 180]]) {
    const { p, o, run } = match(gap), hp = o.health;
    run('5*20'); run(keys);
    assert.equal(p.state, state);
    run('5*24');
    assert.ok(o.health < hp, `${state} from ${gap}`);
  }
});

// ---------- The stance's attacks, 214 with its Daiga, and the dark pulse of his hits ----------
const CRACKS = { L: 'stanceL', M: 'stanceM', H: 'stanceH' };
const crackBrief = (k) => loadJSON(`${DIR}raw/stance-attacks/stance_${k}/stance_${k}.json`);

const drawnAsBrief = (frames, b, id) => {
  assert.equal(frames.length, b.total_ticks, id);
  assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)), id);
};

test('Neta: the stance attacks play the brief drawings and hit on the brief hit drawing', () => {
  const c = loadChar(PATH);
  for (const [k, id] of Object.entries(CRACKS)) {
    const b = crackBrief(k), frames = c.states[id].frames, first = frames.findIndex((f) => f.hit.length);
    drawnAsBrief(frames, b, id);
    // The hits come with each move's Daiga, which starts on his hit drawing (raw/stance-attacks/stance_<k>/stance_<k>.json fx).
    {
      const { start_tick: from, hit_1, hit_2, hit } = b.fx, fx = { L: 'pullShot', M: 'risingShot', H: 'floorWave' }[k], live = frames.flatMap((f, i) => (f.hit.length ? [i] : [])), span = (at, n) => Array.from({ length: n }, (_, i) => from + at + i);
      assert.equal(from, b.startup_ticks);
      assert.equal(frames[from].sprite.index, b.hit_frame - 1, id);
      assert.ok(JSON.stringify(c.states[id].onEnter[from]).includes(fx));
      assert.deepEqual(c.effects[fx].holds, b.fx.cells.map((x) => x.hold_ticks));
      assert.deepEqual(live, (hit ? [hit] : [hit_1, hit_2]).flatMap((h) => span(h.tick_after_start, h.ticks)));
      assert.equal(live[0], first);
      if (hit && k === 'L') { const [x, y, w, h] = hit.box_offset_from_origin.map((v) => v * (190 / 700)), box = [x, -y - h, w, h]; frames[first].hit[0].forEach((v, i) => assert.ok(Math.abs(v / 100 - box[i]) <= 1, id + ' box')); }
    }
  }
});

const inStance = (gap) => { const m = match(gap); m.run('5*4 5+R 5*30'); assert.equal(m.p.state, 'stance'); return m; };

test('Neta: one attack per stance: L, M and H each end it, and none of them comes out standing', () => {
  for (const [k, id] of Object.entries(CRACKS)) for (const dir of ['5', '6', '2']) {
    const { p, run } = inStance(600), bars = p.rite;
    run(`${dir}+${k}`);
    assert.equal(p.state, id, dir + k);
    run(`5*${crackBrief(k).total_ticks}`);
    assert.equal(p.state, 'idle', `${id} ends the stance`); // owner, Dec 25: one stance move per entry
    run('5 5+' + k);
    assert.equal(p.state, '5' + k, 'the same button is his standing normal again');
    assert.ok(p.rite >= bars, 'the attacks are free');
  }
  const { p, run } = match(600);
  for (const k of 'LMH') { run('5*60'); run('5+' + k); assert.equal(p.state, '5' + k); }
});

test('Neta: where the stance attacks reach: L forward, M up, H low', () => {
  const land = (k, gap, hold = '5', air = false) => {
    const { o, run } = inStance(gap), hp = o.health;
    run('5+' + k, hold);
    if (air) { run('5*8'); o.state = 'jump'; o.frame = 0; o.y = 16000; o.vy = 0; run('5*16'); } else run('5*45', hold);
    return o.health < hp;
  };
  assert.ok(land('L', 60) && land('L', 320) && !land('L', 360));
  assert.ok(land('H', 110) && land('H', 390) && !land('H', 430) && land('H', 50), 'the wave reaches back to him'); // bigger than the brief's box by the owner's word
  assert.ok(land('H', 150, '6'), 'standing block'); // the opponent faces left: 6 is away
  assert.ok(!land('H', 150, '3'), 'crouching block');
  assert.ok(land('M', 125, '5', true) && land('M', 125) && !land('M', 220));
});

const SWIPE = loadJSON(`${DIR}raw/214/214.json`), PX = 190 / 700;
test('Neta: 214 plays the brief drawings, and its ball, bolt and spike come on the brief ticks at the brief places', () => {
  const c = loadChar(PATH), { ball, bolt, ground, strike_distance_from_origin: strike } = SWIPE.fx;
  assert.ok(Math.abs(c.projectiles.daigaGroundL.spawn[0] / 100 - strike.L * PX) <= 0.5, 'L where the brief puts it (M and H are further by his word)');
  for (const k of 'LMH') {
    const s = c.states['turningSwipe' + k], pr = c.projectiles['daigaGround' + k];
    // The brief's drawings and holds, the last eight a frame longer each: more recovery (Jay, Dec 25: "so he cant just spam it").
    drawnAsBrief(s.frames, { total_ticks: SWIPE.total_ticks + 8, frames: SWIPE.frames.map((f, i, a) => ({ ...f, hold_ticks: f.hold_ticks + (i >= a.length - 8 ? 1 : 0) })) }, k);
    assert.ok(s.frames.every((f) => !f.hit.length), 'the swipe itself does not hit');
    const at = (name) => s.onEnter.findIndex((list) => JSON.stringify(list ?? null).includes(name));
    assert.equal(at('daigaBall'), ball.start_tick);
    assert.equal(at('daigaBolt' + k), bolt.start_tick);
    assert.equal(at('daigaGround' + k), ground.start_tick);
    assert.equal(c.projectiles['daigaBolt' + k].lifetime, bolt.hold_ticks);
    assert.ok(c.projectiles['daigaBolt' + k].hitbox.length > 1, 'boxes down the bolt');
    assert.deepEqual(pr.anim.release, ground.cells.map((x) => x.hold_ticks));
    assert.equal(pr.lifetime, ground.cells.reduce((n, x) => n + x.hold_ticks, 0));
    assert.deepEqual(pr.phases[0].box, pr.hitbox, 'the boxes the editor shows are the ones that hit');
    assert.equal(pr.phases[0].from + ground.start_tick, ground.spike_active_from_tick);
    assert.equal(pr.phases[0].to - pr.phases[0].from + 1, ground.spike_active_ticks);
  }
});

const swipe = (k, gap, { pose = '5', air = false } = {}) => { // what lands, in order, the longest combo, and the frames between him being free and the spike
  const { game, world, p, o } = match(gap), names = [], hold = script(pose)[0];
  let most = 0, free = -1, spike = -1, i = 0;
  for (const raw of script('5*20 2 1 4+' + k + ' 5*70')) {
    if (air && p.state === 'turningSwipe' + k && p.frame === 8) Object.assign(o, { state: 'jump', frame: 0, y: 9000, vy: 300 });
    step(game, [raw, hold], world);
    for (const q of game.cues) if (['hit', 'counter', 'witness'].includes(q.type)) { names.push(q.move.slice(5, -1)); if (q.move.startsWith('daigaGround')) spike = i; }
    if (free < 0 && i > 30 && p.state === 'idle') free = i;
    most = Math.max(most, o.combo?.hits ?? 0);
    i++;
  }
  return { names: names.join(' '), most, lead: spike - free };
};

test('Neta: 214: the bolt hits on its way down and holds them on the spot, so the spike combos (standing, crouching, in the air)', () => {
  for (const [k, gaps] of [['L', [40, 80, 130]], ['M', [40, 120, 200]], ['H', [40, 150, 270]]]) for (const gap of gaps) for (const how of [{}, { pose: '2' }, { air: true }]) {
    const r = swipe(k, gap, how);
    assert.equal(r.names, 'Bolt Ground', `${k} from ${gap} ${JSON.stringify(how)}`);
    assert.equal(r.most, 2);
    assert.equal(r.lead, -6, 'he is free six frames after the spike hits'); // was two before it, until Jay asked for more recovery
  }
});

test('Neta: 214 cannot be spammed: only 3 frames ahead when it is blocked (Jay: the longer recovery was far too much), two in a combo and never a third (Jay, Dec 25)', () => {
  const free = (f) => ['idle', 'walkF', 'walkB', 'crouch'].includes(f.state);
  for (const [k, gap] of [['L', 100], ['M', 150], ['H', 220]]) {
    const { p, o, run } = match(gap);
    run('5*20 2 1 4+' + k);
    let mine = 0, theirs = 0, spike = false;
    for (let i = 1; i < 130; i++) {
      run('5', '6'); // blocking all along
      if (p.state === 'turningSwipeGuarded') spike = true;
      if (!spike) continue;
      if (!mine && free(p)) mine = i;
      if (!theirs && o.state !== 'blockStand') theirs = i;
    }
    assert.ok(spike && theirs > 0, 'the spike was blocked');
    assert.equal(theirs - mine, 3, `${k}: how much sooner he is free`);
  }
  let twos = 0;
  for (const [k, gap] of [['L', 100], ['M', 150], ['H', 220]]) for (let a = 0; a < 10; a++) for (const k3 of 'LMH') for (let b = 0; b < 8; b++) {
    const { p, o, run } = match(gap);
    let most = 0;
    const go = (keys) => { for (const raw of keys.split(' ')) { run(raw); most = Math.max(most, Object.entries(o.combo?.used ?? {}).reduce((n, [m, v]) => n + (m.startsWith('daigaGround') ? v : 0), 0)); } };
    const wait = (n) => Array(n).fill('5').join(' ');
    const back = () => { for (let i = 0; i < 80 && !free(p); i++) go('5'); };
    go(wait(20) + ' 2 1 4+' + k); go('5'); back(); if (a) go(wait(a));
    go('2 1 4+' + k); go('5'); back(); if (b) go(wait(b));
    go('2 1 4+' + k3); go(wait(60));
    if (most === 2) twos++;
    assert.ok(most <= 2, `${k} ${a} ${k3} ${b}: ${most} in one combo`);
  }
  assert.ok(twos > 0, 'a second one still links');
});

test('Neta: 214 reaches further with M, and further again with H', () => {
  assert.deepEqual(['L', 'M', 'H'].map((k) => [180, 280, 370, 430].filter((g) => swipe(k, g).names).length), [1, 2, 3]);
});

test('Neta: 214 cancels from a normal that hit, and a hit before the bolt lands stops the spike', () => {
  const a = match(80);
  a.run('5*20 5+H 5*21');
  assert.equal(a.p.state, '5H');
  a.run('2 1 4+H 5*14');
  assert.equal(a.p.state, 'turningSwipeH', 'cancelled from 5H on hit');
  const b = match(110);
  b.run('5*20 2 1 4+L');
  b.run('5', '5+L');
  b.run('5*30');
  assert.ok(b.p.health < 10000);
  assert.equal(b.game.projectiles.length, 0);
});

test('Neta: every hit of his has a dark pulse sized by strength, on the brief holds, drawn plain (never as light)', () => {
  const c = loadChar(PATH), b = loadJSON(`${DIR}raw/hit-pulse/neta_hitfx.json`).effects, HP = c.art.hitPulse;
  for (const [name, k] of [['hitPulseLight', 'light'], ['hitPulseMedium', 'medium'], ['hitPulseHeavy', 'heavy']]) {
    assert.deepEqual(c.effects[name].holds, b[k].cells.map((x) => x.hold_ticks));
    assert.equal(c.effects[name].sprite.count, b[k].cells.length);
    assert.ok(!c.effects[name].sprite.additive);
  }
  assert.equal(HP.only, true, 'no spark with it (owner)');
  const of = (id) => HP.moves[id] ?? HP.other;
  assert.deepEqual(['5L', 'stanceL', '5M', 'stanceM', '5H', 'backHeavy', 'stanceH', 'daigaGroundL'].map(of),
    ['hitPulseLight', 'hitPulseLight', 'hitPulseMedium', 'hitPulseMedium', 'hitPulseHeavy', 'hitPulseHeavy', 'hitPulseHeavy', 'hitPulseHeavy']);
  for (const id of Object.keys(HP.moves)) assert.ok(c.states[id] || c.projectiles[id], id); // a move, or a projectile of his (the storm's rain)
});

test('Neta: 214 has its lightning on every part, and the stance its aura, from going in until he leaves, attacks included', () => {
  const c = loadChar(PATH);
  for (const [n, e] of [['ball', c.effects.daigaBall], ...[...'LMH'].flatMap((k) => ['daigaBolt', 'daigaGround'].map((n) => [n + k, c.projectiles[n + k]]))]) {
    const over = overSheet(e);
    assert.ok(over.additive && over.count === e.sprite.count, n);
    assert.equal(over.scale, e.sprite.scale, n);
    assert.equal(over.angle, e.sprite.angle, n);
  }
  const A = c.art.aura, b = loadJSON(`${DIR}raw/stance-aura/stance_fx.json`);
  for (const s of ['stanceEnter', 'stance', ...Object.values(CRACKS)]) assert.ok(A.states.includes(s) && c.states[s], s);
  assert.ok(!A.states.includes('stanceExit') && !A.states.includes('idle'));
  assert.equal(A.fadeIn, c.states.stanceEnter.frames.length);
  for (const [name, k] of [['auraCircle', 'circle'], ['auraCircleFront', 'circle_front'], ['auraBalls', 'balls']]) {
    assert.ok(A.layers.includes(name));
    assert.deepEqual(c.effects[name].holds, Array(b[k].cells.length).fill(b[k].hold_ticks));
    assert.ok(c.effects[name].loop && !c.effects[name].sprite.additive);
    assert.equal(!!c.effects[name].behind, b[k].layer === 'behind_body');
  }
});

test('Neta: every special cancels into the stance once its spike is set, hit or miss, for one bar, and the spike still comes', () => {
  const c = loadChar(PATH), specials = loadJSON(PATH).moves.filter((m) => m.kind === 'special' && /^\d+[LMH]$/.test(m.input ?? ''));
  assert.ok(specials.length >= 3);
  for (const m of specials) assert.ok(m.cancels?.some((w) => w.into.includes('stanceEnter')), m.id);
  for (const k of 'LMH') for (const gap of [100, 700]) {
    const { game, p, o, run } = match(gap), hp = o.health;
    run('5*20 2 1 4+' + k + ' 5*10 5+R 5*3');
    assert.equal(p.state, 'turningSwipe' + k, 'not before the spike is set');
    for (let i = 0; i < 40 && p.frame < 22; i++) run('5');
    const bars = p.rite;
    run('5+R');
    assert.equal(p.state, 'stanceEnter', k + gap);
    assert.equal(p.rite, bars - 1);
    assert.ok(game.projectiles.some((x) => x.kind === 'daigaGround' + k));
    run('5*30');
    assert.equal(p.state, 'stance');
    if (gap === 100) { assert.ok(o.health < hp); assert.equal((o.combo ?? o.lastCombo).hits, 2, 'bolt and spike'); }
  }
  assert.ok(c.states.stanceEnter);
});

// ---------- 236: the pool (raw/236/236.json) ----------
const POOL = loadJSON(`${DIR}raw/236/236.json`);
const pool = (game) => game.projectiles.filter((x) => x.kind === 'daigaPool');
const lay = (k, gap) => { const m = match(gap); m.run('5*20 2 3 6+' + k + ' 5*13'); assert.equal(m.p.state, 'laughingPool' + k); assert.equal(pool(m.game).length, 0); m.run('5*3'); assert.equal(pool(m.game).length, 1); return m; };

test('Neta: 236 plays the brief drawings and lays a pool near, mid or far by button, which burns 300 frames', () => {
  const c = loadChar(PATH);
  for (const k of 'LMH') {
    drawnAsBrief(c.states['laughingPool' + k].frames, POOL, k);
    const { game, p, o, run } = lay(k, 700);
    const far = (pool(game)[0].x - p.x) / 100, drawn = POOL.fx.pool_distance_from_origin[k] * PX;
    if (k === 'L') assert.ok(Math.abs(far - drawn) <= 0.5, k); else assert.ok(far > drawn + 20, k + ': further than the brief (owner)');
    run('5*290');
    assert.equal(pool(game).length, 1);
    run('5*20');
    assert.equal(pool(game).length, 0);
    assert.equal(o.health, 10000);
  }
  const a = c.projectiles.daigaPool.anim, h = (n) => POOL.fx[n].cells.map((x) => x.hold_ticks);
  assert.deepEqual([a.release, a.loop, a.wake], [h('form'), h('rest'), h('triggered')]);
  const W = c.projectiles.daigaPool.wake;
  assert.equal(W.delay, POOL.fx.triggered.spike_active_from_tick_after_trigger);
  assert.equal(W.active, POOL.fx.triggered.spike_active_ticks);
  assert.equal(W.delay + W.active + W.linger, a.wake.reduce((x, y) => x + y, 0));
});

test('Neta: a grounded opponent in the pool sets it off once and is launched toward him; one high over it does not', () => {
  const { game, p, o, run } = lay('M', 500);
  run('5*20');
  const at = pool(game)[0].x;
  Object.assign(o, { x: at, y: 20000, state: 'jump', frame: 0, vy: 0 });
  run('5*4');
  assert.ok(o.y > 0 && pool(game)[0].woke < 0, 'too high for the spike');
  Object.assign(o, { x: at + 1000, y: 0, state: 'idle', frame: 0, vx: 0, vy: 0 });
  let n = 0;
  const from = o.x;
  while (o.health === 10000 && n < 20) { run('5'); n++; }
  assert.ok(n >= 3 && n <= 5, 'spike out 3 frames after: ' + n);
  const hp = o.health;
  run('5*22');
  assert.ok(o.y > 0 && (o.x - from) * p.facing < 0, 'up and toward Neta');
  assert.equal(o.health, hp, 'one hit');
  run('5*20');
  assert.equal(pool(game).length, 0);
});

test('Neta: one pool at a time, it goes when he is hit, and it can be blocked', () => {
  const a = lay('L', 700), first = pool(a.game)[0].x;
  a.run('5*50 2 3 6+H 5*20');
  assert.equal(pool(a.game).length, 1);
  assert.ok(pool(a.game)[0].x > first);
  const b = lay('H', 700);
  b.run('5*40');
  b.o.x = b.p.x + 9000;
  b.run('5', '5+L');
  b.run('5*14');
  assert.ok(b.p.health < 10000);
  assert.equal(pool(b.game).length, 0);
  const d = lay('M', 500);
  d.run('5*20');
  d.o.x = pool(d.game)[0].x;
  d.run('5*8', '6');
  assert.equal(d.o.state, 'blockStand');
});

test('Neta: the pool catches opponents in the air: jumping in, air dashing over it, and juggled into it', () => {
  for (const [state, vx, vy, y, stun] of [['jump', 0, -300, 15000, 0], ['airdashF', -1100, 0, 6000, 0], ['hitAir', 0, -300, 15000, 60]]) {
    const { game, o, run } = lay('M', 600);
    run('5*20');
    Object.assign(o, { x: pool(game)[0].x + (state === 'airdashF' ? 9000 : 0), y, state, frame: 0, vx, vy });
    if (stun) o.stun = stun;
    let air = false;
    for (let i = 0; i < 45 && o.health === 10000; i++) { air = o.y > 0; run('5'); }
    assert.ok(o.health < 10000 && air, state + ' hit in the air');
    run('5*16');
    assert.ok(o.vy !== 0 && o.y > 0, state + ' launched');
  }
});

test('Neta: 236 extends combos: it catches them juggled by 4H or 214 as it opens, high enough for 5L or 5M after', () => {
  const route = (gap, first, wait, k, next, late) => { // the launcher, 236 a little later, then `next` `late` frames after he is free
    const { game, world, p, o } = match(gap), names = [];
    let most = 0;
    const st = (raw) => { step(game, [raw, 0], world); for (const q of game.cues) if (['hit', 'counter', 'witness'].includes(q.type)) names.push(q.move); most = Math.max(most, o.combo?.hits ?? 0); };
    const keys = (s) => { for (const raw of script(s)) st(raw); };
    keys('5*20 ' + first);
    for (let i = 0; i < 60 && !names.length; i++) st(0);
    keys((wait ? '5*' + wait + ' ' : '') + '2 3 6+' + k);
    for (let i = 0; i < 20 && p.state !== 'laughingPool' + k; i++) st(0); // (pressed in the hit pause, it comes out when that ends)
    assert.equal(p.state, 'laughingPool' + k);
    while (p.state !== 'idle') st(0);
    assert.equal(names.at(-1), 'daigaPool', first);
    assert.equal(most, names.length, 'all one combo');
    keys((late ? '5*' + late + ' ' : '') + next + ' 5*40');
    return most > names.length - 1 && names.at(-1) !== 'daigaPool';
  };
  for (const [gap, first, wait, k] of [[100, '4+H', 2, 'L'], [150, '4+H', 2, 'M'], [110, '2 1 4+L', 26, 'L'], [200, '2 1 4+M', 26, 'M'], [270, '2 1 4+H', 26, 'H']]) {
    for (const next of ['5+L', '5+M']) {
      const frames = Array.from({ length: 30 }, (_, i) => i).filter((late) => route(gap, first, wait, k, next, late)).length;
      assert.ok(frames >= 4, `${first} > 236${k} > ${next}: ${frames} frames to press it`);
    }
  }
});

test('Neta: stance M pops an airborne opponent up and slams them into a ground bounce, one combo', () => {
  const { game, world, o, run } = inStance(125);
  run('5+M 5*14');
  Object.assign(o, { state: 'jump', frame: 0, y: 16000, vy: 0 });
  let most = 0, bounced = false;
  for (let i = 0; i < 70; i++) { step(game, [0, 0], world); most = Math.max(most, o.combo?.hits ?? 0); bounced ||= game.cues.some((q) => q.type === 'groundbounce'); }
  assert.equal(most, 2);
  assert.ok(bounced);
});

test('Neta: his walks play every brief drawing, 5 frames each', () => {
  const c = loadChar(PATH);
  for (const [id, name] of [['walkF', 'walk_forward'], ['walkB', 'walk_back']]) {
    const b = loadJSON(`${DIR}raw/${name}/${name}.json`);
    drawnAsBrief(c.states[id].frames, b, id);
    assert.equal(c.states[id].frames.length, b.total_ticks);
  }
  const { p, run } = match(600), x = p.x;
  run('6*30');
  assert.ok(p.state === 'walkF' && p.x > x);
});

const BALL = loadJSON(`${DIR}raw/2R/2R.json`);
const kinds = (game) => game.projectiles.map((x) => x.kind).join();

test('Neta: 2R costs a Rite bar and lets go of a ball that rises, then darts at the opponent and pops on them', () => {
  const c = loadChar(PATH), P = c.projectiles, fx = BALL.fx, len = (l) => l.reduce((a, x) => a + x, 0), h = (n) => fx[n].cells.map((x) => x.hold_ticks);
  drawnAsBrief(c.states.daigaBall2R.frames, BALL, '2R');
  assert.equal(len(P.daigaOrb.anim.release), fx.behaviour.float_ticks + fx.behaviour.warning_ticks);
  assert.equal(P.daigaOrb.turnsInto.at, fx.behaviour.float_ticks + fx.behaviour.warning_ticks);
  assert.deepEqual([P.daigaDart.anim.loop, P.daigaPop.anim.release], [h('dart'), h('pop')]);
  for (const side of [1, -1]) { // in front of him, and behind him
    const { game, p, o, run } = match(300), bars = p.rite;
    run('5*4 2+R');
    assert.equal(p.state, 'daigaBall2R');
    assert.equal(p.rite, bars - 1);
    run('5*' + BALL.startup_ticks);
    assert.equal(kinds(game), 'daigaOrb');
    const orb = game.projectiles[0], y = orb.y;
    assert.ok(Math.abs((orb.x - p.x) / 100 - fx.spawn.offset_from_origin[0] * PX) <= 0.5);
    run('5*60');
    assert.equal(p.state, 'idle');
    assert.ok(orb.y > y + 3500 && o.health === 10000, 'rises, hurts nobody');
    o.x = p.x + side * 30000;
    run('5*26');
    assert.equal(kinds(game), 'daigaDart');
    assert.equal(Math.sign(game.projectiles[0].vx), side);
    for (let i = 0; i < 60 && kinds(game) === 'daigaDart'; i++) { assert.equal(o.health, 10000, 'the dart itself does not hit'); run('5'); }
    assert.equal(kinds(game), 'daigaPop');
    run('5*3');
    assert.ok(o.health < 10000);
  }
});

test('Neta: a dodged dart keeps its line and pops anyway, and the pop can be blocked', () => {
  const { game, o, run } = match(300);
  run('5*4 2+R 5*114');
  assert.equal(kinds(game), 'daigaDart');
  const { vx, vy } = game.projectiles[0];
  o.x += 30000;
  run('5*10');
  assert.deepEqual([game.projectiles[0].vx, game.projectiles[0].vy], [vx, vy], 'it does not follow');
  run('5*60');
  assert.ok(o.health === 10000 && !kinds(game).includes('daigaDart'));
  const b = match(120);
  b.run('5*4 2+R 5*108');
  for (let i = 0; i < 40 && b.o.state !== 'blockCrouch'; i++) b.run('5', '3'); // down-back: the opponent faces left
  assert.equal(b.o.state, 'blockCrouch');
  assert.equal(b.o.health, 10000);
});

const CROUCH = { '2L': 'mid', '2M': 'low', '2H': 'low' };
const low = (id) => loadJSON(`${DIR}raw/${id}/${id}.json`);

test('Neta: the crouching normals play the brief drawings, hit on the brief hit drawing and end in the crouch', () => {
  const c = loadChar(PATH);
  for (const id of Object.keys(CROUCH)) {
    const b = low(id), frames = c.states[id].frames, first = frames.findIndex((f) => f.hit.length);
    drawnAsBrief(frames, b, id);
    assert.equal(frames.length, b.total_ticks);
    assert.equal(first, b.startup_ticks, id);
    assert.equal(frames[first].sprite.index, b.hit_frame - 1, id);
    const { p, run } = match(600);
    run('2*20');
    run('2+' + id[1]);
    assert.equal(p.state, id);
    run('2*' + b.total_ticks);
    assert.equal(p.state, 'crouch');
  }
  drawnAsBrief(c.states.crouch.frames, low('crouch_idle'), 'crouch');
  const down = loadJSON(PATH).art.exit.find((x) => x.from === 'idle' && x.into.includes('crouch'));
  assert.deepEqual(down.holds, low('crouch_enter').frames.map((f) => f.hold_ticks));
});

test('Neta: 2M and 2H must be blocked low, 2L either way, and 2H knocks down', () => {
  const land = (k, hold) => { const { o, run } = match(110), hp = o.health; run('5*4'); run('2+' + k, hold); run('2*30', hold); return o.health < hp; };
  for (const [id, guard] of Object.entries(CROUCH)) {
    assert.equal(land(id[1], '6'), guard === 'low', id + ' standing block'); // the opponent faces left: 6 is away
    assert.ok(!land(id[1], '3'), id + ' crouching block');
    assert.ok(land(id[1], '5') && land(id[1], '2'), id + ' reaches them standing and crouching');
  }
  const { o, run } = match(110);
  run('5*4 2+H 2*50');
  assert.ok(o.state.startsWith('knockdown'), o.state);
});

test('Neta: the crouching normals chain up, into each other and into the standing ones', () => {
  // 2M pops them up (Jay, Dec 25: launch soft), over 2H's low sweep, so 2M goes on into 5H.
  for (const keys of [['2L', '2M', '5H'], ['5L', '2M', '5H'], ['2L', '5M', '2H'], ['5M', '2H'], ['2M', '5H', '4H']]) {
    const { game, world, o, run } = match(100), hits = [];
    let most = 0;
    run('5*4');
    for (const key of keys) {
      const n = hits.length, press = script(`${key[0]}+${key[1]}`)[0], hold = script(key[0])[0];
      for (let i = 0; i < 60 && hits.length === n; i++) {
        step(game, [i ? hold : press, 0], world);
        for (const q of game.cues) if (['hit', 'counter', 'witness'].includes(q.type)) hits.push(q.move);
        most = Math.max(most, o.combo?.hits ?? 0);
      }
    }
    assert.deepEqual(hits, keys.map((k) => (k === '4H' ? 'backHeavy' : k)));
    assert.equal(most, keys.length, keys.join(' > '));
  }
});

test('Neta: both dashes play every brief drawing in order, on its hold, and he is free before the last ones finish', () => {
  const c = loadChar(PATH), exits = loadJSON(PATH).art.exit;
  for (const [id, stop, name, way, far] of [['dashF', 'dashStop', 'dash_forward', 1, 190], ['backdash', 'backdashStop', 'backdash', -1, 180]]) {
    const b = low(name), exit = exits.find((x) => x.from === stop && x.into.includes('idle'));
    const shown = [...c.states[id].frames, ...c.states[stop].frames].map((f) => f.sprite.index).concat(exit.frames.flatMap((n, i) => Array(exit.holds[i]).fill(n)));
    assert.deepEqual(shown, b.frames.flatMap((f, n) => Array(f.hold_ticks).fill(n)), id);
    const { p, run } = match(300), x = p.x, key = way > 0 ? '6' : '4';
    run(`5*4 ${key} 5 ${key}`);
    assert.equal(p.state, id);
    run('5*' + (c.states[id].frames.length + c.states[stop].frames.length));
    assert.equal(p.state, 'idle');
    const went = ((p.x - x) / 100) * way;
    assert.ok(went > far && went < far + 40, id + ' went ' + went);
  }
  const { p, run } = match(330);
  run('5*4 6 5 6 5*8 5+L');
  assert.equal(p.state, '5L', 'a normal out of the dash');
});

test('Neta: his jump squats, goes through all twelve air drawings in order and lands', () => {
  const c = loadChar(PATH), art = loadJSON(PATH).art, { p, run } = match(600), seen = [];
  const pick = () => art.byVy.pick.find((r) => r.above === undefined || p.vy / 100 > r.above).index;
  assert.equal(c.states.jumpSquat.frames.length, low('jump_start').total_ticks);
  run('5*4 8');
  assert.equal(p.state, 'jumpSquat');
  for (let i = 0; i < 80 && p.state !== 'land'; i++) { run('5'); if (p.state === 'jump' && seen.at(-1) !== pick()) seen.push(pick()); }
  assert.equal(p.state, 'land');
  assert.deepEqual(seen, low('jump_air').frames.map((_, i) => i));
  const land = art.exit.find((x) => x.from === 'land'), shown = c.states.land.frames.map((f) => f.sprite.index).concat(land.frames.flatMap((n, i) => Array(land.holds[i]).fill(n)));
  assert.deepEqual(shown, low('jump_land').frames.flatMap((f, n) => Array(f.hold_ticks).fill(n)));
});

test('Neta: every hit pulse has its lightning layer on top, on the brief drawings and holds', () => {
  const c = loadChar(PATH), b = loadJSON(`${DIR}raw/hit-pulse/neta_hitfx_lightning.json`).effects, HP = c.art.hitPulse;
  for (const k of ['Light', 'Medium', 'Heavy']) {
    assert.equal(HP.over['hitPulse' + k], 'hitLightning' + k);
    const fx = c.effects['hitLightning' + k], cells = b[k.toLowerCase()].cells;
    assert.deepEqual(fx.holds, cells.map((x) => x.hold_ticks));
    assert.equal(fx.sprite.count, cells.length);
  }
});

test('Neta: the air normals play the brief drawings on their holds, and hit when the brief says', () => {
  const c = loadChar(PATH);
  for (const [id, n] of [['j.L', 'jL'], ['j.M', 'jM'], ['j.H', 'jH']]) {
    const b = low(n), f = c.states[id].frames;
    assert.deepEqual(f.map((x) => x.sprite.index), b.frames.flatMap((x, i) => Array(x.hold_ticks).fill(i)), id);
    if (id !== 'j.H') assert.equal(f.findIndex((x) => x.hit.length), b.startup_ticks, id);
  }
  const fx = low('jH').fx, pr = loadJSON(PATH).projectiles.daigaBlast;
  assert.deepEqual(pr.phases[0].slice(0, 2), [fx.hit.tick_after_start, fx.hit.tick_after_start + fx.hit.ticks - 1]);
  assert.deepEqual(pr.anim.release, fx.cells.map((x) => x.hold_ticks));
});

test('Neta: j.H sets off a blast that stays where it is while he is thrown up and back', () => {
  const { game, p, run } = match(560);
  run('5*4 9 5*14 5+H 5*11');
  assert.equal(p.state, 'j.H');
  const pr = game.projectiles[0], at = [pr.x, pr.y];
  run('5*3');
  const x = p.x;
  assert.ok(p.vy > 0 && p.vx < 0, 'up and back');
  run('5*8');
  assert.ok(p.x < x);
  assert.deepEqual([game.projectiles[0].x, game.projectiles[0].y], at);
});

test('Neta: his air normals are overheads and chain j.L > j.M > j.H on an airborne opponent', () => {
  const hits = (keys, gap, wait, pose) => { const { p, o, run } = match(gap), hp = o.health; run('5*4 8', pose); run('5*' + wait, pose); run(keys, pose); run('5*20', pose); return o.health < hp; };
  for (const [keys, gap] of [['5+L', 90], ['5+M', 60], ['5+H', 110]]) {
    const lands = (pose) => Array.from({ length: 14 }, (_, i) => 16 + i * 2).filter((w) => hits(keys, gap, w, pose)).length;
    assert.ok(lands('5') > 0, keys + ' hits a standing fighter on the way down');
    assert.ok(lands('3') > 0, keys + ' goes through a crouching block'); // P2's down-back
  }
  const { world, game, p, o, run } = match(80);
  run('5*4 8 5*8'); // on the way up: started near the top, he lands before j.H's blast
  Object.assign(o, { state: 'jump', frame: 0, y: p.y, vy: p.vy });
  run('5+L');
  let most = 0, last = '';
  for (let i = 0; i < 90; i++) {
    const next = { 'j.L': 'M', 'j.M': 'H' }[p.state];
    step(game, [next && p.contact && i % 2 ? script('5+' + next)[0] : 0, 0], world);
    most = Math.max(most, o.combo?.hits ?? 0); last = o.combo ? p.state : last;
  }
  assert.equal(most, 3);
});

test('Neta: 4H on hit jumps straight into the air string: 5L > 5M > 5H > 4H > jump > j.L > j.M > j.H is one combo', () => {
  const { world, game, p, o, run } = match(80), route = { '5L': '5+M', '5M': '5+H', '5H': '4+H', 'j.L': '5+M', 'j.M': '5+H' };
  run('5*4 5+L');
  let most = 0, jabbed = false;
  for (let i = 0; i < 260; i++) {
    let raw = 0;
    if (p.state === 'backHeavy' && p.contact) raw = script('9')[0];
    else if (p.state === 'jump' && !jabbed) { raw = script('5+L')[0]; jabbed = true; }
    else if (route[p.state] && p.contact && i % 2) raw = script(route[p.state])[0];
    step(game, [raw, 0], world);
    most = Math.max(most, o.combo?.hits ?? 0);
  }
  assert.equal(most, 7);
});

test('Neta: no stance move leads into another, whatever is mashed on hit', () => {
  for (const [k, gap] of [['L', 200], ['M', 125], ['H', 200]]) for (const next of 'LMH') {
    const { game, world, p, run } = inStance(gap), seen = [];
    run('5+' + k);
    for (let i = 0; i < 100; i++) { step(game, [i % 2 ? script('5+' + next)[0] : 0, 0], world); if (p.state !== seen.at(-1)) seen.push(p.state); }
    assert.equal(seen.filter((s) => s.startsWith('stance')).length, 1, k + ' then ' + next + ': ' + seen);
  }
});

test('Neta: stance L drags them in and M bounces them for his normals, and H pins them down', () => {
  for (const [k, gap, next] of [['L', 60, '5+L'], ['L', 200, '5+L'], ['L', 300, '5+M'], ['M', 125, '5+H'], ['M', 125, '4+H']]) {
    const { game, world, p, o, run } = inStance(gap);
    let most = 0, pressed = 0;
    run('5+' + k);
    for (let i = 0; i < 150; i++) { const go = p.state === 'idle' && !pressed; pressed ||= go; if (go && k === 'L') assert.ok(Math.abs((o.x - p.x) / 100 - 120) < 4, 'pulled in'); step(game, [go ? script(next)[0] : 0, 0], world); most = Math.max(most, o.combo?.hits ?? 0); }
    assert.equal(most, 2, k + ' then ' + next + ' from ' + gap);
  }
  // H vacuums them in to 120 px (Jay, Dec 25; was 235, under the bands), and never pushes a nearer one out.
  for (const gap of [180, 300, 360]) {
    const { p, o, run } = inStance(gap);
    run('5+H 5*65');
    assert.ok(o.state.startsWith('knockdown') && Math.abs((o.x - p.x) / 100 - 120) < 6, 'vacuumed in from ' + gap);
  }
  const near = inStance(90);
  near.run('5+H 5*65');
  assert.ok(near.o.state.startsWith('knockdown') && near.o.x - near.p.x < 100 * 100, 'a near one is not pushed out');
});

test('Neta: stance H and 2H knock an airborne opponent down even past the juggle limit, mashing or not', () => {
  for (const [id, gap] of [['stanceH', 300], ['2H', 90]]) for (const juggle of [0, 30]) for (const mash of [0, 16]) {
    const { game, world, p, o } = match(gap), hitAt = world.chars[0].states[id].frames.findIndex((f) => f.hit.length);
    step(game, [0, 0], world);
    enterState(p, world.chars[0], id);
    p.frame = hitAt - 2;
    enterState(o, world.chars[1], 'hitAir');
    Object.assign(o, { y: 4000, vx: 0, vy: 0, stun: 60, combo: { hits: 3, damage: 0, time: 60, scale: 8000, used: {}, wb: 0, gb: 0, took: 0, gave: 0, by: {}, hard: 0, juggle, otg: 0, crumple: 0, slide: 0, witness: 0, extend: 0 } });
    let hit = false, down = false, top = 0;
    for (let i = 0; i < 60 && !down; i++) {
      step(game, [0, i % 2 ? mash : 0], world);
      hit ||= game.cues.some((c) => c.type === 'hit' && c.move === id);
      if (hit) { top = Math.max(top, o.y); down = o.state === 'knockdown'; }
    }
    assert.ok(hit && down, id + ' juggle ' + juggle + ': ' + o.state);
    assert.ok(top <= 4000, 'straight down, no pop up');
  }
});

test('Neta: a stance attack comes out from frame 16 of the stance entry, not sooner, and still only one', () => {
  for (const [k, id] of Object.entries(CRACKS)) {
    const { game, world, p, run } = match(600), left = [];
    run('5*4 5+R');
    // the button starts 4 frames after R: with every Rite bar full, R and H within 3 frames of each other is his Cashout (Dec 27)
    for (let i = 0; i < 60; i++) { const was = [p.state, p.frame]; step(game, [i % 2 && i >= 4 ? script('5+' + k)[0] : 0, 0], world); if (was[0] === 'stanceEnter' && p.state !== 'stanceEnter') left.push(was[1], p.state); }
    assert.ok(left[0] >= 15 && left[0] <= 17, 'left at ' + left[0]);
    assert.equal(left[1], id);
  }
});

test('Neta: stance H catches juggled opponents: out of 214 and 236, L, M and H, as one combo', () => {
  for (const [keys, gap, from] of [['2 1 4+L', 110, 'turningSwipe'], ['2 1 4+M', 200, 'turningSwipe'], ['2 1 4+H', 280, 'turningSwipe'], ['2 3 6+L', 90, 'laughingPool'], ['2 3 6+M', 170, 'laughingPool'], ['2 3 6+H', 250, 'laughingPool']]) {
    const { game, world, p, o, run } = match(gap);
    let caught = false;
    run('5*4 ' + keys);
    for (let i = 0; i < 200; i++) {
      const key = p.state.startsWith(from) && p.frame >= 20 ? '5+R' : p.state === 'stanceEnter' && p.frame >= 4 ? '5+H' : null, up = o.y > 0; // H 4 frames after R: sooner, with full Rite bars, is his Cashout (Dec 27)
      step(game, [key && i % 2 ? script(key)[0] : 0, 0], world);
      if (up && o.combo?.hits > 1 && game.cues.some((q) => q.type === 'hit' && q.move === 'stanceH')) caught = true;
    }
    assert.ok(caught, keys);
  }
});

test('Neta: stance M cancelled on its first hit (a special, the stance, a jump) never brings the spike', () => {
  const spike = loadJSON('data/characters/neta/neta.toska.json').effects.risingShot;
  assert.equal(spike.cutBefore, 30, 'its drawing goes too: the spike hits from frame 30');
  for (const [keys, to] of [['2 1 4+L', 'turningSwipeL'], ['2 3 6+L', 'laughingPoolL'], ['5+R', 'stanceEnter'], ['8*20', 'jumpSquat'], ['5', null]]) {
    const { game, world, p, o, run } = inStance(125), ks = script(keys), seen = new Set();
    run('5+M 5*13');
    Object.assign(o, { state: 'jump', frame: 0, y: 16000, vy: 0 });
    let hits = 0, k = 0, touched = false;
    for (let i = 0; i < 80; i++) {
      step(game, [touched ? ks[k++] ?? 0 : 0, 0], world);
      touched ||= !!p.contact;
      seen.add(p.state);
      hits += game.cues.filter((q) => q.type === 'hit' && q.move === 'stanceM').length;
    }
    assert.equal(hits, to ? 1 : 2, keys);
    if (to) assert.ok(seen.has(to), keys);
  }
});

// ---- The Daiga Storm (Dec 25): raw/super/super.json is the brief ----
const STORM = loadJSON(`${DIR}raw/super/super.json`), SUPER = '2 3 6 2 3 6+S';
const storm = (gap, meter = 10000) => { const m = match(gap); m.p.meter = meter; return m; };

test('Neta: the Daiga Storm plays the brief: every drawing on its tick, palms held while it rains, the storm on its ticks', () => {
  const c = loadChar(PATH), m = loadJSON('data/characters/neta/neta.toska.json').moves.find((x) => x.id === 'daigaStorm');
  const sprites = m.timeline.filter((e) => 'sprite' in e), holds = STORM.frames.map((f) => f.hold_ticks);
  let t = 0;
  for (let i = 0; i < 30; i++) { assert.deepEqual(sprites[i], { at: t, sprite: i }); t += holds[i]; }
  assert.deepEqual(sprites.slice(-6).map((e) => e.sprite), [30, 31, 32, 33, 34, 35]);
  const at = (fx) => m.timeline.find((e) => e.fx === fx).at;
  assert.equal(at('stormForm'), STORM.fx.cloud_forms.start_tick);
  assert.equal(at('stormStart'), STORM.fx.rain_start.start_tick);
  assert.equal(at('stormRain'), at('stormStart') + 24);
  assert.equal(at('stormEnd'), at('stormRain') + 2 * 72, 'two loops of rain, like the preview');
  assert.equal(c.states.daigaStorm.frames.length, 229);
});

test('Neta: the storm costs one Devotion bar, freezes the screen, and rains 41 hits as one combo along its whole stretch', () => {
  assert.notEqual((() => { const { p, run } = storm(200, 9000); run('5*4 ' + SUPER + ' 5*2'); return p.state; })(), 'daigaStorm', 'not without a bar');
  for (const gap of [110, 200, 440]) {
    const { game, world, p, o, run } = storm(gap), at = [];
    run('5*4 ' + SUPER);
    let flash = false, most = 0;
    assert.equal(p.state, 'daigaStorm');
    assert.ok(p.meter < 1000, 'the bar is spent');
    for (let i = 0; i < 300; i++) { step(game, [0, 0], world); flash ||= game.flash > 0; if (game.cues.some((q) => q.move === 'daigaRain' && q.type !== 'block')) at.push(p.frame); most = Math.max(most, o.combo?.hits ?? 0); }
    assert.ok(flash);
    assert.equal(at.length, 41);
    assert.equal(most, 41);
    assert.ok(Math.abs(at[0] - STORM.fx.hit.from_tick) <= 1 && at.every((f, i) => !i || f - at[i - 1] === STORM.fx.hit.every_ticks), 'the brief: from tick 59, every 4');
  }
});

test('Neta: the storm holds up an opponent in the air, can be blocked, and stops when he is hit', () => {
  const air = storm(250); air.run('5*4 ' + SUPER);
  let n = 0;
  for (let i = 0; i < 300; i++) { if (air.p.frame === 57) Object.assign(air.o, { state: 'jump', frame: 0, y: 12000, vy: 0 }); step(air.game, [0, 0], air.world); n += air.game.cues.filter((q) => q.move === 'daigaRain').length; }
  assert.ok(n >= 35, 'hits in the air: ' + n);
  const guard = storm(250); guard.run('5*4 ' + SUPER); const hp = guard.o.health;
  for (let i = 0; i < 300; i++) step(guard.game, [0, script('6')[0]], guard.world);
  assert.equal(guard.o.health, hp);
  const cut = storm(480); cut.run('5*4 ' + SUPER); // out past the rain, then moved in behind him to hit him
  let seen = false, left = null;
  for (let i = 0; i < 200; i++) {
    if (cut.p.frame === 100 && !seen) { seen = cut.game.projectiles.length === 1; cut.o.x = cut.p.x - 7000; }
    step(cut.game, [0, seen && i % 2 ? script('5+L')[0] : 0], cut.world);
    if (cut.p.combo && left === null) { step(cut.game, [0, 0], cut.world); left = cut.game.projectiles.length; }
  }
  assert.ok(seen);
  assert.equal(left, 0, 'the rain is gone');
});

test('Neta: j.S is his combo ender: three wheel hits, then the spike into a hard knockdown, once a jump (Jay, Dec 26)', () => {
  const { world, game, p, o, run } = match(80), route = { '5L': '5+M', '5M': '5+H', '5H': '4+H', 'j.L': '5+M', 'j.M': '5+S' };
  run('5*4 5+L');
  let most = 0, jabbed = false, down = false, uses = 0, was = '';
  const reacts = [];
  for (let i = 0; i < 330; i++) {
    let raw = 0;
    if (p.state === 'backHeavy' && p.contact) raw = script('9')[0];
    else if (p.state === 'jump' && !jabbed) { raw = script('5+L')[0]; jabbed = true; }
    else if (route[p.state] && p.contact && i % 2) raw = script(route[p.state])[0];
    else if (p.state === 'j.S' || p.state === 'fall') raw = i % 2 ? script('5+S')[0] : 0; // mashing S: no second one this jump
    step(game, [raw, 0], world);
    if (p.state === 'j.S' && was !== 'j.S') uses++;
    was = p.state;
    for (const c of game.cues) if (c.type === 'hit' && c.move === 'j.S') reacts.push(c.react);
    most = Math.max(most, o.combo?.hits ?? 0);
    down ||= o.state === 'knockdown';
  }
  assert.equal(most, 10, '5L > 5M > 5H > 4H > j.L > j.M > j.S (4 hits)');
  assert.deepEqual(reacts, ['normal', 'normal', 'normal', 'hardKD']);
  assert.ok(down, 'a hard knockdown');
  assert.equal(uses, 1);
  // It always knocks down, past the juggle limit too, and nothing cancels out of it.
  const c = loadChar(PATH);
  assert.equal(c.states['j.S'].move.noFallOut, true);
  assert.deepEqual((c.states['j.S'].cancels ?? []).flatMap((w) => [...w.into]), ['#super'], 'only a super could ever follow');
});

// ---- Dec 26: 5S, the drawn j.S, the throw (raw/5S, raw/jS, raw/throw_*) ----

test('Neta: 5S and j.S play the brief drawings on their holds, with their effects on the brief ticks', () => {
  const c = loadChar(PATH), file = loadJSON(PATH);
  for (const [id, n] of [['5S', '5S'], ['j.S', 'jS']]) {
    const b = low(n), f = c.states[id].frames;
    assert.deepEqual(f.map((x) => x.sprite.index), b.frames.flatMap((x, i) => Array(x.hold_ticks).fill(i)), id);
  }
  const s5 = low('5S'), js = low('jS');
  assert.deepEqual(file.effects.daigaColumn.holds, s5.fx.cells.map((x) => x.hold_ticks));
  assert.equal(file.moves.find((m) => m.id === '5S').timeline.find((e) => e.fx === 'daigaColumn').at, s5.fx.start_tick);
  // the column hits from 2 ticks after it starts, for 8
  const hit5 = c.states['5S'].frames.map((x, i) => (x.hit.length ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual([hit5[0], hit5.length], [s5.fx.start_tick + s5.fx.hit.tick_after_start, s5.fx.hit.ticks]);
  assert.deepEqual(file.effects.ringBackJS.holds, js.fx.back.cells.map((x) => x.hold_ticks));
  assert.deepEqual(file.effects.ringFrontJS.holds, js.fx.front.cells.map((x) => x.hold_ticks));
  assert.equal(file.effects.ringBackJS.behind, true);
  const tl = file.moves.find((m) => m.id === 'j.S').timeline;
  assert.equal(tl.find((e) => e.fx === 'ringBackJS').at, js.fx.start_tick);
  const spike = tl.find((e) => e.hitProps?.hitReaction === 'hardKD');
  assert.deepEqual([spike.from, spike.to - spike.from + 1], [js.fx.start_tick + js.fx.hit.tick_after_start, js.fx.hit.ticks]);
});

test('Neta: 5S is his launcher: the column sends them up, he can follow with a jump, and normals chain into it', () => {
  const c = loadChar(PATH);
  assert.equal(c.states['5S'].move.launchType, 'hard');
  const { world, game, p, o, run } = match(90);
  run('5*4 5+M');
  let most = 0, up = 0, air = false;
  for (let i = 0; i < 150; i++) {
    let raw = 0;
    if (p.state === '5M' && p.contact && i % 2) raw = script('5+S')[0];
    else if (p.state === '5S' && p.contact) raw = script('8')[0];
    step(game, [raw, 0], world);
    most = Math.max(most, o.combo?.hits ?? 0); up = Math.max(up, o.y); air ||= p.state === 'superJump';
  }
  assert.equal(most, 2, '5M > 5S');
  assert.ok(up > 150 * 100, 'launched high');
  assert.ok(air, 'up on hit follows them');
});

test('Neta: the throw grabs up close (6H, 4H behind him), blasts for 400 and slams for 600 into a hard knockdown; far away 6H is 5H', () => {
  for (const [keys, side] of [['6+H', 1], ['4+H', -1]]) {
    const { game, p, o, run } = match(60), hits = [];
    run('5*4 ' + keys);
    let down = false;
    for (let i = 0; i < 90; i++) { run('5'); for (const cu of game.cues) if (cu.type === 'hit') hits.push(cu.damage); down ||= o.state === 'knockdown'; }
    assert.deepEqual(hits, [400, 600], keys);
    assert.ok(down, 'hard knockdown');
    assert.equal(Math.sign(o.x - p.x), side, keys + ': which side they end on');
    assert.equal(p.state, 'idle');
  }
  const far = match(220);
  far.run('5*4 6+H 5*3');
  assert.equal(far.p.state, '5H');
  // H in the first frames of the hold breaks it: both play the throw break.
  const { p, o, run } = match(60);
  run('5*4 6+H 5*8');
  assert.equal(o.state, 'thrown');
  run('5', '5+H');
  assert.deepEqual([p.state, o.state], ['throwTech', 'throwTech']);
});

test('Neta: the throw is drawn from the brief: hold and finish drawings on its ticks, the wrap from tick 4, the hits on ticks 21 and 41', () => {
  const file = loadJSON(PATH), b = low('throw_hit'), T = file.art.throws['6H'], m = file.moves.find((x) => x.id === '6H');
  const holds = b.frames.map((x) => x.hold_ticks);
  assert.deepEqual([...T.throwHold.holds, ...T.throwFinish.holds], holds);
  const hold = T.throwHold.holds.reduce((a, x) => a + x, 0);
  assert.equal(hold, file.character.stats.throwHold);
  assert.equal(hold + file.states.throwFinish.duration, b.total_ticks);
  assert.equal(hold + m.throwHits[0].at, b.hits[0].tick);
  assert.equal(hold + m.throwHit, b.hits[1].tick);
  assert.deepEqual(T.fx, [{ play: 'throwWrap', at: b.fx.start_tick }]);
  assert.deepEqual(file.effects.throwWrap.holds, b.fx.cells.map((x) => x.hold_ticks));
  assert.equal(T.victim.path[1][0], b.hold_point.from_tick);
  // the break: 39 ticks in all, the stun's 20 in the state and the rest as its exit
  const brk = low('throw_break'), tech = file.moves.find((x) => x.id === 'throwTech'), ex = file.art.exit.find((r) => r.from === 'throwTech');
  assert.equal(tech.sprite.holds.reduce((a, x) => a + x, 0), 20);
  assert.equal(tech.sprite.holds.reduce((a, x) => a + x, 0) + ex.holds.reduce((a, x) => a + x, 0), brk.total_ticks);
});

// ---- Dec 26: air dashes and the sonic rings (raw/air_dash, raw/air_backdash, raw/hitfx3) ----

test('Neta: the air dashes are drawn: wind-up then dash drawings inside the shared dash length, the brake finishing after it; the dash itself is unchanged', () => {
  const c = loadChar(PATH), a = loadChar('data/characters/avner/avner.toska.json'), file = loadJSON(PATH);
  for (const [id, n] of [['airdashF', 'air_dash'], ['airdashB', 'air_backdash']]) {
    const j = low(n), f = c.states[id].frames.map((x) => x.sprite.index);
    assert.equal(c.states[id].duration, a.states[id].duration, id + ': the shared length');
    assert.equal(f[0], 0, 'opens on the wind-up');
    assert.equal(f.at(-1), j.dash_frames[1] - 1, 'ends on the last dash drawing');
    assert.ok(f.every((x, i) => i === 0 || x >= f[i - 1]), 'in order');
    const ex = file.art.exit.find((r) => r.from === id);
    assert.deepEqual(ex.into, ['airdashEnd']);
    assert.deepEqual(ex.frames, j.frames.map((_, i) => i).slice(j.end_from_frame - 1));
    assert.deepEqual(ex.holds, j.frames.slice(j.end_from_frame - 1).map((x) => x.hold_ticks));
  }
});

test('Neta: sonic rings on his physical hits (light, medium, heavy = medium at 1.3x), over the pulse and the lightning, at half opacity', () => {
  const file = loadJSON(PATH), HP = file.art.hitPulse, sonic = loadJSON('data/characters/neta/raw/hitfx3/hitfx/neta_hitfx_sonic.json');
  assert.deepEqual(Object.keys(HP.overBy).sort(), ['5H', '5L', '5M', 'backHeavy', 'j.L', 'j.M']);
  assert.deepEqual(file.art.hitPulse.not, ['2L', '2M', '2H']); // his crouching normals show the universal sparks (Jay, Dec 27)
  assert.deepEqual(file.effects.sonicLight.holds, sonic.sonic_light.cells.map((x) => x.hold_ticks));
  assert.deepEqual(file.effects.sonicMedium.holds, sonic.sonic_medium.cells.map((x) => x.hold_ticks));
  assert.equal(file.effects.sonicHeavy.sprite.image, file.effects.sonicMedium.sprite.image);
  assert.equal(file.effects.sonicHeavy.sprite.scale / file.effects.sonicMedium.sprite.scale, 1.3);
  for (const m of ['stanceL', '5S', 'j.S', 'daigaRain']) assert.equal(HP.overBy[m], undefined, m + ': no rings');
  for (const k of ['sonicLight', 'sonicMedium', 'sonicHeavy']) assert.deepEqual([file.effects[k].opacity, file.art.opacity[k]], [0.5, 0.5]);
  assert.equal(file.effects.sonicLight.sprite.scale, 1, 'double the cut size (Jay, Dec 26)');
  assert.ok(Object.values(HP.over).every((n) => file.effects[n]), 'the lightning still plays under them');
});

// Rite Cashout, the Daiga dome (Jay, Dec 27; raw/rite_cashout, brief at raw/rite_cashout/Neta_Brief.md). Input R+H like
// Avner's; invincible until the dome appears, blows them away, very punishable when blocked (the brief's stand-ins).
const dome = (keys, { gap = 100, rite = 3, guard = 0 } = {}) => {
  const world = loadWorld(PATH, AVNER), g = createGame(world);
  g.players[0].x = -5000; g.players[1].x = -5000 + gap * 100;
  if (gap < 0) { g.players[0].facing = -1; g.players[1].facing = 1; }
  g.players[0].rite = rite;
  const a = script(keys + ' 5*140'), states = new Set(), cues = [];
  let start = -1, free = -1, oFree = -1;
  for (let i = 0; i < a.length; i++) {
    step(g, [a[i], guard], world);
    const p = g.players[0], o = g.players[1];
    states.add(p.state);
    if (p.state === 'daigaDome' && start < 0) start = i;
    for (const c of g.cues) if (c.p === 0 && ['hit', 'counter', 'witness', 'block'].includes(c.type)) cues.push([c.type, i - start]);
    if (start >= 0 && free < 0 && p.state !== 'daigaDome') free = i;
    if (cues.length && oFree < 0 && !o.stun && !o.hitstop && ['idle', 'walkB', 'walkF', 'crouch'].includes(o.state)) oFree = i;
  }
  return { g, p: g.players[0], o: g.players[1], states, cues, start, free, oFree };
};

test('Neta: Rite Cashout plays the brief drawings for the brief holds, 52 frames, the dome hitting from tick 13 for 8', () => {
  const c = loadChar(PATH), b = loadJSON(DIR + 'raw/rite_cashout/rite_cashout.json'), frames = c.states.daigaDome.frames;
  assert.equal(frames.length, b.total_ticks);
  assert.deepEqual(frames.map((f) => f.sprite.index), b.frames.flatMap((f, i) => Array(f.hold_ticks).fill(i)));
  assert.deepEqual(frames.map((f, i) => (f.hit.length ? i : -1)).filter((i) => i >= 0), Array.from({ length: b.fx.hit.ticks }, (_, i) => b.fx.hit.tick + i));
  assert.equal(frames[b.startup_ticks].sprite.index, b.hit_frame - 1, 'arms thrown wide on tick 11');
  const file = loadJSON(PATH);
  assert.deepEqual(file.effects.domeGather.holds, b.fx.gather.cells.map((x) => x.hold_ticks));
  assert.deepEqual(file.effects.domeBurst.holds, b.fx.dome.cells.map((x) => x.hold_ticks));
  assert.equal(file.effects.domeGather.behind, true);
  const tl = file.moves.find((m) => m.id === 'daigaDome').timeline;
  assert.equal(tl.find((e) => e.fx === 'domeGather').at, b.fx.gather.start_tick);
  assert.equal(tl.find((e) => e.fx === 'domeBurst').at, b.fx.dome.start_tick);
  for (let i = 0; i < 11; i++) assert.ok(frames[i].invStrike && frames[i].invThrow, 'invincible on ' + i);
  assert.ok(!frames[11].invStrike, 'not once the dome is out');
});

test('Neta: R+H is the Cashout only with every Rite bar full; it costs 3 bars and lowers the max by 1', () => {
  const r = dome('5+HR');
  assert.ok(r.states.has('daigaDome'));
  assert.deepEqual([r.p.rite, r.p.riteMax], [0, 2]);
  assert.ok(!dome('5+HR', { rite: 2 }).states.has('daigaDome'), 'one bar short: no Cashout');
  assert.ok(dome('5+R 5+HR').states.has('daigaDome'), 'R a frame early still gives it');
});

test('Neta: the dome hits once on either side of him and blows them away into a knockdown', () => {
  for (const gap of [100, -100, 150]) {
    const r = dome('5+HR', { gap });
    assert.equal(r.cues.length, 1, 'one hit at ' + gap);
    assert.equal(r.cues[0][0], 'hit');
    assert.ok(Math.abs(r.o.x - r.p.x) > 25000, `blown away from ${gap}: ${(r.o.x - r.p.x) / 100}`);
    assert.equal(Math.sign(r.o.x - r.p.x), Math.sign(gap), 'away from him');
    assert.ok(r.states.has('daigaDome') && r.g.players[1].health < 10000);
  }
  assert.equal(dome('5+HR', { gap: 200 }).cues.length, 0, 'out of the dome at 200 px');
});

test('Neta: a blocked Cashout leaves him wide open', () => {
  const r = dome('5+HR', { guard: 2 }); // Avner holds away
  assert.equal(r.cues[0][0], 'block');
  assert.ok(r.free - r.oFree >= 15, `he is free ${r.free - r.oFree} frames after them`);
});

// Colour 2, white and red (Jay, Dec 27, a try): his painted sheets are recoloured by colour range. The purple tunic turns
// red, the grey coat white (greys picked by low saturation, brightness stretched); trousers, hair and skin stay.
test('Neta: colour 2 turns the tunic red and the coat white, and leaves trousers, skin and his Daiga alone', () => {
  const c = loadChar(PATH), file = loadJSON(PATH), P = c.palettes;
  assert.deepEqual(P.colors.map((s) => s.name), ['Original', 'White and Red']);
  const px1 = (r, g, b) => { const d = new Uint8ClampedArray([r, g, b, 255]); recolorRegions(d, P.regions, P.colors[1].shift); return [...d.slice(0, 3)]; };
  const coat = px1(84, 80, 89), tunic = px1(64, 32, 58);
  assert.ok(Math.min(...coat) > 180 && Math.max(...coat) - Math.min(...coat) < 30, 'coat is near white: ' + coat);
  assert.ok(tunic[0] > 120 && tunic[1] < 50 && tunic[2] < 60, 'tunic is red: ' + tunic);
  assert.deepEqual(px1(26, 24, 28), [26, 24, 28], 'black trousers stay');
  assert.deepEqual(px1(128, 80, 64), [128, 80, 64], 'skin stays');
  const fx = new Set(); const walk = (o) => { if (o && typeof o === 'object') { if (typeof o.image === 'string') fx.add(o.image); Object.values(o).forEach(walk); } };
  walk(file.effects); walk(file.projectiles);
  for (const s of P.regionSheets) assert.ok(!fx.has(s), s + ' is an effect: not recoloured');
  for (const m of file.moves) if (m.sprite?.image && !fx.has(m.sprite.image)) assert.ok(P.regionSheets.includes(m.sprite.image), m.id + ' body sheet is recoloured');
});
