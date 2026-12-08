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
FERAL_H = 195.0               # the Feral wolf's idle, game px tall
FERAL_CROUCH = 158.0          # his crouch
FERAL_AIR = 175.0             # his air poses (first drawing of an air sheet)
LYING_W = 215.0               # base Largos lying flat, game px long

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
    'n7-jM':         ('Largos_V7_AirSpin.png', 'p5+1', ('h', 0, 0.99), 'air', R(0, 6)), # air spin claw, hit on 3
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
    # ---- Dec 3 batch: the Feral form (all sized so his idle stands FERAL_H game px) ----
    'f-idle':        ('Largos_F_Idle.png', 'p8', ('px', 0, FERAL_H), 'ground', R(0, 8)),
    'f-crouch':      ('Largos_F_Crouch.png', 'p8', ('px', 0, FERAL_H), 'ground', R(0, 8)),     # 1-2 going down, 3-8 loop
    'f-jumpsquat':   ('Largos_F_Jump.png', 'p8', ('px', 6, 0.95 * FERAL_H), 'ground', [0]),
    'f-jump':        ('Largos_F_Jump.png', 'p8', ('px', 6, 0.95 * FERAL_H), 'feet', [1, 2, 3]),
    'f-fall':        ('Largos_F_Jump.png', 'p8', ('px', 6, 0.95 * FERAL_H), 'feet', [4, 5]),
    'f-land':        ('Largos_F_Jump.png', 'p8', ('px', 6, 0.95 * FERAL_H), 'ground', [6, 7]),
    'f-dash':        ('Largos_F_Dash_Backdash.png', 'p12x2', ('px', 5, FERAL_H), 'ground', [0, 1, 2, 3]),
    'f-dash-stop':   ('Largos_F_Dash_Backdash.png', 'p12x2', ('px', 5, FERAL_H), 'ground', [4, 5]),
    'f-backdash':    ('Largos_F_Dash_Backdash.png', 'p12x2', ('px', 5, FERAL_H), 'ground', [6, 7, 8, 9]),
    'f-backdash-stop': ('Largos_F_Dash_Backdash.png', 'p12x2', ('px', 5, FERAL_H), 'ground', [10, 11]),
    'f-airdash':     ('Largos_F_AirDash.png', 'p8x2', ('px', 0, 0.95 * FERAL_H), 'air', [0, 1, 2, 3]),
    'f-airdash-back': ('Largos_F_AirDash.png', 'p8x2', ('px', 0, 0.95 * FERAL_H), 'air', [4, 5, 6, 7]),
    'f-block-stand': ('Largos_F_Blocks.png', 'p9x3', ('px', 0, 0.95 * FERAL_H), 'ground', [0, 1, 2]),
    'f-block-crouch': ('Largos_F_Blocks.png', 'p9x3', ('px', 0, 0.95 * FERAL_H), 'ground', [3, 4, 5]),
    'f-block-air':   ('Largos_F_Blocks.png', 'p9x3', ('px', 0, 0.95 * FERAL_H), 'air', [6, 7, 8]),
    'f-hit-high':    ('Largos_F_Hits.png', 'p12x3', ('px', 0, 0.92 * FERAL_H), 'ground', [0, 1, 2, 3]),
    'f-hit-low':     ('Largos_F_Hits.png', 'p12x3', ('px', 0, 0.92 * FERAL_H), 'ground', [4, 5, 6, 7]),
    'f-hit-crouch':  ('Largos_F_Hits.png', 'p12x3', ('px', 0, 0.92 * FERAL_H), 'ground', [8, 9, 10, 11]),
    'f-launched':    ('Largos_F_Launched_Knockdown.png', 'p12x2', ('px', 11, FERAL_H), 'air', [0, 1, 2, 3, 4, 5]),
    'f-knockdown':   ('Largos_F_Launched_Knockdown.png', 'p12x2', ('px', 11, FERAL_H), 'ground', [6, 7, 8]),
    'f-wakeup':      ('Largos_F_Launched_Knockdown.png', 'p12x2', ('px', 11, FERAL_H), 'ground', [9, 10, 11]),
    'f-air-recover': ('Largos_F_AirRecovery.png', 'p6', ('px', 0, FERAL_H), 'air', R(0, 6)),
    'f-5L':          ('Largos_F_5L.png', 'p4', ('px', 0, FERAL_H), 'ground', R(0, 4)),        # swipe, hit on 2
    'f-5M':          ('Largos_F_5M_v2.png', 'p5', ('px', 0, FERAL_H), 'ground', R(0, 5)),     # rake, hit on 3
    'f-5H':          ('Largos_F_5H_ScissorRake.png', 'p6', ('px', 0, FERAL_H), 'ground', R(0, 6)),  # scissor rake, hit on 4
    'f-2L':          ('Largos_F_2L.png', 'p4', ('px', 0, FERAL_CROUCH), 'ground', R(0, 4)),   # claw poke, hit on 2
    'f-2M':          ('Largos_F_2M.png', 'p6', ('px', 0, FERAL_CROUCH), 'ground', R(0, 6)),   # low rake lunge, hit on 3
    'f-2H':          ('Largos_F_2H.png', 'p6', ('px', 0, FERAL_CROUCH), 'ground', R(0, 6)),   # whirling sweep, hit on 4
    'f-5S':          ('Largos_F_5S_RisingRake.png', 'p6', ('px', 0, FERAL_H), 'ground', R(0, 6)),   # rising rake, hit on 3
    'f-4H':          ('Largos_F_4H_SkywardRend.png', 'p6', ('px', 0, FERAL_H), 'ground', R(0, 6)),  # skyward rend, hit on 3
    'f-jL':          ('Largos_F_AirNormals.png', 'p12x3', ('px', 0, FERAL_AIR), 'air', [0, 1, 2, 3]),
    'f-jM':          ('Largos_F_AirNormals.png', 'p12x3', ('px', 0, FERAL_AIR), 'air', [4, 5, 6, 7]),
    'f-jH':          ('Largos_F_AirNormals.png', 'p12x3', ('px', 0, FERAL_AIR), 'air', [8, 9, 10, 11]),
    'f-jS':          ('Largos_F_jS_WhirlingRake.png', 'p6', ('px', 0, FERAL_AIR), 'air', R(0, 6)),
    'f-pounce':      ('Largos_F_Pounce.png', 'p6', ('px', 0, FERAL_CROUCH), 'ground', R(0, 6)),  # 214: dive claw 4, land 5
    'f-upper':       ('Largos_F_RendingUpper.png', 'p6', ('px', 0, FERAL_H), 'ground', R(0, 6)),  # 623, hits 3-4
    'f-sky-pounce':  ('Largos_F_SkyPounce.png', 'p6', ('px', 0, FERAL_AIR), 'air', R(0, 6)),      # j.214, hit on 4
    'f-plummet':     ('Largos_F_PlummetClaw.png', 'p6', ('px', 0, FERAL_AIR), 'air', [0, 1, 2]),  # j.R
    'f-plummet-land': ('Largos_F_PlummetClaw.png', 'p6', ('px', 0, FERAL_AIR), 'ground', [3, 4, 5]),
    'f-howl':        ('Largos_F_Howl.png', 'p6', ('px', 0, FERAL_H), 'ground', R(0, 6)),      # 5R, blast on 4
    'f-rend':        ('Largos_F_2R_GroundRend.png', 'p6', ('px', 0, FERAL_H), 'ground', R(0, 6)),  # 2R, slam on 4
    # effects (even cells: every drawing keeps its place)
    'fx-howl-blast':  ('Largos_FX_HowlBlast.png', '6', ('pxmax', 120), 'fxu', R(0, 6)),
    'fx-howl-impact': ('Largos_FX_HowlImpact.png', 'p8', ('pxmax', 220), 'fxu', R(0, 8)),
    'fx-howl-orb':    ('Largos_FX_HowlOrb.png', 'p12x2', ('pxmax', 200), 'centre', R(0, 12)),
    'fx-f2h-sweep':   ('Largos_FX_Feral2H_Sweep.png', '6', ('pxmax', 90), 'fxu', R(0, 6)),
    'fx-f5h-x':       ('Largos_FX_Feral5H_X.png', '6', ('pxmax', 190), 'fxu', R(0, 6)),
    'fx-fjh-hammer':  ('Largos_FX_FeralJH_Hammer.png', '6', ('pxmax', 190), 'fxu', R(0, 6)),
    'fx-hex-spiral':  ('Largos_FX_HexSpiral.png', '4', ('pxmax', 80), 'fxu', R(0, 4)),
    'fx-hex-burst':   ('Largos_FX_HexSpiralBurst.png', '6', ('pxmax', 150), 'fxu', R(0, 6)),
    'imp-hex-twist':  ('Largos_Imp_HexSpiral_Twist.png', 'p6', ('px', 0, IMP_H), 'centre', R(0, 6)),
    # ---- Dec 3 batch: the base form ----
    'n8-2L':         ('Largos_V7_2L_extended.png', 'p4', ('h', 0, 0.89), 'ground', R(0, 4)),   # extended low kick, hit on 2
    'n8-air-toss':   ('Largos_V7_AirToss.png', 'p6', ('h', 0, 0.99), 'air', R(0, 6)),
    'n8-air-lariat': ('Largos_V7_AirLariat.png', 'p6', ('h', 0, 0.99), 'air', R(0, 6)),
    'n8-flick':      ('Largos_V7_AirFingerFlick.png', 'p6', ('h', 0, 0.99), 'air', R(0, 6)),   # j.R
    'n8-vial-draw':  ('Largos_V7_VialDraw.png', 'p6', ('h', 0, 1.31), 'ground', R(0, 6)),
    'n8-vial-crush': ('Largos_V7_VialCrush.png', 'p6', ('h', 0, 1.31), 'ground', R(0, 6)),
    'n8-bull':       ('Largos_V7_DashFist.png', 'p6', ('h', 5), 'ground', R(0, 6)),
    'n8-bull-fire':  ('Largos_V7_DashFist_Fire.png', 'p6', ('h', 5), 'ground', R(0, 6)),
    'n8-bull-frost': ('Largos_V7_DashFist_Ice.png', 'p6', ('h', 5), 'ground', R(0, 6)),
    'n8-bull-hex':   ('Largos_V7_DashFist_Shadow.png', 'p6', ('h', 5), 'ground', R(0, 6)),
    'n8-crouch':     ('Largos_V7_Crouch.png', 'p8', ('h', 2, 0.89), 'ground', R(0, 8)),
    'n8-cough':      ('Largos_V7_DrinkCough.png', 'p4', ('h', 3, 1.31), 'ground', R(0, 4)),
    'n8-revert':     ('Largos_V7_FeralRevert.png', 'p6', ('h', 5, 1.31), 'ground', R(0, 6)),
    'n8-cork':       ('Largos_V7_RisingUpper.png', 'p6', ('h', 5, 0.775), 'ground', R(0, 6)),
    'n8-bottle-toss': ('Largos_V7_BottleToss.png', 'p6', ('h', 0, 1.31), 'ground', R(0, 6)),
    'n8-knockdown':  ('Largos_V7_Knockdown.png', 'p6', ('w', 3, LYING_W), 'ground', R(0, 6)),
    'n8-launched':   ('Largos_V7_Launched.png', 'p6', ('w', 2, LYING_W), 'air', R(0, 6)),
    'n8-walk-back':  ('Largos_V7_WalkBack.png', 'p8', ('h', 0, 1.25), 'ground', R(0, 8)),
    'n8-walk':       ('Largos_V7_WalkForward.png', 'p10x2', ('h', 0, 1.25), 'ground', R(0, 5)),
    'n8-wakeup':     ('Largos_V7_WakeUp.png', 'p6', ('h', 5, 1.31), 'ground', R(0, 6)),
    'n8-throw-f':    ('Largos_V7_ForwardThrow.png', 'p6', ('h', 0), 'ground', R(0, 6)),
    'n8-throw-b':    ('Largos_V7_BackThrow.png', 'p6', ('h', 0), 'ground', R(0, 6)),
    'f-dash-all':    ('Largos_F_Dash_Backdash.png', 'p12x2', ('px', 5, FERAL_H), 'ground', [0, 1, 2, 3, 4, 5]),
    'f-backdash-all': ('Largos_F_Dash_Backdash.png', 'p12x2', ('px', 5, FERAL_H), 'ground', [6, 7, 8, 9, 10, 11]),
    'n8-throw-f-grab': ('Largos_V7_ForwardThrow.png', 'p6', ('h', 0), 'ground', [0, 1]),
    'n8-throw-f-fin':  ('Largos_V7_ForwardThrow.png', 'p6', ('h', 0), 'ground', [2, 3, 4, 5]),
    'n8-throw-b-grab': ('Largos_V7_BackThrow.png', 'p6', ('h', 0), 'ground', [0, 1]),
    'n8-throw-b-fin':  ('Largos_V7_BackThrow.png', 'p6', ('h', 0), 'ground', [2, 3, 4, 5]),
    'n8-transform':  ('Largos_V7_FeralTransform.png', 'p12x2', ('h', 0, 1.31), 'ground', R(0, 12)),
    # ---- Dec 5 (owner): single drawings joined into strips (raw/Largos_V8_*.png), drawing 1 = his idle frame. Sized 186 (not 172): at 172 his head and shoes came out ~8% smaller than in 5L/5S/old 4H (owner: "fix the size issue") ----
    'n9-5M':         ('Largos_V8_5M_ThrustKick.png', 'p8', ('px', 0, 186), 'ground', [0, 1, 2, 3, 4, 5, 6, 4, 7, 1]),  # thrust kick, kick on 6
    'n9-5P':         ('Largos_V8_5H_Punch.png', 'p5', ('px', 0, 186), 'ground', R(0, 5)),   # step-in power punch, punch on 4 (off 5H since Dec 5)
    'n9-5H':         ('Largos_V8_5H_HammerBlow.png', 'p11', ('px', 0, 186), 'ground', R(0, 11)),  # hammer blow (owner sheet 602-613), smash on 9
    'n9-4H':         ('Largos_V8_4H_BearTrap.png', 'p4', ('px', 0, 186), 'ground', [0, 1, 2, 3, 0]),  # Bear Trap clap (owner 614-617): guard, arms wide, clap+smear (hit), clap held, guard
    'n9-idle':       ('Largos_V8_Idle.png', 'p5', ('px', 0, 186), 'ground', [0, 1, 2, 3, 4, 3, 2, 1]),  # owner's idle video: 5 drawings played there and back
    'n9-jH':         ('Largos_V8_jH_AxeHandle.png', 'p12', ('px', 0, 190), 'air', [0, 1, 2, 4, 5, 7, 8, 10, 11]),  # j.H batches 619/620/621/618, repeats dropped; smash on 5
    'n9-2L':         ('Largos_V8_2L.png', 'p8', ('px', 5, 186), 'ground', [0, 1, 2, 3, 4, 6]),  # 622-628: low guard, slide kick out, skid (hit), skid held, back, guard (627 = claw stance, sizes it)
    'n9-4H-clap':    ('Largos_V8_4H_ThunderClap.png', 'p12', ('px', 0, 186), 'ground', [0, 1, 2, 4, 5, 7, 8, 10, 11]),  # Thunder Clap, forward clap 645/647/644/646 (Dec 7, later): stance, rise, rear back, lunge, clap pointing forward with smear (hit), hit pose, hands parting, back to guard
    'n9-5M-chop':    ('Largos_V8_5M_CrossChop.png', 'p9', ('px', 0, 186), 'ground', [0, 1, 2, 4, 5, 7, 8]),  # Cross Chop 666/660/661: stance, hands rising, arms up in a V, first chop (smear), X cross (smear), recovery, stance
    'n9-jL':         ('Largos_V8_jL_Knee.png', 'p6', ('px', 0, 190), 'air', [0, 1, 2, 4, 5]),  # Flying Knee 662/663: tuck, chamber, knee with smear (hit), knee out held, tuck
    'n9-2M':         ('Largos_V8_2M_LowClaw.png', 'p6', ('px', 5, 159.6), 'ground', [5, 4, 0, 1, 2, 4, 5]),  # lunging low claw 664/665: crouch guard, dip (the rising drawing), lunge with blur (hit), full reach, fist on floor, rising, crouch guard
    'imp-fire-form': ('Largos_Imp_FireForm.png', 'p15', ('px', 14, IMP_H), 'centre', [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14]),  # 652-656: catch, drink, burst into fire, two throws, burn out
    'imp-ice-form':  ('Largos_Imp_IceForm.png', 'p12', ('px', 11, IMP_H), 'centre', [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11]),  # 648-651: catch, drink, freeze over, wind up, fling, thaw
    'imp-blast-form': ('Largos_Imp_BlastForm.png', 'p9', ('px', 8, IMP_H), 'centre', R(0, 9)),  # 657-659: catch, chug, swell, dive, smoke cloud, sooty, back
    'imp-idle-v2':   ('Largos_Imp_Idle_v2.png', 'p8', ('px', 0, IMP_H), 'centre', R(0, 8)),  # the owner's idle video: 8 drawings
    'n9-2H':         ('Largos_V8_2H_SpinSweep.png', 'p9', ('px', 2, 159.6), 'ground', [2, 5, 6, 7, 8, 0, 1, 3]),  # 630-638: guard, rise, spin (hands down), leg round, sweep (630, hit), held, guard
    # ---- Dec 7, latest (owner's drawings 667-674) ----
    'n10-5L':        ('Largos_V9_5L_Backhand.png', 'p9', ('px', 0, 186), 'ground', [0, 1, 2, 4, 5, 7]),  # Backhand 673/674/672 (in that order, each batch opens on the last drawing of the one before): stance, wind-up (hand to shoulder), backhand with smear (hit), claw out, claw back, stance
    'n10-jM':        ('Largos_V9_jM_PalmShove.png', 'p6', 'n10-5L', 'air', [0, 1, 2, 4]),  # Palm Shove 667/671: air guard, claw wound back, palm out with smear (hit), air guard; same scale as the 5L sheet (drawn at the same size)
    # ---- Dec 8 (owner 688-720): three drawings per batch, each batch opening on the last drawing of the one before; the batches joined into raw/Largos_V11_*.png and the repeats skipped ----
    'n12-toss':      ('Largos_V11_Toss.png', 'p9', ('px', 0, 186), 'ground', [0, 1, 2, 4, 5, 7, 8]),  # Juggler's Toss: stance, bottle from the belt, wind-up low, swing with smear, release (arm up), point, stance
    'n12-walk':      ('Largos_V11_Walk.png', 'p18', ('px', 0, 190), 'walk', [0, 1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17]),  # confident forward walk, 13-drawing loop; Dec 8: drawn ~12% small beside his stance (head, belt, torso), so its upright first drawing is 190 px
    'n12-walk-back': ('Largos_V11_Walk.png', 'p18', ('px', 0, 190), 'walk', [17, 16, 14, 13, 11, 10, 8, 7, 5, 4, 2, 1, 0]),  # the same walk played backwards
    # ---- Dec 8, later (owner's drawings 721 / 722): the crouch, two batches joined, the repeat (cell 3) skipped ----
    'n13-crouch':    ('Largos_V12_Crouch.png', 'p6', ('px', 0, 186), 'plant', [0, 1, 2, 4, 5, 4]),  # stance, half down, crouch (hand on knee), breathe up, crouch, breathe up: loops from drawing 3
    'n12-dash':      ('Largos_V11_Dash.png', 'p6', ('px', 5, 186), 'ground', [0, 1, 2]),        # stance, lean, run (sized by the last drawing, his upright stance)
    'n12-dash-stop': ('Largos_V11_Dash.png', 'p6', ('px', 5, 186), 'ground', [4, 5]),           # skid stop, stance
    'n12-backdash':  ('Largos_V11_Backdash.png', 'p9', ('px', 0, 186), 'ground', [0, 1, 2, 4]), # stance, dip, leap back, tuck
    'n12-backdash-stop': ('Largos_V11_Backdash.png', 'p9', ('px', 0, 186), 'ground', [5, 7, 8]),  # land low, rise, stance
    'n12-jS':        ('Largos_V11_jS_Cannonball.png', 'p9', ('px', 8, 186), 'air', [0, 1, 2, 4]),  # Cannonball: hang fists up, curl, cannonball, arms out feet down
    'n12-jS-land':   ('Largos_V11_jS_Cannonball.png', 'p9', ('px', 8, 186), 'ground', [5, 7, 8]),  # impact squat fists on the floor, rising, stance
    'n12-airdash':   ('Largos_V11_AirDash.png', 'p6', 'n12-jS', 'air', [0, 1, 2, 4]),          # air guard, tuck, dash, dash
    'n12-airdash-end': ('Largos_V11_AirDash.png', 'p6', 'n12-jS', 'air', [4, 5]),             # dash, air guard
    'n12-airdash-back': ('Largos_V11_AirBackDash.png', 'p6', 'n12-jS', 'air', [0, 1, 2, 4, 5]),  # air guard, tuck, flung back, flung back, air guard
    'n12-j2H':       ('Largos_V11_j2H_Dive.png', 'p9', 'n12-jS', 'air', [0, 1, 2, 4, 5, 7, 8]),  # Dive Kick: air guard, wind-up, knee up, dive kick (hit), dive kick, recover, air guard
    'n12-6S':        ('Largos_V11_6S_FlaskSnatch.png', 'p9', ('px', 0, 186), 'ground', [0, 1, 2, 4, 5, 7, 8]),  # Flask Snatch: stance, dip, snatch with smear (hit), crush with shards, shake off, settle, stance
    'n12-cork':      ('Largos_V11_CorkPopper.png', 'p6', ('px', 0, 186), 'ground', [0, 1, 2, 4, 5]),  # Cork Popper: stance, crouch, uppercut (hit), full stretch in the air, falling (landing: the Cannonball's impact squat, rise and stance, see JOIN)
    'n12-bull':      ('Largos_V11_BullRush.png', 'p9', ('px', 0, 186), 'ground', [0, 3, 4, 5, 7, 8]),  # Bull Rush: stance (695), coil, explode, blitz, blitz, lariat (718 + 719; then the dash's skid and the stance, see JOIN)
    'fx-wisp-orb':   ('Largos_Rite_FireOrb.png', 'g6', ('pxmax', 62), 'core', R(0, 6)),     # 668: ember, swelling, full ball, ball turned, flying, flying (loop)
    'fx-ice-lance':  ('Largos_Rite_IceLance.png', 'g6', ('wmax', 96), 'tip', R(0, 6)),     # 669: shard forms, grows, full lance + glint, glint further, flying with frost trail x2 (loop)
    'fx-imp-blast':  ('Largos_Rite_ImpBlast.png', 'g8', ('pxmax', 180), 'floorc', R(0, 8)), # 670: flash, ring of fire, burst, biggest, smoke takes over, smoke, puffs, last puffs
}
# the flying bottle drawn in the toss's release drawing: the game draws its own, so it is left out
DROP_TOP = {('n-toss', 4): 0.2}

_PIECES = {}
# Hand corrections where two drawings overlap so closely no cut can part them: raw file -> [((x0, y0, x1, y1), from, to)]
# (ink of drawing `from` inside the box goes to drawing `to`, 0-based in reading order).
FIXES = {
    'Largos_V7_2M.png': [((1000, 655, 1281, 800), 3, 2)],   # the claw and its smear end at the next drawing's shoe
    'Largos_V7_5M.png': [((830, 470, 900, 740), 3, 2)],      # the knee's swoosh arc sits past the cut line
    'Largos_V7_4H.png': [((640, 220, 760, 540), 1, 2), ((1050, 180, 1110, 500), 3, 2)],   # drawing 3's swipe arc crosses both cut lines
    'Largos_V8_4H_ThunderClap.png': [((4600, 460, 4712, 625), 7, 6), ((4705, 430, 4722, 520), 6, 7), ((5290, 450, 5400, 548), 8, 7)],   # the clapped fingertips touch the next drawing's cape (owner, Dec 8: hand cut off, stray hand behind him)
}

def split(src, grid):
    if grid.startswith('g'):    # 'gN': N drawings in one row, cut at the N-1 widest empty column gaps (effects: sparks stay with their drawing)
        n = int(grid[1:]); a = np.array(Image.open(RAW + src).convert('RGBA')).astype(np.float32)
        cols = (a[..., 3] > 20).any(0); runs = []; st = None
        for x, v in enumerate(cols):
            if v and st is None: st = x
            if not v and st is not None: runs.append((st, x)); st = None
        if st is not None: runs.append((st, len(cols)))
        gaps = sorted(range(len(runs) - 1), key=lambda k: runs[k + 1][0] - runs[k][1], reverse=True)[:n - 1]
        cuts = [0] + sorted((runs[k][1] + runs[k + 1][0]) // 2 for k in gaps) + [a.shape[1]]
        return [a[:, cuts[i]:cuts[i + 1]].copy() for i in range(n)], [0] * n
    if grid.startswith('p'):    # by cut lines and ink pieces (split-cuts.py): 'pN' one row, 'pNxR' N drawings in R rows
        import importlib.util
        spec = importlib.util.spec_from_file_location('sc', os.path.join(os.path.dirname(__file__), 'split-cuts.py'))
        sc = importlib.util.module_from_spec(spec); spec.loader.exec_module(sc)
        counts = None
        if '+' in grid: counts = [int(v) for v in grid[1:].split('+')]; n, rows = sum(counts), len(counts)   # 'p5+1': rows of 5 and 1
        else: n, rows = (int(v) for v in grid[1:].split('x')) if 'x' in grid else (int(grid[1:]), 1)
        key = (src, grid)
        if key not in _PIECES: _PIECES[key] = sc.pieces(RAW + src, n, rows, fixes=FIXES.get(src, ()), counts=counts)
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
    if mode == 'fxu':           # an effect: one anchor for all its drawings, the middle of all their ink together
        boxes = [np.where(cells[i][..., 3] > 30) for i in idx]
        ys = np.concatenate([b[0] for b in boxes]); xs = np.concatenate([b[1] for b in boxes])
        for i in idx: out[i] = ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)
        return out
    if mode == 'core':          # an effect: the middle of its brightest part (a fireball's white-hot core) on the origin
        for i in idx:
            c = cells[i]; lum = c[..., :3].mean(2) * (c[..., 3] > 200)
            ys, xs = np.where(lum >= np.percentile(lum[lum > 0], 97)); out[i] = (xs.mean(), ys.mean())
        return out
    if mode == 'tip':           # an effect pointing right: its tip at the same place, the longest drawing centred on the origin
        ext = {}
        for i in idx:
            m = cells[i][..., 3] > 120; ys, xs = np.where(m); tip = xs.max()
            near = m[:, max(0, tip - 40):tip + 1]; ty = np.where(near.any(1))[0]
            ext[i] = (tip, (ty.min() + ty.max()) / 2, tip - xs.min())
        half = sorted(e[2] for e in ext.values())[len(ext) // 2] / 2   # the middle length: the whole lance, without the longest trail
        for i in idx: out[i] = (ext[i][0] - half, ext[i][1])
        return out
    if mode == 'floorc':        # an effect standing on the floor: centred side to side, all on one floor line
        fl = max(np.where((cells[i][..., 3] > 60).any(1))[0].max() for i in idx)
        for i in idx:
            xs = np.where((cells[i][..., 3] > 60).any(0))[0]; out[i] = ((xs.min() + xs.max()) / 2, fl)
        return out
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
    if mode in ('plant', 'walk'):   # each drawing's own lowest body row on the floor (batches drawn at different floor heights);
        for i in idx:               # plant: the middle of the feet on the origin column; walk: the hips (steady while the legs swing)
            m = body(cells[i]); ys, xs = np.where(m); low, top = ys.max(), ys.min(); h = low - top
            if mode == 'walk':
                sel = (ys > top + 0.45 * h) & (ys < top + 0.6 * h); out[i] = (float(np.median(xs[sel])), low)
            else:
                band = m[max(0, int(low - 0.15 * h)):low + 1]; bx = np.where(band.any(0))[0]; out[i] = ((bx.min() + bx.max()) / 2, low)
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

# Dec 8 (owner: the walk "really choppy and the sizing is off"): raw sheets joined from batches of three drawings, each batch
# opening on a redraw of the last drawing of the one before. The image maker drifts a few percent in size from batch to
# batch; the repeated pair says by how much, so every batch is scaled back to the first one's size. {raw: batch size}
CHAIN = {'Largos_V11_Walk.png': 3, 'Largos_V12_Crouch.png': 3}

def chain_fix(src, cells):
    n = CHAIN.get(src)
    if not n: return [1.0] * len(cells)
    hgt = lambda m: np.ptp(np.where(m.any(1))[0])
    out, k = [1.0] * len(cells), 1.0
    for a in range(n - 1, len(cells) - 1, n):
        m1, m2 = body(cells[a]), body(cells[a + 1])
        k *= (hgt(m1) / hgt(m2) + (m1.sum() / m2.sum()) ** 0.5) / 2
        for j in range(a + 1, min(a + 1 + n, len(cells))): out[j] = k
    return out

def factor(name):
    src, grid, F, mode, idx = TABLE[name]
    cells, _ = split(src, grid)
    if isinstance(F, tuple) and F[0] == 'px':
        m = body(cells[F[1]]); ys = np.where(m.any(1))[0]; return (ys.max() - ys.min()) * IDLE_H / IDLE_SRC_H / F[2]
    return F

def build(name):
    src, grid, F, mode, idx = TABLE[name]
    cells, rowof = split(src, grid)
    for (nm, i), share in DROP_TOP.items():
        if nm == name: cells[idx[i]] = drop_top(cells[idx[i]], share)
    if isinstance(F, str):      # another table entry's name: the same factor (drawn at the same size)
        F = factor(F)
    if isinstance(F, tuple) and F[0] == 'wmax':    # ('wmax', game px): the widest drawing's ink that wide (effects)
        F = max(np.ptp(np.where((c[..., 3] > 60).any(0))[0]) for c in cells if (c[..., 3] > 60).any()) * IDLE_H / IDLE_SRC_H / F[1]
    if isinstance(F, tuple) and F[0] == 'w':    # ('w', drawing, game px): that drawing's body that many game px wide
        m = body(cells[F[1]]); xs = np.where(m.any(0))[0]; F = (xs.max() - xs.min()) * IDLE_H / IDLE_SRC_H / F[2]
    if isinstance(F, tuple) and F[0] == 'pxmax':   # ('pxmax', game px): the tallest drawing's ink that tall (effects)
        F = max(np.ptp(np.where((c[..., 3] > 60).any(1))[0]) for c in cells if (c[..., 3] > 60).any()) * IDLE_H / IDLE_SRC_H / F[1]
    if isinstance(F, tuple) and F[0] == 'px':   # ('px', drawing, game px): that drawing's body that many game px tall
        m = body(cells[F[1]]); ys = np.where(m.any(1))[0]; F = (ys.max() - ys.min()) * IDLE_H / IDLE_SRC_H / F[2]
    if isinstance(F, tuple):    # ('h', drawing): that drawing (his battle stance) shown at STANCE_H
        m = body(cells[F[1]]); ys = np.where(m.any(1))[0]; F = (ys.max() - ys.min()) * IDLE_H / IDLE_SRC_H / STANCE_H / (F[2] if len(F) > 2 else 1)
    s = IDLE_H / IDLE_SRC_H / F * RES   # (the idle's F 1.25: owner, Dec 2, the upright idle drawn 20% smaller so it fits beside his stance)
    anc = anchors(cells, rowof, sorted(set(idx)), mode)
    fix = chain_fix(src, cells); s0 = s
    placed = []
    for i in idx:
        s = s0 * fix[i]
        c = cells[i]; ys, xs = np.where(c[..., 3] > 8)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        ax, ay = anc[i]
        img = scaled(c[y0:y1, x0:x1], s)
        oy = (ay - y0) * s - (0 if mode in ('ground', 'fx', 'fxu', 'centre', 'feet', 'core', 'tip', 'floorc', 'plant', 'walk') else -AIR_Y * RES)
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

# sheets joined from two cuts (one animation drawn on two raw sheets): name -> the cut sheets, in order
JOIN = {
    'n8-comedown': ['n8-revert', 'n8-cough'],   # Feral ends: the wolf fades back into Largos, then he coughs it up
    # (name, drawings) picks some drawings of a cut sheet
    'n12-cork-all': ['n12-cork', 'n12-jS-land'],   # Cork Popper falls into the heavy landing (the old landing was his old cape)
    'n12-bull-all': ['n12-bull', ('n12-dash-stop', [0]), ('n12-bull', [0])],   # lariat, skid, stance
}

# Dec 8 (owner: "its okay if he leave the ground a little during corkpopper"): drawings of a joined sheet raised off the floor, {sheet: {drawing: sheet px up}}
LIFT = {'n12-cork-all': {3: 40, 4: 24}}

def join(name, parts, res):
    parts = [p if isinstance(p, tuple) else (p, None) for p in parts]
    lift = LIFT.get(name, {}); up = max(lift.values(), default=0)
    bl = [res[p] for p, _ in parts]
    L = max(b['originX'] for b in bl); Rr = max(b['frameW'] - b['originX'] for b in bl)
    T = max(b['originY'] for b in bl) + up; B = max(b['frameH'] - b['originY'] for b in bl)
    picks = [list(range(b['count'])) if ii is None else ii for b, (_, ii) in zip(bl, parts)]
    fw, fh, n = L + Rr, T + B, sum(len(ii) for ii in picks)
    out = Image.new('RGBA', (fw * n, fh)); k = 0
    for b, ii in zip(bl, picks):
        im = Image.open(OUT + b['image'][len('sheets/'):])
        for i in ii:
            fr = im.crop((i * b['frameW'], 0, (i + 1) * b['frameW'], b['frameH']))
            out.paste(fr, (k * fw + L - b['originX'], T - b['originY'] - lift.get(k, 0))); k += 1
    out.save(OUT + name + '.png')
    return {'image': f'sheets/{name}.png', 'columns': n, 'rows': 1, 'count': n, 'frameW': fw, 'frameH': fh,
            'originX': L, 'originY': T, 'scale': round(1 / RES, 5)}

if __name__ == '__main__':
    names = sys.argv[1:] or list(TABLE)
    res = {}
    for n in names:
        try: res[n] = build(n)
        except Exception as e: print('FAILED', n, repr(e)); continue
        print(n, res[n]['count'], 'drawings', res[n]['frameW'], 'x', res[n]['frameH'])
    for jn, parts in JOIN.items():
        nm = [p[0] if isinstance(p, tuple) else p for p in parts]
        if all(p in res for p in nm): res[jn] = join(jn, parts, res); print(jn, 'joined')
    path = '/tmp/claude-0/-home-user/5e191edc-b6bb-5030-948f-7464ea6e7c76/scratchpad/newcut/sprites.json'
    old = json.load(open(path)) if os.path.exists(path) else {}
    old.update(res); json.dump(old, open(path, 'w'), indent=1)
