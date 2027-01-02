// Palette swaps. A sprite sheet is drawn in its character's base colours only (an indexed palette): each pixel is
// one of palettes.base, or transparent. An alternate colour set swaps base colour i for its colour i, pixel by
// pixel, by exact match. Pure functions plus a browser cache; the game never sees colours.

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Recolour RGBA pixel data in place. Pixels that are exactly base[i] become colors[i] (alpha kept).
 * Returns how many opaque pixels matched no base colour (a sheet that isn't in its palette: worth a warning).
 */
export function recolorPixels(data, base, colors) {
  const map = new Map();
  base.forEach((b, i) => {
    const [r, g, bl] = hexToRgb(b);
    map.set((r << 16) | (g << 8) | bl, hexToRgb(colors[i]));
  });
  let stray = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const to = map.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    if (!to) { stray++; continue; }
    data[i] = to[0];
    data[i + 1] = to[1];
    data[i + 2] = to[2];
  }
  return stray;
}

// Painted sheets (thousands of colours) are recoloured by colour range instead: `palettes.regions` names hue ranges
// (the coat, the pants), and a colour set's `shift` turns each region to a new hue and scales its saturation and
// brightness. Every pixel keeps its own light and dark; pixels at a range's edge are blended (`feather`).
//   region: { name, hue: [from, to] (degrees, may wrap past 360), feather (degrees, default 10), minSat, maxSat, minVal, maxVal }
//           (maxSat with minSat 0 picks out greys: Neta's coat, Dec 27)
//   shift:  { <region name>: { hue (degrees), sat (x), val (x), levels: [inLow, inHigh, outLow, outHigh] } }
//           (levels stretches the region's brightness from one span to another before val: dark grey to white)

function rgb2hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}
function hsv2rgb(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}
const hueDist = (h, [a, b]) => { // 0 inside the range, else degrees outside it
  if (a <= b ? h >= a && h <= b : h >= a || h <= b) return 0;
  const d = (x, y) => Math.min(Math.abs(x - y), 360 - Math.abs(x - y));
  return Math.min(d(h, a), d(h, b));
};
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const centre = ([a, b]) => (a <= b ? (a + b) / 2 : ((a + b + 360) / 2) % 360);
/** How much a pixel belongs to a region, 0 to 1. */
const weightOf = (r, h, s, v) => (1 - smooth(hueDist(h, r.hue) / (r.feather ?? 10))) * (r.minSat === 0 ? 1 : smooth((s - (r.minSat ?? 0.15)) / 0.08 + 0.5))
  * (r.maxSat != null ? 1 - smooth((s - r.maxSat) / 0.08 + 0.5) : 1)
  * smooth((v - (r.minVal ?? 0.08)) / 0.06 + 0.5) * (r.maxVal ? 1 - smooth((v - r.maxVal) / 0.06 + 0.5) : 1);

/** Recolour RGBA pixel data in place by region (first region a pixel belongs to wins). Returns pixels changed. */
export function recolorRegions(data, regions, shift) {
  let changed = 0;
  // A painted sheet repeats its colours many times over: each colour is worked out once (-1 = it stays as it is).
  const done = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const packed = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    const known = done.get(packed);
    if (known !== undefined) {
      if (known >= 0) { data[i] = known >> 16; data[i + 1] = (known >> 8) & 255; data[i + 2] = known & 255; changed++; }
      continue;
    }
    let out = -1;
    const [h, s, v] = rgb2hsv(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
    for (const r of regions) {
      const want = shift[r.name];
      if (!want) continue;
      const w = weightOf(r, h, s, v);
      if (w <= 0.001) continue;
      const nh = (h + ((want.hue ?? centre(r.hue)) - centre(r.hue)) + 720) % 360;
      const L = want.levels, lv = L ? L[2] + Math.min(1, Math.max(0, (v - L[0]) / (L[1] - L[0]))) * (L[3] - L[2]) : v;
      const [R, G, B] = hsv2rgb(nh, Math.min(1, s * (want.sat ?? 1)), Math.min(1, lv * (want.val ?? 1)));
      data[i] = Math.round(data[i] * (1 - w) + R * 255 * w);
      data[i + 1] = Math.round(data[i + 1] * (1 - w) + G * 255 * w);
      data[i + 2] = Math.round(data[i + 2] * (1 - w) + B * 255 * w);
      out = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      changed++;
      break;
    }
    done.set(packed, out);
  }
  return changed;
}

/**
 * What a palette does to a sheet's pixels: a function that recolours RGBA data in place, or null when that colour
 * leaves this sheet as it is (colour 0, a colour with its own painted sheets, a sheet outside regionSheets).
 * The same rules as paletteSheet below, for callers that recolour one drawing at a time.
 */
export function paletteWork(palettes, index, image) {
  if (!index) return null;
  const set = palettes.colors[index % palettes.colors.length];
  if (set.sheetSuffix) return null;
  if (set.shift && palettes.regionSheets && !palettes.regionSheets.includes(image)) return null;
  return set.shift ? (data) => recolorRegions(data, palettes.regions ?? [], set.shift) : (data) => recolorPixels(data, palettes.base, set.colors);
}

const cache = new WeakMap(); // image -> Map(paletteKey -> canvas)

/**
 * The sheet recoloured to a palette (made once, then cached). Palette 0 is the sheet itself. `image` is the sheet's
 * path in the character file: a set with `shift` recolours only the sheets in `palettes.regionSheets` (when given).
 */
export function paletteSheet(img, palettes, index, image) {
  if (!index) return img;
  const set = palettes.colors[index % palettes.colors.length];
  if (set.sheetSuffix) return img; // this colour is painted: the renderer already picked its own sheet
  if (set.shift && palettes.regionSheets && !palettes.regionSheets.includes(image)) return img;
  let perImg = cache.get(img);
  if (!perImg) { perImg = new Map(); cache.set(img, perImg); }
  const key = set.shift ? JSON.stringify(set.shift) : set.colors.join();
  let c = perImg.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    if (set.shift) recolorRegions(d.data, palettes.regions ?? [], set.shift);
    else {
      const stray = recolorPixels(d.data, palettes.base, set.colors);
      if (stray) console.warn(`palette: ${stray} pixels in a sheet are not in the character's base palette (left as they are)`);
    }
    x.putImageData(d, 0, 0);
    perImg.set(key, c);
  }
  return c;
}

/** The placeholder figure's colours for a palette. */
export function placeholderColors(palettes, index) {
  const set = palettes.colors[index % palettes.colors.length].colors;
  return { body: set[0], limb: set[1] ?? set[0], dark: set[2] ?? set[0] };
}
