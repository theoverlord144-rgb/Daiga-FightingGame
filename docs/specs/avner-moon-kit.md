# Avner: the Moon kit (Jay's brief, Nov 29, 2026, word for word)

Pasted by Jay on Nov 29, 2026. It replaces the Lampbearer (lantern) kit. Kept as given; tuning happens in the data files.

AVNER: FULL IMPLEMENTATION BRIEF (revamped kit, Nov 2026)

Implement Avner's new kit in the Toska Engine. Everything numeric below is a FIRST GUESS: put every value in Avner's data files (not hard-coded) so it can be tuned in the move editor. All frame counts are at 60 fps.

================================================================
1. WHO HE IS
================================================================
Avner is a mid-to-close range blade duelist with a short, straight white blade. His one unique rule: the Rite button draws a MOON in the air. His specials are only "decent" on their own; each special gets a stronger version when it interacts with the Moon, and an even stronger one if the Moon is FULL.
- Game plan: poke with 5L, 2M and 5H; draw the Moon when there is space; wait for it to fill; then use specials through it for pressure, combo extensions and set-ups after a knockdown.
- Weakness: no meterless reversal, and he is weak whenever no Moon is out (before he draws it, while it is filling, and during the cooldown after it is used).
- Devotion dials: Balanced (Give 1.0 / Take 1.0).

================================================================
2. THE MOON (core system)
================================================================
The Moon is an object he creates with the Rite button. Only ONE Moon can exist; drawing a new one replaces the old one.

STATES AND TIMERS
- Lifetime: 210 frames from spawn, then it FADES (no cooldown after a fade).
- CRESCENT: frames 0-44 after spawn.
  - Blocks ONE projectile, then shatters.
  - Any opponent hit (attack or projectile) breaks it.
  - If the opponent's body touches it: it hits them once (small hit), then is gone.
  - Specials through it use their plain Moon version.
- FULL: frame 45 until the lifetime ends.
  - Cannot be broken by attacks.
  - Absorbs any projectile, but each absorbed projectile removes 60 frames of its remaining lifetime.
  - If the opponent's body touches it: it hits them once, then is gone.
  - Specials through it use their strong (Full) version.
- Cooldown: when the Moon is BROKEN or USED UP by a special, he cannot draw a new one for 60 frames.
- One use per combo: a special that uses the Moon removes it, so it can only extend a combo once.

PLACEMENT (the Rite, by direction)
| Input | Where the Moon spawns | Startup (frames until it spawns) |
| 5R | in front of him at head height | 20 |
| 2R | low, standing on the ground in front of him | 18 |
| 6R | about midscreen | 28 |
| j.R | in the air, a little ahead of and below him | 16 |
(Offsets from Avner in data: moonOffset5R, moonOffset2R, moonOffset6R, moonOffsetJR.)

The Moon's on-screen size: one value, moonScale (start at about the height of his head and torso). Its hitbox and every Moon effect use it.

================================================================
3. NORMALS (frame data: startup / active / recovery)
================================================================
| Input | Move | Hits | Frames | Notes |
| 5L | lunging poke | mid | 6 / 3 / 10 | close check |
| 5M | three-slash barrage | mid x3 | hits on frames 9, 19, 30; active 2, 2, 3; recovery 16 | ONE button, three sheets chained (see 6); cancellable on hit 3 only; each hit's hitstun must cover the gap to the next (~10 frames) |
| 5H | wide slash | mid | 16 / 5 / 24 | his longest reach; big arc from behind his head, over the top, down in front |
| 2L | quick low stab | low | 5 / 2 / 9 | |
| 2M | low kick | low | 9 / 3 / 15 | his long low poke |
| 2H | flat ground sweep | low, knockdown | 13 / 4 / 24 | leads into 2R set-ups |
| 6L | rising anti-air swipe | mid | 9 / 4 / 18 | head and upper body invincible during startup |
| 6M | downward double stab | overhead, then mid | 22 / 3+3 / 18 | small forward hop; only stab 1 is the overhead; combos on counter hit |
| 4H | hop, spin, wide slash | mid | 24 / 4 / 22 | airborne during the hop (lows whiff); wall bounce, once per combo |

================================================================
4. SPECIALS
================================================================
4a. RITE (5R / 2R / 6R / j.R): draws the Moon (section 2).

4b. 214 WANING: turn-around back stab (L / M / H)
He spins completely around until his BACK faces the opponent, flips the blade into a reverse grip, then stabs it BACKWARD past his hip at the opponent. One body animation for all three buttons; the engine moves him further on M and H.
| Version | Startup / active / recovery | Alone | Through the Moon | Through a FULL Moon |
| L | 10 / 3 / 14 | quick short stab | Moon stretches into a BEAM along the stab's line (extra hitbox) | longer, thicker beam (x1.4), more hits |
| M | 14 / 3 / 18 | mid-range stab | the Moon is knocked forward as a slow PROJECTILE | faster, bigger projectile |
| H | 18 / 4 / 23 | long, committal stab | the Moon BURSTS, launching anyone near it (a launcher wherever the Moon is) | bigger burst (x1.3), higher launch |
"Through the Moon" = the stab's hitbox (or his body during the move) overlaps the Moon. The Moon is used up in every case.
Hurtbox note: in his turned-around drawings his body faces away; the hurtbox follows his body, the hitbox stays on the opponent's side.

4c. 236 LUNAR STANCE: dash slash, stagger stab, stance
He dashes in with a horizontal slash (hit 1, frame 11), brakes, then a straight stab (hit 2, frame 19). The stab STAGGERS ON HIT ONLY, once per combo; on block he still enters the stance, at a disadvantage. He then holds the LUNAR STANCE (a low, wide pose, blade level at his shoulder) for up to ~40 frames, waiting for a follow-up; if none is pressed he exits automatically.
Follow-ups (pressed during the stance):
| Button | Move | On hit | On block |
| L | stab into slide | knockdown slide; sets up 2R | fast, safe poke |
| M | rising launch | launches; he goes into the air with them (ends in his air state, can act) | unsafe |
| H | MOONSTEP | he vanishes, reappears out of the Moon, and slashes; without a Moon, a slow overhead from where he is | crosses the screen: anti-zoning |
| R | draw the Moon | the Moon spawns right on the staggered opponent (they are inside it) | set-up |
| none | feint | he stands out of the stance (10 frames; can block from its 4th frame) | keeps blocked strings honest |

4d. j.236 TWIN CRESCENTS (air)
Two slashes in the air, each throwing a spinning crescent projectile. The button picks their angles:
| L | both straight forward, one high and one low |
| M | one forward, one diagonal down |
| H | both steeply down |
Through the Moon: a crescent that passes through the Moon becomes a FULL CRESCENT: bigger (x1.6), faster spin, more hits. The Moon is used up.

4e. HALVED MOON (Rite super, 2 bars of Devotion)
He traces the Moon (or uses his current Moon), raises the blade high (super freeze), and cuts straight down, splitting the Moon into two half-moons that fly out: one sweeps forward along the ground, the other arcs up and forward. Using an existing Moon does more damage. Usable as a combo ender off a 214H burst or a 236M launch.

================================================================
5. LIMITERS
================================================================
- 4H wall bounce: once per combo.
- 236 stagger: once per combo; a second 236 ends in the stance with no stagger.
- The Moon: once per combo (using it removes it).

================================================================
6. ANIMATION SHEETS: HOW TO WIRE THEM
================================================================
SLICING (all Avner sheets): don't slice on a fixed grid. Cloaks spill across cells. Find each drawing as its own shape (connected alpha regions, ignoring tiny specks), order them row by row, crop each to its bounding box, then align every frame by its FEET (same foot line, same horizontal centre of the shoes) and pad to one canvas size. Drawings in the air: align by the belt instead.

Holds: each sheet's holds (frames per drawing) come with its prompt; put them in each move's flipbook data. Use the hit drawing's timing to place active frames.

5M CHAIN: three sheets play back to back with no idle between them:
- Part 1 (forehand): drawings 1-10, ends on hand-off pose A.
- Part 2 (backhand): SKIP drawing 1 (same as part 1's last), play drawings 2-9; DROP drawing 10. Part 2 ends on its drawing 9.
- Part 3 (finisher): SKIP drawing 1 (same as part 2's drawing 9), play 2-10, ends on the idle.

236 STANCE: the entry sheet's last drawing IS the stance; hold it while the follow-up window is open. Each follow-up sheet starts from that pose (skip its first drawing if it duplicates the stance).

236M: ends in the air: hand over to his air state on its last drawing.

================================================================
7. EFFECTS: HOW TO LAYER AND PLAY THEM
================================================================
Each effect is 2 or 3 layered sheets:
- A = body: on magenta, NORMAL blend. Key magenta (#FF00FF, with a tolerance).
- B = light: on black, ADDITIVE.
- C = glints: on black, ADDITIVE (only some effects).
Draw order, back to front: B, then A, then C; also draw B a second time ADDITIVE on top of A at 50% strength so the core shines. Body sheets never have effects painted on; effects are always separate.

THE MOON (all Moon sheets share one anchor: the cell's centre, on the Moon's position, so they swap in place):
| Effect | Plays when | Holds |
| Moon Form (A, B, C) | while he traces the Rite circle; its last drawing lands as the Moon spawns | 2 each |
| Crescent loop (A, B) | from spawn until it fills | 5 each, loop |
| Moon Fill (A, B) | starts 16 frames before frame 45, its flash lands as it turns FULL | 2 each |
| Full Moon loop (A, B, C) | from the fill until it is used or fades | 6 each, loop |
| Moon Shatter (A, B, C) | when it is broken or used up | 1, 2, 2, 3, 3, 3, 4, 4 |
| Moon Fade | when it expires at 210 frames: play ONLY Shatter's layer B, drawings 5-8 | 2 each |

THE SPECIALS' EFFECTS:
- 214L Beam (A, B): 8 drawings in one column of wide cells; anchor = the beam's LEFT END, on the Moon's centre, rotated to the stab's direction. Holds 1, 1, 2, 3, 3, 2, 2, 2. Full Moon: x1.4.
- 214M Projectile: the Moon's own loop (Crescent or Full) travels forward; the Trail (A, B) plays behind it, its circle on the Moon's centre, flipped when it travels left, 3 frames per drawing. On hit or off-screen: Moon Shatter.
- 214H Burst (A, B, C): anchor = the lower-middle centre point, on the Moon's centre. Launch hitbox active on its drawing 2. Holds 1, 2, 2, 3, 3, 3, 3, 3. Full Moon: x1.3. It replaces the Shatter.
- 236H Moonstep (A, B): anchor = the bottom centre (his feet). VANISH = played forward at his position, 1 frame each; hide his body from its drawing 3. REAPPEAR = played in reverse at the Moon, 1 frame each; show his body from drawing 6 of the reversed play.
- j.236 Twin Crescents (A, B): anchor = the centre; two copies, one per slash, on the button's angles; 2 frames per drawing while they fly. Full Crescent = x1.6, 1 frame per drawing, plus the Full Moon's glints layer around it.
- Halved Moon: the Cut (A, B; 3x2 grid) on the Moon's centre, holds 1, 1, 3, 3, 3, 3. On the cut's drawing 3: remove the Moon and spawn two Half-moon copies (A, B; plus the Full Moon's glints), one along the ground, one arcing up and forward, 2 frames per drawing. Each shatters (Moon Shatter at x0.7) on hit or off-screen.

================================================================
8. WHAT TO BUILD, IN ORDER
================================================================
1. The Moon object: states, lifetime, cooldown, projectile blocking, touch hit, break rules, one-per-combo. Debug overlay showing its state and remaining frames.
2. The Rite (4 placements).
3. Normals with the frame data above, sheets wired per section 6.
4. 214 (with all three Moon interactions), 236 + stance + follow-ups, j.236, the super.
5. Effects per section 7.
6. Tests: the Moon breaks as a Crescent but not as Full; Full loses 60 frames per absorbed projectile; one Moon at a time; 60-frame cooldown after break/use but not after fade; the 236 stagger only on hit and only once per combo; 4H wall bounce once per combo; the 5M chain plays its three sheets with no idle frames between them.

Report back in plain words: what you built, any values you had to guess, and what I should play-test first.
