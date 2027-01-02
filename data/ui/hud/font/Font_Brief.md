# Daiga brush font: glyph images

44 glyphs cut from the lettering sheets: digits 0-9, capitals A-Z, and `! ? % & + / # x` (the `x` is a small multiplication cross for "x3").

## Files
- `glyphs/<name>.png`: one transparent PNG per glyph. White with alpha, so tint or outline it in engine. Digits and letters are named by the character (`7.png`, `K.png`). Symbols: `excl`, `question`, `percent`, `amp`, `plus`, `slash`, `hash`, `times`.
- `font.json`: for each character: `file`, `width`, `height`, `top_above_baseline`, `x_offset`, `advance`. Also `cap_height` (400), `space_advance`, `digit_advance`.
- `font_preview.png`: sample lines set with these numbers.

## How to draw a string
Keep a pen x and a baseline y. For each character:
1. Draw its image with the left edge at `pen_x + x_offset` and the top edge at `baseline_y - top_above_baseline`.
2. `pen_x += advance`.
For a space, `pen_x += space_advance`.

All values are for a cap height of 400 px. To draw at another size, scale the images and every number by `wanted_cap_height / 400`.

## Notes
- The letters lean right and their brush tails are meant to overlap the neighbouring glyph. `x_offset` and `advance` are measured from the solid body of each glyph, not the tails, so spacing stays even.
- For counters that change every frame (combo hits, timer, damage), use `digit_advance` for every digit instead of each digit's own `advance`, so the number does not jitter in width.
- Tails reach below the baseline and above the cap line; leave about 30% of the cap height free above and below a line of text.
- Not included yet: lowercase, and the small marks `. , : - ' " =`.
