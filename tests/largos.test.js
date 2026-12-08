// Largos, the Vial Brawler (owner, Nov 29; he takes Malik's place in the cast). The vials are his Rite moves, each
// on its own cooldown: since Dec 7 (owner) each makes the imp drink that vial and change form (fire wisp, ice fan, hex
// spiral, blast burst). Feral is put away for later (its moves stay in the file and are tested by setting the var);
// Bottle Service smashes the last vial he used; Last Call and Vial Barrage are his supers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';
import { spawnProjectile } from '../src/core/fighter.js';
import { puppetPose } from '../src/core/puppet.js';

const FILE = 'data/characters/largos/largos.toska.json';
const L = loadChar(FILE);
const W = loadWorld(FILE, 'data/characters/avner/avner.toska.json');
W.battle.maxGapUnits = 0;
const HIT = ['hit', 'counter', 'witness'];
function setup(gap) {
  const g = createGame(W); g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2);
  const q = g.players[0].puppet; if (q) q.x = g.players[0].x - px(120); // the imp beside him where he now stands
  return g;
}
// One of his spills put straight on the floor at x (game units): since the imp rework (owner, Dec 7) no Rite lays one,
// but the rules that set them off (the flask, the toss, Bull Rush, the S moves) are still his.
function lay(g, kind, x) { spawnProjectile(g, W, g.players[0], W.chars[0], { name: kind, x: 0, y: 0 }, { x, y: 0, facing: 1 }); return g.projectiles.at(-1); }
const hold = (k) => () => script(k)[0];
function run(g, s, more = 0, p2 = () => 0) {
  const a = script(s), log = [];
  for (let i = 0; i < a.length + more; i++) {
    step(g, [a[i] ?? 0, p2(i)], W);
    for (const c of g.cues) if ((HIT.includes(c.type) && c.p === 0) || c.type === 'react') log.push(c.type === 'react' ? `react:${c.name}` : c.move);
  }
  return log;
}

test('Largos: in the cast in Malik\'s place, his art on every state, and every sheet he names is there', () => {
  assert.ok(!existsSync('data/characters/malik/malik.toska.json'), 'Malik is archived, not in the cast');
  assert.ok(existsSync('data/characters/_archive/malik/malik.toska.json'));
  assert.equal(L.id, 'largos');
  const raw = loadJSON(FILE);
  for (const m of raw.moves) if (m.sprite) assert.ok(existsSync(`data/characters/largos/${m.sprite.image}`), m.sprite.image);
  for (const [k, s] of Object.entries(raw.states)) if (s.sprite) assert.ok(existsSync(`data/characters/largos/${s.sprite.image}`), k);
  for (const [k, p] of Object.entries(raw.projectiles)) assert.ok(existsSync(`data/characters/largos/${p.sprite.image}`), k);
  for (const st of ['idle', 'walkF', 'walkB', 'dashF', 'backdash', 'crouch', 'jump', 'fall', 'blockStand', 'hitStand', 'knockdown', 'wakeup', 'thrown', 'throwTech', 'feralIdle', 'comedown']) {
    assert.ok(L.states[st].frames.every((f) => f.sprite), `${st} is drawn on every frame`);
  }
});

test('the Rites (owner, Dec 7): the imp drinks the vial Largos names and changes: fire becomes a wisp that fires two orbs at the opponent, frost a fan of ice, blast a burst; each still sets the last vial and its own cooldown', () => {
  const g = setup(300), p = g.players[0], at = [];
  const log = run(g, '5+R', 90);
  assert.deepEqual(log.filter((m) => m === 'wispOrb').length, 2, `both orbs hit (${log.join(' ')})`);
  assert.equal(p.vars.lastVial, 1);
  assert.ok(p.vars.cdFire > 100, 'on cooldown');
  run(g, '5*40 5+R', 6);
  assert.notEqual(p.state, 'rite5', 'the same vial cannot be used again until it is back');
  const h = setup(500);
  const a = script('5+R');
  for (let i = 0; i < 50; i++) { step(h, [a[i] ?? 0, 0], W); for (const c of h.cues) if (c.type === 'spawn' && c.name === 'wispOrb') at.push(i); }
  assert.equal(at.length, 2);
  assert.equal(at[1] - at[0], 14, 'the second orb 14 frames after the first');
  const k = setup(500);
  run(k, '2+R', 24);
  assert.deepEqual(k.projectiles.map((q) => q.kind).sort(), ['iceLance', 'iceLance'], 'two lances, no ice spill (owner, Dec 7)');
  assert.equal(k.players[0].vars.lastVial, 2);
  assert.ok(k.players[0].vars.cdFrost > 150);
  const m = setup(160);
  assert.ok(run(m, '6+R', 30).includes('impBlast'));
  assert.equal(m.players[0].vars.lastVial, 4);
  assert.ok(m.players[0].vars.cdBlast > 150);
});

test('the fire wisp (owner, Dec 7): its orbs fly straight at the opponent, down at one standing, up at one in the air', () => {
  const g = setup(500), o = g.players[1];
  run(g, '5+R', 24);
  const orb = g.projectiles.find((q) => q.kind === 'wispOrb');
  assert.ok(orb.vx > 0 && orb.vy < 0, 'down and forward at a standing opponent');
  const h = setup(500);
  run(h, '5+R', 24, hold('8'));
  const up = h.projectiles.find((q) => q.kind === 'wispOrb');
  assert.ok(h.players[1].y > px(100) && up.vy > 0, 'up at one jumping');
});

test('the ice fan zones (owner, Dec 7): the straight lance hits a standing opponent 600 px away, the rising one a jumping opponent; no ice spill on the floor (owner, later Dec 7)', () => {
  assert.ok(run(setup(600), '2+R', 110).includes('iceLance'), 'the straight lance crosses the screen');
  assert.ok(run(setup(350), '2+R', 100, hold('8')).includes('iceLance'), 'the rising lance catches a jump');
  const g = setup(300), o = g.players[1], s2 = script('2+R'), seen = [];
  for (let i = 0; i < s2.length + 130; i++) { step(g, [s2[i] ?? 0, script('6')[0]], W); for (const c of g.cues) if ((HIT.includes(c.type) && c.p === 0) || c.type === 'block') seen.push(`${c.type}:${c.move}:${o.state}`); }
  assert.ok(seen.includes('block:iceLance:blockStand'), `the lance is blocked standing (${seen.join(' ')})`);
  assert.ok(!seen.some((x) => x.includes('iceCreep')), 'no ice spill');
});

test('the blast imp (owner, Dec 7): it flies to just in front of Largos and bursts; blocked, Largos is 12 frames ahead', () => {
  const g = setup(200), p = g.players[0], o = g.players[1], s = script('6+R');
  let blastX = null, free = -1, out = -1, blocked = false;
  for (let i = 0; i < 80; i++) {
    step(g, [s[i] ?? 0, script('3')[0]], W);
    for (const c of g.cues) { if (c.type === 'spawn' && c.name === 'impBlast') blastX = g.projectiles.find((q) => q.kind === 'impBlast').x; if (c.type === 'block') blocked = true; }
    if (free < 0 && i > 2 && p.state === 'idle') free = i;
    if (blocked && out < 0 && !o.state.startsWith('block')) out = i;
  }
  assert.ok(blocked, 'blocked');
  assert.ok(Math.abs(blastX - (p.x + px(110))) <= px(2), `110 px in front of him (${(blastX - p.x) / px(1)})`);
  assert.equal(out - free, 12, `plus 12 on block (Largos free on ${free}, they on ${out})`);
});

test('a trap does not go off under an opponent who is lying down or getting up (owner, Nov 30)', () => {
  const g = setup(700), o = g.players[1];
  const trap = lay(g, 'frostSlick', o.x);
  o.state = 'wakeup'; o.frame = 0;
  for (let i = 0; i < 6; i++) step(g, [0, 0], W);
  assert.ok(trap.woke < 0, 'still waiting');
});

test('the fire spill burns whoever stands in it, again and again', () => {
  const g = setup(170);
  lay(g, 'fireSpill', g.players[1].x);
  const hits = run(g, '', 110).filter((m) => m === 'fireSpill');
  assert.ok(hits.length >= 3, hits.join(' '));
});

test('Juggler\'s Toss (236): a high lob, 90 / 200 / 320 px by button, that hits and sets off a spill it lands on', () => {
  for (const [b, gap] of [['L', 90], ['M', 200], ['H', 320]]) {
    const g = setup(gap);
    assert.ok(run(g, `2 3 6+${b}`, 90).includes(`tossBottle${b}`), b);
  }
  const g = setup(900);
  lay(g, 'fireSpill', g.players[0].x + px(200));
  assert.ok(run(g, '2 3 6+M', 90).includes('react:flameGeyser'), 'on the fire spill');
});

test('Flask Swat (6S, owner Nov 30): knocks the tossed bottle out of the air into the last vial\'s power', () => {
  const swat = (vial, gap = 600) => {
    const g = setup(gap); g.players[0].vars.lastVial = vial;
    const log = run(g, '2 3 6+L 5*44 6+S', 60);
    return { g, log, swatted: !g.projectiles.some((q) => q.kind.startsWith('tossBottle')) };
  };
  let r = swat(1);
  assert.ok(r.g.projectiles.some((q) => q.kind === 'lavaOrb' || q.kind === 'fireSpill'), 'fire: the lava orb');
  r = swat(2, 400);
  assert.ok(r.log.includes('icePillar'), 'frost: the ice pillar erupts under them');
  r = swat(3);
  assert.ok(r.g.players[0].vars.hexArms > 300, 'hex: his arms are empowered');
  r = swat(4, 180);
  assert.ok(r.log.includes('swatBlast') && r.log.includes('swatBlast2'), `blast: two explosions (${r.log.join(' ')})`);
  const g = setup(250); run(g, '6+S', 4);
  assert.equal(g.players[0].state, 'flaskSwat', '6S is the swat');
  const h = setup(250); run(h, '5+S', 4);
  assert.equal(h.players[0].state, '5S', '5S is still the launcher');
});

test('Bull Rush (214) takes up a spill it runs through: fire launches, frost slides', () => {
  for (const [kind, el, reaction] of [['fireSpill', 'Fire', 'hitAir'], ['frostSlick', 'Frost', 'slide']]) {
    const g = setup(330);
    lay(g, kind, g.players[0].x + px(120));
    const log = run(g, '2 1 4+H', 60);
    assert.ok(log.includes(`bullRush${el}H`), `${el}: ${log.join(' ')}`);
    assert.equal(g.players[1].state, reaction, el);
    assert.equal(g.projectiles.length, 0, 'the spill is used up');
  }
  const g = setup(200); // L's short charge (hitbox trimmed to the drawn shoulder, Nov 30)
  assert.deepEqual(run(g, '2 1 4+L', 50), ['bullRushL'], 'no spill: the plain charge');
});

test('Feral is put away for later (owner, Dec 7): 22R with a full Fume does nothing, the Feral and Fume counters are hidden, and the drink and Feral moves are kept in the file', () => {
  const g = setup(900), p = g.players[0];
  p.vars.fume = 5;
  run(g, '2 5 2+R', 20);
  assert.notEqual(p.state, 'drink');
  assert.equal(p.vars.feral, 0);
  const raw = loadJSON(FILE);
  const drink = raw.moves.find((m) => m.id === 'drink');
  assert.ok(drink && !drink.input && drink.parkedInput === '22R', 'kept, with its input parked');
  assert.ok(L.states.feralIdle && L.states.feral5L, 'the Feral moves are still there');
  assert.equal(raw.mechanic.vars.feral.show, false);
  assert.equal(raw.mechanic.vars.fume.show, false);
});

test('Feeding Frenzy: 5M, then Frenzy twice in one combo (two ground bounces); a third spikes them down with no bounce', () => {
  const g = setup(140), p = g.players[0], o = g.players[1];
  p.vars.feral = 720;
  const hits = [];
  let uses = 0;
  const first = script('5+M 5*12 2 3 6+M');
  for (let i = 0; i < 320; i++) {
    let raw = first[i] ?? 0;
    if (i >= first.length && p.state === 'feralIdle' && o.combo && uses < 2) { for (const r of script('2 3 6+M')) { step(g, [r, 0], W); for (const c of g.cues) if (HIT.includes(c.type) && c.p === 0) hits.push(`${c.move}#${o.combo?.hits}`); } uses++; continue; }
    step(g, [raw, 0], W);
    for (const c of g.cues) if (HIT.includes(c.type) && c.p === 0) hits.push(`${c.move}#${o.combo?.hits}`);
  }
  assert.deepEqual(hits.map((h) => h.split('#')[0]), ['feral5M', 'frenzyM', 'frenzyM', 'frenzyM', 'frenzyM', 'frenzyM', 'frenzyM'], hits.join(' '));
  assert.deepEqual(hits.map((h) => +h.split('#')[1]), [1, 2, 3, 4, 5, 6, 7], 'one combo throughout');
  assert.equal(L.states.frenzyM.move.bounceLimit, 2);
});

test('Bottle Service: the command grab smashes the last vial he broke; Feral has no command grab (owner, Dec 3)', () => {
  let g = setup(80);
  assert.deepEqual(run(g, '4 1 2 3 6+H', 60), ['bottleRed', 'bottleSmashRed']);
  g = setup(80); g.players[0].vars.lastVial = 2;
  assert.deepEqual(run(g, '4 1 2 3 6+H', 60), ['bottleBlue', 'bottleSmashBlue']);
  g = setup(80); g.players[0].vars.feral = 700;
  run(g, '4 1 2 3 6+H', 90);
  assert.ok(!/^(maul|bottle)/.test(g.players[0].state) && !L.states.maul && !L.states.maulSavage, 'no Maul');
});

test('supers: Last Call hits five times; Vial Barrage throws four vials then the giant flask, and (Feral put away, owner Dec 7) he is himself at the end', () => {
  let g = setup(80); g.players[0].meter = 40000;
  assert.equal(run(g, '2 3 6 2 3 6+S', 120).filter((x) => x === 'cocktail').length, 5);
  g = setup(250); const p = g.players[0]; p.meter = 40000;
  const log = run(g, '2 1 4 2 1 4+S', 280);
  for (const v of ['barrageRed', 'barrageBlue', 'barragePurple', 'barrageOrange', 'grandFlask']) assert.ok(log.includes(v), `${v}: ${log.join(' ')}`);
  assert.ok(log.filter((x) => x === 'grandBlast').length >= 3, 'the explosion hits several times');
  assert.equal(p.state, 'idle');
  assert.equal(p.vars.feral, 0, 'not Feral');
});

test('j.S Cannonball Drop (owner, Nov 30): falls straight down, hits on the way, then a low shockwave on landing', () => {
  const g = setup(60);
  const log = run(g, '8 8*16 5+S', 70);
  assert.ok(log.includes('j.S'), log.join(' '));
  assert.ok(log.includes('cannonImpact'), 'the landing shockwave hits too');
  assert.equal(L.states.cannonImpact.move.guard, 'low');
});

test('Rite lockout (owner, Nov 30): after any Rite move, no other Rite for 1.5 seconds', () => {
  const g = setup(800);
  run(g, '5+R 5*30 2+R 5*30 4+R', 10);
  assert.ok(g.projectiles.length && g.projectiles.every((q) => q.kind === 'wispOrb'), 'only the first Rite came out');
  run(g, '5*40 2+R', 30);
  assert.ok(g.projectiles.some((q) => q.kind === 'iceLance'), 'and the next one once the lockout is over');
  const h = setup(800);
  run(h, '5+R 5*30 2 3 6+L', 10);
  assert.ok(!h.projectiles.some((q) => q.kind.startsWith('tossBottle')), 'no toss right after a vial (owner, Nov 30)');
  const k = setup(800);
  run(k, '2 3 6+L 5*40 5+R', 30);
  assert.ok(!k.projectiles.some((q) => q.kind === 'wispOrb'), 'and no vial right after a toss');
});

test('air specials (owner, Nov 30): j.236 Air Toss lands 150 / 250 / 350 px ahead and sets off a spill; j.214 Flying Lariat; Feral j.214 Sky Pounce', () => {
  for (const [b, gap] of [['L', 150], ['M', 250], ['H', 350]]) assert.ok(run(setup(gap), `8 8*10 2 3 6+${b}`, 70).includes(`airBottle${b}`), b);
  assert.ok(run(setup(260), '9 9*6 2 1 4+L', 60).includes('airLariatL'));
  const g = setup(220); g.players[0].vars.feral = 700;
  assert.ok(run(g, '9 9*8 2 1 4+H', 60).includes('skyPounceH'));
});

test('Feral additions (owner, Nov 30): Black Howl, Ground Rend, Plummet Claw, Skyward Rend 4H, Whirling Rake j.S; his Feral moves work from the first frame of a 13-second Feral', () => {
  const at = (gap, feral) => { const g = setup(gap); g.players[0].vars.feral = feral; return g; };
  assert.ok(run(at(120, 780), '5+L', 20).includes('feral5L'), 'a Feral normal right after drinking (780 frames left)');
  let g = at(200, 700);
  assert.ok(run(g, '5+R', 40).includes('feralHowl'));
  assert.ok(g.players[0].vars.cdHowl > 0, 'on its own cooldown');
  assert.ok(run(at(400, 700), '2+R', 70).includes('rendWave'), 'the rend wave travels along the floor');
  assert.ok(run(at(260, 700), '9 9*8 5*4 9+R', 60).includes('feralDive'), 'the dive from the air');
  g = at(120, 700); run(g, '4+H', 5);
  assert.equal(g.players[0].state, 'feral4H', '4H in Feral is Skyward Rend');
  g = at(120, 0); run(g, '4+H', 5);
  assert.equal(g.players[0].state, 'backHeavy', 'and the Bear Trap otherwise');
  assert.ok(run(at(200, 700), '9 9*8 5*2 5+S', 50).includes('feralJS'));
  assert.ok(run(at(60, 0), '8 8*16 5+S', 50).includes('j.S'), 'and the Cannonball otherwise (it drops straight down)');
});

test('throws: the forward throw hits twice (owner, Dec 1: the bottle smash, then the kick), the back suplex lands, and the back throw swaps sides', () => {
  let g = setup(60);
  const hp = g.players[1].health;
  assert.deepEqual(run(g, '6+H', 70), ['6H', '6H'], 'the bottle smash, then the kick');
  assert.ok(g.players[1].health < hp, 'the throw did damage');
  g = setup(60);
  assert.deepEqual(run(g, '4+H', 70), ['4H']);
  assert.ok(g.players[0].x > g.players[1].x, 'sides swapped');
});

test('5M is the Thrust Kick again (owner, later Dec 7: "i dont like the chop"), faster: the kick drawing (6th of 10) on its first active frame, lands from 80 to 140 px', () => {
  const m = W.chars[0].states['5M'].move;
  const sp = loadJSON(FILE).moves.find((x) => x.id === '5M').sprite;
  assert.equal(sp.image, 'sheets/n9-5M.png');
  assert.equal(sp.holds.slice(0, 5).reduce((a, b) => a + b, 0), m.startup - 1, 'the kick drawing starts on the first hit frame');
  assert.equal(m.startup, 12, 'faster than the first Thrust Kick (19)');
  for (const gap of [80, 110, 140]) {
    const g = setup(gap);
    assert.deepEqual(run(g, '5+M', 40), ['5M'], `one hit from ${gap} px`);
  }
});

test('2M is the Lunging Low Claw again, as two hits (owner, Dec 7: "make his 2M the previous one ... a 2 hitting move"): the lunge (3rd of 7) on the first active frame, the floor rake (4th) on the second hit and held longest; both land low from 60 to 150 px', () => {
  const m = W.chars[0].states['2M'].move;
  const mv = loadJSON(FILE).moves.find((x) => x.id === '2M'), sp = mv.sprite;
  assert.equal(sp.image, 'sheets/n9-2M.png');
  assert.equal(sp.count, 7);
  assert.equal(m.guard, 'low');
  assert.equal(sp.holds.slice(0, 2).reduce((a, b) => a + b, 0), m.startup - 1, 'the lunge starts on the first hit frame');
  const x = mv.timeline.find((e) => e.hit);
  assert.equal(sp.holds.slice(0, 3).reduce((a, b) => a + b, 0), x.from, 'the rake drawing starts on the second hit');
  assert.equal(sp.holds[3], Math.max(...sp.holds), 'the rake is the longest hold');
  for (const gap of [60, 100, 150]) {
    const g = setup(gap);
    assert.deepEqual(run(g, '2+M', 45), ['2M', '2M'], `both hits from ${gap} px`);
  }
});

test('2H has no slash effect (owner, later Dec 7)', () => {
  const tl = loadJSON(FILE).moves.find((x) => x.id === '2H').timeline || [];
  assert.ok(!tl.some((e) => e.fx), 'no fx on 2H');
});

test('5H is the Hammer Blow (owner, Dec 5): one hit, the smash drawing (9th of 11) on its first active frame, lands from 80 to 140 px', () => {
  const def = W.chars[0], m = def.states['5H'];
  const holds = m.sprite?.holds || m.anim?.holds || [3, 2, 2, 2, 2, 2, 3, 3, 3, 12, 8];
  assert.equal(holds.length, 11, 'all 11 drawings');
  assert.equal(holds.slice(0, 8).reduce((a, b) => a + b, 0), m.move.startup - 1, 'the smash drawing starts on the first hit frame');
  for (const gap of [80, 110, 140]) {
    const g = setup(gap);
    assert.deepEqual(run(g, '5+H', 50), ['5H'], `one hit from ${gap} px`);
  }
});

test('4H is the Thunder Clap (owner, Dec 7): a big rear-back, then a forward clap with a shockwave; the clap drawing on the first hit frame, and a hit crumples them', () => {
  const st = L.states.backHeavy, m = st.move;
  const sp = loadJSON(FILE).moves.find((x) => x.id === 'backHeavy').sprite;
  assert.equal(sp.image, 'sheets/n9-4H-clap.png', 'the owner\'s forward Thunder Clap drawings (645, 647, 644, 646), 9 of them');
  assert.equal(sp.count, 9);
  assert.equal(sp.holds.slice(0, 4).reduce((a, b) => a + b, 0), m.startup - 1, 'the clap drawing (5th) starts on the first hit frame');
  assert.ok(sp.holds[5] === Math.max(...sp.holds), 'the pose right after the clap is the longest hold');
  assert.equal(sp.holds.reduce((a, b) => a + b, 0), m.startup + m.active + m.recovery, 'the drawings last exactly as long as the move');
  assert.ok(st.frames[m.startup - 1].hit.length > 0, 'it hits on the clap');
  for (const gap of [140, 170]) { // closer than that, 4H is his back throw
    const g2 = setup(gap); const states = [];
    const a = script('4+H'); for (let i = 0; i < a.length + 40; i++) { step(g2, [a[i] ?? 0, 0], W); states.push(g2.players[1].state); }
    assert.ok(states.includes('crumple'), `crumples from ${gap} px (${[...new Set(states)].join(' ')})`);
  }
});

test('his new moves are drawn the size of the rest of him (owner, Dec 5: "fix the size issue"): the Dec 5 sheets are cut at 186, not 172', () => {
  const cut = readFileSync('scripts/largos-new-cut.py', 'utf8');
  for (const n of ['n9-5M', 'n9-5H', 'n9-4H']) assert.match(cut, new RegExp(`'${n}':[^\\n]*\\('px', 0, 186\\)`), n);
});

test('his new idle is the owner\'s video (Dec 5): 5 drawings played there and back, 15 / 5 / 5 / 5 / 15 / 5 / 5 / 5, one second a loop', () => {
  const sp = loadJSON(FILE).moves.find((x) => x.id === 'idle').sprite;
  assert.equal(sp.image, 'sheets/n9-idle.png');
  assert.deepEqual(sp.holds, [15, 5, 5, 5, 15, 5, 5, 5]);
});

test('j.H is the new Axe-Handle Smash (owner, Dec 5): 9 drawings, the smash with its smear on the first hit frame, the drawings last as long as the move', () => {
  const st = L.states['j.H'], m = st.move;
  const sp = loadJSON(FILE).moves.find((x) => x.id === 'j.H').sprite;
  assert.equal(sp.image, 'sheets/n9-jH.png');
  assert.equal(sp.holds.length, 9);
  assert.equal(sp.holds.slice(0, 4).reduce((a, b) => a + b, 0), m.startup - 1, 'the smash drawing starts on the first hit frame');
  assert.equal(sp.holds.reduce((a, b) => a + b, 0), m.startup + m.active + m.recovery);
  assert.ok(st.frames[m.startup - 1].hit.length > 0, 'it hits on the smash');
});

test('the Dec 5 idle and 2L are cut the same size as his other new moves (his claw stance at 186)', () => {
  const cut = readFileSync('scripts/largos-new-cut.py', 'utf8');
  for (const n of ['n9-idle', 'n9-2L']) assert.match(cut, new RegExp(`'${n}':[^\\n]*\\('px', [0-9]+, 186\\)`), n);
});

test('2L is the owner\'s slide kick (Dec 5, pictures 622-628) and 2H his spinning sweep (630-638): the hit drawing starts on the first hit frame, the drawings last as long as the move', () => {
  for (const [id, img, hitAt] of [['2L', 'sheets/n9-2L.png', 2], ['2H', 'sheets/n9-2H.png', 5]]) {
    const st = L.states[id], m = st.move;
    const sp = loadJSON(FILE).moves.find((x) => x.id === id).sprite;
    assert.equal(sp.image, img, id);
    assert.equal(sp.holds.slice(0, hitAt).reduce((a, b) => a + b, 0), m.startup - 1, `${id}: hit drawing on the first hit frame`);
    assert.equal(sp.holds.reduce((a, b) => a + b, 0), m.startup + m.active + m.recovery, id);
  }
  const dash = loadJSON(FILE).moves.find((x) => x.id === 'dashF').sprite;
  assert.equal(dash.image, 'sheets/n12-dash.png', 'the dash keeps its own drawings (622-629 are 2L; the dash is the owner drawings 696/697, Dec 8)');
});

test('j.H is drawn the size of the rest of him (owner, Dec 5: "fix his size for his j.H"): cut at 190, measured by his vials against the idle', () => {
  assert.match(readFileSync('scripts/largos-new-cut.py', 'utf8'), /'n9-jH':[^\n]*\('px', 0, 190\)/);
});

test('his S moves set off his spills (owner, Dec 1): the Flask Slam (5S) on a fire spill in front of him makes a Flame Geyser', () => {
  const g = setup(300);
  g.projectiles.push({ owner: 0, kind: 'fireSpill', x: g.players[0].x + px(60), y: 0, facing: 1, age: 0, hit: 0 });
  const log = run(g, '5+S', 20);
  assert.ok(log.includes('react:flameGeyser'), `the slam set off the spill (${log.join(' ')})`);
  const g2 = setup(300);
  assert.ok(!run(g2, '5+S', 20).some((x) => x.startsWith('react:')), 'nothing to set off, nothing happens');
});

test('236H cancels into 6S (owner, Dec 1): the snatch catches his own tossed bottle and turns it into the last vial used', () => {
  const g = setup(400);
  g.players[0].vars.lastVial = 1; // fire
  const a = script('2 3 6+H');
  const log = [];
  for (let i = 0; i < 60; i++) {
    const t = i - a.length;
    const raw = i < a.length ? a[i] : t === 14 ? script('6+S')[0] : 0; // 6S once the bottle is out and rising
    step(g, [raw, 0], W);
    if (g.players[0].state === 'flaskSwat') log.push('swat');
    if (g.projectiles.some((p) => p.owner === 0 && p.kind === 'lavaOrb')) log.push('lava');
  }
  assert.ok(log.includes('swat'), '6S came out of the toss');
  assert.ok(log.includes('lava'), 'the snatched bottle became the fire vial\'s Lava Orb');
});

// The imp corner man (owner, Dec 3): R orders it; it floats behind him and does the throwing.
test('the imp: 4R Hex Spiral hits from across the screen; 214R posts it ahead and the next order comes from there; 214R again calls it back', () => {
  const g = setup(400);
  assert.ok(run(g, '4+R', 70).includes('hexSpiral'), 'the spiral drills 400 px across');
  const h = setup(900), p = h.players[0];
  run(h, '2 1 4+R', 30);
  assert.equal(p.vars.impPosted, 1);
  assert.ok(Math.abs(p.puppet.x - (p.x + px(260))) < px(4), 'it holds a spot 260 px ahead');
  const r5 = script('5+R'), from = [];
  for (let i = 0; i < 40; i++) { step(h, [r5[i] ?? 0, 0], W); for (const c of h.cues) if (c.type === 'spawn' && c.name === 'wispOrb') from.push(c.x); }
  assert.equal(from.length, 2);
  assert.ok(from.every((x) => Math.abs(x - (p.x + px(260))) < px(4)), 'the wisp fires from the post');
  run(h, '5*95 2 1 4+R', 30);
  assert.equal(p.vars.impPosted, 0);
  assert.ok(Math.abs(p.puppet.x - p.x) < px(130), 'back beside him (as far behind as the screen allows)');
});

test('the imp: an order still in hand is dropped when Largos is hit', () => {
  // Largos orders 2 frames after Avner presses L: Avner's jab (Moon kit, Dec 4) hits on its frame 7, before the throw.
  const g = setup(110), a = script('5+L'), r = script('5 5 5+R');
  const log = [];
  for (let i = 0; i < 40; i++) { step(g, [i < r.length ? r[i] : 0, i < a.length ? a[i] : 0], W); for (const c of g.cues) log.push(c.type); }
  assert.ok(log.includes('puppetCancel'), log.join(' '));
  assert.ok(!g.projectiles.some((q) => q.kind === 'wispOrb'), 'no orb');
});

test('the imp: three hits put it back in the belt for 5 seconds (no orders meanwhile), then it comes back', () => {
  const g = setup(200), p = g.players[0], o = g.players[1], q = p.puppet, L5 = script('5+L')[0];
  Object.assign(q, { posted: 1, px: o.x - px(60), py: px(110), x: o.x - px(60), y: px(110) });
  for (let i = 0; i < 160 && q.down === 0; i++) step(g, [0, i % 26 === 0 ? L5 : 0], W);
  assert.ok(q.down > 250, 'knocked out');
  assert.equal(p.vars.impOut, 0);
  run(g, '5+R', 20);
  assert.ok(!g.projectiles.some((r) => r.kind === 'wispOrb'), 'no orders while it is out');
  run(g, '', 300);
  assert.equal(p.vars.impOut, 1);
  assert.equal(q.hp, 3);
});

test('Feral 2M and 2H lunge forward (owner, Dec 3: "extend out further"): 2M hits from 230 px apart, 2H from 200', () => {
  const at = (gap) => { const g = setup(gap); g.players[0].vars.feral = 700; return g; };
  assert.ok(run(at(230), '2+M', 40).includes('feral2M'));
  assert.ok(run(at(200), '2+H', 50).includes('feral2H'));
});

// Owner, Dec 3 adjustments.
test('jumps (owner, Dec 3): the normal jump a little lower, the super jump a lot lower, still higher than the normal one', () => {
  const S = L.stats, apex = (v) => { let y = 0, h = 0; while (v > 0) { y += v; v -= S.gravity; h = Math.max(h, y); } return h / px(1); };
  const n = apex(S.jumpUp), sj = apex(S.superJumpUp);
  assert.ok(n < 151 && n > 120, `jump ${n} px`);
  assert.ok(sj < 230 && sj > n + 30, `super jump ${sj} px, jump ${n}`);
});

test('Feral (owner, Dec 3): no walking (forward or back he stands in his stance and dashes instead), no Feral walk states', () => {
  const g = setup(400), p = g.players[0]; p.vars.feral = 900;
  for (const d of ['6', '4']) {
    run(g, `${d}*20`);
    assert.equal(p.state, 'feralIdle', `holding ${d}`);
    assert.equal(p.x, -px(200), 'he does not move');
  }
  assert.ok(!L.states.feralWalkF && !L.states.feralWalkB);
  run(g, '6 5 6', 6);
  assert.equal(p.state, 'feralDash', 'the dash still works');
});

test('the imp stays on screen (owner, Dec 3): behind Largos at the edge of the view it is eased back in, never snapped', async () => {
  const { viewBounds } = await import('../src/core/puppet.js');
  const g = setup(800), p = g.players[0], q = p.puppet, V = L.puppet.view;
  let last = q.x;
  for (let i = 0; i < 60; i++) {
    step(g, [0, 0], W);
    assert.ok(Math.abs(q.x - last) <= px(80), 'no jump');
    last = q.x;
  }
  const [l, r, top] = viewBounds(g, W, V);
  assert.ok(q.x >= l + px(V.edge[0]) - px(2) && q.x <= r - px(V.edge[0]) + px(2), 'inside the view');
  assert.ok(q.y <= top - px(V.edge[1]), 'below the health bars');
});

test('the imp (owner, Dec 3): Hex Spiral lowers it to his stomach first', () => {
  const g = setup(800), p = g.players[0];
  let lowest = 1e9;
  for (const r of script('4+R')) step(g, [r, 0], W);
  for (let i = 0; i < 20; i++) { step(g, [0, 0], W); if (p.puppet.act === 'hexSpiral' && p.puppet.t <= 18) lowest = Math.min(lowest, p.puppet.y); }
  assert.ok(Math.abs(lowest - px(90)) <= px(2), `down to his stomach (${lowest / px(1)} px)`);
});

test('Largos can jump over his opponent, and a jump-in Cannonball crosses them up', () => {
  // Owner, Dec 7: he must be able to jump over and hit from behind. From 70 px apart, a forward jump
  // with j.S late in the jump lands behind Avner. Guarding the old side is hit; guarding the new side blocks.
  const W = loadWorld('data/characters/largos/largos.toska.json', 'data/characters/avner/avner.toska.json');
  W.battle.maxGapUnits = 0;
  const run1 = (guard) => {
    const g = createGame(W); g.players[0].x = -px(35); g.players[1].x = px(35);
    const s = script('9 9*24 5+S'); const log = []; let crossed = false;
    for (let i = 0; i < s.length + 50; i++) {
      step(g, [s[i] ?? 0, i >= s.length - 1 ? script(guard)[0] : 0], W);
      const behind = g.players[0].x > g.players[1].x; if (behind) crossed = true;
      for (const c of g.cues) if (c.move === 'j.S' && ['hit', 'block', 'counter'].includes(c.type)) log.push(c.type + (behind ? '@behind' : ''));
    }
    return { crossed, log };
  };
  const wrong = run1('6'), right = run1('4');
  assert.ok(wrong.crossed && right.crossed, 'he passes over Avner');
  assert.ok(wrong.log.some((x) => x !== 'block@behind' && x.endsWith('@behind')), `guarding the old side is hit from behind: ${wrong.log}`);
  assert.deepEqual(right.log.filter((x) => x.startsWith('block')).length > 0, true, `guarding the new side blocks: ${right.log}`);
  const def = JSON.parse(readFileSync('data/characters/largos/largos.toska.json', 'utf8'));
  assert.ok(!(def.character?.stats ?? def.stats ?? {}).noCrossOver, 'noCrossOver is off');
});

test('others can still jump over Largos', () => {
  const W = loadWorld('data/characters/avner/avner.toska.json', 'data/characters/largos/largos.toska.json');
  W.battle.maxGapUnits = 0;
  const g = createGame(W); g.players[0].x = -px(60); g.players[1].x = px(60);
  const a = script('2 8 9*60'); let crossed = false;
  for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); if (g.players[0].x > g.players[1].x) crossed = true; }
  assert.ok(crossed);
});

test('5L > 5M > 5H > 4H > 5S is one combo (owner, Dec 7: "the frame data is off"), with the faster Thrust Kick as 5M, from point blank to 5L\'s far range', () => {
  // the new Backhand (owner, Dec 7) reaches 135 px, so its far range is 135 (was 150 with the old jab)
  for (const gap of [70, 120, 135]) {
    const g = createGame(W); g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2);
    const chain = ['5+L', '5+M', '5+H', '4+H 4*12', '5+S'], hits = [];
    let k = 0, press = script(chain[0]);
    for (let i = 0; i < 260; i++) {
      step(g, [press.length ? press.shift() : 0, 0], W);
      for (const c of g.cues) if (HIT.includes(c.type) && c.p === 0) {
        hits.push(`${c.move}#${g.players[1].combo?.hits}`);
        if (k + 1 < chain.length && !press.length) press = script(`5*4 ${chain[++k]}`);
      }
    }
    assert.deepEqual(hits, ['5L', '5M', '5H', 'backHeavy', '5S'].map((m, i) => `${m}#${i + 1}`), `from ${gap} px`);
  }
});

test('the blast imp (owner\'s drawings, Dec 7): drinks where it floats, dives, is gone inside its explosion, then pops back out of the smoke', () => {
  const g = setup(160), p = g.players[0], q = p.puppet, seen = [];
  const a = script('6+R');
  let x0 = null;
  for (let i = 0; i < 70; i++) {
    step(g, [a[i] ?? 0, 0], W);
    if (q.act === 'blastBurst') {
      if (q.t === 1) x0 = q.x;
      if (q.t === 6) assert.equal(q.x, x0, 'it drinks in place before the dive');
      seen.push(puppetPose(p, W.chars[0]) ? 1 : 0);
    }
  }
  const gone = seen.indexOf(0), back = seen.indexOf(1, gone);
  assert.ok(gone > 0 && back > gone, `hidden from the burst, then back (${seen.join('')})`);
  assert.equal(back - gone, 14, 'inside the explosion for 14 frames');
});

test('Cork Popper is two hits (owner, Dec 8: "make his cork popper a 2 hitting move"): the uppercut on its first active frame, then the stretch drawing pops them up; L, M and H all land both from close', () => {
  for (const k of ['L', 'M', 'H']) {
    const mv = loadJSON(FILE).moves.find((x) => x.id === 'cork' + k), sp = mv.sprite;
    const x = mv.timeline.find((e) => e.hit);
    assert.equal(sp.holds.slice(0, 2).reduce((a, b) => a + b, 0), mv.startup - 1, `${k}: the uppercut drawing on the first hit frame`);
    assert.equal(sp.holds.slice(0, 3).reduce((a, b) => a + b, 0), x.from, `${k}: the stretch drawing on the second hit`);
    assert.ok(!mv.launch && x.hitProps.launch, `${k}: only the second hit launches`);
    for (const gap of [60, 100]) {
      const g = setup(gap);
      assert.deepEqual(run(g, `6 2 3+${k}`, 45), ['cork' + k, 'cork' + k], `${k}: both hits from ${gap} px`);
    }
  }
});

test('Flask Swat ice pillar (owner, Dec 8: "the ice pillar isnt homing"): it follows the opponent along the floor while it forms, then erupts under them and stays put', () => {
  const g = setup(400); g.players[0].vars.lastVial = 2;
  const a = script('2 3 6+L 5*44 6+S');
  let seen = null;
  for (let i = 0; i < a.length + 40; i++) {
    step(g, [a[i] ?? 0, i >= 50 ? script('6')[0] : 0], W);   // the opponent walks away (toward his own side) as it forms
    const q = g.projectiles.find((x) => x.kind === 'icePillar');
    if (q && q.age === 6) seen = { pillar: q.x, opp: g.players[1].x };
    if (q && q.age === 12) assert.equal(q.x, seen.pillar, 'it stops following once it erupts');
  }
  assert.ok(seen, 'the pillar came out');
  assert.ok(Math.abs(seen.pillar - seen.opp) <= px(16), `it is under them when it erupts (${seen.pillar / 100} vs ${seen.opp / 100})`);
});
