# Augustus sprites: brief for Claude Code

Augustus is a new character: a tall older commander in a long black coat with gold trim and a mechanical right arm. This batch: idle, forward and back walks, crouch, and four standing normals (5L, 5M, 5H, 5S). Everything follows the same conventions as Neta's package.

## Conventions
- One folder per move. `<move>/<move>.json` lists the frames in order with `hold_ticks` (60 ticks a second), the canvas size and `origin_in_canvas` (his ground point; bottom of the canvas is the ground).
- Idle is 700 px tall at scale 1, the same as every other character. All his moves share that scale.
- He faces right in the files; flip for facing left.
- `hit_frame` is the frame the attack connects on and `startup_ticks` is the tick it starts on.

## Two colours
Each move folder holds the same frames in three sets with identical file names, so one JSON serves all of them:
- `frames/` : black and gold, his default. This is what the JSON points at.
- `frames_crimson/` : his alternate colour (crimson coat, silver trim, black-steel arm).
- `frames_key/` : flat key colours used to make the other two. Not for the game; keep it so more colours can be made later.

Pick the set by the player's colour choice. Hitboxes and timing are the same for both.

## Moves
| Folder | Frames | Ticks | Hits on tick | What it is |
|---|---|---|---|---|
| idle | 15 | 180 | - | Regal stance, one slow breath. Loops |
| walk_forward | 17 | 85 | - | Arrogant march: chest out, eyes cast down at the opponent, mechanical arm swinging at his side. Loops; one loop is two steps |
| walk_back | 21 | 105 | - | Steps backward with his chin up and a wide grin, beckoning with the mechanical hand. Loops; one loop is two steps |
| crouch_enter | 7 | 14 | - | Drops from standing into a low squat, mechanical fist raised by his chin |
| crouch_loop | 7 | 84 | - | Holds the crouch with slight breathing. Loops |
| crouch_exit | 11 | 22 | - | Stands back up to idle |
| 5L | 15 | 30 | 4 (frame 4) | His hidden hand comes out from behind his back and swipes up beside his head. Fast, short reach, hits high and close |
| 5M | 19 | 40 | 11 (frame 7) | He coils with his back turned, then unwinds into a deep lunge with the mechanical arm straight out at chest height. Long reach |
| 5H | 27 | 52 | 18 (frame 13) | He stomps forward (boot lands tick 5, frame 5), clasps both hands overhead, and slams them down to shin height in front of him |
| 5S | 22 | 47 | 11 (frame 7) | Shoulder rush: he coils with his back turned, launches forward low off his back foot with his far shoulder and forearm leading, yelling, and lands in a deep lunge. Pushes the opponent a long way back |

- The walks are drawn in place: the engine moves him. if the feet slide, change the walk speed or the playback rate, not the frames.
- 5S: frames 7 to 9 are the airborne charge and he lands on frame 10. He barely travels in the drawings, so the engine should carry him forward about one body length over the charge (frames 7 to 9) and keep him where he lands; tune the distance in the move editor. On hit it shoves the opponent far back (toward a rod later, when his rods exist).
- Crouch: play crouch_enter once when down is held, then crouch_loop, then crouch_exit on release. The crouch is about 58% of his standing height.
- 5M and 5H step or lunge forward inside their frames and step back at the end; do not add extra forward movement unless Yahushua asks.
- 5H: whether the stomp is its own hit, and whether the slam is an overhead or has armour, are Yahushua's calls. Until he says: stomp does not hit, slam must be blocked standing.
- Damage, hitstun, pushback and cancel rules are not set here; use the move editor defaults.

- The walks were remade (Dec 27, second versions) and replace the first ones under the same folder names; frame counts changed, so reload their JSON.

## Not included yet
Crouching and air normals, dashes, jump, blocking, hit reactions, specials. `previews/` has a side-by-side video of each move in both colours (real speed twice, then 3x slow) and a contact sheet of each cut.
