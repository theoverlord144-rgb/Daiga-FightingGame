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
