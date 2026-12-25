# The audio mix

Jay's brief, Dec 13 ("Daiga: Audio Mix"). Built on the branch `audio-mix`. Nothing in the fight's rules changed: every
file touched is sound, settings or a data field the core carries and never reads.

## What existed before

- One player built on the browser's plain `<audio>` element: one looping song, menu sounds, hit sounds, voices.
- Two settings, Music (60%) and Sound (80%), in straight tenths. Sound covered hits, menu sounds and voices alike.
- Hit sounds picked like the hit sparks (size by damage, counters one up, slash versions, the counter sting), with a
  hand-set volume per file. Blocks silent.
- Voices on one channel per side, a new line hard-cutting the old one. Heavy normals spoke every time.
- No groups, no limiter, no panning, no pitch variation, no ducking, no stacking limits, no loop points, no fades.

## What was added

- **The player is on Web Audio now** (`src/ui/music.js`). Every sound runs: its own level (file trim plus variation),
  its pan, its group, the group's duck, the player's slider, Master, then a peak limiter on the output. Music also
  passes a low-pass filter that only closes under the pause duck. `sfx_hit`, `sfx_move` and `vo_fight` each feed a
  room send at zero, so a stage can add room sound later.
- **Nine groups** at the brief's levels (`sfx_hit` 0 dB through `music_fight` -11 dB) under three sliders plus Master.
  Fight screens (versus, training, missions) play their song in `music_fight`; menus play in `music_menu`. A song that
  carries from the title into a fight slides from one group to the other.
- **Settings:** Master, Music, Effects, Voice, 0 to 100 in fives. Music starts at 80 and the rest at 100. The sliders
  follow the loudness curve: 50 is about half as loud (-10 dB). The Effects and Voice sliders play a test sound once you
  stop changing them. Combo pitch rise is a switch (on). Old saved volumes carry over.
- **Ducking:**
  - The music dips for announcer lines, supers and the Rite Cashout, `vo_moment` lines, the final blow, and the pause
    menu (which also gets the low-pass).
  - The final blow also dips `sfx_move` and `vo_fight`.
  - Two ducks at once never add up: the deeper one wins.
- **Stacking:**
  - Three copies of any hit sound, two of any whiff, two blocks, eight hits in all (the quietest is cut), 24 sounds in
    all (the lowest priority is cut).
  - The same sound twice on one frame plays once, 2 dB louder.
  - No restart within 2 frames of itself.
  - Cuts fade over 15 ms; voice cuts over 20 ms.
- **Variation:** hits and movement sounds shift up to ±4% in pitch and ±1 dB. Several takes are never played twice
  in a row. Combo rise adds +0.5% a hit, capped at +6%. Voices, announcer, UI and music never vary.
- **Voices:**
  - Chance to speak: light 25%, medium 60%, heavy / special / super / cashout always, hurt light 40%, hurt
    medium-or-heavy always, block 15%.
  - New line kinds a character file can name: `light`, `medium`, `super`, `hurtLight`, `hurtHeavy`, `block`, `win`,
    `lose`.
  - A hurt line never cuts a moment line under 0.3 s old.
  - Select, intro, super, cashout, win and lose are moments: they dip the music.
- **How one attack sounds:**
  1. Its whiff on the first active frame, hit or not.
  2. On contact, the strength hit in its material (strike or blade); on a block, that material's block sound.
  3. Its character layer, on a hit only.

  Each move may name these in its data (`sound: { whiff, material, strength, layer }`). Whatever it leaves out is
  guessed from base damage and its hit effect.
- **Missing sounds:** a name a move asks for that the library doesn't have, or a file that isn't there, plays nothing
  and logs one line, once.
- **Panning:** by the source's place on screen, at most 35% either way. Music, the announcer and menu sounds stay
  centred.
- **Music:**
  - Songs take `loopStart` / `loopEnd` in samples; left empty, a song loops the whole file.
  - Changing song fades out over 0.4 s, then the new one starts.
  - Between rounds the music carries on.
- **Ready but silent until files come:** the announcer (round call, FIGHT, KO, time up), dash / jump / land sounds,
  bounce, parry and guard-break sounds, the Rite Cancel sound, block sounds and whiffs. Drop a file into the right
  table of `music.json` and it plays.

## Where the tunable data lives

- `data/system/mix.json`: every number in the brief (group levels, ducks, limits, priorities, variation, voice chances,
  pan, limiter, fade). Also which game moments play which library name.
- `data/system/music.json`: the sound files and their trims, the songs with their loop points, which song plays where.
- The character file's `art.voice`: the lines, and their trims. A move's `sound`: its whiff, material, strength and
  layer.

## Files that needed a trim

Measured with ffmpeg (integrated loudness, LUFS):

- **Hits:** the old volumes became trims in dB. Light Slash needed -14 dB: it was exported about 9 dB hotter than the
  heavy hit. The light and medium takes needed -9 to -12 dB. All of those are worth re-exporting quieter, so they don't
  need such big trims.
- **Avner, Dashing:** +3.5 dB. About 4 dB under his other lines.
- **Avner, Intro:** +3 dB. Same reason.
- **Menu Back:** +4 dB. It was 6 dB under Menu Confirm.
- **Midnight Riffs:** +2.5 dB. It was 2.6 dB under the other songs.
- The other voice lines and songs sit within about 3 dB of each other and were left alone.

## Calls I made

- **Character select song:** it now plays the new `Character_Select.mp3`, as does stage select, so the song doesn't
  cut between them. Its five-hit intro can't be found reliably from the waveform, so its loop point is empty: the whole
  file loops, intro included. Tell me the sample where the loop starts (or play it and tell me the second) and it's one
  number.
- **"Never the same line twice running"** applies to a line with several takes. A line with one file can still repeat:
  taken literally, Avner's single heavy line would go quiet every other time.
- **S normals** have no strength in the brief's voice table. They count as "other" and speak every time they have a
  line; none does today.
- **The "release" test sound:** the menu has no release, so the test sound plays once the slider has rested 12 frames.

## Tests

- `npm test`: 847 pass, including 21 new tests in `tests/audio-mix.test.js` covering the slider curve, ducks, every
  stacking rule, a 20-hit light combo, same-frame merging, variation, takes, panning, whiff / hit / block / layer /
  counter, the announcer and KO, and the voice chances, hurt, block, win and moment lines.
- Three old tests checked the old format (plain volumes, one Sound setting) and were rewritten to the new one with the
  same strictness.
- `npm run build` passes.
- In headless Edge against the dev server (training and versus):
  - The song decodes and plays in the fight group.
  - Hits, whiffs and voice lines route to their groups; the intro plays as a moment and dips the music.
  - Pausing dips the music and resuming brings it back.
  - A missing name logs once; both test sounds play.
  - No errors.
- The limiter caught peaks on 5 to 14% of frames: busy around voice lines and heavy hits, not constant.

## What to listen for

1. A heavy hit should be the loudest thing in a fight, with the music still easy to follow under it.
2. A long light combo: separate taps, never a smear, and the pitch climbing a little as it goes.
3. Pause mid-fight: the music drops and goes dull, then comes back on resume.
4. The intro line and any super: the music dips and returns with no click.
5. Set Music to 0, then Effects to 0, then Voice to 0: each one only silences its own part.
6. The music may now feel quiet in fights (it sits at -11 dB, plus Music at 80). If the drum and bass tracks still bury
   the hits, `music_fight` in `mix.json` is the number to lower.
7. If the box editor is open, reload it: Avner's file changed (the voice trims).
