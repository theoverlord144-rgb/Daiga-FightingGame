// Phase 9 pieces outside the core: palettes, stages, and the character-select rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { compileCharacter } from '../src/core/character.js';
import { recolorPixels, recolorRegions, hexToRgb, placeholderColors } from '../src/render/palette.js';
import { createSelectScreen } from '../src/ui/screens/select.js';
import { createStageSelectScreen } from '../src/ui/screens/stage-select.js';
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
      if (L.type === 'image') assert.ok(existsSync(new URL(`../data/stages/${L.image}`, import.meta.url)), `${f}: ${L.image} is in data/stages`);
    }
    // The ground they stand on is drawn last: the code-drawn floor, or a painted piece that moves with the floor.
    const last = s.layers.at(-1);
    assert.ok(last.type === 'floor' || (last.type === 'image' && last.parallax === 1), `${f}: the floor is drawn last`);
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
