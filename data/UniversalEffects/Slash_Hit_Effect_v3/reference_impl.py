"""Reference implementation of the 3-layer slash hit (Python / PIL).
It is what made the preview videos and slashhit_directions.jpg. Port the maths, not the code."""
import numpy as np, math
from PIL import Image

LAYERS = {   # cell size, pivot in cell, scale (x, y), gain, holds per cell, start frame, rotates with the cut?
    'sphere': dict(cells=6, pivot=(453, 384), scale=(0.52, 0.52), gain=0.9,  holds=[1,1,2,2,2,2],       start=0, rotates=False),
    'star':   dict(cells=6, pivot=(453, 384), scale=(0.60, 0.60), gain=0.9,  holds=[1,1,1,1,2,2],       start=0, rotates=False),
    'beam':   dict(cells=8, pivot=(680, 192), scale=(1.60, 0.50), gain=0.75, holds=[1,2,2,2,2,2,3,3],   start=0, rotates=True),
}
CELLS = {n: [np.array(Image.open(f'vfx/slashhit_{n}_{k}.png')).astype(float) for k in range(1, L['cells']+1)] for n, L in LAYERS.items()}

def cell_at(name, j):
    """Which cell a layer shows on effect-frame j (j counts frames after the hit, NOT counting hit-stop). None = finished."""
    seq = sum([[i]*h for i, h in enumerate(LAYERS[name]['holds'])], [])
    j -= LAYERS[name]['start']
    return seq[j] if 0 <= j < len(seq) else None

def sphere_growth(j):
    """The sphere holds its size for 3 frames, then grows to 1.7x by its last frame (frame 9)."""
    return 1 + 0.7 * max(0.0, (j - 3) / 6) ** 0.8

def draw_layer(canvas, name, j, contact, cut_deg, facing=1, size=1.0):
    """Add one layer onto canvas (H x W x 3 float, 0-255) additively.
    contact = (x, y) screen point of the hit. cut_deg = way the blade travels, degrees, 0 = toward the
    side the attacker faces, 90 = straight up, -90 = straight down. facing = 1 right, -1 left. size = per-move multiplier."""
    c = cell_at(name, j)
    if c is None: return canvas
    L = LAYERS[name]; img = CELLS[name][c]
    sx, sy = L['scale']; sx *= size; sy *= size
    if name == 'sphere': g = sphere_growth(j); sx *= g; sy *= g
    rot = math.radians(cut_deg if L['rotates'] else 0)
    # forward map: p_screen = contact + M @ (p_cell - pivot),  M = F @ R(rot) @ S
    S = np.diag([sx, sy])
    R = np.array([[math.cos(rot), math.sin(rot)], [-math.sin(rot), math.cos(rot)]])   # screen y points down
    F = np.diag([facing, 1])
    M = F @ R @ S
    Mi = np.linalg.inv(M)                       # PIL wants the inverse: p_cell = pivot + Mi @ (p_screen - contact)
    off = np.array(L['pivot']) - Mi @ np.array(contact, float)
    H, W = canvas.shape[:2]
    out = Image.fromarray(img.astype(np.uint8)).transform((W, H), Image.AFFINE,
          (Mi[0,0], Mi[0,1], off[0], Mi[1,0], Mi[1,1], off[1]), Image.BICUBIC)
    return np.clip(canvas + np.array(out).astype(float) * L['gain'], 0, 255)
