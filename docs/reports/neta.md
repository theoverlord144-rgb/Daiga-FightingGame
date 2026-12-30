# Neta: first set (Dec 24)

Neta is in the game: sixth on character select, playable in every mode.

## What he has
- Idle, 5L (open palm), 5M (backhand sweep), 5H (spin into a down-swipe), 4H (rising spike) and the stance on R.
- The drawings, their timing and the hit drawings are exactly the brief's. He stands as tall as Avner.
- The stance costs one Rite bar, like every R move. In it he can't move, jump, block or attack.

## What I decided (all first guesses, to be tuned)
| Move | Startup / active / recovery | Damage | Note |
| --- | --- | --- | --- |
| 5L | 6 / 3 / 17 | 350 | reaches a little past the hand |
| 5M | 12 / 4 / 30 | 600 | reaches further past the hand |
| 5H | 20 / 4 / 21 | 850 | covers the swipe from chest to shin |
| 4H | 15 / 4 / 28 | 800 | narrow, floor to head height; pops them up |

- Chains: 5L > 5M > 5H > 4H. All four combo together from close.
- 5L and 5M reach down far enough to hit a crouching fighter.
- Leaving the stance: hold back. The brief gives no way out, so I added one (10 frames, and he can't block during them).
- Walks and dashes show his idle drawing, so he glides.
- Character select uses his stance drawing, and his name is in the plain font.

## Not there yet
- Drawings: crouch, jump, blocks, getting hit, walks, dashes, 5S, crouching and air attacks. Without a drawing the plain block figure shows.

## Checks
- 832 tests pass (6 new ones for Neta), the build passes, and the drawing check ran him for 3,000 frames.
- Looked at each attack with its boxes, the stance going in and out, and the real training and character select screens.

## His Daiga is his reach (Dec 24, later)

- The four effects are part of his attacks: they come out from his hand on every swing, hit or miss.
- The hitboxes now follow the drawings. How far each attack reaches, in pixels from his middle: 5L 200 (was 125), 5M 253 (was 160), 5H 190 (was 115), 4H 175 (was 95). This replaces the reach notes in the table above.
- Only the Daiga reaches out there. The opponent can still hit his body and arm, but not the Daiga.
- Each effect is at full size as the attack starts hitting, freezes with the hit pause, and disappears if he gets hit.
- **My first guesses:** where each effect sits, its size and timing, and the boxes. Tune the look on the box editor's FX page (daigaPoint, daigaUpSwipe, daigaDownSwipe, daigaSpike; the new FRAMES PER DRAWING row sets the timing) and the boxes on its first page. Moving an effect does not move its boxes.
- These are your second set of drawings (the brush strokes). The first set, with the flashes, is no longer in the game; its zip is still in Neta's folder.

## Lightning, the stance's attacks and 214 (Dec 24, night)

- **Lightning:** 5L, 5M, 5H and 4H now have your violet-white threads and glints on top of the black Daiga, on every swing. The two layers share one timing, size and place, so changing one on the FX page changes both.
- **The stance's L, M and H** are your new full-body versions. He goes back to the stance after each. They cost nothing beyond the bar to enter. The earlier whips are out.
- **214** is described in the next section.

| Move | Startup / active / recovery | Reach | Damage | Note |
| --- | --- | --- | --- | --- |
| Stance L | 19 / 4 / 34 | 203 px | 500 | straight forward |
| Stance M | 13 / 4 / 32 | 123 px | 600 | steep upward |
| Stance H | 19 / 4 / 35 | 169 px | 700 | along the floor, must be blocked crouching |

- Drawings, their timing and the hit drawings are exactly the brief's.
- **Stand-ins until your effects come:** the stance attacks' hitboxes reach about 80 px past his hand with nothing drawn there yet.
- **My first guesses:** damage, stun, pushback, the names, and stance H having to be blocked low.

## 214's spike and his hit pulse (Dec 24, late night)

- **214:** the ball gathers above him, the bolt shoots down, and a spike comes up where it struck. The button picks how far.

| Button | Where it strikes | Spike reaches | Bolt and spike combo from |
| --- | --- | --- | --- |
| L | 103 px (your brief's spot) | about 210 px | point blank to about 140 px |
| M | 201 px (was 141) | about 310 px | point blank to about 240 px |
| H | 285 px (was 201) | about 390 px | point blank to about 330 px |

- **The bolt hits on its way down** (300) and holds the opponent on the strike spot, so the spike (700, pops them up) always combos: standing, crouching, in the air and in the corner. Past the bolt's range only the spike hits.
- He is free two frames before the spike hits, so he can follow up.
- M uses the bolt you drew for H, because it lands exactly there. H is the same drawing, turned and made about a fifth longer.
- **Hit pulse:** every hit of his now shows only the dark pulse, with no orange or white spark: small for lights, medium for mediums, big for heavies and 214. It is on the FX page as hitPulseLight, hitPulseMedium and hitPulseHeavy.
- **My first guesses:** 214's damage, stun and launch, and both new distances.
- **214's lightning:** the ball, bolt, splash, puddle and spike all have your violet-white glow layer on top now.
- **Stance aura:** the ring on the ground (its near half in front of his feet), the wisps and the small floating balls. It fades in as he goes into the stance, stays on through the stance attacks, and fades out when he leaves or gets hit out of it. On the FX page: auraCircle, auraCircleFront, auraBalls.
- **214 cancels into the stance:** press R once the bolt has struck (frames 20 to 37), whether it hit, was blocked or missed. It costs the usual Rite bar, and the spike still comes up.

## 236: the pool

- He throws a hand up and laughs, and a burning pool opens on the ground: L 81 px in front of him (your brief's distance), M 170 (was 141), H 250 (was 201).
- When the opponent stands in it, or passes over it with their feet up to about 100 px off the ground, a spike shoots up three frames later (800) and launches them toward Neta. It can be blocked.
- **Combo extender:** a juggled opponent sets it off the moment it opens. 4H into 236 and 214 into 236 both combo, and the spike launches high enough to go on with 5L or 5M.
- It burns for 5 seconds. Only one exists at a time, and it goes if Neta is hit or thrown while it waits.
- 236 cancels into the stance as soon as the pool is down, like 214.
- **My first guesses:** damage, stun and launch, and that the pool must finish spreading (16 frames) before it can go off.

## Walks, 2R and stance M's shot

- **Walks:** both drawn, 5 frames a drawing. Forward speed is 2.7 (was 5) so his feet don't skate. Back is 2 (was 4); the drawing's own steps fit about 1.3, so his feet slide a little.
- **2R, the Daiga ball:** costs one Rite bar. It floats up from his hand for 86 frames, then darts straight at where the opponent is at that moment and pops (700). It works if they are behind him or in the air, doesn't follow a dodge, and can be blocked. He is free long before it fires, and it stays out if he gets hit.
- **Stance M:** the shot bursts high in front of him (400) and holds an airborne opponent there, then the spike drops to the floor (500) and bounces them. On a grounded opponent only the spike hits. L, M or H from the stance combo after the bounce.
- **My first guesses:** damage, stun, bounce height, walk speeds.

## Crouch and crouching normals

- **Crouch:** he goes down, breathes in the crouch and stands back up with your drawings.
- **2L** (hits on frame 7, 300): a quick poke; blocked standing or crouching. **2M** (frame 14, 550): low kick. **2H** (frame 17, 800): low sweep, knocks down. All on your drawings and timing.
- **Chains:** light into medium into heavy, standing and crouching mixed (2L > 2M > 2H, 5L > 2M > 5H > 4H).
- No Daiga effect is drawn for these yet, so they reach only as far as his hand and foot (118 to 125 px against 5M's 253).
- **My first guesses:** damage, stun, boxes, chains.

## Jump, forward dash and back dash

- **Forward dash:** one burst of about 208 px. He can attack or jump out of it from frame 6, and is free on frame 24; the last drawings (settling into his idle) keep playing if he does nothing.
- **Back dash:** a hop of about 195 px, invincible for the first 8 frames, free on frame 23.
- **Jump:** 4-frame squat, then all twelve air drawings spread over the jump, then the landing. He can act 3 frames after touching down while the landing finishes. The same drawings serve the super jump.
- **Air dashes** have no drawings yet: they borrow the tuck from the top of the jump.
- **My first guesses:** distances, speeds, and where he becomes free.

## Second layer on his hits

- **Black lightning and fire** now plays on top of the dark pulse on every hit of his, from the same frame: small for lights, medium for mediums, big for heavies and specials.
- Still no orange or white spark. The new brief again says to put both under the regular spark; Jay's word (only the dark effects) wins.
- On the FX page they are hitLightningLight, hitLightningMedium and hitLightningHeavy.

## Air normals

- **j.L:** a fast jab straight ahead (hits on the 5th frame, reach 120 px).
- **j.M:** both hands swiped up, hitting in front of him and well above his head.
- **j.H:** a ball of Daiga bursts about 109 px in front of him. The blast stays where it went off while he is thrown up and back. If he is hit, the blast is lost.
- All three must be blocked standing. They chain L > M > H in the air; all three connect when the string starts on the way up.
- **2M** now pops the opponent up (Jay's change in the editor). It goes into 5H, but they fly over 2H's low sweep.
- **My first guesses:** damage, stun, hitboxes, and how far j.H throws him.
- **Out of 4H:** when 4H hits, he can jump right out of it. Close up, 5L > 5M > 5H > 4H > forward jump > j.L > j.M > j.H is one 7-hit combo.

## Stance L and stance H

- **L, the pull:** the bolt shoots out and bursts back toward him. It hits from 60 to over 300 px away and drags them to 120 px in front of him. It hits on frame 27, not 19, because the hit is the backward burst.
- **H, the ender:** the wave crashes on frame 34, must be blocked low, reaches 375 px, knocks down hard and vacuums them in to 120 px in front of him (Jay, Dec 25: was 235, under the bands). Anyone nearer stays where they are. On an airborne opponent it always knocks down, even at the end of a long combo; so does 2H, which now slams them straight down. Its box is as tall as the wave and starts close to him.
- **One stance move per entry (Jay, Dec 25):** after L, M or H he drops out of the stance and is free to act. No stance move goes into another, so the L > M > H loop from the brief is off.
- **What follows:** L drags them in for 5L, 2L or 5M. M's bounce goes into 5H, 4H or 5M. H is the ender.
- **First guesses:** damage and stun.
- **Faster stance attacks:** L, M and H can come out from frame 16 of the stance entry (was 27), so stance H catches airborne opponents after 214 and 236.
- **Cancelling stance M:** when the first hit lands you can cancel into a special, the stance or a jump, and the spike doesn't come out, neither the hit nor the drawing.

## Super: the Daiga Storm (Dec 25)

- **Input:** 236236S, one Devotion bar.
- **What it does:** the screen freezes, he laughs with his arms up while the cloud gathers, slams his palms down, and it rains for two loops of the drawings. 41 hits, about 2,800 damage by itself.
- **Where it hits:** the whole stretch of rain, on the ground and in the air. It holds an airborne opponent up.
- **It can be blocked** standing or crouching. If he is hit, the storm stops.
- **My calls, since the brief leaves them to Jay:** he stays in place while it rains, it lasts two loops as in the preview, 100 damage a hit, and he can't be hit until his arms go up.

## 214 can't be spammed (Dec 25)

- 8 more frames of recovery on L, M and H (46 in all, was 38). The bolt and spikes come out exactly as before.
- When the spikes are blocked he recovers for 22 frames and is free 3 frames before the defender. (First version: 34
  frames, 3 behind; Jay: far too much. The defender's block is 6 frames shorter too, so he isn't far ahead.)
- On hit a second 214 still links, with 5 to 7 frames to press it. A third never comes out in the same combo; L, M and H
  count together.
- Abide (5R) still cancels it, on hit, block or miss, for one Rite bar.

## Lights chain (Dec 25)

- 5L and 2L chain into themselves and each other, and j.L into itself. Each light comes out at most twice in a string.

## 5S, j.S, the throw (Dec 26)

From Jay's newest pack (`Neta_ThrowAndBreak.zip`, which also holds everything before it).

- **5S, the Daiga column.** His launcher outside the stance. The floor cracks 92 px in front of him and the column
  erupts; it hits from frame 18 for 8 frames and sends them straight up. Holding up on hit follows them. 5L, 2L, 5M,
  2M and 5H all chain into it. 46 frames, the brief's drawings and holds.
- **j.S, the combo ender.** He hangs in the air, the ring passes round him and hits three times, holding the opponent
  beside him, then the spike shoots from his finger down and forward into a hard knockdown. It always knocks down, even
  at the end of a long juggle, nothing follows it, and it is once per jump. The brief gives the ring no hit; the three
  ring hits are what Jay asked for in words. 5L > 5M > 5H > 4H > jump > j.L > j.M > j.S is 10 hits.
- **The throw (6H; 4H throws them behind him).** The grab comes out on frame 7. On a catch he lifts them by the neck,
  the Daiga ribbons wrap them and burst (400), then he slams them down in front of him (600) for a hard knockdown.
  The thrown fighter is drawn where his fist holds them. A miss plays the grab drawings out (30 frames).
  **4H up close is now the back throw**, as for Avner; Back Heavy comes out from just outside throw range and in combos.
  The back throw uses the same drawings turned round until he has his own.
- **Throw break.** His hop back plays when a throw is broken. The brief says his throw can't be broken once it starts;
  the game's rule for every character (H in the first 7 frames of the hold) was kept.
- **First guesses:** every damage and stun number, the boxes, and where the lifted fighter sits in his hand.

## Blocks (Dec 26)

His nine block clips are in: standing, crouching and in the air, each with going into the guard, the held guard, and
the brace when a hit lands on it.

- Holding back as an attack comes plays the going-in drawings, then the held guard loops.
- Every blocked hit plays the brace from its first drawing. The clip is fitted to how long that hit holds him: a long
  one holds the brace pose longer, a short one loses frames around the brace first, as the brief says.
- Letting go plays the going-in drawings backwards.
- This is a new drawing rule any character can use; nothing about blocking itself changed.
- Seen in still pictures standing and crouching. The air block has not been pictured.

## Getting hit, on the ground (Dec 26)

- Standing hit high, standing hit low and the crouching hit are in. Each plays from its first drawing, holds its
  reeling pose for as long as the hit keeps him stuck, then plays the stagger back to his stance. A second hit restarts it.
- **High or low:** the game has no tag on attacks for this, so it goes by where the hit landed: below about waist
  height (90 px up) he folds forward, anything higher throws his head back.
- **The stagger back plays after he can already move** (16 to 26 frames). It is only a drawing: he can block or attack
  during it, and doing so cuts it off.
- Still his idle or nothing: hit in the air, launched, falling, lying down, getting up, bounces (not drawn yet).

## Air dashes and the sonic rings (Dec 26)

- **Air dash and air back dash are drawn.** The dash itself (speed, distance, length) is the same as before. He moves
  from the first frame; the wind-up drawings play one frame each as he goes, then the dive or glide, and the brake
  drawings finish after the dash while he is already free to act (acting cuts them off).
- **Sonic rings, the third hit layer.** On his physical hits (5L, 2L, j.L light; 5M, 2M, j.M medium; 5H, 4H, 2H the
  medium rings 1.3 times bigger) the rings play on top of the dark pulse and the black lightning, leaning the way he faces. Jay's try (Dec 26):
  the rings at twice the brief's size and half opacity, the lightning kept. Daiga hits (stance attacks, 5S, j.S,
  specials, super) show pulse and lightning only.

## Launched, knocked down, getting up, crumple, spin (Dec 27)

- **Launched and falling.** Going up he plays the launch clip (once, then its loop); from the top of the arc he tips
  over and plays the fall loop. A new hit in the air restarts it.
- **Knockdown.** Starts on the drawing where his back hits the ground, bounces, settles, lies there. A KO lies the same way.
- **Getting up.** The game gives every character 12 frames to get up; his clip is 27. The first nine drawings play in
  those 12 frames and the last four finish as he stands (he can already act).
- **Crumple.** The hit, hunched over (twice round), sinking, on his knees: that fills the 45 frames the game's crumple
  lasts, then he stands back up. The drop face down, lying face down and getting up from it are not used, because a
  crumple in this game ends standing. Making it end on the floor is a rule change: Jay's call.
- **Spin.** The start, then the loop while he spins through the air. In this game a spin ends in a fall, so the
  stumble out of it is not used.
- **Landing on his feet** plays on a ground tech.
- **Stand-ins:** being thrown shows his reeling pose and an air grab the launched pose, until those are drawn.

## Parry (Dec 27)

- **The attempt.** He turns side-on with the palm out. The game's parry is 27 frames for everyone and catches on
  frames 2 to 7, so his drawings are fitted to that: the turn in 2 frames, the palm held through the catch window and a
  little after, then the turn back. His clip is 39 frames; it is played faster, and its first drawing (his idle) is left out.
- **The catch.** The palm shove plays on his own timing. A parry frees him at once in this game, so the shove finishes
  over whatever he does next unless he attacks.
- **Universal effects (every character).** The parry flash at the point of contact, the throw-break flash between the
  two fighters, and the recovery ring that follows a fighter who techs. They replace the older parry sparks, the
  yellow TECH star and the old tech flash.

## Rite Cashout: the Daiga dome (Dec 27)

Jay added the drawings (`Neta_RiteCashout.zip`, folder `raw/rite_cashout/`).

- **How to do it:** R + H together, any direction, with every Rite bar full (the same input as Avner's). It costs all three bars and takes one bar off his maximum for the round.
- **What it does:** a short freeze, he coils in while Daiga gathers, then throws his arms wide and the dome bursts out around him. It hits on both sides and above him, 1,500 damage, and blows the opponent away into a knockdown.
- **Stand-ins from the brief, for Jay to decide:** invincible from the start until the dome appears; very punishable when blocked (about 21 frames); the freeze at the start is copied from Avner's Cashout; damage is a first guess; the name is not decided (the command list says "Rite Cashout").
- **One overlap:** with every bar full, R then H within 3 frames gives the Cashout instead of the stance followed by Burial. Two stance tests that mashed the button from the first frame now start 4 frames after R.
- **Checks:** the drawings and holds match the brief, the dome hits once at 100 px in front, 100 px behind and at 150 px, misses at 200 px, costs and bar loss, blocked = punishable. Filmed with `node scripts/shots.mjs <folder> ne-cashout`.
