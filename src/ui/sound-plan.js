// A fight's sound effects (Jay's audio mix brief, Dec 13). Pure: watches the game after every step and says which
// library sounds to start and which music ducks to begin; src/ui/music.js plays them. Never touches the rules.
//
// How one attack sounds (brief section 8), with names from data/system/mix.json `strike`:
//   1. its whiff (sfx_move) on the move's first active frame, hit or not
//   2. on a hit, the strength hit in the move's material (strike / blade); on a block, the block of that material
//   3. on a hit only, the move's own layer (`sound.layer`, fx table)
// plus the counter sting, the system cues (`cues`), movement (`states`), the announcer and the KO.
// A move's own `sound: { whiff, material, strength, layer }` names its parts; whatever it does not name is guessed
// (strength by base damage, material by hitFx). A name the library has no entry for is silence.

import { moveOf, tierOf, materialOf } from './hit-sound-plan.js';

const HIT = new Set(['hit', 'counter', 'witness']);
const fill = (pattern, vars) => pattern.replace(/\{(\w+)\}/g, (_, k) => vars[k]);

/** The first frame of a state with a live hitbox, or -1. Cached per character. */
function firstActive(def, state, cache) {
  let per = cache.get(def);
  if (!per) cache.set(def, (per = new Map()));
  if (!per.has(state)) per.set(state, def.states[state]?.frames?.findIndex((f) => f.hit && f.hit.length) ?? -1);
  return per.get(state);
}

/** The sounds one step's hit and block cues call for: [{ key, x, y, frame, hits, named }]. */
export function strikeSounds(game, world, mix, tiers) {
  const S = mix.strike, out = [];
  for (const c of game.cues ?? []) {
    const hit = HIT.has(c.type);
    if (!hit && c.type !== 'block') continue;
    const move = moveOf(world, c);
    const at = { x: c.x, y: c.y, frame: game.frame };
    const mat = materialOf(move, c);
    if (!hit) { out.push({ key: S.block[mat], ...at }); continue; }
    const counter = c.type !== 'hit';
    const i = Math.min(tiers.length - 1, tierOf(move, c, tiers) + (counter ? 1 : 0));
    const hits = c.hits ?? 1; // the combo's hit count so far (the combo rise)
    out.push({ key: fill(S.hit[mat], { strength: tiers[i].name }), hits, ...at });
    if (counter) out.push({ key: S.counter, ...at });
    if (move?.sound?.layer) out.push({ key: `fx.${move.sound.layer}`, named: true, ...at });
    if (c.guardBreak && mix.cues.guardBreak) out.push({ key: mix.cues.guardBreak, ...at });
  }
  return out;
}

/**
 * Watches one fight at a time. update(game, world) after every step → { sounds: [{ key, x, y, frame, hits, named }],
 * ducks: [names] }. `named` = the move's data asked for that sound by name (a missing one is worth a log line).
 */
export function createFightListener(mix, tiers) {
  const active = new Map();
  let seen = null, last = [null, null], phase = null, round = 0;
  return {
    update(game, world) {
      if (game !== seen) { seen = game; last = [null, null]; phase = null; round = 0; }
      const sounds = [], ducks = []; // movement and whiffs first: an attack that hits on its first active frame whiffs, then hits
      for (const p of game.players) {
        const def = world.chars[p.id], was = last[p.id];
        const entered = !was || was.state !== p.state || p.frame < was.frame;
        if (was && entered && mix.states[p.state]) sounds.push({ key: mix.states[p.state], x: p.x, y: p.y, frame: game.frame });
        const fa = firstActive(def, p.state, active);
        if (was && fa >= 0 && p.frame >= fa && (entered || was.frame < fa)) {
          const move = def.states[p.state].move;
          const own = move?.sound?.whiff;
          const key = own ? `whiffs.${own}` : fill(mix.strike.whiff, { strength: tiers[tierOf(move, null, tiers)].name });
          sounds.push({ key, x: p.x, y: p.y, frame: game.frame, named: !!own });
        }
        last[p.id] = { state: p.state, frame: p.frame };
      }
      sounds.push(...strikeSounds(game, world, mix, tiers));
      for (const c of game.cues ?? []) {
        if (mix.cues[c.type]) sounds.push({ key: mix.cues[c.type], x: c.x, y: c.y, frame: game.frame });
        if (c.type === 'superflash' || c.type === 'cashout') ducks.push('super');
      }
      const m = game.match;
      if (m && (m.phase !== phase || (m.phase === 'intro' && m.round !== round))) {
        const A = mix.announcer, rules = world.match;
        if (m.phase === 'intro') {
          const final = rules && m.wins.every((w) => w === rules.roundsToWin - 1) && m.round > 1;
          sounds.push({ key: final ? A.final : fill(A.round, { n: m.round }) });
        } else if (m.phase === 'fight') sounds.push({ key: A.fight });
        else if (m.phase === 'ko') {
          sounds.push({ key: A.ko }, { key: mix.strike.finalBlow, frame: game.frame });
          ducks.push('finalBlow');
        } else if (m.phase === 'timeup') sounds.push({ key: A.timeup });
        phase = m.phase; round = m.round;
      }
      return { sounds, ducks };
    },
  };
}
