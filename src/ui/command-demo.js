// The command list's demonstration: the real game, played by itself, doing one row's move against the other fighter
// standing still, over and over. A row with versions (L / M / H, or the same input picked by a gauge) plays each in
// turn. Pure: no drawing (the command page draws `game` with its own fight renderer).
//
//   createDemo({ world, def, moves, buttons, file }) → { game, step(), index, label, begun }
// (index = the version on now; begun = how many goes have started their move so far)
//
// Before each go the fighter is given what the move needs to be shown properly: full meter, a full Rite bar, and any
// gauge its command `requires` (Avner's Moon stage for Moonrise and Lunar's Advent), at the lowest value it accepts.
import { createGame, step } from '../core/game.js';
import { enterState } from '../core/fighter.js';
import { UNIT, px } from '../core/fixed.js';

const WARM = 20; // frames both stand still before the move starts
const REST = 30; // frames both are free (and nothing is flying) before the next go
const LIMIT = 420; // a go never runs longer than this
const AIR_HEIGHT = 110; // where an air move starts

/** How far apart to stand for a move: its farthest hit or grab box, plus a little; projectile moves stand mid-range. */
export function demoDistance(def, state) {
  const st = def.states[state];
  if (!st) return 120;
  let far = 0;
  for (const fr of st.frames) for (const b of [...fr.hit, ...fr.throw]) far = Math.max(far, (b[0] + b[2]) / UNIT);
  const shoots = (st.onEnter || []).some((evs) => (evs || []).some((e) => e.type === 'spawn'));
  if (!far) return shoots ? 220 : 120;
  return Math.max(70, Math.min(340, Math.round(far) + 10));
}

/** A version's own label: the note in brackets in its name ("Waning (M)" → "M"), else its button. */
export function versionLabel(file, move, button) {
  const name = (file?.moves ?? []).find((m) => m.id === move)?.name ?? '';
  const note = /\(([^()]{1,24})\)/.exec(name);
  return note ? note[1] : button ?? '';
}

export function createDemo({ world, def, moves, buttons = [], file = null }) {
  const out = { world, game: null, index: -1, label: '', begun: 0, step: tick };
  let t = 0, quiet = 0, state = null;

  function next() {
    out.index = (out.index + 1) % moves.length;
    state = def.states[moves[out.index]] ? moves[out.index] : null;
    out.label = moves.length > 1 ? versionLabel(file, moves[out.index], buttons[out.index]) : '';
    const g = createGame(world);
    const [a, d] = g.players;
    const gap = state ? demoDistance(def, state) : 120;
    a.x = -px(gap / 2);
    d.x = px(gap / 2);
    a.facing = 1;
    d.facing = -1;
    out.game = g;
    t = 0;
    quiet = 0;
  }

  function begin() {
    const a = out.game.players[0];
    a.meter = def.meterMax ?? a.meter;
    a.rite = a.riteMax ?? a.rite;
    const cmd = def.commands.find((c) => c.move === state);
    for (const [k, range] of Object.entries(cmd?.requires?.vars ?? {})) a.vars[k] = Array.isArray(range) ? range[0] : range;
    if (def.states[state].stance === 'air') { a.y = px(AIR_HEIGHT); a.vy = px(4); }
    enterState(a, def, state);
    out.begun++;
  }

  function tick() {
    const g = out.game;
    if (t === WARM && state) begin();
    step(g, [0, 0], world);
    t++;
    const free = (i) => !!world.chars[i].states[g.players[i].state].free && g.players[i].y === 0;
    quiet = t > WARM + 1 && free(0) && free(1) && !g.projectiles.length ? quiet + 1 : 0;
    if (quiet >= REST || t >= LIMIT) next();
  }

  next();
  return out;
}
