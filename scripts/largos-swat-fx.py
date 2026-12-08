# Largos's Flask Swat effects (owner's sheets 723-727, Dec 8): cut a see-through painted effect strip into a game sheet.
# The faint haze the image maker leaves round the drawings (alpha under 40) is dropped. Frames are found by
# the empty columns between them, placed on one anchor and scaled to a size in game px. Written at RES sheet px per
# game px (sprite scale 1/RES). Prints each sheet's sprite block.
# python3 scripts/largos-swat-fx.py [name ...]
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage

RAW = 'data/characters/largos/raw/'
OUT = 'data/characters/largos/sheets/'
RES = 2.0
LARGOS_H = 200.0        # his standing height in game px (the aura's body hole is sized to it)
PAD = 6

# name: (raw, frames, key, anchor, size)
#   anchor: 'ball' (the rock's centre), 'floor' (bottom centre of the base), 'body' (the body hole's feet, centre)
#   size: ('ball', game px) rock diameter / ('h', game px) tallest frame / ('w', game px) widest frame / ('hole', game px) body hole height
TABLE = {
    'swat-lava-orb':   ('Largos_Swat_LavaOrb.png', 8, 'flood', 'ball', ('ball', 56)),
    'swat-ice-pillar': ('Largos_Swat_IcePillar.png', 10, 'flood', 'floor', ('h', 270)),
    'swat-blast':      ('Largos_Swat_Blast.png', 10, 'flood', 'floor', ('w', 240)),
    'swat-hex-flare':  ('Largos_Swat_HexFlare.png', 6, 'all', 'body', ('hole', LARGOS_H)),
    'swat-hex-aura':   ('Largos_Swat_HexAura.png', 6, 'all', 'body', ('hole', LARGOS_H)),
}

def key(img, mode):
    a = img.astype(np.float32); a[..., 3] = np.where(a[..., 3] < 40, 0, a[..., 3]); return a

def key_white(img, mode):
    a = img.astype(np.float32); mn = a.min(2); white = mn > 232
    if mode == 'flood':
        lab, _ = ndimage.label(white); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        bg = np.isin(lab, list(edge))
        near = ndimage.binary_dilation(bg, iterations=3) & ~bg
        al = np.where(bg, 0.0, 1.0)
        fr = np.clip((255 - mn) / 255 * 1.8, 0, 1); al[near] = fr[near]
    else:
        al = np.clip((255 - mn) / 255 * 1.8, 0, 1)
    al[al < 0.06] = 0
    rgb = np.where(al[..., None] > 0, (a - (1 - al[..., None]) * 255) / np.maximum(al[..., None], 1e-3), 0)
    return np.dstack([np.clip(rgb, 0, 255), al * 255])

def frames(c, n):
    m = c[..., 3] > 40; cols = m.sum(0) > 0
    runs, x = [], 0
    while x < len(cols):
        if cols[x]:
            s = x
            while x < len(cols) and cols[x]: x += 1
            runs.append([s, x])
        x += 1
    while len(runs) > n:     # join the pieces with the smallest gap (embers off a frame)
        g = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]; i = int(np.argmin(g))
        runs[i:i + 2] = [[runs[i][0], runs[i + 1][1]]]
    assert len(runs) == n, (len(runs), n)
    out = []
    for s, e in runs:
        cc = c[:, s:e]; ys = np.where((cc[..., 3] > 40).any(1))[0]
        out.append(cc[ys.min():ys.max() + 1].copy())
    return out

def hole(cell):
    m = cell[..., 3] > 60; ys = np.where(m.any(1))[0]; low = ys.max()
    mm = m.copy(); mm[low - 3:low + 1, :] = True        # close the floor under the feet
    filled = ndimage.binary_fill_holes(mm); h = filled & ~mm
    lab, n = ndimage.label(h)
    if not n: return None
    sz = ndimage.sum(h, lab, range(1, n + 1)); k = int(np.argmax(sz)) + 1
    yy, xx = np.where(lab == k); return yy.min(), yy.max(), (xx.min() + xx.max()) / 2

def anchor(cell, mode):
    al = cell[..., 3] > 60; ys, xs = np.where(al)
    if mode == 'ball':
        lum = cell[..., :3].max(2); rock = al & (lum < 110)
        yy, xx = np.where(rock); return xx.mean(), yy.mean()
    if mode == 'floor':
        low = ys.max(); band = al[max(0, low - 12):low + 1]; bx = np.where(band.any(0))[0]
        return (bx.min() + bx.max()) / 2, low
    hb = hole(cell)
    if hb: return hb[2], ys.max()
    return (xs.min() + xs.max()) / 2, ys.max()

def build(name):
    src, n, km, am, size = TABLE[name]
    img = np.array(Image.open(RAW + src).convert('RGBA'))
    cells = frames(key(img, km), n)
    if size[0] == 'ball':
        d = np.median([np.ptp(np.where(((c[..., 3] > 60) & (c[..., :3].max(2) < 110)).any(1))[0]) for c in cells])
    elif size[0] == 'h': d = max(c.shape[0] for c in cells)
    elif size[0] == 'w': d = max(c.shape[1] for c in cells)
    else: d = np.median([hb[1] - hb[0] for hb in map(hole, cells) if hb])
    s = size[1] / d * RES
    placed = []
    for c in cells:
        ax, ay = anchor(c, am)
        im = Image.fromarray(c.astype(np.uint8), 'RGBA')
        im = im.resize((max(1, round(c.shape[1] * s)), max(1, round(c.shape[0] * s))), Image.LANCZOS)
        placed.append((np.array(im), ax * s, ay * s))
    L = max(p[1] for p in placed); R = max(p[0].shape[1] - p[1] for p in placed)
    T = max(p[2] for p in placed); B = max(p[0].shape[0] - p[2] for p in placed)
    fw, fh = int(np.ceil(L + R)) + 2 * PAD, int(np.ceil(T + B)) + 2 * PAD
    ox, oy = int(round(L)) + PAD, int(round(T)) + PAD
    sheet = np.zeros((fh, fw * len(placed), 4), np.uint8)
    for k, (im, px, py) in enumerate(placed):
        x, y = k * fw + ox - int(round(px)), oy - int(round(py)); h, w = im.shape[:2]
        sheet[y:y + h, x:x + w] = im
    Image.fromarray(sheet).save(OUT + name + '.png')
    return {'image': f'sheets/{name}.png', 'columns': n, 'rows': 1, 'count': n, 'frameW': fw, 'frameH': fh,
            'originX': ox, 'originY': oy, 'scale': round(1 / RES, 5)}

if __name__ == '__main__':
    for nm in sys.argv[1:] or list(TABLE):
        print(nm, json.dumps(build(nm)))
