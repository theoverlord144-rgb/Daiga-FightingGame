# Desert Market

Jay, Dec 31. Brief: `data/stages/desert-market/README_Desert_Market.md` (with its `stage.json`), from
`data/stages/Desert_Market_Stage.zip`. Stage file: `data/stages/desert-market.json`. It shows in stage select.

## What is in

The whole stage, in the brief's order, back to front:

1. The still painting: slab, store, stalls, town, sky.
2. The living background over its top part (60 pictures, 5 game frames each, loops): flags, awnings, lanterns, dust.
3. The townspeople, left group and right group. Each loops its calm drawings (68 and 56 pictures, 5 frames each).
4. The ice merchant, above the townspeople and behind the fighters.

**The townspeople cheer.** On a super, a heavy hit, a launcher, a knockdown and the KO, each group plays its cheer once
and goes back to calm. As the brief asks: the cheer starts at its frame 11 (past the still opening), a new big moment
during a cheer jumps it back to frame 14, the group nearer the hit starts first and the other 9 frames later, and
every change between calm and cheer is blended over 3 frames.

**The ice merchant arrives once.** From the first frame of the game he rides in from the right (10 s), gets down and
sets up his stall (20 s), then loops his selling drawings for good. The hand-over between the three sets is blended
over 3 frames.

**Shadows fall to the right.** The stage's light is on the left, so the fighters' cast shadows lean right, in a warm
dark brown instead of black.

New for any stage (drawing only, the rules never see it):

- a painted layer can be a `sequence`: sets of numbered pictures played once each in order, the last one looping;
- picture names can have three digits (`pad`);
- crowd pieces cheer one after another, nearest the moment first (`crowd.stagger`), and blend in and out (`crowd.fade`).

Sheol Circuit is unchanged by this (it has no stagger or fade in its file; they can be added there with two numbers).

## What I decided

- **Size: 15% bigger than the brief.** At the brief's scale the painting is about 64 px short of each stage wall,
  because our stage is wider than the painting was made for (ours is 4,000 of the brief's px wall to wall, the painting
  is 3,524). I used the smallest size that reaches both walls, the same call as on Sheol Circuit. So the townspeople
  and the merchant are 15% bigger against the fighters than drawn. The other way to fix it is a narrower stage for
  everyone, which is a rules change, so I left that alone.
- **He arrives once per visit to the stage, not once per match.** Later rounds, a training reset and a rematch on the
  same stage all carry on from where he is. Picking another stage and coming back brings him in again. A round shorter
  than 30 seconds does not cut his setup short: he just carries on into the next round.
- **His pictures are loaded as he goes.** He is 480 big pictures (over 900 MB in memory if all were held at once). Only
  the next few seconds are loaded ahead, and each set is let go once it is over; the selling loop stays.
- **Nothing is shrunk.** These pictures are already stored smaller than Sheol's were, so halving them would show.
- **Counter hits do not set off a cheer** (the brief does not list them). The list is `crowd.on` in the stage file.
- **Above the painting** the sky is one flat colour taken from the painting's top edge. It is only seen when the
  camera rises on a high jump.

## Not built

- **A further camera pan up to show the sky and dunes.** The camera already rises when a fighter is high (the Dec 25
  movement baseline), and at the widest zoom the picture reaches exactly the painting's top edge. A special pan for
  this stage is not there.

## Tests

- `npm test`: 1,050 pass. New: a one-time event plays its sets once in order and loops the last; the crowd piece
  nearest a moment cheers first; every picture the stage file names is on disk.
- `npm run build` passes; `draw-smoke.mjs` passes.
- Seen on the real screen (headless Edge, training, Avner vs Neta): painting, townspeople, the merchant riding in,
  mid-setup, selling, both groups cheering after a heavy hit, calm again after, and the selling loop still running
  thousands of frames later. No errors. Drawing took about 2 to 4 ms a frame.
- Not seen: the 3-frame blends themselves (too quick for stills), the stage in the corners and at the widest zoom,
  a real match with rounds, the sky above the painting on a super jump.

## To play-test

- Do the townspeople and the merchant look the right size next to the fighters, or is 15% too big?
- Walk to each corner and far apart: any edge of the painting showing?
- Super jump: is the flat sky above the painting noticeable?
- Is the cheer too frequent?
- Does the merchant standing mid-stage behind the fighters distract from the fight?

## The parallax build replaces the flat painting (Jay, Dec 31 evening)

"Replacing the desert market with this new parallax one I added" (`data/stages/Desert_Market_Parallax.zip`).

### What changed

- Desert Market is now built of five layers that slide against each other as the camera moves: the sky (slowest),
  the buildings, the floor, the stall row, and over the stall row its moving parts (cloth, flags, lanterns, neon
  signs and the five townspeople: 97 drawings, 12 a second, an 8-second loop).
- The floor is sheared as the brief asks: its far edge moves with the stalls, the line the fighters stand on moves
  with their feet, so nothing slides under them and the stalls stay glued to the ground.
- Every layer is placed from the brief's own numbers (a test checks each against the brief's `stage.json`).
- The old flat painting, its cheering townspeople and the ice merchant are gone from the stage, as the brief says.
  Their pictures were removed from the game folder (308 MB; they are still in `Desert_Market_Stage.zip`), and the
  old stage file is kept in `data/stages/_archive/`. The new stage is 188 MB on disk.

### Decisions

- The renderer gained three small options for painted layers (how much a layer follows the camera up, a separate
  height scale, the shear). Drawing only.
- The brief frames the stage at the 60% camera; the game runs at your 55%, so you see a little more of it than in
  the brief's reference pictures. Nothing was changed in the camera.
- The game's stage is 4000 wide where the brief's painting is 4049; the painting is centred, so about 25 of its px
  on each side are never reached.
- One test said "the floor is the last thing drawn". That was true of every stage until this one, where the
  stalls stand on the floor's far edge and are drawn over it. I rewrote that check for this kind of stage (the
  floor must still move with the fighters, and what is drawn over it must be painted pieces that only slide
  sideways, over a sheared floor). Telling you because it is a test I changed, not one I added.
- Cast shadows still lean right (sun low on the left), kept from the flat build.

### Checked

Real-screen pictures at the middle and at both walls, compared with the brief's three reference pictures: the stalls,
signs, people and floor line up the same way. Stage select draws it 400 times without a stop. 1071 tests pass, the
build passes.

### Not done / to look at

- At the widest zoom with the camera against a wall, the stall row ends about 6 px short of the screen edge (the
  buildings show there). Only a wider stall picture fixes it.
- The townspeople do not react to hits in this build (the brief says so).
- I looked at stills, not at the stage in motion: the slide between layers and the floor's shear need your eye.
