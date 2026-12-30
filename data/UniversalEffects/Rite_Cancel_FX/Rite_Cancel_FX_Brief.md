# Rite Cancel effect: brief for Claude Code

A universal effect: every character plays it when they Rite Cancel. Purple energy twirls in on the body, then bursts.

## Files
- `rite_cancel/01.png` to `20.png`: 20 cells, each 640 x 640, transparent.
- `rite_cancel/rite_cancel.json`: each cell's `hold_ticks` (60 ticks a second), the anchor and the burst tick.
- `rite_cancel_preview.mp4`: how it should look (real speed twice, then 3x slow), shown on Neta's idle.

## How to draw it
- **Additive blending.** It is glow made on a black background; with normal alpha it will look dull.
- Place the cell's centre (`anchor_in_cell`, 320, 320) on the centre of the character's body, about 400 px above their ground point for a 700 px tall character. Draw it in front of the character at scale 1.
- It follows the character if they move while it plays.
- Do not flip it with facing; it is symmetrical.

## Timing (35 ticks in all)
| Part | Cells | Ticks |
|---|---|---|
| Twirl closing in | 1-6 | 0-11 |
| Dim gather | 7 | 12 |
| Burst | 8-14 | 13-22 (the flash starts on tick 13, `burst_tick`) |
| Ring and sparks fading | 15-20 | 23-34 |

Start it on the tick the Rite Cancel is accepted. If the cancel should feel instant, the game can start at cell 7 (tick 12) so the burst is the first thing seen; that choice is Yahushua's.

## Not included
- The "RITE" text layer and the sound.
