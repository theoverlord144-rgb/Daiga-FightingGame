# Neta: Daiga hit effects, wiring brief (two layers)

Four effects for Neta's normals. Each has two flipbook sheets that play together, frame for frame:

- **Body layer:** the black Daiga with a dark purple hue. It forms, extends, then dissipates.
- **Accent layer:** thin violet-white lightning threads and small glints that sit on top of the body.

There is no flash or burst in any of them.

## Files

| Move | Body layer (white background) | Accent layer (black background) | Effect |
|---|---|---|---|
| 5L | neta_5L_light.png | neta_5L_light_accent.png | Small ball that stretches into a short forward point |
| 5M | neta_5M_medium_upward_swipe.png | neta_5M_medium_upward_swipe_accent.png | Streak travelling diagonally up and forward |
| 5H | neta_5H_heavy_downward_swipe.png | neta_5H_heavy_downward_swipe_accent.png | Thick streak from overhead, mostly downward, bowed outward |
| 4H | neta_4H_back_heavy_ground_spike.png | neta_4H_back_heavy_ground_spike_accent.png | Spike rising out of the ground, leaning forward |

frames.json holds, for every frame: the cell rectangle, the measured content box of each layer, and an anchor estimate.

## Sheet format (all eight sheets)

- 2720 x 1536, a 3 x 2 grid, 6 frames.
- Read left to right, top row first.
- Columns start at x = 0, 907, 1813 (widths 907, 906, 907). Rows start at y = 0 and 768 (height 768).
- No borders or labels are drawn. Slice by the grid; exact rectangles are in frames.json.
- No frame's content touches its cell edge. The tightest is 4H frame 4, 27 px from the edge.
- All effects are drawn facing right. Mirror both layers horizontally when Neta faces left.

## How to draw the two layers

1. **Body layer:** convert white to alpha (colour-to-alpha against #FFFFFF), then draw with normal alpha blending. The background is exact white outside the effect. Do NOT use additive blending for this layer and do NOT key on darkness. Nothing in it has a white interior, so no special case is needed.
2. **Accent layer:** draw it on top of the body with ADDITIVE blending. Its background is exact black #000000, which adds nothing. Do not key it.
3. Use the same cell, the same position, the same scale and the same frame index for both layers. The accent sheets were generated from the body sheets and line up cell for cell; in frames 1 to 5 about 90 percent or more of the accent pixels land on the body (5L frame 5 is lower, about 70 percent, because the body is breaking up).
4. In frame 6 the body is almost gone, so the last accent flecks mostly sit on open air. That is intended: they are the final sparks of the fade.

Slice both layers with the same rectangles and keep them as paired frames so they can never drift apart.

## Frame sequence

- 5L: 1 ball, 2 short nub forward, 3 full forward point, 4 same shape held, 5 breaking into wisps, 6 last wisps.
- 5M: 1 short streak, 2 longer, 3 full length, 4 full length held, 5 thinning, 6 last wisps.
- 5H: 1 short streak overhead, 2 longer, 3 full arc, 4 full arc held, 5 thinning, 6 last wisps.
- 4H: 1 ground patch, 2 short spike, 3 full spike, 4 full spike held, 5 breaking up, 6 last wisps at the base.

Frame timing is not decided. Expose per-frame duration in the move editor so it can be tuned; do not hard-code it. Both layers always share one timing.

## Registration between frames

The frames are not perfectly lined up inside their cells from one frame to the next, so do not assume one fixed offset per sheet. frames.json gives `anchor_in_cell_estimate` for each frame and `anchor_meaning` for each sheet. These are measured estimates; check them by eye. Whatever offset is applied to a body frame must be applied to its accent frame too.

- 5L: align frames 1 to 4 by the centre of the ball. The ball drifts about 110 px left across those frames as drawn. Frames 5 and 6 have no ball and no anchor; place them where frame 4 sat.
- 5M: the streak grows in both directions, so its start point is not a stable anchor. Use the frames at their drawn cell positions and adjust by eye.
- 5H: align by the top tip where the streak starts. It sits about 80 px further right in frames 1 and 2 than in frames 3 to 6.
- 4H: align by the bottom centre of the ground patch. The ground line sits about 100 px higher in frames 1 and 2 than in frames 3 to 6.

## What was cleaned

- Body sheets: stray marks and paper texture removed; background set to exact white.
- Accent sheets: the near-black background, faint cell outlines and a faint grey copy of the body were crushed to exact black, leaving only the threads and glints. Pixels at or below brightness 70 of 255 became black, so the soft glow around each thread is slightly tighter than in the raw generation.

## Not decided

- Effect scale relative to the character sprites.
- Where each effect attaches on Neta (hand, ground point) and on which frame of the move it starts.
- Whether the accent layer should play on every use or only on hit.
