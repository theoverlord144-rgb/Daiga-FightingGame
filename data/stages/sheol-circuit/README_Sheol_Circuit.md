# Sheol Circuit: every layer of the stage, in one zip

This zip replaces `Sheol_Circuit_Crowd.zip` and `Sheol_Circuit_Live_Layers.zip`. Everything the stage has is here. `stage.json` lists every layer with its path, frame count, timing, cell size, scale and position.

## Coordinates
All positions are in background-painting pixels: 4384 x 1872, origin top-left. To reach game scale (fighters 700 px tall), scale the whole stage by 0.8761: it becomes 3841 x 1640, two screens wide and 560 px taller than a 1080 screen. The floor line the fighters stand on is y = 1530 at game scale (y = 1746 in painting pixels). The normal fight camera shows the bottom 1080 px.

A layer's `draw_scale` is how much to enlarge its cells to reach painting size (then apply the 0.8761 game scale on top).

## Layers, back to front
| # | Folder / file | What it is | Animation |
|---|---|---|---|
| 1 | `01_background.png` | The whole stage as one painting: floor, pit wall, silhouette crowd, three blank screens, lighting rig, gold gallery. No front row. | Still |
| 2 | `02_live_background/frames/` | The part above the pit wall, moving: silhouettes bob, beams sway, haze drifts. Opaque. Draw at (0, 0), draw_scale 2. Covers the top of layer 1. | 60 JPG, 5 ticks each, loops |
| 3 | `03_front_row_left/` | Front-row spectators, left third. | `calm_frames/` 30 PNG, 10 ticks each, loops. `frames/` (cheer) 60 PNG, 5 ticks each, once |
| 4 | `04_front_row_centre/` | Front-row spectators, middle third. | same |
| 5 | `05_front_row_right/` | Front-row spectators, right third. | same |
| 6 | `06_floor_haze/frames/` | Low haze over the floor. Pale grey with alpha: tint violet, about 45% opacity. Bottom edge on the bottom of the painting. | 24 PNG, 5 ticks each, loops |
| 7 | (engine) | Fighters and their effects. | |

Ticks are 60 per second.

## Crowd behaviour
- Default: loop `calm_frames`. On a big moment (heavy hit, launcher, super, knockdown, round end) play the cheer `frames` once, then return to calm.
- Calm frame 1, cheer frame 1 and cheer frame 60 are the same pose, so switching there has no jump. To react fast, cut straight to cheer frame 8.
- If another trigger comes during a cheer, jump back to about cheer frame 12.
- The three sections are independent and overlap by 13 px; draw left, then centre, then right. Start their calm loops on different frames.
- The calm and cheer cells have different sizes and positions. Use the block in `stage.json` that matches the frames being drawn.

## What does not exist (so nothing is missing from the zip)
- There are no separate wall or floor layers. They are part of `01_background.png`.
- There is no foreground layer in front of the fighters.
- The three screens are blank in the painting. Showing the live match on them is engine work.
- The spotlight sweep was cut.
- Not built yet, engine side: camera pan up the tall stage, round-intro pan down from the gallery, floor reflections.

## Reference
- `reference_all_layers_flattened.png`: how the stage looks with the front row in place (calm pose).
- `sheol_stage_preview.mp4`: all layers moving, calm then cheer, real speed twice then 3x slow.
