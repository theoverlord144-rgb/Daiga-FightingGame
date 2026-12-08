# Fight HUD v1 in Ember Ink: angular, layered, fairly simple shapes. 1920x1080 (2x the 960x540 game).
import os, sys
ROOT = sys.argv[1]
B = '/_blob/'
INK, ASH, DEEP, BONE, GOLD, CRIM, HOT = '#121014', '#3a353b', '#1e1a1f', '#efe6d6', '#d4a640', '#c8202f', '#ff4d5e'
GLOW = {GOLD: 'drop-shadow(0 0 6px rgba(255,200,90,0.9)) drop-shadow(0 0 18px rgba(212,166,64,0.6))',
        CRIM: 'drop-shadow(0 0 6px rgba(255,77,94,0.95)) drop-shadow(0 0 18px rgba(200,32,47,0.75))'}
TGLOW = {GOLD: '0 0 10px #ffc85a, 0 0 26px #d4a640', CRIM: '0 0 10px #ff4d5e, 0 0 26px #c8202f'}
STROKE = '-3px -3px 0 #121014, 3px -3px 0 #121014, -3px 3px 0 #121014, 3px 3px 0 #121014, 0 4px 0 #121014'
D = "'Anton', sans-serif"; T = "'IBM Plex Sans Condensed', sans-serif"
SPR = {'avner': ('a21a084c3f85c9c1ac5f4201723a2891', 2256, 188, 390, 105),
       'malik': ('98a311c5a70c1efe32d667806851374c', 2576, 322, 396, 161)}

def poly(pts, flip):
    return 'polygon(' + ', '.join('%g%% %g%%' % ((100 - x) if flip else x, y) for x, y in pts) + ')'

def box(x, y, w, h, style='', inner='', flip=False, W=0):
    left = (W - x - w) if flip else x
    return '<div style="position: absolute; left: %gpx; top: %gpx; width: %gpx; height: %gpx; %s">%s</div>' % (left, y, w, h, style, inner)

def wrap(w, h, inner, extra=''):
    return '<div style="position: relative; width: %dpx; height: %dpx; flex: none; %s">%s</div>' % (w, h, extra, inner)

# ------------------------------------------------------------------ pieces (each draws inside its own w x h box)
HP_SHAPE = [(0, 0), (100, 24), (96.6, 100), (0, 100)]

def health(flip=False, pct=100, rec=0, low=False, col=GOLD, W=720, H=62):
    plate = box(0, 0, W, H, 'background: %s; clip-path: %s' % (INK, poly(HP_SHAPE, flip)))
    tw, th = W - 14, H - 14
    fill_col = HOT if low else BONE
    fill = box(0, 0, tw * pct / 100, th, 'background: %s' % fill_col, flip=flip, W=tw)
    recb = box(tw * pct / 100, 0, tw * rec / 100, th, 'background: %s; opacity: 0.85' % HOT, flip=flip, W=tw) if rec else ''
    stripe = box(0, 0, tw, 5, 'background: %s' % col)
    track = box(7, 7, tw, th, 'background: %s; clip-path: %s; overflow: hidden' % (DEEP, poly(HP_SHAPE, flip)), fill + recb + stripe, flip, W)
    glow = ('filter: %s;' % GLOW[CRIM]) if low else ''
    return wrap(W, H, '<div style="position: absolute; inset: 0; %s">%s</div>' % (glow, plate + track))

def name(text, flip=False, col=GOLD, W=380, H=56):
    slash = box(0, 22, 250, 24, 'background: %s; clip-path: %s' % (col, poly([(4, 0), (100, 0), (92, 100), (0, 100)], flip)), flip=flip, W=W)
    al = 'right: 6px; text-align: right' if flip else 'left: 6px'
    txt = ('<div style="position: absolute; top: 0; %s; font: 400 44px/1 %s; color: %s; letter-spacing: 0.02em; transform: skewX(-10deg); text-shadow: %s">%s</div>'
           % (al, D, BONE, STROKE, text))
    return wrap(W, H, slash + txt)

def portrait(cid, flip=False, col=GOLD, W=176, H=150):
    shape = poly([(0, 0), (100, 0), (86, 100), (0, 100)], flip)
    blob, sw, fw, fh, ox = SPR[cid]
    s = 560 / fh
    pw = fw * s
    img_left = -(pw - W) / 2 + (18 if not flip else -18)
    tr = 'transform: scaleX(-1);' if flip else ''
    img = ('<div style="position: absolute; left: %gpx; top: -6px; width: %gpx; height: %gpx; overflow: hidden; %s">'
           '<img src="%s%s" alt="%s portrait (placeholder from idle sprite)" style="position: absolute; left: 0; top: 0; width: %gpx; height: %gpx; max-width: none"></div>'
           % (img_left, pw, fh * s, tr, B, blob, cid.title(), sw * s, fh * s))
    outer = box(0, 0, W, H, 'background: %s; clip-path: %s' % (col, shape))
    inner = box(5, 5, W - 10, H - 10, 'background: %s; clip-path: %s; overflow: hidden' % (ASH, shape),
                '<div style="position: absolute; left: -5px; top: -5px; width: %dpx; height: %dpx">%s</div>' % (W, H, img), flip, W)
    return wrap(W, H, outer + inner)

def absolve(ready=True, flip=False, col=GOLD, W=176, H=40):
    shape = poly([(0, 0), (100, 0), (91, 100), (0, 100)], flip)
    border = col if ready else ASH
    plate = box(0, 0, W, H, 'background: %s; clip-path: %s' % (border, shape))
    inner_bg = INK
    txtc = col if ready else '#6d666f'
    gl = ('text-shadow: %s;' % TGLOW[col]) if ready else ''
    diamond = '<div style="width: 12px; height: 12px; transform: rotate(45deg); background: %s; %s"></div>' % (txtc, ('box-shadow: 0 0 10px ' + col) if ready else '')
    row = ('<div style="position: absolute; inset: 0; display: flex; align-items: center; gap: 10px; padding: 0 16px; flex-direction: %s; font: 400 22px/1 %s; letter-spacing: 0.08em; color: %s; %s">%s<span>%s</span></div>'
           % ('row-reverse' if flip else 'row', D, txtc, gl, diamond, 'ABSOLVE' if ready else 'USED'))
    inner = box(3, 3, W - 6, H - 6, 'background: %s; clip-path: %s' % (inner_bg, shape), row, flip, W)
    f = ('filter: %s;' % GLOW[col]) if ready else ''
    return wrap(W, H, '<div style="position: absolute; inset: 0; %s">%s</div>' % (f, plate + inner))

def seals(won=1, flip=False, col=GOLD, W=74, H=32):
    out = ''
    for i in range(2):
        on = i < won
        x = 8 + i * 36
        out += box(x, 4, 24, 24, 'background: %s; border: 3px solid %s; box-sizing: border-box; transform: rotate(%s); %s'
                   % (col if on else BONE, INK, '6deg' if i == 0 else '-5deg', ('box-shadow: 0 0 12px ' + col) if on else ''), flip=flip, W=W)
    return wrap(W, H, out)

def timer(text='95', hot=False, W=176, H=140):
    shape = poly([(0, 0), (100, 0), (93, 66), (50, 100), (7, 66)], False)
    rim = CRIM
    outer = box(0, 0, W, H, 'background: %s; clip-path: %s' % (rim, shape))
    inner = box(6, 0, W - 12, H - 9, 'background: %s; clip-path: %s' % (INK, shape))
    numc = HOT
    size = 92 if text != '∞' else 100
    num = ('<div style="position: absolute; left: 0; right: 0; top: 6px; text-align: center; font: 400 %dpx/1 %s; color: %s; transform: skewX(-6deg); text-shadow: %s">%s</div>'
           % (size, D, numc, TGLOW[CRIM] if hot else '0 0 8px rgba(255,77,94,0.55)', text))
    f = ('filter: %s;' % GLOW[CRIM]) if hot else ''
    return wrap(W, H, '<div style="position: absolute; inset: 0; %s">%s</div>' % (f, outer + inner + num))

BLADE = [(3.5, 0), (100, 0), (95, 100), (0, 100)]

def devotion(n=3, partial=0, flip=False, col=GOLD, W=680, H=110):
    maxed = n >= 4
    numshape = poly([(0, 0), (100, 0), (80, 100), (0, 100)], flip)
    nb = box(0, 0, 110, 92, 'background: %s; clip-path: %s' % (col, numshape), flip=flip, W=W)
    nbi = box(5, 5, 100, 82, 'background: %s; clip-path: %s' % (INK, numshape),
              '<div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding-%s: 14px; font: 400 64px/1 %s; color: %s; transform: skewX(-8deg); text-shadow: %s">%d</div>'
              % ('left' if flip else 'right', D, col, TGLOW[col] if n else 'none', n), flip, W)
    blade = box(96, 22, 560, 46, 'background: %s; clip-path: %s' % (INK, poly(BLADE, flip)), flip=flip, W=W)
    segs = ''
    for i in range(4):
        full = i < n
        part = (i == n and partial)
        x = 118 + i * 130
        seg_inner = ''
        if part:
            seg_inner = box(0, 0, 118 * partial / 100, 30, 'background: %s; opacity: 0.55' % col, flip=flip, W=118)
        segs += box(x, 30, 118, 30, 'transform: skewX(%s); background: %s; overflow: hidden; %s'
                    % ('24deg' if flip else '-24deg', col if full else ASH, ('box-shadow: 0 0 14px ' + col) if full else ''), seg_inner, flip, W)
    lab = 'MAX' if maxed else 'DEVOTION'
    al = 'right: 120px; text-align: right' if flip else 'left: 120px'
    label = ('<div style="position: absolute; top: 74px; %s; font: 400 26px/1 %s; letter-spacing: 0.12em; color: %s; transform: skewX(-10deg); text-shadow: %s">%s</div>'
             % (al, D, col if maxed else BONE, (TGLOW[col] if maxed else STROKE), lab))
    f = ('filter: %s;' % GLOW[col]) if maxed else ''
    return wrap(W, H, '<div style="position: absolute; inset: 0; %s">%s</div>' % (f, nb + nbi + blade + segs + label))

def gauge(label, total, lit, flip=False, col=GOLD, kind='flame', W=340, H=40):
    plate = box(0, 0, W, H, 'background: rgba(18,16,20,0.85); clip-path: %s' % poly([(0, 0), (100, 0), (94, 100), (0, 100)], flip))
    al = 'right: 14px; text-align: right' if flip else 'left: 14px'
    lab = '<div style="position: absolute; top: 9px; %s; font: 600 17px/1 %s; letter-spacing: 0.2em; color: %s">%s</div>' % (al, T, BONE, label)
    pips = ''
    for i in range(total):
        on = i < lit
        x = 150 + i * 46
        if kind == 'flame':
            st = 'border-radius: 50%% 0 50%% 50%%; transform: rotate(-45deg); background: %s; %s' % (col if on else ASH, ('box-shadow: 0 0 12px ' + col) if on else '')
            pips += box(x, 11, 20, 20, st, flip=flip, W=W)
        else:
            st = 'transform: skewX(%s); background: %s; %s' % ('24deg' if flip else '-24deg', col if on else ASH, ('box-shadow: 0 0 12px ' + col) if on else '')
            pips += box(x, 12, 36, 16, st, flip=flip, W=W)
    return wrap(W, H, plate + lab + pips)

def combo(n='12', dmg='4,320', flip=False, col=GOLD, W=300, H=210):
    al = 'right: 0; align-items: flex-end' if flip else 'left: 0; align-items: flex-start'
    return wrap(W, H, '<div style="position: absolute; top: 0; %s; display: flex; flex-direction: column">'
                '<div style="font: 400 128px/0.95 %s; color: %s; transform: skewX(-10deg); text-shadow: %s, %s">%s</div>'
                '<div style="margin-top: -6px; padding: 4px 16px; background: %s; font: 400 30px/1 %s; letter-spacing: 0.08em; color: %s; transform: skewX(-18deg); box-shadow: 0 0 18px %s">HITS</div>'
                '<div style="padding-top: 10px; font: 600 22px %s; color: %s; text-shadow: %s">%s damage</div></div>'
                % (al, D, BONE, STROKE, TGLOW[col], n, CRIM, D, BONE, HOT, T, BONE, STROKE, dmg))

def callout(text, col):
    return ('<div style="padding: 6px 22px; background: %s; font: 400 34px/1 %s; letter-spacing: 0.06em; color: %s; clip-path: polygon(6%% 0, 100%% 0, 94%% 100%%, 0 100%%); filter: %s">%s</div>'
            % (col, D, INK if col != CRIM else BONE, GLOW[col], text))

def at(x, y, inner):
    return '<div style="position: absolute; left: %dpx; top: %dpx">%s</div>' % (x, y, inner)

# ------------------------------------------------------------------ stage (volcanic at 2x), fighters
GROUND, CX = 940, 960
def layer(blob, w, h, ks, g):
    return ('<img src="%s%s" alt="" style="position: absolute; left: %gpx; top: %gpx; width: %gpx; height: %gpx; max-width: none">'
            % (B, blob, CX - w * ks / 2, GROUND - g * ks, w * ks, h * ks))
def fighter(cid, x, flip):
    blob, sw, fw, fh, ox = SPR[cid]
    left = x - (fw - ox if flip else ox)
    return ('<div style="position: absolute; left: %dpx; top: %dpx; width: 220px; height: 22px; border-radius: 50%%; background: rgba(0,0,0,0.4)"></div>' % (x - 110, GROUND - 10)
            + '<div style="position: absolute; left: %gpx; top: %gpx; width: %gpx; height: %gpx; overflow: hidden; %s"><img src="%s%s" alt="%s" style="position: absolute; left: 0; top: 0; width: %gpx; height: %gpx; max-width: none"></div>'
            % (left, GROUND - fh + 2, fw, fh, 'transform: scaleX(-1);' if flip else '', B, blob, cid.title(), sw, fh))

stage = (layer('57ff41b46256e56d21a4f559cba1fd68', 1680, 720, 1.7, 620) + layer('2794ff8d23ac5615137dfe6182c69c34', 3840, 1620, 1.0, 990)
         + fighter('avner', 760, False) + fighter('malik', 1160, True)
         + '<div style="position: absolute; left: 0; top: 0; width: 1920px; height: 260px; background: linear-gradient(rgba(10,8,12,0.55), rgba(10,8,12,0))"></div>'
         + '<div style="position: absolute; left: 0; bottom: 0; width: 1920px; height: 200px; background: linear-gradient(rgba(10,8,12,0), rgba(10,8,12,0.5))"></div>')

hud = (at(24, 18, portrait('avner')) + at(1720, 18, portrait('malik', True, CRIM))
       + at(192, 30, health(False, 74, 10)) + at(1008, 30, health(True, 58, 0, False, CRIM))
       + at(872, 8, timer('95'))
       + at(204, 96, name('AVNER')) + at(1336, 96, name('MALIK', True, CRIM))
       + at(24, 174, absolve(True)) + at(1720, 174, absolve(True, True, CRIM))
       + at(792, 98, seals(1)) + at(1054, 98, seals(0, True, CRIM))
       + at(36, 380, combo())
       + at(24, 908, gauge('LANTERN', 3, 2)) + at(1556, 908, gauge('RITE', 3, 3, True, CRIM, 'bar'))
       + at(24, 958, devotion(3, 40)) + at(1216, 958, devotion(2, 0, True, CRIM)))

def page(title, w, h, ground, body):
    return '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>%s</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&amp;family=IBM+Plex+Sans+Condensed:wght@400;500;600&amp;display=swap">
<style>
body{margin:0}
a{color:#b4aca0}a:hover{color:#efe6d6}
</style>
</helmet>
<div style="position: relative; width: %dpx; height: %dpx; overflow: hidden; background: %s">
%s
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":%d,"height":%d}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
''' % (title, w, h, ground, body, w, h)

os.makedirs(os.path.join(ROOT, 'project'), exist_ok=True)
open(os.path.join(ROOT, 'project', 'HudFight.dc.html'), 'w').write(page('Fight HUD v1 · in a match', 1920, 1080, '#000', stage + hud))

# ------------------------------------------------------------------ parts & states sheet
def lab(x, y, text, sub=''):
    return at(x, y, '<div style="font: 600 15px %s; letter-spacing: 0.2em; text-transform: uppercase; color: #b4aca0">%s</div>%s'
              % (T, text, ('<div style="font: 400 15px %s; color: #8d8590; padding-top: 4px; max-width: 560px">%s</div>' % (T, sub)) if sub else ''))
def cap(x, y, text):
    return at(x, y, '<div style="font: 500 15px %s; color: %s">%s</div>' % (T, BONE, text))
def section(x, y, text):
    return at(x, y, '<div style="font: 400 40px/1 %s; color: %s; letter-spacing: 0.02em">%s</div>' % (D, BONE, text))

S = []
S.append(at(64, 56, '<div style="font: 600 15px %s; letter-spacing: 0.2em; color: %s">EMBER INK · FIGHT HUD V1</div>'
            '<div style="font: 400 72px/1.05 %s; color: %s; padding-top: 8px">Parts &amp; states</div>'
            '<div style="font: 400 19px/1.45 %s; color: #b4aca0; max-width: 1100px; padding-top: 10px">Angled, layered plates: an ink backing, a thin player-color edge, then the fill. One rule for glow: it only appears when something is charged, ready or in danger. P1 is gold, P2 is crimson; every P2 piece is the P1 piece mirrored.</div>'
            % (T, GOLD, D, BONE, T)))
# health
S.append(section(64, 270, 'HEALTH'))
S.append(lab(64, 320, 'Fill drains from the timer side', 'Bone fill, gold or crimson top edge. Red chunk = recoverable damage.'))
S.append(at(64, 400, health(False, 100, 0))); S.append(cap(64, 470, 'Full'))
S.append(at(64, 510, health(False, 62, 14))); S.append(cap(64, 580, 'Hit · recoverable damage showing'))
S.append(at(64, 620, health(False, 18, 0, True))); S.append(cap(64, 690, 'Under 25% · fill turns hot red and the bar glows (danger)'))
# devotion
S.append(section(900, 270, 'DEVOTION'))
S.append(lab(900, 320, 'Four bars, the number counts full bars', 'A filling bar shows faint. At 4 the whole meter glows and the label reads MAX.'))
S.append(at(900, 400, devotion(0, 60))); S.append(cap(1600, 440, '0 · filling'))
S.append(at(900, 520, devotion(2, 30))); S.append(cap(1600, 560, '2'))
S.append(at(900, 640, devotion(4, 0))); S.append(cap(1600, 680, '4 · MAX'))
# row 3
S.append(section(64, 800, 'TIMER'))
S.append(at(64, 860, timer('95'))); S.append(cap(64, 1010, 'Normal'))
S.append(at(270, 860, timer('07', True))); S.append(cap(270, 1010, '10 and under · glows'))
S.append(at(476, 860, timer('∞'))); S.append(cap(476, 1010, 'Training'))
S.append(section(720, 800, 'ABSOLVE'))
S.append(at(720, 870, absolve(True))); S.append(cap(720, 920, 'Ready'))
S.append(at(720, 960, absolve(False))); S.append(cap(720, 1010, 'Used this round'))
S.append(section(960, 800, 'ROUNDS'))
S.append(at(960, 870, seals(0))); S.append(cap(1050, 876, '0 won'))
S.append(at(960, 920, seals(1))); S.append(cap(1050, 926, '1 won'))
S.append(at(960, 970, seals(2, False, CRIM))); S.append(cap(1050, 976, '2 won (P2)'))
S.append(section(1180, 800, 'NAMES'))
S.append(at(1180, 866, name('AVNER'))); S.append(at(1180, 936, name("WAR'TEUN", False, CRIM)))
# row 4
S.append(section(64, 1080, 'CHARACTER GAUGES'))
S.append(lab(64, 1130, 'Sit just above Devotion', 'Each fighter fills in their own label and pip count.'))
S.append(at(64, 1200, gauge('LANTERN', 3, 2))); S.append(cap(420, 1210, "Avner · lantern flames"))
S.append(at(64, 1256, gauge('RITE', 3, 3, False, GOLD, 'bar'))); S.append(cap(420, 1266, 'Malik · Rite'))
S.append(at(64, 1312, gauge('RESONANCE', 3, 1, False, GOLD, 'bar'))); S.append(cap(420, 1322, "War'Teun · Resonance"))
S.append(section(720, 1080, 'COMBO &amp; CALLOUTS'))
S.append(at(720, 1140, combo()))
S.append(at(1060, 1150, '<div style="display: flex; flex-direction: column; gap: 18px; align-items: flex-start">' + callout('COUNTER', GOLD) + callout('PUNISH', CRIM) + callout('WITNESS', GOLD) + '</div>'))
S.append(section(1400, 1080, 'PORTRAITS'))
S.append(at(1400, 1140, '<div style="display: flex; gap: 20px">' + portrait('avner') + portrait('malik', True, CRIM) + '</div>'))
S.append(cap(1400, 1304, 'Placeholders cropped from idle sprites; real portrait art goes in 05_characters/*/hud-portrait'))
open(os.path.join(ROOT, 'project', 'HudParts.dc.html'), 'w').write(page('Fight HUD v1 · parts and states', 1920, 1400, INK, ''.join(S)))
print('ok')
