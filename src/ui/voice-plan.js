// Character voices (Jay, Dec 11: Avner's VoiceLines; the mix rules from his audio mix brief, Dec 13). Pure: decides
// which voice line a fight calls for, from the game state after each step; src/ui/music.js plays it. Never touches the
// rules. A character's lines are presentation data in its file's `art.voice`:
//   { "select": "<file>",                            // picked on character select
//     "intro": [{ "vs": "<id>", "play": "<file>" }, { "play": "<file>" }], // round 1's intro: the first that fits
//     "light" / "medium" / "heavy": "<file>",        // he starts an L / M / H normal (not a throw)
//     "super": "<file>",                             // any super or cashout with no line of its own in `on`
//     "hurtLight" / "hurtHeavy": "<file>",           // he is hit (light / medium or heavy)
//     "block": "<file>",                             // he blocks
//     "win" / "lose": "<file>",                      // the match ends
//     "on": { "<state>": "<file>" },               // he enters that state (a dash, a special, a Rite move)
//     "trims": { "<file>": dB } }                    // a file's level fix, so it sits with the others (music.js)
// Any line may be a list of files: one is picked at random each time, never the same file twice running.
// Files are paths inside the character's folder (data/characters/<id>/). How often each kind of line is said and which
// are "moments" (louder group, they dip the music) is data/system/mix.json `voice`.

import { tierOf } from './hit-sound-plan.js';

const DEFAULT_VOICE = {
  chance: { light: 0.25, medium: 0.6, heavy: 1, special: 1, super: 1, cashout: 1, other: 1, hurtLight: 0.4, hurtHeavy: 1, block: 0.15 },
  moments: ['select', 'intro', 'super', 'cashout', 'win', 'lose'],
};
const STRENGTH = { L: 'light', M: 'medium', H: 'heavy' };

/** move id → 'light' | 'medium' | 'heavy' for the normals on one attack button, throws left out. */
export function normalStrengths(def) {
  const out = new Map();
  for (const c of def.commands) if (c.kind === 'normal' && STRENGTH[c.buttons] && !c.throw && !out.has(c.move)) out.set(c.move, STRENGTH[c.buttons]);
  return out;
}

/** The moves that count as heavy attacks: normals on the H button alone, throws left out. */
export function heavyMoves(def) {
  return new Set(def.commands.filter((c) => c.kind === 'normal' && c.buttons === 'H' && !c.throw).map((c) => c.move));
}

/** What kind of line entering a state calls for: 'light' | 'medium' | 'heavy' | 'special' | 'super' | 'cashout' | 'other'. */
export function classOf(def, state, strengths = normalStrengths(def)) {
  const move = def.states[state]?.move;
  if (!move) return 'other';
  if (move.cashout || def.states[state].cashout) return 'cashout';
  if (move.kind === 'super') return 'super';
  if (move.kind === 'normal') return strengths.get(state) ?? 'other';
  return 'special';
}

/** The line (a file or a list to pick from) for a state a fighter just entered, or null. */
export function lineFor(def, state, strengths = normalStrengths(def)) {
  const V = def.art?.voice;
  if (!V) return null;
  if (V.on?.[state]) return V.on[state];
  const k = classOf(def, state, strengths);
  if (k === 'light' || k === 'medium' || k === 'heavy') return V[k] && strengths.get(state) === k ? V[k] : null;
  if (k === 'super' || k === 'cashout') return V.super ?? null;
  return null;
}

/** Round 1's intro line against this opponent, or null. */
export function introFor(def, oppId) {
  const list = def.art?.voice?.intro ?? [];
  return list.find((l) => !l.vs || l.vs === oppId)?.play ?? null;
}

/**
 * Watches one fight at a time: update(game, world) after every step returns the lines to start now,
 * [{ p, id, file, kind, group }] (group 'vo_moment' or 'vo_fight'; kind as in mix.json `voice.chance`).
 * A new game object (a rematch, another screen) starts over. Nothing on the first look at a fighter (no state entered yet).
 * `random` (0 to 1) rolls the chance to speak and picks from a list of lines; tests pass their own.
 */
export function createVoiceWatch({ random = Math.random, voice = DEFAULT_VOICE, tiers = null } = {}) {
  const lastFile = new Map(); // character id → the last file it said
  const pick = (id, f) => {
    if (!Array.isArray(f)) return f;
    const before = lastFile.get(id);
    const list = f.length > 1 && f.includes(before) ? f.filter((x) => x !== before) : f;
    return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  };
  const groupOf = (kind) => (voice.moments.includes(kind) ? 'vo_moment' : 'vo_fight');
  let seen = null, last = [null, null], intro = [false, false], strengths = [null, null], ended = false;
  return {
    update(game, world) {
      if (game !== seen) { seen = game; last = [null, null]; intro = [false, false]; strengths = world.chars.map(normalStrengths); ended = false; }
      const out = [];
      const say = (i, kind, line) => {
        if (!line) return;
        const chance = voice.chance[kind] ?? 1;
        if (chance < 1 && !(random() < chance)) return;
        const def = world.chars[i];
        const file = pick(def.id, line);
        if (!file) return;
        lastFile.set(def.id, file);
        out.push({ p: i, id: def.id, file, kind, group: groupOf(kind) });
      };
      for (const p of game.players) {
        const def = world.chars[p.id], i = p.id;
        if (!intro[i]) {
          intro[i] = true;
          const m = game.match;
          if (m && m.round === 1 && m.phase === 'intro') say(i, 'intro', introFor(def, world.chars[1 - i].id));
        }
        const was = last[i];
        if (was && (was.state !== p.state || p.frame < was.frame)) say(i, classOf(def, p.state, strengths[i]), lineFor(def, p.state, strengths[i]));
        last[i] = { state: p.state, frame: p.frame };
      }
      for (const c of game.cues ?? []) {
        const v = 1 - c.p, V = world.chars[v]?.art?.voice;
        if (!V) continue;
        if (c.type === 'hit' || c.type === 'counter' || c.type === 'witness') {
          const src = world.chars[c.p], move = src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move;
          const heavy = tiers ? tierOf(move, c, tiers) > 0 : true;
          say(v, heavy ? 'hurtHeavy' : 'hurtLight', heavy ? V.hurtHeavy : V.hurtLight);
        } else if (c.type === 'block') say(v, 'block', V.block);
      }
      const m = game.match;
      if (m && m.phase === 'end' && !ended) {
        ended = true;
        for (const p of game.players) {
          const V = world.chars[p.id].art?.voice;
          if (!V || m.winner === undefined || m.winner === null) continue;
          if (m.winner === p.id) say(p.id, 'win', V.win);
          else if (m.winner === 1 - p.id) say(p.id, 'lose', V.lose);
        }
      }
      return out;
    },
  };
}
