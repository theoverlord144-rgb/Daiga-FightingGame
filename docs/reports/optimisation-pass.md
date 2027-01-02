# Optimisation pass (Dec 31)

Jay asked for a pass over the frame drops, the camera jitter and the background jitter on the new stages. Nothing in
the rules changed: every change is in drawing, loading or the screen loop. A fight plays out exactly as before.

## What I found (measured, not guessed)

I wrote a measuring tool (`node scripts/perf-run.mjs`, below) that plays a real CPU-vs-CPU match in a hidden browser
at 1920 x 1080 with the real stage and HUD, times every frame, and says which pictures and which code were slow.

1. **Frame drops: pictures being unpacked in the middle of a fight.** This was nearly all of it. A character's
   drawings are stored as big sheets (Avner's take 1.3 GB once unpacked, Neta's 850 MB, one Neta sheet alone 54 MB).
   The browser unpacks a sheet the first time one of its drawings is needed, then throws it away again to save memory,
   then unpacks it again next time. Each time stalled a frame by 10 to 60 ms (a frame has 16.7). The same happened
   with the stage's crowd, living background and merchant, and with the HUD's flame.
2. **Frame drops: flat-colour copies made every frame.** The cast shadow, floor reflection tint, afterimages, hit
   flash and room colour each made a fresh flat-coloured copy of the fighter's drawing every single frame. That was
   the largest steady cost in a fight.
3. **Frame drops: looking pictures up.** Every drawing of every frame searched the whole list of the game's picture
   files (thousands) by name. Small each time, but thousands of times a second, and it made garbage the browser has to
   stop and clean up.
4. **Frame drops: Player 2's colour.** The second colour of a sheet was worked out on the frame the sheet was first
   used (up to 200 ms for a big sheet).
5. **Background jitter.** Painted stage layers were snapped to whole pixels. The fighters are not. As the camera
   glided, each layer stepped by itself against the fighters and the other layers; under the camera zoom a step was 2
   to 3 screen pixels. That is the shimmer on Sheol Circuit and Desert Market.
6. **Camera jitter.** The camera's zoom, its rise on jumps and its push-in were moved once per picture drawn, while
   the fighters and the camera's sideways follow move once per game frame. On a 120 Hz screen the zoom ran twice as
   fast as intended, and on any screen it went uneven whenever a picture was drawn without a game step.
7. **Hitching on 60 Hz screens.** A screen's frames arrive a hair early or late. The loop that turns screen time into
   game frames then sometimes ran no game frame on one picture and two on the next: a hitch in everything that moves.

## What I changed

- **Fighters' drawings are got ready when the fight starts** (`WARM` block in `fight-renderer.js`). Every drawing of
  both fighters, in file order (stance and movement first), then the universal effects, then their own effects, is
  unpacked off to the side and kept as its own small ready-to-draw copy; Player 2's colour is made there too. It takes
  about 10 seconds in the background, starting with the fight's first picture. Up to 1,000 MB is kept
  (`camera.json` `render.sheetMemoryMB`; half that on a machine with 4 GB or less); past it a sheet is drawn as before.
  The copies are let go when a fight with other fighters begins.
- **Stage moving pictures are streamed like a film** (`stage-renderer.js`): each crowd, living background and one-time
  event keeps only the drawing showing and the next second of drawings ready, unpacked on another thread, and lets
  them go once shown. The drawings a cheer can start on are kept for good so a cheer never waits. A drawing that is
  late shows the previous one; nothing stalls. Still pictures are kept ready (`render.stageMemoryMB`, 350).
- **The HUD's flame and lantern drawings** are kept ready too.
- **Flat-colour copies are made once and kept** (the 160 used most lately).
- **Picture lookups remember their answer** (fighters, effects, stages, HUD, brush font, portraits).
- **Recolouring is faster**: each colour of a sheet is worked out once, not once per pixel.
- **Stage layers are placed exactly**, never on whole pixels (tiles overlap by half a pixel so no seam shows).
- **The camera's zoom, rise and push-in move once per game frame**, like everything else.
- **The loop smooths screen timing** (`createPacer` in `src/ui/loop.js`): a frame within 3% of 60 Hz (or of 120 Hz,
  or a missed frame) counts as exact, and the difference is kept and paid back, so the game still runs at real time.

## Numbers (hidden browser, no graphics card, CPU vs CPU; your machine will read lower but the shape holds)

| | Before | After |
| --- | --- | --- |
| Sheol Circuit, Avner vs Neta: average drawing time | 3.88 ms | 0.99 ms |
| ... worst 5% of frames | 26.8 ms | 5.1 ms |
| ... slowest single frame | 213 ms | 34 ms |
| ... frames over 8 ms, of 2,400 | 91 | 10 |
| ... single pictures that took over 2 ms to draw | 535 | 13 |
| Desert Market, Augustus vs War'Teun: average | 3.51 ms | 1.65 ms |
| ... frames over 8 ms, of 2,400 | 310 | 20 |
| Desert Market, Avner vs Neta (after only): average / frames over 8 ms of 3,000 | | 1.18 ms / 9 |

("Before" for Desert Market was taken part-way through the work, so the true before was worse.)

## Decisions

- **Memory for smoothness.** Keeping drawings ready costs memory: up to about 1 GB for the fighters plus the stage.
  With no limit the hidden browser ran out of memory and crashed on Desert Market, so there are limits, and I tested
  the heaviest pair (Avner and Neta) on the heaviest stage at a higher limit than the one I set.
- **The real cure is smaller sheets.** Most sheets are stored far larger than the game draws them, with a lot of empty
  space round each drawing (a third to a half of every sheet is empty). Shrinking and trimming them when they are cut
  would cut memory and loading several times over and make all of this unnecessary. That is a bigger job touching
  every cutting tool, so I have not done it; say the word.
- I tried lowering how much the thinking CPU may think per frame. It lost its launcher combo test, so I put it back.

## What I could not fix or see

- I have not watched it on your screen. Everything above is measured in a hidden browser without a graphics card.
- A move used in the first ~10 seconds of a fight, before its drawings are ready, can still stall once.
- On a 144 Hz or 75 Hz screen, 60 game frames can never divide evenly into the screen's frames. The only cure is
  drawing in-between positions, which the game does not do.
- The thinking CPU (Expert / Master) costs up to about 10 ms on its worst frames. Average 0.2 ms.
- "The camera jitters in certain areas": I fixed the two causes I could prove. If it still happens, tell me where on
  the stage and what the fighters were doing.
- `node scripts/baseline.mjs --check` fails because the saved baseline still lists Malik (known, older than this).

## Tests

`npm test`: 1,066 pass (one new: the loop's pacing on 60 / 59.94 / 120 / 144 Hz screens). `npm run build` passes.
`node scripts/draw-smoke.mjs`: OK for every character. Real-screen pictures of Sheol Circuit, Desert Market and Dusk
Terrace looked at: stage, crowd, merchant, HUD and fighters all draw as before.

## The measuring tool

`node scripts/perf-run.mjs [--stage sheol-circuit] [--p1 avner --p2 neta] [--frames 3000] [--wait]` with the dev
server running. `--wait` starts the match only when every drawing is ready (the steady state); without it you see the
start of a fight. `--pal2 0`, `--noshock`, `--nohud`, `--top N` narrow things down. It prints average and worst frame
times, late screen frames, the slowest frames with what was happening, the slow pictures by name, and the functions
that cost most.

## What to play-test

1. Sheol Circuit and Desert Market: walk and dash from wall to wall. The background should glide with no shimmer and
   no seams between repeated pieces.
2. A long match with lots of different moves, Player 2 in colour 2: the first use of a move should no longer hitch
   (after the first ten seconds).
3. Jump and super jump: the camera's rise and the zoom in and out should be even.
4. Big hits on Sheol / Desert Market: the crowd's cheer should start without a stall. Watch for a crowd or the
   merchant freezing on one drawing for a moment (that would be a drawing arriving late).
5. A rematch, and going back to pick other fighters: no long pause, and memory should not keep growing.

## Later the same day: two freezes and the start of a fight

Jay hit two freezes after the pass. Both were mine.

1. **Picking Sheol Circuit or Desert Market froze the game.** The streamed moving pictures let a drawing go once it
   was shown, but "the last drawing that was ready" could be one already let go, and drawing that stops the game.
   Stage select hit it at once because its clock does not start at the beginning. Fixed: a stand-in drawing is kept
   until another takes its place. Reproduced in a hidden browser without the fix (it stops with the error), and
   passing with it.
2. **Picking Augustus froze the game.** His Awakening card plays a small demonstration with its own fight renderer,
   and that set off the "get every drawing ready" work on the select screen, which at the time unpacked sheets on the
   game's own thread: seconds of stall. Fixed twice over: the warm-up only runs for a real fight now, and it no
   longer unpacks anything on the game's thread.

Measuring the START of a fight (which I had not done: the first numbers were all taken after the warm-up) showed
the warm-up itself stalled the game badly, up to 2.9 seconds in one go. My earlier line "about 10 seconds in the
background" was wrong.

What it is now: the whole job (fetching each sheet, unpacking it, trimming every drawing to its own edges,
recolouring Player 2) is done by two helper threads (`src/render/warm-worker.js`). The game's own thread only
receives finished drawings. Trimming also means both fighters and the effects now fit in the memory limit, where
before about half did. Two things were tried on the way and dropped: doing the work on the game's thread in small
turns (it still stalled the game), and a trick to keep the copies on the graphics card (no gain).

Numbers, and an honest caveat: during these last measurements another game was running on this machine and every
figure was 2 to 4 times worse than in the afternoon, with the warm-up on or off. So I can't give a clean
before / after for the evening's work. What the figures do show: with the helpers, the game's thread is idle for
over 40% of the time during the first 25 seconds of a fight, the longest stall in that stretch was about 0.1 to
0.16 s (2.9 s before the rework), and nothing stops. On the dev server the helpers are slow while a fight is running
(over a minute to get everything ready); until a sheet is ready the game draws it the old way.

Checked by driving the real game with real key presses in a hidden browser: title → Training → pick Augustus → his
Awakening card → opponent → stage → fight: no error, no freeze. Both new stages on stage select: 400 drawings each,
no stop. The first few seconds of character select were slow in the last two runs (while the other game was
running); not seen in the earlier runs. Tests 1066 pass, build passes, drawing smoke test passes.

Needs measuring again on a quiet machine: `node scripts/perf-run.mjs --wait`, then the same with `--nowarm`.
