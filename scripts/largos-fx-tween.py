# Largos's redrawn effects (owner, Dec 1): cut each painted sheet, lock every drawing to one point (the floor under a
# puddle, or one fixed point), size it against Largos (game px), and add motion in-betweens (optical flow, both ways,
# premultiplied) so the effect moves in one smooth line. Writes data/characters/largos/sheets/<name>.png and prints
# the sprite block and anim holds for the character file. Stored at 1.2 sheet px per game px (sprite scale 0.83333).
# python3 scripts/largos-fx-tween.py [name ...]
import sys, json, cv2, numpy as np
from PIL import Image
RAW = 'data/characters/largos/raw/'; OUT = 'data/characters/largos/sheets/'; RES = 1.2
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)

def cells(src, cols, rows):
    im = np.array(Image.open(RAW + src).convert('RGBA')).astype(np.float32); H, W = im.shape[:2]
    cw, ch = W / cols, H / rows
    return [im[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)] for r in range(rows) for c in range(cols)]

def anchor(c, mode):
    a = c[..., 3] > 40; h, w = a.shape
    ys, xs = np.where(a)
    if mode == 'floor':        # bottom-middle of the lowest solid band (a puddle)
        low = np.where(a.sum(1) > 8)[0].max(); band = a[max(0, low - 25):low + 1]; bx = np.where(band.any(0))[0]
        return ((bx.min() + bx.max()) / 2, low)
    if mode == 'floorcell':    # lowest solid row, cell centre across
        return (w / 2, np.where(a.sum(1) > 8)[0].max())
    return (w / 2, h / 2)      # 'cell': as drawn in its cell

def pm(a): b = a.copy(); b[..., :3] *= b[..., 3:4] / 255; return b
def unpm(b): a = b.copy(); al = np.maximum(a[..., 3:4], 1e-3) / 255; a[..., :3] = np.where(a[..., 3:4] > 0.5, a[..., :3] / al, 0); return a
def gray(b): return np.clip(b[..., :3].mean(2) * 0.7 + b[..., 3] * 0.3, 0, 255).astype(np.uint8)
def warp(img, flow, t):
    h, w = flow.shape[:2]; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv2.remap(img, gx - flow[..., 0] * t, gy - flow[..., 1] * t, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
def tweens(A, B, k):
    pa, pb = pm(A), pm(B); f = dis.calc(gray(pa), gray(pb), None); g = dis.calc(gray(pb), gray(pa), None); out = []
    for i in range(1, k + 1):
        t = i / (k + 1); out.append(unpm(warp(pa, f, t) * (1 - t) + warp(pb, g, 1 - t) * t))
    return out

def build(name, src, grid, mode, size, parts, ground):
    raw = cells(src, *grid)
    ref, axis, game = size                          # drawing ref measured on axis ('w' / 'h') = game px
    a = raw[ref][..., 3] > 40; ys, xs = np.where(a)
    k = game * RES / ((xs.max() - xs.min()) if axis == 'w' else (ys.max() - ys.min()))
    scaled = [cv2.resize(c, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) for c in raw]
    anc = [anchor(c, mode) for c in scaled]
    if mode == 'cellfix': anc = [anchor(scaled[0], 'cell')] * len(scaled)
    pad = max(max(c.shape[:2]) for c in scaled)
    CW = CH = pad * 2; OX, OY = pad, (pad * 2 - pad // 3 if ground else pad)
    placed = []
    for c, (ax, ay) in zip(scaled, anc):
        canvas = np.zeros((CH, CW, 4), np.float32); x0, y0 = int(round(OX - ax)), int(round(OY - ay))
        h, w = c.shape[:2]; xa, ya = max(0, x0), max(0, y0); xb, yb = min(CW, x0 + w), min(CH, y0 + h)
        canvas[ya:yb, xa:xb] = c[ya - y0:yb - y0, xa - x0:xb - x0]; placed.append(canvas)
    frames, anim = [], {}
    for sec, seq in parts:
        holds = []
        for tok in seq:
            if tok[0] == 'd': frames.append(placed[tok[1]]); holds.append(tok[2])
            elif tok[0] == 'fade': f = placed[tok[1]].copy(); f[..., 3] *= tok[2]; frames.append(f); holds.append(tok[3])
            else:
                for f in tweens(placed[tok[1]], placed[tok[2]], tok[3]): frames.append(f); holds.append(tok[4])
        anim[sec] = holds
    al = np.max([f[..., 3] for f in frames], axis=0) > 4; ys, xs = np.where(al)
    x0, x1, y0, y1 = xs.min() - 4, xs.max() + 5, ys.min() - 4, ys.max() + 5
    fw, fh = x1 - x0, y1 - y0
    sheet = np.zeros((fh, fw * len(frames), 4), np.float32)
    for i, f in enumerate(frames): sheet[:, i * fw:(i + 1) * fw] = f[y0:y1, x0:x1]
    Image.fromarray(np.clip(sheet, 0, 255).astype(np.uint8)).save(OUT + name + '.png')
    sprite = {'image': f'sheets/{name}.png', 'columns': len(frames), 'rows': 1, 'count': len(frames), 'frameW': int(fw), 'frameH': int(fh),
              'originX': int(OX - x0), 'originY': int(OY - y0), 'scale': 0.83333}
    if ground: sprite['ground'] = True
    print(json.dumps({'name': name, 'sprite': sprite, 'anim': anim}))

D = lambda i, h: ('d', i, h)
T = lambda a, b, k=2, h=1: ('t', a, b, k, h)
F = lambda i, x, h: ('fade', i, x, h)
FX = {
    'fire-spill-v3': ('Largos_Effect_FireSpill_v3.png', (4, 2), 'floor', (3, 'w', 190), True, [
        ('release', [D(0, 2), T(0, 1), D(1, 2), T(1, 2), D(2, 2), T(2, 3)]),
        ('loop', [D(3, 3), T(3, 4), D(4, 3), T(4, 5), D(5, 3), T(5, 6), D(6, 3), T(6, 3)]),
        ('impact', [T(3, 7), D(7, 3), F(7, 0.45, 4)])]),
    'frost-slick-v3': ('Largos_Effect_FrostSlick_v3.png', (4, 2), 'floor', (2, 'w', 250), True, [
        ('release', [D(0, 2), T(0, 1), D(1, 2), T(1, 2), D(2, 2), T(2, 3)]),
        ('loop', [D(3, 4), T(3, 4, 2, 2), D(4, 4), T(4, 5, 2, 2), D(5, 4), T(5, 3, 2, 2)]),
        ('wake', [T(3, 6, 2), D(6, 3)]),
        ('impact', [T(6, 7), D(7, 3), F(7, 0.45, 4)])]),
    'hex-imp-v3': ('Largos_Effect_HexImp_v3.png', (4, 2), 'floor', (1, 'w', 150), True, [
        ('release', [D(0, 2), T(0, 1, 2), D(1, 2), T(1, 2, 3), D(2, 2), T(2, 3, 3)]),
        ('loop', [D(3, 3), T(3, 4, 3, 2), D(4, 3), T(4, 3, 3, 2)]),
        ('wake', [T(3, 5, 3), D(5, 2), T(5, 6, 2), D(6, 6)]),
        ('impact', [T(6, 7, 2), D(7, 3), F(7, 0.45, 4)])]),
    'blast-v3': ('Largos_Effect_BlastFlask_v3.png', (4, 2), 'floorcell', (2, 'w', 170), True, [
        ('release', [D(1, 2), T(1, 2), D(2, 2), T(2, 3), D(3, 2), T(3, 4), D(4, 2), T(4, 5), D(5, 2), T(5, 6), D(6, 2), T(6, 7)]),
        ('loop', [D(7, 1)])]),
    'bottle-burst': ('Largos_Effect_BottleHit.png', (6, 1), 'cell', (1, 'w', 110), False, [
        ('holds', [D(0, 2), T(0, 1), D(1, 2), T(1, 2), D(2, 2), T(2, 3), D(3, 2), T(3, 4), D(4, 2), T(4, 5), D(5, 3)])]),
    'launch-blast': ('Largos_Effect_LauncherBlast.png', (4, 2), 'floorcell', (3, 'h', 200), True, [
        ('holds', [D(0, 1), D(1, 1), T(1, 2, 1), D(2, 3), T(2, 3), D(3, 3), T(3, 4), D(4, 3), T(4, 5), D(5, 3), T(5, 6), D(6, 3), T(6, 7), D(7, 4)])]),
}

# Dec 1 redraws (owner): no glow, drawn in his own style
FX.update({
    'fire-spill-v3': ('Largos_Effect_FireSpill_v4.png', (4, 2), 'floor', (3, 'w', 190), True, FX['fire-spill-v3'][5]),
    'frost-slick-v3': ('Largos_Effect_FrostSlick_v4.png', (4, 2), 'floor', (2, 'w', 250), True, FX['frost-slick-v3'][5]),
    'hex-imp-v3': ('Largos_Effect_HexImp_v4.png', (4, 2), 'floor', (5, 'h', 190), True, FX['hex-imp-v3'][5]),
    'blast-v3': ('Largos_Effect_BlastFlask_v4.png', (4, 2), 'floorcell', (2, 'w', 170), True, [
        ('release', [D(0, 2), T(0, 1), D(1, 2), T(1, 2), D(2, 3), T(2, 3), D(3, 2), T(3, 4), D(4, 2), T(4, 5), D(5, 2), T(5, 6), D(6, 2), T(6, 7)]),
        ('loop', [D(7, 1)])]),
    'bottle-burst': ('Largos_Effect_BottleBurst_v2.png', (6, 1), 'cell', (1, 'w', 110), False, FX['bottle-burst'][5]),
    'launch-blast': ('Largos_Effect_LauncherBlast_v2.png', (4, 2), 'floorcell', (3, 'h', 210), True, FX['launch-blast'][5]),
    'flame-geyser-v2': ('Largos_Effect_FlameGeyser_v2.png', (4, 2), 'floorcell', (2, 'h', 380), True, [
        ('release', [D(0, 2), T(0, 1, 1), D(1, 2), T(1, 2, 1), D(2, 4), T(2, 3), D(3, 4), T(3, 4), D(4, 3), T(4, 5), D(5, 3), T(5, 6), D(6, 2), T(6, 7)]),
        ('loop', [D(7, 1)])]),
    'ice-spikes-v2': ('Largos_Effect_IceSpikes_v2.png', (4, 2), 'floor', (2, 'w', 300), True, [
        ('release', [D(0, 2), T(0, 1, 1), D(1, 2), T(1, 2, 1), D(2, 4), T(2, 3), D(3, 4), T(3, 4), D(4, 3), T(4, 5), D(5, 3), T(5, 6), D(6, 2), T(6, 7)]),
        ('loop', [D(7, 1)])]),
    'lava-orb-v2': ('Largos_Effect_LavaOrb_v2.png', (4, 2), 'cell', (3, 'w', 64), False, [
        ('release', [D(0, 2), T(0, 1), D(1, 2), T(1, 2)]),
        ('loop', [D(2, 3), T(2, 3, 2, 1), D(3, 3), T(3, 4, 2, 1), D(4, 3), T(4, 5, 2, 1), D(5, 3), T(5, 2, 2, 1)]),
        ('impact', [D(6, 3), T(6, 7), D(7, 4)])]),
    # Imp Bomb (owner's v2 sheet): the small imp, then the smoke bursts; the round balloon imp (drawings 2-3) and the
    # grinning face in the smoke (drawing 6) are left out (too close to an existing franchise creature).
    'imp-bomb-v2': ('Largos_Effect_ImpBomb_v2.png', (4, 2), 'floorcell', (4, 'w', 250), True, [
        ('release', [D(0, 3), T(0, 3, 2, 2), D(3, 3), T(3, 4, 2, 2), D(4, 4), T(4, 6, 2, 2), D(6, 4), T(6, 7, 2, 2), D(7, 3), F(7, 0.4, 3)]),
        ('loop', [D(7, 1)])]),
    # Hex Kiss (back throw, owner Dec 1): the imp vial shoved into their face bursts into the fanged hex cloud.
    'hex-kiss': ('Largos_Effect_HexKissBurst.png', (4, 2), 'cell', (2, 'w', 190), False, [
        ('holds', [D(0, 2), T(0, 1), D(1, 2), T(1, 2, 2, 1), D(2, 6), T(2, 3), D(3, 3), T(3, 4), D(4, 4), T(4, 5), D(5, 3), T(5, 6), D(6, 3), T(6, 7), D(7, 3), F(7, 0.4, 3)])]),
})
# New design (owner, Dec 2): his effects redrawn in the new style, same parts and sizes
FX.update({
    'fire-spill-v3': ('Largos_N_FX_FireSpill.png', (4, 2), 'floor', (3, 'w', 190), True, FX['fire-spill-v3'][5]),
    'frost-slick-v3': ('Largos_N_FX_FrostSlick.png', (4, 2), 'floor', (2, 'w', 250), True, FX['frost-slick-v3'][5]),
    'blast-v3': ('Largos_N_FX_Blast.png', (4, 2), 'floorcell', (2, 'w', 170), True, FX['blast-v3'][5]),
    'flame-geyser-v2': ('Largos_N_FX_FlameGeyser.png', (4, 2), 'floorcell', (3, 'h', 380), True, FX['flame-geyser-v2'][5]),
})
for n in (sys.argv[1:] or FX):
    src, grid, mode, size, ground, parts = FX[n]; build(n, src, grid, mode, size, parts, ground)
