// Devotion: the super meter's rules (data/system/systems.json "devotion"), the same for every character.
//
// The data is written in Devotion points (a bar is 100, the meter holds 400). The game keeps whole numbers only:
// one Devotion point is `unit` (100) meter units, so a bar is 10000 units. Nothing here is read during a frame
// except those integers.

const toPct = (n) => Math.round(n * 10000);

/** The system's Devotion rules, in game units. */
export function compileDevotion(src) {
  if (!src) return null;
  const unit = src.unit ?? 100;
  const dv = (n) => Math.round((n ?? 0) * unit);
  const g = src.gain || {};
  return {
    unit,
    barSize: dv(src.barSize ?? 100),
    superCost: Object.fromEntries(Object.entries(src.superCost || { 1: 100 }).map(([level, n]) => [level, dv(n)])),
    gain: {
      hitPerPct: dv(g.hitPerPct), // the attacker, per 1% of the opponent's max health dealt
      blockedPerPct: dv(g.blockedPerPct), // the attacker, per 1% (of the defender's max health) the blocked hit would have done
      special: dv(g.special), // doing a special move
      hurtPerPct: dv(g.hurtPerPct), // the defender, per 1% of their max health lost
      vowAbsorb: toPct(g.vowAbsorb ?? 0.5), // a hit absorbed by Vow: this share of what taking it would give
    },
    takeCap: dv(src.takeCapPerCombo ?? 150),
  };
}

/** `perPct` units for every 1% of `maxHealth` that `damage` is (whole units, rounded down). */
export const perPercent = (damage, maxHealth, perPct) => (damage <= 0 ? 0 : Math.trunc((damage * 100 * perPct) / maxHealth));
