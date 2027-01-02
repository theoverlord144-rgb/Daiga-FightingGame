# BlazBlue Central Fiction: what makes it feel the way it does

A frame-by-frame study of three match videos, written for design use. Research only: nothing in the engine or game data was changed.

## Read this first: the sources and how far to trust the numbers

| Key | Match | Picture | Length | What it is good for |
| --- | --- | --- | --- | --- |
| `haku` | Hakumen vs Es | 1280x720, 60 pictures a second | 35 min | Every frame count in this report that says "60 fps". One video frame = one game frame. |
| `ragna` | Ragna vs Naoto | 854x480, 30 pictures a second | 28 min | Combo routes and flow. One video frame = two game frames, so every count is good to plus or minus 2 game frames. |
| `tager` | Tager vs Hazama | 854x480, 30 pictures a second | 9 min | Grappler against a fast character. Same plus or minus 2. |

All three are YouTube-compressed captures. Fine detail (small sparks, thin lines, text under 10 px) is smeared, and the 60 fps capture drops or doubles a frame now and then in the busiest scenes (seen at 147.5 to 148.2 s during a super).

Every figure carries one of three tags:

- **measured**: counted on single frames, or read off the screen (for example the damage number the game prints).
- **estimated**: read by eye from positions or from frames taken several apart; the right size, not the exact number.
- **inferred**: worked out from other things seen, not seen directly.

Words used:

- **Frame**: one sixtieth of a second, the game's tick.
- **Hit-stop**: the moment both fighters freeze when a hit lands.
- **Hit-stun**: how long the fighter who was hit cannot act.
- **Startup / active / recovery**: the wind-up before a move can hit, the frames it can hit, and the frames after before the player can act again.
- **Barrier**: BlazBlue's stronger guard (the green disc), which pushes the attacker further away and uses a gauge.
- **Overdrive**: a once-in-a-while powered-up state the player switches on; the stage goes dark while it lasts.
- **Distortion**: BlazBlue's name for a super move.
- **Rapid Cancel**: spending meter to cut a move short and act again at once.
- **Tech**: the fighter who was hit recovering in the air or off the floor (a white flash).

Distances are given as a share of the screen's width and, where it helps, in standing character heights.

---

## 1. Speed

| What | Video, time | Figure | Tag |
| --- | --- | --- | --- |
| Distance between the fighters at round start | haku 4.9 s; tager 77 s | about 0.37 of the screen's width between body centres (about 1.4 to 1.7 character heights) | estimated, 2 instances |
| Time from the ACTION banner clearing to first contact | haku 4.93 s; tager about 77.3 s; haku 82 s | 10 frames (0.17 s); about 0.5 to 0.8 s; about 1.5 to 2 s | measured / estimated / estimated |
| Hakumen's jump | haku 41.4 s | about 40 frames in the air (plus or minus 4), top at about frame 22 to 26, feet rise about 0.85 of his own height, travels about 0.22 of the screen | estimated, 1 instance |
| Hakumen's step | haku 41.9 s | about 0.17 of the screen in about 12 frames, with a white ring flash | estimated, 1 instance |
| Es's dash from standing | haku 4.95 s | moving on the first frame it is visible, a dust puff on the second, about 0.06 of the screen in the first 4 frames | measured (1 instance), distance estimated |
| Hazama's back jump | tager 14.5 s | reaches about half the screen's height in about 10 game frames (plus or minus 2) | estimated |
| Hazama's chain | tager 14.7 s | crosses about 0.75 of the screen in about 16 game frames: about 2.8 screen widths a second | estimated |
| Tager's jump | tager 13 to 16 s | low, 38 game frames or more in the air; he barely leaves his spot in the first second of the round | estimated |
| Ragna chasing a launched opponent | ragna 36.1 s | about half a screen in about 16 game frames (the camera is scrolling with him, so this is loose) | estimated, low confidence |

**Not measured cleanly: walk speed, run speed, air dash length.** The camera scrolls with the fighters whenever they move apart or together, and the stage floor has no fixed marks that survive the compression, so a fighter's speed over the ground could not be separated from the camera's. See "What was skipped".

What can be said: dashes have no visible wind-up (the fighter is already moving on the first frame), while jumps are floaty by comparison (about two thirds of a second in the air for Hakumen). The game is fast along the ground and deliberate in the air.

---

## 2. Visible frame data

Only what could be counted from pictures; this is not the game's official data.

| Move | Video, time | Count | Tag |
| --- | --- | --- | --- |
| Hakumen's long standing punch at round start | haku 5.0 s | 4 frames from his first visible change of pose to the frame it touches Es's barrier (so it connects on about the 5th) | measured, 1 instance |
| Hakumen's mid kick into low sword sweep | haku 94.67 s, 103.73 s | the sweep lands 12 to 13 frames after the kick's freeze ends | measured, 2 instances |
| Es's sword chain on the ground | haku 19.0 to 19.3 s | a new hit every 18 to 20 frames, of which about 11 are freeze | measured, 2 gaps |
| Naoto's four-kick chain (low kick, high kick, side kick, sweep) | ragna 21.6 to 23.0 s | a new hit every 18, 24, 22 game frames (plus or minus 2) | measured at 30 fps |
| Tager's gold-flash armoured move that Hazama escapes | tager 82.5 s | he glows for about 32 game frames, then is stuck for about 44 more while Hazama is already free | estimated |

The pattern behind these: inside a chain the next attack's wind-up is almost all hidden inside the previous hit's freeze and the victim's reaction. The attacker looks as if he flows from one pose straight into the next.

---

## 3. Hit-stop

Counted on the 60 fps video by looking at every frame. Both fighters freeze for the same length as far as could be seen.

| Hit | Video, time | Freeze | Tag |
| --- | --- | --- | --- |
| Hakumen mid kick | haku 94.67 s, 103.73 s | 10 frames, both times | measured |
| Hakumen low sword sweep | haku 94.88 s, 103.93 s | 8 to 9 frames | measured |
| Es air slash (hit 3 of her combo) | haku 15.97 s | 11 frames | measured |
| Es ground slashes (hits 9 and 10) | haku 19.0 to 19.3 s | about 11 frames each | measured |
| Es crest explosions (her character mechanic) | haku 16.3 to 17.2 s | about 15, 15 and 10 frames | measured, plus or minus 1 to 2 |
| Counter hit, light or medium air attack | haku 15.32 s | 9 to 10 frames | measured |
| Tager heavy air attack, counter hit | tager 19.27 s | about 12 game frames (plus or minus 2) | measured at 30 fps |
| Naoto's kicks | ragna 21.7 to 23 s | pose held about 5 to 6 video frames, of which about 8 to 10 game frames are freeze | estimated |
| Barrier block of Hakumen's punch | haku 5.08 s | arm held about 10 frames (some of that is the move's own active frames; the block freeze itself is about 9 to 10) | estimated |

Things that matter more than the raw counts:

- **The freezes are long.** A medium hit stops the game for a sixth of a second. In Es's ground chain more than half of all combo time is freeze (11 of every 18 to 20 frames).
- **Nothing shakes.** On a tight crop of the victim through a 10-frame freeze (haku 94.67 s) the drawing does not vibrate, and the background does not move on medium hits (haku 103.7 s, tager 19.27 s). Three instances, none with shake. The weight comes from the freeze and the effect, not from a shaking screen. (tag: measured, none seen)
- **A counter hit paints the victim solid red** for the whole freeze, fading over the last frame or two, and the word "Counter" appears under the combo counter. On the 480p video the same thing reads as flat magenta.
- **A light attack alone was not isolated.** Every clean example found was a medium or heavy hit, or the first hit of a chain that froze about as long as the ones after it.

See strips 02, 03 and 04.

---

## 4. Hit effects

Sizes are in character heights. All are drawn in front of both fighters.

| Effect | Where seen | Size and life | Tag |
| --- | --- | --- | --- |
| Hakumen's hit spark: orange-yellow spiky burst with streaks spraying away from the attacker, plus a thin ring that widens on frames 4 to 7 | haku 94.67 s, 103.73 s | grows for about 10 frames (the whole freeze) to about 1 to 1.2 heights, gone by 12 to 13 frames | measured life, estimated size |
| Counter-hit spark on a light air hit | haku 15.32 s | only about 0.3 of a height; the red victim carries the moment instead | estimated |
| Es's slash trails: see-through white-pink arcs | haku 15.9 to 19.5 s | about 1.5 heights; they freeze with her through the hit-stop, then finish | estimated |
| Es's crest explosions: white core flash, magenta shock ring, a spiky crest ring | haku 16.3 to 17.2 s | white flash about 4 frames, the crest ring about 1.5 heights and lasting 25 frames or more | measured life, estimated size |
| A thin red line right across the screen on some of Es's hits | haku 16 to 19 s | 2 to 4 frames | estimated |
| Naoto's and Ragna's sparks: orange starbursts with streaks flying the way the blow travels | ragna 21.7 to 23 s | about 1 height, about 12 game frames | estimated |
| Hakumen's counter catch: a blue disc with a kanji in it, then black ink brush strokes | haku 93 s, 110.9 s | disc about 0.7 of a height | estimated |
| Dash and landing dust | haku 42.9 s; ragna throughout | white cloud left where the dash began, stays 20 frames or more | estimated |
| Barrier block: green disc in front of the defender | haku 5.08 s | about 0.7 of a height, 11 frames | measured life |
| Normal guard: blue disc; instant block: the whole defender flashes white | tager 75 to 85 s | about the same size | estimated |
| Tech (recovering): whole body flashes white, green ring at the feet | ragna 30 s, 401.3 s; tager 80 s | about 4 to 6 game frames | estimated |

Three things stand out:

1. **The spark keeps growing for the whole freeze.** It is not a flash that is over before the freeze ends; it reaches full size just as the game starts moving again.
2. **Effects are as big as the fighters or bigger.** A medium hit's burst is a full character height.
3. **Each character has their own effect language** (Hakumen ink and kanji, Es crests and pink arcs, Ragna red and black slashes), on top of one shared orange spark.

See strips 02, 04, 05 and 08.

---

## 5. Combo philosophy

BlazBlue prints a combo counter on the victim's side with the running damage total under it, so hit counts and damage below are read straight off the screen (strip 13). Shares of the life bar are estimated from the bar.

### The combos, written out

**Combo A. Es on Hakumen, haku 15.3 to 22.5 s** (strip 06)
Air counter hit (Hakumen turns red), then air slashes and three crest explosions while both are in the air for about 2.5 s with the camera close (hits 2 to 7), both land, a ground sword chain (hits 8 to 14, a hit every 18 to 20 frames), then a jump-in again for hits 15 and 16.
**16 hits, about 7.2 s, 2,207 damage (measured, printed), about 19 to 20% of the bar (estimated).** No meter spent.

**Combo B. Es in the corner, haku about 24.6 to 35 s**
Started about 2 s after combo A ended, on Hakumen getting up. Long corner sequence of slashes and crests.
**23 hits, about 10.5 s, 2,399 damage (measured), about 21% of the bar (estimated).** Seven more hits than combo A bought only 192 more damage.

**Combo C. Hakumen on Es, haku about 92.5 to 99 s** (strip 07)
Hakumen's counter stance catches her attack (blue kanji disc), a big ink slash, mid kick (10-frame freeze), low sweep (8 to 9), she bounces and slides along the floor, he relaunches her and finishes in the corner.
**14 hits for 3,070 damage; a 15th hit lands after the counter has turned blue (3,205) (measured). About 6.5 s, about a third of Es's bar (estimated).** Es is left knocked down in the corner; her next action is blocked by his barrier about 1.2 s after the last hit.

**Combo D. Hakumen in the corner, haku about 103.8 to 108 s**
Kick, sweep, then corner hits.
**2 hits 904, 7 hits 2,156, 10 hits 2,807 (measured). About 4.2 s.** About 2.5 s later his counter stance catches her again and that hit wins the round.

**Combo E. Naoto on Ragna, ragna about 21.7 to 30 s** (strip 08; 30 fps, plus or minus 2 game frames)
First 2.4 s of blocked pressure (about 7 blocked hits), then a low kick gets through, high kick, side kick, sweep, a launch, a special with a purple ring, he carries Ragna to the right corner where Ragna hits the wall, then corner loops with a short dash in between each.
**22 hits, about 8.3 s; 2,397 damage at 21 hits (measured); about 25% of the bar (estimated).** The first 6 hits take about 14% of the bar, the last 16 only about 11%. Ragna techs (white flash) and Naoto is hitting him again about 1 s later.

**Combo F. Ragna with Overdrive, ragna about 114 to 122 s** (strip 09)
Overdrive is already on (dark stage, countdown on screen). Hits 8 to 11 (3,495 to 4,439), a super with about half a second of freeze and a crimson full-screen background (14 hits, 4,974), a second super with a blue background (15 hits, 5,331), then a short cinematic and the DISTORTION FINISH banner.
**16 hits, about 8 s, over 5,300 damage (measured).** This is the "spend everything to kill" combo.

**Combo G. Ragna in the corner, ragna about 398 to 401 s**
Count goes 9 to 18 with one fast multi-hit special. The counter turns blue at about 401 s, the victim techs at 401.3 s and is hit again at 401.7 s.

**Also seen:** Hakumen switching Overdrive on in the middle of a combo (haku 142.8 s; the screen says "Cancel Over Drive"): count 6 to 12, damage 2,629, 2,918, 3,167, 3,704, 3,799, 3,926 (measured) (strip 12). Hazama's Overdrive combo on Tager reaches 16 hits (tager 27.4 to 33 s).

### What the combos have in common

| Point | Figure | Tag |
| --- | --- | --- |
| Length of an ordinary combo with no meter | 10 to 23 hits, 4 to 10.5 s | measured, 5 combos |
| Damage of an ordinary combo | 2,200 to 3,200, about a fifth to a third of a life bar | measured numbers, estimated shares |
| Damage of an all-in Overdrive combo with two supers | over 5,300, about half a bar | measured number, estimated share |
| Damage per hit falls steeply | Hakumen: 452 a hit for the first two, 250 a hit for hits 3 to 7, 217 a hit for hits 8 to 10. Es: hits 17 to 23 add about 27 each. | measured |
| Hits from a heavy-hitting character are worth more | Hakumen 14 hits = 3,070; Es 16 hits = 2,207 | measured |
| Share of a round spent inside combos | about half (round 1 of `haku`: about 35 of 69 s) | estimated |

- **Structure.** Nearly every combo is: a starter (often a counter hit or a low), a ground chain, a launch or a floor bounce, an air or corner section, and an ender that leaves the victim on the floor near the attacker. Corner carry is constant: combos that start mid-screen end at the wall.
- **Hit-stun decay** (combos getting harder to continue the longer they go) could not be measured directly from video. What was seen: the counter turning **blue** at the very end of long combos (the game's own signal that the victim could have escaped), and no plain combo lasting past about 10.5 s. So a time limit of that order exists. (inferred)
- **Bounces.** Floor slide and floor bounce (combo C), wall hit in the corner (combo E). Each was seen once per combo, not repeated. (estimated: only a few instances)
- **Meter.** Ordinary combos spend nothing. Overdrive and supers are saved for the kill or for a big swing (combos F and the 142.8 s one). One Rapid Cancel was seen: Ragna's wake-up uppercut at ragna 35.5 s, cancelled (blue-white ring) into a full corner-carry combo.
- **How combos end and what follows.** The victim is knocked down or techs in the air, and the attacker is already next to them. The next contact comes 1 to 2.5 s after the last combo hit in every instance checked (5 instances). The defender never gets a rest: a combo ends straight into the next guess.

---

## 6. Flow

| What | Video | Figure | Tag |
| --- | --- | --- | --- |
| Round length | haku, 9 rounds | 29 to 69 s, middle value about 48 s | measured, plus or minus 0.5 s |
| Intro: "THE WHEEL OF FATE IS TURNING", "REBEL 1", "ACTION" | haku 0 to 4.9 s | about 1.5 s, 1.5 s and 0.6 s; about 4.9 s in all | measured |
| From the knockout to the next round's ACTION | haku, 8 gaps | 7.4 to 7.8 s | measured |
| Fade to black between rounds | haku | 61 to 65 frames (about 1 s) | measured |
| Combo time against everything else | haku round 1 | about half and half | estimated |
| Longest calm spell (both fighters apart, nobody hitting) | haku 38 to 44.5 s | about 6.5 s | estimated |
| Blocked pressure before a hit gets through | ragna 19.3 to 21.7 s | about 2.4 s, about 7 blocked hits | estimated |

A round reads as: a short feeling-out of a second or two, a first touch, a long combo, a knockdown, a guess, another long combo. Three or four successful openings decide a round. The quiet spells are short and the game returns to close range quickly after each.

---

## 7. Smoothness (the animation)

| What | Video | Figure | Tag |
| --- | --- | --- | --- |
| Idle stance | haku 0 to 4 s, 75 to 82 s | the picture changes once every 7 frames (6 unchanged frames, then a new drawing) | measured from frame-difference data |
| Number of drawings in the idle loop | | not counted: the differences between neighbouring idle drawings are too small to tell apart after compression | skipped |
| Hakumen's mid kick | haku 94.6 s | about 3 drawings before contact, 1 held through the 10-frame freeze, then 2 to 3 back | estimated |
| Naoto's kicks | ragna 21.7 s | the extended-leg drawing is held for about 10 to 12 game frames per kick, the drawings between are each on screen for 2 to 4 | estimated |
| Smears | haku 15.9 to 19.5 s, 94.8 s | sword swings carry a painted arc that is a separate see-through layer, as big as the fighter or bigger, and it freezes in the hit-stop | measured (seen on single frames) |
| Afterimages | ragna 35 to 37 s; tager 82.5 s | Ragna's red and black aura trails his slashes; Tager turns solid gold-orange for about half a second during an armoured move; no plain ghost copies of the body were seen on ordinary dashes | estimated |

The picture this gives: **few drawings, held with confidence.** Attacks are not smooth because they have many drawings; they read clearly because the wind-up drawings flick by in 2 to 4 frames each and the hit drawing is held for a long time (its own frames plus 8 to 15 of freeze). The swing itself is sold by the smear layer, not by in-between body drawings. Idles move slowly (one drawing every 7 frames).

---

## 8. Camera

| What | Video, time | Figure | Tag |
| --- | --- | --- | --- |
| Zoom range | haku 39.5 s (widest), 4.9 s (round start), 16 s (close air combo) | Es is about 0.36, 0.39 and 0.44 to 0.45 of the screen's height: the whole range is only about 25% | estimated |
| Widest framing | haku 39.5 s | fighters about 0.85 of the screen's width apart | estimated |
| Follows jumps | haku 16 s, 41 s | the camera rises with air combos so both stay in frame | estimated |
| Leaves the stage | tager 125.5 s | Tager's super throw pans the camera straight up for about 2 s, with about 0.7 s of almost empty sky, before the slam | estimated |
| Shake | haku 94.67 s, 103.7 s; tager 19.27 s | none seen on normal hits | measured, none in 3 instances |
| Push-in on a hit | | none seen on normal hits; the only camera moves tied to hits are in supers and the knockout | estimated |

The camera is calm. It slides and zooms gently to keep both fighters framed and otherwise stays out of the way; the drama is carried by freezes, effects and whole-screen colour changes instead.

---

## 9. Screen and stage

| What | Figure | Tag |
| --- | --- | --- |
| Standing height as a share of the screen's height | Es about 0.39, Hakumen 0.47 to 0.52, Hazama about 0.49, Tager 0.56 to 0.61 | estimated |
| Where the feet stand | 0.82 to 0.87 of the way down the screen, so 13 to 18% of the screen is floor in front of them | estimated |
| Overdrive darkening | a white flash of about 18 frames, then the whole stage drops to about half its normal brightness (average 43 against a normal 77) and stays dark for as long as Overdrive lasts (about 8 s at haku 143 to 151 s). Fighters and effects stay at full brightness. | measured from brightness data |
| Overdrive activation | a cyan emblem about 1.3 character heights, about 0.6 s with the opponent frozen | estimated |
| Super (Distortion) | the stage is replaced by a flat moving colour (crimson, blue) with flying debris; freeze of about 12 to 16 frames for Hakumen's (haku 146.1 s), about half a second for Ragna's and Tager's | estimated |
| Stage width in screens | not measured (no fixed marks to count against) | skipped |

The fighters are big: roughly half the screen tall, with Tager well over half. The stages are busy, animated paintings, yet the fighters stay readable because of strong outlines, and because the game **dims or replaces the background whenever something important happens**.

See strips 01 and 12.

---

## 10. Interface feedback

- **Life bars** are yellow and drain toward the middle. The damage of the current combo stays on the bar as a **dark red section for the whole combo**; it lingers for about a second after the last hit and then shrinks away over about a third of a second (haku 22.3 to 23.8 s; estimated). So the player always sees "this is what that one combo cost". The bar turns red when nearly empty. (strip 14)
- **Combo counter**: on the victim's side, digits about a tenth of the screen's height, red, with a small "HEAT" label above and the running damage total below. It slides in from the side over about 4 frames, timed to the end of the second hit's freeze (haku 103.9 s; measured). It turns **blue** when the combo stopped being guaranteed. (strip 13)
- **"Counter"** appears under the counter on a counter hit. "Throw Counter" was seen on Tager's super throw.
- **Other furniture**: barrier gauge under each life bar, timer in the top middle, round markers under the timer, Overdrive icon under the portrait, meter along the bottom with a number.
- **Knockout** (haku 110.9 to 112 s, strip 11): the last hit freezes for about half a second with white lines bursting out from the point of impact, then cracks spread over the picture, then the FINISH banner wipes across in about 4 to 5 frames, about 0.6 s after the hit. The banner stays 1.3 to 1.6 s (78 to 97 frames, measured from brightness) while the loser falls slowly. A super finish gets a longer one (about 2.8 s) and the words DISTORTION FINISH.
- **Round intro banners** fill most of the screen and are gone within 0.6 s of ACTION.

---

## 11. Sound

Only one thing could be checked by numbers: whether the hit sound lines up with the freeze.

| Hit | Freeze starts (picture) | Loudness above 1.5 kHz jumps | Gap |
| --- | --- | --- | --- |
| Hakumen kick, haku | 94.667 s | 94.717 s | about 3 frames after |
| Hakumen kick, haku | 103.733 s | a click at 103.742 s, the main rise at 103.783 s | 1 to 3 frames after |

(tag: measured, low confidence.) The impact sound arrives on or just after the first frozen frame, both times by the same small margin. A constant 3-frame delay is as likely to be the capture's picture-and-sound offset as the game's, so the honest reading is "the sound lands with the freeze".

Nothing else about sound was analysed: the music and voices run under everything, so loudness, layering and pitch of individual hits cannot be separated from these recordings.

---

## 12. Anything else: weight against speed

**Tager against Hazama** shows how the same system makes two opposite feelings.

- Tager is the biggest thing on screen (0.56 to 0.61 of the screen's height against Hazama's 0.49), jumps low and slowly, and scarcely moves in the first second of a round. Hazama crosses three quarters of the screen in about a quarter of a second with his chain.
- Tager's moves **commit**. His gold-flash armoured move at tager 82.5 s glows for about half a second and leaves him stuck for about another 0.7 s when Hazama jumps away (estimated). He is visibly, readably helpless.
- His reward is size of moment, not number of hits. His super throw (tager 125.5 s, strip 10): about half a second of freeze with his emblem, a red flash on the grab, the camera climbing off the top of the stage for about 2 s, the slam about 1.5 s later, a white screen for about 0.3 s, then the finish banner. About 5.3 s from the freeze to the impact, for one grab. (estimated at 30 fps)
- Weight is shown by: size on screen, long held poses, long recovery, the camera leaving the stage, and the solid gold colour during armour. Speed is shown by: distance covered per frame, many small hits, and the counter climbing quickly.

**Hakumen against Es** shows the same contrast inside one match: Hakumen's hits are few and heavy (452 a hit at the start of a combo, a third of a bar in 14 hits), Es's are many and light (16 hits for a fifth of a bar) with enormous effects to make up for it.

**Every defensive action has its own picture**: green disc for barrier, blue for normal guard, a white body flash for a perfectly timed block, a white flash and green ring for a tech, red body for a counter hit. A player can tell what just happened without reading any text.

---

## What was skipped, and why

| Skipped | Why |
| --- | --- |
| Walk speed, run speed, air dash length, dash startup in frames | The camera scrolls with the fighters and the compressed floor has no fixed marks, so ground speed cannot be separated from camera movement. Only loose figures are given in section 1. |
| A light attack's hit-stop on its own | No clean isolated example found in the stretches studied; every chain opener froze about as long as the hits after it at 30 fps accuracy. |
| Full startup / active / recovery of individual moves | Needs a known moment of the button press, which video does not show. Only "first visible movement to contact" and the gap between chain hits are given. |
| Hit-stun decay as numbers | It cannot be seen directly; only its signs (blue counter, no combo past about 10.5 s). |
| Number of drawings in idle and walk loops | Neighbouring drawings differ too little to tell apart after YouTube compression. Only the rate (a new drawing every 7 frames) was measured. |
| Stage width in screens | No fixed marks to count against. |
| Sound character (loudness, layers, pitch) | Music and voices cannot be separated from the hit sounds. Only timing against the freeze was checked, twice. |
| Most of the `ragna` and `tager` videos past the stretches named here | Read budget: the study looked closely at about 12 stretches and used whole-video overview sheets for the rest. Figures are from 2 to 3 instances each, not from a survey of every round. |
| Throw (ordinary, not super) timing | No clean ordinary throw was found in the stretches studied. |

---

## What makes it feel this way: the biggest causes

1. **Long, even hit-stop with no shake.** 8 to 11 frames on ordinary hits, up to 15 on a character's signature hits, both fighters frozen equally, nothing vibrating. More than half of combo time is freeze. This is the single biggest source of the "crunchy but clean" feel.
2. **The spark grows through the whole freeze and is as big as a fighter.** The effect reaches full size exactly as the game moves again, so every hit has a beginning, a swell and a release.
3. **Few body drawings, held hard, with the swing painted as a separate smear layer.** Wind-up drawings last 2 to 4 frames, the hit drawing lasts its own frames plus the freeze. Clarity over fluidity.
4. **Long combos with steep damage scaling.** 10 to 23 hits over 4 to 10 seconds for a fifth to a third of a life bar; the first few hits do most of the damage and the rest buy corner carry, a knockdown and position. The length is the reward and the show; it is not where the damage is.
5. **A combo always ends next to the victim.** Next contact within 1 to 2.5 s every time. About half of a round is spent inside combos and most of the rest is the guess right after one.
6. **The screen itself changes state for big moments.** The stage goes to half brightness for the whole of an Overdrive, is replaced by flat colour for a super, the victim turns solid red on a counter hit. The camera stays calm; colour and darkness do the shouting.
7. **The interface tells the story of the combo as it happens.** Running damage under the counter, the red slice on the life bar that stays until the combo ends, the counter turning blue when the combo was escapable.
8. **Weight and speed come from commitment and size, not from different rules.** The heavy character is bigger on screen, holds poses longer, recovers longer and gets one enormous moment; the fast character covers more screen per frame and lands many small hits.

---

## The kept strips

Each cell's yellow number is the frame offset from the start of the strip. "60 fps" strips show every game frame unless the caption says otherwise.

| Strip | What it shows |
| --- | --- |
| [01-round-start-distance-60fps.jpg](strips/blazblue-cf/01-round-start-distance-60fps.jpg) | Round start: the starting distance, character size on screen, the full HUD. |
| [02-hakumen-kick-then-sweep-hitstop-60fps.jpg](strips/blazblue-cf/02-hakumen-kick-then-sweep-hitstop-60fps.jpg) | Hakumen's kick (10 frozen frames) then sweep (8 to 9): count the identical cells and watch the spark grow through the freeze. |
| [03-counter-hit-victim-turns-red-60fps.jpg](strips/blazblue-cf/03-counter-hit-victim-turns-red-60fps.jpg) | A counter hit: the victim is solid red for the whole freeze. |
| [04-es-crest-hits-big-layered-effects-60fps.jpg](strips/blazblue-cf/04-es-crest-hits-big-layered-effects-60fps.jpg) | Es's crest explosions: effects bigger than the fighters, frozen slash arcs, 10 to 15 frame freezes. |
| [05-barrier-block-effect-60fps.jpg](strips/blazblue-cf/05-barrier-block-effect-60fps.jpg) | First contact of the match: Hakumen's punch on Es's green barrier disc. |
| [06-es-combo-16-hits-overview.jpg](strips/blazblue-cf/06-es-combo-16-hits-overview.jpg) | Combo A from start to finish, one cell every 10 frames: air section, landing, ground chain. |
| [07-hakumen-counter-combo-and-aftermath.jpg](strips/blazblue-cf/07-hakumen-counter-combo-and-aftermath.jpg) | Combo C, one cell every 12 frames: the counter catch, floor bounce, corner, and what happens right after. |
| [08-naoto-chain-four-hits-30fps.jpg](strips/blazblue-cf/08-naoto-chain-four-hits-30fps.jpg) | Naoto's four-kick chain, every video frame (2 game frames a cell): held hit poses and sparks a character high. |
| [09-ragna-overdrive-two-supers-finish-30fps.jpg](strips/blazblue-cf/09-ragna-overdrive-two-supers-finish-30fps.jpg) | Combo F: dark Overdrive stage, crimson then blue super backgrounds, DISTORTION FINISH. |
| [10-tager-super-throw-camera-leaves-stage-30fps.jpg](strips/blazblue-cf/10-tager-super-throw-camera-leaves-stage-30fps.jpg) | Tager's super throw: freeze, grab, the camera climbing off the stage, the slam and white-out. |
| [11-ko-freeze-then-finish-banner-60fps.jpg](strips/blazblue-cf/11-ko-freeze-then-finish-banner-60fps.jpg) | The knockout: frozen last hit with radial lines, cracks, then the FINISH banner wiping in. |
| [12-overdrive-activation-stage-darkens.jpg](strips/blazblue-cf/12-overdrive-activation-stage-darkens.jpg) | Overdrive switched on mid-combo: emblem, flash, the stage going dark, then a super (one cell every 5 frames). |
| [13-combo-counter-damage-number-blue-invalid.jpg](strips/blazblue-cf/13-combo-counter-damage-number-blue-invalid.jpg) | Close-ups of the combo counter with its printed damage total, and the counter turned blue. |
| [14-life-bar-red-combo-trail.jpg](strips/blazblue-cf/14-life-bar-red-combo-trail.jpg) | The life bar through a combo: the dark red slice is the damage of the combo in progress. |
