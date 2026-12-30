# Neta: idle, 5L, 5M, 5H, 4H, 214, stance and stance attacks, with Daiga effects on the normals — Brief for Claude Code

First sprites for a new character, Neta. Eleven animations cut from Kling videos, keyed and scaled so his idle stands 700 px tall, the same as Avner. Only clean frames were kept, so each attack snaps from its wind-up pose to its strike pose. Add him as a selectable character with these as his idle, standing light, medium and heavy, back heavy (4H), and his stance on the Rite button (5R). **5H is a new move that replaces the two-hand thrust from the earlier version of this package.**

Watch the files in `previews/` first (attacks play at real speed twice, then 3x slow; the idle plays its loop twice).

## How to read the data

- One folder per animation: `idle/`, `5L/`, `5M/`, `5H/`, `4H/`, `stance_enter/`, `stance_idle/`, `stance_L/`, `stance_M/`, `stance_H/`, `214/`, `236/`, `2R/`, `walk_forward/`, `walk_back/`, `crouch_enter/`, `crouch_idle/`, `2L/`, `2M/`, `2H/`, `dash_forward/`, `backdash/`, `jump_start/`, `jump_air/`, `jump_land/`, `jL/`, `jM/`, `jH/`, `jS/`, `throw_whiff/`, `throw_hit/`, `throw_break/`, `block_*/`, `crouch_block_*/`, `air_block_*/`, `hit_high/`, `hit_low/`, `crouch_hit/`, `air_dash/`, `air_backdash/`, `launch/`, `launch_fall/`, `air_recover/`, `knockdown/`, `down_back_loop/`, `getup_back/`, `crumple/`, `down_front_loop/`, `getup_front/`, `spin_start/`, `spin_loop/`, `spin_end/`, `parry/`, `parry_success/`, `rite_cashout/`, `super/`, `5S/`, each with `frames/01.png …`, a JSON file and `idle_reference.png`.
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
| stance_L | 28 | 56 | 1–10 (18) | **11** | Full-body whip crack forward: big overhand wind-up, deep lunge, arm level at chest height |
| stance_M | 22 | 48 | 1–5 (12) | **6** | Full-body crack up-forward: drops into a crouch, explodes up, arm on a steep upward diagonal |
| stance_H | 27 | 57 | 1–9 (18) | **10** | Full-body crack low: rises tall with the arm overhead, crashes down, hand just above the ground |
| 214 | 21 | 38 | 1–10 (16) | **11** | Swipes his arm across (frame 5), turns all the way around, and swipes back, ending with the arm extended forward (frame 11). He is free on tick 38, two ticks before the spike comes out, so he can follow up. Its Daiga effect is in `214/fx/` (see below) |
| 236 | 24 | 54 | 1–7 (14) | **8** | Throws one hand straight up and laughs. This sets a pool of Daiga on the ground in front of him (see below). The body itself has no hitbox |
| 2R | 22 | 53 | 1–11 (27) | **12** | Turns to the camera, covers his face with one hand and laughs, then lifts the other hand to release a ball of Daiga (see below). The body has no hitbox |
| walk_forward | 12 | 60 (loop) | | | Forward walk, one full cycle (two steps), 5 ticks a frame. He walks in place; the game moves him |
| walk_back | 18 | 90 (loop) | | | Backward walk, one full cycle, 5 ticks a frame, one hand raised |
| crouch_enter | 7 | 12 | | | Idle down into the crouch. Play it reversed to stand up |
| crouch_idle | 28 | 196 (loop) | | | Held crouch with light breathing, played forward then back |
| dash_forward | 16 | 30 | | | Forward dash: one fixed burst, not a run. Leans in, three fast strides, plants and returns to idle. In place; the game moves him forward over these 30 ticks. It does not loop and cannot be held |
| backdash | 19 | 33 | | | Back dash: a short hop back, in place; the game moves him backward. The hop height is already in the frames |
| jump_start | 2 | 4 | | | Pre-jump squat, on the ground |
| jump_air | 12 | 36 | | | Airborne. Feet-on-origin frames (see below). Frames 1–3 rising with his body straight, 4–7 the tuck at the top, 8–12 falling. Spread them across the whole time he is in the air |
| jump_land | 6 | 12 | | | Landing and return to idle |
| jS | 28 | 51 | 1–15 (21) | **16** | Air S: tilts up-forward and spins once while a ring of Daiga circles him, then snaps over into a one-handed point down and forward and a spike shoots off his finger (see below) |
| throw_whiff | 12 | 30 | 1–7 (8) | **5** | The grab: one step in, front arm snaps out with a clawed hand. If nothing is caught it plays to the end (the miss) |
| throw_hit | 26 | 64 | n/a | 9 and 18 | The throw once the grab connects: lifts them overhead by the neck, Daiga wraps and bursts, then he slams them down (see below) |
| throw_break | 19 | 39 | n/a | none | Throw break: shoves with both palms, is knocked back a step, catches himself |
| rite_cashout | 23 | 52 | 1–10 (11) | **7** | Rite cashout, a reversal: he coils in with his arms crossed while Daiga gathers, then throws his arms wide and a dome of Daiga bursts out around him (see below) |
| super | 36 | 85 | 1–10 (23) | **11** | Super: sinks, throws both arms to the sky laughing (frame 11, the cloud starts), then slams both palms down (frame 23, tick 51, the rain starts). See the storm section below |
| 5S | 21 | 46 | 1–8 (16) | **9** | Standing S, his launcher: drops low with a hooked hand behind his hip, then rips the hand upward. A column of Daiga erupts from the floor in front of him (see below) |
| jL | 12 | 22 | 1–3 (4) | **4** | Air light: a fast straight jab forward |
| jM | 18 | 39 | 1–5 (10) | **6** | Air medium: curls up, then swipes both hands upward. Hits above and in front of him |
| jH | 21 | 46 | 1–5 (10) | **6** | Air heavy: throws a hand down-forward, a ball of Daiga bursts at his palm (see below), and he rides the blast back in a reclining pose |
| 2L | 13 | 24 | 1–4 (6) | **5** | Crouching light: a fast low finger poke straight forward. Starts and ends in the crouch |
| 2M | 20 | 42 | 1–7 (13) | **8** | Crouching medium: a low forward kick, leg level just above the ground. Hits low |
| 2H | 23 | 48 | 1–9 (16) | **10** | Crouching heavy: a low full spin into a far-reaching arm swipe along the ground. Hits low and sweeps (knocks down) |

- `hit_frame` and `startup_ticks` are in each JSON. These timings are a starting point for the move editor, not final frame data.
- **5L, 5M, 5H and 4H each have a Daiga effect** in their `fx/` folder: six cells, each as two files, described under `fx` in that move's JSON.
  - **Two layers per cell, same position:** first `NN_body.png` with normal alpha blending (the black Daiga), then `NN_glow.png` on top with additive blending (the violet lightning; black is transparent there). Do not draw the body additively or it disappears.
  - **When:** start on `start_tick` (the tick the hit frame begins) and play the cells with their `hold_ticks` (17 ticks in all).
  - **Where:** put the cell's `anchor_in_cell` point at `anchor_offset_from_origin`, measured from the character's origin (x to the right, y up is negative). Flip both with the character. All four draw in front of his body.
  - **Hitboxes:** 5L, a short box from his palm about 300 px forward. 5M, the rising arc from his front hand, about 480 px forward and up. 5H, the crescent from above his head down to his hand in front of him. 4H, the spike: a narrow box about 380 px tall rising from the ground roughly 95 px in front of his raised hand.
- **Stance (5R):** play `stance_enter`, then loop `stance_idle`. He cannot move or block while in it. From the stance, L, M and H play `stance_L`, `stance_M` and `stance_H`. Each starts from the stance pose and returns to it, so he stays in the stance afterward. Their `idle_reference.png` is the stance pose, not his normal idle. **The stance attacks are full-body throws, each with its own Daiga effect in its `fx/` folder:** L pulls (see below), M pops up and spikes down, H ends the combo with a hard knockdown.

## Known gaps

- **The idle came from a 480p clip** and was upscaled 4x: its edges are sharp but it carries a little less detail than the attack frames.
- **Faint purple edge** on his hair and fingertips in a few frames, left over from the magenta background.
- **5H: his raised hand touches the top of the video** in frames 11–13, so a few pixels of fingertip are missing there.
- **4H frames 5–7 (the turn) are slightly soft.** They are on screen for 1–2 game frames each.
- No 5S, crouching, air, hurt or movement frames yet, and no way to leave the stance other than cutting to idle. No damage or properties are set.
- His height matches Avner's by assumption.

Report what you added and anything Yahushua should check in play.


## 214 effect (added)

`214/fx/` holds the effect in three parts, all drawn in front of him. Each image has a matching `_glow.png` of the same size (the lightning): draw the image with normal alpha blending, then its `_glow` on top with additive blending at the same position. Every position and tick is in the `fx` block of `214/214.json`.

- **Ball** (`ball_01`, `ball_02`): appears 820 px above his origin on tick 8, as his first swipe goes out.
- **Bolt** (`bolt_L`, `bolt_M`, `bolt_H`): one image per button, shown for 3 ticks from tick 16. Anchor it by the ball centre; it already reaches the right strike point for that button.
- **Ground** (five cells, anchored at the strike point on the ground): splash 4 ticks, puddle 17, spike rising 2, spike full 10, spike breaking up 5.

Strike point distance in front of his origin: L 380 px, M 520 px, H 740 px. These are first guesses.

Hitbox: the spike, from tick 40 for 12 ticks, a box leaning forward about 330 px wide and 620 px tall from the strike point. Whether the bolt itself also hits is Yahushua's call; it has no hitbox for now.

## Neta's hit effects (added)

`hitfx/` holds two layers, each in three strengths, all centred on the hit point and drawn with normal alpha blending when one of Neta's attacks lands. Light attacks use `light`, mediums `medium`, heavies and specials `heavy`.

1. **Dark pulse** (`light/`, `medium/`, `heavy/`, data in `neta_hitfx.json`): 14, 17 and 24 ticks. Draw first.
2. **Black lightning and fire** (`lightning_light/`, `lightning_medium/`, `lightning_heavy/`, data in `neta_hitfx_lightning.json`): 14, 18 and 24 ticks; 304, 510 and 534 px. Draw on top of the pulse, starting on the same tick.

Draw both underneath the game's regular hit spark, not instead of it.

## Stance aura (added)

`stance_fx/` holds three looping layers for while he is in his stance. Positions and timing are in `stance_fx/stance_fx.json`; every cell holds for 5 ticks, all drawn with normal alpha blending.

- `circle/` (30 cells, 150-tick loop): a ring of Daiga on the ground with faint wisps rising from it. Draw it behind him, centred under his origin.
- `circle_front/` (30 cells, same timing): the near half of the same ring. Draw it in front of him so his feet stand inside the circle.
- `balls/` (24 cells, 120-tick loop): small balls of Daiga around his legs. Draw in front of him.

Fade all three in over `stance_enter` and out when he leaves the stance. Keep them on during the stance attacks.


## 236: the Daiga pool (added, effect now cut from video)

A trap. On tick 14 (hit frame 8, his hand going up) a pool appears on the ground in front of him: L 300 px, M 520 px, H 740 px from his origin. Distances are first guesses.

- Files are in `236/fx/`, timing and anchor in the `fx` block of `236/236.json`. One image per cell, drawn with normal alpha blending (the violet fire is part of the image; there are no separate glow files any more).
- **Form** (`fx/form/`, 8 cells, 2 ticks each): the pool spreads out.
- **Rest** (`fx/rest/`, 24 cells, 5 ticks each, loops): the burning pool, for as long as it lasts.
- **Trigger** (`fx/trigger/`, 20 cells, 35 ticks): when the opponent is standing on the ground with their feet inside the pool's width (about 440 px). Cells 1 to 3 are the flare (1 tick each), 4 and 5 the spike coming up, 6 to 11 the spike standing, 12 to 20 it breaking up.
- **Hitbox:** the spike, 14 ticks from 3 ticks after the trigger, about 420 px wide and 480 px tall, leaning toward Neta. On hit it launches the opponent toward Neta.
- Draw the pool on the ground behind both characters. Flip it with him so the spike always leans his way.
- Not decided yet, so use these until Yahushua says otherwise: the pool lasts 300 ticks, only one exists at a time (a new one replaces the old), it does not trigger on an airborne opponent, and it disappears if Neta is hit.
- Known flaw: his raised hand touches the top of the source video in frames 8 to 16, so a few pixels of fingertip are missing.


## 2R: the Daiga ball (added)

On tick 27 (hit frame 12, his far hand lifting) a ball appears at his hand, 120 px in front of and 540 px above his origin. Files are in `2R/fx/`, sizes and timing in the `fx` block of `2R/2R.json`. Every cell is square with the ball at its centre; draw with normal alpha blending, in front of him.

1. **Form** (`fx/form/`, 8 cells, 2 ticks each), then **float** (`fx/float/`, 12 cells, 5 ticks each, loops). The ball rises slowly the whole time, about 2.5 px a tick, for 76 ticks.
2. **Warning** (`fx/warning/`, 5 cells, 2 ticks each): it tightens and its lightning flares. It keeps rising.
3. **Dart** (`fx/dart/`, 8 cells, 2 ticks each, loops): it flies in a straight line at about 30 px a tick toward where the opponent is at the moment it fires. The dart art points right; rotate it to its direction.
4. **Pop** (`fx/pop/`, 15 cells, 27 ticks): plays where the dart hits the opponent, or the ground, or after 60 ticks of flight. The pop is the hit: a circle about 130 px in radius for the first 6 ticks.

Speeds and timings are first guesses. Neta is free to act after his 53-tick animation, well before the ball fires.

## Stance M: shot and spike (added)

`stance_M/fx/shot/` holds one effect of 33 cells (52 ticks) that starts on tick 12, his hit frame. Draw with normal alpha blending in front of him, with the cell's anchor on his origin; the cells are already positioned so the shot leaves his raised hand.

- Cells 1 to 7: a dart flies up-forward from his hand.
- **Hit 1** at 7 ticks after the start, for 4 ticks: the burst, a circle of about 90 px radius centred 461 px in front of and 889 px above his origin.
- Cells 11 to 13: the burst pulls into a knot.
- **Hit 2** from 18 ticks after the start, for 16 ticks: a spike from that point straight down to the ground, about 140 px wide.
- The last cells are the spike breaking up.

Suggested: hit 1 pops the opponent up and holds them, hit 2 slams them down for a ground bounce.


## Crouching normals (added)

`2L`, `2M` and `2H` start and end on the crouch pose, so their `idle_reference.png` is the crouch, not the standing idle. They use the same scale and the same origin rule as everything else. None has a Daiga effect yet. Known flaw: 2H frame 9 (one tick, mid-spin) has a slight smear on his raised hand.


## Jump (added)

Three parts: `jump_start` (4 ticks on the ground), `jump_air`, `jump_land`. In `jump_air` every frame has been moved down so his lowest point sits on the canvas bottom, which is the origin. The game moves the origin along the jump arc; do not add any other vertical offset. The same three parts serve neutral, forward and back jumps. These frames come from a video where he was drawn smaller, so they were enlarged and are a little softer than his other animations.


## Air normals (added)

`jL`, `jM` and `jH` start and end on his airborne pose. Their origin is the lowest point of that starting pose (his feet), the same rule as `jump_air`, so the game places the origin on his position in the air. The canvas extends below the origin, because in some frames his legs reach lower than in the starting pose; read `origin_in_canvas` from each JSON rather than assuming the canvas bottom.

**jH blast:** `jH/fx/` holds 20 cells (33 ticks), normal alpha blending, in front of him. It starts on tick 10 (his hit frame) centred 401 px in front of and 107 px above his origin, at his palm, and stays where it spawned. The ball forms for 3 ticks, then bursts: the hit is a circle of about 210 px radius for 5 ticks from the burst. On the burst, pop Neta up and back for a moment; his body frames 9 onward are the recoil pose. The distance and height of that pop are Yahushua's to tune; the preview uses 140 px back and 90 px up.


## Stance L and stance H effects (added)

Both are one sequence of cells in `<move>/fx/`, normal alpha blending, drawn in front of him, starting on the move's hit-frame tick (18 for both). Place each cell's anchor on his origin with no offset; the cells are already positioned against his hand. Sizes, holds and hitboxes are in each move's JSON `fx` block.

- **Stance L, the pull** (25 cells, 40 ticks): a thin bolt shoots level from his hand, tightens into a knot about 460 px out, then bursts backward toward him. The hit is the backward burst, from 8 ticks after the start for 8 ticks. On hit it drags the opponent in toward Neta. It is his fast poke and combo starter from the stance.
- **Stance H, the ender** (30 cells, 57 ticks): Daiga breaks out of the floor in front of his hand, surges forward as a wave and crashes down. The hit is the crash, from 15 ticks after the start for 8 ticks: it hits low and causes a hard knockdown. Then black bands hold the spot for 24 ticks (the pin); put the knocked-down opponent under them. Slow and unsafe on block; meant to end combos and give him time to set a pool or ball.
- The intended loop: L pulls them in, M pops them up and spikes them down for a bounce, H ends it.


## Super: the Daiga storm (added)

Body: `super/`. Effect: `super/fx/`, four parts, normal alpha blending, drawn in front of both characters with the cell's anchor on his origin. Every cell holds 3 ticks. **The storm images are stored at half size to keep the download small: draw them at 2x** (1881 x 1155 on screen); the anchor in the JSON is given in on-screen pixels. Timing is in the `fx` block of `super/super.json`.

1. **form** (10 cells): from tick 23, as his arms go up, a cloud gathers above and in front of him.
2. **rain_start** (8 cells): from tick 53, just after his palms go down, the rain begins, falling down-forward.
3. **rain_loop** (24 cells, 72-tick loop): repeat for as long as the super lasts.
4. **end** (12 cells): the rain stops and the cloud fades.

While the rain lasts, cycle body frames 25 to 30 (palms held down), then play frames 31 to 36 to return to idle.

Hits: the rain lands along the ground from about 360 to 1680 px in front of his origin. From tick 59, hit every 4 ticks in a ground box over that stretch, about 130 px tall. How long it rains, the damage per hit, and whether Neta can move once the rain has started are Yahushua's to decide; the preview rains for two loops with him held in place.


## Move names (added)

Yahushua's names for Neta's moves. Each move's JSON now has a `move_name` field; use these in the move list, training mode and anywhere a move is shown by name.

| Input | Folder | Name |
|---|---|---|
| 5R (stance) | `stance_enter`, `stance_idle` | Abide |
| Stance L | `stance_L` | Reclaim |
| Stance M | `stance_M` | Verdict |
| Stance H | `stance_H` | Burial |
| 2R | `2R` | Black Sun |
| 214 | `214` | Catalyst |
| 236 | `236` | Gehenna |
| Super | `super` | Forty Days |


## 5S: the Daiga column (added)

`5S/fx/` holds one sequence of 20 cells (33 ticks), normal alpha blending, drawn in front of him, starting on tick 16 (his hit frame). Place the cell's anchor on his origin with no offset; the column is already positioned about 340 px in front of his origin, on the ground.

- Cells 1 and 2: the floor cracks. Cells 3 to 7: the column erupts. Cells 8 to 13: it holds. Cells 14 to 20: it breaks up.
- **Hit:** from 2 ticks after the start, for 8 ticks: a box about 340 px wide and 800 px tall on the column. It launches the opponent straight up, high enough for Neta to jump after them. This is his close-range launcher outside the stance.


## jS: the Daiga ring and spike (added)

`jS` follows the same rules as the other air normals (origin is the lowest point of his starting air pose; read `origin_in_canvas` from the JSON). Its effect is in `jS/fx/` in **two layers that share one cell size and one anchor**; place the anchor on his origin with no offset. Both start on tick 9, when his spin begins. Normal alpha blending.

- `fx/back/` (28 cells, 46 ticks), drawn **behind** him: the far half of the ring for the first 9 cells, then the whole spike.
- `fx/front/` (9 cells, 12 ticks), drawn **in front of** him: the near half of the ring only. Together the two halves make the ring pass around his body.
- **Hit:** from 12 ticks after the start (tick 21, his hit frame) for 10 ticks: a line about 110 px wide from his pointing finger, 340 px in front of and 51 px above his origin, running about 560 px down and forward at 37 degrees. The exact points are in the JSON `fx.hit` block.
- He stays where he is in the air; only the spike reaches out. Whether it knocks the opponent down to the ground or bounces them is Yahushua's call.


## Throw, throw break (added)

**throw_whiff** is the grab. Its hit frame (frame 5, tick 8) is when the hand is out; test the throw there. If it catches the opponent, switch straight to `throw_hit` (its first frame is the same reach pose). If not, let `throw_whiff` play out as the miss.

**throw_hit** (64 ticks). Read the numbers from the JSON:
- `hold_point`: his raised fist, 164 px in front of and 712 px above his origin. From tick 8 pin the opponent's neck there (before that, move them from where they stood to that point over ticks 0-8). They stay pinned until the slam.
- `fx` (`throw_hit/fx/`, 23 cells, 40 ticks, normal alpha): Daiga ribbons wrap the held opponent from tick 4, squeeze into a knot, and burst on tick 21. Place the cell's anchor on the centre of the held opponent's body (`anchor_offset_from_his_origin`). Draw it **in front of the opponent and behind Neta**.
- `hits`: first hit on tick 21 (the burst; the opponent is still held). Second hit on tick 41 (the slam): move the opponent from the hold point down to the ground about 200 px in front of his origin over ticks 36-41, then hard knockdown. Damage split and what happens after the knockdown are Yahushua's call.
- Neither player can act during `throw_hit`; it cannot be broken once it starts.

**throw_break** (39 ticks): both characters play their own break animation when a throw is broken. Neta's hop back is drawn into the frames (about 140 px at its furthest, and he steps back to his starting spot by the end), so only add the game's own push-apart on top if it looks too small. No hit.


## Blocking (added)

Nine folders, three for each kind of block. All share their origin with the matching normal pose (idle, crouch, air).

| Folder | Frames | Ticks | Use |
|---|---|---|---|
| block_enter / crouch_block_enter / air_block_enter | 6 / 6 / 4 | 10 / 11 / 7 | From idle (or crouch, or the air pose) into the guard. Play once when he starts blocking |
| block_loop / crouch_block_loop / air_block_loop | 4 each | 24 each | The held guard. Loop while he keeps blocking and nothing is hitting him |
| block_hit / crouch_block_hit / air_block_hit | 13 / 14 / 10 | 28 / 30 / 23 | A hit lands on the guard: he is knocked into a brace, then pushes back out to the guard |

- On every blocked hit, restart the `_hit` clip from frame 1 (even if one is already playing).
- Each `_hit` JSON has `brace_frame`. If blockstun is longer than the clip, hold on that frame for the extra ticks, then play the rest. If it is shorter, cut the hold frames (the ones around `brace_frame`) first.
- If a hit arrives before `_enter` has finished, skip straight to `_hit`.
- To leave the guard, play `_enter` backwards.
- The backward slide on block is drawn only a little into the frames; the game's own pushback does the rest.
- `air_block_*` follow the air-normal rule: origin is the lowest point of his air pose, and the game moves him.


## Getting hit, on the ground (added)

| Folder | Frames | Ticks | Use |
|---|---|---|---|
| hit_high | 14 | 31 | Standing, hit high: head and chest thrown back, then a stagger back to idle |
| hit_low | 19 | 40 | Standing, hit in the middle: folds forward (his feet leave the ground for a moment), lands bent over, straightens up |
| crouch_hit | 13 | 29 | Crouching: thrown back onto one hand, then pulls forward into the crouch |

- Each JSON has `hold_frame` and `recover_from_frame`. On a hit, play from frame 1 and hold on `hold_frame` for as long as the hit stun lasts; when it ends, play from `recover_from_frame` to the end. If he is hit again during any of it, restart from frame 1.
- Which standing reaction plays is set by the attack that hit him (high or low); default to `hit_high`.
- Origins match idle and crouch. The game's pushback moves him; little is drawn in.
- Still to come: hit in the air, launched and falling, lying on the ground, getting up, ground and wall bounce.


## Air dash and air back dash (added)

| Folder | Frames | Ticks | Parts |
|---|---|---|---|
| air_dash | 21 | 49 | 1-4 wind-up (6 ticks: he coils), 5-11 the dive (20 ticks), 12-21 the brake (arms flung wide, then back to his air pose) |
| air_backdash | 20 | 47 | 1-5 wind-up (10 ticks: arm sweeps across), 6-12 the glide back (21 ticks), 13-20 the return to his air pose |

- Both follow the air-normal rule: origin is the lowest point of his air pose, he is drawn in place, and the game moves him.
- Each JSON has `dash_frames` and `end_from_frame`. Start moving him when the first dash frame shows; if the dash lasts longer than those frames, cycle them; when the movement ends play from `end_from_frame`. Any attack, block or landing can cut the brake short.
- If the wind-up makes the dash feel late, the game may start moving him on frame 1 and Yahushua can decide after trying it.


## Third hit effect: sonic rings (added)

Plays on the opponent when **Neta hits them**. `hitfx/sonic_light/` (11 cells, 17 ticks, 338 px) and `hitfx/sonic_medium/` (11 cells, 17 ticks, 486 px), listed in `hitfx/neta_hitfx_sonic.json`. Thin dark tilted rings that snap outward from the point of contact like a shockwave and break up: one ring for light, two crossed for medium.

- There is no heavy version (Yahushua dropped it). For heavy hits play `sonic_medium` at 1.3x scale.
- Normal alpha blend. Centre of the cell on the point of contact. Flip horizontally with Neta's facing (the rings lean up toward the side he is facing).
- Drawn in front of both characters, layered with his other two hit effects (the dark pulse and the black lightning). Which of the three play on which moves is Yahushua's call; until he says, play the sonic rings on Neta's physical hits (5L, 5M, 5H, 4H, 2L, 2M, 2H, jL, jM) together with the pulse, and keep the lightning for Daiga hits.


## Launched, knocked down, crumple, spin (added)

| Folder | Frames | Ticks | Use |
|---|---|---|---|
| launch | 8 | 20 | Knocked off his feet and rising. Frames 1-4 once, then cycle 5-8 |
| launch_fall | 7 | 18 | Falling upside down. Frames 1-3 once at the top, then cycle 4-7 |
| air_recover | 9 | 18 | Lands on his feet and stands up (when he is not knocked down) |
| knockdown | 11 | 24 | Falls on his back: hits the ground on frame 5, small bounce, settles |
| down_back_loop | 1 | - | Lying on his back |
| getup_back | 13 | 27 | Gets up from his back to idle |
| crumple | 17 | 41 | Hunches over holding his stomach, sinks to his knees, drops face down |
| down_front_loop | 1 | - | Lying face down |
| getup_front | 13 | 26 | Gets up from face down to idle |
| spin_start | 3 | 6 | Knocked into the spin |
| spin_loop | 8 | 16 | One full turn, loops |
| spin_end | 9 | 19 | Stumbles out of the spin to idle |

- Every JSON has a `how_to_use` line; the ones with loops have `loop_frames`.
- **launch and launch_fall are airborne clips**: every frame is moved down so his lowest point sits on the origin, and the game moves the origin along his arc (same rule as `jump_air`). Switch from `launch` to `launch_fall` at the top of the arc.
- Launched then hits the ground: go from `launch_fall` to `knockdown` starting at its frame 5, then `down_back_loop`, then `getup_back`. Launched but allowed to recover: `air_recover`.
- A sweep or a knockdown from standing: `knockdown` from frame 1.
- **crumple**: `hunch_frames`, `knees_frames` and `down_from_frame` are in the JSON. How long he stays hunched, and whether a crumple always ends on the floor, is Yahushua's call; default to playing it through once.
- **spin**: `spin_start`, then loop `spin_loop` for the length of the spin state while the game slides him backward, then `spin_end` (or `knockdown` if the move says he falls). His feet are drawn just off the ground in the loop.
- Being hit while lying down or mid-get-up is not drawn; reuse `knockdown` frames 6-9 (the bounce) if the game allows it.
- Still not made: the caught and held poses for being thrown, and the wall bounce.


## Parry (added)

| Folder | Frames | Ticks | Use |
|---|---|---|---|
| parry | 19 | 39 | The attempt: he pivots side-on and holds one open palm out toward the opponent, looking back over his shoulder. Guard is out on frame 4 (tick 4). Frames 12-19 are the return to idle after a miss |
| parry_success | 17 | 37 | An attack was parried: he shoves the palm further out, coat snapping, holds, then turns back to idle |

- Both JSONs have a `how_to_use` line. The parry window (which ticks of the held guard count) and what a successful parry gives him are game rules, not set here.
- On success, play the universal `parry` effect (in `Universal_FX.zip`) at the point of contact; his palm is about 250 px in front of and 590 px above his origin in the guard pose.
- Standing only. There is no crouching or air parry drawn yet.


## Fourth hit effect: the jagged burst (added)

`hitfx/burst/` (12 cells, 1 tick each, 12 ticks in all; each cell 1190 x 668), listed in `hitfx/neta_hitfx_burst.json`. A big, ragged black-purple tear that lashes out in four rough diagonal directions, changes shape every tick, then shatters into shards. It is meant to be over almost at once.

- Plays on the opponent when **Neta lands one of his biggest hits**. Which hits is Yahushua's call; until he says, use it for counter hits with heavy attacks, Burial (stance H), the throw's slam, and the last hit of Forty Days. Do not play it on ordinary hits.
- Normal alpha blend. Centre of the cell on the point of contact, in front of both characters, at scale 1 (about two thirds of the screen wide). It may run off the edge of the screen; that is fine.
- Do not flip it with facing.
- It can play together with the dark pulse; skip the sonic rings and lightning on the same hit so the three do not pile up.


## Rite cashout: the Daiga dome (added)

`rite_cashout` is Neta's Rite cashout, used as a reversal. Name not decided. 52 ticks: coil ticks 0-10, arms thrown wide on tick 11 (frame 7), held to tick 33, back to idle by 52.

Effect in `rite_cashout/fx/`, two layers sharing one cell size (1742 x 938) and one anchor (his origin; no offset). Normal alpha blend. It is symmetrical, so it does not need flipping.

- `fx/gather/` (8 cells, 10 ticks), drawn **behind** him, starts tick 1: Daiga runs in along the ground from both sides, climbs up and balls up at his middle.
- `fx/dome/` (14 cells, 28 ticks), drawn **in front of** him, starts tick 11: the ball bursts into a spiked half-circle dome standing on the ground around him, holds, then breaks up from the top.
- **Hit:** from tick 13 for 8 ticks, a half circle on the ground centred on him, about 620 px to each side and 760 px high (`fx.hit` in the JSON). It hits on both sides and above him.
- Whether he is invincible during the coil, what the hit does (blow away or launch), and what it costs are Yahushua's calls. Until he says: invincible from tick 0 until the dome appears, blows the opponent away, and very punishable if blocked (he is stuck until tick 52).
