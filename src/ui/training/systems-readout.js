// Training readouts for the universal systems: what the current (or last) combo did, per player being hit, and the
// attack data of each player's last hit or block (move, raw and scaled damage, the scaling it got, stun, guard, the
// Devotion both sides gained). Pure: reads the game and its cues after each step, changes nothing. The overlay draws
// `lines(i)` and `hit(i)`; the numbers come from the core's own cues, never from the move tables.

const HIT_TYPES = new Set(['hit', 'counter', 'witness']);
const SOURCE_LABELS = { hit: 'hits', blocked: 'blocked', special: 'specials', vow: 'Vow', hurt: 'taking hits', parry: 'parry' };
/** The hit states, as the readout names them (the state the fighter being hit is in). */
export const HIT_STATE_LABELS = { hitStand: 'hitstun', hitStandHeavy: 'hitstun (heavy)', hitCrouch: 'hitstun (crouching)', hitAir: 'air hitstun', hitLaunch: 'air hitstun (launched)', hitBounce: 'air hitstun (ground bounce)', hitSpin: 'SPIN', hitTumble: 'TUMBLE', hitBackflip: 'BACKFLIP', hitAirSpin: 'AIR SPIN', slide: 'SLIDE',
  crumple: 'CRUMPLE', knockdown: 'HARD KNOCKDOWN (OTG can hit)', knockdownSoft: 'soft knockdown (can get up)', tumble: 'falling (can air tech)', thrown: 'thrown' };

export function createSystemsReadout() {
  // Per attacker (0 / 1): the combo they are doing or last did, their last Rite event, their last hit's kind.
  const combo = [null, null];
  const rite = [null, null];
  const counter = [null, null];
  const otg = [false, false]; // their last hit was an OTG pickup
  const last = [null, null]; // per attacker: their last hit or block, as the core reported it
  const meterBefore = [0, 0];

  function update(game, world) {
    const unit = world.meter?.unit ?? 100;
    const gained = game.players.map((p, i) => Math.round((p.meter - meterBefore[i]) / unit));
    for (const p of game.players) meterBefore[p.id] = p.meter;
    for (const c of game.cues) {
      if ((HIT_TYPES.has(c.type) || c.type === 'block') && !c.throw) {
        last[c.p] = { move: c.move, kind: c.type, damage: c.damage ?? 0, raw: c.raw ?? null, scalePct: c.hitScale != null ? Math.round(c.hitScale / 100) : null,
          stun: c.stun ?? null, air: !!c.air, guard: c.guard ?? null, gain: gained[c.p], gainD: gained[1 - c.p], hits: c.hits ?? 0, frame: game.frame };
      } else if (c.type === 'hit' && c.throw) last[c.p] = { move: c.move, kind: 'throw', damage: c.damage ?? 0, raw: null, scalePct: null, stun: null, air: false, guard: 'throw', gain: gained[c.p], gainD: gained[1 - c.p], hits: 1, frame: game.frame };
      if (c.type === 'ritecancel') rite[c.p] = 'Rite Cancel';
      if (c.type === 'riteful') rite[c.p] = `Riteful ${c.move.replace(/_rf$/, '')}`;
      if (c.type === 'cashout') rite[c.p] = `Cashout (max ${c.max})`;
      // The kind of the hit that STARTED the combo (later hits are always plain).
      if (HIT_TYPES.has(c.type) && c.hits === 1) counter[c.p] = c.type;
      if (HIT_TYPES.has(c.type)) otg[c.p] = !!c.otg;
    }
    for (const v of game.players) {
      const a = 1 - v.id;
      const k = v.combo;
      if (!k) { if (combo[a]) combo[a].live = false; continue; }
      const C = world.combo;
      combo[a] = {
        live: true,
        hits: k.hits,
        damage: k.damage,
        scalePct: Math.round(k.scale / 100), // damage scaling for the next hit, in percent
        decay: Math.max(0, k.time - k.extend), // the hitstun-decay timer (frames; a Witness combo's runs late)
        decayEnd: C.techOutAt ?? null, // where hitstun reaches nothing and the opponent can tech out
        juggle: k.juggle,
        juggleLimit: C.juggleLimit ?? null,
        otg: k.otg | 0, // OTG pickups used (the limit is in combo.json hitStates)
        witness: !!k.witness,
        gave: Math.round(k.gave / unit), // Devotion the attacker got from Give this combo
        took: Math.round(k.took / unit), // Devotion the defender got from Take this combo
        by: Object.fromEntries(Object.entries(k.by).map(([s, n]) => [s, Math.round(n / unit)])),
      };
    }
  }

  /** Text lines for attacker i (empty until they have hit something). */
  function lines(i, game) {
    const out = [];
    const k = combo[i];
    if (k) {
      out.push(`${k.live ? 'combo' : 'last combo'}: ${k.hits} hits, ${k.damage} damage`);
      out.push(`scaling ${k.scalePct}%   juggle ${k.juggle}${k.juggleLimit !== null ? `/${k.juggleLimit}` : ''}`);
      out.push(`decay timer ${k.decay}${k.decayEnd !== null ? `/${k.decayEnd}` : ''}${k.witness ? '  (Witness +)' : ''}`);
      const by = Object.entries(k.by).filter(([, n]) => n > 0).map(([s, n]) => `${SOURCE_LABELS[s] ?? s} ${n}`);
      out.push(`Devotion: ${by.length ? by.join(', ') : 'none'}`);
      // The hit state of the fighter being hit, while the combo is alive, and whether the OTG has been used.
      const label = k.live && game ? HIT_STATE_LABELS[game.players[1 - i].state] : null;
      if (label || k.otg) out.push(`${label ? `state: ${label}` : 'state: -'}${k.otg ? `   OTG used${otg[i] && k.live ? ' (this hit)' : ''}` : ''}`);
    }
    if (counter[i]) out.push(`starter: ${counter[i] === 'hit' ? 'normal hit' : counter[i] === 'counter' ? 'COUNTER' : 'WITNESS'}`);
    if (rite[i]) out.push(`Rite: ${rite[i]}`);
    const debt = game ? game.players[i].debt : 0;
    if (debt > 0) out.push(`Debt ${debt}`);
    return out;
  }

  return { update, lines, hit: (i) => last[i], reset() { last[0] = last[1] = null; combo[0] = combo[1] = null; },
    get combo() { return combo; }, get rite() { return rite; }, get counter() { return counter; } };
}
