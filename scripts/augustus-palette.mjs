// Augustus's colours (Jay's brief, Dec 27: data/characters/augustus/raw/Augustus_Brief.md, "Colours"). Each of his
// drawings comes twice: frames/ (black and gold, painted) and frames_key/ (the same drawing in flat key colours, one
// exact hue per part). Any other colour is made from the key drawing and a palette in raw/augustus_palettes.json:
// `[hue, saturation, value]` per part. The sheets are recoloured once, when they are cut (avner-canvas-prep.mjs), on
// the drawing's own pixels before any scaling. A new colour = one more palette there, one more line in the table.

/** RGBA or RGB pixels of a key drawing recoloured in place with one palette. `spec` = the palettes file. */
export function recolour(data, ch, spec, name) {
  const pal = spec.palettes[name], parts = Object.entries(spec.key_hues_degrees);
  if (!pal) throw new Error('no palette ' + name);
  for (let i = 0; i < data.length; i += ch) {
    if (ch === 4 && data[i + 3] === 0) continue;
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const V = Math.max(r, g, b), mn = Math.min(r, g, b), d = V - mn, S = V ? d / V : 0;
    let part = null;
    if (S >= 0.7 && V >= 0.10) {
      const H = (d === 0 ? 0 : V === r ? 60 * (((g - b) / d) % 6) : V === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)) + 360;
      let best = 1e9;
      for (const [p, h] of parts) { const off = Math.abs(((H - h) % 360 + 540) % 360 - 180); if (off < best) { best = off; part = p; } }
    } else if (S < 0.157 && V >= 0.275) part = 'hair';
    if (!part) continue; // skin and outline stay as drawn
    const [h, s, v] = pal[part], shade = Math.min(1.25, Math.max(0, V / (spec.ref_value[part] / 255)));
    const ns = s === 0 ? 0 : Math.min(1, Math.max(0, s * (1 + 0.25 * (1 - Math.min(shade, 1))))), nv = Math.min(1, Math.max(0, v * shade));
    const c = nv * ns, hh = (((h % 360) + 360) % 360) / 60, x = c * (1 - Math.abs((hh % 2) - 1)), m = nv - c;
    const [R, G, B] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
    data[i] = Math.round((R + m) * 255); data[i + 1] = Math.round((G + m) * 255); data[i + 2] = Math.round((B + m) * 255);
  }
  return data;
}
