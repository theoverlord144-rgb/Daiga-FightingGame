# Visual theme directions (round 1, Dec 2 2026)

Live board: https://claude.ai/artifact/DuWW93psiNsR691Rxda5N5 (private to you until you share it)

Each board shows the same set of pieces in one look, so they're easy to compare: the fight HUD over a real stage with
Avner vs. Malik, a palette, type, menu buttons, the character select tiles with P1 / P2 cursors, and the
announcer text.

| | A · Lantern Rite | B · Neon Vigil | C · Ink & Ash |
| --- | --- | --- | --- |
| Feel | Sacred dusk, an illuminated manuscript | An underground fight club that keeps a shrine | Brush ink and poster impact |
| Ground | Night Violet `#1a1230` | Void `#0a0a12` | Ink `#121014` |
| P1 / P2 | Lantern Gold `#f2b84b` / Moon Blue `#7fa8ff` | Tube Cyan `#22e3ff` / Hot Magenta `#ff2e88` | Gold Leaf `#d4a640` / Crimson `#c8202f` |
| Type | Cinzel + Alegreya Sans | Chakra Petch | Anton + IBM Plex Sans Condensed |
| Shapes | Pointed arches, diamonds, thin gold rules | 20° slants, hexagons, glow | Ragged ink edges, stamped seals, hard offset shadows |
| Stage shown | Desert Test | Neon Fight Club | Volcanic |

## What the game has today
The HUD mixes three looks: a dark metal health frame with ink smoke, a brass, riveted Devotion meter, and toxic-green
flames. Whichever direction wins, those pieces get redrawn to match it.

## Round 2: hybrids (you liked B and C: "C's palette with B's glow")
Same canvas, second row. Both use C's palette (Ink `#121014`, Ash `#3a353b`, Bone `#efe6d6`, Gold Leaf `#d4a640`
for P1, Crimson `#c8202f` for P2) plus a Hot Core `#ff4d5e` used only at the center of glows.

- **D · Ember Ink.** All of C (ragged ink frames, stamped seals, Anton), and the ink glows gold and crimson from
  behind, like embers. Shown on Volcanic.
- **E · Crimson Vigil.** All of B (slants, hexagon timer, Chakra Petch, tube-light glow), recolored in C's palette.
  Shown on Neon Fight Club.

## Decision
- [x] **Chosen: D · Ember Ink** (Dec 2 2026). Tokens are locked in `02_design-system/tokens.json`.

`canvas-source/` holds the board files and the script that built them (`gen_boards.py`).
