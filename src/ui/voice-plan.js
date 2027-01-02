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
//     "trims": { "<file>": dB },                     // a file's level fix, so it sits with the others (music.js)
//   and the ranked lines (Neta, Jay's brief of Dec 25; they use their own chance, not mix.json's):
//     "say": [{ "in": ["<state>", ..], "at": 14, "play": .., "rank": "special", "chance": 0.33, "cuts": true, "endsWhenHit": true }],
//     "hurt": { "light" | "heavy" | "launch": { "play", "chance" } }, // he is hit
//     "round": { "start", "win", "lose", "timeLoss", "matchWin", "matchLose" }, // each a line; one left out is silence
//     "noRepeat": true }                             // never the same ranked line twice in a row, where there are several
//   In a ranked list, a list inside the list is several takes of one line. "<file>#t=1.2,1.8" plays only those seconds.
// Any line may be a list of files: one is picked at random each time, never the same file twice running.
// Files are paths inside the character's folder (data/characters/<id>/). How often each kind of line is said and which
// are "moments" (louder group, they dip the music) is data/system/mix.json `voice`.

import { tierOf } from './hit-sound-plan.js';

const DEFAULT_VOICE = {
  chance: { light: 0.25, medium: 0.6, heavy: 1, special: 1, super: 1, cashout: 1, other: 1, hurtLight: 0.4, hurtHeavy: 1, block: 0.15 },
  moments: ['select', 'intro', 'super', 'cashout', 'win', 'lose'],
};
/**
 * Which ranked line cuts off which: one only comes out when nothing is being said, or something of a lower rank is.
 * (stance = Neta's Abide: a special like the others, but the stance attack that follows it may speak over it.)
 * Every other line has no rank: it always comes out, and anything cuts it off.
 */
export const RANK = { normal: 1, throw: 2, stance: 3, special: 4, super: 5, hurt: 6, round: 9 };
const RANKED_MOMENTS = new Set(['super', 'round']); // these play in vo_moment and dip the music
const HURT_HEAVY = 800; // base damage from which a hit is a heavy one, and below which (LIGHT) a light one: as the hit sparks
const HURT_LIGHT = 500;
const AIR_HIT = new Set(['hitAir', 'hitLaunch', 'hitBounce', 'hitSpin', 'hitTumble', 'hitBackflip', 'hitAirSpin', 'tumble']);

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

/** The ranked round line a fighter says as the match enters this phase ('ko', 'timeup', 'end'), by name in `round`, or null. */
export function roundLine(match, i, roundsToWin) {
  if (match.phase === 'end') return match.winner === i ? 'matchWin' : null;
  if (match.phase !== 'ko' && match.phase !== 'timeup') return null;
  if (match.roundWinner !== 0 && match.roundWinner !== 1) return null; // a draw
  const last = match.wins[match.roundWinner] + 1 >= roundsToWin;
  if (match.roundWinner === i) return last ? null : 'win'; // the match's winner speaks when it is over
  return match.phase === 'timeup' ? 'timeLoss' : last ? 'matchLose' : 'lose';
}

/**
 * The ranked lines of one fight: update(game, world, playing) → [{ p, id, file, kind, group, rank }], or { p, stop: true }
 * to silence a side. `playing(i)`: the rank of the line side i is saying (0 = none, or one without a rank).
 */
function createRanked(random) {
  const any = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const said = [{}, {}]; // per side: the line last picked from each list
  let seen = null, last = [null, null], phase = null, starting = [false, false], ending = [false, false];
  function pick(f, i, noRepeat) {
    if (!Array.isArray(f)) return f;
    const key = JSON.stringify(f);
    const line = any(noRepeat && f.length > 1 ? f.filter((l) => JSON.stringify(l) !== said[i][key]) : f);
    said[i][key] = JSON.stringify(line);
    return Array.isArray(line) ? any(line) : line;
  }
  return {
    update(game, world, playing) {
      if (game !== seen) { seen = game; last = [null, null]; phase = null; starting = [false, false]; ending = [false, false]; }
      const out = [], m = game.match;
      const turned = !!m && m.phase !== phase; // the match just went into this phase
      if (m) phase = m.phase;
      for (const p of game.players) {
        const def = world.chars[p.id], i = p.id, V = def.art?.voice, was = last[i];
        const entered = !!was && (was.state !== p.state || p.frame < was.frame);
        last[i] = { state: p.state, frame: p.frame };
        if (!V) continue;
        const calls = []; // of the lines called for this frame, the highest that may come out
        const R = V.round;
        if (R && m) {
          if (turned) starting[i] = m.phase === 'intro';
          if (starting[i]) calls.push({ play: R.start, rank: 'round' }); // waits while a line from the last round finishes
          if (turned) calls.push({ play: R[roundLine(m, i, world.match.roundsToWin)], rank: 'round' });
        }
        const hit = (game.cues ?? []).find((c) => (c.type === 'hit' || c.type === 'counter' || c.type === 'witness') && c.p === 1 - i);
        if (hit) {
          if (ending[i]) { out.push({ p: i, stop: true }); ending[i] = false; }
          const kind = AIR_HIT.has(p.state) && was && !AIR_HIT.has(was.state) ? 'launch' : hit.raw >= HURT_HEAVY ? 'heavy' : hit.raw < HURT_LIGHT ? 'light' : null;
          if (V.hurt?.[kind]) calls.push({ ...V.hurt[kind], rank: 'hurt' });
        }
        if (was) {
          for (const s of V.say ?? []) {
            const at = s.at ?? 0;
            if (s.in.includes(p.state) && p.frame >= at && (entered || was.frame < at)) calls.push(s);
          }
        }
        const now = playing(i);
        const call = calls.filter((c) => c.play && (RANK[c.rank] > now || (c.cuts && RANK[c.rank] === now)) && (c.chance == null || random() < c.chance))
          .sort((a, b) => RANK[b.rank] - RANK[a.rank])[0];
        if (!call) continue;
        if (call.play === R?.start) starting[i] = false;
        ending[i] = !!call.endsWhenHit;
        out.push({ p: i, id: def.id, file: pick(call.play, i, V.noRepeat), kind: call.rank, group: RANKED_MOMENTS.has(call.rank) ? 'vo_moment' : 'vo_fight', rank: RANK[call.rank] });
      }
      return out;
    },
  };
}

/**
 * Watches one fight at a time: update(game, world, playing) after every step returns the lines to start now,
 * [{ p, id, file, kind, group }] (group 'vo_moment' or 'vo_fight'; kind as in mix.json `voice.chance`).
 * A new game object (a rematch, another screen) starts over. Nothing on the first look at a fighter (no state entered yet).
 * `random` (0 to 1) rolls the chance to speak and picks from a list of lines; tests pass their own.
 */
export function createVoiceWatch({ random = Math.random, voice = DEFAULT_VOICE, tiers = null } = {}) {
  const ranked = createRanked(random);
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
    update(game, world, playing = () => 0) {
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
      out.push(...ranked.update(game, world, playing));
      return out;
    },
  };
}
