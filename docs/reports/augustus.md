# Augustus: crouching normals, lightning, the new crimson (Dec 28)

## What changed
- **Three crouching attacks.** 2L is a low kick along the ground, 2M sweeps the mechanical arm at ankle height, 2H springs up with the fist overhead. They play your drawings on your holds and hit on your hit drawings.
- **The crouch is the redrawn one.** Every other drawing of his was re-exported in the new zip too, so all of his sheets were cut again from it.
- **Yellow lightning on his arm strikes** (5L, 5M, 5H, 5S, 2M, 2H; not the 2L kick). It starts on the hit drawing whether or not the move connects, follows him, and freezes with him in the hit pause. It starts at 80% strength, as the brief asks.
- **Crimson now comes from the palette file.** The brief no longer ships painted crimson frames. The cutting tool colours the key-colour frames with the crimson palette, by the brief's rule. I checked the rule the way the brief says: black and gold made that way matches your painted frames (average difference about 0.6 out of 255).

## What I decided
- **2L**: low, hits on frame 6, reaches 112 px. **2M**: low, hits on frame 11, reaches 135 px and knocks down, because the brief says it is meant to take their feet. So nothing combos after 2M. **2H**: hits on frame 10, launches, and holding up on the hit follows them into the air. Damage, stun and boxes are first guesses.
- Chains: lights into anything, mediums into heavies, 5S last, standing and crouching mixed. 2L into 2M and 2L into 2H are real combos.
- The crimson is made when the sheets are cut, not while the game runs. The result is the same and the game needs no new code. A new colour is one more palette in the file and a re-run of the tool.
- Each move has its own lightning entries, so you can move and resize each one on the editor's FX page.
- The lightning is placed from the brief's strike points. The brief calls these first guesses from stills.

## Tests
All 990 tests pass, the build passes, and the drawing check runs him for 3,000 frames without a fault. New tests cover: the three moves on the brief's drawings and hit frames, 2L and 2M being lows, 2M knocking down, 2H launching, the two chains, the lightning on each move, and the palette check.

## What to play-test
- 2L, 2M, 2H: do the hits land where the drawings say? Is 2M knocking down what you want, or should it stay a normal hit so 2H can follow?
- The lightning: size, place and strength on each move, most of all the arc on 5H and 2H.
- Crimson (player 2 in a mirror match): does it look right next to the old painted one?
- The redrawn crouch going down and standing up.

## Dec 28, later: Plant, Attract and Repel (bodies only)

From `Augustus_Rite_Repel_And.zip`. Only the three new folders were unpacked; every older folder in the zip was the same as what is already in the game.

**What changed**

- **Plant (5R).** He drops to a knee and punches the ground. On the frame the fist lands a rod appears at the fist, with the crackle lightning. The rod is a plain grey bar with a yellow cap, a stand-in until you draw it. Two rods at most; a third replaces the oldest. A rod stays 10 seconds.
- **Attract (236 + L / M / H).** Lightning at the open hand on the reach. On the yank the opponent slides toward the nearest rod: L 80 px, M and H 220 px, never past the rod. With no rod out they slide toward him instead (L 60, M and H 110), stopping a little in front of him. H also stuns them for a moment.
- **Repel (214 + L / M / H).** He whips round and skids forward 210 px, then turns back. All three buttons do the L skid for now, since M and H are not drawn.

**What I decided, and why**

- The pull is not a hit. It does no damage and blocking does not stop it. It does not move someone who is being thrown or lying on the ground.
- "Nearest rod" means the rod nearest the opponent.
- H's stun is a real hit that can be blocked (300 damage). A blocked H still pulls.
- Plant costs one Rite bar, because every R move does. With three bars he can plant three times before waiting. If rods should be free, say so.
- Repel just moves him; it does not look at the rods yet and does not hit.
- Your edit to 2H in the editor (soft launch) is kept. Holding up after it is now a normal jump, not a super jump; the test was changed to match your edit.
- One new engine rule, usable by any character: a move can pull the opponent toward a set object or toward the fighter.
- All distances, the rod's life, the stun and the damage are first guesses.

**Tests**

Six new tests for these moves (drawings and holds match your files, rod placement and the two-rod limit, the pulls with and without a rod, H's stun, Repel's travel). All 996 tests pass, the build passes, and the drawing check ran every character without an error.

**What to play-test**

- Plant: does the rod marker sit where the fist lands?
- Attract: pull strength of L, M and H, with and without a rod; whether H's stun should be blockable; whether the pull should work on a blocking opponent.
- Repel: distance and speed of the skid.
- Whether Plant should cost a Rite bar.

Seen only in still pictures of game frames, not on the real screen.

## Dec 28, later still: jump, real rods, Recall, Ground Wire

From `Augustus_RodSprites.zip` and `Augustus_JumpAndGrab.zip`.

**What changed**
- **Jump** is drawn: the squat, thirteen air drawings picked by how fast he is rising or falling, and the landing (three frames, the rest finishes over his idle so he is free as early as everyone else).
- **The rod is his real drawing** (both colours). It rises out of the ground when planted and sinks back when it times out or is replaced by a third rod. Plant shows the lightning column on it.
- **Attract** draws the lightning tether from the rod's fork (or his hand, with no rod) to the opponent while they are pulled. **Repel** shows the blast behind him.
- **Recall (2R)**: he calls his rods back to his hand. Each rod flies to him and hits anything in its way once (500). With no rods he skips the catches, with one he catches once, with two twice.
- **Ground Wire (623 L / M / H)**: a grab that cannot be blocked and misses anyone in the air. L is fastest and shortest; M and H slide forward before grabbing.

**What I decided**
- Recall costs a Rite bar, like Plant. The brief has all rods leave on one frame; I send the second one ten frames later so each arrives exactly on his catching drawing.
- New engine rule `recall` (general, in the format doc) and two drawing pieces in the renderer (the rising / sinking rod, the tether).

## Dec 28, last: air normals and the Ground Wire throw

From `Augustus_AirnormalsAndCommandThrow.zip` (only the five new folders were unpacked; the rest was unchanged).

**What changed**
- **j.L** knee (hits from frame 5), **j.M** both fists swung down (frame 9, with lightning at the fists), **j.H** the flat dive (frame 7; its hitbox reaches both sides of him, so it crosses up, and it stays out for 18 frames while he falls), **j.S** the stomp (frame 7; spikes an airborne opponent straight into a hard knockdown). All four must be blocked standing. Chains: j.L > j.M > j.H > j.S.
- **Ground Wire now throws.** When the grab connects he hauls them in, lifts them overhead, shocks them twice (400 each, the lightning column on them), winds back and throws them far forward (500), about 300 px away. The H version plants a rod where they land. The stand-in knock-away is gone.

**What I decided**
- Every drawing and hold is the brief's. For j.S the brief's table says the stomp is drawing 5 and its JSON says 4: drawing 5 is the one with the leg out, so it hits there.
- The held opponent hangs with his fist at their waist, not at their feet (the brief leaves this to "as looks best"). They show their own air-hit drawing while held.
- The throw is 57 frames and ends straight into idle (the brief's wide stance is the last drawing).
- He can't be hit or thrown during the throw until he lets go.
- Damage, stun, boxes and the throw distance are first guesses.

**Tests**: `npm test` passes (29 Augustus tests), `npm run build` passes, the drawing check (`draw-smoke.mjs`) passes. Looked at in software pictures only (`shots.mjs` scenes `aug-jump`, `aug-recall`, `aug-gw-L/H`, `aug-jL/jM/jH/jS`, `aug-throw`), not on the real screen.

**To play-test**
- The throw: does the lift read, is the opponent in the right place in his hand, is the throw distance right?
- j.H as a cross-up; j.S as an air combo ender; the air chain.
- Recall with one and two rods out; Attract's tether; the rod rising and sinking.
- Still to come from you: 22 Guard Spin, air specials, rod interactions (shock on touch, pin, double Repel), Repel's M and H drawings.

## Dec 28: dashes

From `Augustus_Dashes.zip` (only the four new folders were unpacked).

**What changed**: forward dash (crouch, then the low flat charge, then he brakes and stands), back dash (the upright hop), forward air dash (leaning in, then back to the air pose) and back air dash are drawn, in both colours.

**What I decided**
- Drawing only. How far and how long he dashes is still the shared rule every character uses, so nothing about his movement changed. The distances can be tuned from the TRAINING menu's movement pages.
- The shared dashes are shorter than the brief's playback (12 frames forward against the brief's 40 ticks), so the start drawings go by one frame each, the travelling pose fills the travel, and the brake / landing drawings finish over his idle. He is free as early as everyone else; the tail is look only.
- He keeps his one air dash for now. Whether a heavy grappler should have one is your call: say the word and I take it away.

**Tests**: `npm test`, `npm run build` and the drawing check pass. Pictures only (`aug-dash`, `aug-backdash`, `aug-airdash`, `aug-airdash-back`).

## Dec 28: combo and rod rules, Repel M / H, Drop, Skyhook

Jay's zip `Augustus_Repels_Skyhook_jRod.zip` (four new folders, the rest unchanged) and his pasted "Augustus: combo and rod rules".

### What changed

- **The core combo works:** 5M > 5S > Plant > Attract > 5M > 2H > jump > j.M > j.H > Drop is one seven-hit combo (the rod shock is the third hit), about 3,500 damage on Avner, for two Rite bars. It connects mid-screen from 80 to 130 px apart, near the corner and in the corner.
- **5S** makes a standing opponent skid away for 40 frames, still on their feet. It cancels only into Plant, and only on hit. Blocked, it shoves Augustus back about a third of the screen and leaves him 6 frames behind.
- **Plant** can be cancelled into Attract, Repel or Recall from the frame after the rod appears. It is not one of the "specials" a normal cancels into: only 5S, 2M and 5H go into it, on hit only.
- **Rod shock:** when Attract drags the opponent all the way to a rod, the rod shocks them: 600 damage (the same as 5M), stunned in place. Walking into a rod does nothing. A pull that does not reach the rod does not shock.
- **Shock decay:** 36 frames of stun, then 26, then 10, in one combo.
- **Rods disappear when Augustus is hit.** Two at most; a third (planted or dropped) replaces the oldest.
- **Chains:** light, then medium, then heavy, then S, never back. 2M is a hard knockdown and goes into Plant on hit. 5H bounces them off the ground and goes into 5S, specials, or Plant on hit. 2H goes into a jump on hit only. Air: j.L > j.M > j.H, j.H into Drop on hit, j.S into nothing.
- **Repel M** shoots him up and forward (about 250 px along, 85 px up); **Repel H** straight up (about 150 px). Movement only, as the brief says.
- **Drop (j.R):** one Rite bar. He fires a rod straight down; it plants where it lands and counts toward the two.
- **Skyhook (j.236 + L / M / H, all the same):** an air grab that cannot be guarded and only catches an airborne opponent. On a catch they drop straight down into a hard knockdown (900 damage) until the slam is drawn. Once per jump.

### What I decided, and why

- **5S hitstun is 44, not 40.** At 40 the pull only caught them with frame-perfect timing. At 44 Attract can come out up to 5 frames late after Plant.
- **Second shock is 26, not 22.** At 22 the 5M after the second loop missed by one frame; the brief says to raise the shock stun first if a link drops.
- **5M and 5S keep their full stun when used twice in a combo.** The game's shared rule halves a repeated move's stun, which made the second loop impossible. Their damage is still halved on the repeat.
- **Two loops connect, the third drops.** It drops a little earlier than the brief describes: by the third loop the combo has run long enough that the 5S skid is shorter, so the pull arrives late. If the third shock did land, its 10-frame stun would drop it anyway.
- **The shock can be guarded** by holding back from Augustus. The pull itself still cannot be stopped. The brief does not say; this stops Plant then Attract being a free unblockable hit from across the screen.
- **In the corner the skid stops at the wall and Augustus is not pushed back** (the brief's starting choice). The stun still runs.
- **After a 2M sweep into Plant he is free 4 frames before the opponent, not 13.** How long a knocked-down fighter lies is one shared number for every character; the brief's 60 would need its own rule. Four frames is enough to guard their fastest wake-up attack.
- **5H on a standing opponent** pops them a little and then bounces them (the game only bounces someone who is falling).
- **Air normals no longer cancel into specials**, following the table (j.H into Drop only).
- **Attract pulls further:** L 180 px, M and H 300 (were 80 / 220), so M reaches the rod after the 5S skid. L does not reach from full skid distance.
- **Repel M / H lightning:** the same blast as L, at the place he launches from. For H it fires behind him, not under him.
- **Drop does not hit.** The brief only asks for the rod.

### Your calls (all first guesses)

- Whether being hit removes his rods (now: yes).
- Whether the 5H slam is an overhead (now: yes, must be guarded standing).
- How far 5S carries a cornered opponent (now: they stop at the wall).
- Shock damage (now: 600).
- Whether the shock can be guarded (now: yes).
- Whether the sweep should leave them down longer for Augustus only.

### New general rules (any character can use them)

Move fields `pushbackFrames`, `stayAtWall`, `recoilBlock`, `hitstunByUse`, `cancelByName`; the `tug` event's `shock`; a projectile made by `burstInto` now honours its `limit`. All in `docs/toska-format.md`.

### Tests

`npm test`: 1,019 pass, 0 fail. Twelve new Augustus tests cover the brief's checks (core combo mid-screen and in the corner, second loop and the drop on the third, 5S on block, sweep into Plant, third rod, rods lost on hit) plus the new moves. Four of my earlier Augustus tests described what these rules replace (Repel M / H as the L skid, the old pull distances) and were rewritten. `npm run build` and `node scripts/draw-smoke.mjs` pass. Pictures only (`node scripts/shots.mjs <folder> aug6`); nothing seen on the real screen.

### To play-test

- The core combo by hand: is the Plant > Attract timing comfortable?
- 5S on block: does a third of the screen feel right?
- Repel M and H: height and distance.
- Drop: the rod leaves from just under his arm; check it looks right at different heights.
- Skyhook's reach above and in front of his head.

## Dec 28, later: slingshot Repel; Drop hits and kicks him up

Jay: "lets try the slingshot repel. and I want J.R to have a Hitbox and bounce him slightly upward from the recoil and he keeps forward momentum".

- **Slingshot:** Repel done within 110 px of one of his rods throws him further and faster, away from the rod. L skids about 380 px (210 without a rod). M flies about 115 px up and 450 along (85 and 250 without). H goes about 230 px straight up (150 without). With the rod behind him he goes forward; with the rod in front of him he is thrown backward, so one rod gives a way in and a way out. The rod stays.
- **Drop:** the falling rod now hits (500 damage, can be guarded standing or crouching, knocks an airborne opponent down) and plants where it hit. The shot kicks him about 30 px upward and he keeps his forward speed.
- **The core combo is eight hits now**, about 3,800 damage: the dropped rod is the last hit.
- **Jay's editor change kept:** 5H no longer pops a standing opponent (he set its launch to none), so it only bounces an opponent who is already in the air.

Decisions (mine, first guesses): the slingshot range and speeds; the dropped rod is not an overhead; nothing shows the slingshot yet beyond the usual Repel lightning (a cue `sling` is there for an effect later).

New general rule: timeline event `sling` (docs/toska-format.md).

Tests: two new (slingshot; Drop's recoil and hit); the two core-combo tests now expect eight hits; the 5H line follows Jay's edit.

## Dec 28, later again: act out of Repel; short without a rod

Jay: "Augustus should be able to act of out Repels, and the distance and height for them should be shorter. only longer with a rod active".

- **Without a rod out** Repel is short: L skids about 125 px (was 210), M goes about 50 px up and 125 along (was 85 and 250), H about 75 px up (was 150).
- **With any rod out** it is the long slingshot as before (L about 380 px, M about 115 up and 450 along, H about 230 up), thrown away from the nearest rod. The rod no longer has to be close to him: "a rod active" is read as any rod on screen.
- **Acting out of it:** from 7 frames into the L skid he can do any ground normal, Plant, Recall, Attract, Ground Wire or a jump. From 6 frames after M or H launches he can do any air normal, Drop or Skyhook. Not another Repel (that would be endless free movement), and no air dash or air jump yet.

Decisions (mine): the three short distances, when the windows open, and what is allowed out of them.

## Dec 28: rod shadow and shading

Jay: "give the rods a shadow and maybe some shading so they dont look out of place". Drawing only.

- Each rod now lays its own shadow on the floor, the same way the fighters do (same direction and darkness for the stage, and it turns off with the same Cast shadow switch), plus a small soft dark patch where it meets the ground.
- The rod itself is shaded: darker toward the floor, darker on the side away from the stage's light, and a thin light edge on the side facing it.
- The shadow grows and shrinks with the rod as it rises and sinks.
- Seen on the real screen (Dusk Terrace, training). The software pictures (`shots.mjs`) cannot show it.

Numbers (mine) are in the rod's `sprite.grounded` in his file.

## Dec 28: the second effect set

Jay: "added more effects" (zip `Augustus_Effects.zip`: fifteen new folders in `fx/` and a new brief section; everything else unchanged, so only those were unpacked). Drawing only: no move's timing, damage or reach changed.

### What plays where (as the brief says)

- **Plant:** a ground burst of lightning and a burst of dust where the fist lands.
- **A standing rod** crackles quietly, in a loop, at half strength.
- **Drop:** the ground burst where the falling rod lands (or hits).
- **Rod shock:** a burst on the ground under the opponent, with the column on the rod as before.
- **Attract:** streaks rushing into his open hand.
- **Recall:** a flash at his arm as each rod arrives.
- **Repel L / M / H:** each has its own push-off bolt now (behind him; down and back; straight down, splashing on the floor). They stay where he fired them. The old blast is kept as a spare, unused.
- **Ground Wire and Skyhook:** a clamp of lightning at the grab point, only when the grab catches. Skyhook's arm also draws a sweeping arc.
- **5H slam, 2H and 5S:** their own big hit spark, on hit only, instead of the shared one.
- **Dust:** under his boot on the 5H stomp; at the slam; a skid trail behind Repel L, where 5S lands, and under an opponent sent skidding by 5S; where the opponent lands from the Ground Wire throw or a 5H bounce; and his own landing dust after any jump (in place of the shared landing dust).
- **Not used:** `launch_blast` (the brief calls it a spare; it is cut and ready).

### What I decided

- The brief gives no hand point for Repel M and H. I put the bolts so they reach the floor under him (my first try had them going under the ground).
- The Skyhook arc is drawn a little smaller than the rest (it overshot the hand at full size) and placed by eye.
- The brief does not give Drop's landing a dust burst, so it has none.
- The rod crackle is at 50%, everything else in lightning at 80% like his other sparks, dust at full.
- The skid dust always trails behind the way he faces. A slingshot Repel that throws him backward shows it on the wrong side: not fixed.

### New general pieces (drawing only)

A projectile can name several end effects; a rod-style sprite can loop an effect at its foot; a character can name his own effect for entering a state (`art.enterFx`). In `docs/toska-format.md`. The cutter has a new entry, `node scripts/avner-canvas-prep.mjs augustus-fx`, that cuts only these fifteen (under a minute).

### Checked

Seen on the real screen: Plant (burst and dust), the rod crackle, Attract, the 5H hit spark and dust. Seen in software pictures: the three push-offs, the grab clamps, the skid dust. Not seen anywhere: the recall flash, the shock's ground burst, the Skyhook arc (hidden behind the hit sparks in the pictures), landing dust.

## Dec 28: the Skyhook throw

Jay: "I also added his air command throw if it hits" (zip `Augustus_AirCommandGrab.zip`: one new folder, `j236_skyhook_throw`, 23 drawings, 49 frames; the rest unchanged).

### What happens now

- **Skyhook (j.236)** is the attempt only. It does no damage by itself any more.
- **On a catch** he goes into the throw: wrenches them down, whips round twice with them on his arm, and hurls them down and forward on the brief's tick (frame 21 of the throw). 900 damage, hard knockdown, dust where they land. He can't be hit until the release, hangs in place until then, then falls and is free on landing.
- **During the spin** they are drawn in front of him on drawings 6 and 8 and behind him on 7 and 9, as the brief says.
- **With a rod planted ahead**, the throw sends them onto the nearest one and the rod shocks them as they arrive (600 more damage, and they pop up off it instead of lying down). The throw only turns up to 30 degrees from its drawn 45; a rod outside that (right under them, or very far) is not aimed at and they get the plain throw.

### What I decided

- The brief gives three fist points (start, arm out, release). The points between are by eye from the drawings.
- **His release drawings are not turned toward the rod.** The brief asks for drawings 12 to 16 to rotate with the aim; the engine can't turn a fighter's own drawing yet. He always shows the 45 degree throw, while they fly where the rod is.
- The clamp of lightning plays at the catch (as it already did), not a second time on the throw's first frame.
- Damage (0 on the catch, 900 on the throw) keeps the old total. Numbers are first guesses.

### New general pieces

A timeline event `aim` (steers a thrown opponent onto one of his own objects, within limits, and can set it off as they arrive) and a hold's `front` (drawing only). In `docs/toska-format.md`. Cutter entry `node scripts/avner-canvas-prep.mjs augustus-new` cuts just this sheet.

## Dec 28: Overclock

Jay's idea: a Repel done standing next to a rod gets an electrified hit, the rod then flashes red and explodes, and Repel no longer throws him backward off a rod.

### What happens now

- **Repel beside a rod** (within 110 px of it, either side): the long, fast Repel, always forward, and it hits.
  - **L:** 700 damage, sends them flying; they bounce off the wall if it is within reach (about 500 px), otherwise they land far away.
  - **M:** 600, pops them up and holds them in the air a while.
  - **H:** 600, pops them straight up with him.
  - All three can be blocked standing or crouching.
- **Repel anywhere else** (no rod, or a rod he is not next to): the short plain Repel, no hit, as before.
- **Overclock:** the rod he pushed off starts flashing red, slowly, then faster, and blows after 1.5 seconds (Jay: faster; it was 3): 1,000 damage in a wide burst around it, launching. The rod is used up. Pushing off a rod that is already counting does not restart the count.
- **Never backward:** a rod in front of him no longer throws him back.

### What I decided

- "Next to" is 110 px. This also means a rod far away no longer gives the long Repel (earlier today any rod out did). Say if you want the long one back for any rod.
- A recalled or replaced rod that was counting does not blow.
- The blast can hit a blocking opponent (blockable) and does not hurt Augustus.
- The hit uses his heavy hit spark; the blast borrows the shock column tinted red until it has its own drawing.
- Every number is a first guess.

### Checked

Tests cover each Repel with and without a rod, the wall bounce near the wall, the count and the blast. The red flash has not been seen on screen.

## The Overclock gauge and the line between rods (Dec 28, evening)

Jay: a second gauge showing the two rods, lighting up as they charge; overclocked rods stun longer; one left overclocked too long flashes red and blows; Repel overclocks at once; two rods are joined by a line of lightning that hits twice, stronger when both are overclocked.

### What happens now

- **Every rod has three stages.** Charging for 3 seconds, overclocked for 4 seconds, then flashing red for 1.5 seconds and blowing for 1,000. This replaces "only the rod he pushed off blows".
- **Repel beside a rod** overclocks it at once (it used to start the red countdown at once).
- **Overclocked shock:** pulled onto an overclocked rod by Attract, or thrown onto one by the Skyhook throw, they are stunned half again as long (54 frames, was 36).
- **The line:** when he has two rods standing within 500 px of each other, a bolt fires across the gap between them, once: two hits of 300 on anyone between them, blockable. When both rods are overclocked it fires once more: two hits of 450 with longer stun.
- **The gauge:** two small rod bars beside his Devotion meter. A bar is empty with no rod, fills blue as the rod charges, turns bright when overclocked and flashes red before the blast.
- **On the stage** the rod itself glows more as it charges and pulses when overclocked.

### What I decided

- The core combo is now nine hits: its dropped rod is his second, so the line fires and hits once more (twice in the corner).
- Rods more than 500 px apart make no line. The damage does not shrink with the gap.
- The line fires once per pair and once more when both are overclocked. It does not stay on.
- A new rod replacing an old one counts as a new pair, so the line fires again.
- The line and the gauge are stand-in art: the line is the tether lightning stretched between the rods, the gauge is plain drawn bars.
- Not built: once-per-combo for the line, and moving a rod.
- Every number is a first guess.

### Checked

Tests cover the three stages and the frame the rod blows, Repel overclocking at once, the longer stun, the line (two hits, reach across the gap, not outside it, the 500 px limit, the stronger line, one overclocked rod not being enough) and the combo's ninth hit. All 1,029 tests, the build and the drawing check pass. Nothing of this has been seen on screen: the game was not running.

## Three combo routes, tested (Dec 28, night)

Jay asked for a midscreen combo, a corner combo and a back-to-the-corner combo, and what needs adjusting. All three were run in the engine against Avner standing.

### What connects

- **Midscreen:** 5M > 5S > Plant > Attract M > 5M > 2H > jump > j.M > j.H > Drop, then the line. Nine hits, 3,961 damage, two Rite bars. The opponent is on the floor after the line, so nothing follows.
- **Corner:** the same route. The wall keeps them inside the line, so it hits twice: ten hits, 4,102.
- **Back to the corner (new):** 5M > 5S > hold back + R > Attract M > 5M > 2H > jump toward the corner > j.M > j.H > Drop. Ten hits, 4,102, and the opponent ends in the corner. A ground-only version (… Attract M > 5M > 5H) is five hits, 2,720.

### What I changed to make the third one work

- **Plant behind him:** holding back with R plants the rod 60 px behind him instead of at his fist. Same cost, same drawings.
- **Attract pulls them through him** when the rod is behind him. Before, they bumped into him and shoved him back toward the wall.
- **Attract M and H pull up to 360 px** (was 300), so the pull reaches the rod behind him after the 5S skid.

### What did not work

- **Repel L wall bounce route** in the corner (… Plant > Repel L > 5M > 2H > j.M > j.H > Drop): seven hits, 3,615. The dropped rod misses after the bounce, so it is worse than the plain route.
- **Vaulting over them with Repel M:** he does not clear a standing opponent, and its hit pops them up and lets them fall before Attract arrives. The plant-behind route replaced this idea.
- **Extending midscreen after the line:** they are lying down, and Attract does not move a lying opponent.
- **j.H into j.S:** that chain does not exist (j.H only cancels into Drop), so j.S is not available as an ender there.

### Still open

- The effects of Plant are drawn in front of him even when the rod goes behind.
- The Overclock tools are not part of any of the best routes yet: the blast comes too late, and the Repel hits lead to less than Attract does.

### Checked

A new test runs the side switch (the rod behind him, one combo through the switch, the opponent in the corner at the end, ten hits) and that a rod in front behaves as before. All 1,030 tests, the build and the drawing check pass. Not seen on screen.

## Repel L beside a rod, and the remade Repel M (Dec 29)

From Jay's zip `Augustus_EnhancedRepelAndMediumRepel.zip` (only `214L_repel_rod` was new and `214M_repel` changed; everything else in it was the same as before).

- **Repel L beside a rod** is now its own move with its own drawings: the shoulder charge with his back to the camera. It comes out when he is within 110 px of a rod, the same rule as before for the stronger Repel. It starts faster (the forearm is out on frame 5, was 6), covers the same long distance as before (about 380 px) in fewer frames, and is 38 frames long (the plain one is 48). Same hit as before: 700, wall bounce, overclocks the rod.
- **Plain Repel L** (no rod near) is the old skid, unchanged, with no hit.
- **Repel M** is the rising knee. The new drawings launch him on frame 7 (the old ones on frame 12), so it leaves the ground 5 frames sooner and he can act out of it 5 frames sooner. The hit box moved onto the knee. It still only hits when he pushes off a rod.
- The push-off lightning for both is placed at the open hand the brief marks.

Decisions:
- The brief suggests the new L animation for any rod on screen. Jay's own rule from Dec 28 is "standing next to a rod", so that is what picks it. One number to change if he wants any rod.
- The brief suggests the knee could always hit. Jay's rule is that Repel M hits only off a rod, so that stays.
- The brief's text says the M drawings sit 107 px high, its data file says 31. The data file matches the drawings, so 31 is used.
- Jay changed 2H's hit reaction to a tumble in the editor: kept, and the 2H test now accepts it.

Checks: 1,031 tests pass, the build passes, the drawing check passes. Filmed with `shots.mjs` (`aug7-repel-rod`, `aug6-repel-M`): feet on the floor, the forearm lands on the opponent. Not seen on the real screen.

Known: two of the new drawings carry small white specks (L drawing 10 on the face, M drawing 13 in the hair). They are in the source drawings.

## The overclocked rod's smoke and explosion, and the new j.H (Dec 29, second zip)

From `Augustus_RodExplosionEffect_NewAirHeavy.zip` (new: `fx/rod_overclock_warning`, `fx/rod_overclock_explosion`; changed: `jH`).

- **Warning smoke:** from the moment a rod is overclocked until it blows, thin smoke and an orange glow loop at its foot, in front of it. The blue pulse and the red flashing are still there underneath.
- **Explosion:** when the rod blows, the smoky explosion plays at its foot. The rod stays for the first two drawings and is gone on the third, as the brief asks. This replaces the red lightning column and the lightning burst that marked the blast before. The blast's hit is unchanged (1,000, launches).
- **j.H is the axe kick:** 20 drawings, 43 frames. One hit at the heel, out on frame 12 (the old dive was out on frame 8) for 4 frames. It hits under and in front of him only: **it is no longer a cross-up.** Damage, stun and the cancel into Drop on hit are unchanged. The core combo and all three tested routes still connect.

Checks: all tests pass, the build passes, the drawing check passes. Filmed with `shots.mjs` (`aug7-overclock`, `aug-jH`). Not seen on the real screen.

## The Riteful specials, first build (Dec 29)

Jay: "lets build them all for now and see how we like it". All four use the current drawings. Every number is a first guess.

| Special | Riteful version | What it does |
| --- | --- | --- |
| Attract (236) | Live Wire | An instant yank (out on frame 6, the normal one on 19). It drags the opponent all the way to the rod however far, including an opponent lying on the floor. The shock at the rod always pops them into the air (600). With no rod it pulls them 250 px toward him (110 normally). |
| Repel (214) | Rebound | Needs no rod: it plants an overclocked rod where he pushes off and is always the long, hitting version. L knocks them far enough to wall bounce from mid-screen. M and H are steered at the launch and again 8 frames later: M forward = the full knee, M back = a short hop; H forward or back drifts 7 px a frame. |
| Ground Wire (623) | Hard Ground | The grab is out on frame 5 (7 / 10 / 13 normally) and reaches 30 px further. The throw ends with them standing, stunned for about a second and a half, with an overclocked rod under them. He is free about 65 frames before they are. |
| Skyhook (j.236) | Lightning Rod | The throw turns toward any rod ahead of him (up to three times the normal angle) and the rod blows as they arrive: 3 hits, 1,674, and the blast pops them back up. With no rod ahead, a rod is planted where they come down. |

Measured: 2M (knockdown) into Riteful Attract picks them up off the floor: 2 hits, 826, and they are in the air by the rod.

What differs from what I pitched:
- Riteful Repel M does not cross over: forward makes the knee hit, back makes it a short empty hop. So the guess is hit or no hit (then low or throw), not left or right.
- Riteful Ground Wire's pin is strong: about 65 frames of free time. Likely too much; left for Jay to feel.
- Riteful Skyhook with no rod plants it where they first touch down; they slide about 90 px past it.

Engine pieces (general, in `docs/toska-format.md`): `tug.lying`, `steer`, spawn `charged`, `aim.heat` / `aim.elseSpawn`, `setsDown`.

## His own forward dash (Dec 29)

Jay: "lets work on his dash", after comparing our cast with Melty Blood's dash and jump tables.

- A four-frame crouch that moves him about 4 px, then the flat charge (14 frames, up to 13 px a frame; the shared dash runs at 16), then a five-frame brake. 23 frames and about 195 px in all; Avner's is 15 frames and 213 px.
- He can attack or jump out of it from frame 7 (everyone on the shared dash: frame 4). He cannot block anywhere in it.
- The drawings follow it: the four crouch drawings on the crouch, the travelling pose through the charge, the brake drawings on the brake and after.
- The back dash, both air dashes and his jump are unchanged.

Also found: Jay switched "Hits airborne" on for Ground Wire L in the editor, so L now grabs a jumping opponent (M and H do not). Kept; the test follows the switch.

## Repel afterimages (Dec 29)

Jay: "for his repels I want a dark yellow afterimages to follow him during the movement."

- Every Repel (L, L beside a rod, M, H, and the Riteful version of each) trails four dark yellow copies of him, 2 / 4 / 6 / 8 frames behind, fading from 38% to 9%.
- They start on the frame he launches, not during the wind-up, and last to the end of the move (once he stops they sit under him and can't be seen).
- Drawing only: the Repels themselves are unchanged. Colour, number and strength are first guesses (`art.afterimages` in his file).
- Not seen on screen: the filming tool ran out of memory part-way.

## Hit reactions, blocks, parry, Absolve, knockdown and get-up (Dec 30)

Jay: "i added some more things" (zip `Augustus_hitreactions_blocks_Absolve_parry_Knockdown`; only its fourteen new folders were unpacked, nothing else in the zip had changed). Drawing only: no rule, length or number of the game changed.

- **Getting hit:** standing high and low (a hit landing under 105 px above his feet plays low, the same rule as Neta; the brief's "L and M high, H and S low" was not used because the game does know where a hit landed), crouching. Each snaps to its first drawing, holds through the stun, then plays its recovery over idle.
- **Blocks:** standing, crouching and in the air: raise the guard, loop while holding back, jolt on each blocked hit, lower it by playing the raise backwards. The air block has no jolt drawing; the brief's 4 px shake is not built.
- **Launched:** the launch drawings going up, the tumble from the top (its last four drawings cycle on the way down), knockdown (lands, settles, then the four lying drawings cycle), get-up (drawings 1-10 inside the shared 12 frames, 11-16 play over idle, look only).
- **Spin:** start, then the loop.
- **Parry:** the wind-up, the hand out through the catch window; on a catch the hand-out drawings then the return over idle; after a miss the return.
- **Absolve:** curl, the burst drawing on the frame the burst hits, held; the recovery drawings play over idle. In the air and after a blocked Absolve the same drawings are used.
- **Stand-ins:** being thrown shows the high-hit reel, being held in an air grab shows an air-hit drawing, the slide shows a knockdown drawing, a ground tech plays the get-up fast.
- **Not used:** the rest of `air_hit` (the game has one "hit in the air" look, and the launch / tumble pair fills it), the blocks' exit drawings.
- Cut by `node scripts/avner-canvas-prep.mjs augustus-new`, crimson made from the key colours like the rest. Filmed: `aug8-hit-high`, `aug8-block`, `aug8-block-crouch`, `aug8-launched`, `aug8-parry` (feet on the floor, drawings in order). Not filmed: low and crouching hits, air block, spin, Absolve.

## The throw and Awakening (Dec 30)

From Jay's brief "Awakening, Augustus's throw and Live Guard" and the zip `Augustus_Awakening_Pack`.

**The throw (6H, and 4H which swaps sides).** He reaches out on frame 10; if it catches, he clamps and lifts them, two
lightning shocks go through them (200 each), then he lets go and the boot lands (700): 1,100 in all, and they slide
about 240 px away, far enough to plant a rod before they are up. H breaks it in the first frames as for the whole
cast; the break shows his standing hit drawing until his own is drawn. Not built: the 3 px shake of both fighters
during the shocks.

**Awakening, for every character.** Each character can have up to three; after picking a fighter who has them, a
small panel asks which one (up / down, confirm), and the game remembers the last pick per character. The versus
screen shows each player's pick under their name. It switches on the first time health is at 30% or less in a round,
with no pause: the ignite plays, the name flashes under the health bar for 90 frames and stays lit there, and the
aura loops behind the fighter in their colour (Augustus: yellow) with a soft light hugging the body. It stays on if
they heal, and is off again at the start of the next round. Only Augustus has Awakenings so far. Training: RESOURCES
has P1 / P2 AWAKENING (normal / always). Address: `&awk1=0|1|2`, `&awk2=`. Replays carry the picks; netplay and the
sync test have none yet.

**His three.**
- *Overclock (rods):* a third rod can be out; a rod survives him being hit once (one combo or throw; the next takes
  it); the overclock explosion is half again as wide and tall and the rod shocks reach half again as far.
- *Iron Grip (grabs):* Ground Wire and Skyhook reach 35% further, same start-up. Every Ground Wire now sets them down
  standing in front of him, stunned, and he is free with 40 frames of it left (L normally throws them away). Skyhook's
  throw tumbles them off a ground bounce instead of the hard knockdown, so it can be picked up (my call; not tried by
  hand). The normal throw's kick sends them 30% further (about 310 px).
- *Live Guard (blocking):* a blocked light adds 10, medium 16, heavy / S / special 24, a projectile 16 (mine), of 100.
  Being hit takes half. No drain. Full, the next strike he blocks stuns the attacker 40 frames, pushes them 90 px,
  empties the bar and plays the discharge on his chest. Throws ignore it; a projectile never sets it off. The bar is
  under the Awakening's name; sparks crawl on his body in three stages as it fills.

**Where the numbers are.** The trigger, how long the name shows, the aura's follow, crouch squash and body light:
`data/system/awakening.json`. Everything about his three: the `awakenings` list in his file. Not on the editor's
pages yet.

**For Jay to decide.** 30% trigger or on for the whole match (`trigger.always`); whether it stays on after healing
(`stays`); the throw's damage split (200 / 200 / 700) and slide; whether Skyhook should be a follow-up under Iron
Grip at all; Live Guard's projectile gain; whether Awakenings should be in netplay.

**Differences from the brief.** Sparks are placed inside his body box, not inside the drawing's exact outline, and
not kept to his mechanical arm in the first stage; the cyan seam lines are not brightened; the aura's airborne
anchor is his feet (it trails him by the follow rule); no sound (no file came). Tests: six new ones at the end of
`tests/augustus.test.js`. **Not seen on a real screen:** the aura, light, sparks, HUD row, select panel.

## The Awakening card (Dec 30, later)

Jay asked for the choice to be a square card: a short demonstration of the change, a short explanation under it, and
turning through the three like a flip book. He picked the "awakened only" loop (not before / after); proper card art
comes later.

**What is in**
- After picking a fighter who has Awakenings, a card opens over that player's side: the name on top, a square window,
  two or three lines of explanation, and dots showing which card of how many. Left / right (up / down still work) turns
  the card like a page, about a sixth of a second; the other cards peek out behind. Confirm chooses it, back closes it.
  Both players can have their card open at once.
- The window plays the real game, not a video: the fighter against a red copy of himself, Awakening on, looping.
  Overclock plants three rods (and the line fires between them). Iron Grip grabs with Ground Wire from further than
  normal, sets them down stunned and hits 5M into 5S. Live Guard stands with a full charge, blocks the shoulder rush
  and discharges.
- The explanations were shortened to fit (under 100 letters each).

**Where it lives**: each Awakening's `demo` and `text` in his file; the card's sizes are `CARD` at the top of
`src/ui/screens/select.js`; the player `src/ui/awakening-demo.js`.

**My calls**: the opponent in the window is the same fighter in his next colour; no stage is drawn behind (dark
window) until the card art comes; the window looks a little left for Overclock so all three rods are in view.

**Seen on the real screen** (Edge, dev server): all three cards for Player 1 and the card on Player 2's side, the
demonstrations running, the chosen name after. The page turn itself was not caught mid-turn in a picture.

**Tests**: one new test (each card has a demonstration, it shows its change, and it loops).

## Impact sparks on top of his hits (Jay, Dec 31, a sample)

"I added an Augustus hit effect that goes on top of what he has, sampling it to add some more flare."

- The three yellow sparks from `Augustus_Hit_FX.zip` now burst from the point of impact when his strikes land:
  the light one on 5L / 2L / j.L, the medium on 5M / 2M / j.M, the heavy on 5H / 2H / 5S / j.H / j.S and the three
  Repel hits. They fan away from him whichever way he faces, two frames a drawing, played once (28 / 36 / 44 frames).
- Nothing was taken away: the usual hit sparks, his big heavy-hit flash and his strike lightning still play under them.
- Throws, Ground Wire, Skyhook, the rods and their shocks get none (the brief says "strikes").
- Decisions: drawn 10% bigger than the brief's 1:1, because he himself is shown 10% bigger than cut; they start at
  80% strength like all his other lightning (an existing test of his asks that of every lightning effect). Both are
  one number each on the editor's FX page.
- Checked: stills of 5L and 5H landing (spark on the contact point, fanning forward); all tests, the build and the
  drawing smoke test pass. Not seen in motion or on the real screen.
- To judge: the heavy on top of the heavy-hit flash and lightning is a lot of yellow at once; say if it should be
  smaller, fainter, or replace the flash.

Later the same day (Jay): the sparks face the other way (they fan back toward Augustus) and play at 100% strength, to test. The test that asked 80% of every lightning effect now leaves these three out, by his word.

Then (Jay): the heavy spark is drawn about 30% smaller, and every spark is turned to the way its blow travels, spraying out opposite it: j.L (rising knee) down and back, j.M (two-hand smash) up and back, 2H (upward elbow) straight down, as he said; 5H, j.H, j.S down-going blows so up and back, Repel M and H rising so downward, by my guess; the rest straight back. The angles are data (`art.hitPulse.angles`).


## Full Circuit, his level 1 super (Jay, Jan 1)

Jay's pack `Augustas/Augustus_Full_Circuit.zip` is unpacked in `augustus/raw/full_circuit/` (three briefs inside).

**What it does.** 236236 + S on the ground, one bar of Devotion. He raises both fists, the screen cuts to a full-screen
film of him, then he slams both fists into the floor.
- The slam is a burst round his fists: 1,500 damage, knocks them away into a hard knockdown. With no rod out, that
  is the whole move.
- On the slam a bolt of lightning runs along the floor from his fists to every rod. When it arrives (14 frames
  later), every rod fires a tall column: 1,500 damage to anyone within about 150 px of it, same knockdown. Two rods
  within 500 px of each other also fire the line between them. An overclocked rod goes off as its explosion instead.
- Every rod that fired is used up.
- He can't be hit or thrown from the start until just after the slam. It can be guarded, and he is wide open after.

**Damage measured** (on Avner, nothing else in the combo): no rod, up close 1,500; standing on one rod far away
1,500; up close with a rod under them 2,880; between two rods 2,633.

**Timing.** The 34 drawings play on the brief's holds (71 frames). The fists hit on frame 16, the columns fire on
frame 30. The freeze for the film starts on the raised pose (drawing 5).

**The film.** The brief gives a long cut (2.9 s) and a short one (2.2 s). I used the short one: a freeze of almost
three seconds on every level 1 super felt too long for a fight. It is one word to change. The film is played from
the brief's own mp4 (light on memory; the brief's 70 full-size pictures would take about 400 MB unpacked). Three
frames of white before and after, and FULL CIRCUIT in the brush font over it, as the brief asks. The film only shows
in a real fight, not in the small demo windows (command list, Awakening card).

**Decisions that are mine, all first guesses:** damage, stun, knock-away speeds, the size of the hit areas (fists:
125 px each side; column: 150 px each side, 250 px tall), how long he is invincible (frames 0 to 19), blockable.
The arm lightning was only placed for one drawing in the brief, so it plays briefly on the raised pose only.

**Engine, general (docs/toska-format.md):** timeline events `fire` (every listed projectile of his becomes another)
and `trace` (a spanning projectile from him to each one); sprite `line.once` (a bolt that travels instead of
cycling); `art.cutins` and `src/render/cutin.js` (a super's full-screen film during its freeze; drawing only).

**Checked.** All 1,082 tests and the build pass (five new tests for this move). Still pictures of the whole move
(`node scripts/shots.mjs <folder> aug-circuit`). The film was seen playing on the real screen in Edge with its
title. Not seen: the move at full speed by eye, the crimson colour, two rods with the line between them, the
overclocked explosion under the super.

## Charged Crouching Heavy (Jay, Jan 1)

Jay asked for a charge on Augustus's heavy, as Avner has, and said he is adding a new tumble hit state for it, a bit
floatier than the soft launch. I first built it on 5H; he meant 2H. The 5H version is taken out whole (5H is as it
was) and the charge is on 2H.

- **How it works.** Tap 2H: the launcher as it was, unchanged. Keep H held until he is fully coiled (8 frames in):
  he stays coiled for 12 more frames with lightning crackling, then springs up. Letting go before that gives the
  plain 2H.
- **The charged fist.** The same drawings, box and recovery as 2H from the rising fist on. 1,150 damage (850
  plain), a longer hit pause, and it sends them up in the backflip tumble: higher and in the air longer than the plain 2H. Up on hit still jump-cancels.
- **Speed.** 22 frames to the hit instead of 10, so it does not combo from his lights or 5M.
- **The new tumble.** It now sends them up in Jay's backflip tumble (next section), the floaty one.
- **Known.** The game looks at H only on that one frame, so mashing H can come out charged by chance. Avner's works
  the same way. A rule that H must be held the whole time is a small core change if Jay wants it.
- **Test.** One new test (tap, hold, early release, the higher tumble, the drawings, 5H unchanged). Damage, hit
  pause and the hold length are first guesses.

## Backflip tumble, air spin and the 6M knee (Jay, Jan 1)

Jay added `Backflip_Tumble_and_6M.zip` (the same file in Augustus's and Neta's folders). Its folders are split into
each fighter's own `raw/` folder, with the brief in both.

**Two new hit states, for every character**

- **Backflip tumble.** Knocked off their feet, flipping backward end over end. It is the floaty one: up 17, falling
  at 70% of normal gravity while it lasts, 60 frames before they can tech. Any move can ask for it (the editor's
  Reaction choice now lists `backflip`).
- **Air spin.** Laid out flat and rolling, thrown further back and lower (6 back, 12 up, 85% gravity, 45 frames).
  The editor lists it as `airSpin`. **No move uses it yet**: say which moves should.
- Both work like the spin and tumble everywhere else: they keep the combo going, end in the normal fall and
  knockdown, and Absolve works in them.
- Augustus and Neta play Jay's drawings (enter once, then the loop, on the brief's holds; Augustus in both colours).
  Every other character shows their tumble drawings for the backflip and their spin drawings for the air spin.
- The numbers are first guesses; they are in one table and easy to change.

**Augustus's charged 2H** uses the backflip tumble.

**Augustus 6M, the forward knee**

- Forward + M. 37 frames on the brief's holds, hits on frame 13 (the brief's hit drawing), active 3 frames.
- He steps in about 36 px and keeps it (the brief's 120 px on his 700 px canvas).
- 650 damage, hits mid. Lightning crackle at the knee, his medium yellow hit spark.
- Chains: 5L or 2L into it, and from it into 5H, 2H or 5S, like 5M.
- After a jab, forward has to still be held when the hit pause ends or 5M comes out instead. That is how every
  command normal in the game reads its direction.
- Damage, stun, box and chains are first guesses.

**Tests.** New: the two hit states (own state, launch, gravity, combo, Absolve), the knee (holds, hit drawing, step,
5L > 6M), both fighters' drawings. Two older tests were brought in line with the new rules: the list of reactions
and Augustus's chain table.
