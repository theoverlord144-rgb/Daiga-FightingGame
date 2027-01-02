# Feel study and the three changes that came out of it (Jay, Jan 1)

## The study

Jay put five match videos in `data/study/` (three BlazBlue Central Fiction sets, one Melty Blood: Type Lumina match,
one Under Night In-Birth II run) and asked for a frame-by-frame write-up of what makes those games feel the way they
do. The findings are in `docs/research/feel-study/`: one file per game, `comparison.md`, `recommendations.md` and the
saved frame strips. Nothing in the game was changed by the study itself.

## What Jay picked

Of the nine recommendations he chose three (2, 3 and 4). All three are drawing only: the rules, frame data, replays
and netplay are untouched.

1. **Ordinary hits no longer shake the screen.** None of the three games shakes on a normal hit. Medium hits shook
   3 px and heavy hits 6 px; both are 0 now. Knockdowns, wall bounces and ground bounces still shake 6 px.
   (`effects.json` `impact.shake`.) The small wobble of the fighter who is hit during the pause is a separate
   switch in the polish panel and was left alone.
2. **A counter hit paints the fighter who was hit.** For as long as their hit pause lasts they are drawn in one flat
   colour: red for a counter hit, violet for a Witness counter. BlazBlue and Melty Blood both mark counters this way.
   (`effects.json` `impact.counter { on, color, witness, alpha }`; renderer lines marked `COUNTERTINT`.) The colours
   and the 85% strength are my first guesses.
3. **The block effect plays twice as fast.** Jay's three block sets keep the brief's holds but a new setting,
   `blockFx.speed` 2, runs them in 15 / 15 / 18 frames instead of 30 / 30 / 36 (the reference games' discs last 10 to
   12). Setting it back to 1 restores the brief's timing.

## Tests

`npm test`: 1082 pass, 0 fail. Two existing tests gained checks (the block effect's speed and length in
`tests/block-fx.test.js`; the shake sizes and the counter colour in `tests/throws.test.js`). `draw-smoke.mjs` passes.

## Seen

The counter colour on the real screen in a hidden browser (training mode with "hits land as: counter hit"): Avner
solid red through the pause of Augustus's 5L and 5H, no page errors. Not seen by me: the Witness violet, the faster
block disc at full speed, and how hits feel without the shake.

## To play-test

- Heavy hits with no shake: do they still feel heavy? If not, `impact.shake.heavy` 2 is the middle ground.
- Counter hits: is red the right colour against each fighter and stage, and is 85% too solid?
- Blocked strings: is the disc now too quick to read?
