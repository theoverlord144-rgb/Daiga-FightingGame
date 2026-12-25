// The audio mix's rules (Jay's audio mix brief, Dec 13). Pure: every decision about what may play, how loud and for
// how long is made here from the numbers in data/system/mix.json; src/ui/music.js only carries them out on the
// browser's Web Audio graph. Never touches the game's rules.
//
//   dB helpers and the slider curve · createPool (stacking limits, same-frame merge, retrigger gap, priority cuts)
//   duckDepth (the music dips) · vary (pitch / volume variation, combo rise) · createTakes (never the same take twice)

/** Decibels to a gain factor (-Infinity = silent). */
export const dbToGain = (db) => (db === -Infinity ? 0 : 10 ** (db / 20));
/** A gain factor to decibels. */
export const gainToDb = (g) => (g <= 0 ? -Infinity : 20 * Math.log10(g));

/**
 * A player slider (0 to 100) in decibels: 100 = 0 dB, every halving takes `perHalving` dB off (10 by default, so
 * 50 is about half as loud), 0 = silent.
 */
export function sliderDb(v, perHalving = 10) {
  if (!(v > 0)) return -Infinity;
  return perHalving * Math.log2(Math.min(v, 100) / 100);
}

/** Which mix group a library table's sound belongs to, and its kind for the stacking limits. */
export function tableOf(mix, key) {
  const table = key.slice(0, key.indexOf('.'));
  return mix.tables[table] ?? null;
}

/** A group's place in the cutting order: 0 is kept longest. Music (never in the pool) and unknown groups come last. */
export function priorityOf(mix, group) {
  const i = mix.priority.indexOf(group);
  return i < 0 ? mix.priority.length : i;
}

/**
 * The music's dip at time `now` (seconds) from the ducks running, per target ('music', 'sfx_move', 'vo_fight', ...):
 * { target: dB below 0 }. Ducks never add up: each target takes the deepest one. A duck is
 * { depth: { target: dB }, fade, hold (seconds, or null = held until `released`), recover, start, released }.
 */
export function duckDepth(ducks, now) {
  const out = {};
  for (const d of ducks) {
    const t = now - d.start;
    if (t < 0) continue;
    let share;
    if (t < d.fade) share = d.fade > 0 ? t / d.fade : 1;
    else {
      const end = d.hold === null ? d.released : d.start + d.fade + d.hold;
      if (end === null || end === undefined || now <= end) share = 1;
      else share = d.recover > 0 ? Math.max(0, 1 - (now - end) / d.recover) : 0;
    }
    for (const [target, depth] of Object.entries(d.depth)) out[target] = Math.max(out[target] ?? 0, depth * share);
  }
  return out;
}

/** A duck has finished recovering (it can be dropped). */
export function duckDone(d, now) {
  const end = d.hold === null ? d.released : d.start + d.fade + d.hold;
  return end !== null && end !== undefined && now > end + d.recover;
}

/** A duck from its mix.json entry, starting now. `hold: "line"` / `"paused"` = held until released. */
export function makeDuck(name, entry, now) {
  const depth = {};
  for (const [k, v] of Object.entries(entry.depth)) depth[k] = v;
  return { name, depth, fade: entry.fade, hold: typeof entry.hold === 'number' ? entry.hold : null, recover: entry.recover, start: now, released: null };
}

/**
 * Pitch and level variation for one play: { rate, db }. Only the groups listed in mix.variation.groups vary; the
 * combo rise lifts a hit's pitch by `perHit` for every hit of the combo so far (`hits`), capped at `max`.
 */
export function vary(mix, group, { random = Math.random, hits = 0, rise = true, kind = null } = {}) {
  const V = mix.variation;
  if (!V.groups.includes(group)) return { rate: 1, db: 0 };
  let rate = 1 + (random() * 2 - 1) * V.pitch;
  const db = (random() * 2 - 1) * V.volume;
  if (rise && kind === 'hit' && V.comboRise && hits > 1) rate *= 1 + Math.min(V.comboRise.max, (hits - 1) * V.comboRise.perHit);
  return { rate, db };
}

/** Picks one of several takes at random, never the same one twice in a row (per name). */
export function createTakes(random = Math.random) {
  const last = new Map();
  return {
    pick(name, n) {
      if (n <= 1) return 0;
      const before = last.get(name);
      let i = Math.min(n - 1, Math.floor(random() * (before === undefined ? n : n - 1)));
      if (before !== undefined && i >= before) i += 1;
      last.set(name, i);
      return i;
    },
  };
}

/**
 * Everything playing, and the stacking rules (mix.limits). `request` decides about one sound:
 *   { key, group, kind, frame, now, dur, db } → { play: false } | { merge: id, boost } | { play: true, id, cut: [ids] }
 * `frame` (a game frame, or undefined for sounds outside a fight) drives the same-frame merge and the retrigger gap.
 * The caller cuts the ids in `cut` (with a short fade) and tells the pool with `end(id)` when a sound stops early.
 */
export function createPool(mix) {
  const L = mix.limits;
  let next = 1;
  let live = [];
  const lastFrame = new Map(); // key → the game frame it last started on
  const prio = (group) => priorityOf(mix, group);
  const pool = {
    get live() { return live; },
    prune(now) { live = live.filter((s) => s.until > now); },
    end(id) { live = live.filter((s) => s.id !== id); },
    request({ key, group, kind = null, frame, now, dur, db = 0 }) {
      pool.prune(now);
      if (frame !== undefined) {
        const twin = live.find((s) => s.key === key && s.frame === frame);
        if (twin) {
          if (twin.boosted) return { play: false };
          twin.boosted = true;
          twin.db += L.sameFrameBoost;
          return { merge: twin.id, boost: L.sameFrameBoost };
        }
        const was = lastFrame.get(key);
        if (was !== undefined && frame > was && frame - was <= L.retriggerFrames) return { play: false };
      }
      const cut = [];
      const drop = (s) => { cut.push(s.id); live = live.filter((x) => x !== s); };
      const oldest = (list) => list.reduce((a, b) => (b.start < a.start ? b : a));
      const rule = kind ? L.kinds[kind] : null;
      if (rule?.each) {
        const same = live.filter((s) => s.key === key);
        if (same.length >= rule.each) drop(oldest(same));
      }
      if (rule?.all) {
        const same = live.filter((s) => s.kind === kind);
        if (same.length >= rule.all) drop(oldest(same));
      }
      const gmax = L.groups[group]?.max;
      if (gmax) {
        const same = live.filter((s) => s.group === group);
        if (same.length >= gmax) {
          const quietest = same.reduce((a, b) => (b.db < a.db ? b : a));
          if (quietest.db <= db) drop(quietest);
          else return { play: false, cut };
        }
      }
      if (live.length >= L.total) {
        const low = Math.max(...live.map((s) => prio(s.group)));
        if (prio(group) >= low) return { play: false, cut };
        drop(oldest(live.filter((s) => prio(s.group) === low)));
      }
      const id = next++;
      live.push({ id, key, group, kind, frame, start: now, until: now + dur, db, boosted: false });
      if (frame !== undefined) lastFrame.set(key, frame);
      return { play: true, id, cut };
    },
  };
  return pool;
}

/** Pan for a sound at screen x (0 to width): full left edge = -max, full right edge = +max, clamped. */
export function panFor(sx, width, max) {
  if (!Number.isFinite(sx) || !width) return 0;
  return Math.max(-max, Math.min(max, (sx / width * 2 - 1) * max));
}
