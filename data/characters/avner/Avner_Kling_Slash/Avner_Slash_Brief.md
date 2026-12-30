# Avner: slash from a Kling clip — Brief for Claude Code

Sixteen sprite frames cut from a 3-second video, keyed and scaled to match Avner's idle (700 px tall). Add them as the animation for the move Yahushua names when he hands you this.

Watch `previews/avner_slash_slow.mp4` first.

## How to read the data

- **Every frame in `frames/` is the same size (850 × 706) and shares one anchor.** Draw them all at the same position; do not re-centre or trim them per frame.
- **The bottom edge of each image is the ground line.**
- **Origin:** the ground point under his idle hip is x = 316 from the left edge of every frame. Put that on his position.
- **Facing right.** Flip for left.
- **Timing:** 60 fps. `avner_slash.json` lists each frame with `hold_ticks`, the number of game frames to show it. Total 37.
- `idle_reference.png` is his idle cut from the same clip, for checking size and alignment only. Use the engine's real idle in game; the move starts from it and returns to it.

## The frames

| # | File | Hold | What it is |
|---|---|---|---|
| 1–5 | `01_start` … `05_windup_lift` | 2, 2, 2, 3, 2 | Draws the sword back to his shoulder and loads up. Startup: 11 |
| 6 | `06_smear` | 1 | Blurred in-between as he uncoils |
| 7 | `07_cut` | 2 | The cut, with a white streak painted in. **Active** |
| 8–9 | `08_hold_a`, `09_hold_b` | 3, 3 | Held at full extension, cloak catching up |
| 10–16 | `10_return_a` … `16_settle` | 2, 3, 3, 3, 2, 2, 2 | Back to idle |

- Startup 12 (frames 1–6), active 2 (frame 7), recovery 23. These are a starting point for the move editor, not final frame data.
- The hitbox follows the sword in frame 7: from his front hand down and forward to the sword tip.
- The white streak in frame 7 is part of the sprite. Any moonlight effect is a separate layer.

## Known gaps

- **Source resolution was low** (480p), so the frames are enlarged about 1.5× and are softer than his other sprites.
- **Frame 6 is motion-blurred.** It is on screen for one game frame. Drop it if it reads badly.
- **No move name, damage or properties are set here.**

Report what you added and anything Yahushua should check in play.
