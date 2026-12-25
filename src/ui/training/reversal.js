// Training reversals: what the dummy does on the first frame it can act after blockstun, hitstun or getting up.
// Pure (no DOM). A reversal is played as real controller input, never by putting the dummy in a state: the move's
// motion and button, timed so the button press lands on the dummy's first free frame (the engine's own buffer then
// brings the move out on that frame, exactly as it would for a player with perfect timing).
//
//   reversalChoices(def, file) → [{ label, seq }]   seq = facing-relative raw inputs, the button on the last one
//   framesUntilFree(p, def) → steps until the dummy decides in a free state (the step that runs is step 1), or null
import { RAW } from '../../core/input.js';
import { commandList } from '../command-list.js';
import INPUT from '../../../data/system/input.json' with { type: 'json' };

/** Numpad direction (as if facing right) → raw stick bits. */
const STICK = { 1: RAW.DOWN | RAW.LEFT, 2: RAW.DOWN, 3: RAW.DOWN | RAW.RIGHT, 4: RAW.LEFT, 5: 0, 6: RAW.RIGHT, 7: RAW.UP | RAW.LEFT, 8: RAW.UP, 9: RAW.UP | RAW.RIGHT };
const buttonBits = (b) => [...String(b ?? '')].reduce((n, ch) => n | (RAW[ch] ?? 0), 0);

/** One direction a motion step accepts: the middle of a run like "123", the first otherwise. */
function stepDir(step) {
  const s = String(step).replace(/\?/g, '');
  if (s.startsWith('!')) return 5;
  return Number(s.length === 3 ? s[1] : s[0]);
}

/** A command's input as frames: the motion's steps (or its direction), the button on the last. */
export function inputSequence(cmd, motions = INPUT.motions) {
  const dirs = cmd.motion && motions[cmd.motion]?.steps ? motions[cmd.motion].steps.map(stepDir) : [Number(cmd.dir ?? 5)];
  const seq = dirs.map((d) => STICK[d] ?? 0);
  seq[seq.length - 1] |= buttonBits(cmd.buttons);
  return seq;
}

const BUILT_IN = [
  { label: 'jump', seq: [RAW.UP, RAW.UP] },
  { label: 'back dash', seq: [RAW.LEFT, 0, RAW.LEFT] },
  { label: 'forward dash', seq: [RAW.RIGHT, 0, RAW.RIGHT] },
];

/** Every reversal the menu offers for a character: none, jump and dashes, then each ground move version by name. */
export function reversalChoices(def, file = null) {
  const out = [{ label: 'none', seq: null }, ...BUILT_IN];
  for (const g of commandList(file, def)) {
    if (g.title === 'Throws') continue; // a throw out of stun only whiffs: no use as a reversal
    for (const row of g.rows) {
      if (row.air) continue;
      row.buttons.forEach((set, i) => {
        const cmd = def.commands.find((c) => c.move === row.moves[i]);
        if (!cmd || cmd.neutral === false) return; // only out of another move (a stance's attacks): no reversal
        out.push({ label: row.buttons.length > 1 ? `${row.name} (${set})` : row.name, seq: inputSequence(cmd), move: cmd.move });
      });
    }
  }
  return out;
}

/** States after which a reversal fires, by trigger. */
export const TRIGGERS = {
  revBlock: new Set(['blockStand', 'blockCrouch']),
  revHit: new Set(['hitStand', 'hitStandHeavy', 'hitCrouch', 'crumple']),
  revWake: new Set(['knockdown', 'knockdownSoft', 'wakeup', 'groundTech']),
};

/**
 * How many steps until the fighter is in a free state and choosing what to do: 1 = the next step. Follows the
 * state's `next` chain while those states are not free. Stun states count p.stun down (one step more to leave);
 * timed states run to their duration. null when it can't be known (a looping state, a stun state reached later).
 */
export function framesUntilFree(p, def) {
  let st = def.states[p.state];
  if (!st || st.free) return 0;
  let n = p.hitstop | 0;
  if (st.stun) n += p.stun + 1;
  else if (st.loop || !st.duration) return null;
  else n += st.duration - p.frame;
  for (let k = 0, next = st.next; k < 4; k++) {
    const ns = def.states[next];
    if (!ns) return null;
    if (ns.free) return n;
    if (ns.stun || ns.loop || !ns.duration) return null;
    n += ns.duration;
    next = ns.next;
  }
  return null;
}
