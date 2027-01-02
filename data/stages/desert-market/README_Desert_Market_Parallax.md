# Desert Market: parallax stage

A new build of the Desert Market in a painterly stylised 3D look, made of layers that slide against each other as the camera moves. It replaces the earlier flat Desert Market stage. Everything is described in `stage.json`.

## Space and camera
- All positions are **game pixels**, the same pixels fighters are measured in (a standard idle is 700 tall).
- Stage size: **4049 x 1500**. Floor line (fighters' feet): **y = 1290**.
- Camera at the 60% setting: world scale 0.9257, view 2074 x 1167 game px, camera x from 0 to 1975, view top at y = 264, so the floor line sits at y = 950 on a 1080p screen.

## Layers, back to front
| # | File | Parallax factor | Blend |
|---|---|---|---|
| 1 | `01_sky.jpg` | 0.45 | opaque |
| 2 | `02_buildings.png` | 0.65 | alpha |
| 3 | `03_floor.jpg` | sheared, 0.9 at the far edge to 1.0 at the floor line | opaque |
| 4 | `04_stalls_static.png` | 0.9 | alpha |
| 5 | `05_stalls_moving/frames/` (97 frames, loop) | 0.9 | alpha |
| 6 | fighters and effects | 1.0 | engine |

Each layer's `draw_scale` and `position_top_left` are in `stage.json`.

## The animated stalls
The stall row is split in two so that only the parts that move are stored as frames.
- `04_stalls_static.png` is the row with the moving areas cut out. Draw it every frame.
- `05_stalls_moving/frames/001.png` to `097.png` hold everything that moves: cloth, flags, tassels, lanterns, the neon signs and the five townspeople. Draw the current frame straight over the static part, with the same parallax factor. Its own `draw_scale` (1.2) and position are in `stage.json`.
- 5 ticks per frame at 60 ticks a second (12 frames a second), looping. The loop is 8.1 seconds.
- The two parts overlap by a few pixels and carry the same colours under the overlap, so no seam shows with ordinary filtering. Do not trim or re-crop either file.
- `fallback/04_stalls_still.png` is the whole row as one still, at the same position and scale as the static part, for a build without animation.

## The parallax rule
`layer_x_drawn = layer_x + (1 - factor) * (camera_x - camera_x_mid)`

- Factor 1.0 moves with the fighters. Smaller factors are further away and lag behind.
- `camera_x_mid` is 987.46. With the camera there, every layer sits exactly as painted.
- Horizontal only. There is no vertical parallax.

## The floor
- The floor is one picture in strong perspective, drawn with separate x and y scales (`draw_scale_x`, `draw_scale_y`).
- For the 3D look, shear it: each row has its own factor, starting at 0.9 on the far edge (y = 1085, so it stays glued to the stalls), reaching 1.0 on the floor line (y = 1290, so fighters' feet do not slide), and continuing to rise below that at the same rate (`factor_per_game_px_down`).
- In practice: draw the floor as one quad whose top edge is shifted by `(1 - 0.9) * (camera_x - camera_x_mid)` and whose rows below are shifted less and less, crossing zero at the floor line.
- If shearing is not available, drawing the floor as a plain factor 1.0 layer also works; the stalls will then slide slightly against its far edge.
- A soft contact shadow under the stalls is already painted into the top of the floor picture.

## Not in this build
- The townspeople move in place only. There is no reaction to hits yet.
- The earlier townspeople cut-outs and the ice merchant belonged to the old painting and are not placed here.
- No layer in front of the fighters.

## Reference
- `reference_left.jpg`, `reference_centre.jpg`, `reference_right.jpg`: the stage at the three camera positions, without HUD.
- `market_parallax_preview.mp4`: a full pan with the HUD on and the stalls animating, at real speed twice and then 3x slow.
