# Camera scale: fighters at 60% of screen height

Decision: the world is drawn at **0.9257 scale** (648 / 700) so a standard fighter stands 648 px tall on a 1080p screen, 60% of screen height. Before this the world was drawn at 1.0 and fighters stood 700 px (65%).

## What changes
- **One number:** the camera's world scale becomes `0.9257`. On other resolutions use `0.9257 x screen_height / 1080`.
- Everything in the world is drawn through it: stage layers, fighters, effects, projectiles, shadows, dust.
- **The HUD is not scaled.** It stays at `screen_width / 2720` as in `hud_layout.json`.

## What does not change
- Sprite files. Idles are still 700 px tall in their files and every anchor, hitbox and effect offset stays in the same game pixels.
- Stage files and each `stage.json`. Positions there are still game pixels.
- Movement numbers (walk speed, jump height, dash distance, maximum distance between fighters). They are in game pixels, so they keep their feel; they just cover about 7% less of the screen.

## The view
At 1080p the camera now shows **2074 x 1167 game pixels** (it was 1920 x 1080).

| Stage | Stage size (game px) | Floor line (game px) | Floor line on screen | View top to bottom (game px) |
|---|---|---|---|---|
| Sheol Circuit | 3841 x 1640 | y = 1530 | y = 978 | 473 to 1640 |
| Desert Market | 3524 x 1500 | y = 1290 | y = 923 | 293 to 1460 |

- Horizontal limits: the view's left edge runs from 0 to `stage_width - 2074` (1767 on Sheol Circuit, 1450 on Desert Market).
- **Sheol Circuit is at the bottom of its painting.** There are only 110 game px of floor below the fighters' feet, so its floor line cannot sit higher on screen than y = 978 without showing past the stage. Do not move the camera down on this stage.
- Desert Market has 210 game px below the floor line, so its floor line can move between about y = 886 and y = 923 if wanted.

## Things to check in play
- Headroom between the HUD and a standing fighter's head is about 100 px, so most of a jump passes behind the top bar. If that reads badly, raise the camera with the higher fighter during jumps (Desert Market has room above; Sheol Circuit has 473 game px above the view).
- Feet sit level with the Devotion meters on Sheol Circuit.
- On Sheol Circuit the HUD covers the heads of the front-row crowd.
- Any place where 1920 x 1080 was assumed as the visible world size: camera clamps, the maximum fighter distance, off-screen checks for projectiles, and corner positions.

## Reference pictures
`HUD_Proportion_60_sheol.jpg` and `HUD_Proportion_60_market.jpg`: the top half of each shows this scale.
