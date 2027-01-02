# Sheol Circuit

Jay, Dec 30. Brief: `data/stages/sheol-circuit/README_Sheol_Circuit.md` (with its `stage.json`), from
`Sheol_Circuit_Stage.zip`. This replaces the first, half-built version made from the live-layers zip alone.

## What is in

The whole stage, in the brief's order, back to front:

1. The still painting: floor, pit wall, far crowd, screens, rig, gallery.
2. The living background over its top part (60 pictures, 5 game frames each, loops).
3. The front-row crowd in three sections (left, centre, right). Each loops its calm drawings (30 pictures, 10 frames
   each), the three starting on different drawings so they are out of step.
4. The floor haze (24 pictures, 5 frames each, loops) at 45%, behind the fighters.

**The crowd cheers.** On a super, a heavy hit, a launcher, a knockdown, a crumple, a counter hit, a Witness counter
and the KO, all three sections play their cheer once and go back to calm. A cheer cuts straight in at its frame 8 (the
brief's fast reaction); a new big moment during a cheer jumps it back to frame 12. Which moments count is a list in
the stage file (`crowd.on`), so it can be thinned out without touching code.

New for any stage (drawing only, the rules never see it): a painted layer can be a looping set of numbered pictures
(`frames`), can sit left or right of the middle (`x`), and can have a second set played once on big moments (`cheer`).

## What I decided

- **Size: 6% bigger than the brief.** The brief's scale leaves the painting about 20 px short of each stage wall,
  because our camera shows more than the brief assumes (Jay's Dec 25 framing). I used the smallest size that reaches
  both walls (0.252 game px per painting px; the brief's works out to 0.238). The floor line is the brief's (row 1746).
- **Under the painting.** At the widest zoom the camera sees a little below the painting's bottom edge (about 20 px at
  the very bottom of the screen). That strip is filled with the floor's dark colour.
- **The front row is stored at half size.** As delivered it is 270 pictures, 200 MB on disk and about 700 MB in
  memory once loaded, on a computer that has been running out of memory today. At half size it is 46 MB on disk and
  about 180 MB in memory. On a 1080p screen at the normal zoom that is slightly softer than the full pictures would
  be. `node scripts/sheol-prep.mjs <unpacked zip folder>` does this; changing it to keep full size is one line.
- **The haze is not tinted.** Its pictures are already pale lavender, so it is only made 45% see-through.
- **Time up does not trigger a cheer**, only a KO.
- The old `Sheol_Circuit_Live_Layers.zip` is still in `data/stages/` (the new zip replaces it; it can be deleted).

## Not built (the brief lists these as engine work for later)

- The live match on the three screens (they stay blank), the camera pan up the tall stage, the round-intro pan down
  from the gallery, floor reflections.

## Tests

- `npm test`: 1048 pass. New: a moving picture shows each drawing for its hold and loops; a crowd piece loops calm,
  cheers once from the cut-in drawing and returns to calm on its first drawing; every picture a stage file names is on
  disk.
- `npm run build` passes.
- Seen on the real screen (headless Edge, training, Avner vs Neta): painting, front row, haze in place; after a heavy
  hit the front row was in its cheer drawings. Draw time was a few ms a frame once loaded. Not seen: the cheer's
  return to calm, the join between the three sections up close, the stage at the widest zoom and in the corners.
- **Loading is slow the first time**: the stage has 355 pictures. With the computer short of memory it took well over
  20 seconds before everything showed; the painting now loads first so the floor is never black for long.

## To play-test

- Does the front row line up with the rail and wall, and do the three sections join cleanly?
- Is the cheer too frequent? Every heavy hit sets it off as the brief asks.
- Walk to each corner and far apart: any edge of the painting showing?
- Is the stage the right size against the fighters (it is 6% over the brief)?

## The look: shadows, reflections, lighting (Jay, later Dec 30)

Jay: the shadows were cast up the pit wall and the wrong length; the stage needs colour grading, reflections and
lighting. All drawing only, and all numbers are in `data/stages/sheol-circuit.json`, so each can be tuned or switched
off (delete the block) without code. Any other stage can use the same blocks.

- **Shadows.** This stage now has its own shadow numbers. The lights hang behind and above, so each shadow falls
  toward the viewer, short (13% of the fighter's height), and no longer climbs the wall. The rig hangs over the middle
  of the stage, so shadows lean outward the further a fighter stands from the middle.
- **Reflections.** The floor is polished, so each fighter is mirrored under their feet: faint (22%), a bit over half
  height, washed toward the floor's violet, fading as they jump. Only fighters are mirrored, not effects or projectiles.
- **Lighting on the fighters.** Their drawings are multiplied by a pale violet, so they are a little darker and
  cooler, like the room, in place of the flat bright studio colours. The rim light is the stage's violet.
- **Corners.** The corners of the fight fall off into dark violet, so the eye stays on the middle. The HUD is not
  affected.

Decided by eye from one still picture; every number is a first guess.

Tests: `npm test` 1048 pass, build passes, `draw-smoke.mjs` OK. Seen on the real screen standing at round start
(Edge): fighters sit in the room's colour, no shadow on the wall. **Not properly seen:** the shadow and the reflection
themselves. Only about 30 px of floor shows under the feet at the normal zoom and the training hint bar covers part of
it, so I could not judge their strength; nor jumps, the corners, or the lean.

To play-test: turn the training hints off and look at the floor under the feet. Are the shadow and the reflection the
right length and strength? Is the violet on the fighters too much, too little? Do attack effects still read against
the darker corners?
