# Neta: idle, 5L, 5M, 5H, 4H and stance — Brief for Claude Code

First sprites for a new character, Neta. Seven animations cut from Kling videos, keyed and scaled so his idle stands 700 px tall, the same as Avner. Only clean frames were kept, so each attack snaps from its wind-up pose to its strike pose. Add him as a selectable character with these as his idle, standing light, medium and heavy, back heavy (4H), and his stance on the Rite button (5R). **5H is a new move that replaces the two-hand thrust from the earlier version of this package.**

Watch the files in `previews/` first (attacks play at real speed twice, then 3x slow; the idle plays its loop twice).

## How to read the data

- One folder per animation: `idle/`, `5L/`, `5M/`, `5H/`, `4H/`, `stance_enter/`, `stance_idle/`, each with `frames/01.png …`, a JSON file and `idle_reference.png`.
- **Inside one animation, every frame is the same size and shares one anchor.** Draw them all at the same position; do not trim or re-centre per frame. Canvas sizes differ between animations.
- **The bottom edge of each image is the ground line.**
- **Origin:** `origin_in_canvas` in each JSON is the ground point under his idle hip. Put it on his position.
- **Facing right.** Flip for left.
- **Timing:** 60 fps. Each frame has `hold_ticks`.
- Attacks start from the idle and return to it. `idle_reference.png` in each attack folder is only for checking size and alignment.

## The animations

| Name | Frames | Total | Wind-up | Hit frame | Notes |
|---|---|---|---|---|---|
| idle | 32 | 240 | | | Loops. Breathing and coat sway |
| 5L | 13 | 25 | 1–3 (5) | **4** | Open-palm jab at chest height |
| 5M | 22 | 45 | 1–6 (11) | **7** | Wide backhand arm sweep, front arm ends extended forward |
| 5H | 24 | 44 | 1–13 (19) | **14** | Quick backward spin, then the front arm swipes down to knee height |
| 4H | 23 | 46 | 1–9 (14) | **10** | Quick low backward spin, then the front hand swipes up to head height, raising a spike from the ground in front of him |
| stance_enter | 14 | 26 | | | Both hands snap out to his sides. Ends in the stance; do not return to idle |
| stance_idle | 34 | 238 | | | Loops while he holds the stance |

- `hit_frame` and `startup_ticks` are in each JSON. These timings are a starting point for the move editor, not final frame data.
- **These are body frames only.** Each attack will get a separate Daiga effect layer coming from his hand; until those arrive, put the hitbox where the hand is in the hit frame and extend it forward: short for 5L, medium for 5M. For 5H, the hitbox covers the arc of the down-swipe in front of him; for 4H, a narrow box rising from the ground just in front of his raised hand.
- **Stance (5R):** play `stance_enter`, then loop `stance_idle`. He cannot move or block while in it. From the stance, L, M and H will fire a whip forward, up-forward and low; those animations are not in this package yet.

## Known gaps

- **The idle came from a 480p clip** and was upscaled 4x: its edges are sharp but it carries a little less detail than the attack frames.
- **Faint purple edge** on his hair and fingertips in a few frames, left over from the magenta background.
- **5H: his raised hand touches the top of the video** in frames 11–13, so a few pixels of fingertip are missing there.
- **4H frames 5–7 (the turn) are slightly soft.** They are on screen for 1–2 game frames each.
- No 5S, crouching, air, hurt, movement or stance-attack frames yet. No damage or properties are set.
- His height matches Avner's by assumption.

Report what you added and anything Yahushua should check in play.
