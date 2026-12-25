// Hit sounds (Jay, Dec 13: his six files in data/sound/HitEffects/). Pure: decides which hit sound each hit of a step
// calls for, from the step's cues; src/ui/music.js plays them. Never touches the rules. The rules match the hit sparks
// (fight-renderer.js): sized by the move's base damage (data/system/effects.json `hit`: light / medium / heavy), a
// counter hit or Witness counter one size up, a blade move plays the slash version of its size. A move's own
// `sound: { strength, material }` (presentation data, carried by the core, never read by it) wins over both guesses.
// Names are the entries of data/system/music.json `hits` ({ light, medium, heavy, lightSlash, mediumSlash, heavySlash,
// counter }). A counter hit or Witness counter adds 'counter' on top. src/ui/sound-plan.js builds the whole fight's
// sound on this (blocks, whiffs, layers).

const HIT = new Set(['hit', 'counter', 'witness']);

/** The move a cue came from (a fighter's state or a projectile), or null. */
export function moveOf(world, c) {
  const src = world.chars[c.p];
  return src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move ?? null;
}

/** A move's strength tier index (0 light, 1 medium, 2 heavy): its own sound.strength, else by base damage. */
export function tierOf(move, c, tiers) {
  const own = move?.sound?.strength;
  if (own) { const i = tiers.findIndex((t) => t.name === own); if (i >= 0) return i; }
  const base = c?.raw ?? move?.damage ?? c?.damage ?? 0;
  const i = tiers.findIndex((t) => t.below === undefined || base < t.below);
  return i < 0 ? tiers.length - 1 : i;
}

/** 'blade' or 'strike': the move's own sound.material, else blade for a slash hit effect. */
export function materialOf(move, c) {
  return move?.sound?.material ?? ((c?.fx ?? move?.hitFx) === 'slash' ? 'blade' : 'strike');
}

/** The sound names ('light', 'mediumSlash', ...) the cues of one step call for, in cue order. */
export function hitSounds(cues, world, tiers) {
  const out = [];
  for (const c of cues ?? []) {
    if (!HIT.has(c.type)) continue;
    const move = moveOf(world, c);
    let i = tierOf(move, c, tiers);
    const counter = c.type === 'counter' || c.type === 'witness';
    if (counter) i = Math.min(tiers.length - 1, i + 1);
    out.push(tiers[i].name + (materialOf(move, c) === 'blade' ? 'Slash' : ''));
    if (counter) out.push('counter'); // the counter sting, on top
  }
  return out;
}
