# Avner 5S (redraw) — animation and effect

## Frames (`frames/`)
Every frame is a 1400 × 990 RGBA canvas. All are already scaled to Avner's idle size and lined up on the **back heel at (420, 960)**. Place each canvas so that point sits on his ground position. Mirror the whole canvas around x = 420 when he faces left.

| # | File | Hold (60 fps) | Game frames |
|---|---|---|---|
| 0 | 00_idle.png | 6 | 1–6 |
| 1 | 01_keyA_coil.png | 6 | 7–12 |
| 2 | 02_pushup.png | 4 | 13–16 |
| 3 | 03_keyB_hit.png | 1 | 17 (the hit; the blade smear is drawn into this frame) |
| 4 | 04_keyC_top.png | 11 | 18–28 |
| 5 | 05_recovery.png | 14 | 29–42 |
| — | back to idle | | 43 |

Total 42 frames. Startup, active and recovery frame data are a design call. A suggestion: the hit starts on 17 and stays active through about 20, while the blade is still overhead.

Note: an earlier holds table said "hit on frame 10", but its holds actually put the hit on 17. To get the hit on frame 10, use idle 2 / A 4 / push-up 3 (or put the first idle frames in the input lag instead).

## Effect: rising crescent (`vfx/`)
Six 896 × 760 cells on black, all in the same place within their cells. **Blend additively** at a gain of about 0.85. The black is the transparent part.

| Cell | Hold | Game frames |
|---|---|---|
| 1 | 1 | 17 |
| 2 | 2 | 18–19 |
| 3 | 2 | 20–21 |
| 4 | 3 | 22–24 |
| 5 | 3 | 25–27 |
| 6 | 4 | 28–31 |

**Placement** (same for every cell; facing right):
- The cell's pivot pixel is **(364, 700)**, the lower tip of the arc.
- Put the pivot at **(+536, −370)** from the back heel, in canvas pixels (right and up).
- Scale **0.66**, rotated **−42°** (counter-clockwise on screen) around the pivot.
- With this placement the arc's upper tip lands on the blade tip of Key C (straight up), and the arc curves out in front of him.
- For facing left, mirror the whole placement.

The arc is the trail the blade leaves behind, not a projectile. If 5S gets a hitbox shaped like it, cells 2–3 show the area it should cover.

## Previews
- `Avner_5S_fx_60fps.mp4`: game speed, with the effect.
- `Avner_5S_fx_slow.mp4`: quarter speed.
