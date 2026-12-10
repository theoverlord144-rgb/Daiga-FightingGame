# Toyle: forward dash and back dash

Goes with `Toyle_Base_Movement_Restyled` (idle and walks). Same rules: 2688×1520 PNGs, transparent, facing right, drawn at the **same size as the idle** (already scaled to match), lowest pixel of every frame on **y = 1465**. Use Toyle's one sprite scale for all of them.

## How to play a dash

Each JSON lists the frames in order. Every entry has:

- `file`: the frame to show
- `hold`: how many 60 fps frames to show it
- `x_offset`: where to draw it, in source px, relative to where the idle was drawn when the dash started
- `lift`: source px to raise the frame off the ground (only the back dash's air frames use it)

```
dashStartX = the character's x when the dash began
draw frame at: x = dashStartX + x_offset * spriteScale,  y = groundY - lift * spriteScale
when the dash ends: the character's x = dashStartX + end_x_offset * spriteScale, then play idle
```

The offsets keep the planted foot from sliding, so use them as they are. If you want the character's position to move smoothly for collision, move the pushbox along `x_offset` (or interpolate between entries); the drawing still uses the listed values.

## Forward dash (`dash_forward/`, 20 frames)

A low wrestler's shoot. Key A (drop, 2) → launch (2) → Key B shoot (8 single-frame entries while he glides forward) → pull-up (4) → Key C recover (4). Travels **520** source px.

## Back dash (`dash_back/`, 15 frames)

A short hop back. Key A push-off (2) → Key B in the air (6 single-frame entries, moving back in a 45 px arc) → touchdown (2) → Key C land (5). Travels **−460** source px. He's airborne for the 6 air frames.

## Rules

- **Facing left:** mirror the frames and negate `x_offset` and `end_x_offset`.
- **Starting** from idle or a walk: start at the first entry, with `dashStartX` = the current x.
- **Cancels and invincibility** aren't set yet. Suggested defaults until Yahushua tunes them: the forward dash can cancel into attacks from the pull-up on; the back dash is invulnerable on its first 6 frames and airborne for frames 3-8.
- Distances are first guesses; scale all `x_offset` values together to tune the speed.

Previews in `previews/` show the target result.
