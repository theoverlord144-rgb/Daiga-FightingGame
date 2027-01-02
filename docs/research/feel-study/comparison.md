# Feel study: the three games side by side, and Daiga beside them

Research only. Nothing in the engine or the game data was changed.

The per-game findings, with their tables, written-out combos and frame strips:

- [BlazBlue Central Fiction](blazblue-cf.md) (three match sets; one at 60 pictures a second)
- [Melty Blood: Type Lumina](melty-blood.md) (one match, 60 pictures a second, the cleanest source)
- [Under Night In-Birth II](under-night.md) (ten one-round matches, 30 pictures a second)

## How far to trust this

| Source | Picture | What that means for the numbers |
| --- | --- | --- |
| Melty Blood, Shiki vs the Count | 1080p, 60 a second | Frame counts good to about 1 frame. |
| BlazBlue, Hakumen vs Es | 720p, 60 a second | Frame counts good to about 1 frame; a frame is dropped or doubled now and then in the busiest scenes. |
| BlazBlue, Ragna vs Naoto and Tager vs Hazama | 480p, 30 a second | Every count good only to within 2 game frames. Used for combo routes, flow and the grappler. |
| Under Night, Kaguya | 480p, 30 a second | Every count good only to within 2 game frames. One player winning quickly, so it is not a fair picture of that game's neutral. |

Tags used everywhere: **measured** = counted on single frames or read off the screen; **estimated** = read off a small picture or rough pixels; **inferred** = reasoned, not seen.

Each game was measured in its own pass. I then re-counted one hit pause per game on the saved frames (BlazBlue's 10-frame kick, Melty Blood's 9-frame counter hit, Under Night's 8-video-frame counter hit) and all three agreed. The rest of the figures are the passes' own counts and were not re-counted.

The Daiga column is read from its data files (`data/system/*.json` and the character files), not measured on screen. Distances are turned into character heights using "a standing fighter is 55% of the screen's height at rest", which is what the camera setting's own note says.

## The numbers

### Size and speed

| Thing | BlazBlue | Melty Blood | Under Night | Daiga now |
| --- | --- | --- | --- | --- |
| Standing fighter, share of screen height | 0.39 (Es) to 0.61 (Tager); Hakumen about 0.5 (estimated) | 0.53 to 0.56 (measured) | 0.51 (measured) | 0.55 |
| Round start gap, in character heights | about 1.4 to 1.7 (estimated) | about 1.6 (measured) | 1.75 (measured, one frame) | 1.3 |
| Round start gap, share of screen width | about 0.37 (estimated) | 0.51 (measured) | 0.50 (measured) | 0.40 |
| Dash, character heights a second | not measurable | about 5 (estimated) | about 3.3 (estimated, one instance) | about 5 for the 12-frame dash |
| Jump: frames in the air / peak in character heights | about 40 / 0.85 (estimated) | about 30 / 0.7 to 1 (estimated) | about 42 / 0.85 (air time measured) | 38 / 0.8 |
| Camera: widest view against closest | about 25% apart (estimated) | about 0.78x (estimated) | fixed, no zoom (measured) | 0.77x |
| Start of round to first contact | 0.2 to 2 s | 0.5 to 1.5 s | 0.7 to 1.5 s | not measured |

Walk speed and stage width could not be measured in any of the three games: nobody walks for long, and no camera ever showed both walls.

### The hit pause (both fighters frozen)

| Hit | BlazBlue | Melty Blood | Under Night | Daiga now |
| --- | --- | --- | --- | --- |
| Light / small | no clean example | none isolated; counter-hit light 9 | 4 to 6 | 8 to 11 |
| Medium | 10 (two instances, measured) | 7 (two instances, measured) | 8 to 10 | 8 to 15 |
| Heavy / big | 8 to 11; a character's signature hits about 15 | 9 to 11; big special 14 or more | 10 to 12 | Augustus and Neta 12 to 13; **Avner 20 to 25** |
| Counter hit | 9 to 10 on a medium, about 12 on Tager's heavy | 9 on a light | about 16 (one instance) | the move's pause + 3 |
| On block | not separated | 8 to 10, about the same as on hit | 6 to 10 | same as on hit |
| Attacker and defender released together | yes | yes (5 hits checked) | could not tell finer than 2 frames | yes |
| Screen shake on ordinary hits | none seen | none seen | none seen | none on lights, 3 px mediums, 6 px heavies, over 8 frames |

### Hit and block effects

| Thing | BlazBlue | Melty Blood | Under Night | Daiga now |
| --- | --- | --- | --- | --- |
| Spark size, in character heights | about 1 to 1.2, growing through the whole pause (estimated) | heavy: a sphere about 1.1, a four-point star and a beam across the whole screen (measured) | small about 0.4, big 0.8 to 1, counter about 1.3 plus a ring (estimated) | about 0.8 light, 1.0 medium, 1.1 heavy |
| Spark life, frames | 12 to 13 | 13 to 20 | 8 to 12 | about 15 light, 18 medium, 20 heavy |
| Block effect | disc about 0.7 tall, 11 frames | disc about 0.75 tall, 10 to 12 frames | disc about 0.7 tall | about 0.7 tall, **30 to 36 frames** |
| Counter hit signal | the fighter who was hit is drawn solid red for the whole pause | the same: solid red for the whole pause; the word is small | a red burst about 1.3 tall plus a ring | spark one size up, a 2-frame white flash (the same as any hit), a small camera push |

### Combos and flow

| Thing | BlazBlue | Melty Blood | Under Night | Daiga now |
| --- | --- | --- | --- | --- |
| Ordinary combo, hits | 10 to 23 | 11 to 28 | 5 to 23 | Jay's Avner route 17; Augustus's core combo 9 |
| Ordinary combo, seconds | 4 to 10.5 | 3.4 to 8.7 | 1.5 to 4.7 | forced out at 8 s (`techOutAt` 480) |
| Ordinary combo, share of a life bar | a fifth to a third (estimated) | 22% to 31% (measured) | 16% to 30% (estimated) | Jay's Avner route 30% |
| Damage scaling | by hits 8 to 10, each hit does about half of the first (measured on one combo) | not read | not read | 8% less per hit: about half by hit 8 |
| Time between hits in a chain | 18 to 20 frames, over half of it pause | medium to heavy 19 to 22; light to light 11 | 18 to 22 on the ground, 26 to 28 in the air | not measured |
| Share of a round spent inside combos | about half (estimated) | about 65% (estimated) | 40% to 65% (estimated) | not measured |
| Last hit of a combo to the next contact | 1 to 2.5 s | 1.7 to 2.6 s | not read | not measured |
| Round length | 29 to 69 s | 47 to 72 s | 24 to 40 s | not measured |

### Big moments and the interface

| Thing | BlazBlue | Melty Blood | Under Night | Daiga now |
| --- | --- | --- | --- | --- |
| Camera push on a hit | none; the camera stays calm | about 1.2 to 1.3x on a heavy (3 frames in, held for the pause); about 2x with a 28-frame portrait on the launcher | none | only on counters, launches / knockdowns, supers, KO |
| The stage during a power-up or super | half brightness for the whole Overdrive (about 8 s once) | black screen for the cinematic super, about 2.5 s | a quarter to a third darker for 14 to 20 frames | supers: already darkened to about a fifth of its brightness for the freeze; Riteful: not darkened |
| KO | about half a second frozen, banner 1.3 to 1.6 s, 7.5 s to the next round | 51 to 97 frames near-frozen, then about 88 frames slow | banner 1.8 s, no hard freeze | 30 frames frozen, then 24 game frames at about a third speed |
| Round intro before control | about 5 s | about 3.4 s (players may move during it) | 0.6 s banner | 1.7 s |
| Life bar | red slice stays through the combo, lingers about 1 s, then shrinks | stays the whole combo, clears about 1.3 to 1.6 s after | not read | already the same: holds during the combo, then drains |
| Combo counter | running damage under it | hits and damage | hits and damage | already shows hits, damage and scaling |
| Animation | few drawings: wind-up 2 to 4 frames each, the swing as a separate smear, the hit drawing held through the pause; idle a new drawing every 7 frames | about 3 poses of 1 to 3 frames, a 2 to 3 frame smear, one pose held through the pause | smear solid for about 2 game frames, fading over 6 to 8 | Jay's style rule says the same thing |

## What all three games share

1. **No screen shake on ordinary hits.** None was seen in any of the three, on lights, mediums, heavies or blocks. The weight comes from the pause and the size of the spark.
2. **A pause of about 7 to 12 frames for nearly everything.** The spread between a medium and a heavy is small (2 to 4 frames). Only a character's signature hits, big specials and counter hits go to 14 to 16.
3. **Sparks about as tall as a fighter.** They are layered (a flash, a shape, lines) and last about as long as the pause plus a few frames.
4. **A steady drum beat in combos.** A new hit lands every 18 to 22 frames on the ground, and about half of that is pause.
5. **Combos are long but not deadly.** 10 to 25 hits, 4 to 10 seconds, a fifth to a third of a life bar, with the first few hits doing most of the damage.
6. **A combo ends next to the victim.** The next contact comes within about 1 to 2.5 seconds, so a round is mostly combos and the guess right after one.
7. **Big moments change the whole screen's colour.** The stage goes dark or black, and a counter hit paints the victim solid red. The camera mostly stays calm (Melty Blood is the exception).
8. **Few drawings, held hard.** Short wind-up drawings, a smear, and one hit drawing held through the pause.

## Where they differ

- **Camera.** BlazBlue and Under Night keep the camera still and let colour do the shouting. Melty Blood pushes the camera in on heavies and launchers and cuts in a portrait mid-combo. This is the biggest style choice among the three.
- **Pause length by strength.** Under Night's small hits are very short (4 to 6 frames), which makes its chains rattle; BlazBlue keeps even its weaker hits near 8 to 10, which makes every hit land like a stamp.
- **Round pacing.** BlazBlue takes 5 seconds to start a round and 7.5 seconds between rounds; Under Night starts in 0.6 seconds and Melty Blood lets players move during the banner.
- **Effects.** Melty Blood's beams cross the whole screen; Under Night's small sparks are under half a fighter tall.

## Where Daiga already sits inside the band

These need nothing, as far as this study can tell:

- **Fighter size, dash speed, jump height and air time, camera zoom range.** All inside the range of the three games.
- **Damage scaling and combo length.** The 8% per hit and the 8-second limit land where BlazBlue's measured combo does, and Jay's 17-hit, 30% route is a typical reference combo.
- **Spark sizes and lives.** About a fighter tall and 15 to 20 frames, as in the reference games.
- **Life bar trail and combo counter.** They already behave as the reference games' do.
- **Animation style.** Jay's rule (short wind-ups, a smear, the longest hold right after the hit) is what all three games do.

Where Daiga sits outside the band is the subject of [recommendations.md](recommendations.md).

## What was skipped, and why

- **Walk speed and stage width** in all three games: no usable footage.
- **Real frame data** (startup, active, recovery): video does not show the button press. Only "first visible movement to contact" and gaps between chain hits are given in the per-game files.
- **Sound:** only loudness and timing could be read. Music and voices cannot be separated from hit sounds, and in two of the recordings the sound seems to run a few frames late, so nothing is claimed beyond "the hit sound lands within a few frames of the pause starting".
- **Daiga on screen:** Daiga's column is from its data files. Its chain rhythm, share of time in combos and round length would need recorded matches measured the same way.
- **Coverage:** most figures rest on 2 to 3 instances from about a dozen closely studied stretches per game. This is not a survey of every round.
