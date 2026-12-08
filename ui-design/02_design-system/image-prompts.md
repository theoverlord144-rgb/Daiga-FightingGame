# DAIGA UI: image-model prompts (v1, Dec 3 2026)

Matched to the DAIGA logo (`01_brand/logo/source/daiga-logo-concept-v1.png`): aggressive italic brush-slash
shapes with speed spikes, coral-to-lavender energy, on deep violet `#1b142a`.

Coral, lavender and periwinkle are sampled from the logo file (Dec 3). The full set lives in `tokens.json`.

| Name | Hex | Use |
| --- | --- | --- |
| Dusk Violet | `#1b142a` | Base, plates, frames |
| Abyss | `#0e0a17` | Deepest backing, empty channels |
| Twilight | `#2e2445` | Panels |
| Haze | `#3a2f55` | Empty cells, inactive parts |
| Coral | `#ee8581` | P1, warm end of the energy |
| Lavender | `#b9acf4` | Middle of the energy gradient, highlights |
| Periwinkle | `#a7b4f4` | P2, cool end of the energy |
| Hot Pink | `#ff4f7b` | Damage, danger |
| Moon White | `#f6f2ff` | Text, health fill |

## How to use these
1. **Upload the logo with every prompt** as a style reference and say "match the brush style of the attached logo".
2. **Paste the style block first**, then the element prompt.
3. Ask for a **transparent background** and **no text**. Add words in the game with a font.
4. Make **P1 only** and mirror it for P2.
5. Make the **frame, the fill and any glow as separate images**, so the game can move them independently.

## Style block (paste before every prompt)
> Style: 2D fighting game HUD asset, flat front-on view, isolated on a transparent background, no text, no characters. Matches the attached DAIGA logo: aggressive italic brush-slash shapes leaning about 20 degrees forward, dry-brush edges, long tapering speed spikes trailing off the ends like a fast brush stroke. Solid shapes in deep violet (#1b142a). Charged or active parts glow with fiery plasma energy that shifts from coral (#ee8581) through lavender (#b9acf4) to periwinkle blue (#a7b4f4), with fine smoke wisps. The silhouette stays bold and simple: no ornaments, no filigree, no metal. Crisp, high detail, sharp edges.

## Health bar
**Frame (empty):**
> A long, thin health bar frame, about 12 times wider than it is tall. Tall at the left end, tapering toward the right, ending in a sharp brush-slash tip. Deep violet (#1b142a) brush-stroke plate with a slightly ragged dry-brush outer edge and two or three thin speed spikes trailing off the left end. Inside, a clean, slightly slanted empty channel in near-black violet (#0e0a17). A thin coral (#ee8581) line runs along the top inside edge. No fill, no glow.

**Fill:**
> A long, thin, slanted health bar fill strip that fits inside the frame above, flat moon white (#f6f2ff) with a faint lavender sheen along its top edge. Both ends cut at the same forward slant. Clean edges, no texture, no glow.

**Recoverable damage chunk:**
> A short slanted bar segment in hot pink (#ff4f7b), the same height and slant as the health fill, with a soft inner glow. Clean edges.

## Timer
> A compact timer badge shaped like a downward-pointing brush-slash shield, about as wide as it is tall. Deep violet (#1b142a) brush-stroke body with a ragged dry-brush rim, thin coral-to-periwinkle energy glowing along the rim, and short speed spikes flicking off the left and right top corners. Empty center where large numbers will go.

## Character portrait frame
> A bold slanted portrait frame, slightly wider than it is tall. Straight vertical left side; the right side angled inward toward the bottom like a brush slash. Thick deep violet (#1b142a) brush-stroke border with dry-brush texture, a thin coral (#ee8581) inner edge, and two speed spikes trailing off the top-left corner. Empty window inside in dark haze violet (#3a2f55) where portrait art will sit.

## Devotion meter
**Frame:**
> A long, thin blade-shaped meter frame, about 6 times wider than it is tall, with a sharp brush-slash right tip and speed spikes trailing off the left end. On the left, attached to it, a slanted square badge with an empty center for a number. Deep violet (#1b142a) brush-stroke body with dry-brush edges. Inside the blade, four separate empty cells in dark haze violet (#3a2f55), all leaning forward at the same slant. No glow.

**Filled cell:**
> A single slanted meter cell, about 4 times wider than it is tall, leaning forward. Filled with fiery plasma energy: coral (#ee8581) at the left, lavender (#b9acf4) in the middle, periwinkle (#a7b4f4) at the right, bright near-white core. Fine smoke wisps escaping the edges. Make one version with an outer glow and one without.

**MAX state overlay:**
> A long blade-shaped energy aura the size of the whole meter, made of fiery plasma flames from coral to lavender to periwinkle, flowing backward like the logo's flame trails, with smoke wisps and small sparks. Transparent everywhere except the flames, designed to sit behind a meter frame.

## Character gauge (above Devotion)
> A short, thin deep violet (#1b142a) brush-stroke plate, about 8 times wider than it is tall, with a sharp slash at the right end. On its right half, three small slanted pips in a row: two filled with coral-to-lavender plasma and a soft glow, one empty in haze violet (#3a2f55). Left half left plain for a label.

## Absolve tag (under the portrait)
> A small slanted tag shaped like a short horizontal brush slash, about 4 times wider than it is tall. Deep violet (#1b142a) body, a thin glowing coral-to-periwinkle edge, a small diamond emblem made of plasma energy on its left side, and a speed spike off the right end. Empty space for a word. Make a second "used" version: no glow, no energy, edge in dim haze violet (#3a2f55).

## Round win markers
> A small diamond-shaped seal like a single brush dab, slightly tilted. Two versions side by side: empty, a deep violet (#1b142a) outline with a haze (#3a2f55) center; and won, filled with coral-to-lavender plasma with a small glow.

## Combo counter backing
> A short, thick horizontal brush slash in hot pink (#ff4f7b), leaning forward, with ragged dry-brush ends and two speed spikes trailing left. A thin lavender glow along its top edge. Designed to sit behind a word.

## Announcer slash (behind ROUND 1 / FIGHT / K.O.)
> A huge, wide brush-slash streak crossing the image diagonally from lower left to upper right, made of fiery plasma energy from coral to lavender to periwinkle, with smoke wisps, sparks and long speed spikes at both ends, exactly like the flame treatment on the attached logo. Transparent background, no text.

## Menu button (Slash bars, chosen Dec 3)
> A wide horizontal menu bar shaped like a single forward-leaning brush stroke, about 8 times wider than it is tall, both ends cut at the same 20 degree forward slant. Four versions stacked vertically with space between them: idle, semi-transparent near-black violet (#0e0a17 at about 80% opacity) with a thicker haze violet (#3a2f55) slanted strip on its left end; selected, slightly longer, filled solid moon white (#f6f2ff), with a copy of the bar in coral-to-periwinkle plasma (#ee8581 to #b9acf4 to #a7b4f4) peeking out just below and to the right of it like a glowing shadow, a soft glow around it, and a single thin slanted streak of glowing coral-to-lavender plasma just off its left end, leaning with the bar and parallel to its slanted edge (no other speed spikes); pressed, the same as selected but pure white with a stronger, brighter glow; disabled, the idle bar at half opacity with no edge strip. No text.

## Character select tile and cursors
**Tile:**
> A tall slanted character-select tile, about 4 by 5, leaning forward like a brush stroke. Deep violet (#1b142a) brush-textured border, empty dark haze (#3a2f55) window inside for character art.

**Cursors:**
> A selection cursor frame that fits around a tall slanted tile: a bold brush-stroke outline with a small pointed tab at the top-left corner. Two versions: P1 in glowing coral (#ee8581) plasma, P2 in glowing periwinkle (#a7b4f4) plasma. Empty center, transparent background.

## Timer frame: 24-frame looping animation (sprite sheet)
Image models make one picture at a time, so ask for all 24 drawings on **one sprite sheet**: a 6 × 4 grid, read left to
right, top to bottom. Only the energy moves; the violet frame stays still so the numbers stay readable.
Game timing: hold each drawing 2 game frames for a 0.8 s loop (the idle loop), or 1 frame for a 0.4 s loop (10 seconds and under).

> Sprite sheet for a looping 2D fighting game UI animation, 24 frames arranged in a perfectly even grid of 6 columns and 4 rows, read left to right, top to bottom. Every cell is the same square size with the subject centered at exactly the same position and scale in every cell. Transparent background, no text, no numbers, no grid lines.
>
> Subject: a compact timer frame for a fighting game HUD, matching the brush style of the attached DAIGA logo. A downward-pointing brush-slash shield, about as wide as it is tall, leaning slightly forward. Solid deep violet (#1b142a) brush-stroke body with dry-brush edges, an empty dark center (#0e0a17) where numbers will go, and short speed spikes flicking off the top-left and top-right corners. The violet body, its outline and its empty center are identical in all 24 frames and never move.
>
> Animation: only the energy moves. A thin ribbon of fiery plasma energy (coral #ee8581 to lavender #b9acf4 to periwinkle #a7b4f4, with a bright near-white core) runs around the rim and travels clockwise, completing exactly one full lap over the 24 frames, so frame 24 leads seamlessly back into frame 1.
> - Frames 1–6: the brightest point of the energy starts at the top-left corner and moves along the top edge; the top-left speed spike flares bright, then fades.
> - Frames 7–12: the bright point travels down the right side toward the bottom tip; the top-right speed spike flares, then fades.
> - Frames 13–18: the bright point passes the bottom tip, which flashes briefly, then climbs the left side.
> - Frames 19–24: the bright point returns to the top-left corner, ending exactly where frame 1 begins.
> Throughout: fine smoke wisps drift slowly upward and backward off the rim and fade; the glow gently brightens and dims once per loop. Consistent lighting and color in every frame.

## Character select (Dec 4 2026)
The owner likes the roster tiles; the name banner (font, cramped lines) and the big panel behind each fighter feel
stiff. These replace the drawn versions. Make P1 only (it faces right) and mirror it for P2. Game sizes: banner about
330 × 40, panel about 500 × 320 (game px; make them much bigger).

### Name banner
> A wide fighting game name banner, about 8 times wider than it is tall, made from one fast forward-leaning brush stroke like the lettering of the attached DAIGA logo: thick and heavy on the left, tapering to a sharp slashed tip on the right, with ragged dry-brush edges and two or three long speed spikes flicking off the right tip. Solid deep violet (#1b142a) body. A bright coral (#ee8581) brush flick cuts diagonally across the left end like a quick paint swipe. Underneath the main stroke, offset slightly down and to the right, a much thinner second brush stroke in lavender (#b9acf4) peeks out, as if two strokes were painted one after the other. The large empty middle of the main stroke is clean and flat for a name; the thin stroke underneath is the place for a small second line. Transparent background, no text, flat front view.

**Locked-in version:** the same banner with the main stroke filled in moon white (#f6f2ff), fiery plasma energy glowing from behind its edges (coral to lavender to periwinkle, #ee8581 / #b9acf4 / #a7b4f4), small sparks and smoke wisps trailing off the tip.

### Character shape (the panel behind each fighter)
> A large, bold, dynamic backdrop shape for a fighting game character select screen, about 3 by 2, made of two or three huge overlapping brush slashes sweeping diagonally up and to the right, in the style of the attached DAIGA logo. The back slash is deep violet (#1b142a) with dry-brush texture; the middle slash is a rich gradient from coral (#ee8581) through rose and orchid into lavender (#b9acf4), painted with visible bristle streaks; a thin bright near-white line runs along the leading edge of the front slash. Torn, splattered edges with small paint flecks, a few long speed spikes shooting off to the left, faint smoke wisps. The top edge is uneven and open so a character portrait can stand in front of it and break out above it. Strong sense of motion, like the shapes were painted in one swing. Transparent background, no characters, no text.

**P2 version:** the same shape with the middle slash running periwinkle (#a7b4f4) through lavender (#b9acf4) into sky blue (#a9cdf7) instead of coral.

**Picked version (flash):** the same shape lit up: the gradient brighter and nearly white at its core, fiery plasma flames licking off the edges, a burst of sparks and speed lines exploding outward from behind the center.

### Name lettering (optional, instead of a font)
> The word "AVNER" hand-lettered in the same aggressive italic brush-slash style as the attached DAIGA logo, leaning forward about 20 degrees, with sharp speed spikes flicking off the first and last letters. Solid moon white (#f6f2ff) letters with a thin deep violet (#1b142a) outline and a soft coral (#ee8581) glow underneath. Transparent background, nothing but the word.

Repeat for WAR'TEUN, LARGOS, KHAI'RO and TOYLE, keeping the same height and weight so they line up. Check the spelling in every result: image models often swap or drop letters.
