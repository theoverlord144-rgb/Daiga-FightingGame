# Split a raw sheet into its N drawings (per row) by cut lines through the emptiest columns, then give every ink piece
# to the drawing that holds most of it. Replaces split-pieces.py (Dec 3, owner: "previous frames bleed into the next"):
# that tool seeded drawings from the biggest ink pieces, so a drawing whose body is several pieces (hair, an arm, a
# smear parted from the body by a light line) could lose pieces to its neighbour, and a faint halo went to the wrong one.
#
#   1. Rows: the sheet's height is cut into R bands at the emptiest rows near the even split.
#   2. Columns, per row: N-1 cut lines, each at the column crossing the least solid ink (alpha > 60), searched within
#      +-40% of a cell around the even split of that row's ink span.
#   3. Solid pieces (8-connected, alpha > 60) go whole to the cell holding most of their pixels. A piece with a big
#      share in two cells (two drawings that touch: 30% or more on the smaller side) is parted by a watershed.
#      If a cut leaves a cell nearly empty (unevenly spaced drawings), the cuts go to the widest empty gaps instead.
#   4. Every faint pixel (alpha 1..60: smear tails, halos, soft edges) goes to the drawing of the nearest solid pixel
#      in its own row band.
# Drawings come back in reading order, each in a cell that keeps the sheet's y (a floor stays a floor) and is as wide
# as the widest drawing, plus PAD.
# Module: pieces(path, n, rows=1) -> (cells, row of each).  CLI: python3 scripts/split-cuts.py <raw> <n> [rows] <preview.png>
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

PAD = 8


def _min_near(prof, target, half):
    lo, hi = max(1, int(target - half)), min(len(prof) - 1, int(target + half))
    seg = ndimage.uniform_filter1d(prof[lo:hi].astype(np.float64), 9)
    # least ink; ties go to the one nearest the even split
    best = seg.min()
    cand = np.where(seg <= best + 0.5)[0] + lo
    return int(cand[np.argmin(np.abs(cand - target))])


def _by_gaps(prof, x0, x1, per, step):
    """Uneven spacing: cut at the widest empty column runs, then split any segment still holding two drawings at its
    least-ink column near its middle."""
    gaps, run = [], None
    for x in range(x0, x1):
        if prof[x] == 0:
            run = run or [x, x]; run[1] = x
        elif run: gaps.append(run); run = None
    gaps = sorted(gaps, key=lambda g: -(g[1] - g[0]))
    cuts = []
    for g in gaps:
        if len(cuts) == per - 1: break
        c = (g[0] + g[1]) // 2
        if all(abs(c - o) > 0.4 * step for o in cuts + [x0, x1]): cuts.append(c)
    while len(cuts) < per - 1:
        edges = sorted([x0] + cuts + [x1]); k = max(range(len(edges) - 1), key=lambda i: edges[i + 1] - edges[i])
        a, b = edges[k], edges[k + 1]; cuts.append(_min_near(prof, (a + b) / 2, (b - a) * 0.3))
    return sorted(cuts)


def _bands(solid, rows):
    H = solid.shape[0]
    if rows == 1: return [(0, H)]
    prof = solid.sum(1)
    ys = np.where(prof > 0)[0]; y0, y1 = ys.min(), ys.max() + 1
    step = (y1 - y0) / rows
    cuts = [_min_near(prof, y0 + k * step, step * 0.4) for k in range(1, rows)]
    edges = [0] + cuts + [H]
    return list(zip(edges[:-1], edges[1:]))


def _part(a, m, sl, cells, yy, xx, edges, base, step):
    """A piece holding touching drawings: markers = its pixels well inside each cell (over a fifth of a cell from
    every cut line), then a watershed over the drawing's own colours, so the split follows the painted outlines."""
    import cv2
    y0, x0 = sl[0].start, sl[1].start
    h, w = m.shape
    cuts = np.array(edges[1:-1])
    dist = np.min(np.abs(xx[:, None] - cuts[None, :]), 1) if len(cuts) else np.full(len(xx), 1e9)
    markers = np.zeros((h + 2, w + 2), np.int32)
    deep = dist > step * 0.2
    markers[yy[deep] - y0 + 1, xx[deep] - x0 + 1] = cells[deep] - base + 1
    pad = np.zeros((h + 2, w + 2), bool); pad[1:-1, 1:-1] = m
    markers[~pad] = 250
    img = np.zeros((h + 2, w + 2, 3), np.uint8)
    img[1:-1, 1:-1] = a[y0:y0 + h, x0:x0 + w, :3].astype(np.uint8)
    ws = cv2.watershed(img, markers)
    got = ws[yy - y0 + 1, xx - x0 + 1]
    ok = (got > 0) & (got < 250)
    return np.where(ok, got - 1 + base, cells)


def pieces(path, n, rows=1, debug=False, cuts=None, fixes=(), counts=None):
    """fixes: hand corrections, each ((x0, y0, x1, y1), from, to): ink of drawing `from` in that box goes to `to`
    (where two drawings overlap so closely that no cut can tell them apart).
    counts: drawings in each row when the rows differ (e.g. [5, 1]); default n // rows each."""
    a = np.array(Image.open(path).convert('RGBA')).astype(np.float32)
    H, W = a.shape[:2]
    al = a[..., 3]
    solid = al > 60
    counts = counts or [n // rows] * rows
    first = [sum(counts[:r]) for r in range(rows)]
    owner = np.full((H, W), -1, np.int32)
    lines = []
    for r, (b0, b1) in enumerate(_bands(solid, rows)):
        per, base = counts[r], first[r]
        band = np.zeros_like(solid); band[b0:b1] = solid[b0:b1]
        prof = band.sum(0)
        xs = np.where(prof > 0)[0]; x0, x1 = xs.min(), xs.max() + 1
        step = (x1 - x0) / per
        cx = (cuts[r] if cuts else [_min_near(prof, x0 + k * step, step * 0.4) for k in range(1, per)])
        if not cuts:    # a cell left nearly empty: the drawings are unevenly spaced, cut at the real gaps instead
            seg = [prof[a:b].sum() for a, b in zip([0] + list(cx), list(cx) + [W])]
            if min(seg) < 0.3 * np.median(seg): cx = _by_gaps(prof, x0, x1, per, step)
        edges = [0] + list(cx) + [W]
        lines.append((b0, b1, edges))
        colcell = np.zeros(W, np.int32)
        for k in range(per): colcell[edges[k]:edges[k + 1]] = base + k
        lab, nl = ndimage.label(band, structure=np.ones((3, 3)))
        objs = ndimage.find_objects(lab)
        for j in range(1, nl + 1):
            sl = objs[j - 1]
            m = lab[sl] == j
            yy, xx = np.where(m); xx = xx + sl[1].start; yy = yy + sl[0].start
            cells = colcell[xx]
            cnt = np.bincount(cells - base, minlength=per)
            top = np.argsort(-cnt)
            # a limb or smear reaching over a cut line stays whole with its drawing; a piece is parted only when it is
            # really two drawings touching (a big share on both sides)
            if cnt[top[0]] == len(xx) or len(xx) < 400 or (cnt[top[1]] < 0.3 * len(xx) and cnt[top[1]] < 40000):
                owner[yy, xx] = base + top[0]
            else:   # two drawings touch: part them by a watershed on the picture, seeded from each one's own side
                owner[yy, xx] = _part(a, m, sl, cells.reshape(-1), yy, xx, edges, base, step)
    # faint pixels: nearest solid owner, within the same band
    full = np.full((H, W), -1, np.int32)
    for r, (b0, b1, _) in enumerate(lines):
        o = owner[b0:b1]
        seeded = o >= 0
        if not seeded.any(): continue
        _, (iy, ix) = ndimage.distance_transform_edt(~seeded, return_indices=True)
        near = o[iy, ix]
        full[b0:b1] = np.where(al[b0:b1] > 0, near, -1)
    for (fx0, fy0, fx1, fy1), fr, to in fixes:
        box = full[fy0:fy1, fx0:fx1]; box[box == fr] = to
    rowof = [r for r in range(rows) for _ in range(counts[r])]
    cells_raw = []
    for i in range(n):
        ys, xs = np.where(full == i)
        if not len(xs):
            cells_raw.append((np.zeros((H, 1, 4), np.float32), rowof[i])); continue
        x0, x1 = xs.min(), xs.max() + 1
        c = a[:, x0:x1].copy(); c[..., 3] = np.where(full[:, x0:x1] == i, a[:, x0:x1, 3], 0)
        cells_raw.append((c, rowof[i]))
    cw = max(c.shape[1] for c, _ in cells_raw) + 2 * PAD
    out = []
    for c, r in cells_raw:
        cell = np.zeros((H, cw, 4), np.float32); cell[:, PAD:PAD + c.shape[1]] = c; out.append(cell)
    if debug: return out, [r for _, r in cells_raw], full, lines
    return out, [r for _, r in cells_raw]


if __name__ == '__main__':
    src, n = sys.argv[1], int(sys.argv[2])
    rows = int(sys.argv[3]) if len(sys.argv) > 4 else 1
    outp = sys.argv[-1]
    import json, os
    fx = json.loads(os.environ.get('FIXES', '[]'))
    cells, rws, full, lines = pieces(src, n, rows, debug=True, fixes=[(tuple(b), f, t) for b, f, t in fx])
    a = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
    pal = np.array([[255, 60, 60], [60, 200, 60], [60, 120, 255], [240, 200, 0], [220, 60, 220], [0, 210, 210],
                    [255, 140, 0], [140, 80, 255], [120, 120, 120], [0, 0, 0], [255, 0, 128], [128, 255, 0]], np.float32)
    v = np.full(a.shape[:2] + (3,), 255, np.float32)
    al = a[..., 3:4] / 255
    for i in range(n):
        m = full == i
        v[m] = (a[..., :3][m] * 0.45 + pal[i % len(pal)] * 0.55) * al[m] + 255 * (1 - al[m])
    img = Image.fromarray(v.astype(np.uint8))
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    for b0, b1, edges in lines:
        for x in edges[1:-1]: d.line((x, b0, x, b1), fill=(0, 0, 0), width=3)
    img.resize((a.shape[1] // 2, a.shape[0] // 2)).save(outp)
    print(src, 'drawings', len(cells), 'cuts', [e[1:-1] for _, _, e in lines])
