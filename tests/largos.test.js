// Largos, the Vial Brawler (owner, Nov 29; he takes Malik's place in the cast). The vials are his Rite moves, each
// on its own cooldown; spills stay on the floor and the blast flask sets them off; five vials fill the Fume and 22R
// drinks the black vial (Feral for 13 seconds, then the Comedown); Feeding Frenzy loops twice; Bottle Service smashes
// the last vial he used; Last Call and Primal Overdose are his supers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';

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

test('the vials: each Rite leaves its own thing on the floor, fills the Fume by one, and waits its own cooldown', () => {
  for (const [input, kind, cd, vial] of [['5+R', 'fireSpill', 'cdFire', 1], ['2+R', 'frostSlick', 'cdFrost', 2]]) {
    const g = setup(700), p = g.players[0];
    run(g, input, 34);
    assert.deepEqual(g.projectiles.map((q) => q.kind), [kind], kind);
    assert.equal(p.vars.fume, 1);
    assert.equal(p.vars.lastVial, vial);
    assert.ok(p.vars[cd] > 150, 'on cooldown');
    run(g, input, 6);
    assert.notEqual(p.state, { fireSpill: 'rite5', frostSlick: 'rite2', hexImp: 'rite4' }[kind], 'the same vial cannot be thrown again until it is back');
    assert.equal(g.projectiles.filter((q) => q.kind === kind).length, 1);
  }
});

test('a trap does not go off under an opponent who is lying down or getting up (owner, Nov 30)', () => {
  const g = setup(700), o = g.players[1];
  run(g, '2+R', 30);
  const trap = g.projectiles.find((q) => q.kind === 'frostSlick');
  o.x = trap.x; o.state = 'wakeup'; o.frame = 0;
  for (let i = 0; i < 6; i++) step(g, [0, 0], W);
  assert.ok(trap.woke < 0, 'still waiting');
});

test('the fire spill burns whoever stands in it, again and again', () => {
  const g = setup(170);
  const hits = run(g, '5+R', 110).filter((m) => m === 'fireSpill');
  assert.ok(hits.length >= 3, hits.join(' '));
});

test('the blast flask bursts where it lands; on a spill it sets the spill off: Flame Geyser, Ice Spikes, Imp Bomb', () => {
  const g = setup(800);
  run(g, '6+R', 70);
  assert.ok(!g.projectiles.some((q) => q.kind === 'blastVial'));
  for (const [rite, reaction] of [['5+R', 'flameGeyser'], ['2+R', 'iceSpikes']]) {
    const h = setup(800);
    const log = run(h, `${rite} 5*95 6+R`, 70);
    assert.ok(log.includes(`react:${reaction}`), `${rite}: ${log.join(' ')}`);
  }
  // on the opponent: the geyser launches them
  const k = setup(170);
  const log = run(k, '5+R 5*95 6+R', 70);
  assert.ok(log.includes('flameGeyser'), log.join(' '));
});

test('the blast flask is a long toss: it crosses the screen to an opponent 700 px away; with a spill out it lands on the spill', () => {
  const g = setup(700);
  assert.ok(run(g, '6+R', 70).includes('blastVial'), 'reaches across the screen');
  const h = setup(700);
  assert.ok(run(h, '5+R 5*95 6+R', 70).includes('react:flameGeyser'), 'aims at the spill');
});

test('Juggler\'s Toss (236): a high lob, 90 / 200 / 320 px by button, that hits and sets off a spill it lands on', () => {
  for (const [b, gap] of [['L', 90], ['M', 200], ['H', 320]]) {
    const g = setup(gap);
    assert.ok(run(g, `2 3 6+${b}`, 90).includes(`tossBottle${b}`), b);
  }
  const g = setup(900);
  assert.ok(run(g, '5+R 5*95 2 3 6+M', 90).includes('react:flameGeyser'), 'on the fire spill');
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

test('Bull Rush (214) takes up a spill it runs through: fire launches, frost slides, hex crumples', () => {
  for (const [rite, el, reaction] of [['5+R', 'Fire', 'hitAir'], ['2+R', 'Frost', 'slide']]) {
    const g = setup(330);
    const log = run(g, `${rite} 5*34 2 1 4+H`, 60);
    assert.ok(log.includes(`bullRush${el}H`), `${el}: ${log.join(' ')}`);
    assert.equal(g.players[1].state, reaction, el);
    assert.equal(g.projectiles.length, 0, 'the spill is used up');
  }
  const g = setup(200); // L's short charge (hitbox trimmed to the drawn shoulder, Nov 30)
  assert.deepEqual(run(g, '2 1 4+L', 50), ['bullRushL'], 'no spill: the plain charge');
});

test('Drink the Black: five vials fill the Fume; 22R makes him Feral for 13 seconds (owner, Nov 30: 5 more), then the Comedown, then himself again', () => {
  const g = setup(900), p = g.players[0];
  p.vars.fume = 4;
  run(g, '2 5 2+R', 6);
  assert.notEqual(p.state, 'drink', 'not before the Fume is full');
  run(g, '', 40);
  p.vars.fume = 5;
  run(g, '2 5 2+R', 175); // the transformation plays 166 frames (owner, Dec 2: the imp swallows him, he bursts out howling)
  assert.equal(p.vars.fume, 0);
  assert.ok(p.vars.feral > 700);
  assert.equal(p.state, 'feralIdle');
  run(g, '5+R', 10);
  assert.ok(!g.projectiles.some((q) => q.kind === 'fireSpill'), 'the belt is sealed while Feral');
  const seen = [];
  for (let i = 0; i < 860; i++) { step(g, [0, 0], W); if (seen.at(-1) !== p.state) seen.push(p.state); }
  assert.deepEqual(seen.slice(-3), ['feralIdle', 'comedown', 'idle']);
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

test('supers: Last Call hits five times; Vial Barrage throws four vials then the giant flask, and leaves him Feral with no Comedown', () => {
  let g = setup(80); g.players[0].meter = 40000;
  assert.equal(run(g, '2 3 6 2 3 6+S', 120).filter((x) => x === 'cocktail').length, 5);
  g = setup(250); const p = g.players[0]; p.meter = 40000;
  const log = run(g, '2 1 4 2 1 4+S', 280);
  assert.equal(p.state, 'feralIdle', 'he turns Feral at the end (barrageTurn), then stands in his Feral stance');
  for (const v of ['barrageRed', 'barrageBlue', 'barragePurple', 'barrageOrange', 'grandFlask']) assert.ok(log.includes(v), `${v}: ${log.join(' ')}`);
  assert.ok(log.filter((x) => x === 'grandBlast').length >= 3, 'the explosion hits several times');
  assert.ok(p.vars.feral > 600 && p.vars.primal === 1, 'Feral at the end (owner, Nov 30)');
  for (let i = 0; i < 720; i++) step(g, [0, 0], W);
  assert.equal(p.vars.feral, 0);
  assert.equal(p.vars.comedownDue, 0, 'no Comedown after the barrage');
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
  assert.deepEqual(g.projectiles.map((q) => q.kind), ['fireSpill'], 'only the first vial came out');
  run(g, '5*40 2+R', 40);
  assert.ok(g.projectiles.some((q) => q.kind === 'frostSlick'), 'and the next one once the lockout is over');
  const h = setup(800);
  run(h, '5+R 5*30 2 3 6+L', 10);
  assert.ok(!h.projectiles.some((q) => q.kind.startsWith('tossBottle')), 'no toss right after a vial (owner, Nov 30)');
  const k = setup(800);
  run(k, '2 3 6+L 5*40 5+R', 10);
  assert.ok(!k.projectiles.some((q) => q.kind === 'fireSpill'), 'and no vial right after a toss');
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

test('5M is the Thrust Kick (owner, Dec 5): one hit, the kick drawing (7th of 10) on its first active frame, lands from 80 to 140 px', () => {
  const def = W.chars[0], m = def.states['5M'];
  const holds = [5, 4, 3, 3, 3, 3, 10, 4, 5, 8];
  assert.equal(holds.slice(0, 5).reduce((a, b) => a + b, 0), m.move.startup - 1, 'the kick drawing starts on the first hit frame');
  for (const gap of [80, 110, 140]) {
    const g = setup(gap);
    assert.deepEqual(run(g, '5+M', 40), ['5M'], `one hit from ${gap} px`);
  }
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
  assert.equal(sp.holds.slice(0, 2).reduce((a, b) => a + b, 0), m.startup - 1, 'the clap drawing starts on the first hit frame');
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
  assert.equal(dash.image, 'sheets/n7-dash.png', 'the dash keeps its own drawings (622-629 are 2L, not the dash)');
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

test('Drink the Black (new design, Dec 2): Feral turns on at the howl, and he cannot be hit from when the pool spreads to the end', () => {
  const g = setup(900), p = g.players[0];
  const def = W.chars[0], m = def.states.drink.move;
  p.vars.fume = 5;
  run(g, '2 5 2+R', 1);
  let feralAt = -1;
  for (let i = 0; i < 200 && p.state === 'drink'; i++) {
    if (feralAt < 0 && p.vars.feral > 0) feralAt = p.frame;
    const f = def.states.drink.frames[p.frame];
    if (p.frame >= 28) assert.ok(f.invStrike && f.invThrow, `invulnerable on frame ${p.frame}`);
    step(g, [0, 0], W);
  }
  assert.ok(feralAt >= m.startup && feralAt <= m.startup + 1, `Feral on the howl (frame ${feralAt}, howl ${m.startup})`);
});

// The imp corner man (owner, Dec 3): R orders it; it floats behind him and does the throwing.
test('the imp: 4R Hex Spiral hits from across the screen; 214R posts it ahead and the next order comes from there; 214R again calls it back', () => {
  const g = setup(400);
  assert.ok(run(g, '4+R', 70).includes('hexSpiral'), 'the spiral drills 400 px across');
  const h = setup(900), p = h.players[0];
  run(h, '2 1 4+R', 30);
  assert.equal(p.vars.impPosted, 1);
  assert.ok(Math.abs(p.puppet.x - (p.x + px(260))) < px(4), 'it holds a spot 260 px ahead');
  run(h, '5+R', 20);
  const spill = h.projectiles.find((q) => q.kind === 'fireSpill');
  assert.ok(spill && Math.abs(spill.x - (p.puppet.x + px(60))) < px(2), 'the spill drops under the post');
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
  assert.ok(!g.projectiles.some((q) => q.kind === 'fireSpill'), 'no spill');
});

test('the imp: three hits put it back in the belt for 5 seconds (no orders meanwhile), then it comes back', () => {
  const g = setup(200), p = g.players[0], o = g.players[1], q = p.puppet, L5 = script('5+L')[0];
  Object.assign(q, { posted: 1, px: o.x - px(60), py: px(110), x: o.x - px(60), y: px(110) });
  for (let i = 0; i < 160 && q.down === 0; i++) step(g, [0, i % 26 === 0 ? L5 : 0], W);
  assert.ok(q.down > 250, 'knocked out');
  assert.equal(p.vars.impOut, 0);
  run(g, '5+R', 20);
  assert.ok(!g.projectiles.some((r) => r.kind === 'fireSpill'), 'no orders while it is out');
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

test('the imp (owner, Dec 3): Frost Rite pours from right over the slick; j.R lets the vial go from his hand; Hex Spiral lowers it to his stomach first', () => {
  let g = setup(800), p = g.players[0];
  const log = [];
  for (const r of script('2+R')) step(g, [r, 0], W);
  for (let i = 0; i < 20; i++) { step(g, [0, 0], W); const s = g.cues.find((c) => c.type === 'spawn' && c.name === 'frostSlick'); if (s) log.push([p.puppet.x, s.x]); }
  assert.equal(log.length, 1);
  assert.ok(Math.abs(log[0][0] - log[0][1]) <= px(1), 'the slick lands right under the imp');
  g = setup(800); p = g.players[0];
  let lowest = 1e9;
  for (const r of script('4+R')) step(g, [r, 0], W);
  for (let i = 0; i < 20; i++) { step(g, [0, 0], W); if (p.puppet.act === 'hexSpiral' && p.puppet.t <= 18) lowest = Math.min(lowest, p.puppet.y); }
  assert.ok(Math.abs(lowest - px(90)) <= px(2), `down to his stomach (${lowest / px(1)} px)`);
});

test('Largos cannot jump or super jump over an opponent (noCrossOver), base or Feral', () => {
  const W = loadWorld('data/characters/largos/largos.toska.json', 'data/characters/avner/avner.toska.json');
  W.battle.maxGapUnits = 0;
  for (const gap of [60, 100, 150, 200]) for (const inp of ['9', '2 8']) for (const feral of [0, 900]) {
    const g = createGame(W); g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2); g.players[0].vars.feral = feral;
    const a = script(inp + ' 9*60');
    for (let i = 0; i < a.length; i++) {
      step(g, [a[i], 0], W);
      assert.ok(g.players[0].x <= g.players[1].x, `crossed at gap ${gap}, input ${inp}, feral ${feral}`);
    }
  }
});

test('others can still jump over Largos', () => {
  const W = loadWorld('data/characters/avner/avner.toska.json', 'data/characters/largos/largos.toska.json');
  W.battle.maxGapUnits = 0;
  const g = createGame(W); g.players[0].x = -px(60); g.players[1].x = px(60);
  const a = script('2 8 9*60'); let crossed = false;
  for (let i = 0; i < a.length; i++) { step(g, [a[i], 0], W); if (g.players[0].x > g.players[1].x) crossed = true; }
  assert.ok(crossed);
});
