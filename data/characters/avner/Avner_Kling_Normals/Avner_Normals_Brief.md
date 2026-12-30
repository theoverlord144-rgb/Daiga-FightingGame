# Avner 5M, 5H and 5S from Kling clips — Brief for Claude Code

Three standing normals cut from 3-second videos, keyed and scaled to Avner's idle (700 px tall). Only clean frames were kept: every motion-blurred frame is left out, so the attacks snap from wind-up to hit. Replace his current 5M, 5H and 5S animations with these.

Watch the three files in `previews/` first (real speed twice, then 3x slow).

## How to read the data

- Each move has its own folder: `5M/`, `5H/`, `5S/`, with `frames/01.png …`, a JSON file and `idle_reference.png`.
- **Inside one move, every frame is the same size and shares one anchor.** Draw them all at the same position; do not trim or re-centre per frame. Canvas sizes differ between moves.
- **The bottom edge of each image is the ground line.**
- **Origin:** `origin_in_canvas` in each JSON is the ground point under his idle hip. Put it on his position.
- **Facing right.** Flip for left.
- **Timing:** 60 fps. Each frame has `hold_ticks`. The move starts from the engine's idle and returns to it; `idle_reference.png` is only for checking size and alignment.

## The moves

| Move | Frames | Total | Wind-up | Hit frame(s) | After |
|---|---|---|---|---|---|
| 5M | 18 | 41 | 1–4 (10) | **5** first cut, sweeping from front to behind him; **10** second cut, forward | 11–18 |
| 5H | 16 | 38 | 1–5 (14) | **6** overhead cut landing in front of his foot | 7–16 |
| 5S | 15 | 34 | 1–4 (10) | **5** rising cut, low to overhead | 6–15 |

- These timings are a starting point for the move editor, not final frame data.
- Hitboxes follow the white streak in the hit frames. 5M frame 10 has no streak: use the sword arm at full extension.
- The white streaks are part of the sprites. Moonlight effects are separate layers.

## Known gaps

- **Source was 480p,** so frames are enlarged about 1.5x and are softer than his other sprites.
- **5H and 5S: the raised sword hand touches the top of the video** in the high poses, so a few pixels of hand or sword tip are missing there. The 5S streak is faded out at the top for the same reason.
- No damage or properties are set here.

Report what you added and anything Yahushua should check in play.
