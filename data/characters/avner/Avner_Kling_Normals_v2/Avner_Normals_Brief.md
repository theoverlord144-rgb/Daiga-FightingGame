# Avner 5M, 5H and 5S from Kling clips (second pass) — Brief for Claude Code

Three standing normals cut from 4-second videos, keyed and scaled to Avner's idle (700 px tall). Only clean frames were kept: every blurred or broken frame is left out, so each attack snaps from its wind-up pose straight to its strike pose. These replace the 5M, 5H and 5S from the earlier `Avner_Kling_Normals.zip`.

Watch the three files in `previews/` first (real speed twice, then 3x slow).

## How to read the data

- Each move has its own folder: `5M/`, `5H/`, `5S/`, with `frames/01.png …`, a JSON file and `idle_reference.png`.
- **Inside one move, every frame is the same size and shares one anchor.** Draw them all at the same position; do not trim or re-centre per frame. Canvas sizes differ between moves.
- **The bottom edge of each image is the ground line.**
- **Origin:** `origin_in_canvas` in each JSON is the ground point under his idle hip. Put it on his position.
- **Facing right.** Flip for left.
- **Timing:** 60 fps. Each frame has `hold_ticks`. The move starts from the engine's idle and returns to it; `idle_reference.png` is only for checking size and alignment.

## The moves

| Move | Frames | Total | Wind-up | Hit frame | After |
|---|---|---|---|---|---|
| 5M | 18 | 43 | 1–4 (10) | **5** first diagonal cut, high to low, ending low behind him; **10** second diagonal cut the other way, ending low in front (tick 18) | 11–18 |
| 5H | 20 | 45 | 1–7 (16) | **8** overhead cut, long lunge, sword landing well in front of his front foot | 9–20 |
| 5S | 15 | 35 | 1–5 (12) | **6** rising cut, sword straight up | 7–15 |

- These timings are a starting point for the move editor, not final frame data.
- 5M is two quick diagonal cuts that cross in an X in front of him: two hits. Its hitbox for each hit is the diagonal band in front of his body, from above his shoulder to knee height.
- There is no white streak in these frames. The hitbox for 5H covers the arc from above his head down to the sword's resting place in frame 8; for 5S, from in front of his knees up to the sword tip in frame 6.
- Slash streaks and moonlight effects are separate layers.

## Known gaps

- **5M returns to idle in three frames** (16, 17, 18): the clip's own return was broken, so it snaps back.
- **5H and 5S are soft; 5M is sharp.** The 5H and 5S clips were 480p with him at half the frame's height, so frames are enlarged about 2.8x.
- **5S: the sword is drawn longer in the raised pose** than in his idle.
- Faint pink tint on his arm wraps in a few frames.
- No damage or properties are set here.

Report what you added and anything Yahushua should check in play.
