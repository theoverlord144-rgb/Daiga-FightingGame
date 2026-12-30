# Augustus sprites: brief for Claude Code

Augustus is a new character: a tall older commander in a long black coat with gold trim and a mechanical right arm. This batch: idle, forward and back walks, crouch, four standing normals (5L, 5M, 5H, 5S), three crouching normals (2L, 2M, 2H) his jump, four air normals (j.L, j.M, j.H, j.S), and the body animations for five specials (Plant, Attract, Repel, Recall, Ground Wire and its throw). Everything follows the same conventions as Neta's package.

## Conventions
- One folder per move. `<move>/<move>.json` lists the frames in order with `hold_ticks` (60 ticks a second), the canvas size and `origin_in_canvas` (his ground point; bottom of the canvas is the ground).
- Idle is 700 px tall at scale 1, the same as every other character. All his moves share that scale.
- He faces right in the files; flip for facing left.
- `hit_frame` is the frame the attack connects on and `startup_ticks` is the tick it starts on.

## Colours: one set of frames, palettes in a file (changed Dec 27)

Until now each move shipped a separate folder per colour. That is gone. Each move folder now holds two sets with identical file names:
- `frames/` : black and gold, already coloured. The default look, and the fallback if the palette swap is not built yet. The JSON points at this.
- `frames_key/` : the same frames in flat key colours. Every recolourable part has its own exact hue. These are the input for the palette swap.

`frames_crimson/` no longer exists. Crimson, and any future colour, is a palette in `augustus_palettes.json`.

### What to build: a palette swap for `frames_key`
Recolour the key frames with the chosen palette, either in a fragment shader or once at load time on the CPU (then cache the result per palette). Load time is fine and simpler; pick whichever suits Toska. Both must give the same result. Run it on the sprite's own pixels before any scaling or smoothing, and sample the key frames with nearest-neighbour if it runs in a shader, so two parts never blend into a third hue.

Per pixel, with the colour as hue H (0 to 360), saturation S and value V (both 0 to 1):
1. Alpha 0: leave it.
2. If S >= 0.7 and V >= 0.10, the pixel belongs to a part. The part is whichever key hue is nearest to H (wrap around 360): coat 214, trousers 128, boots 276, trim 42, metal arm 84, seam lines 188.
3. Otherwise, if S < 0.157 and V >= 0.275, the part is `hair` (his hair, beard, teeth and eye whites).
4. Otherwise the pixel is skin or outline: leave it exactly as it is.
5. For a part pixel, with the palette entry `[h, s, v]` for that part and `ref` = `ref_value[part] / 255`:
   - `shade = clamp(V / ref, 0, 1.25)`
   - new hue = `h`
   - new saturation = `0` if `s` is 0, else `clamp(s * (1 + 0.25 * (1 - min(shade, 1))), 0, 1)`
   - new value = `clamp(v * shade, 0, 1)`
   - keep the pixel's alpha.

`augustus_palettes.json` holds `key_hues_degrees`, `ref_value` and `palettes` (`black and gold`, `crimson`), each palette giving `[hue, saturation, value]` for coat, trousers, boots, trim, metal, lines and hair. A new colour for him is one more entry there; no new art.

Check: recolouring any `frames_key` image with the `black and gold` palette must match the same file in `frames/` to within a few levels per channel (I measured an average difference under 0.2 out of 255). If it does not, the HSV conversion or the thresholds are off.

Colour select: player 1 gets `black and gold`, a mirror match gives player 2 `crimson`, unless Yahushua has a colour-select screen in mind.

This scheme is for Augustus only. Avner and Neta keep their current sprites.

## Moves
| Folder | Frames | Ticks | Hits on tick | What it is |
|---|---|---|---|---|
| idle | 15 | 180 | - | Regal stance, one slow breath. Loops |
| walk_forward | 17 | 85 | - | Arrogant march: chest out, eyes cast down at the opponent, mechanical arm swinging at his side. Loops; one loop is two steps |
| walk_back | 21 | 105 | - | Steps backward with his chin up and a wide grin, beckoning with the mechanical hand. Loops; one loop is two steps |
| jump_start | 4 | 4 | - | Crouch before take-off (pre-jump frames) |
| jump_air | 13 | 29 | - | In the air: frames 1 to 4 rising, 5 to 7 at the peak, 8 to 13 falling (`sections` in the JSON) |
| jump_land | 10 | 19 | - | Lands in a deep crouch and stands |
| dash_forward | 18 | 40 | - | Crouch, then a low flat charge with his fists leading; frames 5 to 10 are the travelling pose, from frame 11 he brakes |
| dash_back | 14 | 32 | - | Upright hop backward, boots off the ground; frames 4 to 8 are the travelling pose, from frame 9 he lands |
| air_dash | 13 | 30 | - | Air: leans forward about 45 degrees, chin up, mechanical arm trailing; frames 3 to 7 are the travelling pose, from frame 8 he returns to the air pose |
| air_backdash | 9 | 22 | - | Air: leans back with both legs swung forward and his guard up; frames 3 to 7 are the travelling pose. It has no ending of its own |
| crouch_enter | 7 | 14 | - | Drops from standing into a low squat, mechanical fist raised by his chin, bare hand on his knee |
| crouch_loop | 7 | 84 | - | Holds the crouch with slight breathing. Loops |
| crouch_exit | 11 | 22 | - | Stands back up to idle |
| 5L | 15 | 30 | 4 (frame 4) | His hidden hand comes out from behind his back and swipes up beside his head. Fast, short reach, hits high and close |
| 5M | 19 | 40 | 11 (frame 7) | He coils with his back turned, then unwinds into a deep lunge with the mechanical arm straight out at chest height. Long reach |
| 5H | 27 | 52 | 18 (frame 13) | He stomps forward (boot lands tick 5, frame 5), clasps both hands overhead, and slams them down to shin height in front of him |
| 5S | 22 | 47 | 11 (frame 7) | Shoulder rush: he coils with his back turned, launches forward low off his back foot with his far shoulder and forearm leading, yelling, and lands in a deep lunge. Pushes the opponent a long way back |
| 2L | 14 | 27 | 5 (frame 4) | Crouching: tucks the front knee and snaps a low kick along the ground. No sparks |
| 2M | 19 | 39 | 11 (frame 7) | Crouching: leans far forward and sweeps the mechanical arm low under him and out in front at ankle height, hand open. Hits low; meant to take the opponent's feet |
| 2H | 19 | 40 | 9 (frame 6) | Crouching: ducks, then springs up tall with the mechanical fist driven overhead. Launcher and anti-air; ends back in the crouch |
| jL | 13 | 27 | 6 (frame 4) | Air: curls up, then drives the front knee up and forward |
| jM | 16 | 33 | 10 (frame 6) | Air: both hands clasped overhead, swung down in front of him. Hits below and in front |
| jH | j.H | 20 | 43 | **Remade Dec 29.** Downward axe kick: he swings his front leg straight up above his head (frames 4 and 5), chops it straight down heel first (frame 7, tick 12) and holds the folded pose through frame 10, then recovers |
| jS | 14 | 30 | 8 (frame 5) | Air: one-legged stomp driven down and forward at a diagonal, fists up in guard. Spikes the opponent to the ground |

- The walks are drawn in place: the engine moves him. if the feet slide, change the walk speed or the playback rate, not the frames.
- 5S: frames 7 to 9 are the airborne charge and he lands on frame 10. He barely travels in the drawings, so the engine should carry him forward about one body length over the charge (frames 7 to 9) and keep him where he lands; tune the distance in the move editor. On hit it shoves the opponent far back (toward a rod later, when his rods exist).
- Dashes: each is one burst, not a run. Play the start frames, hold or loop `dash_loop_frames` for as long as the dash travels, then play from `end_from_frame`. He is drawn in place; the engine moves him. The air dash travels straight forward and level (it must not rise), the air back dash straight back. `air_backdash` is `airborne` like jump_air (lowest point on the origin) and ends on its travelling pose: go back to the jump_air frame that fits his vertical speed afterward. Whether a heavy grappler should have air dashes at all, and how far each dash goes, is Yahushua's call: expose distance and duration in the editor.
- Air normals: these are drawn hanging in the air. Their origin is at the level of his feet in the neutral air pose, the same reference as jump_air, so swapping between them in mid-air does not shift him. After an air normal ends, go back to the jump_air frame that fits his vertical speed.
- Jump: play jump_start, then pick the jump_air frame by his vertical speed (rise while moving up, peak near the top, fall while moving down), then jump_land when he touches the ground. jump_air is `airborne`: every frame is shifted so his lowest point sits on his origin, and the engine supplies the height. The landing is long; cut it short or make it cancelable if it feels sluggish.
- Crouch: play crouch_enter once when down is held, then crouch_loop, then crouch_exit on release. The crouch is about 58% of his standing height.
- 5M and 5H step or lunge forward inside their frames and step back at the end; do not add extra forward movement unless Yahushua asks.
- 5H: whether the stomp is its own hit, and whether the slam is an overhead or has armour, are Yahushua's calls. Until he says: stomp does not hit, slam must be blocked standing.
- Damage, hitstun, pushback and cancel rules are not set here; use the move editor defaults.

- The walks were remade (Dec 27, second versions) and replace the first ones under the same folder names; frame counts changed, so reload their JSON.

- The crouch and the three crouching normals were remade (Dec 28) and replace the earlier ones under the same folder names; frame counts changed, so reload their JSON.

## Specials: body animations only (new, Dec 28)

Augustus's kit is built on lightning rods he plants in the ground and then pulls the opponent toward or pushes himself off. The rod sprite and its lightning are now included (see "The rod and the special lightning" below), so build what is marked "now" with the real art.

| Folder | Input | Frames | Ticks | What it is |
|---|---|---|---|---|
| 5R_plant | Rite button (5R) | 23 | 47 | He draws the mechanical fist back, drops onto one knee and punches the ground. The fist lands on tick 11 (frame 7) |
| 236_attract | 236 + L/M/H | 21 | 45 | He leans back, shoots the open mechanical hand out (frame 5, tick 8), then closes it and wrenches it back to his hip (frame 11, tick 19) |
| 214_repel | 214 + L/M/H | 21 | 48 | He whips round, his natural hand flung out behind him, and is shoved forward in a skid. Frames 4 to 10 are the skid pose with the coat moving; from frame 11 he stops and turns back |
| 2R_recall | Down + Rite (2R) | 26 | 52 | He raises the open mechanical hand overhead (frame 3, tick 4), closes it and pulls it down to his side (frame 10, tick 20), and takes two jolts as the rods arrive (frames 11 and 16, ticks 22 and 32) |
| 623_groundwire | 623 + L/M/H | 20 | 40 | Command grab attempt: a low coil, then a long lunge with the open mechanical hand (frame 5, tick 7); the hand closes on frame 8 (tick 13) |
| 214M_repel | 214 + M | 19 | 44 | **Remade Dec 29.** Rising knee: he dips, then drives his front knee up and forward with the mechanical arm thrown down and back, hand open. Frames 4 to 9 are the held rising-knee pose; from frame 10 he unfolds and drops, lands on frame 13 and stands |
| 214L_repel_rod | 214 + L while a rod is planted | 15 | 38 | **New Dec 29.** Empowered Repel L: he turns his back to the camera and skids forward in a deep shoulder charge, both boots planted, mechanical forearm leading, bare hand stretched out behind him with the palm open. Frames 3 to 8 are the skid pose; from frame 9 he brakes and stands |
| 214H_repel | 214 + H | 23 | 50 | He spins, drops to one knee with the mechanical arm pointing straight down and his other hand gripping it, and is shot straight up holding that pose, head bowed. Frames 8 to 13 are the held air pose; from frame 14 he lets go, drops, lands on frame 19 and stands |
| jR | Rite button in the air (j.R) | 17 | 34 | Drop: in the air he fires a rod straight down from the mechanical arm on tick 7 (frame 5) |
| j236_skyhook | j.236 + L/M/H | 14 | 32 | Air command grab attempt: he coils with the open mechanical hand low, snaps it straight up overhead (frame 5, tick 8), then closes the fist and pulls it in by his head (frame 7, tick 13) |
| j236_skyhook_throw | plays when Skyhook catches | 23 | 49 | He wrenches the clenched fist down, whips round twice with the mechanical arm stretched out (frames 6 to 9), and hurls it down and forward at 45 degrees with the hand springing open (frame 12, tick 21). Holds that pose through frame 16, then recovers |

- **Plant, now:** play the animation; on the tick the fist lands, spawn a rod at `fist_on_ground` (in the JSON). At most two rods; a third replaces the oldest. Later: holding a direction places it mid-screen or far.
- **Attract, now:** play the animation; on the yank tick, pull the opponent toward the nearest rod (L a short tug, M a strong pull, H pulls and briefly stuns). With no rod out, pull them a short way toward him. `hand_point` is his open hand at full reach, for effects later.
- **Repel, now:** play frames 1 to 3, then loop frames 4 to 10 (`skid_loop_frames`) while moving him forward along the ground, then play from frame 11 when the travel ends. This is the L version. He travels facing backward (he is looking at what he pushed off), so it is movement, not an attack, unless Yahushua says otherwise.
- **Repel M and H (new, Dec 28):** these are their own folders, `214M_repel` and `214H_repel`. Play the start frames, launch him on `launch_tick`, loop `travel_loop_frames` while he travels (M: up and forward at about 45 degrees; H: straight up), then play from `end_from_frame` as he comes down; he lands on `lands_frame`. The loop frames are drawn raised above his origin (`loop_drawn_lift_px` in the JSON: 31 for M since its Dec 29 remake, 219 for H), because the source clip showed him in the air. Subtract that lift when the engine supplies the height, or he will sit too high. Like L, both are movement only until Yahushua says otherwise. Height and distance are his call: expose them in the editor.
- **Drop (j.R), now:** on `fire_tick`, spawn a rod below him that falls straight down and plants where it lands (it counts toward the two-rod limit). Origin is the same as the other air moves.
- **Skyhook (j.236), now:** the attempt only. The grab is active on frames 5 and 6 at `grab_point` (above and in front of his head) and cannot be blocked; it only catches an airborne opponent. If it misses, the rest plays as recovery. On a catch, switch to `j236_skyhook_throw` (new, Dec 28). Pin the opponent to his mechanical fist from frame 1 until the release, moving them through `hold_points` (start, arm out during the spin, release); during the spin they swing round with the arm, so draw them in front of him on frames 6 and 8 and behind him on frames 7 and 9. Play `fx/grab_clamp` on the fist on frame 1. On `release_tick`, throw the opponent down and forward: by default along `release_direction_degrees` (45 below level), but if a rod is planted, aim them at the nearest rod instead and rotate his frames 12 to 16 by the difference so his arm points where they go (limit the rotation to 30 degrees either way so he never looks broken). They hit the ground hard (hard knockdown, `fx/dust_impact`); if they land on a rod, it shocks them. How far he keeps hanging in the air and when he may act again are Yahushua's call; start with him falling from the release tick and free on landing. The move ends in the closed-fist pose, not the neutral air pose: go to the jump_air frame that fits his vertical speed after the last frame. Known flaw: his fingertips are cut off at the top of frames 5 and 6.
- **Recall, now:** on the pull tick, send every rod flying back to `catch_point` in a straight line (about 12 ticks of travel); each rod hits the opponent once if it passes through them, then disappears at his arm. One jolt per rod: with one rod out, skip from frame 15 to frame 21. With no rods out, the move does nothing but play.
- **Ground Wire, now:** `623_groundwire` is the attempt. The grab is active on frames 5 to 7 at `grab_point` and cannot be blocked; if it misses, the rest plays as recovery. L is fastest with the shortest reach, H is slowest with the longest reach. If it connects, switch to `623_groundwire_throw` (27 frames, 57 ticks): he hauls the opponent in, lifts them overhead on frame 6 (tick 10) and holds through frame 10, winds back, and releases on frame 16 (tick 32). Pin the opponent's sprite to his fist from the first frame until the release: `hold_points` in the JSON gives the fist position at the start, at the lift and at the release; move the opponent between them and keep them hidden behind or attached to his hand as looks best. During the overhead hold, play `fx/rod_column` on the opponent and deal the damage (this is the "ground wire" shock). On release, throw them far forward in an arc; for the H version plant a rod where they land. The throw ends in a wide braced stance, not idle, so blend or cut to idle after the last frame.
- Distances, speeds, pull strength, damage and cancel rules are not decided: put them in the move editor with sensible defaults.
- Sparks: Plant gets `spark_crackle` at the fist on contact, Attract gets it at the open hand on the reach. Repel gets none yet.
- Still to come for the kit: 22 Guard Spin, the air moves, and the rod interactions (shock on touch, pin between two rods, double Repel).

## The rod and the special lightning (new, Dec 28)

**The rod** (`rod/`): one still image, 53 x 417, with `rod.json`.
- `rod_key.png` is in Augustus's key colours: run it through the same palette swap as his frames, with the palette he is using, so the rod always matches him. `rod_black_and_gold.png` is the already-coloured fallback.
- `anchor_in_cell` is where the rod meets the ground. It stands 384 px above that point; the 33 px below it is the peg and must never show. Always clip the image at the ground line.
- Rising: when Plant's fist lands, reveal the rod from the ground up over about 6 ticks (slide it up from below the ground line with the clip in place). Removing a rod: sink it the same way, or fade it over 6 ticks.
- Draw it behind both characters. It does not flip with facing.

**Three more lightning effects** (`fx/`), same format and rules as the sparks (additive, in front, JSON with `cell`, `anchor_in_cell`, `hold_ticks`):
- `fx/rod_column` (16 cells, 32 ticks): a bolt that climbs the rod and bursts in a small crown at the top. Anchor = bottom centre; put it on the rod's ground point. Play it when a rod finishes rising, and whenever a rod shocks the opponent.
- `fx/rod_tether` (15 cells, 26 ticks): a taut horizontal bolt. Its JSON has `anchor_in_cell` (the left end), `right_end_in_cell` (the other end) and `sections`: `appear` (cell 1), `loop` (cells 2 to 11) and `snap` (cells 12 to 15, where it shrinks back toward the left end). Stretch and rotate the cell so the left end sits on the rod's fork (about 360 px above the rod's ground point) and the right end on the opponent's chest. For Attract: show `appear` on the yank tick, loop while the opponent is being pulled, then play `snap` when they arrive or the pull ends. With no rod out, the left end goes on his fist at the hip instead.
- `fx/repel_blast` (11 cells, 19 ticks): a fan of bolts that fires to the left from its right tip. Anchor = that tip. For Repel: play it once at `push_point` on the first skid frame (frame 4). It flips with his facing, so it always fires behind him.

Sizes and placements are first guesses from stills; make scale and offset adjustable per effect in the move editor.

## Strike lightning (new)

Augustus gets a small yellow lightning effect on his arm strikes. It is a separate layer; nothing is drawn into the body frames.

- `fx/spark_crackle` (11 cells, 19 ticks, 307 x 289): a star of bolts from one point. Anchor = the centre of the burst.
- `fx/spark_streak` (12 cells, 21 ticks, 479 x 108): a straight bolt that shoots left to right. Anchor = its left end.
- `fx/spark_arc` (12 cells, 21 ticks, 424 x 345): a curved bolt that starts at its upper-left end, sweeps over the top and down to the right. Anchor = that upper-left start.
- Each folder has numbered PNGs and a JSON with `cell`, `anchor_in_cell` and `hold_ticks` per cell. Draw them **additive**, in front of Augustus, and flip them with his facing. They do not use the palette swap.

Each arm move's JSON now has `strike_point` (x, y from his origin on the hit frame, facing right, y negative upward) and `sparks` (which effects it uses). 2L (a kick) and the non-attack moves have neither.

How to play them, all starting on the tick the move's hit frame begins:
- `spark_crackle`: every listed move, anchor on the strike point. Plays whether or not the move connects.
- `spark_streak` (5M, 5S, 2M): place it so its right end sits about 60 px past the strike point at the strike point's height, so the bolt runs along the arm and off the fist.
- `spark_arc` on 5H: place it so the low right end of the arc lands on the strike point (the slam comes down over the top). On 2H: flip it vertically and place its end on the strike point, so it reads as rising.
- 5L only gets the crackle.

These placements are first guesses made from stills. Put the offsets and a scale per move in the move editor so Yahushua can tune them; he asked for the effect to be subtle, so start at about 80% strength.

## More effects (new, Dec 28, second set)

Fifteen more effect folders in `fx/`, same format as the others: numbered PNGs and a JSON with `cell`, `anchor_in_cell`, `blend`, `loop`, `use` and `hold_ticks` per cell. The lightning ones are **additive**; the three dust ones are **normal** blend (ordinary alpha, not additive) and are drawn behind the characters' feet. None use the palette swap. All flip with his facing unless it says otherwise.

| Folder | Cells | Ticks | Size | Blend | Where it plays and what the anchor is |
|---|---|---|---|---|---|
| `fx/rod_ground_burst` | 10 | 16 | 515 x 282 | additive | Plant fist landing and a dropped rod landing; anchor on the ground at the impact |
| `fx/rod_crackle` | 11 | 33 | 200 x 322 | additive, loops | Loops on a planted rod; anchor on the ground at the foot of the rod |
| `fx/rod_shock_burst` | 10 | 16 | 597 x 379 | additive | On the opponent when Attract drags them through a rod; anchor on the ground under them |
| `fx/attract_pull` | 12 | 20 | 566 x 397 | additive | At his open hand during Attract; anchor is the point the streaks rush into (they come from the right, so mirror with his facing) |
| `fx/launch_blast` | 13 | 22 | 396 x 349 | additive | Spare downward blast; anchor is the point it fires from (top) |
| `fx/recall_catch` | 9 | 14 | 526 x 312 | additive | At his arm when a recalled rod arrives; anchor is the flash; the streak comes in from the right |
| `fx/dust_stomp` | 10 | 16 | 451 x 128 | normal | 5H stomp, j.S landing, jump landing; anchor on the ground at the foot |
| `fx/dust_impact` | 11 | 18 | 528 x 338 | normal | 5H slam, Plant, opponent landing from the throw or a ground bounce; anchor on the ground at the impact |
| `fx/dust_skid` | 18 | 32 | 675 x 249 | normal | Repel L skid, 5S landing, opponent sliding; anchor on the ground at the boots (right end); trail lies to the left, mirror with travel direction |
| `fx/grab_clamp` | 11 | 18 | 402 x 311 | additive | When Ground Wire or Skyhook catches; anchor is the centre, put it on the grab point |
| `fx/skyhook_sweep` | 12 | 20 | 543 x 440 | additive | Follows the Skyhook arm; anchor is the low left start of the arc |
| `fx/heavy_hit` | 11 | 18 | 534 x 375 | additive | Hit spark for 5H slam, 2H and 5S; anchor is the centre, put it on the strike point |
| `fx/repel_pushoff_L` | 11 | 18 | 549 x 259 | additive | Repel L; anchor is the point it fires from (right tip), bolt goes left = behind him |
| `fx/repel_pushoff_M` | 11 | 18 | 502 x 435 | additive | Repel M; anchor is the point it fires from (upper right), bolt goes down and left |
| `fx/repel_pushoff_H` | 11 | 18 | 440 x 505 | additive | Repel H; anchor is the point it fires from (top), bolt goes straight down and splashes on the floor |

How to wire them:
- **Plant:** on the fist tick, `rod_ground_burst` and `dust_impact` at `fist_on_ground`. While a rod stands, loop `rod_crackle` on it at about half strength.
- **Drop (j.R):** when the falling rod lands, `rod_ground_burst` at its foot.
- **Rod shock:** `rod_shock_burst` on the ground under the opponent, with `fx/rod_column` on the rod as before.
- **Attract:** `attract_pull` at `hand_point`, starting on the reach frame so the flash lands on the yank tick.
- **Recall:** `recall_catch` at `catch_point` as each rod arrives.
- **Repel:** `repel_pushoff_L`, `_M` and `_H` replace `fx/repel_blast` (keep that folder as a spare). L: at `push_point` on the first skid frame. M and H: at his mechanical hand on `launch_tick`; they stay where they were fired and do not follow him. `launch_blast` is a spare downward blast.
- **Ground Wire and Skyhook:** `grab_clamp` at `grab_point` on the frame the grab connects. `skyhook_sweep` on the Skyhook's grab frame, with its anchor below and in front of his hip so the arc ends at `grab_point`.
- **Heavy hits:** `heavy_hit` at the strike point when 5H's slam, 2H or 5S connects (on hit only, unlike the sparks).
- **Dust:** `dust_stomp` at his front foot on the 5H stomp tick, under him on jump_land's first frame and when j.S lands. `dust_impact` at the strike point's ground position on the 5H slam, and where the opponent lands from the throw or a ground bounce. `dust_skid` at his boots on Repel L's first skid frame and on 5S's landing frame, and under an opponent sliding from 5S; the trail lies behind the direction of travel.

Placements and sizes are first guesses from stills. Put scale, offset and strength per effect in the move editor.

## Repel changes (Dec 29)

- **Repel M is a new animation.** The folder name `214M_repel` is the same, so replace the old frames and JSON. It is now a rising knee and can be an attack: put the hit on his raised knee during the loop frames (Yahushua decides damage and whether it launches; start with a launch). `push_point` is his open mechanical hand, down and behind him: play `fx/repel_pushoff_M` there on `launch_tick`. `loop_drawn_lift_px` is now 31 (the old animation's was 153), so update it.
- **Empowered Repel L (`214L_repel_rod`).** When he does Repel L and at least one rod is planted, play this instead of `214_repel`. It travels farther and faster than the plain version (start with 1.5 times the distance in the same time) and the leading forearm hits: put the hit at `ram_point` during the skid loop. `push_point` is his open bare hand behind him: play `fx/repel_pushoff_L` there on `skid_start_tick`, and `fx/dust_skid` under his boots while he skids. Whether it uses up or needs to be near the rod is Yahushua's call; start with any rod on screen, not used up.
- Repel H is unchanged.

## Overclocked rod and the new j.H (Dec 29)

- **j.H is a new animation** in the same `jH` folder: replace the old frames and JSON. It is one hit at `strike_point` (his heel) on `hit_tick`; the old spread-and-fall loop is gone. It still knocks the opponent down toward the floor and still cancels into j.R on hit.
- **`fx/rod_overclock_warning`** (6 cells, 18 ticks, loops, 158 x 530, normal blend): thin smoke wisps and an orange glow at the base. Loop it on a rod while it is overclocked.
- **`fx/rod_overclock_explosion`** (15 cells, 30 ticks, 384 x 559, normal blend): a smoky explosion that starts at the foot of the rod and climbs it. Anchor on the ground at the foot of the rod, drawn in front of the rod. Remove the rod on cell 3, once the smoke covers its base. The last three cells are a fade made from cell 12.
- How a rod becomes overclocked, how long the warning lasts and what the explosion hits are Yahushua's design, not written here: ask him, or until he says, treat it as a blast about as wide and tall as the effect that hits once and launches.
- `previews/augustus_rod_overclock_preview.mp4` shows the warning and the explosion on the rod.

## Hit states, blocks, parry and Absolve (new, Dec 30)

Fourteen new folders, same format as the moves. None of them has a hit. Each JSON names its sections (`hold_frames`, `hold_loop_frames`, `recover_from_frame` and so on), counted from 1.

| Folder | Frames | Ticks | Use |
|---|---|---|---|
| hit_stand_high | 9 | 21 | Standing hit reaction, struck high |
| hit_stand_low | 10 | 23 | Standing hit reaction, struck low or in the body |
| block_stand | 10 | 23 | Standing block |
| parry | 9 | 20 | Parry |
| crouch_hit | 7 | 16 | Crouching hit reaction |
| crouch_block | 9 | 22 | Crouching block |
| air_hit | 7 | 17 | Air hit reaction |
| air_block | 11 | 24 | Air block |
| launch | 4 | 8 | Knocked off his feet; leads into tumble |
| tumble | 10 | 20 | Airborne after a launch |
| knockdown | 14 | 37 | Hits the ground and lies there |
| getup | 16 | 32 | Rises from lying to idle |
| spin | 11 | 22 | Spin state |
| absolve | 19 | 40 | Absolve (combo burst) |

How to play them:
- **Hit reactions (`hit_stand_high`, `hit_stand_low`, `crouch_hit`, `air_hit`):** snap to frame 1, hold on `hold_frames` for as long as the hit stun lasts (cycle them slowly, they are nearly the same pose), then play from `recover_from_frame` when stun ends. High is for hits to the head and chest and for overheads; low is for body hits and lows. If the engine does not know where a hit landed, use high for L and M and low for H and S.
- **Blocks (`block_stand`, `crouch_block`, `air_block`):** play the enter frames, loop `hold_loop_frames` while blocking, play `jolt_frames` once each time a blocked hit lands (standing and crouching only; the air block has no jolt, so shake it 4 px for 6 ticks instead), then the exit.
- **Parry:** play it all on a successful parry. The universal parry effect goes on his mechanical hand on `contact_tick`.
- **Launch, tumble, knockdown, get-up:** one clip cut into four. On a launch play `launch`, then `tumble` while he is in the air: `rise_frames` going up, `upside_down_frames` near the top, and loop `fall_loop_frames` coming down. On landing play `knockdown` and loop `lying_loop_frames` until he may rise, then `getup`. The engine moves him; these are drawn in place with the origin on the ground under where he stood. In `knockdown` and `getup` his body lies about 7 px below the origin line, which is correct.
- **Spin:** play `start_frames`, then loop `spin_loop_frames` for as long as the spin state lasts. He is drawn lifted off the ground.
- **Absolve:** play it all when the burst is accepted; the burst goes off on `burst_tick` (the universal burst effect, when there is one, goes on his chest). It is drawn standing. If Absolve is used in the air, play the same frames with his feet off the ground until an air version is drawn.

Known flaws: he has gold shoulder patches in the get-up and in the low hit that are not on his other animations; one hand is tinted gold on a few frames of `launch` and `spin`; `tumble` is a half turn, not a full roll.

## Not included yet
The normal throw, 22 Guard Spin, 6H, crumple, wall bounce and ground bounce poses, an air Absolve, super and Rite cashout. `previews/` has a side-by-side video of each move in black and gold and crimson (real speed twice, then 3x slow) and a contact sheet of each cut.
