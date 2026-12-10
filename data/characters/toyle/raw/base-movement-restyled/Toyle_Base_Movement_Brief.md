# Toyle: idle, walk forward, walk back (restyled)

These replace every earlier Toyle frame. The art is redrawn to match Avner and Largos, so throw the old idle and walk frames away.

All frames are 2688×1520 PNGs with transparent backgrounds, facing right, at the size they were drawn. **Every frame's boot soles sit on y = 1465**, so the ground is already lined up. Pick one sprite scale for Toyle (so he stands at roster height next to Avner) and use it for every frame.

## Idle (`idle/`)

The files are numbered top of the breath (1) to bottom (5). Play them as a ping-pong loop:

| Frame | 1 | 2 | 3 | 4 | 5 | 4 | 3 | 2 |
|---|---|---|---|---|---|---|---|---|
| Hold | 8 | 5 | 5 | 4 | 8 | 4 | 5 | 5 |

That's 44 frames. The boots never move, so draw every frame at the same spot.

## Walks: the feet must not slide

The walks are shuffles: one foot stays planted while the other moves. Each frame has an **x_offset** (in source pixels, before scaling) in `walk_forward_offsets.json` / `walk_back_offsets.json`.

```
loopStartX = the character's x when this walk loop began
draw frame at: loopStartX + x_offset * spriteScale
when the loop ends: loopStartX += travel_per_loop * spriteScale
```

### Walk forward (`walk_forward/`, 20 frames per loop)

| Frame | File | Hold | x_offset |
|---|---|---|---|
| F1 | 1_F1_front_steps | 4 | 0 |
| FN | 2_FN_slide_start | 4 | 86 |
| F2 | 3_F2_weight_forward | 4 | 135 |
| F3 | 4_F3_back_foot_up | 4 | 136 |
| Idle | idle/toyle_idle_1 (top of the breath) | 4 | 317 |

travel_per_loop = **309** source px.

### Walk back (`walk_back/`, 28 frames per loop; still facing right, moving left)

| Frame | File | Hold | x_offset |
|---|---|---|---|
| B1 | 1_B1 | 6 | 0 |
| BX | 2_BX | 5 | −70 |
| B2 | 3_B2 | 6 | −71 |
| B3 | 4_B3 | 6 | −271 |
| Idle | idle/toyle_idle_1 | 5 | −382 |

travel_per_loop = **−407** source px.

## Rules

- **Facing left:** mirror the frame and negate the offsets and the travel.
- **Starting a walk** from idle starts at F1 / B1.
- **Stopping:** let the current frame finish, then go straight to idle. Idle is the last frame of every loop, so stopping on it is seamless.
- **Hitboxes and pushbox** follow the character's real position (`loopStartX + x_offset`), not the loop start.

Previews in `previews/` show the target result.
