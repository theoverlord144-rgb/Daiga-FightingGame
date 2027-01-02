# The block effect and see-through effects (Nov 25)

Look only. No rule changed: the recorded match replays identically. Every number is in
`data/system/effects.json` (`opacity`, `blockFx`) and in each character's `art.opacity` line.

## Part 1: see-through effects

Every effect now has an opacity. Effects drawn as light are dimmed by it; the others become see-through.

| Kind | Opacity |
| --- | --- |
| Hit sparks (all seven strips, and a move's own hit effect) | 0.85; the first drawing, the flash, at 1.0 |
| Block effects | 0.75 (the block spark 0.85, as you gave it) |
| Big bursts: Lunar Halo, Full Moon, the supers' effects, Absolve, the super flash and slash | 0.8 |
| Trails and smears: lariat trails, Moonfall's trail, Avner's crescent slashes, the axe arc | 0.6 |
| Ground dust | 0.7 |
| Moonlight zone, Malik's install flames and motes | 0.55 |

My own calls, where you gave no number:

- **Projectiles 0.85** (Rising Moon's orb, Tide, the spirit orbs and hands). They carry a hitbox, so they should read.
- **Malik's guardian and the j.H spirit hand stay at 1.0.** They are the thing doing the hitting, not dressing.
- **Vow guard 0.75, crumple stars 0.85, Moonmark 0.8.** They tell the player something, so I kept them stronger than
  an aura.
- The air dash trail already had an alpha of 0.7; with its new number it comes to 0.6.

**Covering a fighter.** An effect whose drawn area covers more than half of a fighter's body loses a further 0.15
while it does. This is judged from rectangles (the effect's cell, shrunk to 70%, against the fighter's hurtboxes), so
it is approximate. It does not know where a face or a limb is; nothing in the game does yet.

**Settings menu:** "Effects opacity", 30% to 100% in steps of 10, default 100%. It multiplies everything above.

## Part 2: the block effect (third sheet, Nov 25: the glass guard)

One guard and one spark are the block effect. The sheet is now the glass oval: ten drawings, a glint crossing the glass
(1 to 4), then the glass breaking into a swirl of shards (5 to 10). Earlier versions (shield, sigil and sparks; the
spinning guard) are kept as cut strips in `block-fx/old-strips/`.

- **Where:** at the contact point, never nearer the defender's middle than 30 px, mirrored by the defender's facing.
  It follows the defender as they slide back, in front of the defender and behind the attacker's limb.
- **Look:** ordinary drawing (not light) at 0.8, 50% of a character's height. This sheet's faint glow and the mist
  in the breaking drawings are kept, since they are part of its own transparency.
- **Timing (mine: no holds came with this sheet):** drawing 1 for 2 frames at 85% size, then drawings 2 to 4 loop
  at 3 each while blockstun lasts, then drawings 5 to 10 at 2, 2, 2, 3, 3, 3.
- **Hitstop:** the guard and the spark play through the freeze (`blockFx.holdInHitstop` false; you asked for the
  hold to go twice, since it reads as the game freezing). Real hitstop, a game rule, is untouched.
- **Sparks (back at your word):** the normal spark on light and medium blocks, the heavy spark on heavy blocks and
  Repels, as light at 0.85 at the exact contact point, on top of the guard. Holds 1, 2, 2, 3, 3 and 1, 2, 2, 3, 3, 4.
- **Light** 80%. **Medium** 100%. **Heavy** (H, S and R normals, specials, supers, bigger projectiles) 115%, with a
  white copy over its first 2 frames.
- **Shard burst (your sheet for heavies and physical specials):** 7 drawings of white shards swirling outward, at
  the contact point, drawn flat at 0.9, 150 px tall at its largest, holds 1, 2, 2, 2, 3, 3, 3 (mine). It plays on
  blocked H, S and R normals, specials and supers that are the fighter's own body, together with the heavy spark.
  Blocked projectiles and Repels do not get it.
- **Block strings:** a new block on a guard that is still up goes back to drawing 1 at full size, then the loop
  goes on. One guard per defender.
- **Repel:** 130%, the white flash, breaks apart twice as fast, drifting 6 px toward the attacker.
- No extra rotation (`blockFx.spin` 0).

## Checks

- **Frame time** (headless Chrome, GTX 1660 Ti), on the busiest frame of a blocked L, M, H string ending in a Repel:
  0.97 ms a frame at 960x540 against 1.04 standing still; 2.29 ms at 1920x1080 against 1.73. The budget is 16.7 ms. There is one guard per defender, so two is the most that can ever be on screen.
- Tests: 461 in all, 457 pass; the 4 failures are the same ones as before this work.
- Build and draw smoke pass. The recorded match is identical on all 3,000 frames.
- **Not tried:** air blocks and blocked projectiles.

## Pictures

In `docs/reports/block-fx/`, from the real game over the terrace arches:

- `light-slow.gif`, `medium-slow.gif`, `heavy-slow.gif`, `string-slow.gif`, `repel-slow.gif`: one game frame at a
  time, 6 a second. `*-frames.png`: the same as stills.
- `spark-before-and-after.png`, `risingmoon-before-and-after.png`, `halo-before-and-after.png`: Part 1, unchanged.

Make them again with `node scripts/block-fx-shots.mjs <folder>` (dev server running).

## What to check

1. Do blocks still feel like a freeze? The effect now plays through hitstop; the fighters themselves still stop for
   the hitstop each move has, which is a rule and was not changed.
2. **The heavy spark's first frame is a white burst larger than the defender.** One frame, then it shrinks.
   **For its first 5 or so frames it also sits right on top of the shard burst**, so the shards mostly show
   once they have spread past it. If the shards should be the star on heavies, drop the heavy spark there
   (`blockFx.strengths.heavy.spark` to just "shards").
3. The guard's timing is fitted by me: how fast the glint crosses (3 frames a drawing) and how fast it breaks.
4. Size: at 115% the guard covers the defender's front from chest to knee.

## Taking it out

`node scripts/block-fx-remove.mjs` removes both parts: the marked code, the numbers, the lists in both character
files (by text; your tuning is not touched), the setting, the cut strips, the test and the tools. To only switch
off: `opacity.on` false, `blockFx.on` false. The removal script was not run again after this rewrite; the new code
is inside the same marks.

## Nov 25, later: no held drawings

Owner: "dont hold any frames for now. just let the animation play through normally." The guard no longer holds its middle drawings while blockstun lasts: all ten drawings play once, in order, at their frame counts (2, 3, 3, 3, then 2, 2, 2, 3, 3, 3 = 26 frames). A new block while it is up restarts it from the first drawing. In `data/system/effects.json`, `blockFx.loop` is empty; one line in the drawing code (approved) skips the hold when it is. To bring the hold back, put drawings back in `loop`.

## Nov 27: the two-layer block effect (replaces everything above about the guard, sparks and shards)

Your brief: one universal block effect, two layers on one timeline. Built as given except where noted.

- **Body** (`Game_Block_Effect.png`, the shield, 8 drawings): magenta keyed out from the edges of each cell, drawn
  normally at 70%. **Light** (`Game_Block_Effect2.png`, its glow, 8 drawings): drawn as light on top. Both show the
  same drawing on the same frame.
- **Alignment:** both sheets are sliced on their fixed 4 x 2 grid and every drawing is centred on the oval's centre
  (the white diamond in the shield, the bright star in the glow). The glow sat 7 to 23 sheet px off the shield in
  each drawing; that measured offset is stored (`lightOffset`) and corrected when cut. Drawings 7 and 8 have no
  centre mark left (only shards), so they keep drawing 6's spot.
- **Which set:** blocked L and M normals play the oval set; heavies, specials, supers and projectiles play the heavy
  set (`Game_Block_Effect3.png`, 10 glow drawings). **There is no FX_BlockHeavy_Body sheet yet**, so heavy blocks
  play the glow alone; when you draw it, it is one line in `effects.json`.
- **Where:** in front of the defender's chest: standing 120 px up, crouching 78, in the air 105, all 40 px in front.
  It follows the defender and keeps the height of the pose it was blocked in.
- **Timing:** drawings 1-3 in at 2 / 3 / 3 frames, drawing 4 held for the whole blockstun, then the rest (light:
  2 / 2 / 3 / 3; heavy: 2 / 2 / 2 / 3 / 3 / 3). These holds are mine; tune them in `effects.json`.
- **Gone:** the Nov 25 glass guard, its white flash, the block sparks and the shards (strips deleted; copies kept
  outside the project). Repel now breaks the new shield apart, twice as fast.
- **Not built yet:** the optional per-character rim tint.

![The two layers, drawing by drawing](block-fx/two-layer-sheet.jpg)

![Stand, crouch, heavy and air blocks](block-fx/two-layer-blocks.jpg)


## Dec 31: three block effects (light, medium, heavy)

Jay's `Block_FX.zip`, unpacked to `data/UniversalEffects/Block_FX/` (brief inside). This replaces the Dec 24 blue disc.

**What changed**

- A blocked attack now plays a shield flash, ripple and shards, in one of three sizes: light for a blocked L normal,
  medium for an M normal, heavy for everything else (H, S, specials, supers). A weak projectile counts as light, as
  before.
- Each plays once with the brief's timing (light and medium 30 frames, heavy 36), starting on the first frame of the
  block freeze, at the brief's size.
- It is drawn in front of both fighters and turned to face the attacker.
- On a heavy block the camera pushes in 6% toward the middle of the two fighters through the freeze (the brief's
  optional camera punch). `camera.json` `punch.block`: 0 turns it off.

**What I decided**

- **It replaces the disc** (the brief allowed either replacing it or playing on top). The disc's sheet is deleted; it
  is in git history and one commented line in `hit-spark-prep.mjs` cuts it again.
- **It stays at the contact point**, where the disc was, not a fixed forearm's length in front of the defender. On a
  deep hit that puts it on the defender's body.
- The camera push uses the same ease in and out as the other pushes, not the brief's exact 3 frames in / 10 out.

**Tests**: `npm test` passes (the block effect test now checks the three sets against the brief's files).
`npm run build` passes. Seen in place with `shots.mjs block-fx` (standing, crouching, heavy): in front, facing the
attacker. Not seen: the real screen (the computer was short of memory), an air block, the camera push, a blocked
light.

**To play-test**: block an L, an M and an H and compare the three sizes; is the heavy one too big over the fighters?
Does the camera push on heavy blocks help or annoy during blockstrings? Is the effect in the right spot, or should it
sit further out in front of the defender?

## The parry shield (Jay, Jan 1)

Jay added `data/UniversalEffects/Parry_FX.zip`: a shield that shows on every parry press and a burst when an attack
hits it, replacing the earlier parry effect. It is unpacked beside the zip and built as its brief says. Drawing only;
the parry's rules are unchanged.

- **On every parry press:** the shield snaps on in front of the fighter (65 px ahead, 109 px up: the brief's 240 /
  400 on its 700 px fighter), turned the way they face, then thins and vanishes: 20 frames in all. The brief's hold
  drawings only play while the catch window is still open after the snap; the window closes on frame 8, so today
  they are skipped, as the brief says for a short window. If the fighter is hit out of the parry the shield goes at
  once.
- **On a catch:** the shield stops and the burst plays once from the same spot, over both fighters, its rings and
  sparks travelling toward the attacker (38 frames).
- **Removed:** the Dec 27 parry burst at the contact point no longer plays. Throw tech and recovery tech are as they
  were.
- **Not done:** the brief suggests freezing both fighters 8 to 10 frames on the flare. The rule today freezes only
  the attacker, for 12 frames. Changing that is a rules change, left for Jay to say.
- **Tests:** the effect's data is checked against the brief's file (anchor, drawing counts, holds, size, the short
  window). The line that pinned the old burst on the parry cue now checks it is gone.
- **Seen:** stills from the picture tool (Augustus catching Avner's 5L, then parrying at nothing): shield in front
  of him, burst toward Avner, the shield thinning out on a miss. Not seen on the real screen or facing left.
