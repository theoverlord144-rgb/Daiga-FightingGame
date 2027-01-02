# Under Night In-Birth II Sys:Celes: what makes it feel the way it does

A frame-by-frame study of one match video, written for a designer. No code, no jargon without a one-line explanation.

## Read this first: how good the source is

- **The video**: a run of single-round matches by one Kaguya player (the woman with two pistols) against ten different opponents. 854 x 480, YouTube-compressed, 639 seconds.
- **The video is 29.97 frames a second; the game runs at 60.** Every video frame is two game frames. So every count below is written as **"N video frames ≈ 2N game frames (±2)"**. A 3-frame difference between two moves cannot be seen in this source.
- **Blended frames**: I looked for ghosted double images in every every-frame strip. I saw none: sprites are crisp, so the video simply drops every other game frame. That means a one-game-frame flash can be missing entirely.
- **Small things are blurred**: damage numbers under about 1,000 are hard to read, the small HUD words are only readable in full-size frames, and effect edges are soft.
- **I cannot see the buttons.** The game's attack strengths are A (light), B (medium), C (heavy). I can tell a small hit from a big one by its look, but I cannot say for sure which button was pressed, so strengths below are called "small / medium / big" unless it is obvious.
- **Tags**: **measured** = counted on frames; **estimated** = read off a small picture or rough pixels; **inferred** = reasoned, not seen.
- **Units**: "screen width" (sw), "screen height" (sh), and "heights" = one standing Kaguya (she is 0.51 of the screen's height).

The ten matches in the video are each **one round** ("FINAL CLAUSE" mode), starting around 0:06, 0:48, 1:40, 2:30, 3:10, 4:00, 4:50, 5:50, 6:30 / 7:19, and later. I studied three of them closely (0:06, 0:48, 7:19) and dipped into four others.

---

## 1. Speed

| What | Video time | Figure | Tag |
| --- | --- | --- | --- |
| Standing height, Kaguya | 0:06.5, 0:12-0:14, 7:31 (5 frames) | 0.51 sh (245 of 480 px), the same in every frame | measured |
| Standing height, opponents | 0:06.5 (Nanase), 7:31 (Eltnum) | 0.44 - 0.45 sh | measured |
| Round-start distance | 0:06.5 | 0.50 sw between the fighters' feet = 1.75 heights | measured on one full-size frame; two other matches look the same (estimated) |
| Feet line | 0:06.5 | 0.895 of the way down the screen | measured |
| Forward dash / run | 0:06.8 | 0.28 sw in 9 video frames ≈ 18 game frames (±2): about **0.9 sw a second, 3.3 heights a second** | estimated (one instance, camera drift corrected by eye) |
| Dash start to its attack landing | 0:06.8 - 0:07.2 | 12 video frames ≈ 24 game frames | measured |
| Normal forward jump | 1:03.9 | in the air 21 video frames ≈ 42 game frames (0.70 s); feet peak about 0.85 heights up; covers about 0.54 sw ≈ 1.9 heights (crosses over the opponent) | air time measured; height and length estimated (camera moved) |
| Short forward hop (most likely the "Assault", this game's quick low air approach) | 1:05.9 | in the air 15 video frames ≈ 30 game frames, of which about 4 video frames are a block freeze; feet peak about 0.5 heights; covers about 0.19 sw ≈ 0.65 heights; take-off to its attack touching: 6 video frames ≈ 12 game frames | air time measured; size estimated |
| Round start to first contact | 0:06.4 → 0:07.2 | 22 video frames ≈ 44 game frames (0.73 s) | measured |
| Same, two other matches | 0:48, 7:19 | about 1 to 1.5 s | estimated from 1-second pictures |
| Walk speed | | not measured: in the stretches I examined nobody plainly walks; they dash, hop and slide | skipped |

The fighters start **half a screen apart and are touching within three quarters of a second**. The hop is the telling number: it is low (half a body), short (two thirds of a body) and its attack arrives 12 game frames after take-off.

Strip: [01-round-start-distance.jpg](strips/under-night/01-round-start-distance.jpg): the round-start frame at full size; [02-divide-banner-to-first-hit.jpg](strips/under-night/02-divide-banner-to-first-hit.jpg): the DIVIDE! banner, the dash and the first hit, every second video frame.

## 2. Frame data you can see

All ±2 game frames, and only what the pictures show.

| What | Video time | Count | Tag |
| --- | --- | --- | --- |
| Pistol shot inside a string: first wind-up drawing to muzzle flash | 0:57.1 | 5 video frames ≈ 10 game frames | measured |
| Same shot after a hit: end of the hit freeze to the next hit | 0:07.3 | 4 video frames ≈ 8 game frames | measured |
| Time from one hit to the next in a ground chain, on hit | 0:07.1 | 9 and 11 video frames ≈ 18 - 22 game frames (this includes the hit freeze) | measured, 2 gaps |
| Same, on block | 0:57.0 - 0:58.1 | 10, 11 and 13 video frames ≈ 20 - 26 game frames | measured, 3 gaps |
| Same, in an air juggle | 1:46.7 | 13, 13 and 14 video frames ≈ 26 - 28 game frames | measured, 3 gaps |
| Recovery of a low attack until she next acts | 1:05.5 | at least 11 video frames ≈ 22 game frames | estimated (start of recovery not in the strip) |
| Sweep: from its hit to standing again | 0:07.8 | about 8 video frames ≈ 16 game frames | estimated |
| Rapid-fire EX laser | 1:14.3 | a new hit on every video frame: one hit per ≈ 2 game frames | measured (hit counter 10 → 15 over 6 frames) |

"Chain" here means cancelling one normal into another. This game lets you chain in any order (its "passive link" rule). What the video shows is that the chain is **slow and deliberate**: about 2.5 to 3 hits a second on the ground and about 2.2 a second in the air, because every hit carries a long freeze (next section). I could not confirm the any-order rule from pictures alone (inferred from the game's known rules).

## 3. Hit-stop (both fighters hold still when a hit lands)

| Hit | Video time | Freeze | Tag |
| --- | --- | --- | --- |
| Dash slash (medium-looking) | 0:07.13 | 4 - 5 video frames ≈ 8 - 10 game frames | measured |
| Pistol shot, ground | 0:07.43 | 2 - 3 video frames ≈ 4 - 6 game frames | measured |
| Pistol shot, in an air juggle | 1:47.6 | 4 video frames ≈ 8 game frames | measured |
| Sweep | 0:07.80, 0:25.17 | 3 video frames ≈ 6 game frames, both times | measured |
| Big air normals in a juggle | 1:46.77, 1:47.17, 1:48.03 | 5 - 6 video frames ≈ 10 - 12 game frames, all three | measured |
| **Counter hit** (hitting them out of their own attack) | 0:24.83 | **8 video frames ≈ 16 game frames** | measured, one instance |
| Normal block, low slash | 0:56.97 | 3 video frames ≈ 6 game frames | measured |
| Normal block, air attack | 1:06.1 | 4 - 5 video frames ≈ 8 - 10 game frames | measured |
| **Shield** (the defender's stronger, deliberate guard) | 0:15.37 | 7 - 8 video frames ≈ 14 - 16 game frames | estimated (effects cover the bodies) |
| Shield, second instance | 1:04.8 | at least 4 - 5 video frames | estimated |
| EX move start (the flash before a meter move) | 0:25.33, 1:13.30 | 7 - 10 video frames ≈ 14 - 20 game frames, with the screen dark | measured |
| EX laser's own rapid hits | 1:14.3 | no freeze visible | measured |

- **Attacker and defender freeze for the same time** as far as this source can show (measured; a 1-2 game frame difference would be invisible).
- **No screen shake** on any hit I examined. In the counter-hit strip a stage lamp behind the fighters sits on the same pixels through all 8 frozen frames (measured, one instance; not seen elsewhere either).
- The freeze grows clearly with the size of the hit: about 4-6 game frames for shots and sweeps, 8-12 for big normals, 16 for a counter.
- During the freeze the **effects keep playing**: the spark runs its whole life while the bodies stand still. The freeze is there to let you read the spark.

Strips: [03-first-combo-hitstop-and-sparks.jpg](strips/under-night/03-first-combo-hitstop-and-sparks.jpg): the first three hits of the video, every video frame; [07-air-combo-hits-every-frame.jpg](strips/under-night/07-air-combo-hits-every-frame.jpg): four juggle hits, every video frame.

## 4. Hit effects

Sizes are against one standing Kaguya. All estimated from zoomed frames unless said.

| Effect | Size | Length | Look |
| --- | --- | --- | --- |
| Small / medium hit | about 0.35 - 0.4 heights | 4 video frames ≈ 8 game frames | a yellow spiky star with a white centre, on the contact point |
| Big hit | 0.8 - 1.0 heights | about 6 video frames ≈ 12 game frames | frame 1-2 white-yellow core; then an orange jagged ring; then thin **red** jagged scraps that hang for 2-3 more frames. Often a second blue layer (streaks, a blue core) under it |
| Pistol muzzle burst | about 1.0 height tall | 2 video frames bright, then 4-5 frames of dark blue residue | white-cyan jagged burst at the gun; a yellow star at the target one frame later; a thin cyan or magenta line between them |
| **Counter hit** | burst about 1.3 heights, plus a thin red ring about 1.5 heights | burst 3 video frames, defender coloured for 4 more | **all red**: a red spiky burst replaces the yellow one, a red ring expands behind it, and the defender's whole body is drawn flat red-pink for about 4 video frames. A red "COUNTER!" plate appears under the combo counter |
| Attack smear | as long as the limb's sweep, up to 1 height | 1 video frame solid, fading over 3-4 | a solid **cyan-white crescent** along the blade, gun or leg's path, turning dark blue as it fades |
| Normal block | an oval disc about 0.7 heights tall | about 5 video frames | a **cyan-blue swirling disc** standing in front of the defender; the defender's body is tinted blue for 4-5 video frames after |
| Shield | disc about 0.5 heights, arcs and lightning reaching over 1 height | 7-8 video frames | frame 1 a white flash with lines shooting outward; then a bright cyan disc, blue arcs and small lightning; **the background dims** for the length of the freeze; the word SHIELD appears at the defender's screen edge |
| Recovery / escape | a bubble growing from 0.5 to about 1.2 heights over 5 video frames | about 7 video frames | a white flash, then a **green bubble**, with the recovering fighter drawn in flat green; the word RECOVER at their screen edge |
| Dust | 0.3 - 0.5 heights | 6-10 video frames | white spiky dust at the feet on dashes, slides and landings; grey puffs on take-off and knockdown |

What matters here:

- **One colour per meaning.** Yellow-orange = a hit. Red = a counter hit. Cyan-blue = guarded. Green = escaped. Cyan crescents = "this is the attack's path". You can tell what happened from colour alone, even at 480p.
- **The body changes colour too.** The fighter who was hit is tinted orange-red while frozen; a blocker is tinted blue; a recovering fighter is flat green. It is the body tint, as much as the spark, that sells the hit.
- **Layers**: bright core on top, a coloured jagged ring, dark lingering scraps; plus the attacker's own smear. Sparks are flat, hard-edged cartoon shapes, not soft glows.

Strips: [04-counter-hit-then-ex-flash.jpg](strips/under-night/04-counter-hit-then-ex-flash.jpg): a counter hit, a sweep, then the EX flash, every video frame; [05-blocked-string-guard-effect.jpg](strips/under-night/05-blocked-string-guard-effect.jpg): four blocked hits; [06-green-escape-bubble-and-shield.jpg](strips/under-night/06-green-escape-bubble-and-shield.jpg): the green bubble followed by a shield.

## 5. Combo philosophy

The life total is not printed. From one combo whose damage number and life bar I could both read (1,648 damage moved the bar about 16%), **a full bar is about 10,000** (estimated). Shares below use that.

**Combo A, short and meterless** (0:12.0 - 0:13.5, against Nanase). Measured from full-size frames.
1. A low slide hits (490).
2. Two quick hits as she stands (746 at 3 hits).
3. A rising hit launches (1,192 at 4).
4. A pistol shot from the ground picks them out of the air (1,648 at 5).
- 5 hits, about 1.5 s, 1,648 damage ≈ **16% of the bar**. Three hits on the ground, two on an airborne opponent while she stays grounded.
- Ends with the opponent thrown most of a screen away (0.75 sw apart) and recovering in the air. Back to neutral at long range, which suits a pistol character.

**Combo B, counter hit into EX** (0:24.9 - 0:28.9, against Nanase). Hit count measured; moves estimated from a 7.5-pictures-a-second strip.
1. A crouching attack lands as a **COUNTER** (16 game frames of freeze, red burst).
2. Sweep (2 hits, 680 damage).
3. **EX move**: screen goes dark for about a third of a second, then magenta lasers (hits 3-8).
4. Jump, a string of air normals and shots (hits 9-17).
5. A last air hit knocks them down near the corner (18).
- 18 hits in 4.0 s. The bar went from 27% to 5%: **22% of the bar** (measured on the bar). About 1.6 s on the ground, 2.4 s in the air.
- Meter: the EXS number went 114 → 51: one EX move (100 of a 200 maximum) spent, about 37 earned back during the combo (measured from the HUD numbers).
- Ends with the opponent flipping out in green right beside her: she keeps close pressure, and the round ended two seconds later.

**Combo C, the biggest one seen** (1:11.0 - 1:15.7, against Chaos). Damage numbers measured from the readout.
1. A long-range shot (450).
2. Dash in, two ground hits (963, then 1,316).
3. A launcher (1,511), a rising hit (1,690), an air hit (1,853).
4. Air shots (1,906, 1,967), then an **EX move in the air** with a portrait cut-in (2,172 at 9 hits).
5. She lands first and fires a rapid laser into the falling opponent: six hits in six video frames (2,558 at 15).
6. More laser (2,865 at 21), two last air hits (2,947, 3,051).
- **23 hits in 4.7 s, 3,051 damage ≈ 30% of the bar.** About a third of it on the ground, two thirds in the air.
- Meter: 135 → 60 (one EX move).
- The background stays dim from the launcher to the end, and the camera rises with the juggle until the floor leaves the screen.
- Ends with both close together; one second later she lands another COUNTER.

**Combo D, all air, no meter** (about 1:46 - 1:50). 18 hits, 2,501 damage ≈ 25% (share inferred). The part I examined (hits 4 to 18) took 3.6 s and was almost entirely an air juggle: big air normal, land, shot, jump, big air normal, repeated, finishing with a laser burst high above the floor.

**The opponent's combo** (2:38.7 - 2:40): 4 hits, 1,375, tagged PUNISH, ended when Kaguya recovered in the air.

The pattern:

- **A normal combo is 15 to 30% of the bar and takes 4 to 5 seconds.** Nothing in this video came near half a bar. A round takes four to six of them.
- **Damage per hit falls steeply.** In Combo C the first 5 hits do 1,690; the last 14 do 1,361.
- **One EX move per combo** is the usual spend, and the combo earns about a third of it back.
- **Two thirds of combo time is in the air**, with the attacker repeatedly landing and jumping again.
- **Combos end in a recover, not a long knockdown.** The opponent flips out in green and the fight is on again at once.
- I did not see a clear **Chain Shift** (this game's blue time-stop cancel that turns the GRD gauge into meter), so I cannot describe it (skipped).

Strip: [08-23-hit-combo-overview.jpg](strips/under-night/08-23-hit-combo-overview.jpg): Combo C at 7.5 pictures a second.

## 6. Flow

| What | Where | Figure | Tag |
| --- | --- | --- | --- |
| Round length | match at 0:06 | 24.5 s (timer 99 → 76) | measured (±1 s) |
| Round length | match at 0:48 | about 40 s (timer 98 → 60) | measured (±1 s) |
| Round length | match at 7:19 | about 24 s | measured (±1 s) |
| The timer | 0:49 - 1:28 | one count ≈ one second | measured |
| Share of a round spent in combos | 0:06 match | about 65% | estimated from 1-second pictures |
| Share of a round spent in combos | 0:48 match | about 40%, with about 10% knockdown / recovery and 50% neutral and blocked pressure | estimated |
| Length of stretches with no hit | 0:55 - 1:01, 1:02 - 1:08, 7:28 - 7:32 | 4 to 6 s each | estimated |

**On "long footsies with long-reaching normals"**: this video does not show that. The fighters are close most of the time (0.2 to 0.4 sw apart). The no-hit stretches are **blocked pressure**: one fighter strings attacks, the other blocks and shields, and it goes on for 5 or 6 seconds before something gets through or someone hops out. This is one aggressive Kaguya player beating ten opponents in short rounds, so it is not a fair sample of the game's neutral; take it as "what the game looks like when one side is winning".

## 7. Smoothness

| What | Video time | Figure | Tag |
| --- | --- | --- | --- |
| Win pose | 0:33.5 | about 12 drawings in 26 video frames: a new drawing every 2 video frames ≈ 4 game frames, then one pose held for over 2 s | measured |
| Attack wind-up (pistol shot) | 0:57.1 | 4 different drawings in 5 video frames: a new drawing every 1-2 video frames ≈ 2 - 4 game frames | measured |
| Dash | 0:06.8 | about 3 drawings in 9 video frames: one low leaning pose held, with the dust doing the moving | estimated |
| Fight idle | 0:04 - 0:05.7 | the body barely moves; hair and coat sway, changing about every 4 - 6 video frames ≈ 8 - 12 game frames | estimated |
| Smears | many | a solid cyan-white crescent for 1 video frame, fading over 3-4 | measured |
| Afterimages | | none seen on dashes, jumps or hops | measured (not seen) |

The sprites are high-resolution hand drawings with a **limited** number of poses. The impression of smoothness comes from short holds inside attacks (2-4 game frames a drawing), the crescent smears, and hair and cloth that keep moving. Standing still is nearly a still picture.

## 8. Camera

| What | Figure | Tag |
| --- | --- | --- |
| Zoom | **none**: Kaguya is 0.51 sh tall at 0.5 sw apart, at 0.75 sw apart and right next to the opponent | measured on 5 full-size frames in two matches |
| Widest gap seen | 0.75 sw (0:14) | measured |
| Sideways | follows the pair smoothly; during a jump over the opponent it slid about 0.2 sw | estimated |
| Up | stays on the floor for ordinary jumps and low juggles; on a high juggle it rises until the floor is off the screen (1:13, 1:50) | measured (seen twice) |
| Push-in on hits, supers or the KO | none seen | measured (not seen) |
| Shake | none seen | measured (not seen) |

The camera is a fixed-size window that slides. All the emphasis is done with freezes, colour and darkening, never by moving or zooming the view.

## 9. Screen and stage

| What | Figure | Tag |
| --- | --- | --- |
| Floor | the ground starts about 0.62 of the way down; the fighters' feet are at 0.895; so roughly the bottom 38% of the screen is floor | estimated |
| Background brightness | the play area averages 69 on a 0-255 scale (27%) in the 0:06 match; it stays between 46 and 105 | measured by program |
| Fighters against it | pale skin, white highlights and saturated reds and blues: the fighters are clearly the brightest solid things on screen | estimated |
| A hit spark's effect on the whole screen | +20 to +28 brightness for 2 video frames | measured by program |
| Darkening for an EX move | the play area drops to about 50 (a quarter to a third darker) for about 14 video frames ≈ 28 game frames, and stays dimmer while the move plays | measured by program and on the strip |
| Darkening on a shield | a short dim for the length of the shield freeze | measured (seen twice) |
| Stage width | not readable from this video | skipped |

Every stage in the video is a **dark, saturated night scene** (purple trees, red city, blue moon, green graveyard). Dark backgrounds are what let the flat bright sparks and the cyan smears read so clearly.

## 10. Interface feedback

| Element | What it does | Figure | Tag |
| --- | --- | --- | --- |
| Life bars | top, meeting at the timer. Cyan when full, yellow once damaged, orange when low. Fresh damage shows as a **red section** at the draining end that shrinks afterwards | colours measured; the trail's drain time not measured |
| Fighters over the HUD | a launched fighter is drawn **in front of** the life bar | measured (1:15.9) |
| Combo counter | on the attacker's side, upper third of the screen: a big thin number about 0.10 - 0.12 sh tall, a blue logo and "HIT", and under it the running damage, e.g. "1648 DAMAGE" in small type | measured on full-size frames |
| COUNTER! / PUNISH | a small plate under the damage number: red for COUNTER!, grey for PUNISH. Stays for the whole combo (over 1 s) | measured |
| SHIELD / RECOVER | small letter-spaced white words with an underline at that fighter's screen edge, about half-way down; about 0.025 sh tall; they stay for seconds, stacking like a log | measured (7:29.5) |
| GRD gauge | bottom centre: a ring marked GRD with six diamond blocks on each side that fill toward each player (pink for Player 1, blue for Player 2); the ring is a timer. It is a tug-of-war: blocks are won by advancing and shielding, and whoever has more when the ring completes gets a power-up | look measured; the rule inferred from the game's known rules |
| Power-up tint | Kaguya's whole body is tinted teal-blue through the 0:24 combo | measured; that this is the GRD power-up ("Vorpal") is inferred |
| EXS meter | bottom corners: a bar with a number such as "114.16"; maximum 200; an EX move costs 100 | measured |
| Round start | "Recurring VOID Effect" lettering about 1 s; a dark "FINAL CLAUSE" panel between the fighters about 1.7 s; then **DIVIDE!** in slanted cyan letters that build up letter by letter: 19 video frames ≈ 0.63 s; fighters are free 1 video frame after it leaves | measured |
| Round end | **BREAK DOWN** in slanted red letters on a dark band across the middle 45% of the screen: builds in about 6 video frames, stays 54 video frames ≈ 1.8 s | measured |
| KO freeze / slow-down | no hard freeze. The loser crumples slowly under the banner (it looks slowed, but I could not prove it), and **the winner can still move and hit**: the counter went to 2 hits under the banner | banner and extra hit measured; slow-down estimated |
| After the KO | winner's name plate about 3.5 s after the last hit; cut away about 6 s after it | estimated |
| EX move | a white flash frame, a cyan ring burst round the attacker, the screen dark, both fighters frozen 7-10 video frames; then a **portrait cut-in** slides in at the bottom corner on the attacker's side and stays about 17 video frames ≈ 0.55 s **while the fight has already resumed** | measured |
| Versus card | two portraits split by a red slash, about 2-3 s (7:12 - 7:15) | estimated |

Strips: [09-ex-flash-and-cut-in.jpg](strips/under-night/09-ex-flash-and-cut-in.jpg): the EX flash, the cut-in and the rapid laser, every video frame; [10-break-down-round-end.jpg](strips/under-night/10-break-down-round-end.jpg): the last hit and the BREAK DOWN banner.

## 11. Sound

**Mostly skipped.** The audio has music mixed over everything, so single hits cannot be separated from it. The one thing I could do soundly was measure loudness per video frame from 0:22 to 0:36:

- At the counter hit (0:24.9) loudness jumps from about 18 to 45 on my scale (roughly two and a half times, about +8 dB) and stays raised for about a second as the combo starts (measured).
- There is no clear drop in the music for the EX flash or the KO (measured: nothing stands out). There is a short quiet dip near the end of the BREAK DOWN banner (0:32.1).

I cannot say anything about the character of the hit sounds, their layers or their pitch from this.

## 12. Other things that stand out

- **Colour carries the rules.** Hit, counter, guard, shield, escape and "has the power-up" each own a colour, on the spark *and* on the body.
- **Words as a log, not as shouts.** SHIELD, RECOVER, COUNTER!, PUNISH are small and quiet and stay a long time. The big slanted lettering is kept for round start and round end only.
- **The fight never fully stops.** The EX cut-in plays over live action, the KO banner plays over live action, and there is no super that takes the controls away for seconds (none seen in this video).
- **Meter numbers are shown as numbers** ("114.16"), which fits a game where you are expected to budget.

---

## What was skipped and why

| Skipped | Why |
| --- | --- |
| Walk speed | nobody plainly walks in the stretches examined |
| Exact A / B / C strengths | inputs are not visible |
| Differences under 2 game frames, and attacker-vs-defender freeze differences | 30 frames-a-second source |
| Chain Shift (the blue time-stop cancel) and Veil Off | not clearly seen in the parts examined |
| A full super ("Infinite Worth") | none identified; the dark cut-in moves I saw cost 100 meter, which is an EX move |
| Stage width | no frame shows both walls or a readable scroll |
| Life bar's red trail timing | bar too small and often covered by fighters |
| Sound beyond loudness | music mixed over the effects |
| Seven of the ten matches | studied only through overview pictures; the numbers come from the matches at 0:06, 0:48, 1:40 and 7:19 |
| Long-range footsies | this video is one player winning quickly; it does not show the patient mid-range game the series is known for |

---

## What makes it feel this way: the biggest causes

1. **Long hit freezes that scale with the hit**: 4-6 game frames for a shot, 8-12 for a big normal, about 16 for a counter, with the spark playing through the freeze. Every hit is a readable beat, and chains run at only 2 to 3 hits a second.
2. **A fixed camera with no zoom, push-in or shake.** The picture is calm; all emphasis comes from freezes, colour and darkening. It reads as precise rather than explosive.
3. **A strict colour language** on sparks and on bodies: yellow-orange hit, red counter, cyan guard, green escape, cyan attack crescents, against dark night stages.
4. **Close starts and fast approach tools**: half a screen apart at the start, a dash at about 0.9 screens a second, a hop whose attack arrives in 12 game frames. First contact comes in under a second.
5. **Medium-sized, mostly airborne combos**: 15-30% of the bar in 4-5 seconds, two thirds of it in the air, one EX move each, and ending in an escape rather than a long knockdown, so pressure restarts at once.
6. **Guarding is loud.** Blocks throw a big cyan disc and tint the defender; a shield flashes white, dims the screen and freezes for about 14-16 game frames. Defending well feels like an event, which is what the GRD tug-of-war rewards.
7. **The action is never taken away.** EX cut-ins and the round-end banner play over a fight that is still running.
8. **Few drawings, sharp timing.** Attacks change drawing every 2-4 game frames with one-frame cyan smears; standing still is nearly a still picture. The crispness comes from timing and effects, not from many in-betweens.
