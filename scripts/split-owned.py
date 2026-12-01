# Split a one-row sheet of N drawings by ownership: every separate piece of ink goes to the drawing whose equal-width
# cell holds most of it (no straight cut slicing a neighbour's smear or toes into this drawing). Each drawing is laid
# into a wider cell at the same place relative to its cell centre, and the cells are joined into a new one-row sheet.
# python3 scripts/split-owned.py <in.png> <n> <out.png> [--drop-above Y:i,j]  (drop small loose pieces whose bottom is
# above sheet row Y in drawings i,j: a thrown object the game draws itself)
import sys, cv2, numpy as np
from PIL import Image
src, n, dst = sys.argv[1], int(sys.argv[2]), sys.argv[3]
drop = None
if '--drop-above' in sys.argv:
    y, idx = sys.argv[sys.argv.index('--drop-above') + 1].split(':'); drop = (int(y), {int(i) for i in idx.split(',')})
a = np.array(Image.open(src).convert('RGBA')); H, W = a.shape[:2]
lab_n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 12).astype(np.uint8), 8)
cw = W / n; owner = np.zeros(lab_n, int)
for k in range(1, lab_n):
    x, y, w, h, ar = st[k]; xs = np.where(lab[y:y + h, x:x + w] == k)[1] + x
    owner[k] = int(np.argmax([((xs >= i * cw) & (xs < (i + 1) * cw)).sum() for i in range(n)]))
    if drop and (owner[k] + 1) in drop[1] and y + h < drop[0] and ar < 40000: owner[k] = -1
CW = int(cw * 1.6); out = Image.new('RGBA', (CW * n, H), (0, 0, 0, 0))
for i in range(n):
    b = a.copy(); b[..., 3] = np.where((owner[lab] == i) & (lab > 0), a[..., 3], 0)
    shift = int(i * CW + CW / 2 - (i * cw + cw / 2))
    piece = Image.fromarray(b); layer = Image.new('RGBA', out.size, (0, 0, 0, 0)); layer.paste(piece, (shift, 0)); out.alpha_composite(layer)
out.save(dst); print(dst, out.size)
