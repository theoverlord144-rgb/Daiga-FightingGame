// Character voices (Jay, Dec 11: Avner's VoiceLines). Pure: decides which voice line a fight calls for, from the game
// state after each step; src/ui/music.js plays it. Never touches the rules. A character's lines are presentation data
// in its file's `art.voice`:
//   { "select": "<file>",                            // picked on character select
//     "intro": [{ "vs": "<id>", "play": "<file>" }, { "play": "<file>" }], // round 1's intro: the first that fits
//     "heavy": "<file>",                             // he starts an H normal (not a throw)
//     "on": { "<state>": "<file>" } }                // he enters that state (a dash, a Rite move)
// Any line may be a list of files: one is picked at random each time (presentation only, never the rules).
// Files are paths inside the character's folder (data/characters/<id>/).

/** The moves that count as heavy attacks: normals on the H button alone, throws left out. */
export function heavyMoves(def) {
  return new Set(def.commands.filter((c) => c.kind === 'normal' && c.buttons === 'H' && !c.throw).map((c) => c.move));
}

/** The line (a file or a list to pick from) for a state a fighter just entered, or null. */
export function lineFor(def, state, heavy = heavyMoves(def)) {
  const V = def.art?.voice;
  if (!V) return null;
  return V.on?.[state] ?? (V.heavy && heavy.has(state) ? V.heavy : null);
}

/** Round 1's intro line against this opponent, or null. */
export function introFor(def, oppId) {
  const list = def.art?.voice?.intro ?? [];
  return list.find((l) => !l.vs || l.vs === oppId)?.play ?? null;
}

/**
 * Watches one fight at a time: update(game, world) after every step returns the lines to start now, [{ p, id, file }].
 * A new game object (a rematch, another screen) starts over. Nothing on the first look at a fighter (no state entered yet).
 * `random` (0 to 1) picks from a list of lines; tests pass their own.
 */
export function createVoiceWatch({ random = Math.random } = {}) {
  const pick = (f) => (Array.isArray(f) ? f[Math.min(f.length - 1, Math.floor(random() * f.length))] : f);
  let seen = null, last = [null, null], intro = [false, false], heavy = [null, null];
  return {
    update(game, world) {
      if (game !== seen) { seen = game; last = [null, null]; intro = [false, false]; heavy = world.chars.map(heavyMoves); }
      const out = [];
      for (const p of game.players) {
        const def = world.chars[p.id], i = p.id;
        if (!intro[i]) {
          intro[i] = true;
          const m = game.match;
          if (m && m.round === 1 && m.phase === 'intro') {
            const file = pick(introFor(def, world.chars[1 - i].id));
            if (file) out.push({ p: i, id: def.id, file });
          }
        }
        const was = last[i];
        if (was && (was.state !== p.state || p.frame < was.frame)) {
          const file = pick(lineFor(def, p.state, heavy[i]));
          if (file) out.push({ p: i, id: def.id, file });
        }
        last[i] = { state: p.state, frame: p.frame };
      }
      return out;
    },
  };
}
