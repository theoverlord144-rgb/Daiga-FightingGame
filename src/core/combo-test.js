// The combo test rules (data/system/combo-test.json): a set of tuning changes laid over the normal rules, so the whole
// set can be switched on and off and nothing in the normal files changes. Pure. The game applies it (src/ui/boot.js);
// the tests run on the normal rules and tests/combo-test.test.js runs these.
import { place } from './tuning.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** over laid on base: objects merge, anything else (numbers, lists) replaces. Neither is changed. */
function lay(base, over) {
  if (!isObj(over)) return over;
  const out = { ...(isObj(base) ? base : {}) };
  for (const [k, v] of Object.entries(over)) out[k] = lay(out[k], v);
  return out;
}

/** The three system files with the test's values laid over them. */
export function withComboTest(test, { combo, battle, systems }) {
  return { combo: lay(combo, test.combo ?? {}), battle: lay(battle, test.battle ?? {}), systems: lay(systems, test.systems ?? {}) };
}

/** A character file with the test's values written in (throw damage, then its own list); the file itself when nothing is for it. */
export function comboTestChar(test, file) {
  const own = test.characters?.[file.character?.id] ?? [];
  const td = test.throwDamage;
  const throws = td ? (file.moves ?? []).filter((m) => m.throwboxes && m.damage === td.from) : [];
  if (!own.length && !throws.length) return file;
  const out = JSON.parse(JSON.stringify(file));
  for (const m of out.moves ?? []) if (td && m.throwboxes && m.damage === td.from) m.damage = td.to;
  for (const w of own) { const [o, k] = place(out, w.at); o[k] = w.value; }
  return out;
}
