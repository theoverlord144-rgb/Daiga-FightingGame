# Malik's level 3 transformation sheet (owner, Nov 29), built from:
#   new/Malik_N_transform_ritual.png   the owner's GIF (16 frames: he draws the bell staff, raises it, rings it),
#                                      laid out as one strip of 288 px cells
#   new/Malik_N_transform_still_1..4   the first pictures of the other four GIFs (only their first frame came through):
#                                      Zakar's horn rising beside him, the head out of the ground, Malik in the spirit
#                                      pillar, the armored Specter tearing out of it
#   sheets/specter-transform-base.png  the earlier sheet's cut (18 drawings; avner-prep --only specter-transform-base): its armored drawings 16, 15 (the burst) and 18 (the
#                                      finished stance) end it
# The GIF and the stills share one camera: Malik stands 278 px tall in them (190 game px). Between two pictures that
# are not frames of one GIF it puts three cross-fade drawings (25 / 50 / 75 %), one game frame each.
# Writes sheets/specter-transform.png and prints the holds for the `specter` move (96 frames).
# Needs Python 3 and Pillow:  python3 scripts/malik-transform.py   (run from the repository root)
# Replace the stills with the full GIFs when they come: add their frames where each still is listed.
import json
from PIL import Image

DIR = 'data/characters/malik/'
R = 1.2  # sheet px per game px
S = 190 / 278  # game px per GIF px
ANCHOR = (140, 284)  # Malik's feet in the GIF and the stills (px)
M = json.load(open(DIR + 'sheets/manifest.json'))
OLD = M['specter-transform-base']['sprite']
if OLD['count'] != 18:
    raise SystemExit('specter-transform-base is not the 18-drawing cut')
old = Image.open(DIR + OLD['image']).convert('RGBA')
OX, OY, CW, CH = 140, 250, 300, 254


def place(img, ax, ay, k):
    """img drawn in a new cell, its point (ax, ay) on the cell's origin, k = sheet px per img px."""
    cell = Image.new('RGBA', (CW, CH))
    w, h = max(1, round(img.width * k)), max(1, round(img.height * k))
    im = img.resize((w, h), Image.LANCZOS)
    cell.paste(im, (round(OX - ax * k), round(OY - ay * k)))  # an empty cell: a plain copy keeps the alpha
    return cell


def gif(i):
    strip = Image.open(DIR + 'new/Malik_N_transform_ritual.png').convert('RGBA')
    return place(strip.crop((i * 288, 0, (i + 1) * 288, 288)), *ANCHOR, S * R)


def still(i):
    return place(Image.open(DIR + f'new/Malik_N_transform_still_{i}.png').convert('RGBA'), *ANCHOR, S * R)


def olddraw(i):
    c = old.crop(((i - 1) * OLD['frameW'], 0, i * OLD['frameW'], OLD['frameH']))
    return place(c, OLD['originX'], OLD['originY'], OLD['scale'] * R)


def mix(a, b, t):
    # a cross-fade with premultiplied alpha (a see-through pixel's hidden colour must not tint the other picture)
    import numpy as np
    A = np.asarray(a, dtype=np.float32) / 255
    B = np.asarray(b, dtype=np.float32) / 255
    pa, pb = A[..., :3] * A[..., 3:], B[..., :3] * B[..., 3:]
    al = A[..., 3:] * (1 - t) + B[..., 3:] * t
    rgb = (pa * (1 - t) + pb * t) / np.maximum(al, 1e-6)
    return Image.fromarray((np.concatenate([np.clip(rgb, 0, 1), al], -1) * 255 + 0.5).astype('uint8'), 'RGBA')


def fades(a, b):
    return [mix(a, b, t) for t in (0.25, 0.5, 0.75)]


seq = []  # (cell, hold)
g = [gif(i) for i in range(16)]
seq += [(c, 2) for c in g]
keys = [still(1), still(2), still(3), still(4)]
prev = g[-1]
for k in keys:
    seq += [(c, 1) for c in fades(prev, k)] + [(k, 8)]
    prev = k
armored = olddraw(16)
seq += [(c, 1) for c in fades(prev, armored)] + [(armored, 9), (olddraw(15), 5), (olddraw(18), 3)]

sheet = Image.new('RGBA', (CW * len(seq), CH))
for n, (c, _) in enumerate(seq):
    sheet.paste(c, (n * CW, 0))
sheet.save(DIR + 'sheets/specter-transform.png', optimize=True)
holds = [h for _, h in seq]
sprite = {'image': 'sheets/specter-transform.png', 'columns': len(seq), 'rows': 1, 'count': len(seq), 'frameW': CW, 'frameH': CH,
          'originX': OX, 'originY': OY, 'scale': round(1 / R, 5), 'holds': holds}
print(json.dumps(sprite))
print('frames', sum(holds))
