# Block effects: shield flash, ripple, shards

Three universal guard effects: `block_light`, `block_medium`, `block_heavy`. Each folder has numbered PNG cells and a json (cell size, anchor, hold ticks per cell at 60 fps).

- **Blend:** additive. Drawn white-to-blue; can be tinted.
- **Anchor:** the centre of the shield disc. Put it where the attack meets the defender's guard (about a forearm's length in front of the defender, at the height of the hit).
- **Direction:** drawn for an attack coming from the left. Mirror it when the attacker is on the right.
- **Size at game scale (fighters 700 px tall):** disc height 260 / 340 / 440 px. Cells are already at this size; draw at 1:1.
- **Timing:** light and medium 16 cells, 30 ticks. Heavy 19 cells, 36 ticks. Start on the first tick of block freeze; the flash is the first cell.
- **Layer:** in front of both characters.
- **Which one:** pick by the strength of the attack blocked (L, M, H/S/special).
- **Optional camera punch on heavy blocks:** zoom in about 6% toward the midpoint of the two fighters over 3 ticks, hold through block freeze, ease back over 10 ticks.
- These can replace the current rotating blue block circle or play on top of it.

`block_fx_preview.mp4`: each effect at real speed twice, then 3x slow (shown larger than game size).
