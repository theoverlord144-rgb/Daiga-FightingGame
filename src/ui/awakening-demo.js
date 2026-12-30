// The Awakening card's demonstration (Jay, Dec 30): the real game, played by itself, showing what one Awakening
// changes, over and over. The fighter plays against a copy of themselves with the Awakening switched on from the
// start. What happens is the Awakening's `demo` in the character file (docs/toska-format.md "Awakenings"):
//
//   demo: { gap: px apart, rest: frames at the end, steps: [ ... ] }, each step one of
//     "<move>" or { move }           he starts that move as soon as he is free (its awakened version if there is one)
//     { move, cancel: true }         ... as soon as his current move has touched the opponent (a cancel)
//     { foe: "<move>" }              the opponent starts that move as soon as they are free
//     { walk: "forward" | "back", frames }   he holds that direction (back = guarding)
//     { wait: frames }
//     { set: { var: value } }        his mechanic vars
//
// Pure: no drawing (the select screen draws `game` with a fight renderer of its own).
import { createGame, step } from '../core/game.js';
import { enterState, CONTACT } from '../core/fighter.js';
import { RAW } from '../core/input.js';
import { px } from '../core/fixed.js';

const WARM = 24; // frames both stand still first (the aura lights)
const LIMIT = 720; // a go never runs longer than this

/** `world` = makeWorld(def, def, null, [k, -1]); k = the Awakening's place in the character's list. */
export function createAwakeningDemo({ world, def, k }) {
  const script = def.awakenings?.[k]?.demo ?? {};
  const steps = script.steps ?? [];
  // On from the first frame, whatever the health rule says.
  const w = { ...world, awk: [k, -1], awakening: { ...(world.awakening ?? { healthPct: 30, stays: true }), always: true } };
  const out = { world: w, game: null, loops: 0, step: tick };
  let t = 0, at = 0, left = 0, done = 0;

  function restart() {
    const g = createGame(w);
    const [a, d] = g.players;
    const gap = script.gap ?? 150;
    a.x = -px(gap / 2); d.x = px(gap / 2);
    a.facing = 1; d.facing = -1;
    a.awk = k;
    out.game = g;
    t = 0; at = 0; left = 0; done = 0;
  }

  const free = (g, i) => !!w.chars[i].states[g.players[i].state].free && g.players[i].y === 0;

  function tick() {
    const g = out.game, [a, d] = g.players;
    let raw = 0;
    if (t >= WARM) {
      // One step at a time; a step that is waiting for its moment holds the script there.
      for (let guard = 0; guard < 8 && at < steps.length; guard++) {
        const s = typeof steps[at] === 'string' ? { move: steps[at] } : steps[at];
        if (s.set) { Object.assign(a.vars, s.set); at++; continue; }
        if (s.move) {
          const ready = s.cancel ? a.contact !== CONTACT.NONE && !a.hitstop : free(g, 0);
          if (!ready) break;
          a.meter = def.meterMax ?? a.meter; a.rite = a.riteMax ?? a.rite;
          const to = def.awakenings[k].swap[s.move] ?? s.move;
          if (def.states[to]) enterState(a, def, to);
          at++; break;
        }
        if (s.foe) {
          if (!free(g, 1)) break;
          if (w.chars[1].states[s.foe]) enterState(d, w.chars[1], s.foe);
          at++; continue;
        }
        if (s.walk && left === 0 && !free(g, 0)) break; // walking starts once he is free
        const n = s.frames ?? s.wait ?? 0;
        if (left === 0) left = n + 1;
        if (--left === 0) { at++; continue; }
        if (s.walk) raw = (s.walk === 'back') === (a.facing > 0) ? RAW.LEFT : RAW.RIGHT;
        break;
      }
    }
    step(g, [raw, 0], w);
    t++;
    if (at >= steps.length) done++;
    if (done > (script.rest ?? 50) || t >= LIMIT) { out.loops++; restart(); }
  }

  restart();
  return out;
}
