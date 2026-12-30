// The command list (pause menu): a character's moves as groups of rows, built from the data alone. Pure: no drawing.
//
//   commandList(file, def) → [{ title, rows: [{ name, input, tag, air, dirs, buttons, moves }] }]
//
// input = the row as text (number notation). For drawing it as icons: air (true = done in the air), dirs = the
// directions in order, each { d: '1'..'9', hold } (hold: a charge, held before the next), buttons = the button
// choices (each 'L' or 'M+H'), moves = the move ids of the row's versions, in button order (the demonstration plays them).
//
// `def` (the compiled character) says what can be done: its commands are the moves with an input, the universal ones
// included, parked ones left out. `file` (the character file as written) gives each move its name; anything in
// brackets is a working note and is not shown. Versions of one move (L / M / H, or the same input chosen by a gauge)
// share a row. Moves that need a form (a mechanic var with a `mode`, e.g. Largos's Feral) get a group of their own, and
// (a Riteful version is only listed, as a row of its own, when its overrides name a `listIn`), and so
// do moves whose file entry has `listIn: "<group title>"` (Neta's stance attacks, which only come out of Abide).

const UNIVERSAL = { parry_start: 'Parry', vow_start: 'Vow', absolve: 'Absolve', absolve_air: 'Absolve' };
const BUTTON_ORDER = 'LMHSR';
const GROUPS = ['Normals', 'Command Normals', 'Air Normals', 'Throws', 'Specials', 'Rite', 'Supers', 'System'];

/** A move's name as shown: bracketed notes dropped. */
export function shownName(name) {
  let out = String(name ?? '');
  for (let prev = null; prev !== out;) { prev = out; out = out.replace(/\s*\([^()]*\)/g, ''); }
  return out.replace(/\s*\(.*$/, '').replace(/\s+/g, ' ').trim();
}

const buttons = (b) => b.split('').sort((x, y) => BUTTON_ORDER.indexOf(x) - BUTTON_ORDER.indexOf(y)).join('+');
const rank = (b) => b.split('').reduce((n, ch) => n + (BUTTON_ORDER.indexOf(ch) + 1) * (ch === 'R' ? 0.01 : 1), 0);

/** The directions of a motion or a held direction, for icons: "236" → 2, 3, 6; "[4]6" → 4 (held), 6; "5" → none. */
export function dirsOf(stem) {
  const out = [];
  for (let i = 0; i < stem.length; i++) {
    if (stem[i] === '[') { out.push({ d: stem[i + 1], hold: true }); i += 2; continue; }
    if (/[1-9]/.test(stem[i]) && stem[i] !== '5') out.push({ d: stem[i], hold: false });
  }
  return out;
}

/** The form a command needs, if any: the name of a mode var it requires to be running. */
function formOf(cmd, def) {
  for (const [name, range] of Object.entries(cmd.requires?.vars ?? {})) {
    const v = def.mechanic?.vars?.[name];
    if (v?.mode && (Array.isArray(range) ? range[0] : range) >= 1) return v.label || name;
  }
  return null;
}

function groupOf(cmd) {
  if (cmd.kind === 'super') return 'Supers';
  if (cmd.throw) return 'Throws';
  if (cmd.riteMove) return 'Rite';
  if (cmd.kind === 'special') return 'Specials';
  if (cmd.kind !== 'normal') return 'System';
  if (cmd.air) return 'Air Normals';
  return !cmd.motion && (cmd.dir === '5' || cmd.dir === '2') && cmd.buttons.length === 1 ? 'Normals' : 'Command Normals';
}

function tagOf(cmd, def) {
  const out = [];
  const bars = Math.round((cmd.cost?.meter ?? 0) / (def.meterMax ? def.meterMax / 4 : 10000));
  if (cmd.cashout) out.push('Cashout');
  else if (cmd.rite) out.push('1 Rite');
  if (bars > 0) out.push(`${bars} Devotion`);
  return out.join(' · ');
}

export function commandList(file, def) {
  const names = Object.fromEntries((file?.moves ?? []).map((m) => [m.id, m.name]));
  const listIn = Object.fromEntries((file?.moves ?? []).map((m) => [m.id, m.listIn]));
  const groups = new Map(); // title → Map(row key → row in the making)
  const seen = new Map();
  const rf = Object.fromEntries((file?.moves ?? []).filter((m) => m.riteful?.listIn && def.states[`${m.id}_rf`]).map((m) => [m.id, m.riteful]));
  // A Riteful version comes out of its special's own command: listed as a command of its own, tagged.
  const commands = def.commands.flatMap((c) => (rf[c.move] ? [c, { ...c, move: `${c.move}_rf`, version: rf[c.move] }] : [c]));
  for (const cmd of commands) {
    const form = formOf(cmd, def);
    const title = cmd.version?.listIn ?? listIn[cmd.move] ?? (form ? `${form} Form` : groupOf(cmd));
    const name = shownName(cmd.version?.name ?? names[cmd.move]) || UNIVERSAL[cmd.move] || cmd.move;
    const dir = cmd.motion ?? (cmd.anyDir || cmd.dir === '5' ? '' : cmd.dir ?? '');
    const stem = (cmd.air ? 'j.' : '') + dir;
    const key = `${name}|${stem}`;
    // One row per name and input, wherever it was first listed (a move's no-gauge fizzle joins the move's own row).
    let row = seen.get(key);
    if (!row) {
      row = { name, stem, air: !!cmd.air, dirs: dirsOf(dir), buttons: [], moves: [], more: [], tag: cmd.version ? 'while Riteful' : tagOf(cmd, def) };
      seen.set(key, row);
      if (!groups.has(title)) groups.set(title, new Map());
      groups.get(title).set(key, row);
    }
    if (!row.buttons.includes(cmd.buttons)) { row.buttons.push(cmd.buttons); row.moves.push(cmd.move); }
    else if (!row.moves.includes(cmd.move) && !row.more.includes(cmd.move)) row.more.push(cmd.move); // a version on the same input (picked by a gauge)
  }
  const order = (t) => (GROUPS.includes(t) ? GROUPS.indexOf(t) : GROUPS.length);
  return [...groups.entries()]
    .sort(([a], [b]) => order(a) - order(b))
    .map(([title, rows]) => ({
      title,
      rows: [...rows.values()].map((r) => {
        const order = r.buttons.map((b, i) => i).sort((a, b) => rank(r.buttons[a]) - rank(r.buttons[b]));
        const set = order.map((i) => buttons(r.buttons[i]));
        const input = set.length > 1 ? `${r.stem}${r.stem ? ' ' : ''}${set.join(' / ')}` : `${r.stem}${set[0]}`;
        const moves = [...new Set([...order.map((i) => r.moves[i]), ...r.more])];
        return { name: r.name, input, tag: r.tag, air: r.air, dirs: r.dirs, buttons: set, moves };
      }),
    }));
}
