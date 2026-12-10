# Toyle: crouch and jump

Goes with `Toyle_Base_Movement_Restyled` (idle, walks) and `Toyle_Dashes`. All frames are transparent PNGs facing right, already scaled to the standing idle's size. Use Toyle's one sprite scale for everything. Every frame lines up with the idle's x, so there are no x offsets here.

## Crouch (`crouch/`, `crouch.json`)

Frames are 2688×1520 with soles on **y = 1465**, like the idle.

- **Going down:** `crouch_0_down` for 3 frames, then the loop.
- **Crouch idle loop:** `crouch_idle_1`…`5` as a ping-pong: 1(8) 2(5) 3(5) 4(4) 5(8) 4(4) 3(5) 2(5) = 44 frames.
- **Standing up:** `crouch_0_down` for 3 frames, then the standing idle.
- If down is released during the going-down frame, go straight back up from it.

## Jump (`jump/`, `jump.json`)

**These frames are on a taller canvas: 2688×2200, with the lowest pixel on y = 2145** (680 px more room on top so his raised arm fits). Anchor them by that ground line, not the top edge.

1. **Pre-jump:** `jump_1_prejump_land` for 3 frames on the ground.
2. **In the air:** the physics move him; pick the picture by how far through the air time he is (`t` = time in the air / total air time):
   - t < 0.33: `jump_2_rise`
   - t < 0.62: `jump_3_top`
   - otherwise: `jump_4_fall`

   If the air time varies (forward and back jumps, air attacks cancelling), use his vertical speed instead: rising fast = rise, near zero = top, falling = fall.
3. **Landing:** `jump_1_prejump_land` for 4 frames, then idle.

Neutral, forward and back jumps all use the same frames; only the horizontal speed differs. The preview uses 40 frames in the air and a peak of 620 source px; both are first guesses.

Previews in `previews/` show the target result.
