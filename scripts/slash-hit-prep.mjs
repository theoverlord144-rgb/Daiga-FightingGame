// The three-layer slash hit (Jay's brief, Dec 7: data/UniversalEffects/Slash_Hit_Effect_v3/Slash_Hit_Effect_Brief.md).
// Its cells are finished (faded, the beam laid flat, on black): this only joins each layer's cells into one strip in
// data/effects/, at half size (the renderer doubles them back: effects.json slashHit.cellScale). No masking, no crop.
//
//   node scripts/slash-hit-prep.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/Slash_Hit_Effect_v3/vfx/';
const LAYERS = { sphere: 6, star: 6, beam: 8 };
const out = {};
for (const [name, n] of Object.entries(LAYERS)) {
  const cells = Array.from({ length: n }, (_, k) => decodePng(readFileSync(`${SRC}slashhit_${name}_${k + 1}.png`)));
  const cw = cells[0].width >> 1, ch = cells[0].height >> 1, W = cw * n;
  const data = Buffer.alloc(W * ch * 4);
  cells.forEach((im, k) => {
    const chans = im.data.length / (im.width * im.height);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const d = (y * W + k * cw + x) * 4;
      for (let c = 0; c < 3; c++) { // a 2 x 2 average
        let s = 0;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += im.data[((y * 2 + dy) * im.width + x * 2 + dx) * chans + c];
        data[d + c] = Math.round(s / 4);
      }
      data[d + 3] = 255; // light on black, drawn added: black adds nothing
    }
  });
  const file = `slashhit-${name}.png`;
  writeFileSync(`data/effects/${file}`, encodePng({ width: W, height: ch, data }));
  out[name] = { image: file, count: n, frameW: cw, frameH: ch };
}
console.log(JSON.stringify(out));
