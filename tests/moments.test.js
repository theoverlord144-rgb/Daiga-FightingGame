// Big moments (drawing only): the KO's slow motion and the Witness counter's slow motion, read through the renderer's
// timeScale() (the loop multiplies its speed by it, offline only). The camera push-in is drawn and not measured here.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { script } from './helpers.js';

const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' || k === 'height' ? 64 : k === 'data' ? new Uint8ClampedArray(64 * 64 * 4) : any()), apply: () => any(), set: () => true });
let server, boot, core, render, chars, state;
before(async () => {
  globalThis.Image = class { set src(v) { this._src = v; this.complete = true; this.naturalWidth = 64; this.width = 64; this.height = 64; } get src() { return this._src; } };
  globalThis.document = { createElement: () => ({ width: 64, height: 64, getContext: () => any() }) };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  boot = await server.ssrLoadModule('/src/ui/boot.js');
  core = await server.ssrLoadModule('/src/core/game.js');
  state = await server.ssrLoadModule('/src/core/state.js');
  render = await server.ssrLoadModule('/src/render/fight-renderer.js');
  chars = boot.loadCharacters();
});
after(async () => { await server?.close(); });

const FX = JSON.parse(readFileSync(new URL('../data/system/effects.json', import.meta.url), 'utf8')).slowMotion;
const stage = JSON.parse(readFileSync(new URL('../data/stages/dusk-terrace.json', import.meta.url), 'utf8'));

function setup(match) {
  // Largos took the dummy's place in the cast (Nov 29); the dummy is archived, so the opponent here is Largos.
  const world = boot.makeWorld(chars.avner, chars.largos, match), game = core.createGame(world);
  if (game.match) game.match.phase = 'fight';
  game.players[0].x = -3000; game.players[1].x = 3000;
  const renderer = render.createFightRenderer(any(), boot.W, boot.H);
  const run = (raw) => { core.step(game, [raw, 0], world); renderer.notice(game, world); renderer.draw(game, world, { stage, palettes: [0, 1] }); return renderer.timeScale(); };
  return { world, game, renderer, run };
}

test('KO: no slow motion during the freeze, then ko.frames of it at its speed, then normal speed', () => {
  const { game, run, world } = setup(boot.MATCH);
  game.players[1].health = 1;
  const seen = [];
  for (const r of script('5+M 5*140')) seen.push([game.match.phase, run(r)]);
  const koAt = seen.findIndex(([ph]) => ph === 'ko');
  assert.ok(koAt > 0, 'the round ended');
  const freeze = world.match.koHitstop;
  const after = seen.slice(koAt).map(([, s]) => s);
  assert.ok(after.slice(0, freeze - 2).every((s) => s === 1), 'full speed through the freeze');
  const slowN = after.filter((s) => s === FX.ko.speed).length;
  assert.equal(slowN, FX.ko.frames, 'slow for exactly ko.frames game frames');
  assert.equal(after[after.length - 1], 1, 'back to normal speed');
});

test('Witness counter: slow motion for its slowFrames at half speed; a plain hit has none', () => {
  const w = setup(null);
  w.game.players[1].forceCounter = 2; // training's Witness switch
  const s = [];
  for (const r of script('5+M 5*30')) s.push(w.run(r));
  assert.equal(s.filter((x) => x === FX.witness.speed).length, w.world.sys.witness.slowFrames);
  const p = setup(null);
  const s2 = [];
  for (const r of script('5+M 5*30')) s2.push(p.run(r));
  assert.ok(s2.every((x) => x === 1), 'no slow motion on a plain hit');
});

test('Drawing never changes the game: a KO plays out the same with and without the renderer', () => {
  const a = setup(boot.MATCH), b = boot.makeWorld(chars.avner, chars.largos, boot.MATCH), g = core.createGame(b);
  g.match.phase = 'fight'; g.players[0].x = -3000; g.players[1].x = 3000;
  a.game.players[1].health = 1; g.players[1].health = 1;
  for (const r of script('5+M 5*140')) { a.run(r); core.step(g, [r, 0], b); }
  assert.equal(state.hashState(a.game), state.hashState(g));
});
