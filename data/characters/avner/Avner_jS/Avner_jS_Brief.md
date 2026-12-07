# Avner j.S: diving stab (redraw)

This replaces the old two-handed overhead chop. Avner tips forward in the air and dives head-first, down and forward at about **40°**. He thrusts the sword ahead of him with his free palm under the blade, guiding it. He keeps diving until he lands, then lands in a low crouch and rises.

## Frames (`frames/`)
Every frame is a 1400 × 990 RGBA canvas, scaled to his standing idle (standing Avner = 700 px tall). To face left, mirror the canvas around the anchor's x.

**Air frames: line up on the gold crescent clasp at (700, 400).**

| # | File | Hold (60 fps) | Notes |
|---|---|---|---|
| 00 | 00_air_idle.png | — | reference only, not played |
| 01 | 01_windup.png | 10 | frames 1–10: **draws back** 60 px back and 25 px up over 6 frames (ease-out), then **holds still 4 frames**: the delay before the dive. A glint flashes on the blade tip during the hold. |
| 02 | 02_thrust_start.png | 2 | frames 11–12 |
| 03 | 03_dive_stab.png | 4 | frames 13–16; **the hit starts on frame 13** and the dive starts here, from the drawn-back spot |
| 03/04 | 03_dive_stab + 04_dive_loop_b | 3 each, alternating | held until he lands; the dive stays active |

**Landing frames: line up on the back heel at (420, 960)**, the same as the 5S frames.

| # | File | Hold | Notes |
|---|---|---|---|
| 05 | 05_landing.png | 8 | landing recovery; dust on the first frame |
| 06 | 06_rising.png | 6 | |
| — | back to the standing idle | | |

**Air to landing hand-off:** on the landing frame, the clasp sits at **(789, 681)** in the landing canvas, which is (+369, −279) from the back heel. When the dive touches the ground, place the landing canvas so its heel is 369 px behind where the clasp was. That keeps him from jumping sideways.

## Motion (preview values, all tunable)
- Dive speed in the preview: 24 px per frame along 40° (about 18 px forward and 15 px down per frame).
- The dive covers the ground the move needs. Ground bounce on hit, overhead property and any limits are the engine's call, as in the old spec.

## Effects
The glint, landing impact and dust are made in code (placeholders). The pierce sheets are painted.
Blade-tip points in the canvas: wind-up (571, 531), dive (961, 677), landing (1059, 950).
- **Tell glint:** a 4-point star flash on the wind-up's blade tip during the 4 hold frames. Size 18, 34, 46, 30 px; brightness 0.5, 0.9, 1.0, 0.6. Additive.
- **Pierce burst** (`vfx/jS_pierce_burst_1–6.png`, painted, 896 × 760 cells on black, **additive**, gain 0.85). Plays once from frame 13 at the dive blade tip. Holds 1/1/2/2/3/3 (12 frames). Each cell's pivot is its spear tip: (814,388) (817,387) (821,389) (818,362) (807,363) (805,363). Scale **1.105**, rotated **+40°** (clockwise, along the dive).
- **Pierce trail loop** (`vfx/jS_pierce_loop_1–4.png`, painted, 1344 × 760 cells on black, additive, gain 0.75). Loops at the blade tip from frame 15 until landing, 2 frames per cell. Pivots: (1193,396) (1190,396) (1196,397) (1197,396). Scale **0.78**, rotated **+40°**.
- **Afterimages:** 3 pale-blue ghost copies of the dive sprite at its positions 3, 6 and 9 frames back, at 22%, 12% and 6% opacity.
- To face left, mirror the pivots and the rotation.
- **Landing impact:** on touchdown, a white flash at the blade tip on the ground (4 frames) plus a flat expanding ring (10 frames), additive. Screen shake 7, −5, 4, −2, 1 px over 5 frames.
- **Dust:** soft puffs spreading both ways from the blade tip over 28 frames. Use the engine's dust if it has one.

## Previews
- `Avner_jS_v3_60fps.mp4` and `Avner_jS_v3_slow.mp4`, quarter speed.
- Both play the move in world space: he hovers, dives down and forward, lands, rises, then stands.
- They start with 10 frames of air idle as a lead-in. v3 has the draw-back delay, the painted pierce effects and the afterimages.
