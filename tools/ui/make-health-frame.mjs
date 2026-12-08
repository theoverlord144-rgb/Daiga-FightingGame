// Cuts the owner's health bar art (data/ui-source/health-bar.png, 2000 x 858, see-through background, drawn for
// Player 1: brushy end outside, pointed end toward the timer) into the three pieces the HUD layers:
//   data/effects/health-frame.png  the frame (top of the art); its dark inside is the empty bar
//   data/effects/health-fill.png   full health (the lavender bar in the middle of the art)
//   data/effects/health-trail.png  damage just taken (a slice of the pink bar at the bottom; stretched to any length)
// The numbers it prints go in the `health` block of data/system/effects.json.
// Run from the repo: node tools/ui/make-health-frame.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from '../../scripts/png.mjs';

const src = decodePng(readFileSync('data/ui-source/health-bar.png'));
const W = src.width;
function crop(x0, y0, x1, y1, out, dewhite) { // [x0, x1) x [y0, y1)
  const w = x1 - x0, h = y1 - y0, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) data.set(src.data.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x1) * 4), y * w * 4);
  // dewhite: the art's brush edges are blended with the white it was painted on; give those pixels the frame's colour.
  if (dewhite) for (let i = 0; i < data.length; i += 4) if (data[i] > 120 && data[i + 1] > 120 && data[i + 2] > 120) data.set(dewhite, i);
  writeFileSync(`data/effects/${out}`, encodePng({ width: w, height: h, data }));
  console.log(`${out}: ${w} x ${h}`);
}
// The frame: everything above row 450 that isn't see-through.
let top = 450, bottom = 0;
for (let y = 0; y < 450; y++) for (let x = 0; x < W; x++) if (src.data[(y * W + x) * 4 + 3] > 8) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
top = Math.max(0, top - 2); bottom += 3;
crop(0, top, W, bottom, 'health-frame.png', [28, 17, 43]);
// The frame's dark inside (top left, top right, bottom right, bottom left), measured on the art.
const WINDOW = [[287, 240], [1831, 240], [1746, 306], [223, 326]];
console.log('window', JSON.stringify(WINDOW.map(([x, y]) => [x, y - top])));
crop(217, 507, 1834, 602, 'health-fill.png'); // the lavender bar's own box; drawn over the window's box
crop(300, 689, 560, 759, 'health-trail.png'); // a straight slice of the pink bar
