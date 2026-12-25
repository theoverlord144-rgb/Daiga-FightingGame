// The pause menu's command list: built from the character data alone (src/ui/command-list.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadChar, loadJSON, loadWorld } from './helpers.js';
import { commandList, shownName, dirsOf } from '../src/ui/command-list.js';
import { createDemo, demoDistance } from '../src/ui/command-demo.js';

const listOf = (id) => {
  const f = `data/characters/${id}/${id}.toska.json`;
  return commandList(loadJSON(f), loadChar(f));
};
const group = (list, title) => list.find((g) => g.title === title)?.rows ?? [];
const row = (list, title, name) => group(list, title).find((r) => r.name === name);

test('a name loses its bracketed working notes', () => {
  assert.equal(shownName('Waning (L)'), 'Waning');
  assert.equal(shownName('Forward Throw (the grab; lands (once) later)'), 'Forward Throw');
  assert.equal(shownName('Moonrise (fizzle: Dark Moon'), 'Moonrise');
  assert.equal(shownName('Diagonal Stab'), 'Diagonal Stab');
});

test('Avner: L / M / H versions share a row, groups are in order, costs are tagged', () => {
  const list = listOf('avner');
  assert.deepEqual(list.map((g) => g.title), ['Normals', 'Command Normals', 'Air Normals', 'Throws', 'Specials', 'Rite', 'Supers', 'System']);
  assert.equal(row(list, 'Specials', 'Waning').input, '214 L / M / H');
  assert.equal(row(list, 'Specials', 'Twin Crescents').input, 'j.236 L / M / H');
  assert.equal(row(list, 'Throws', 'Forward Throw').input, '6H');
  assert.equal(row(list, 'Command Normals', 'Crescent Withdraw').input, '4H');
  assert.equal(row(list, 'Air Normals', 'Rebound Strike').input, 'j.2H');
  // The super picked by his moon stage is four moves on one input: one row.
  const supers = group(list, 'Supers');
  assert.deepEqual(supers.map((r) => [r.name, r.input, r.tag]), [["Lunar's Advent", '236236S', '1 Devotion']]);
  assert.deepEqual(supers[0].moves, ['lunarAdvent0', 'lunarAdvent1', 'lunarAdvent2', 'lunarAdvent3'], 'the demonstration plays every Moonrite version');
  // Moonrise's fizzle (no Rite cost, same input) joins Moonrise's row instead of making a second one.
  const moonrise = list.flatMap((g) => g.rows).filter((r) => r.name === 'Moonrise' && r.input.startsWith('22'));
  assert.equal(moonrise.length, 1);
  assert.equal(moonrise[0].tag, '1 Rite');
  assert.equal(row(list, 'System', 'Parry').input, 'M+H');
});

test('every row of every character has a name and an input, and no name shows a bracket or an id suffix', () => {
  for (const id of ['avner', 'largos', 'warteun', 'khairo', 'toyle', 'neta']) {
    const list = listOf(id);
    assert.ok(list.length > 0, id);
    for (const g of list) {
      for (const r of g.rows) {
        assert.ok(r.name && r.input, `${id} ${g.title}: ${JSON.stringify(r)}`);
        assert.ok(!/[()]/.test(r.name), `${id}: ${r.name}`);
        assert.ok(!/_rf$/.test(r.name), `${id}: a Riteful version is listed (${r.name})`);
      }
    }
  }
});

test('Largos: Feral moves sit under their own heading, a level 3 super says 3 bars', () => {
  const list = listOf('largos');
  assert.equal(list.at(-1).title, 'Feral Form');
  assert.ok(row(list, 'Feral Form', 'Pounce'));
  assert.ok(!row(list, 'Specials', 'Pounce'));
  assert.equal(row(list, 'Supers', 'Vial Barrage').tag, '3 Devotion');
  assert.equal(row(list, 'Supers', 'Last Call').tag, '1 Devotion');
  assert.equal(row(list, 'Rite', 'Hex Spiral').tag, '1 Rite');
});

test("War'Teun: a special paid with Devotion is tagged, and he has no throws or supers", () => {
  const list = listOf('warteun');
  assert.equal(row(list, 'Specials', 'Swap').tag, '1 Devotion');
  assert.equal(row(list, 'Specials', 'Warp Step').input, '236 L / M / H');
  assert.ok(!list.some((g) => g.title === 'Throws' || g.title === 'Supers'));
});

test('rows carry their input for icons: directions in order (a charge held), the button choices, the air flag', () => {
  const list = listOf('avner');
  const waning = row(list, 'Specials', 'Waning');
  assert.deepEqual(waning.dirs.map((d) => d.d), ['2', '1', '4']);
  assert.deepEqual(waning.buttons, ['L', 'M', 'H']);
  assert.deepEqual(waning.moves, ['waningL', 'waningM', 'waningH']);
  assert.equal(row(list, 'Specials', 'Twin Crescents').air, true);
  assert.deepEqual(row(list, 'Normals', 'Diagonal Stab').dirs, [], 'a plain button has no arrow (5 is not drawn)');
  assert.deepEqual(row(list, 'System', 'Parry').buttons, ['M+H']);
  assert.deepEqual(dirsOf('[4]6'), [{ d: '4', hold: true }, { d: '6', hold: false }]);
});

test('the demonstration: every row of every character plays its move against the other fighter, each version in turn', () => {
  for (const id of ['avner', 'largos', 'warteun', 'khairo', 'toyle', 'neta']) {
    const f = `data/characters/${id}/${id}.toska.json`;
    const file = loadJSON(f), def = loadChar(f);
    const world = loadWorld(f, 'data/characters/avner/avner.toska.json');
    for (const g of commandList(file, def)) for (const r of g.rows) {
      const demo = createDemo({ world, def, moves: r.moves, buttons: r.buttons, file });
      const shown = new Set();
      // A version is shown when its move starts and the fighter is busy doing it (a throw that connects at once is in its hold already).
      for (let i = 0, begun = 0; i < 600 * r.moves.length && shown.size < r.moves.length; i++) {
        demo.step();
        const p = demo.game.players[0];
        if (demo.begun > begun) { begun = demo.begun; if (!demo.world.chars[0].states[p.state].free) shown.add(demo.index); }
      }
      assert.equal(shown.size, r.moves.length, `${id} ${r.name}: every version is shown (${r.moves.join(', ')})`);
    }
  }
});

test("the demonstration sets the gauge a version needs: Lunar's Advent shows each Moonrite level", () => {
  const f = 'data/characters/avner/avner.toska.json';
  const file = loadJSON(f), def = loadChar(f), world = loadWorld(f, 'data/characters/largos/largos.toska.json');
  const r = row(commandList(file, def), 'Supers', "Lunar's Advent");
  const demo = createDemo({ world, def, moves: r.moves, buttons: r.buttons, file });
  const states = new Set(), labels = new Set();
  for (let i = 0; i < 2000; i++) { demo.step(); states.add(demo.game.players[0].state); labels.add(demo.label); }
  for (const n of [1, 2, 3]) assert.ok(states.has(`lunarAdvent${n}Hit`), `level ${n} plays and connects`);
  assert.ok(labels.has('3 Moonrite'), [...labels].join(', '));
  assert.ok(demoDistance(def, 'lunarAdvent0') > 149, 'he stands where the dash reaches');
});
