# Neta: move names and voice lines (Dec 25)

## Names

- Command list, training mode and the reversal menu now say **Abide** (5R), **Reclaim / Verdict / Burial** (L / M / H out of Abide), **Black Sun** (2R), **Catalyst** (214), **Gehenna** (236) and **Forty Days** (super).
- The three stance attacks have their own group in the command list, "From Abide". Before, they looked like plain L, M and H.
- His normals had names I had made up. They are plain now: Standing Light, Crouching Medium, Back Heavy and so on.
- Training's hit card shows the move's name when a ball, bolt or pool hits. It used to show an inner name.
- The stance attacks are no longer offered as dummy reversals, because they can't come out of block.

## What plays when

I listened to the files with the speech recognizer built into Windows (nothing was sent anywhere). "Heard" is what it made out.

| When | Files | Heard |
| --- | --- | --- |
| Every round starts | RoundStart_1 | "I won't need to move." |
| Light attack, 1 in 3 | Light_1 | two short breaths, played one at a time |
| Heavy attack, 1 in 3 | Heavy_1, Heavy_2 | three takes and two takes, played one at a time |
| Abide | Abide_1 | "Stay." |
| Reclaim | Reclaim_1 to 3 | "Back here." "Mine." "Where are you going?" |
| Verdict | Verdict_1, 2 | "Guilty." "Look up." |
| Burial | Burial_1 to 3 | "Lie down." "Rest." "That is enough of you." |
| Black Sun | BlackSun_1 to 3 | the laugh, "Watch the sky." "Heh... wait for it." |
| Catalyst | Catalyst_1, 2 | "It begins." "There." |
| Gehenna, as his hand goes up | Gehenna_1, 2 | "Go on. Step forward." and one it could not read (likely the laugh) |
| Forty Days, arms up | FortyDays_1 | the long laugh |
| Forty Days, in the rain | FortyDays_2 | "You are all going to drown" (not the brief's words) |
| Getting up after a knockdown | GettingHit_3 | a groan, then "You dare." |
| Wins a round | WinningRound | "You were always going to lose." |
| Wins the match | WinningMatdh | "... will never prevail against my power" (not the brief's words) |
| Loses a round | LosingRound | "Hm. Again." |
| Loses on time | LosingRound2 | "Patience has its cost." |

## Not wired

- **GettingHit_1 and GettingHit_2.** Both are grunts, and I can't tell which is the light hit and which the heavy one. The game is ready for them.
- **No file:** "Come, then." / "You may begin." / both medium attack lines / "Come to me." / the slow breath / "It is decided." / "Mind your step." / "The ground is hungry." or the short laugh (whichever Gehenna_2 is not) / "Let it rain." / "Fall!" / "...Interesting." / the sharp breath when launched / "Is that all?" / "Again." / "Hands off." / "Come here." / "Down you go." / "As expected." / "Abide a little longer." / both match win lines as written / the match loss line / the two spare laughs.
- Three events also need game work once their files exist: blocking a string of three or more, breaking a throw, and throwing (he has no throws yet).
- The Riteful and taunt lines are left alone, as the brief says.

## Rules I had to bend

- **Stance attacks may talk over "Stay."** By the rule, one special's line can't cut another's. Abide's line lasts 1.4 s and an attack can come out after 0.3 s, so Reclaim, Verdict and Burial would almost never be heard.
- **Other specials keep the rule,** so a special used while another special's line is playing stays silent. "Every time" and "only a higher one cuts in" can't both hold.
- **The long laugh gets about a second and a half.** It is 14 seconds long and the whole super is about 4. The drown line takes over once the rain is falling. Being hit out of the super ends either line.
- **The match winner speaks once, when the match is over,** not also for the last round.
- **Never the same line twice in a row** can't apply where there is only one line (round start, Abide, light attacks).
- Round lines play in Versus and Versus CPU only. Training and missions have no rounds, and online play and replays are silent, as with Avner.

## Tests

- New: `tests/neta-voice.test.js` (10 tests). All 882 tests pass, the build passes and ships his files, and the drawing test passes.
- In a real browser, every wired file loaded and started, and Abide, Burial and Catalyst spoke in training mode.

## What to play-test

- Loudness next to the music and Avner.
- The moment the drown line cuts the laugh.
- Whether 1 in 3 is right for his normals.
