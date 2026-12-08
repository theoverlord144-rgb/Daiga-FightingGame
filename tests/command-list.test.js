// The pause menu's command list: built from the character data alone (src/ui/command-list.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadChar, loadJSON } from './helpers.js';
import { commandList, shownName } from '../src/ui/command-list.js';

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
  assert.deepEqual(group(list, 'Supers'), [{ name: "Lunar's Advent", input: '236236S', tag: '1 Devotion' }]);
  // Moonrise's fizzle (no Rite cost, same input) joins Moonrise's row instead of making a second one.
  const moonrise = list.flatMap((g) => g.rows).filter((r) => r.name === 'Moonrise' && r.input.startsWith('22'));
  assert.equal(moonrise.length, 1);
  assert.equal(moonrise[0].tag, '1 Rite');
  assert.equal(row(list, 'System', 'Parry').input, 'M+H');
});

test('every row of every character has a name and an input, and no name shows a bracket or an id suffix', () => {
  for (const id of ['avner', 'largos', 'warteun', 'khairo', 'toyle']) {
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
