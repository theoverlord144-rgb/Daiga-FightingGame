# Awakening, Augustus's throw and Live Guard: brief for Claude Code

This pack adds one new system (Awakening), the effects for it, and Augustus's normal throw. It goes on top of `Augustus_Sprites.zip` and its `Augustus_Brief.md`: frame format, origins, the palette swap and effect JSON fields all work the way that brief describes. Everything in this pack is also inside the latest `Augustus_Sprites.zip`; this is the same material on its own so it is easy to find.

All timings are game frames at 60 per second. **Every number here is a first guess.** Put each one in the editor or a tuning file so Yahushua can change it by playing.

## What is in the pack

| Folder | What it is |
|---|---|
| `throw_attempt/` | Normal throw attempt and whiff (9 frames, 23 ticks) |
| `throw/` | Normal throw when it connects (31 frames, 75 ticks) |
| `fx/awakening_aura_ignite/` | Aura switching on (18 cells, 78 ticks) |
| `fx/awakening_aura_loop/` | Aura while Awakening is on (30 cells, 150 ticks, loops) |
| `fx/guard_spark_crawl/`, `fx/guard_spark_knot/`, `fx/guard_spark_arc/` | Small body sparks for Live Guard (10 cells, 17 ticks each) |
| `fx/guard_discharge/` | Live Guard going off (11 cells, 19 ticks) |
| `previews/` | A video of the throw in both colours and of the aura behind his idle |

The move folders have `frames/` (black and gold, ready to draw) and `frames_key/` (key colours for the palette swap), plus a JSON. The effect folders have numbered PNG cells and a JSON with `blend`, `cell`, `anchor_in_cell` and `hold_ticks` per cell.

## 1. Awakening (new system, every character)

### The idea

Each character has three Awakenings. The player picks one at character select, after picking the character (like variations in Mortal Kombat X). In a match, the chosen Awakening switches on when the character is in trouble and gives them one boost that suits a playstyle. The boosts are not standardised: each character's three are their own.

### Rules

- **Choosing:** character select gets one more step: after a character is chosen, show their three Awakenings with a name and one line each, and let the player pick. Remember the last pick per character. Show the opponent's pick on the versus screen.
- **Trigger:** it switches on the first time the character's health drops to 30% or below in a round, and stays on until the round ends. It resets each round.
- **When it switches on:** play `fx/awakening_aura_ignite` on the character, a short sound, and show the Awakening's name near their health bar for about 90 frames. Do not freeze the match.
- **While it is on:** loop `fx/awakening_aura_loop` behind the character in their colour, and light the character slot on their HUD.
- **Data:** store Awakenings per character as data (name, description, and a list of effects), not as code branches, so Yahushua can add and tune them.

Yahushua decides these; build the starting value and list them in your report:
- Whether the trigger is 30% health, or the Awakening is on for the whole match (start: 30%).
- Whether it stays on if the character heals above 30% (start: yes, it stays on).

### The aura

One aura design, tinted per character. Augustus's colour is yellow (start with RGB 255, 215, 60).

- Cells are 648 x 538, stored at half size: draw at `draw_scale` 2. Additive. Drawn white: multiply by the character's colour.
- Anchor on the ground under the middle of the character's body. Layer: behind the character.
- Play `awakening_aura_ignite` once, then loop `awakening_aura_loop` (its last cells are blended into its first, so it repeats without a jump).

How it behaves when the character moves:
1. **It follows.** Each frame, move the aura's anchor 35% of the way toward the character's origin, so it trails slightly on dashes and catches up when they stop. Flip it with their facing.
2. **It does not change shape with the pose.** It is a soft cloud of flares with no outline of the character in it, so any pose reads correctly in front of it.
3. **Crouching:** scale its height to 0.72, anchor kept on the ground.
4. **Airborne:** put the anchor 350 px below the top of the sprite so it stays centred on the body, not on the floor.
5. **The light that hugs the body is made by the engine.** Each frame, take the current sprite's alpha, blur it about 10 px, tint it the Awakening colour and draw it additively just behind the sprite. Pulse its strength slowly between 45% and 70% over 90 frames. This follows every pose exactly.
6. Keep the aura animating during hit freeze and supers.

This aura was made around Augustus's idle. Other characters can use it tinted until they get their own.

## 2. Augustus's three Awakenings

### Overclock (rods)

- A planted rod survives Augustus being hit once before it is removed.
- The rod's overclock explosion is 50% wider and taller, and the rod shock reaches 50% further from the rod.
- His rod limit goes from two to three.

How a rod becomes overclocked is Yahushua's design and is not written yet. Ask him. Until then, build the first and third points and leave the blast size as a value ready to use.

### Iron Grip (grabs)

- Ground Wire (623) and Skyhook (j.236) reach 35% further.
- Every command grab leaves the opponent stunned for 40 frames after it, so every version can be followed up.
- His normal throw's kick sends the opponent 30% further.

The grabs keep their normal start-up. Only reach and reward change.

### Live Guard (blocking)

- **Charge:** each hit Augustus blocks adds charge: light 10, medium 16, heavy and special 24, out of 100. Projectiles add charge too.
- **Losing charge:** being hit removes half of it. It does not drain over time.
- **Going off:** when charge is 100, the next strike he blocks (not a projectile) shocks the attacker: they are stunned for 40 frames, pushed back a short way, and the charge resets to 0. Play `fx/guard_discharge` on his chest.
- **Throws ignore it.** That is the intended answer to it.
- **HUD:** show the charge as a bar in his character slot.

Showing the charge on his body, in three phases:

| Phase | Charge | Sparks |
|---|---|---|
| Low | 1 to 33 | One `guard_spark_crawl` or `guard_spark_knot` about once a second, on his mechanical arm |
| Mid | 34 to 66 | Two or three at a time, on his arm, shoulders and chest. Brighten the cyan seam lines on his arm |
| Full | 67 to 100 | Five or six at a time all over him, drawn 1.3 times larger and whiter, plus a `guard_spark_arc` between two parts of his body every 30 frames |

- Pick each spark's position at random inside the opaque area of his current sprite, with a random rotation and flip, so it never repeats.
- Sparks are additive, anchored at the cell centre, drawn in front of him.
- For `guard_spark_arc`, stretch and turn it so its two ends sit on two different points of his body.
- When it goes off, stop all sparks.

## 3. Augustus's normal throw

Two animations.

**`throw_attempt`** (9 frames, 23 ticks): he lunges and clamps both hands shut in front of him. The grab is active on frames 5 and 6 (from tick 9), at chest height in front of him. If it misses, play it to the end (the last three frames are the reach played backwards).

**`throw`** (31 frames, 75 ticks): plays when the grab connects, starting from the clamp.

| Frames | What he does | What the opponent does |
|---|---|---|
| 1 to 3 | Has hold of them | Pinned to his hands at `hold_points.clamp_frame_1` |
| 4 to 9 | Lifts | Moves with his hands up to `hold_points.lifted_frame_10` |
| 10 to 18 | Holds them at arm's length | Held there. Shock them: play `fx/rod_column` on them twice, about 10 ticks apart, and shake both sprites 3 px |
| 19 | Lets go | Drops a short way |
| 23 (tick 54) | Thrust kick | Hit at `kick_point`, sent sliding away along the ground |

- The kick puts the opponent in the slide state (about 40 frames) and sends them far enough for him to plant a rod.
- Use the opponent's "being thrown" or hit-stun frames while they are held.
- The universal throw-break effect and rules apply as for every character. His own throw-break animation is not drawn yet: until it is, use `hit_stand_high` frames 1 to 3 pushed back.
- Damage split between the shock and the kick, and the slide distance, are Yahushua's call.

Known flaws in the art: during the lift both of his arms are drawn as mechanical, and on the release frames his natural hand is tinted gold.

## 4. Checks to run

- Picking an Awakening at character select carries into the match and shows on the versus screen.
- Awakening switches on exactly once per round at 30% health, with the ignite, and resets next round.
- The aura follows him through a dash, a jump and a crouch without leaving a shape of his idle behind.
- Live Guard: blocking fills the bar, being hit halves it, the discharge stuns the attacker and resets it, and a throw goes through.
- Iron Grip: all three Ground Wire versions can be followed up while it is on, and not all of them when it is off.
- The throw: the opponent stays attached to his hands from frame 1 to 18 and is hit by the boot, not before it.
