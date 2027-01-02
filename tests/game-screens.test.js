// Phase 9 pieces outside the core: palettes, stages, and the character-select rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { compileCharacter } from '../src/core/character.js';
import { recolorPixels, recolorRegions, hexToRgb, placeholderColors } from '../src/render/palette.js';
import { createSelectScreen } from '../src/ui/screens/select.js';
import { createStageSelectScreen } from '../src/ui/screens/stage-select.js';
import { framePath, frameAt, crowdFrame, sequenceFrame, cheerWaits } from '../src/render/stage-renderer.js';
import { loadChar, loadJSON, SYSTEM } from './helpers.js';

const AVNER = loadChar('data/characters/avner/avner.toska.json');
const PROTO = loadChar('data/characters/proto/proto.toska.json');

test('a palette swap recolours exactly the base colours and leaves everything else alone', () => {
  const base = ['#d9534f', '#ff8a7a'];
  const alt = ['#3f7fcf', '#8ac2ff'];
  const px = (hex, a = 255) => [...hexToRgb(hex), a];
  const data = new Uint8ClampedArray([...px('#d9534f'), ...px('#ff8a7a', 128), ...px('#000000', 0), ...px('#123456')]);
  const stray = recolorPixels(data, base, alt);
  assert.deepEqual([...data.slice(0, 4)], px('#3f7fcf'));
  assert.deepEqual([...data.slice(4, 8)], px('#8ac2ff', 128), 'alpha kept');
  assert.deepEqual([...data.slice(8, 12)], px('#000000', 0), 'transparent untouched');
  assert.deepEqual([...data.slice(12, 16)], px('#123456'), 'a colour outside the palette is left alone');
  assert.equal(stray, 1, 'and reported');
});

test('a region recolour turns the coat to the new hue, keeps its light and dark, and leaves skin alone', () => {
  const regions = [{ name: 'coat', hue: [175, 228], feather: 10, minSat: 0.12 }];
  const hueOf = ([r, g, b]) => { // degrees, as the recolour reads them
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const teal = [40, 150, 170], darkTeal = [12, 60, 70], skin = [196, 140, 100];
  const data = new Uint8ClampedArray([...teal, 255, ...darkTeal, 255, ...skin, 255, 0, 0, 0, 0]);
  const changed = recolorRegions(data, regions, { coat: { hue: 356 } });
  assert.equal(changed, 2, 'the two coat pixels');
  const lit = [...data.slice(0, 3)], dark = [...data.slice(4, 7)];
  const turn = 356 - (175 + 228) / 2; // the region's centre goes to the new hue; every pixel turns by the same amount
  const near = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) < 3;
  assert.ok(near(hueOf(lit), (hueOf(teal) + turn + 360) % 360), `turned: ${lit}`);
  assert.ok(near(hueOf(dark), (hueOf(darkTeal) + turn + 360) % 360), `turned: ${dark}`);
  assert.ok(lit[0] > lit[1] && lit[0] > lit[2], `red now: ${lit}`);
  assert.equal(Math.max(...lit), Math.max(...teal), 'brightness kept');
  assert.equal(Math.max(...dark), Math.max(...darkTeal), 'the shadow stays a shadow');
  assert.deepEqual([...data.slice(8, 12)], [...skin, 255], 'skin untouched');
  assert.deepEqual([...data.slice(12, 16)], [0, 0, 0, 0], 'transparent untouched');
});

test("Avner's alternate colours shift regions of his idle only; a shift naming no region is an error", () => {
  const p = AVNER.palettes;
  assert.equal(p.colors[0].shift, undefined, 'colour 1 is his drawing as painted');
  assert.ok(p.colors.slice(1).every((s) => s.shift), 'the alternates recolour by region');
  assert.deepEqual(p.regionSheets, ['sheets/idle.png']);
  const file = (palettes) => ({ engine: 'Toska', version: 2, character: { id: 'p', stats: {} }, palettes,
    moves: [{ id: '5L', input: '5L', startup: 3, active: 2, recovery: 5 }] });
  const pal = (shift) => ({ base: ['#ffffff'], regions: [{ name: 'coat', hue: [175, 228] }], colors: [{ colors: ['#ffffff'] }, { name: 'Bad', colors: ['#000000'], shift }] });
  assert.ok(compileCharacter(file(pal({ coat: { hue: 10 } })), SYSTEM).palettes.colors[1].shift);
  assert.throws(() => compileCharacter(file(pal({ hat: { hue: 10 } })), SYSTEM), /Bad.*hat/);
  assert.throws(() => compileCharacter(file(pal({ coat: { hue: 'red' } })), SYSTEM), /hue/);
});

test('every character has at least four colour sets matching its base palette', () => {
  for (const c of [AVNER, PROTO]) {
    assert.ok(c.palettes.colors.length >= 4, c.id);
    for (const set of c.palettes.colors) assert.equal(set.colors.length, c.palettes.base.length);
    assert.equal(placeholderColors(c.palettes, 0).body, c.palettes.base[0], 'colour 1 is the original');
  }
});

test('a broken palette is an error when the character loads', () => {
  const file = (palettes) => ({ engine: 'Toska', version: 2, character: { id: 'p', stats: {} }, palettes,
    moves: [{ id: '5L', input: '5L', startup: 3, active: 2, recovery: 5 }] });
  assert.throws(() => compileCharacter(file({ base: ['#ffffff', '#000000'], colors: [{ name: 'Short', colors: ['#ff0000'] }] }), SYSTEM), /Short.*2/);
  assert.throws(() => compileCharacter(file({ base: ['white'], colors: [{ colors: ['#ff0000'] }] }), SYSTEM), /base/);
  // No palettes at all: the default set.
  assert.ok(compileCharacter(file(undefined), SYSTEM).palettes.colors.length >= 4);
});

test('a moving stage picture shows each drawing for its hold and loops', () => {
  const fr = { from: 'x/', ext: 'jpg', count: 3, hold: 5 };
  assert.equal(framePath(fr, 0), 'x/01.jpg');
  assert.equal(framePath(fr, 2), 'x/03.jpg');
  assert.deepEqual([0, 4, 5, 14, 15, 29].map((t) => frameAt(fr, t)), [0, 0, 1, 2, 0, 2]);
});

test('a crowd piece loops calm, cheers once from the cut-in drawing, then goes back to calm on its first drawing', () => {
  const L = { frames: { from: 'c/', count: 30, hold: 10, start: 10 }, cheer: { frames: { from: 'k/', count: 60, hold: 5 } } };
  assert.deepEqual(crowdFrame(L, 0, null), { set: 'calm', index: 10 }, 'the calm loop begins on its own start drawing');
  assert.deepEqual(crowdFrame(L, 205, null), { set: 'calm', index: 0 }, 'and loops');
  const cheer = { t0: 100, from: 7 };
  assert.deepEqual(crowdFrame(L, 100, cheer), { set: 'cheer', index: 7 });
  assert.deepEqual(crowdFrame(L, 104, cheer), { set: 'cheer', index: 7 });
  assert.deepEqual(crowdFrame(L, 105, cheer), { set: 'cheer', index: 8 });
  assert.deepEqual(crowdFrame(L, 100 + 53 * 5 - 1, cheer), { set: 'cheer', index: 59 }, 'the last cheer drawing');
  assert.deepEqual(crowdFrame(L, 100 + 53 * 5, cheer), { set: 'calm', index: 0 }, 'calm again, from the pose the cheer ends on');
  assert.deepEqual(crowdFrame(L, 100 + 53 * 5 + 10, cheer), { set: 'calm', index: 1 });
});

test('a one-time stage event plays its clips once in order, then loops the last one', () => {
  const seq = [{ from: 'a/', pad: 3, count: 4, hold: 5 }, { from: 'b/', count: 2, hold: 5 }, { from: 'c/', count: 3, hold: 5 }];
  assert.equal(framePath(seq[0], 0), 'a/001.png', 'three-digit names');
  assert.deepEqual(sequenceFrame(seq, 0), { clip: 0, index: 0, into: 0 });
  assert.deepEqual(sequenceFrame(seq, 19), { clip: 0, index: 3, into: 19 });
  assert.deepEqual(sequenceFrame(seq, 20), { clip: 1, index: 0, into: 0 }, 'the second clip follows the first with no gap');
  assert.deepEqual(sequenceFrame(seq, 29), { clip: 1, index: 1, into: 9 });
  assert.deepEqual(sequenceFrame(seq, 30), { clip: 2, index: 0, into: 0 });
  assert.deepEqual(sequenceFrame(seq, 30 + 15 + 5), { clip: 2, index: 1, into: 20 }, 'the last clip loops');
  assert.equal(sequenceFrame(seq, 100000).clip, 2, 'and never goes back');
});

test('the crowd piece nearest a big moment cheers first, the others a few frames later', () => {
  assert.deepEqual(cheerWaits([-340, 360], -200, 9), [0, 9]);
  assert.deepEqual(cheerWaits([-340, 360], 250, 9), [9, 0]);
  assert.deepEqual(cheerWaits([-300, 0, 300], 280, 6), [12, 6, 0]);
  assert.deepEqual(cheerWaits([-340, 360], undefined, 9), [0, 0], 'no place given: all at once');
  assert.deepEqual(cheerWaits([-340, 360], 100, 0), [0, 0], 'no stagger: all at once');
});

test('every stage file is well formed (known layer types, parallax 0 to 1)', () => {
  const KNOWN = new Set(['sky', 'sun', 'ridge', 'haze', 'arches', 'railing', 'floor', 'stars', 'torches', 'motes', 'vignette', 'image']);
  const files = readdirSync(new URL('../data/stages/', import.meta.url)).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 1);
  for (const f of files) {
    const s = loadJSON(`data/stages/${f}`);
    assert.equal(`${s.id}.json`, f, 'the id matches the file name');
    assert.ok(s.name);
    for (const L of s.layers) {
      assert.ok(KNOWN.has(L.type), `${f}: unknown layer ${L.type}`);
      if (L.parallax !== undefined) assert.ok(L.parallax >= 0 && L.parallax <= 1, `${f}: parallax ${L.parallax}`);
      // A painted piece is one picture, or a moving one: every numbered drawing it names is there.
      const pics = L.type !== 'image' ? [] : L.sequence ? L.sequence.flatMap((fr) => Array.from({ length: fr.count }, (_, i) => framePath(fr, i))) : L.frames ? [L.frames, L.cheer?.frames].flatMap((fr) => (fr ? Array.from({ length: fr.count }, (_, i) => framePath(fr, i)) : [])) : [L.image];
      if (L.frames) assert.ok(L.frames.count >= 1 && L.frames.hold >= 1, `${f}: a moving picture has a count and a hold`);
      for (const p of pics) assert.ok(existsSync(new URL(`../data/stages/${p}`, import.meta.url)), `${f}: ${p} is in data/stages`);
    }
    // The ground they stand on is drawn last: the code-drawn floor, or a painted piece that moves with the floor.
    // A stage built of sliding layers (Jay's parallax Desert Market, Dec 31) has things standing ON the floor's far
    // edge, drawn over it: there the floor is the last piece that moves with the fighters, everything after it is a
    // painted piece that slides sideways only (parallaxY 1: it never parts from the floor when the camera rises),
    // and the floor says how its far edge keeps pace with them (shear).
    const last = s.layers.at(-1);
    const isFloor = (L) => L.type === 'floor' || (L.type === 'image' && L.parallax === 1);
    const at = s.layers.findLastIndex(isFloor);
    assert.ok(at >= 0, `${f}: has a floor that moves with the fighters`);
    if (!isFloor(last)) {
      assert.ok(s.layers[at].shear > 0, `${f}: a floor with things drawn over it is sheared`);
      for (const L of s.layers.slice(at + 1)) assert.ok(L.type === 'image' && L.parallaxY === 1 && L.repeat === false, `${f}: what stands on the floor is a painted piece that only slides sideways`);
    }
    for (const L of s.layers) {
      if (L.parallaxY !== undefined) assert.ok(L.parallaxY >= 0 && L.parallaxY <= 1, `${f}: parallaxY`);
      if (L.scaleY !== undefined) assert.ok(L.scaleY > 0, `${f}: scaleY`);
    }
  }
});

// ---------- Character select ----------

function fakeApp() {
  const went = [];
  return {
    went,
    app: { ctx: null, W: 960, H: 540, cast: [{ id: 'avner', def: AVNER, test: false }, { id: 'proto', def: PROTO, test: true }], go: (...a) => went.push(a) },
  };
}
const idle = () => ({ up: false, down: false, left: false, right: false, confirm: false, back: false, start: false, buttons: { L: false, M: false, H: false, S: false } });
const press = (k) => ({ ...idle(), [k]: true });
const run = (screen, frames) => { for (const f of frames) screen.step(f); };

test('select: same fighter in the same colour gets bumped to the next colour', () => {
  const { app, went } = fakeApp();
  const s = createSelectScreen(app, { mode: 'versus', last: [{ id: 'avner', pal: 2 }, { id: 'avner', pal: 2 }] });
  run(s, [[press('confirm'), idle()], [idle(), press('confirm')], ...Array(31).fill([idle(), idle()])]);
  const [name, params] = went[0];
  assert.equal(name, 'stage', 'the stage comes next');
  assert.equal(params.mode, 'versus');
  assert.deepEqual(params.picks, [{ id: 'avner', pal: 2 }, { id: 'avner', pal: 3 }]);
});

test('select (versus CPU): Player 1 picks their fighter, then the CPU\'s; back undoes one pick at a time', () => {
  const { app, went } = fakeApp();
  const s = createSelectScreen(app, { mode: 'cpu' });
  run(s, [
    [press('confirm'), idle()], // P1: Avner
    [press('right'), idle()], // move the CPU's cursor to Proto
    [press('back'), idle()], // undo P1's pick
    [press('right'), idle()], // P1's cursor moves now: Proto
    [press('confirm'), idle()], // P1: Proto
    [press('down'), idle()], // CPU colour 2
    [press('confirm'), idle()], // CPU: Proto (colour 2 unless it clashes)
    ...Array(31).fill([idle(), idle()]),
  ]);
  const [name, params] = went[0];
  assert.equal(name, 'stage', 'the stage comes next');
  assert.equal(params.mode, 'cpu');
  assert.equal(params.picks[0].id, 'proto');
  assert.equal(params.picks[1].id, 'proto');
  assert.notEqual(params.picks[0].pal, params.picks[1].pal);
});

test('select: back with nothing picked returns to the title; training goes on to the stage, then the training screen', () => {
  let { app, went } = fakeApp();
  let s = createSelectScreen(app, { mode: 'training' });
  s.step([press('back'), idle()]);
  assert.equal(went[0][0], 'title');
  ({ app, went } = fakeApp());
  s = createSelectScreen(app, { mode: 'training' });
  run(s, [[press('confirm'), idle()], [press('confirm'), idle()], ...Array(31).fill([idle(), idle()])]);
  assert.equal(went[0][0], 'stage');
  assert.equal(went[0][1].mode, 'training');
});

test('stage select: left/right picks the stage, confirm starts the fight on it (training: the training screen), back returns to character select with the picks', () => {
  const stages = [{ id: 'a', name: 'A', layers: [] }, { id: 'b', name: 'B', layers: [] }];
  const picks = [{ id: 'avner', pal: 0 }, { id: 'proto', pal: 1 }];
  const make = (mode) => { const went = []; const app = { ctx: null, W: 960, H: 540, stages, stage: stages[0], battle: { stage: { halfWidth: 760 } }, go: (...a) => went.push(a) }; return { went, s: createStageSelectScreen(app, { mode, picks }) }; };
  let { went, s } = make('versus');
  run(s, [[press('right'), idle()], [press('confirm'), idle()], ...Array(21).fill([idle(), idle()])]);
  assert.deepEqual(went[0], ['versus', { mode: 'versus', picks, stage: stages[1] }]);
  ({ went, s } = make('training'));
  run(s, [[press('left'), idle()], [press('left'), idle()], [press('confirm'), idle()], ...Array(21).fill([idle(), idle()])]);
  assert.deepEqual(went[0], ['training', { picks, stage: stages[0] }]);
  ({ went, s } = make('cpu'));
  s.step([idle(), press('right')]); // the CPU side's controller does not choose
  s.step([press('back'), idle()]);
  assert.deepEqual(went[0], ['select', { mode: 'cpu', last: picks }]);
});

test('stage select: with songs to pick, up/down moves to the song row, left/right changes the song and plays it, and the fight gets it', () => {
  const stages = [{ id: 'a', name: 'A', layers: [] }, { id: 'b', name: 'B', layers: [] }];
  const picks = [{ id: 'avner', pal: 0 }, { id: 'proto', pal: 1 }];
  const went = [];
  const played = [];
  const music = { battle: [{ id: 'one', name: 'One' }, { id: 'two', name: 'Two' }], play: (id) => played.push(id) };
  const app = { ctx: null, W: 960, H: 540, stages, stage: stages[0], battle: { stage: { halfWidth: 760 } }, music, song: null, go: (...a) => went.push(a) };
  const s = createStageSelectScreen(app, { mode: 'versus', picks });
  run(s, [[press('down'), idle()], [press('right'), idle()], [press('up'), idle()], [press('right'), idle()], [press('confirm'), idle()], ...Array(21).fill([idle(), idle()])]);
  assert.deepEqual(played, ['two']);
  assert.deepEqual(went[0], ['versus', { mode: 'versus', picks, stage: stages[1], song: 'two' }]);
  // It opens on the song picked last time.
  const again = [];
  const s2 = createStageSelectScreen({ ...app, song: 'two', go: (...a) => again.push(a) }, { mode: 'training', picks });
  run(s2, [[press('confirm'), idle()], ...Array(21).fill([idle(), idle()])]);
  assert.deepEqual(again[0], ['training', { picks, stage: stages[0], song: 'two' }]);
});

// ---------- The brush font (Jay, Dec 31) ----------

test('the brush font: every glyph picture is on disk, lines are laid out from its numbers, digits can share one width', async () => {
  const { layoutText, writable } = await import('../src/render/brush-font.js');
  const font = loadJSON('data/ui/fonts/daiga/font.json');
  for (const g of Object.values(font.glyphs)) assert.ok(existsSync(new URL(`../data/ui/fonts/daiga/${g.file}`, import.meta.url)), `${g.file} is there`);
  for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ!?%&+/#x') assert.ok(font.glyphs[ch], `a glyph for ${ch}`);
  assert.ok(writable(font, '12 HITS!') && writable(font, '×7'));
  assert.ok(!writable(font, 'hits') && !writable(font, '1,000'), 'no lower case or commas yet');
  const full = layoutText(font, 'A B');
  assert.equal(full.glyphs.length, 2);
  assert.equal(full.glyphs[0].x, font.glyphs.A.x_offset);
  assert.equal(full.glyphs[0].y, -font.glyphs.A.top_above_baseline);
  assert.equal(full.glyphs[1].x, font.glyphs.A.advance + font.space_advance + font.glyphs.B.x_offset);
  assert.equal(full.width, font.glyphs.A.advance + font.space_advance + font.glyphs.B.advance);
  const half = layoutText(font, 'A B', { cap: font.cap_height / 2 });
  assert.equal(half.width, full.width / 2, 'everything scales with the size asked for');
  assert.equal(half.glyphs[1].w, font.glyphs.B.width / 2);
  assert.equal(layoutText(font, '111', { fixedDigits: true }).width, layoutText(font, '888', { fixedDigits: true }).width, 'a changing number keeps its width');
  assert.notEqual(layoutText(font, '111').width, layoutText(font, '888').width);
});

// The loop's pacing (Jay's optimisation pass, Dec 31): a 60 Hz screen whose frames come a hair early or late must
// still get exactly one game step per frame, and over a long time the game must not run fast or slow.
test('the loop gives a near-60 Hz screen one step every frame, and still keeps real time', async () => {
  const { createPacer } = await import('../src/ui/loop.js');
  const dt = 1000 / 60;
  const run = (gapAt, frames) => {
    const pace = createPacer(dt);
    let acc = 0, real = 0, steps = 0, odd = 0;
    for (let i = 0; i < frames; i++) {
      const gap = gapAt(i);
      real += gap;
      acc += pace(gap);
      let n = 0;
      while (acc >= dt - 0.001) { acc = Math.max(0, acc - dt); n++; }
      steps += n;
      if (n !== 1) odd++;
    }
    return { steps, odd, want: real / dt };
  };
  // Exactly 60 Hz with timer wobble either side: never a frame with no step or two.
  const wobble = run((i) => dt + (i % 2 ? 0.2 : -0.2), 6000);
  assert.equal(wobble.odd, 0);
  assert.equal(wobble.steps, 6000);
  // A 59.94 Hz screen: one step per frame except the rare paid-back one, and the count matches real time.
  const ntsc = run(() => 1000 / 59.94, 60000);
  assert.ok(Math.abs(ntsc.steps - ntsc.want) <= 1, `${ntsc.steps} steps for ${ntsc.want} frames of real time`);
  assert.ok(ntsc.odd <= 70, `${ntsc.odd} uneven frames`);
  // A 120 Hz screen: a step every other frame, evenly.
  const fast = run(() => dt / 2, 1200);
  assert.equal(fast.steps, 600);
  // A 144 Hz screen is not rounded to anything: real time is kept.
  const odd = run(() => 1000 / 144, 14400);
  assert.ok(Math.abs(odd.steps - odd.want) <= 1);
});

test('Desert Market (parallax): every layer is placed from the brief\'s own numbers, and the floor\'s far edge keeps pace with the stalls', () => {
  const st = loadJSON('data/stages/desert-market.json'), brief = loadJSON('data/stages/desert-market/stage.json');
  const K = 190 / 700, mid = brief.stage_size[0] / 2, floorY = brief.floor_line_y, near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
  const pics = st.layers.filter((L) => L.type === 'image');
  assert.equal(pics.length, 5);
  brief.layers.filter((B) => B.file || B.frames_folder).forEach((B, i) => {
    const L = pics[i], [px, py] = B.position_top_left, w = B.size?.[0] ?? B.cell_size[0], d = B.draw_scale ?? B.draw_scale_x;
    assert.ok((L.image ?? L.frames.from).includes(B.file ?? B.frames_folder), B.name);
    assert.ok(near(L.scale, d * K, 0.0001), B.name + ' scale');
    assert.ok(near(L.ground, (floorY - py) / (B.draw_scale_y ?? d), 0.02), B.name + ' ground');
    assert.ok(near(L.x ?? 0, (px + (w * d) / 2 - mid) * K, 0.02), B.name + ' x');
    if (B.frames) { assert.equal(L.frames.count, B.frames); assert.equal(L.frames.hold, B.ticks_per_frame); assert.equal(L.frames.pad, 3); }
    if (B.parallax?.type === 'sheared') {
      assert.equal(L.parallax, B.parallax.factor_at_floor_line);
      assert.ok(near(L.scaleY, B.draw_scale_y * K, 0.0001));
      // the far edge, (floor line - far edge) x K px above the ground line, runs at the brief's far factor
      assert.ok(near(1 - L.shear * (floorY - B.parallax.far_edge_y) * K, B.parallax.factor_at_far_edge, 0.001));
    } else { assert.equal(L.parallax, B.parallax_factor, B.name + ' parallax'); assert.equal(L.parallaxY, 1); }
  });
});
