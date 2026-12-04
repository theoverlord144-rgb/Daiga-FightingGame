# Combo system: the owner's brief (kept word for word), then the agreed plan

Pasted by the owner (Jay) on Dec 1, 2026, asking for a review first and no code. The brief is unedited between the
two rules below. The review, the cuts Jay asked for ("being brutally honest what would you add and what would you
leave out?") and the build plan follow it. **Status: planned, not started. Jay: "make a plan but don't implement yet.
just hold off for now."**

---

# Toska Engine: Combo System Brief (Dec 1)

## What I want from you

This brief describes the combo system I want for the Toska Engine. **Don't change any code yet.** Read it, compare it to the engine as it is now, and report back with:

1. **Where we stand.** For each numbered rule in Part 2, say whether it's built, partly built or missing. Name the files and functions involved, and anything the engine does today that this would replace or conflict with.
2. **What it would take.** A short plan in order, with the risky parts named: what changes in the core rules, the move data, the move editor and training mode.
3. **What you think.** An honest opinion: what you like, what worries you, what you'd change, and any rule that will be hard to tune or easy to break. Disagree where you think I'm wrong.
4. **Questions.** Anything in here that's unclear or contradicts the engine's current design.

Write the report in plain words. I'm a designer and fighting-game player, not a programmer, so explain any code term you have to use.

---

## Part 1: The idea in plain words

The goal is BlazBlue Central Fiction's combo system at the speed of Marvel 3, with a few safety nets taken from other anime fighters.

- **Every combo has a stopwatch.** It starts on the first hit. For about 8 seconds, hits stun as long as normal. After that, each hit stuns a little less, so links get harder. By about 14 seconds nothing combos and the opponent gets out.
- **How you start matters.** A big punish starts the stopwatch at zero. A jab or a low starts it partway through, so it gets a shorter combo.
- **Time in the air counts extra.** While the opponent is airborne, the stopwatch runs 1.5× faster, so juggles end sooner than ground combos.
- **Repeating moves costs you.** Some moves push the stopwatch forward when they're used a second time in one combo.
- **Bounces are limited.** One ground bounce and one wall bounce per combo, and three bounces or knockdowns in total. On the third, the combo ends.
- **Damage is separate from stun.** Damage shrinks hit by hit through its own system. The stopwatch only decides how long a combo can last.

---

## Part 2: The rules, with numbers

All times are in frames at 60 fps (60 frames = 1 second). Every number is a starting value to tune, and all of them should live in data so I can change them without touching code.

### Rule 1: The combo clock

**What it counts:** frames since the first hit of the combo. It keeps running through hitstop, bounces and juggles. It resets only when the combo ends, meaning the opponent is no longer in hitstun, untech time or a bounce or knockdown that's part of the combo.

Every hit's hitstun (opponent on the ground) and untech time (opponent in the air, the time before they can recover) is reduced by the current clock value. The table is BlazBlue's:

| Clock | Change to every hit's hitstun and untech |
|---|---|
| 0–479F | none |
| 480F+ | −2F |
| 540F+ | −4F |
| 600F+ | −6F |
| 660F+ | −9F |
| 720F+ | −12F |
| 780F+ | −15F |
| 820F+ | every hit gives 1F only (the combo is over) |

- **Minimum:** untech never goes below 1F. Hitstun never goes below 1F.
- **Crouching opponent:** +2F hitstun.

### Rule 2: Air time runs faster

While the opponent is airborne, each frame adds **1.5** to the clock instead of 1. Decided: 1.5 for now, kept as a single global value.

### Rule 3: Starter rating

Every move has a starter rating. If the move is the **first hit** of a combo, its value is added to the clock at once.

| Rating | Added to clock | Typical moves |
|---|---|---|
| Long (L) | 0F | Heavies, counter hits on big moves, punishes |
| Normal (N) | 180F | Most mediums |
| Short (S) | 360F | Jabs, lows, projectiles (e.g. Avner's crescent throw) |
| Very Short (VS) | 540F | Invincible reversals |

### Rule 4: Same Move Proration (repeat penalty)

Every move has an SMP level from 0 to 3. The **second and later** times a move hits in the same combo, its value is added to the clock.

| SMP level | Added to clock per repeat |
|---|---|
| 0 | 0F (no penalty) |
| 1 | 120F |
| 2 | 240F |
| 3 | 360F |

- **Tracking:** track **every** move used in the combo, not a short list. Persona 4 Arena only remembered 10 moves, and long combos escaped the penalty; that's the bug to avoid.
- **Variants:** different versions of a special (L, M, H, charged, EX) count as separate moves unless the move data says they share an identity. Add a field for that.
- **Multi-hit moves:** one use counts once, however many hits it has.
- **Visual cue:** flash the opponent briefly when SMP triggers, like BlazBlue's blue flash.

### Rule 5: Bounce budget (hard cap)

| Limit | Value |
|---|---|
| Ground bounces per combo | 1 |
| Wall bounces per combo | 1 |
| Bounces + knockdowns per combo, in total | 3 |

- **Second ground or wall bounce:** that bounce property doesn't trigger. The hit acts as an ordinary launch or knockback instead.
- **Third bounce or knockdown:** the combo ends at once. The opponent goes into a knockdown they can't be hit out of (they can tech or wake up as normal), whatever is left on the clock.
- **What counts:** "knockdown" means any state where the opponent touches the floor in a downed state inside the combo, including OTG pickups (hitting a downed opponent).

### Rule 6: Gravity on repeats (optional, off by default)

From a move's 3rd use in a combo, add a little extra gravity to the opponent for the rest of the combo (Strive does +1.5 gravity per repeat). Build the field, but leave it at 0 unless testing shows an air loop that beats the clock.

### Rule 7: Damage scaling (separate from the clock)

```
damage = base damage × character combo rate × P1 of the first hit × P2 of every earlier hit
```

- **P1:** applies only when the move is the combo's first hit.
- **P2:** applies after every hit.
- **Character combo rate:** applies from the 2nd hit on. Avner: 80%.
- **Floors:** supers deal at least 20% of their base damage. Throws always deal full damage.
- **Minimum:** every hit deals at least 1.

The clock and damage are deliberately separate: damage decides how much a combo is *worth*, the clock decides how long it can *last*.

### Rule 8: How Toska's own systems fit

- **Witness (punish counter):** every later hit in that combo gets +3F hitstun and untech. It doesn't stack: two Witness hits still add +3F.
- **Absolve (combo breaker):** a flat cost, never cheaper as the combo goes on. The clock has no effect on it.
- **Perfect Link:** rewards Devotion meter. It never gives clock time back.
- **Devotion cancels** (any Rapid Cancel–style cancel): the clock keeps running. Meter buys a better route, not a longer combo.
- **Rites:** one combo may use more than one Rite part (e.g. charged Rite 1, later Rite 2), but each part only once per combo. A second use of the same part in one combo still comes out, but doesn't advance the Rite sequence (Dark Moon > Crescent > Half > Full). It also gets no special property, so no repeat wall bounce or launch. Treat that as a once-per-combo flag, separate from SMP.
- **Charged moves:** charge time runs on the clock like any other time, so a fully charged route trades reward for remaining time. That's intended.

### Rule 9: Training mode

- **Clock display:** show the combo clock live, plus each hit's hitstun or untech after decay.
- **Hit counter:** red while the combo is real, blue from the first hit the opponent could have escaped (BlazBlue's invalid-combo display).
- **Budget display:** show what's used of the bounce budget (ground 0/1, wall 0/1, total 0/3).

---

## Part 3: Data

### New fields per move (in the move editor)

| Field | Values | Default |
|---|---|---|
| `p1` | % (e.g. 90) | 100 |
| `p2` | % (e.g. 85) | 100 |
| `starterRating` | L / N / S / VS | N |
| `smpLevel` | 0–3 | 0 |
| `smpGroup` | optional id; moves sharing it count as one move for SMP | none |
| `groundHitstun` | frames | per move |
| `airUntech` | frames | per move |
| `bounce` | none / ground / wall | none |
| `knockdown` | yes / no | no |
| `oncePerCombo` | yes / no (Rites and similar set-pieces) | no |
| `gravityAdd` | number, used only if Rule 6 is on | 0 |

### Global values (one settings file)

| Value | Default |
|---|---|
| Decay table | Rule 1's table |
| Air clock multiplier | 1.5 |
| Starter values | 0 / 180 / 360 / 540 |
| SMP values | 0 / 120 / 240 / 360 |
| Bounce budget | ground 1, wall 1, total 3 |
| Crouch hitstun bonus | +2F |
| Witness bonus | +3F |
| Super damage floor | 20% |
| Repeat gravity | off |

---

## Part 4: A worked example (Avner)

This is the route I'm building toward: 5L > 5M (3 hits) > charged 5H (ground bounce) > charged Rite 1 (launch) > air follow-up.

My rough guess at the clock, before frame data is final:

| Step | Clock after (approx.) |
|---|---|
| 5L starter (Normal rating) | 180 + ~20 = ~200F |
| 5M, 3 hits | ~260F |
| Charged 5H, charge + hit | ~310F |
| Ground bounce float (air ×1.5) | ~370F |
| Charged Rite 1 (15F charge + rise) | ~420F |
| Air follow-up | crosses 480F: decay begins |

Please check this against Avner's real frame data in the engine and tell me what the actual clock would be, and whether the route still works once decay starts.

---

## Part 5: Decisions already made

- Clock-based limit, BlazBlue's table as the starting point.
- Air time counts 1.5× (for now).
- Bounce budget 1 / 1 / 3.
- More than one Rite part per combo is allowed, each part once.
- Absolve never gets cheaper as the combo runs.
- Perfect Link gives meter, not clock time.

**Still open:** whether the summoned Moon's multi-hit counts toward the bounce budget. Maybe; it'll be decided in testing. Tell me what you'd recommend.

---

## Background: where the pieces come from

| Piece | Taken from |
|---|---|
| Combo clock, starter ratings, SMP, P1/P2 damage, invalid-combo counter | BlazBlue (Chrono Phantasma / Central Fiction) |
| Air time decaying faster than ground time | DNF Duel's separate ground and air timers |
| 3 bounces/knockdowns then the combo ends | Under Night In-Birth II |
| Once-per-combo set-pieces | Melty Blood: Type Lumina (one launcher per combo) |
| Repeat gravity (optional) | Guilty Gear Strive's Same Attack Penalty |
| Tracking every move for SMP | Lesson from Persona 4 Arena's 10-move bug |

---
---

# The plan (Claude, Dec 1; not part of the brief)

## What the review found (the short version)

The engine already has a combo timer, but it pauses in hitstop, scales stun by percent from 120F and lets the
opponent tech out at 480F (`data/system/combo.json` `hitstunDecay` / `untechDecay` / `techOutAt`; `src/core/game.js`
step; `src/core/combat.js` `applyStrike`). On top of it sit juggle points (limit 10), an always-on per-hit juggle
gravity (`fighter.js` `move`), 50% repeat damage and hitstun, one hard launch / slide / crumple / OTG per combo, one
ground and one wall bounce, and Witness's ×1.5 hitstun with a 120F timer shift (`systems.json` `witness`).

Measured on Avner's 17-hit route (real frame data, the brief's clock counting through hitstop, air ×1.5): with 5L
rated Normal the clock is ~464F at j.S and ~630F at the end (only the EX throw and the last 5M decay, −4 to −6F);
with 5L rated Short it reaches ~810F and the end most likely breaks. With P1/P2 left at 100% and only an 80% combo
rate, the route would deal ~52% instead of today's 30%.

## The cuts (Jay asked for the honest version)

**Keep:** the clock with a minus-frames table (decay starting earlier than BlazBlue's, ~360F, because of the speed);
air ×1.5; all four starter ratings; SMP levels; one ground and one wall bounce; P1/P2 damage with the super floor
and full-damage throws; Witness as a flat +3F (keeping its slow motion and Absolve's 300 cost against it); training
readouts with the red/blue counter; the SMP flash.

**Leave out:** the 3-in-total bounce/knockdown budget (the clock and the existing one-per-combo caps already do that
job, and "knockdown" is hard to define cleanly); Rule 6 repeat gravity (raise an SMP level instead); the
per-character combo rate (P2 does the same job); the crouch +2F; counting hitstop in the clock (the clock keeps
pausing in hitstop, so hit feel and combo length stay separate dials); `smpGroup` and `oncePerCombo` until a real
case needs them (the Moon stages already stop a charged Rite repeating).

**Retire from today's engine:** juggle points, per-hit juggle gravity, the 50% repeat hitstun and repeat damage.

**Add:** defaults by move type for SMP and P1/P2 (so only exceptions are hand-set); a loop finder (a script that
tries move sequences and flags anything reaching the clock's cap or doing over 50%); a one-sentence player version
of the rules for the training screen.

**The summoned Moon:** counts like everything else (its hits run the clock, one use for SMP).

## Build order

Each phase ends with the full test suite, the build and the crash check passing, and a short report to Jay.

**Phase 0: settle the open questions** (below). Nothing is built until they're answered.

**Phase 1: the new clock in "shadow mode."** The engine computes the new clock alongside the old timer (starter
values, SMP values, air ×1.5, the new table) but the old rules still decide the stun. Training mode shows both, plus
each hit's stun as the new table would make it. *Why first:* Jay can watch real routes against the new numbers
before anything changes, and the readouts are needed to tune anyway.
- Data: a `clock` block in `combo.json` (table as [frames, minus], air multiplier, starter values, SMP values,
  tech-out point). The air ×1.5 is counted in half-frames inside the core (whole numbers only, for rollback).
- Move fields: `starter` (L / N / S / VS) and `smp` (0–3), with defaults by move type in data.
- Training: clock line, decayed stun per hit, red/blue hit counter (blue = the opponent was in a state they could
  have teched or blocked out of), bounces used (ground 0/1, wall 0/1).

**Phase 2: switch the rules.** The new clock decides hitstun and untech and the tech-out point. Retire juggle
points, per-hit juggle gravity and the 50% repeat hitstun, and delete their settings (one source of truth).
Witness becomes +3F on every later hit (the ×1.5 and the 120F timer shift go). The SMP flash (drawing only).
- Risk: the biggest one. Loops can open once the old limiters go: the loop finder (Phase 4) runs right after.

**Phase 3: damage.** P1 / P2 (today's `starterProration` / `comboProration`, renamed or mapped, defaults by move
type), the 20% super floor, full-damage throws, minimum 1. Retire the 50% repeat damage. Decide the 10% floor for
other moves (question 5).

**Phase 4: the loop finder.** A script (scripts/) that strings each character's normals, specials and launchers
together in every legal order up to a length and reports any sequence that reaches the clock's cap, repeats
forever or passes 50% damage. Run after every balance change.

**Phase 5: the move editor.** Starter rating, SMP level, P1, P2 on every move's page, with the system default shown
when a move doesn't set its own.

**Phase 6: tests and retuning.** About 15 test files pin today's rules (decay tables, tech-out, juggle points,
repeat penalties, proration, bounce limits); each is rewritten to the new design with a comment citing this brief
(a design change, not a weakened test), plus a test per new rule and the rollback / sync checks. Retune Avner's
route, then Malik, War'Teun and Khai'ro (their files are in the project).

**Phase 7: write-up.** `docs/toska-format.md` (every new field), CLAUDE.md, the player sentence on the training
screen, Jay's report.

## Open questions for Jay (Phase 0)

1. 5L's starter rating: Normal (the brief's example) or Short (its table)? It decides whether today's route lives.
2. Does a starter's own P1 reduce its own damage, or only the hits after it (the engine today: only after)?
3. Witness: only a combo's first hit can be one in the engine. Keep it that way?
4. The decay table's start: BlazBlue's 480F, or earlier (~360F) for the speed? (Recommendation: start at 360F.)
5. Other moves' damage floor: keep today's 10% for every move, or only the supers' 20%?
6. The ceiling: 820F (~13.7 s) for a combo from a Long starter, or shorter?
7. Confirm the cuts above (each is a recommendation until Jay says so).
