# Neta: Riteful Catalyst and Riteful Gehenna (Dec 26)

## How they come out

The same as Avner's. Rite Cancel (R+S after a move hits or is blocked, one Rite bar) makes him Riteful for 3 seconds. The next 214 or 236 is the Riteful version, any button, for nothing more. Both are in the command list under "Riteful".

## Riteful Catalyst

- Two balls, two bolts, two puddles, two spikes. The second set is 330 brief px (90 game px) further on and 15 ticks later. By the wall it strikes at the edge.
- The body is the brief's 38 ticks, so he is free 2 frames before the first spike. (Normal Catalyst is 46 since you asked for more recovery.)
- The first spike pops them up and forward into the second, which launches higher.
- **Different:** the first bolt still hits and pulls them onto the strike point, as in normal Catalyst. The second bolt is only drawn: if it hit, it would drag them off the first spike.

## Riteful Gehenna

- Spike, sinks for 2 ticks, burns for 30, then the whole spike again.
- The first hit pops them straight up a short way. They fall slowly over the pool until the second, which sends them toward him like the normal one.
- A blocker is held in block until the second spike, as the brief says they have to block both. That leaves Neta free for a long time on block.
- If Neta is hit at any time before the second spike comes up, the pool goes.
- **Different:** it still catches airborne opponents. The brief says it shouldn't, but it also says "the same as normal Gehenna", and you had the normal one changed to catch them.
- Normal and Riteful pools share the one-pool limit.

## Settings

TRAINING menu (F2), new last page **NETA**, when he is in the fight: second set distance (330), second set delay (15), Gehenna gap (30). They are kept like the movement settings. The stun of Gehenna's first hit follows the gap, so both hits still connect from 10 to 90.

## Voice

The files for "No more waiting." and "All of it." are not in his folder. Until they are, the Riteful versions are silent. Put them in `data/characters/neta/Voices/` as `Riteful_1.mp3` and `Riteful_2.mp3` and they play.

## My first guesses

Damage 500 then 700 (Catalyst), 500 then 800 (Gehenna), and the launches and stun.

## Tests

`tests/neta-riteful.test.js` (12 new). Pictures: `node scripts/shots.mjs <folder> ne-rf`.
