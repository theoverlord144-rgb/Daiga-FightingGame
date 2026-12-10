# Toyle: standing normals (5L, 5M, 5H)

Goes with Toyle's movement packs. All frames are transparent PNGs facing right, already scaled to the standing idle's size (checked against the idle's boot length and head size).

## Placement

Every frame's **top-left corner goes where the standing idle's top-left goes**, and soles sit on **y = 1465**, the same as the idle. No x offsets are needed: each move's planted foot is already in the right place.

The canvases differ in width, extended to the right only so the knife fits:
- 5L: 2688×1520 (like the idle)
- 5M: 3500×1520
- 5H: 3200×1520

Timings, holds and hit frames are in `standing_normals.json`. All holds are 60 fps frames.

## 5L: knife flurry

`1_chamber` (2) → `2_forehand` (3, **hit**) → `3_backhand` (3, **hit**) → `1_chamber` (3) → idle.

**Mash:** pressing L again during `3_backhand` plays `2_forehand` and `3_backhand` again, for a third hit.

## 5M: cord-knife throw, yank and swipe

`1_windup` (5) → `2_release` (2) → `3_full_reach` (4, **hit**) → `4_yank_up` (3) → `5_swipe_down` (4, optional **second hit**) → `6_snap_back` (3) → idle, knife back in hand.

The knife and rope are drawn into the frames. The hurtbox and hitbox follow the knife: on `3_full_reach` the tip is about 1,890 source px past the idle's front boot, and on `5_swipe_down` the knife tip is on the ground about 920 px ahead.

## 5H: lunging thrust

`1_windup` (8) → `2_thrust` (5, **hit**) → `3_pullback` (4) → `4_recovery` (6) → idle.

The back boot stays planted. The front foot steps forward and slides back during the recovery.

## Effects (`fx/`)

Each effect frame is a full canvas, the same size as its move's frames and lined up with them. Draw it at the same spot as the body, with **additive blending**, on top of the body. Each effect plays its 6 frames with holds 1, 1, 2, 2, 3, 3 (12 frames), starting on the frame named in the JSON. It keeps playing when the body moves on to the next frame, and freezes during hit-stop.

- **5M:**
  - `streak` starts on `2_release` (the stab streak along the throw).
  - `rope_trail` starts on `5_swipe_down`. The glow follows the rope's shape.
  - `impact` starts on `5_swipe_down`, where the knife hits the ground.
- **5H:** `streak` starts on `2_thrust`.

The hit sparks on contact use the game's existing hit effects.

## Rules

- **Facing left:** mirror the frames and the effect frames, and anchor them with the same mirrored rule as the idle.
- Frame data (startup, active, recovery, advantage) comes from the holds above. All values are first guesses for Yahushua to tune in the move editor.

Previews in `previews/` show the target result.
