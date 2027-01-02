# Feel study: recommendations for Daiga

Recommendations only. Nothing here has been built or changed; Jay decides what goes in.

Ranked by how much difference I expect each to make to how the game feels in the hands. The evidence for each is in [comparison.md](comparison.md) and the per-game files. "Setting" says where the number lives today; "needs building" means no setting exists yet and a small drawing-only addition would be needed.

Tags: **measured**, **estimated**, **inferred**, as in the other files. Every suggested number is a starting point to play-test, not a finding.

## Summary

| # | Change | What the reference games do | Suggested number | Setting |
| --- | --- | --- | --- | --- |
| 1 | Even out the hit pause, and bring Avner's heavies down | 7 to 12 frames for almost every hit; 14 to 16 only for signature hits (measured) | lights 8, mediums 10, heavies 12 to 13, launchers and big specials 14 to 16 | each move's `hitstop` in the character files |
| 2 | Try ordinary hits with no screen shake | none seen in any of the three (measured, not seen) | medium 0, heavy 0 to 2; keep knockdown and bounces | `effects.json` `impact.shake` |
| 3 | Paint the victim of a counter hit a solid colour for the whole pause | BlazBlue and Melty Blood both do exactly this (measured) | solid red (or Daiga's own colour) for the length of the pause | needs building; nearest is `impact.flash` |
| 4 | Shorten the block effect | 10 to 12 frames (measured) against Daiga's 30 to 36 | try 14 to 18 frames | `effects.json` `blockFx.sets` holds |
| 5 | Darken the stage while Riteful (supers already do it) | half brightness for a whole Overdrive; a quarter to a third darker for an EX flash (measured) | about 80% brightness while Riteful | needs building |
| 6 | A longer KO moment | 0.5 to 1.6 s frozen, then up to 1.5 s slow (measured) | freeze 45, slow motion 40 frames | `match.json` `koHitstop`; `effects.json` `slowMotion.ko.frames` |
| 7 | A small camera push on heavy hits | only Melty Blood: 1.2 to 1.3x for the pause (estimated) | 0.08 to 0.12 | `camera.json` `punch` (a new kind for heavies needs building) |
| 8 | A slightly wider round start | 1.4 to 1.75 character heights (measured / estimated) against Daiga's 1.3 | `round_start_distance` 1050 to 1150 | `movement.json` |
| 9 | Measure Daiga itself the same way | | | a study, not a change |

## 1. Even out the hit pause, and bring Avner's heavies down

**What the games do.** Nearly every hit pauses both fighters for 7 to 12 frames: BlazBlue medium 10, sweep 8 to 9, slashes about 11; Melty Blood medium 7, heavy 9 to 11; Under Night big normals 10 to 12 (all measured). The step from a medium to a heavy is only 2 to 4 frames. Only signature hits, big specials and counter hits reach 14 to 16.

**Daiga now.** Augustus and Neta are already there (lights 8 to 9, mediums 10 to 12, heavies 12 to 13). Avner is not: his heavies and S normals pause for 20 to 25 frames and one medium for 15. That is about twice the longest ordinary hit found in any of the three games, and it is the largest single gap this study found.

**Why it matters.** The pause sets the drum beat of a combo. In the reference games a hit lands every 18 to 22 frames and about half of that is pause. A 25-frame pause in the middle of a chain breaks the beat and makes the whole string feel slower than it is. A long pause reads as "a special moment"; if every heavy has one, none does.

**Suggested.** Lights 8, mediums 10, heavies 12 to 13, launchers and a character's big special hits 14 to 16, and keep 20 or more for things that should stop the room (charged 5H, a super's last hit). For Avner that means 5H, 5S and the other 20 to 25 values coming down to 13 to 16. The pause freezes both fighters equally, so frame advantage does not change; only combos whose timing was found by feel would need a re-check.

**Where.** Each move's `hitstop` in `data/characters/<id>/<id>.toska.json` (the HIT SETTINGS page edits it).

**Confidence.** High that Avner is outside the band (measured against data). The exact targets are a judgment.

## 2. Try ordinary hits with no screen shake

**What the games do.** None of the three shakes the screen on a light, medium or heavy hit, or on block. Three instances were checked in BlazBlue, and normals, heavies and blocks in Melty Blood; Under Night showed none. Tag: measured as "not seen", which is weaker than a count.

**Daiga now.** Mediums shake 3 px and heavies 6 px, fading over 8 frames.

**Why it matters.** A still screen during the pause is what makes the reference games read "clean": the eye stays on the frozen pose and the growing spark. Shake on every medium competes with that and makes fast strings look noisy.

**Suggested.** Medium 0, heavy 0 to 2, and keep 6 for knockdowns, wall bounces and ground bounces so the shake means "something big happened".

**Where.** `data/system/effects.json` `impact.shake`. It is drawing only and one edit to try or undo.

**Confidence.** Medium. It is a cheap experiment, and a matter of taste: Jay's speed reference (a tag fighter) is a shakier game than these three.

## 3. Paint the victim of a counter hit a solid colour for the whole pause

**What the games do.** BlazBlue and Melty Blood both draw the fighter who was counter-hit as a solid red silhouette for the entire pause (measured, 9 to 12 frames). The word COUNTER is small; the colour is the signal. Under Night uses a red burst 1.3 fighters tall instead.

**Daiga now.** A counter gets a bigger spark, 3 more frames of pause and a small camera push. The fighter hit flashes white for 2 frames, the same as on any hit.

**Why it matters.** A counter hit is the moment the attacker must change what he does next. Colouring the body is read without looking away from the fighters, which a word or a bigger spark is not.

**Suggested.** A flat red (or a colour of Daiga's own) over the victim for the length of the pause on counter hits, and a second colour for a Witness counter.

**Where.** Needs building (drawing only). The nearest existing thing is `impact.flash` in `effects.json`, which would gain a colour and a "for the whole pause" option for counters.

**Confidence.** High that both games do it; medium on how much it adds, since Daiga's counters are already marked three ways.

## 4. Shorten the block effect

**What the games do.** The block disc is about 0.7 of a fighter tall and gone in 10 to 12 frames in BlazBlue and Melty Blood (measured).

**Daiga now.** The size matches (about 0.7). The light and medium sets last 30 frames and the heavy 36, about three times as long.

**Why it matters.** In a blocked string a new hit arrives every 18 to 26 frames in the reference games. An effect that lasts 30 is still on screen when the next one starts, so blocked pressure looks busier and slower than it is.

**Suggested.** Try 14 to 18 frames by holding each drawing 1 frame where it now holds 2. These are Jay's own brief's holds, so this is only worth doing if blocked strings look cluttered to him.

**Where.** `data/system/effects.json` `blockFx.sets` (`in` / `out` holds). Drawing only.

**Confidence.** Medium.

## 5. Darken the stage while Riteful

**Correction, Jan 1:** the first version of this item said Daiga does not darken the stage for supers. It does: during a super's freeze the stage is drawn at about a fifth of its brightness and the other fighter at under half. I found this while building the Absolve effect. Only the Riteful half of this item stands.

**What the games do.** BlazBlue drops the stage to about half brightness for the whole of an Overdrive (about 8 seconds in one case, measured). Under Night darkens the play area by a quarter to a third for the 14 to 20 frames of an EX flash (measured). Melty Blood goes to a black screen for its cinematic super.

**Daiga now.** The super freeze already darkens the stage, with speed lines, a camera push and (for Augustus) a film. Riteful shows an aura and a portrait stinger; the stage does not change.

**Why it matters.** It is the cheapest way to say "the rules are different right now". It also makes fighters and effects pop, because they stay bright over a dark room.

**Suggested.** A light 80% brightness for as long as a fighter is Riteful, so both players can see the window.

**Where.** Needs building (drawing only, in the stage drawing).

**Confidence.** High that all three do it; the numbers are a judgment.

## 6. A longer KO moment

**What the games do.** BlazBlue freezes about half a second and holds its banner 1.3 to 1.6 s. Melty Blood holds a near-freeze for 51 to 97 frames and then runs about 88 frames slow (measured).

**Daiga now.** A 30-frame freeze, then 24 game frames at about a third speed (roughly 70 frames on screen).

**Suggested.** Freeze 45, slow motion 40 game frames. Small, and only worth it if the current KO feels abrupt.

**Where.** `data/system/match.json` `koHitstop` (this one is a rule, so replays made before the change would no longer match); `data/system/effects.json` `slowMotion.ko.frames` (drawing only).

**Confidence.** Medium.

## 7. A small camera push on heavy hits

**What the games do.** Only Melty Blood: the camera moves in about 1.2 to 1.3x within 3 frames on a heavy and holds for the pause (estimated). BlazBlue and Under Night keep the camera still.

**Daiga now.** Pushes exist for counters (0.1), launches and knockdowns (0.06), supers and KO, and heavy blocks (0.06). An ordinary heavy hit has none.

**Suggested.** If Jay wants Melty Blood's punch: 0.08 to 0.12 on heavy hits. If he wants BlazBlue's calm: leave it. Do this or recommendation 2's shake, not both at full strength.

**Where.** `data/system/camera.json` `punch`; a kind for plain heavy hits would need building.

**Confidence.** Low: it is one game of three, and a style choice.

## 8. A slightly wider round start

**What the games do.** 1.4 to 1.75 character heights apart (Melty Blood and Under Night measured, BlazBlue estimated). Daiga starts at about 1.3.

**Suggested.** `round_start_distance` 1050 to 1150 (now 900) gives 1.5 to 1.65. Jay matched the present framing to his own screenshots on Dec 25, so treat this as the weakest item here.

**Where.** `data/system/movement.json`.

**Confidence.** Low.

## 9. Measure Daiga the same way

Three things in the comparison have no Daiga number because they can only be read from play: the time between hits in a chain, the share of a round spent inside combos, and the time from a combo's last hit to the next contact. The reference games sit at 18 to 22 frames, about half to two thirds, and 1 to 2.5 seconds. Recording two or three Daiga matches and counting them the same way would say whether Daiga's pacing, not just its numbers, matches.

## What I would not change

The study found these already inside the reference band: fighter size on screen, dash speed, jump height and air time, camera zoom range, damage scaling per hit, the combo time limit, spark size and length, the life bar's damage trail, the combo counter's damage readout, and the animation timing rule. See the last table of [comparison.md](comparison.md).

## Limits of these recommendations

- Daiga's side is read from data files, not seen on screen.
- Most reference figures rest on 2 to 3 instances each.
- Two of the five videos are 30 pictures a second (counts within 2 game frames).
- Nothing about sound is recommended: it could not be analysed beyond loudness.
- None of this has been play-tested. Items 1 and 2 are the ones I would try first, because both are quick to try and quick to undo.
