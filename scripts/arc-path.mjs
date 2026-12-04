// The Crescent Throw's flight paths (Jay's Dec 1 brief, 236 Crescent Throw), worked out here so the game reads a
// table of whole-ish px and never does trigonometry (src/core has no floating-point maths):
//   node scripts/arc-path.mjs            writes each 236 projectile's `path` into avner.toska.json
// In the brief's own px (his drawings' scale, K game px each): along the path s = 3 t + 0.55 t^2 / 2; the heading
// th = th0 + s / R (from straight ahead, up positive), so it dips first (th0 below 0), then curls upward:
//   x = R (sin th - sin th0)      up = R (cos th0 - cos th)
// The brief's own formula has y growing downward (canvas px); `up` here is the same curve in game terms.
import { readFileSync, writeFileSync } from 'node:fs';
import { editJSON } from './json-edit.mjs';

const K = 190 / 700; // game px per drawn px: standing Avner is 700 drawn px, 190 game px
export const ARCS = { crescentL: { R: 260, th0: -25 }, crescentM: { R: 420, th0: -20 }, crescentH: { R: 650, th0: -15 } };
const V0 = 3, ACCEL = 0.55;

export function arcPath({ R, th0 }, life) {
  const a = (th0 * Math.PI) / 180, out = [];
  for (let t = 0; t <= life; t++) {
    const th = a + (V0 * t + 0.5 * ACCEL * t * t) / R;
    out.push([+(R * (Math.sin(th) - Math.sin(a)) * K).toFixed(1), +(R * (Math.cos(a) - Math.cos(th)) * K).toFixed(1)]);
  }
  return out;
}

// The EX Crescent Throw (Jay, Dec 1): straight out `reach` game px, slowing to a stop at age `turn`, then back the
// same way, speeding up, to `home` px (behind where it was thrown: it comes back to his hand, bringing what it
// carries in front of him; a boomerang). Level: up stays 0.
export const BOOMERANGS = { crescentEX: { reach: 300, turn: 22, home: -60 } };
export function boomerangPath({ reach, turn, home = 0 }, life) {
  const out = [];
  for (let t = 0; t <= life; t++) {
    const u = t <= turn ? 1 - t / turn : (t - turn) / turn; // 1 at the throw, 0 at the turn, 1 back home
    out.push([+(t <= turn ? reach * (1 - u * u) : reach - (reach - home) * u * u).toFixed(1), 0]);
  }
  return out;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const f = 'data/characters/avner/avner.toska.json';
  const t = readFileSync(f, 'utf8'), j = JSON.parse(t);
  const ops = [];
  for (const [name, b] of Object.entries(BOOMERANGS)) {
    const p = j.projectiles?.[name];
    if (p) ops.push({ op: p.path ? 'set' : 'add', path: ['projectiles', name, 'path'], value: boomerangPath(b, p.lifetime ?? 2 * b.turn) });
  }
  for (const [name, arc] of Object.entries(ARCS)) {
    const p = j.projectiles?.[name];
    if (!p) { console.log(name, 'not in the character file (skipped)'); continue; }
    ops.push({ op: p.path ? 'set' : 'add', path: ['projectiles', name, 'path'], value: arcPath(arc, p.lifetime ?? 70) });
  }
  writeFileSync(f, editJSON(t, ops));
  for (const [name, arc] of Object.entries(ARCS)) { const q = arcPath(arc, 60); console.log(name, 'at 20:', q[20], 'at 40:', q[40], 'at 60:', q[60]); }
}
