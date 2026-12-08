# Fight HUD v1: Ember Ink (Dec 2 2026)

Live: the "Fight HUD" page of https://claude.ai/artifact/DuWW93psiNsR691Rxda5N5

Direction from the owner: "dynamic shapes but fairly simple", like the angular layered HUD in
`00_brief/references/other-games-ui/hud-reference-angular-layout.jpg`. We borrowed the **layout ideas**
(portraits in the top corners, long tapered health bars meeting at a center timer, names under the bars,
the burst-style tag under the portrait, long angled meters at the bottom with a character gauge above them).
The shapes, art and colors are our own, in Ember Ink.

## Layout (1920 × 1080 mockup = 2× the game)
| Piece | P1 position | Notes |
| --- | --- | --- |
| Portrait | top-left corner, 176 × 150 | Slanted inner edge, player-color rim. Placeholder art is cropped from the idle sprite |
| Health | x 192 → 912, 62 tall | Tall at the portrait, tapers and angles toward the timer. Drains from the timer side |
| Timer | center, 176 × 140 | Ink crest with a crimson rim. Glows at 10 seconds and under. ∞ in training |
| Name | under the health bar | Anton, slanted, ink outline, player-color slash behind |
| Round seals | under the bar, next to the timer | 2 tilted square seals |
| Absolve | under the portrait | Glows when ready, dark "USED" after |
| Combo | left edge, middle height | Big number, crimson HITS tag, damage underneath |
| Character gauge | bottom, above Devotion | Lantern (Avner), Rite (Malik), Resonance (War'Teun) |
| Devotion | bottom corner | Number box + angled blade with 4 slanted cells. MAX glows the whole meter |

## Open questions
- [ ] Health bar drains from the timer side (as drawn) or from the portrait side?
- [ ] Where the 1–2 frame "first attack / reversal" callouts sit
- [ ] Real HUD portraits for each fighter
