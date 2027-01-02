# New: backflip tumble state (Augustus, Neta) and Augustus 6M

Same frame format as the other sprite folders: `frames/NN.png`, a json with canvas, origin and hold ticks per frame. Augustus folders have `frames` (black and gold) and `frames_key` (key colours for the live palette swap). All at game scale (idle = 700 px).

## Backflip tumble (a new hit state; the existing `tumble` and `spin` stay as they are)
The fighter is knocked off their feet and flips backward end over end in the air.

| | Enter | Loop |
|---|---|---|
| Augustus | `backflip_enter` 6 frames, 12 ticks | `backflip_loop` 12 frames, 4 ticks each = 48 ticks = two full rotations |
| Neta | `backflip_enter` 7 frames, 14 ticks | `backflip_loop` 9 frames, 24 ticks = one full rotation |

- Play enter once, then loop until the state ends (landing goes to the existing knockdown).
- Both rotate once every 24 ticks. Change the hold ticks to make it faster or slower.
- The origin is the spot on the floor under where they stood, so the sprite sits in the air above the origin. Move the origin along the knockback path. The centre of the spin is at canvas (240,260) for Augustus and (279,284) for Neta, in case you would rather move that point.
- Drawn facing right (knocked back to the left). Flip for the other side.

## Augustus 6M (forward knee)
- `6M`: 18 frames, 37 ticks. Startup 12 ticks, hits on frame 08 (tick 13), frames 08-11 hold the knee up (11 ticks), recovery 14 ticks.
- Suggested: active for the first 3 ticks of frame 08; the held knee after that is recovery.
- He steps forward inside the canvas and steps back, so the sprite itself does not travel. Add the forward movement in the engine (suggest about 120 px over ticks 5-12, kept after the move).
- Hit effect: his medium yellow hit effect at the knee, about canvas (465,225) on frame 08.

## Air spin (added; a second new hit state, separate from the existing `spin`)
The fighter is laid out flat in the air, head away from the attacker, and rolls around their own head-to-toe line.

| | Enter | Loop |
|---|---|---|
| Augustus | `air_spin_enter` 5 frames, 10 ticks | `air_spin_loop` 8 frames, 3 ticks each = 24 ticks = one full turn |
| Neta | `air_spin_enter` 6 frames, 12 ticks | `air_spin_loop` 11 frames, 24 ticks = one full turn |

- Play enter once, then loop. Both turn once every 24 ticks, the same as the backflip tumble.
- These were cut from the air start frame like the other air moves, so the origin follows the same rule as `air_hit` and the jump normals.
- Drawn with the head to the left (knocked back to the left). Flip for the other side.
- Known flaw: on Augustus, the three loop frames that show his back (06-08) have a roughly drawn head.
