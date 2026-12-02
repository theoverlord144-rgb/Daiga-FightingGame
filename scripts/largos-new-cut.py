# Largos's new design (owner, Dec 2): cut the owner's new sheets into game sheets, all at one size.
# Each raw sheet is first split by ownership (split-owned.py: every ink piece goes to the drawing whose cell holds most of
# it), then every drawing is scaled by one factor per raw sheet and placed on a common origin:
#   ground sheets: the floor (the lowest body row shared by most drawings of that raw row) on the origin line, the middle
#                  of his feet on the origin column, so the art never slides; air sheets: his body's centre AIR_Y game px
#                  above the origin.
# Size: the raw sheets were drawn at different resolutions, so each carries F = how big his vials are drawn there,
# relative to the confident idle (measured: the four coloured vials' height and the vial row's width), then evened so
# every sheet that opens on his battle stance shows it at the walk's height (132 game px). The confident idle stands IDLE_H game px tall. Sheets are stored at RES sheet px per game px (sprite scale 1/RES).
# Writes data/characters/largos/sheets/<name>.png and scratch JSON of sprite blocks (printed path).
# python3 scripts/largos-new-cut.py [name ...]
import sys, json, os, subprocess, tempfile
import numpy as np, cv2
from PIL import Image
from scipy import ndimage

RAW = 'data/characters/largos/raw/'
OUT = 'data/characters/largos/sheets/'
RES = 2.0
K = 1.3                        # owner, Dec 2: everything 30% bigger ("way too small")
IDLE_H = 210.0 * K             # game px, feet to the top of his hair, confident idle
STANCE_H = 132.0 * K           # game px, his battle stance (the walk's first drawing), what ('h', ...) sizes match
IDLE_SRC_H = 712.0             # the confident idle's height in its raw sheet
IMP_H = 110.0                 # the imp's neutral float, game px tall
AIR_Y = 95.0 * K               # air sheets: body centre this many game px above the origin
PAD = 6

# name: (raw file, grid, F (vial size vs the idle sheet) or ('h', drawing, game px), mode, drawings (0-based, in order))
R = lambda a, b: list(range(a, b))
TABLE = {
    'n-idle':        ('Largos_N_IdleConfident.png', '8', 1.25, 'ground', R(0, 8)),
    'n-walk':        ('Largos_Walk_v4.png', '8', 0.58, 'ground', R(0, 8)),
    'n-walk-back':   ('Largos_N_StanceLoop_A.png', '8', 0.542, 'ground', R(0, 8)),
    'n-dash':        ('Largos_N_DashForward.png', '6', 0.317, 'ground', R(0, 4)),
    'n-dash-stop':   ('Largos_N_DashForward.png', '6', 0.317, 'ground', R(4, 6)),
    'n-5L':          ('Largos_N_5L.png', '5', 0.84, 'ground', R(0, 5)),
    'n-5M':          ('Largos_N_5M.png', '7', 0.74, 'ground', R(0, 7)),
    'n-2M':          ('Largos_N_2M.png', '6', 0.57, 'ground', R(0, 6)),
    'n-2H':          ('Largos_N_2H.png', '7', 0.49, 'ground', R(0, 7)),
    'n-bull-rush':   ('Largos_N_BullRush.png', '8', 0.641, 'ground', [0, 1, 2, 3, 2, 3, 4, 5, 6, 7]),
    'n-toss':        ('Largos_N_Toss.png', '7', 0.807, 'ground', R(0, 7)),
    'n-rite-5':      ('Largos_N_Rites.png', '6x4', 0.447, 'ground', R(0, 6)),
    'n-rite-2':      ('Largos_N_Rites.png', '6x4', 0.447, 'ground', R(6, 12)),
    'n-rite-4':      ('Largos_N_Rites.png', '6x4', 0.447, 'ground', R(12, 18)),
    'n-rite-6':      ('Largos_N_Rites.png', '6x4', 0.447, 'ground', R(18, 24)),
    'n-bottle-grab': ('Largos_N_BottleService.png', '6x2', 0.508, 'ground', R(0, 4)),
    'n-bottle-smash':('Largos_N_BottleService.png', '6x2', 0.508, 'ground', R(4, 12)),
    'n-cork':        ('Largos_N_CorkPopper.png', '8', 0.37, 'ground', R(0, 8)),
    'n-feral-idle':  ('Largos_N_FeralIdle.png', '9', 0.527, 'ground', R(0, 9)),   # the shadow wolf, 150 game px
    'n-crouch':      ('Largos_N_Idle.png', '9', ('h', 0), 'ground', R(0, 9)),       # the 9-drawing GIF: down into the crouch, then its loop
    'n-5S':          ('Largos_N_5S.png', '9', ('h', 0, 0.89), 'ground', R(0, 9)),         # Flask Slam
    'n-6S':          ('Largos_N_6S.png', '9', ('h', 0, 0.87), 'ground', R(0, 9)),         # Flask Snatch
    'n-jumpsquat':   ('Largos_N_GIF_436.png', '9', ('h', 0), 'ground', [1]),
    'n-jump':        ('Largos_N_GIF_436.png', '9', ('h', 0), 'feet', [2, 3, 4]),
    'n-fall':        ('Largos_N_GIF_436.png', '9', ('h', 0), 'feet', [4, 5]),
    'n-land':        ('Largos_N_GIF_436.png', '9', ('h', 0), 'ground', [6, 7]),
    'n-5H':          ('Largos_N_5H.png', '8', ('h', 0), 'ground', R(0, 8)),         # Wolf's Maul
    'n-4H':          ('Largos_N_4H.png', '7', ('h', 0), 'ground', R(0, 7)),         # Bear Trap
    'n-jL':          ('Largos_N_jL.png', '5', 0.615, 'air', R(0, 5)),
    'n-jM':          ('Largos_N_GIF_443.png', '5', 0.544, 'air', R(0, 5)),
    'n-j2H':         ('Largos_N_j2H.png', '6', 0.946, 'air', R(0, 6)),              # dive kick
    'n-rite-j':      ('Largos_N_AirSpecials.png', '6x3', 0.467, 'air', R(0, 6)),
    'n-air-toss':    ('Largos_N_AirSpecials.png', '6x3', 0.467, 'air', R(6, 12)),
    'n-air-lariat':  ('Largos_N_AirSpecials.png', '6x3', 0.467, 'air', [12, 13, 14, 15, 14, 15, 16, 17]),
    # v7 design (owner, Dec 2: maroon coat). Standing sheets evened by their opening battle stance; crouching sheets by
    # their opening crouch, shown at the crouch loop's height (133 game px = STANCE_H x 0.775).
    # v7 design (owner, Dec 2-3: maroon coat). Every v7 sheet is split by its ink pieces ('p': split-pieces.py), so no
    # piece of a neighbouring drawing (smear, cape tip, toe) bleeds into a frame. Sizes: standing sheets by their opening
    # battle stance (STANCE_H); crouching ones by their opening crouch at the crouch loop's height (x 0.775); upright ones
    # (idle, walk) at the upright height (x 1.273 to 1.31); air sheets by their tucked drawing at the jump's tuck (x 0.99).
    'n7-5L':         ('Largos_V7_5L.png', 'p5', ('h', 0), 'ground', R(0, 5)),        # jab, hit on 3
    'n7-5M':         ('Largos_V7_5M.png', 'p6', ('h', 0), 'ground', R(0, 6)),        # thrust kick, hit on 5
    'n7-5H':         ('Largos_V7_5H.png', 'p6', ('h', 0), 'ground', R(0, 6)),        # double claw rake, hit on 4
    'n7-4H':         ('Largos_V7_4H.png', 'p6', ('h', 0), 'ground', R(0, 6)),        # Bear Trap clap overhead, hit on 4
    'n7-5S':         ('Largos_V7_5S.png', 'p6', ('h', 0), 'ground', R(0, 6)),        # vial floor smash, hit on 4
    'n7-6M':         ('Largos_V7_6M.png', 'p6', ('h', 0), 'ground', R(0, 6)),        # jumping axe-handle, hit on 4
    'n7-6S':         ('Largos_V7_6S.png', 'p6', ('h', 0), 'ground', R(0, 6)),        # bottle catch and crush, catch on 3
    'n7-4S':         ('Largos_V7_4S.png', 'p8x2', ('h', 0), 'ground', R(0, 8)),      # Gatekeeper's Guard, lash on 6
    'n7-2L':         ('Largos_V7_2L.png', 'p5', ('h', 0, 0.775), 'ground', R(0, 5)),  # low kick, hit on 3
    'n7-2M':         ('Largos_V7_2M.png', 'p5', ('h', 0, 0.775), 'ground', R(0, 5)),  # lunging low claw, hit on 3
    'n7-2H':         ('Largos_V7_2H.png', 'p6', ('h', 0, 0.775), 'ground', R(0, 6)),  # spinning sweep, hit on 4
    'n7-idle':       ('Largos_V7_Idle.png', 'p8', ('h', 0, 1.31), 'ground', R(0, 8)),
    'n7-walk':       ('Largos_V7_WalkConfident.png', 'p8', ('h', 0, 1.273), 'ground', R(0, 8)),
    'n7-walk-back':  ('Largos_V7_WalkConfident.png', 'p8', ('h', 0, 1.273), 'ground', [7, 6, 5, 4, 3, 2, 1, 0]),
    'n7-block-stand':  ('Largos_V7_Blocks.png', 'p9x3', ('h', 0), 'ground', [0, 1, 2]),
    'n7-block-crouch': ('Largos_V7_Blocks.png', 'p9x3', ('h', 0), 'ground', [3, 4, 5]),
    'n7-block-air':    ('Largos_V7_Blocks.png', 'p9x3', ('h', 0), 'air', [6, 7, 8]),
    'n7-dash':       ('Largos_V7_Dash.png', 'p12x2', ('h', 0, 0.85), 'ground', [0, 1, 2, 3]),
    'n7-dash-stop':  ('Largos_V7_Dash.png', 'p12x2', ('h', 0, 0.85), 'ground', [4, 5]),
    'n7-backdash':   ('Largos_V7_Dash.png', 'p12x2', ('h', 0, 0.85), 'ground', [6, 7, 8, 9]),
    'n7-backdash-stop': ('Largos_V7_Dash.png', 'p12x2', ('h', 0, 0.85), 'ground', [10, 11]),
    'n7-jumpsquat':  ('Largos_V7_Jump.png', 'p8', ('h', 0, 0.775), 'ground', [0]),
    'n7-jump':       ('Largos_V7_Jump.png', 'p8', ('h', 0, 0.775), 'feet', [1, 2, 3]),
    'n7-fall':       ('Largos_V7_Jump.png', 'p8', ('h', 0, 0.775), 'feet', [4, 5, 6]),
    'n7-land':       ('Largos_V7_Jump.png', 'p8', ('h', 0, 0.775), 'ground', [7, 7]),
    'n7-jL':         ('Largos_V7_AirKnee.png', 'p5', ('h', 0, 0.99), 'air', R(0, 5)),   # air knee, hit on 3
    'n7-jM':         ('Largos_V7_AirSpin.png', 'p6x2', ('h', 0, 0.99), 'air', R(0, 6)), # air spin claw, hit on 3
    'n7-jH':         ('Largos_V7_jH.png', 'p5', ('h', 0, 0.99), 'air', R(0, 5)),        # double claw, hit on 3
    'n7-j2H':        ('Largos_V7_Dive.png', 'p6', ('h', 0, 0.99), 'air', R(0, 6)),      # diagonal dive, hit on 3
    'n7-jS':         ('Largos_V7_Cannonball.png', 'p6', ('h', 5), 'air', [0, 1, 2]),    # cannonball: spread, tuck, drop
    'n7-jS-land':    ('Largos_V7_Cannonball.png', 'p6', ('h', 5), 'ground', [3, 4, 5]),
    'n7-airdash':    ('Largos_V7_AirDash.png', 'p8x2', ('h', 3, 0.99), 'air', [0, 1, 2, 3]),
    'n7-airdash-back': ('Largos_V7_AirDash.png', 'p8x2', ('h', 3, 0.99), 'air', [4, 5, 6, 7]),
    'n7-airdash-end':  ('Largos_V7_AirDash.png', 'p8x2', ('h', 3, 0.99), 'air', [3, 3]),
    # The imp corner man (owner, Dec 3): each sheet's neutral float (its last drawing; Hold the Line's crossed-arms
    # loop, drawing 7) shown IMP_H game px tall, every drawing's body centre on the origin (the game moves it).
    'imp-fire-lob': ('Largos_Imp_FireLob.png', 'p6', ('px', 5, IMP_H), 'centre', R(0, 6)),
    'imp-frost-pour': ('Largos_Imp_FrostPour.png', 'p6', ('px', 5, IMP_H), 'centre', R(0, 6)),
    'imp-hex-bite': ('Largos_Imp_HexBite.png', 'p6', ('px', 5, IMP_H), 'centre', R(0, 6)),
    'imp-blast-throw': ('Largos_Imp_BlastThrow.png', 'p6', ('px', 5, IMP_H), 'centre', R(0, 6)),
    'imp-air-drop': ('Largos_Imp_AirDrop.png', 'p6', ('px', 5, IMP_H), 'centre', R(0, 6)),
    'imp-post': ('Largos_Imp_HoldTheLine.png', 'p12x2', ('px', 6, IMP_H), 'centre', R(0, 6)),
    'imp-idle': ('Largos_Imp_HoldTheLine.png', 'p12x2', ('px', 6, IMP_H), 'centre', R(6, 12)),
    # Largos giving the imp an order (R commands, 214R): his guard, then the raised fist; in the air, the tuck.
    'n7-command': ('Largos_V7_5L.png', 'p5', ('h', 0), 'ground', [0, 1, 0]),
    'n7-command-air': ('Largos_V7_AirKnee.png', 'p5', ('h', 0, 0.99), 'air', [0, 1, 0]),
    'n7-heavy-slash':  ('Largos_V7_HeavySlashFx.png', '6', 0.782, 'fx', R(0, 6)),      # effect: 5H / 2H / j.H / 4S
}
# the flying bottle drawn in the toss's release drawing: the game draws its own, so it is left out
DROP_TOP = {('n-toss', 4): 0.2}

_PIECES = {}

def split(src, grid):
    if grid.startswith('p'):    # by ink pieces (split-pieces.py): 'pN' one row, 'pNxR' N drawings in R rows
        import importlib.util
        spec = importlib.util.spec_from_file_location('sp', os.path.join(os.path.dirname(__file__), 'split-pieces.py'))
        sp = importlib.util.module_from_spec(spec); spec.loader.exec_module(sp)
        n, rows = (int(v) for v in grid[1:].split('x')) if 'x' in grid else (int(grid[1:]), 1)
        key = (src, grid)
        if key not in _PIECES: _PIECES[key] = sp.pieces(RAW + src, n, rows)
        cells, rws = _PIECES[key]
        return [c.copy() for c in cells], rws
    tmp = tempfile.mkdtemp()
    out = os.path.join(tmp, 's.png')
    subprocess.run(['python3', 'scripts/split-owned.py', RAW + src, grid, out], check=True, capture_output=True)
    a = np.array(Image.open(out).convert('RGBA')).astype(np.float32)
    cols, rows = (int(grid.split('x')[0]), int(grid.split('x')[1])) if 'x' in grid else (int(grid), 1)
    n = cols * rows; cw = a.shape[1] // n
    return [a[:, i * cw:(i + 1) * cw] for i in range(n)], [i // cols for i in range(n)]

def body(c):
    """Solid body pixels: opaque, and not the grey / brown see-through swooshes and dust."""
    r, g, b, al = c[..., 0], c[..., 1], c[..., 2], c[..., 3]
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    light = (mx + mn) / 2
    smoke = (mx - mn < 45) & (light > 90) & (light < 200)
    return (al > 200) & ~smoke

def floor_of(vals):
    vals = sorted(vals, reverse=True)
    best, bv = -1, vals[0]
    for v in vals:
        k = sum(1 for w in vals if abs(w - v) <= 8)
        if k > best: best, bv = k, v
    return bv

def drop_top(c, share):
    m = c[..., 3] > 30; lab, n = ndimage.label(m)
    ys = np.where(m.any(1))[0]; top = ys.min() + (ys.max() - ys.min()) * share
    sizes = ndimage.sum(m, lab, range(1, n + 1)); big = int(np.argmax(sizes)) + 1
    for j in range(1, n + 1):
        if j == big: continue
        yy, _ = np.where(lab == j)
        if yy.max() < top + 40: c[lab == j] = 0
    return c

def pm(c): d = c.copy(); d[..., :3] *= d[..., 3:4] / 255; return d
def unpm(d): c = d.copy(); al = np.maximum(c[..., 3:4], 1e-3) / 255; c[..., :3] = np.where(c[..., 3:4] > 0.5, c[..., :3] / al, 0); return c

def scaled(c, s):
    interp = cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC
    return np.clip(unpm(cv2.resize(pm(c), None, fx=s, fy=s, interpolation=interp)), 0, 255)

def anchors(cells, rowof, idx, mode):
    """Per drawing: (x, y) in its cell's px that goes on the origin."""
    out = {}
    if mode == 'fx':            # an effect: every drawing keeps its place in its cell (cell centre on the origin)
        for i in idx: out[i] = (cells[i].shape[1] / 2, cells[i].shape[0] / 2)
        return out
    if mode == 'feet':          # in the air: his own lowest body row on the origin (the game lifts him, not the art)
        for i in idx:
            m = body(cells[i]); ys, xs = np.where(m); low = ys.max(); band = m[max(0, low - 30):low + 1]
            bx = np.where(band.any(0))[0]; out[i] = ((bx.min() + bx.max()) / 2, low)
        return out
    if mode in ('air', 'centre'):   # centre: the same point, with no lift (a floating thing the game places itself)
        for i in idx:
            m = body(cells[i]); ys, xs = np.where(m)
            out[i] = ((xs.min() + xs.max()) / 2, ys.mean())
        return out
    lows = {i: np.where(body(cells[i]).any(1))[0].max() for i in idx}
    rows = {}
    for i in idx: rows.setdefault(rowof[i], []).append(i)
    for row, ii in rows.items():
        fl = floor_of([lows[i] for i in ii])
        for i in ii:
            m = body(cells[i]); ys, xs = np.where(m)
            h = ys.max() - ys.min(); band = m[max(0, int(lows[i] - 0.15 * h)):lows[i] + 1]
            bx = np.where(band.any(0))[0]
            out[i] = ((bx.min() + bx.max()) / 2, fl)
    return out

def build(name):
    src, grid, F, mode, idx = TABLE[name]
    cells, rowof = split(src, grid)
    for (nm, i), share in DROP_TOP.items():
        if nm == name: cells[idx[i]] = drop_top(cells[idx[i]], share)
    if isinstance(F, tuple) and F[0] == 'px':   # ('px', drawing, game px): that drawing's body that many game px tall
        m = body(cells[F[1]]); ys = np.where(m.any(1))[0]; F = (ys.max() - ys.min()) * IDLE_H / IDLE_SRC_H / F[2]
    if isinstance(F, tuple):    # ('h', drawing): that drawing (his battle stance) shown at STANCE_H
        m = body(cells[F[1]]); ys = np.where(m.any(1))[0]; F = (ys.max() - ys.min()) * IDLE_H / IDLE_SRC_H / STANCE_H / (F[2] if len(F) > 2 else 1)
    s = IDLE_H / IDLE_SRC_H / F * RES   # (the idle's F 1.25: owner, Dec 2, the upright idle drawn 20% smaller so it fits beside his stance)
    anc = anchors(cells, rowof, sorted(set(idx)), mode)
    placed = []
    for i in idx:
        c = cells[i]; ys, xs = np.where(c[..., 3] > 8)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        ax, ay = anc[i]
        img = scaled(c[y0:y1, x0:x1], s)
        oy = (ay - y0) * s - (0 if mode in ('ground', 'fx', 'centre') else -AIR_Y * RES)
        placed.append((img, (ax - x0) * s, oy))
    L = max(p[1] for p in placed); Rr = max(p[0].shape[1] - p[1] for p in placed)
    T = max(p[2] for p in placed); B = max(p[0].shape[0] - p[2] for p in placed)
    fw, fh = int(np.ceil(L + Rr)) + 2 * PAD, int(np.ceil(T + B)) + 2 * PAD
    ox, oy = int(round(L)) + PAD, int(round(T)) + PAD
    sheet = np.zeros((fh, fw * len(placed), 4), np.float32)
    for k, (img, px, py) in enumerate(placed):
        x, y = k * fw + ox - int(round(px)), oy - int(round(py))
        h, w = img.shape[:2]
        sheet[y:y + h, x:x + w] = img
    Image.fromarray(sheet.astype(np.uint8)).save(OUT + name + '.png')
    return {'image': f'sheets/{name}.png', 'columns': len(placed), 'rows': 1, 'count': len(placed),
            'frameW': fw, 'frameH': fh, 'originX': ox, 'originY': oy, 'scale': round(1 / RES, 5)}

if __name__ == '__main__':
    names = sys.argv[1:] or list(TABLE)
    res = {}
    for n in names:
        res[n] = build(n); print(n, res[n]['count'], 'drawings', res[n]['frameW'], 'x', res[n]['frameH'])
    path = '/tmp/claude-0/-home-user/5e191edc-b6bb-5030-948f-7464ea6e7c76/scratchpad/newcut/sprites.json'
    old = json.load(open(path)) if os.path.exists(path) else {}
    old.update(res); json.dump(old, open(path, 'w'), indent=1)
