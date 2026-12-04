# Avner j.236 "Twin Crescents" (redraw: one rising slash)

The move was redesigned. It is now **one** big underhand slash that sweeps forward, around and up over his head, not two slashes. Both crescents come off this one swing.

## Frames (`frames/`)
Every frame is a 1400 × 990 RGBA canvas. All are scaled to Avner's standing idle size (standing Avner = 700 px tall) and lined up on the **gold crescent clasp at (700, 400)** in every frame. To face left, mirror around x = 700.

| # | File | Hold (60 fps) | Frames |
|---|---|---|---|
| 00 | 00_air_idle.png | reference / return pose, not part of the move | |
| 01 | 01_windup.png | 8 | 1–8 |
| 02 | 02_slash.png (smear drawn in) | 4 | 9–12; the crescents leave on frame 9 |
| 03 | 03_follow_through.png | 5 | 13–17 |
| 04 | 04_recovery.png | 7 | 18–24; he starts to fall again here |
| — | back to the air idle / falling | | 25 |

He hangs in place (no gravity) from frame 1 to about 17. That is a design call; the spec asked for it.

**Crescents:** both leave the one swing. Suggestion: the 1st on frame 9, the 2nd on frame 12. L/M/H aim the crescents (straight / one down / both down), as before. The art doesn't change with the button.

## Effect: slash flash (`vfx/`)
`j236_flash_1–6.png`: 896 × 760 cells on black, **additive**, gain about 0.55. These are the same cells as the 5S rising crescent, placed to lie on the slash's smear.

| Cell | Hold | Frames |
|---|---|---|
| 1 | 1 | 9 |
| 2 | 1 | 10 |
| 3–6 | 2 each | 11–18 |

**Placement (facing right):**
- Cell pivot pixel **(364, 700)**, the lower tip of the arc.
- Put it at canvas point **(451, 744)**, which is **(−249, +344)** from the clasp, so the glow sits just ahead of the smear.
- Scale **1.12**, rotated **+26.3°** (clockwise on screen) about the pivot.
- To face left, mirror the whole placement.

There is no new crescent projectile. The game keeps its current crescent.

## Previews
- `Avner_j236_60fps.mp4`: game speed.
- `Avner_j236_slow.mp4`: quarter speed.
- Both open on 10 frames of air idle (a lead-in, not part of the move) and end on the air idle.
