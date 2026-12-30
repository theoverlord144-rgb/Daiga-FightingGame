# Movement and camera baseline (Dec 25)

Every number in the brief is now one named setting in one place, `data/system/movement.json`, written in the brief's own
px. All of them are in the training menu (F2) on three new pages: **DISTANCE AND CAMERA**, **JUMPS** and **AIR DASH**.
Left / right changes a value and the fight behind the menu uses it straight away. A star marks a value that isn't the
baseline. L on a row puts that row back; RESET THIS PAGE puts the whole page back.

**Units.** The brief measures a character as 700 px tall. Our characters stand 190 game px, so every distance is
multiplied by 190 / 700. The screen works out the same way: "1920 px wide" is 521 game px.

## Matched to Jay's screenshots (later on Dec 25)

Jay sent two screenshots of a round start and of full distance and asked for the same framing. Measured from them: a
standing fighter is about 54% of the screen's height at the start and about 42% at full distance; the fighters start
about 40% of a screen apart and can get about 90% of a screen apart. Four settings moved from the brief's numbers to
match (marked in the table), and RESET THIS PAGE now goes back to these. The stage's width was not visible in the
shots and stays at 4000.

## Every setting

"Before" is the old number converted to the brief's px. **Bold** = it moved by more than about a third.

| Setting | Before | Now |
| --- | --- | --- |
| camera_zoom_rest | 0.81 | 0.85 (brief 1.0) |
| camera_zoom_out_start | 1695 | 1300 |
| camera_zoom_min | 0.54 | 0.65 (brief 0.8) |
| max_separation | 3021 | 2650 (brief 2200) |
| stage_width | 5600 | 4000 |
| round_start_distance | 1105 | 900 (brief 700) |
| **camera_pan_up_start** | about 1005 | 600 |
| prejump_ticks | 3 | 4 |
| jump_height | 623 | 560 |
| jump_air_ticks | 39 | 38 |
| jump_forward_distance | 718 forward, 647 back | 500 both |
| super_jump_height | 1223 | 1050 |
| super_jump_air_ticks | 54 | 54 |
| double_jump_height | 489 | 420 |
| double_jump_air_ticks | about 43 | 32 |
| airdash_min_height | new | 180 |
| airdash_min_ticks_after_jump | new | 6 |
| airdash_forward_distance | 774 | 520 |
| airdash_forward_ticks | 14 | 13 (brief 18; Jay: about 35% faster, same distance) |
| airdash_back_distance | 575 | 400 |
| airdash_back_ticks | 12 | 12 (brief 16; the same) |

All of them live in `data/system/movement.json`. Gravity and launch speed are worked out from height and air time.

## What the engine could not do exactly as written

1. **The view widens as someone jumps high**, up to the widest zoom, so the whole body stays on screen even at the top
   of a super jump.
2. **A normal jump hardly changes the view.**
3. **When both characters are high up, the ground leaves the picture** so both stay visible.
4. **The super jump that follows a launcher keeps its old height.** With the new one, Khai'ro's launcher route (2L, 2M,
   5H, 5S, super jump, j.M, j.H, j.S) had no working timing left, and the brief says not to touch combos. A super jump
   the player does (down, then up) uses the new numbers. The Forward Rite Cancel keeps its old rise for the same reason.
5. **Air dash minimum height does nothing on a normal jump at these numbers.** Six ticks after leaving the ground a
   character is already about 300 px up, so the ticks decide. Raise the height above 300 to feel it.
6. **Sideways speed of super and double jumps** is not in the brief, so it is unchanged and not in the menu.

## Characters with their own numbers (not changed)

- **War'Teun:** his own gravity, normal / super / double jump speeds, jump distance, pre-jump (3) and landing; his air
  dashes are his teleports. The JUMPS page changes nothing for him.
- **Largos:** his own normal and super jump height. His Feral air dashes are his own too.
- **Toyle:** his own air dashes (both ways).
- **Neta:** his own pre-jump (4, the same as the new one).

The menu says so on a row when a character on screen has their own number for it.

**Double jumps and air dashes per airtime** (left alone): everyone has one air dash. Avner and War'Teun have one double
jump, Khai'ro has two, and **Toyle, Largos and Neta have none**. Both come back on landing.

## Good to know

- **Combos near the corner:** the stage is narrower, so a long combo reaches the wall sooner. Avner's 17-hit route still
  links with the same timing, but only when it starts left of centre going right (or the mirror of that). Before, it
  could start about 150 game px past centre.
- **Jumping over a standing opponent** works from closer than before: from up to 90 game px apart (330 in the brief's
  px), it was 140 (515). Nobody can jump over Largos with a normal jump; that was already so.
- The menu's changes are saved in this browser and used in training, versus and missions. Online play and the sync test
  always use the file, so both sides agree. A replay remembers the numbers it was recorded with. Replays saved before
  today will no longer match.
- To make the tuned numbers the game's own, they have to be put in `movement.json`.
- An air dash is longer than some drawings were timed for: the last drawing is held.

## Tests

New file `tests/movement-baseline.test.js` covers every check in the brief: walking apart, knockback at the limit, all
three jumps, the air dash limits and distances, and both characters staying on screen in a super jump. Some older tests were built on the old jump distance, stage or start positions; those were moved to positions
that fit the new numbers, with a note in each. The one test that pinned the old air dash speed and pre-jump now checks
the new ones.

## To play-test

1. Jump over a standing opponent, close and from where a round starts. Is 500 far enough?
2. Instant air dash: up-forward, then dash as soon as it lets you. It comes out about 300 px up.
3. Walk apart until you stop. Is 2650 the right distance, and does the zoom feel smooth?
4. Super jump next to the opponent: does the view follow well?
5. Start a long combo near the middle, then near the corner.
