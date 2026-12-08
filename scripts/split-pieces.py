# Split a raw sheet into its N drawings by ink, not by equal-width cells, so no piece of one drawing (a smear, a toe,
# a cape tip) bleeds into its neighbour's frame.
#   1. Solid ink (alpha > 60) is labelled into connected pieces.
#   2. The N drawings are seeded from the biggest pieces. Pieces that are big but sit inside another drawing's span
#      (a detached smear) join it; a piece holding two touching drawings is parted by a watershed from two seeds.
#   3. Every other pixel (small pieces, faint smoke and smear tails) goes to the nearest drawing.
# Drawings come back in reading order (row by row, left to right), each in its own cell that keeps the sheet's y (so a
# floor line stays a floor line) and is as wide as the widest drawing.
# As a module: pieces(path, n, rows=1) -> (list of HxWx4 float32 cells, row index of each drawing)
# As a script: python3 scripts/split-pieces.py <raw.png> <n> [rows] <preview.png>   (each drawing tinted, to check)
import sys
import numpy as np, cv2
from PIL import Image
from scipy import ndimage

PAD = 8


def _seeds(lab, n_lab, n, rows, H, W):
    areas = ndimage.sum(np.ones_like(lab), lab, range(1, n_lab + 1))
    order = np.argsort(-areas) + 1
    objs = ndimage.find_objects(lab)
    big = [k for k in order if areas[k - 1] > 0.08 * areas[order[0] - 1]]
    # x-span overlap with an already chosen bigger seed in the same row -> part of that drawing (detached smear/limb)
    def row_of(k):
        sl = objs[k - 1]; cy = (sl[0].start + sl[0].stop) / 2; return min(rows - 1, int(cy / (H / rows)))
    groups = []
    for k in big:
        sl = objs[k - 1]; x0, x1 = sl[1].start, sl[1].stop; r = row_of(k)
        hit = None
        for g in groups:
            if g['row'] != r: continue
            ov = min(x1, g['x1']) - max(x0, g['x0'])
            if ov > 0.5 * min(x1 - x0, g['x1'] - g['x0']): hit = g; break
        if hit and len(groups) >= n: hit['ks'].append(k); hit['x0'] = min(hit['x0'], x0); hit['x1'] = max(hit['x1'], x1)
        elif hit is None or len(groups) < n:
            if hit is not None and len(groups) < n and areas[k - 1] < 0.35 * areas[hit['ks'][0] - 1]:
                hit['ks'].append(k); continue
            groups.append({'ks': [k], 'x0': x0, 'x1': x1, 'row': r})
    return groups, areas


def pieces(path, n, rows=1, debug=False):
    a = np.array(Image.open(path).convert('RGBA')).astype(np.float32)
    H, W = a.shape[:2]
    solid = a[..., 3] > 60
    lab, n_lab = ndimage.label(solid, structure=np.ones((3, 3)))
    groups, areas = _seeds(lab, n_lab, n, rows, H, W)
    groups = sorted(groups, key=lambda g: -sum(areas[k - 1] for k in g['ks']))
    # too few drawings: the biggest group holds touching drawings -> watershed it apart until we have n
    while len(groups) < n:
        g = max(groups, key=lambda g: (g['x1'] - g['x0']))
        m = np.isin(lab, g['ks'])
        dist = ndimage.distance_transform_edt(m)
        cols = dist.max(0)
        x0, x1 = g['x0'], g['x1']
        # split where the drawing is thinnest between its two thickest columns
        prof = ndimage.uniform_filter1d(cols[x0:x1], 15)
        mid = len(prof) // 2; lo = int(len(prof) * 0.25); hi = int(len(prof) * 0.75)
        cut = lo + int(np.argmin(prof[lo:hi]))
        left = m.copy(); left[:, x0 + cut:] = False
        right = m.copy(); right[:, :x0 + cut] = False
        markers = np.zeros(lab.shape, np.int32)
        markers[(dist > 0.6 * dist[left].max()) & left] = 1
        markers[(dist > 0.6 * dist[right].max()) & right] = 2
        markers[~m] = 3
        img = np.ascontiguousarray(a[..., :3].astype(np.uint8))
        ws = cv2.watershed(img, markers.copy())
        newlab = lab.copy(); nid = lab.max() + 1
        newlab[(ws == 2) & m] = nid
        newlab[(ws == -1) & m & (np.arange(W)[None, :] >= x0 + cut)] = nid
        lab = newlab
        groups.remove(g)
        ys, xs = np.where((lab == nid))
        groups.append({'ks': g['ks'], 'x0': x0, 'x1': x0 + cut, 'row': g['row']})
        groups.append({'ks': [nid], 'x0': int(xs.min()), 'x1': int(xs.max()) + 1, 'row': g['row']})
        areas = np.append(areas, [0] * (nid - len(areas)))
        areas[nid - 1] = len(xs)
    # owner map from the seeds, then every remaining ink pixel to its nearest owner
    owner = np.full((H, W), -1, np.int32)
    for i, g in enumerate(groups):
        owner[np.isin(lab, g['ks'])] = i
    if len(groups) and any(len(g['ks']) > 1 for g in groups):
        pass
    seeded = owner >= 0
    _, (iy, ix) = ndimage.distance_transform_edt(~seeded, return_indices=True)
    near = owner[iy, ix]
    ink = a[..., 3] > 0
    full = np.where(ink, near, -1)
    # reading order: row, then left edge of the drawing's main body
    keyed = []
    for i, g in enumerate(groups):
        ys, xs = np.where(owner == i)
        keyed.append((g['row'], np.median(xs), i))
    keyed.sort()
    cells_raw = []
    for r, _, i in keyed:
        ys, xs = np.where(full == i)
        x0, x1 = xs.min(), xs.max() + 1
        c = a.copy(); c[..., 3] = np.where(full == i, a[..., 3], 0)
        cells_raw.append((c[:, x0:x1], r, x0))
    cw = max(c.shape[1] for c, _, _ in cells_raw) + 2 * PAD
    cells = []
    for c, r, x0 in cells_raw:
        cell = np.zeros((H, cw, 4), np.float32); cell[:, PAD:PAD + c.shape[1]] = c; cells.append(cell)
    if debug:
        return cells, [r for _, r, _ in cells_raw], full, keyed
    return cells, [r for _, r, _ in cells_raw]


if __name__ == '__main__':
    src, n = sys.argv[1], int(sys.argv[2])
    rows = int(sys.argv[3]) if len(sys.argv) > 4 else 1
    out = sys.argv[-1]
    cells, rws, full, keyed = pieces(src, n, rows, debug=True)
    a = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
    pal = np.array([[255, 60, 60], [60, 200, 60], [60, 120, 255], [240, 200, 0], [220, 60, 220], [0, 210, 210],
                    [255, 140, 0], [140, 80, 255], [120, 120, 120], [0, 0, 0], [255, 0, 128], [128, 255, 0]], np.float32)
    rank = {i: k for k, (_, _, i) in enumerate(keyed)}
    v = np.full(a.shape[:2] + (3,), 255, np.float32)
    al = a[..., 3:4] / 255
    for i, k in rank.items():
        m = full == i
        v[m] = (a[..., :3][m] * 0.45 + pal[k % len(pal)] * 0.55) * al[m] + 255 * (1 - al[m])
    Image.fromarray(v.astype(np.uint8)).resize((a.shape[1] // 2, a.shape[0] // 2)).save(out)
    print(src, 'drawings', len(cells), 'rows', rws, 'cell', cells[0].shape[:2])
