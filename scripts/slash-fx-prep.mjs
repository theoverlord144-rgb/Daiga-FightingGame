// The reusable slash arc and the light stab (Jay's brief, Nov 30), cut from Avner_Slash_And_Stab_Effects.png:
//   node scripts/slash-fx-prep.mjs
// The sheet is 5 x 4 cells of 700 x 700 on black: rows light, medium, heavy slash, then the stab. Each slash drawing is
// an arc on a circle whose centre is the cell's centre (radius and the leading end's angle: META, from the brief's
// slash_meta.json numbers); the stab's point is the cell's centre. Every cell is kept whole (no re-centring), stored at
// half size (350 x 350, origin 175 / 175 = the circle's centre / the point). flip: the same drawings mirrored left to
// right (a rising or backhand swing), whose leading end is at 180 - lead.
// Writes data/characters/avner/sheets/<name>.png. A move's effect entry sets the size and turn (see CLAUDE.md).
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
export const META = { light: { radius: 197, lead: 29.9 }, medium: { radius: 189, lead: 11.1 }, heavy: { radius: 187, lead: -10.3 } };
const OUT = [ // [name, row, mirrored]: only the ones a move uses
  ['slash-heavy', 2, false],
  ['slash-heavy-flip', 2, true],
  ['slash-medium-flip', 1, true],
  ['stab-light', 3, false],
];
const C = 700, DOWN = 2, S = C / DOWN;
const img = decodePng(readFileSync(DIR + 'Avner_Slash_And_Stab_Effects.png'));
// Arcs turned half round (upside down) and squashed flat, baked here (the renderer has no squash), full size:
// 700 x (700 * flat), origin at the circle's centre. 5M's spin sweep (Jay's animation.gif.mp4, Nov 30): the medium arc
// (from in front of him, low, round to the blade behind him; flat by eye from the video). 2M's low crescent (Jay's Dec 1
// brief: the heavy arc, tip at 170 deg = upside down, squash 0.35): it swoops along the ground past his front foot.
for (const [name, row, FLAT] of [['sweep-medium-flat', 1, 0.32], ['slash-heavy-low', 2, 0.35]]) {
  const FH = Math.round(C * FLAT);
  const out = new Uint8Array(C * 5 * FH * 4);
  for (let f = 0; f < 5; f++) for (let Y = 0; Y < FH; Y++) for (let X = 0; X < C; X++) {
    // stored row Y covers sheet rows [y0, y1) of the turned drawing; turned half round = mirrored both ways
    const y0 = (Y * C) / FH, y1 = ((Y + 1) * C) / FH;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
      const w = Math.min(y1, y + 1) - Math.max(y0, y), sx = C - 1 - X, sy = C - 1 - y;
      const q = ((row * C + sy) * img.width + f * C + sx) * 4;
      r += img.data[q] * w; g += img.data[q + 1] * w; b += img.data[q + 2] * w; n += w;
    }
    const o = (Y * C * 5 + f * C + X) * 4;
    out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = 255;
  }
  writeFileSync(`${DIR}sheets/${name}.png`, encodePng({ width: C * 5, height: FH, data: out }));
  console.log(name, `5 drawings ${C}x${FH}, origin ${C / 2} / ${FH / 2}`);
}
for (const [name, row, flip] of OUT) {
  const out = new Uint8Array(S * 5 * S * 4);
  for (let f = 0; f < 5; f++) for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < DOWN; i++) {
      const x = flip ? C - 1 - (X * DOWN + i) : X * DOWN + i;
      const q = (((row * C) + Y * DOWN + j) * img.width + f * C + x) * 4;
      r += img.data[q]; g += img.data[q + 1]; b += img.data[q + 2];
    }
    const o = (Y * S * 5 + f * S + X) * 4, n = DOWN * DOWN;
    out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = 255; // on black, drawn additive
  }
  writeFileSync(`${DIR}sheets/${name}.png`, encodePng({ width: S * 5, height: S, data: out }));
  console.log(name, `5 drawings ${S}x${S}, origin ${S / 2} / ${S / 2}`);
}
