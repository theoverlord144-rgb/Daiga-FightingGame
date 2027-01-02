// Combo trials: a set of combos per character, each a list of steps to land in order as ONE combo.
// Pure (no DOM): reads the game after every step and never changes it. Trials are data: data/system/trials.json.
//
// A step is one of:
//   { show, moves: [ids] }   a hit by one of those moves or projectiles (the names hit cues carry)
//   { show, states: [ids] }  entering one of those states (a move that does not hit by itself: a set-up, a stance)
//   { show, note: true }     only shown (a jump): nothing is checked
// `show` is what the card prints (number notation), `name` an optional move name beside it.
// Rules: the first step must be the combo's first hit. A hit by the step being waited for moves on; more hits by
// the hit step just done are fine (a move that hits several times); any other hit of yours, or the combo ending,
// starts the trial over. A trial's `extra: [ids]` are hits that never count against it (a rod's line firing).
import DATA from '../../data/system/trials.json' with { type: 'json' };

export const TRIALS = DATA;
const HITS = new Set(['hit', 'counter', 'witness']);

/** The trials of one character (an empty list when there are none yet). */
export const trialsFor = (id) => TRIALS.characters[id] ?? [];

/**
 * One trial's progress. update(game) after each step. `steps[i].done`, `at` = the step being waited for,
 * `done` = all landed, `drops` = how many times it started over, `failed` = it started over on this very step.
 */
export function createTrial(world, trial, you = 0) {
  const steps = trial.steps.map((s) => ({ ...s, done: false }));
  const extra = new Set(trial.extra ?? []);
  let at = 0, last = null, prev = null, drops = 0, failed = false;
  const skipNotes = () => { while (at < steps.length && steps[at].note) steps[at++].done = true; };
  const restart = () => { if (at > 0) drops++; failed = at > 0; at = 0; last = null; for (const s of steps) s.done = false; };
  const pass = () => { steps[at].done = true; if (steps[at].moves) last = steps[at]; at++; skipNotes(); };

  return {
    steps,
    name: trial.name,
    get at() { return at; },
    get done() { return at >= steps.length; },
    get drops() { return drops; },
    get failed() { return failed; },
    update(game) {
      failed = false;
      if (at >= steps.length) return;
      const me = game.players[you], foe = game.players[1 - you];
      // A set-up step: the state was entered.
      if (at > 0 && steps[at].states && me.state !== prev && steps[at].states.includes(me.state)) pass();
      for (const c of game.cues) {
        if (at >= steps.length) break;
        if (!HITS.has(c.type) || c.p !== you) continue;
        const id = c.move ?? c.name ?? '';
        const cur = steps[at];
        if (cur.moves?.includes(id) && (at > 0 || (c.hits ?? foe.combo?.hits) === 1)) pass();
        else if (at > 0 && (last?.moves.includes(id) || extra.has(id))) continue;
        else {
          restart();
          if (steps[0].moves?.includes(id) && (c.hits ?? foe.combo?.hits) === 1) pass(); // the wrong hit was a new first hit
        }
      }
      if (at > 0 && at < steps.length && !foe.combo) restart(); // the combo ended
      prev = me.state;
    },
  };
}

/** Training settings for a trial: a standing dummy that never guards, health refilling, the trial's resource locks. */
export function trialSettings(defaults, trial) {
  return { ...defaults, refill: 'on', stance: 'stand', block: 'none', ...(trial.dummy ?? {}), res: { ...(trial.res ?? {}) } };
}
