// Mission mode's goal checker. Reads the game after every step (states, cues) and counts each lesson goal.
// Pure (no DOM): never changes the game. Lessons and their goals are data: data/system/missions.json.
import DATA from '../../data/system/missions.json' with { type: 'json' };

export const MISSIONS = DATA;

const HITS = new Set(['hit', 'counter', 'witness']);

/** Move id → { kind, buttons } for one character: from its commands, else its state, else a projectile (special). */
export function moveInfo(def) {
  const map = new Map();
  for (const c of def.commands) if (!map.has(c.move)) map.set(c.move, { kind: c.kind, buttons: c.buttons });
  return (id) => map.get(id)
    ?? (def.states[id]?.kind ? { kind: def.states[id].kind, buttons: '' } : null)
    ?? (def.projectiles?.[id] ? { kind: 'special', buttons: '' } : { kind: '', buttons: '' });
}

/**
 * One lesson's progress. world: the game's world; lesson: an entry of missions.json lessons; you = 0 (P1).
 * update(game) after each step; goals[i] = { label, have, need }; done = every goal met.
 */
export function createMission(world, lesson, you = 0) {
  const def = world.chars[you];
  const info = moveInfo(def);
  const goals = lesson.goals.map((g) => ({ ...g, have: 0 }));
  let prev = null; // your state last step
  let jumpSeen = false; // this jump has been counted

  function count(g, n = 1) { g.have = Math.min(g.need, g.have + n); }

  return {
    goals,
    get done() { return goals.every((g) => g.have >= g.need); },
    update(game) {
      const me = game.players[you];
      const entered = me.state !== prev;
      for (const g of goals) {
        if (g.have >= g.need) continue;
        if (g.type === 'frames' && g.states.includes(me.state)) count(g);
        else if (g.type === 'enter' && entered && g.states.includes(me.state)) count(g);
        else if (g.type === 'jump' && me.state === 'jump' && !jumpSeen && me.frame >= 1) {
          const v = Math.sign(me.vx * me.facing);
          const dir = v > 0 ? 'forward' : v < 0 ? 'back' : 'neutral';
          if (dir === g.dir) count(g);
        } else if (g.type === 'hit') {
          for (const c of game.cues) {
            if (!HITS.has(c.type) || c.p !== you) continue;
            if (g.throw && !c.throw) continue;
            if (g.minHits && (c.hits | 0) < g.minHits) continue;
            if (g.air && !(me.y > 0)) continue;
            if (g.kind || g.buttons) {
              const m = info(c.move);
              if (g.kind && m.kind !== g.kind) continue;
              if (g.buttons && m.buttons !== g.buttons) continue;
            }
            count(g);
          }
        } else if (g.type === 'cue') {
          const by = g.by === 'dummy' ? 1 - you : you;
          for (const c of game.cues) {
            if (c.type !== g.cue || c.p !== by) continue;
            if (g.whiff === false && c.whiff) continue;
            count(g);
          }
        }
      }
      if (me.state === 'jump' && me.frame >= 1) jumpSeen = true;
      else if (me.state !== 'jump') jumpSeen = false;
      prev = me.state;
    },
  };
}

/** Training settings for a lesson: the defaults with the lesson's dummy setup and resource locks on top. */
export function lessonSettings(defaults, lesson) {
  return { ...defaults, refill: 'on', ...(lesson.dummy ?? {}), res: { ...(lesson.res ?? {}) } };
}
