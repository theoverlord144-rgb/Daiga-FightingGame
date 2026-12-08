# Largos's Feral transformation for Drink the Black (owner, Dec 2): the owner's 16-drawing sheet
# (raw/Largos_N_FeralTransform.png, 2 rows of 8), cut at the new design's size (drawing 1 = his battle stance at the
# walk's height), every drawing on one floor point, joined by eased optical-flow in-betweens so it plays as one motion.
# Drawings 7-10 (the imp's closed head, a round grinning blob) are left out: too close to an existing franchise
# creature; the open jaws (6) morph straight into the wolf tearing out (11). Writes sheets/n-drink.png and prints the
# sprite block, the holds and the frame the howl starts on (= when Feral turns on).
# python3 scripts/largos-transform.py
import json, importlib.util
import numpy as np, cv2
from PIL import Image
from scipy.ndimage import uniform_filter1d

spec = importlib.util.spec_from_file_location('cut', 'scripts/largos-new-cut.py'); cut = importlib.util.module_from_spec(spec); spec.loader.exec_module(cut)
RES, STANCE_H, PAD, COLS = 2.0, 132.0 * 1.3, 6, 12
KEYS = list(range(1, 17))        # owner, Dec 2: all 16, the imp head included           # 1-based drawings used
HOWL = 12
# (hold of the drawing, in-betweens to the next, hold of each in-between), game frames
PLAN = {1: (6, 1, 2), 2: (6, 1, 2), 3: (10, 1, 2), 4: (6, 1, 2), 5: (8, 1, 2), 6: (14, 1, 2), 7: (14, 1, 2), 8: (8, 1, 2), 9: (6, 1, 2), 10: (6, 1, 2), 11: (8, 1, 2),
        12: (20, 1, 2), 13: (6, 1, 2), 14: (5, 1, 2), 15: (5, 1, 2), 16: (8, 0, 0)}
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)

im = Image.open('data/characters/largos/raw/Largos_N_FeralTransform.png').convert('RGBA'); A = np.array(im).astype(np.float32)
H, W = A.shape[:2]
dark = (A[..., 3] > 200) & (A[..., :3].mean(2) < 110)
cells = []
for y0, y1 in [(0, H // 2 - 18), (H // 2 - 18, H)]:          # the rows meet at about the middle; cut each row at the gaps
    prof = uniform_filter1d(dark[y0:y1].sum(0).astype(float), 25); b = [0]
    for k in range(1, 8):
        g = int(k * W / 8); lo, hi = max(g - 70, b[-1] + 40), min(g + 70, W - 1); b.append(lo + int(np.argmin(prof[lo:hi])))
    b.append(W)
    for i in range(8):
        c = np.zeros((H, b[i + 1] - b[i], 4), np.float32); c[y0:y1] = A[y0:y1, b[i]:b[i + 1]]
        w = c.shape[1]; ramp = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / 18.0, 0, 1)[None, :]; c[..., 3] *= ramp
        cells.append(c)

def height(c):
    ys = np.where(cut.body(c).any(1))[0]; return ys.max() - ys.min()
s = STANCE_H * RES / height(cells[0])
anc = {}
for row in (0, 1):
    ii = [i for i in range(row * 8, row * 8 + 8) if i + 1 in KEYS]
    anc.update(cut.anchors({i: cells[i] for i in ii}, 100, ii, 'ground'))  # one floor per row
placed = []
for k in KEYS:
    c = cells[k - 1]; ys, xs = np.where(c[..., 3] > 8); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    ax, ay = anc[k - 1]; img = cut.scaled(c[y0:y1, x0:x1], s)
    placed.append((img, (ax - x0) * s, (ay - y0) * s))
L = max(p[1] for p in placed); R = max(p[0].shape[1] - p[1] for p in placed); T = max(p[2] for p in placed); B = max(p[0].shape[0] - p[2] for p in placed)
fw, fh = int(np.ceil(L + R)) + 2 * PAD, int(np.ceil(T + B)) + 2 * PAD; ox, oy = int(round(L)) + PAD, int(round(T)) + PAD
canv = []
for img, px, py in placed:
    f = np.zeros((fh, fw, 4), np.float32); x, y = ox - int(round(px)), oy - int(round(py)); h, w = img.shape[:2]; f[y:y + h, x:x + w] = img; canv.append(f)

def pm(a): b = a.copy(); b[..., :3] *= b[..., 3:4] / 255; return b
def unpm(b): a = b.copy(); al = np.maximum(a[..., 3:4], 1e-3) / 255; a[..., :3] = np.where(a[..., 3:4] > 0.5, a[..., :3] / al, 0); return a
def gray(b): return np.clip(b[..., :3].mean(2) * 0.7 + b[..., 3] * 0.3, 0, 255).astype(np.uint8)
def warp(img, flow, t):
    h, w = flow.shape[:2]; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv2.remap(img, gx - flow[..., 0] * t, gy - flow[..., 1] * t, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
def tweens(Aa, Bb, k):
    pa, pb = pm(Aa), pm(Bb); f = dis.calc(gray(pa), gray(pb), None); g = dis.calc(gray(pb), gray(pa), None); out = []
    for i in range(1, k + 1):
        t = i / (k + 1); t = t * t * (3 - 2 * t); out.append(unpm(warp(pa, f, t) * (1 - t) + warp(pb, g, 1 - t) * t))
    return out

frames, holds, howl_at, t = [], [], None, 0
for n, k in enumerate(KEYS):
    hold, kk, th = PLAN[k]
    if k == HOWL: howl_at = t
    frames.append(canv[n]); holds.append(hold); t += hold
    if kk and n + 1 < len(KEYS):
        for f in tweens(canv[n], canv[n + 1], kk): frames.append(f); holds.append(th); t += th
rows = (len(frames) + COLS - 1) // COLS
sheet = np.zeros((fh * rows, fw * COLS, 4), np.float32)
for i, f in enumerate(frames): r, c = divmod(i, COLS); sheet[r * fh:(r + 1) * fh, c * fw:(c + 1) * fw] = f
Image.fromarray(np.clip(sheet, 0, 255).astype(np.uint8)).save('data/characters/largos/sheets/n-drink.png')
print(json.dumps({'sprite': {'image': 'sheets/n-drink.png', 'columns': COLS, 'rows': rows, 'count': len(frames), 'frameW': fw,
                             'frameH': fh, 'originX': ox, 'originY': oy, 'scale': 1 / RES, 'holds': holds},
                  'total': sum(holds), 'howl': howl_at}))
