# DAIGA fight HUD: one system (v2, Dec 31 2026)

Prompts for Seedream. Run them in order: Prompt 1 settles the look as one whole screen; Prompts 2 and 3 make the
pieces the game can cut. Everything is drawn for a 1920 x 1080 screen (the game is 960 x 540, so every size halves).

## What to upload with every prompt
1. `ui-design/01_brand/logo/source/daiga-logo-concept-v1.png` (the style)
2. `data/effects/health-frame.png` (the frame we are keeping: the system is built from it)
3. `data/effects/rite-bar-frame.png` (its little brother)

Do NOT upload the bronze Devotion frame or the plasma timer: they are the two pieces being replaced.

## The rules of the system (what the prompts say, in short)
- **One material.** Every frame is the same deep violet brush stroke as the health bar. No metal, no rivets, no ornaments.
- **Frames are quiet, fills are loud.** Glow only means "charged / ready".
- **One colour per resource:** Health moon white, damage hot pink, Rite violet-purple, Devotion the coral-to-periwinkle
  flame, Absolve teal. Player colour (coral P1, periwinkle P2) is only the thin line inside each frame.
- **Top = staying alive** (health, Rite, Absolve, rounds, timer). **Bottom = spending** (Devotion, the character's
  own gauge, Awakening).
- **Everything leans 20 degrees toward the middle of the screen**, P2 is P1 mirrored.

---

## Prompt 1: the whole screen (do this first)

> A 1920 x 1080 screenshot mockup of the fight HUD of an original 2D anime fighting game called DAIGA. Flat, front-on,
> crisp UI, like a real in-game capture. The stage behind is a dim, blurred dusk-violet arena so the HUD reads
> clearly; the two fighters are plain dark grey featureless silhouettes standing on the floor, left and right of
> centre. The image is about the HUD only.
>
> STYLE: match the attached logo and the two attached bar frames exactly. Every HUD frame is one material: a deep
> violet (#1b142a) dry-brush stroke with ragged brush edges and a few long thin speed spikes trailing off its outer
> end, leaning 20 degrees toward the centre of the screen. Inside each frame is a clean, sharp-edged, slanted channel
> in near-black violet (#0e0a17). A single thin line of the player's colour runs along the inner top edge: coral
> (#ee8581) for the left player, periwinkle (#a7b4f4) for the right player. No metal, no rivets, no bevels, no
> ornaments, no gold. Frames never glow; only full or ready resources glow. The right side is an exact mirror of the
> left side.
>
> TOP BAND (inside the top 150 px):
> - Centre: a compact timer badge, a small downward-pointing brush-slash shield in the same deep violet stroke, with
>   only a thin coral-to-periwinkle edge line (no flames, no smoke). Large white condensed bold numerals "73".
> - Each side of it: a long health bar, about 800 px wide and 44 px tall, starting near the timer and running to the
>   screen edge, cut at the 20 degree slant at both ends. Health fill is flat moon white (#f6f2ff) and drains toward
>   the centre. Left player at 70 percent with a short hot pink (#ff4f7b) chunk right after the white showing recent
>   damage; right player at 30 percent, fill tinted hot pink because it is low.
> - At the outer end of each health bar: a small slanted portrait window (about 120 px) in the same brush frame,
>   holding a dark placeholder bust silhouette.
> - Directly under each health bar, hanging from it and starting at the portrait: the Rite bar, a shorter thinner bar
>   (about 330 px wide, 30 px tall) of separate slanted cells in the same frame. Left player has five cells: three
>   full in solid violet-purple (#9b6cf0) with a soft glow, one half filled, one broken and dark with a crack. Right
>   player has three cells: all full. Next to it, the fighter's name in white condensed bold capitals: "AVNER" left,
>   "NETA" right.
> - Under each health bar at the end nearest the timer: two small tilted diamond round markers (left player one won,
>   filled with coral-to-lavender flame; the others empty haze violet #3a2f55), then one larger diamond seal for the
>   burst: left player's glows teal (#4fd6c4) meaning ready; right player's is a hollow dim outline meaning spent.
>
> BOTTOM BAND (inside the bottom 130 px, never covering the fighters' feet):
> - In each bottom corner: the Devotion meter, a blade-shaped bar about 420 px wide and 50 px tall in the same violet
>   brush frame. It is ONE single continuous channel: no cells, no dividers, no segments, no tick marks. A slanted
>   square badge at its outer end holds one large white numeral. Left player: the bar a little over half filled with
>   one unbroken stream of fiery energy running coral to lavender to periwinkle, numeral "2". Right player: the bar
>   completely full and blazing, flame wisps trailing off the back end, numeral "4".
> - Nothing sits above or on top of the Devotion meter.
> - Beside the Devotion badge: one small tilted diamond seal with a spark inside, lit on the left, dark on the right.
>
> ELSEWHERE: on the left side at mid height, a combo count in bold white brush lettering "12" with a small "HITS"
> beside it. Nothing else on screen.
>
> The whole HUD must read as one set made by one hand: same violet stroke, same slant, same edge line, same channel
> colour on every piece. Lots of empty screen between top and bottom bands. Sharp edges, high detail, no blur on
> the HUD, no watermark.

**If it comes back too busy,** add: "Thinner frames. Fewer speed spikes: at most three per piece, only on outer ends."
**If the pieces don't match,** add: "Every frame is a smaller copy of the attached health bar frame."

---

## Prompt 2: the solid pieces, for cutting (after Prompt 1 is liked: upload the liked mockup too)

> A parts sheet of 2D fighting game HUD pieces, 3840 x 2160, each piece separate with wide empty space around it, on
> one flat solid green #00FF00 background. No shadow, no gradient, no text, no numbers, no labels, no characters.
> Left-player versions only, front-on, each leaning 20 degrees to the right. All in the exact style of the attached
> mockup and the attached health bar frame: deep violet (#1b142a) dry-brush stroke frames, sharp slanted near-black
> (#0e0a17) channel inside, one thin coral (#ee8581) line along the inner top edge, no glow anywhere.
> The pieces, top to bottom:
> 1. Timer badge: small downward-pointing brush-slash shield, empty centre, thin coral-to-periwinkle edge line.
> 2. Portrait frame: slanted window, empty inside (pure green shows through).
> 3. Rite bar frame: one long empty channel, no dividers (the game adds the cells).
> 4. One Rite cell, empty: dark haze violet (#3a2f55). One Rite cell, broken: darker, with a jagged crack.
> 5. Devotion meter frame: blade-shaped bar with one single long empty channel (no cells, no dividers) and an empty
>    slanted square badge at the left end.
> 6. One diamond round marker, empty. One larger diamond seal, hollow dim outline.
> 7. One small diamond seal with a spark emblem, dark.

## Prompt 3: the lit pieces (same uploads)

> A parts sheet of glowing 2D fighting game HUD fills, 3840 x 2160, each separate with wide empty space around it, on
> one flat solid black #000000 background. No text, no numbers, no frames, no characters. Each leans 20 degrees to
> the right, sized to fit the frames in the attached mockup.
> 1. Health fill: a long flat moon white (#f6f2ff) slanted strip, clean edges, faint lavender sheen on its top edge,
>    no glow.
> 2. Damage chunk: a short hot pink (#ff4f7b) slanted segment, soft inner glow.
> 3. Rite cell, full: solid violet-purple (#9b6cf0), brighter core, soft outer glow.
> 4. Devotion fill: one long unbroken slanted strip the length of the whole meter, fiery energy coral (#ee8581) to
>    lavender (#b9acf4) to periwinkle (#a7b4f4), no dividers, no outer glow. A second copy, full: the same with a
>    bright near-white core and outer glow.
> 5. Devotion MAX aura: flame wisps the length of the whole meter trailing backward, nothing in the middle.
> 6. Round marker, won: coral-to-lavender flame. Burst seal, ready: teal (#4fd6c4) with
>    glow. Spark seal, lit: white-hot with a coral-to-periwinkle halo.
