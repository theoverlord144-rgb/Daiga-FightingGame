import json, os, sys
ROOT = sys.argv[1]
B = '/_blob/'
IMG = dict(
    d_sky='cf3ba19bfb2b0507ad165fa7a5687425', d_far='04e4a567893e1680c711bf2a677f598c',
    d_mid='d16babdd7b3df7d2d2485254843cdec5', d_close='e0096b6b1a247ebb609ff909eff61d92',
    d_extra='101ebf19e4529eaa5806bc2b4372e0fd',
    n_back='fe1c97cd95fc2ec02e42a10881d6f45b', n_fence='5a5abcc58a4a3804e69a160041550e48',
    n_side='168ece531ee4c7e30e78edfb24fe2777', n_rig='e21a678f183957d1ab3b89b6249a6b20',
    n_ring='4dec44c733973e955a6e8d22af43253c',
    v_back='57ff41b46256e56d21a4f559cba1fd68', v_arena='2794ff8d23ac5615137dfe6182c69c34',
)
SPR = {  # blob, sheetW, frameW, frameH, originX
    'avner': ('a21a084c3f85c9c1ac5f4201723a2891', 2256, 188, 390, 105),
    'malik': ('98a311c5a70c1efe32d667806851374c', 2576, 322, 396, 161),
    'khairo': ('36a9d2938fcd441e90752c865149e65f', 2660, 266, 259, 133),
    'warteun': ('800c41c6846ee8f15cb7d7901528e157', 2100, 175, 388, 79),
    'toyle': ('3f1e59c65f9e9c76a5f03c71a01e84c7', 1450, 145, 419, 72),
}
NAMES = {'avner': 'Avner', 'malik': 'Malik', 'khairo': 'Khairo', 'warteun': "War'Teun", 'toyle': 'Toyle'}
K = 1040 / 960   # game px -> mock px
GROUND = 509     # mock y of the ground line

def layer(blob, w, h, scale, ground):
    ks = scale * K
    W, H = w * ks, h * ks
    top = GROUND - ground * ks
    left = 520 - W / 2
    return ('<img src="%s%s" alt="" style="position: absolute; left: %.1fpx; top: %.1fpx; width: %.1fpx; height: %.1fpx; max-width: none">'
            % (B, IMG[blob], left, top, W, H))

STAGES = {
    'desert': [('d_sky', 2688, 1152, .5, 1252), ('d_far', 2688, 1152, .45, 1121), ('d_mid', 2688, 1152, .5, 1030),
               ('d_close', 2688, 1152, .5, 100), ('d_extra', 2688, 1152, .45, 1236)],
    'neon': [('n_back', 3840, 1620, .4, 1225), ('n_fence', 3840, 1620, .42, 1177), ('n_side', 3840, 1620, .4, 1150),
             ('n_rig', 3840, 1620, .5, 1051), ('n_ring', 3840, 1620, .68, 1130)],
    'volcanic': [('v_back', 1680, 720, .85, 620), ('v_arena', 3840, 1620, .5, 990)],
}

def fighter(cid, x, flip):
    blob, sw, fw, fh, ox = SPR[cid]
    fs = 0.5 * K
    w, h = fw * fs, fh * fs
    left = x - (w - ox * fs if flip else ox * fs)
    top = GROUND - (fh - 2) * fs
    tr = ' transform: scaleX(-1);' if flip else ''
    shadow = ('<div style="position: absolute; left: %.1fpx; top: %dpx; width: 110px; height: 12px; border-radius: 50%%; background: rgba(0,0,0,0.35)"></div>'
              % (x - 55, GROUND - 6))
    return shadow + ('<div style="position: absolute; left: %.1fpx; top: %.1fpx; width: %.1fpx; height: %.1fpx; overflow: hidden;%s">'
                     '<img src="%s%s" alt="%s idle" style="position: absolute; left: 0; top: 0; width: %.1fpx; height: %.1fpx; max-width: none"></div>'
                     % (left, top, w, h, tr, B, blob, NAMES[cid], sw * fs, fh * fs))

def portrait(cid, tw, th, target_h=250, dy=4):
    blob, sw, fw, fh, ox = SPR[cid]
    s = target_h / fh
    left = -(fw * s - tw) / 2
    return ('<img src="%s%s" alt="%s" style="position: absolute; left: %.1fpx; top: %dpx; width: %.1fpx; height: %.1fpx; max-width: none">'
            % (B, blob, NAMES[cid], left, dy, sw * s, fh * s))

def game_frame(stage, hud):
    layers = ''.join(layer(*l) for l in STAGES[stage])
    return ('<div style="position: relative; width: 1040px; height: 585px; overflow: hidden; border-radius: 6px; background: #000; flex: none">'
            + layers + fighter('avner', 380, False) + fighter('malik', 660, True)
            + '<div style="position: absolute; left: 0; top: 0; width: 1040px; height: 110px; background: linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0))"></div>'
            + hud + '</div>')

def swatches(sw, label_color, sub_color, font):
    cells = ''
    for name, hexv, use in sw:
        border = 'box-shadow: inset 0 0 0 1px rgba(255,255,255,0.18);'
        cells += ('<div style="display: flex; flex-direction: column; gap: 6px">'
                  '<div style="height: 64px; border-radius: 4px; background: %s; %s"></div>'
                  '<div style="font: 600 13px %s; color: %s">%s</div>'
                  '<div style="font: 400 12px %s; color: %s">%s · %s</div></div>'
                  % (hexv, border, font, label_color, name, font, sub_color, hexv.upper(), use))
    return '<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px">' + cells + '</div>'

def page(title, fonts, ground, body):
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?%s&amp;display=swap">
<style>
body{margin:0}
a{color:#bbb}a:hover{color:#fff}
button{cursor:pointer}
</style>
</helmet>
<div style="width: 1600px; height: 1100px; box-sizing: border-box; padding: 56px; background: %s; display: flex; flex-direction: column; gap: 32px; overflow: hidden">
%s
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1600,"height":1100}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
''' % (title, fonts, ground, body)

def header(eyebrow, name, tagline, chips, c):
    chip_html = ''.join('<div style="padding: 8px 14px; border: 1px solid %s; border-radius: %s; font: 500 14px %s; color: %s">%s</div>'
                        % (c['chipBorder'], c['chipRadius'], c['body'], c['ink'], t) for t in chips)
    return ('<div style="display: flex; justify-content: space-between; align-items: flex-end; gap: 32px">'
            '<div style="display: flex; flex-direction: column; gap: 8px">'
            '<div style="font: 600 14px %s; letter-spacing: 0.2em; text-transform: uppercase; color: %s">%s</div>'
            '<h1 style="margin: 0; font: %s; color: %s; letter-spacing: %s">%s</h1>'
            '<p style="margin: 0; font: 400 18px/1.45 %s; color: %s; max-width: 760px">%s</p></div>'
            '<div style="display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; max-width: 560px">%s</div></div>'
            % (c['body'], c['accent'], eyebrow, c['h1'], c['ink'], c['h1Track'], name, c['body'], c['dim'], tagline, chip_html))

def card(title, inner, c, w):
    return ('<div style="width: %dpx; flex: none; box-sizing: border-box; padding: 20px; border-radius: %s; background: %s; border: 1px solid %s; display: flex; flex-direction: column; gap: 14px">'
            '<div style="font: 600 12px %s; letter-spacing: 0.18em; text-transform: uppercase; color: %s">%s</div>%s</div>'
            % (w, c['cardRadius'], c['card'], c['cardBorder'], c['body'], c['dim'], title, inner))

def board(c, hud, stage, menu, tiles, announcer, typespec):
    right = ('<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 28px">'
             + '<div style="display: flex; flex-direction: column; gap: 14px"><div style="font: 600 12px %s; letter-spacing: 0.18em; text-transform: uppercase; color: %s">Palette</div>%s</div>'
             % (c['body'], c['dim'], swatches(c['swatches'], c['ink'], c['dim'], c['body']))
             + typespec + '</div>')
    top = '<div style="display: flex; gap: 48px">' + game_frame(stage, hud) + right + '</div>'
    bottom = ('<div style="display: flex; gap: 24px">'
              + card('Menu', menu, c, 360) + card('Character select · P1 / P2 cursors', tiles, c, 640)
              + card('Announcer', announcer, c, 440) + '</div>')
    return header(c['eyebrow'], c['name'], c['tagline'], c['chips'], c) + top + bottom

def tiles_row(tile_fn):
    return '<div style="display: flex; gap: 12px; padding-top: 8px">' + ''.join(tile_fn(cid, i) for i, cid in enumerate(SPR)) + '</div>'

# ---------------------------------------------------------------- A: LANTERN RITE
A = dict(
    eyebrow='Direction A', name='Lantern Rite',
    tagline='Sacred dusk. Pointed arches, lantern gold and moonlight, thin engraved rules like an illuminated manuscript. Built straight from the cast\'s vocabulary: Devotion, Vow, Rite, Absolve, Witness.',
    chips=['Ritual', 'Warm gold on night violet', 'Pointed arches', 'Engraved, not chunky'],
    ink='#f3e9d2', dim='#b9aecb', accent='#f2b84b',
    body="'Alegreya Sans', sans-serif", h1="700 64px 'Cinzel', serif", h1Track='0.04em',
    chipBorder='rgba(242,184,75,0.45)', chipRadius='999px',
    card='#221838', cardBorder='rgba(242,184,75,0.25)', cardRadius='10px',
    swatches=[('Night Violet', '#1a1230', 'ground'), ('Dusk Plum', '#3b2350', 'panels'), ('Bone', '#f3e9d2', 'text'),
              ('Lantern Gold', '#f2b84b', 'P1 · highlight'), ('Moon Blue', '#7fa8ff', 'P2'), ('Ember', '#e0662e', 'damage · hits')],
)
GA = "'Cinzel', serif"; BA = A['body']

def hud_a():
    def bar(left, flip):
        inner_r = 'right' if not flip else 'left'
        clip = 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)' if not flip else \
               'polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)'
        fill_w = 78 if not flip else 64
        dmg = 9
        fill_pos = ('left: 0' if not flip else 'right: 0')
        dmg_pos = ('left: %d%%' % fill_w if not flip else 'right: %d%%' % fill_w)
        return ('<div style="position: absolute; top: 22px; %s; width: 400px; height: 24px; padding: 3px; box-sizing: border-box; background: #f2b84b; clip-path: %s">'
                '<div style="position: relative; width: 100%%; height: 100%%; background: #1a1230; clip-path: %s">'
                '<div style="position: absolute; top: 0; bottom: 0; %s; width: %d%%; background: #f3e9d2"></div>'
                '<div style="position: absolute; top: 0; bottom: 0; %s; width: %d%%; background: #e0662e"></div>'
                '</div></div>' % (left, clip, clip, fill_pos, fill_w, dmg_pos, dmg))
    def name(left, align, n, sub, pips_flip):
        pip = lambda on: '<div style="width: 9px; height: 9px; transform: rotate(45deg); border: 1.5px solid #f2b84b; background: %s"></div>' % ('#f2b84b' if on else 'transparent')
        pips = '<div style="display: flex; gap: 8px; padding: 0 4px">' + pip(True) + pip(False) + '</div>'
        txt = ('<div style="display: flex; flex-direction: column; align-items: %s"><div style="font: 700 17px %s; color: #f3e9d2; letter-spacing: 0.08em">%s</div>'
               '<div style="font: italic 400 12px %s; color: #e2d6f0">%s</div></div>' % (align, GA, n, BA, sub))
        row = (txt + pips) if not pips_flip else (pips + txt)
        return '<div style="position: absolute; top: 52px; %s; display: flex; align-items: center; gap: 10px">%s</div>' % (left, row)
    timer = ('<div style="position: absolute; left: 485px; top: 10px; width: 70px; height: 70px; box-sizing: border-box; border: 2px solid #f2b84b; '
             'border-radius: 35px 35px 4px 4px; background: #1a1230; display: flex; align-items: center; justify-content: center; padding-top: 6px">'
             '<div style="font: 700 30px %s; color: #f3e9d2">99</div></div>' % GA)
    def devotion(side, flip, n):
        cells = ''
        for i in range(4):
            full = i < 3
            part = i == 3
            cells += ('<div style="position: relative; width: 40px; height: 46px; box-sizing: border-box; border: 1.5px solid #f2b84b; border-radius: 20px 20px 2px 2px; background: #1a1230; overflow: hidden">'
                      '<div style="position: absolute; left: 0; right: 0; bottom: 0; height: %s; background: #f2b84b"></div></div>'
                      % ('100%' if full else ('40%' if part else '0')))
        num = ('<div style="width: 54px; height: 54px; box-sizing: border-box; border-radius: 50%%; border: 2px solid #f2b84b; background: #1a1230; display: flex; align-items: center; justify-content: center; font: 700 26px %s; color: #f2b84b">%d</div>' % (GA, n))
        meter = '<div style="display: flex; gap: 6px; align-items: flex-end">' + cells + '</div>'
        label = '<div style="font: 700 12px %s; letter-spacing: 0.25em; color: #f3e9d2">DEVOTION</div>' % GA
        row = (num + meter) if not flip else (meter + num)
        al = 'flex-start' if not flip else 'flex-end'
        return ('<div style="position: absolute; bottom: 18px; %s; display: flex; flex-direction: column; gap: 6px; align-items: %s">'
                '<div style="display: flex; gap: 10px; align-items: center">%s</div>%s</div>' % (side, al, row, label))
    combo = ('<div style="position: absolute; left: 28px; top: 150px; display: flex; flex-direction: column">'
             '<div style="display: flex; align-items: baseline; gap: 8px"><div style="font: 900 56px/1 %s; color: #f2b84b">12</div>'
             '<div style="font: 700 18px %s; letter-spacing: 0.15em; color: #f3e9d2">HITS</div></div>'
             '<div style="font: 500 14px %s; color: #f3e9d2">4,320 damage</div></div>' % (GA, GA, BA))
    return (bar('left: 28px', False) + bar('right: 28px', True) + timer
            + name('left: 28px', 'flex-start', 'AVNER', 'The Lantern-Bearer', False)
            + name('right: 28px', 'flex-end', 'MALIK', 'Install ready', True)
            + devotion('left: 28px', False, 3) + devotion('right: 28px', True, 2) + combo)

def menu_a():
    def item(label, state):
        if state == 'on':
            st = 'border: 1.5px solid #f2b84b; background: #3b2350; color: #f3e9d2'
            mark = '<span style="width: 8px; height: 8px; transform: rotate(45deg); background: #f2b84b; flex: none"></span>'
        elif state == 'off':
            st = 'border: 1.5px solid transparent; background: transparent; color: #8a80a0'
            mark = '<span style="width: 8px; flex: none"></span>'
        else:
            st = 'border: 1.5px solid transparent; background: transparent; color: #f3e9d2'
            mark = '<span style="width: 8px; flex: none"></span>'
        return ('<button type="button" style="display: flex; align-items: center; gap: 14px; height: 48px; padding: 0 18px; border-radius: 24px 24px 4px 4px; font: 700 18px %s; letter-spacing: 0.12em; text-align: left; %s">%s%s</button>'
                % (GA, st, mark, label))
    return ('<div style="display: flex; flex-direction: column; gap: 6px">' + item('VERSUS', 'on') + item('TRAINING', '') + item('ONLINE', 'off')
            + '</div><div style="font: 400 13px %s; color: #b9aecb">Selected · idle · locked</div>' % BA)

def tile_a(cid, i):
    ring = ''
    if cid == 'avner':
        ring = '<div style="position: absolute; inset: -5px; border: 2.5px solid #f2b84b; border-radius: 48px 48px 6px 6px"></div><div style="position: absolute; left: 6px; top: -22px; font: 700 13px %s; color: #f2b84b">P1</div>' % GA
    if cid == 'malik':
        ring = '<div style="position: absolute; inset: -5px; border: 2.5px solid #7fa8ff; border-radius: 48px 48px 6px 6px"></div><div style="position: absolute; right: 6px; top: -22px; font: 700 13px %s; color: #7fa8ff">P2</div>' % GA
    return ('<div style="position: relative; width: 104px; flex: none; display: flex; flex-direction: column; gap: 8px; align-items: center">'
            '<div style="position: relative; width: 104px; height: 128px">'
            '<div style="position: absolute; inset: 0; overflow: hidden; border-radius: 44px 44px 4px 4px; background: #3b2350; box-shadow: inset 0 0 0 1px rgba(242,184,75,0.45)">%s</div>%s</div>'
            '<div style="font: 700 12px %s; letter-spacing: 0.1em; color: #f3e9d2">%s</div></div>'
            % (portrait(cid, 104, 128), ring, GA, NAMES[cid].upper()))

def ann_a():
    return ('<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; height: 150px; border-radius: 8px; background: #1a1230">'
            '<div style="font: 700 16px %s; letter-spacing: 0.5em; color: #f2b84b">ROUND</div>'
            '<div style="font: 900 64px/1 %s; color: #f3e9d2; letter-spacing: 0.1em">I</div>'
            '<div style="width: 180px; height: 1px; background: #f2b84b"></div>'
            '<div style="font: 700 22px %s; letter-spacing: 0.4em; color: #f3e9d2; padding-top: 6px">BEGIN THE RITE</div></div>'
            '<div style="font: 400 13px %s; color: #b9aecb">Roman numerals. “FIGHT” becomes a vow-like line.</div>' % (GA, GA, GA, BA))

def type_a():
    return ('<div style="display: flex; flex-direction: column; gap: 10px">'
            '<div style="font: 600 12px %s; letter-spacing: 0.18em; text-transform: uppercase; color: #b9aecb">Type</div>'
            '<div style="font: 700 44px/1.05 %s; color: #f3e9d2">Cinzel</div>'
            '<div style="font: 400 15px %s; color: #b9aecb">Display · names, numbers, announcer. Carved Roman capitals.</div>'
            '<div style="font: 500 26px %s; color: #f3e9d2; padding-top: 10px">Alegreya Sans</div>'
            '<div style="font: 400 15px/1.5 %s; color: #b9aecb">Body · menus, move lists, settings. Humanist, so it stays warm next to Cinzel and reads at small sizes.</div></div>'
            % (BA, GA, BA, BA, BA))

# ---------------------------------------------------------------- B: NEON VIGIL
GB = "'Chakra Petch', sans-serif"
Bc = dict(
    eyebrow='Direction B', name='Neon Vigil',
    tagline='An underground fight club that keeps a shrine. Hard slants, tube-light glow, signage energy. The sacred words turn into neon signs. Loud and fast, the closest match to the Marvel-speed feel.',
    chips=['Street', 'Cyan vs magenta', 'Slanted shapes', 'Glow on black'],
    ink='#eef3ff', dim='#9aa3c0', accent='#22e3ff',
    body=GB, h1="700 64px 'Chakra Petch', sans-serif", h1Track='0.02em',
    chipBorder='rgba(34,227,255,0.5)', chipRadius='0',
    card='#12121f', cardBorder='rgba(255,46,136,0.3)', cardRadius='0',
    swatches=[('Void', '#0a0a12', 'ground'), ('Steel', '#1d1f33', 'panels'), ('Signal White', '#eef3ff', 'text'),
              ('Tube Cyan', '#22e3ff', 'P1'), ('Hot Magenta', '#ff2e88', 'P2 · damage'), ('Acid Yellow', '#f6ff4a', 'combo · alerts')],
)

def hud_b():
    def bar(side, flip, col, w):
        sk = 'skewX(-20deg)' if not flip else 'skewX(20deg)'
        fill_pos = 'left: 0' if not flip else 'right: 0'
        dmg_pos = ('left: %d%%' % w) if not flip else ('right: %d%%' % w)
        return ('<div style="position: absolute; top: 24px; %s; width: 392px; height: 22px; transform: %s; border: 2px solid %s; background: rgba(10,10,18,0.85); box-shadow: 0 0 12px %s">'
                '<div style="position: absolute; top: 2px; bottom: 2px; %s; width: %d%%; background: %s"></div>'
                '<div style="position: absolute; top: 2px; bottom: 2px; %s; width: 9%%; background: #f6ff4a"></div></div>'
                % (side, sk, col, col, fill_pos, w, col, dmg_pos))
    timer = ('<div style="position: absolute; left: 482px; top: 14px; width: 76px; height: 60px; background: #ff2e88; clip-path: polygon(18%% 0, 82%% 0, 100%% 50%%, 82%% 100%%, 18%% 100%%, 0 50%%)">'
             '<div style="position: absolute; inset: 2px; background: #0a0a12; clip-path: polygon(18%% 0, 82%% 0, 100%% 50%%, 82%% 100%%, 18%% 100%%, 0 50%%); display: flex; align-items: center; justify-content: center; font: 700 30px %s; color: #eef3ff">99</div></div>' % GB)
    def name(side, n, col, align):
        pip = lambda on: '<div style="width: 16px; height: 7px; transform: skewX(-20deg); border: 1.5px solid %s; background: %s"></div>' % (col, col if on else 'transparent')
        return ('<div style="position: absolute; top: 54px; %s; display: flex; gap: 12px; align-items: center; flex-direction: %s">'
                '<div style="font: 700 18px %s; font-style: italic; color: #eef3ff; letter-spacing: 0.06em">%s</div>'
                '<div style="display: flex; gap: 6px">%s%s</div></div>' % (side, align, GB, n, pip(True), pip(False)))
    def devotion(side, flip, n, col):
        cells = ''.join('<div style="width: 46px; height: 16px; transform: skewX(-20deg); border: 1.5px solid %s; background: %s; box-shadow: %s"></div>'
                        % (col, col if i < n else 'rgba(10,10,18,0.8)', ('0 0 10px ' + col) if i < n else 'none') for i in range(4))
        num = '<div style="font: 700 40px/1 %s; font-style: italic; color: %s">%d</div>' % (GB, col, n)
        lab = '<div style="font: 600 11px %s; letter-spacing: 0.3em; color: #eef3ff">DEVOTION</div>' % GB
        row = (num + '<div style="display: flex; gap: 6px">' + cells + '</div>') if not flip else ('<div style="display: flex; gap: 6px">' + cells + '</div>' + num)
        return ('<div style="position: absolute; bottom: 20px; %s; display: flex; flex-direction: column; gap: 6px; align-items: %s"><div style="display: flex; gap: 12px; align-items: center">%s</div>%s</div>'
                % (side, 'flex-start' if not flip else 'flex-end', row, lab))
    combo = ('<div style="position: absolute; left: 28px; top: 150px; transform: skewX(-8deg)">'
             '<div style="display: flex; align-items: baseline; gap: 6px"><div style="font: 700 60px/1 %s; color: #f6ff4a">12</div>'
             '<div style="font: 700 20px %s; color: #eef3ff">HIT</div></div>'
             '<div style="font: 500 14px %s; color: #eef3ff">4,320 DMG</div></div>' % (GB, GB, GB))
    return (bar('left: 36px', False, '#22e3ff', 78) + bar('right: 36px', True, '#ff2e88', 64) + timer
            + name('left: 32px', 'AVNER', '#22e3ff', 'row') + name('right: 32px', 'MALIK', '#ff2e88', 'row-reverse')
            + devotion('left: 32px', False, 3, '#22e3ff') + devotion('right: 32px', True, 2, '#ff2e88') + combo)

def menu_b():
    def item(label, state):
        if state == 'on':
            st = 'background: #22e3ff; color: #0a0a12; box-shadow: 0 0 16px rgba(34,227,255,0.6)'
        elif state == 'off':
            st = 'background: #1d1f33; color: #6d7392'
        else:
            st = 'background: #1d1f33; color: #eef3ff'
        return ('<button type="button" style="height: 46px; padding: 0 22px; border: 0; clip-path: polygon(12px 0, 100%% 0, calc(100%% - 12px) 100%%, 0 100%%); font: 700 18px %s; font-style: italic; letter-spacing: 0.06em; text-align: left; %s">%s</button>'
                % (GB, st, label))
    return ('<div style="display: flex; flex-direction: column; gap: 8px">' + item('VERSUS', 'on') + item('TRAINING', '') + item('ONLINE', 'off')
            + '</div><div style="font: 400 13px %s; color: #9aa3c0">Selected · idle · locked</div>' % GB)

def tile_b(cid, i):
    ring = ''
    if cid == 'avner':
        ring = '<div style="position: absolute; inset: -4px; border: 3px solid #22e3ff; box-shadow: 0 0 14px #22e3ff"></div><div style="position: absolute; left: -4px; top: -24px; padding: 2px 6px; background: #22e3ff; font: 700 12px %s; color: #0a0a12">P1</div>' % GB
    if cid == 'malik':
        ring = '<div style="position: absolute; inset: -4px; border: 3px solid #ff2e88; box-shadow: 0 0 14px #ff2e88"></div><div style="position: absolute; right: -4px; top: -24px; padding: 2px 6px; background: #ff2e88; font: 700 12px %s; color: #0a0a12">P2</div>' % GB
    return ('<div style="position: relative; width: 104px; flex: none; display: flex; flex-direction: column; gap: 8px">'
            '<div style="position: relative; width: 104px; height: 128px">'
            '<div style="position: absolute; inset: 0; overflow: hidden; background: #1d1f33; clip-path: polygon(14px 0, 100%% 0, calc(100%% - 14px) 100%%, 0 100%%)">%s</div>%s</div>'
            '<div style="font: 700 13px %s; font-style: italic; color: #eef3ff">%s</div></div>'
            % (portrait(cid, 104, 128), ring, GB, NAMES[cid].upper()))

def ann_b():
    return ('<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; height: 150px; background: #0a0a12">'
            '<div style="font: 700 22px %s; font-style: italic; letter-spacing: 0.3em; color: #22e3ff">ROUND 1</div>'
            '<div style="font: 700 76px/1 %s; font-style: italic; color: #eef3ff; text-shadow: 0 0 18px #ff2e88, 0 0 2px #ff2e88">FIGHT!</div></div>'
            '<div style="font: 400 13px %s; color: #9aa3c0">Flickers on like a sign, then snaps to full glow.</div>' % (GB, GB, GB))

def type_b():
    return ('<div style="display: flex; flex-direction: column; gap: 10px">'
            '<div style="font: 600 12px %s; letter-spacing: 0.18em; text-transform: uppercase; color: #9aa3c0">Type</div>'
            '<div style="font: 700 44px/1.05 %s; font-style: italic; color: #eef3ff">Chakra Petch</div>'
            '<div style="font: 400 15px/1.5 %s; color: #9aa3c0">One family for everything. Its cut corners match the slanted shapes. Bold italic for names and numbers, regular for menus and move lists.</div>'
            '<div style="display: flex; gap: 18px; padding-top: 8px; font: 700 28px %s; color: #22e3ff">0123456789<span style="color: #ff2e88">∞</span></div></div>'
            % (GB, GB, GB, GB))

# ---------------------------------------------------------------- C: INK & ASH
GC = "'Anton', sans-serif"; BC = "'IBM Plex Sans Condensed', sans-serif"
C = dict(
    eyebrow='Direction C', name='Ink & Ash',
    tagline='Brush ink on bone paper, with one blood-red accent. Heavy black frames, ragged edges and stamped seals. It builds on the ink-smoke health frame already in the game, and it\'s the most graphic, poster-like option.',
    chips=['Graphic', 'Black, bone, crimson', 'Brush & torn edges', 'Poster impact'],
    ink='#efe6d6', dim='#b4aca0', accent='#e0323f',
    body=BC, h1="400 72px 'Anton', sans-serif", h1Track='0.02em',
    chipBorder='rgba(239,230,214,0.35)', chipRadius='2px',
    card='#1b181b', cardBorder='rgba(239,230,214,0.15)', cardRadius='2px',
    swatches=[('Ink', '#121014', 'ground'), ('Ash', '#3a353b', 'panels'), ('Bone', '#efe6d6', 'text · health'),
              ('Crimson', '#c8202f', 'damage · P2'), ('Gold Leaf', '#d4a640', 'P1 · meter'), ('Smoke', '#8d8590', 'secondary')],
)
RAG = 'polygon(0 8%, 6% 0, 30% 6%, 55% 0, 80% 5%, 100% 0, 99% 50%, 100% 100%, 70% 94%, 45% 100%, 20% 95%, 0 100%, 1% 50%)'

def hud_c():
    def bar(side, flip, w):
        fill_pos = 'left: 5px' if not flip else 'right: 5px'
        dmg_pos = ('left: %d%%' % w) if not flip else ('right: %d%%' % w)
        return ('<div style="position: absolute; top: 18px; %s; width: 404px; height: 32px; background: #121014; clip-path: %s">'
                '<div style="position: absolute; top: 7px; bottom: 7px; %s; width: %d%%; background: #efe6d6"></div>'
                '<div style="position: absolute; top: 7px; bottom: 7px; %s; width: 9%%; background: #c8202f"></div></div>'
                % (side, RAG, fill_pos, w, dmg_pos))
    timer = ('<div style="position: absolute; left: 484px; top: 8px; width: 72px; height: 72px; box-sizing: border-box; border-radius: 50%%; border: 6px solid #121014; background: #efe6d6; box-shadow: 0 0 0 2px #c8202f; display: flex; align-items: center; justify-content: center">'
             '<div style="font: 400 36px/1 %s; color: #121014">99</div></div>' % GC)
    def name(side, n, flip):
        seal = lambda on: '<div style="width: 14px; height: 14px; background: %s; border: 2px solid #121014; transform: rotate(%s)"></div>' % ('#c8202f' if on else '#efe6d6', '4deg' if on else '-3deg')
        txt = '<div style="padding: 2px 10px; background: #121014; font: 400 20px %s; color: #efe6d6; letter-spacing: 0.04em">%s</div>' % (GC, n)
        pips = '<div style="display: flex; gap: 6px">' + seal(True) + seal(False) + '</div>'
        return ('<div style="position: absolute; top: 54px; %s; display: flex; gap: 10px; align-items: center">%s</div>'
                % (side, (txt + pips) if not flip else (pips + txt)))
    def devotion(side, flip, n):
        cells = ''.join('<div style="width: 48px; height: 18px; border: 3px solid #121014; background: %s; clip-path: %s"></div>'
                        % ('#d4a640' if i < n else '#3a353b', RAG) for i in range(4))
        num = '<div style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; background: #121014; border: 2px solid #d4a640; font: 400 32px/1 %s; color: #d4a640">%d</div>' % (GC, n)
        lab = '<div style="padding: 1px 8px; background: #121014; font: 600 12px %s; letter-spacing: 0.25em; color: #efe6d6">DEVOTION</div>' % BC
        meter = '<div style="display: flex; gap: 2px; padding: 4px; background: #121014">' + cells + '</div>'
        row = (num + meter) if not flip else (meter + num)
        return ('<div style="position: absolute; bottom: 18px; %s; display: flex; flex-direction: column; gap: 6px; align-items: %s"><div style="display: flex; gap: 8px; align-items: center">%s</div>%s</div>'
                % (side, 'flex-start' if not flip else 'flex-end', row, lab))
    combo = ('<div style="position: absolute; left: 28px; top: 140px; display: flex; flex-direction: column; align-items: flex-start">'
             '<div style="font: 400 72px/0.9 %s; color: #efe6d6; text-shadow: 3px 3px 0 #121014">12</div>'
             '<div style="padding: 2px 10px; background: #c8202f; font: 400 20px %s; color: #efe6d6; transform: rotate(-3deg)">HITS</div>'
             '<div style="font: 600 14px %s; color: #efe6d6; text-shadow: 1px 1px 0 #121014; padding-top: 6px">4,320 damage</div></div>' % (GC, GC, BC))
    return (bar('left: 26px', False, 78) + bar('right: 26px', True, 64) + timer
            + name('left: 26px', 'AVNER', False) + name('right: 26px', 'MALIK', True)
            + devotion('left: 26px', False, 3) + devotion('right: 26px', True, 2) + combo)

def menu_c():
    def item(label, state):
        if state == 'on':
            st = 'background: #efe6d6; color: #121014; box-shadow: 6px 6px 0 #c8202f'
        elif state == 'off':
            st = 'background: transparent; color: #6d666f'
        else:
            st = 'background: transparent; color: #efe6d6'
        return ('<button type="button" style="height: 48px; padding: 0 20px; border: 0; font: 400 24px %s; letter-spacing: 0.04em; text-align: left; %s">%s</button>' % (GC, st, label))
    return ('<div style="display: flex; flex-direction: column; gap: 8px; align-items: flex-start">' + item('VERSUS', 'on') + item('TRAINING', '') + item('ONLINE', 'off')
            + '</div><div style="font: 400 13px %s; color: #b4aca0">Selected · idle · locked</div>' % BC)

def tile_c(cid, i):
    ring = ''
    if cid == 'avner':
        ring = '<div style="position: absolute; inset: -6px; border: 4px solid #d4a640"></div><div style="position: absolute; left: -6px; top: -26px; padding: 0 6px; background: #d4a640; font: 400 15px %s; color: #121014">P1</div>' % GC
    if cid == 'malik':
        ring = '<div style="position: absolute; inset: -6px; border: 4px solid #c8202f"></div><div style="position: absolute; right: -6px; top: -26px; padding: 0 6px; background: #c8202f; font: 400 15px %s; color: #efe6d6">P2</div>' % GC
    return ('<div style="position: relative; width: 104px; flex: none; display: flex; flex-direction: column; gap: 8px">'
            '<div style="position: relative; width: 104px; height: 128px">'
            '<div style="position: absolute; inset: 0; overflow: hidden; background: #efe6d6; border: 3px solid #121014; box-sizing: border-box">%s</div>%s</div>'
            '<div style="font: 400 16px %s; color: #efe6d6">%s</div></div>'
            % (portrait(cid, 98, 122), ring, GC, NAMES[cid].upper()))

def ann_c():
    return ('<div style="position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 150px; background: #efe6d6; overflow: hidden">'
            '<div style="position: absolute; left: -20px; right: -20px; top: 66px; height: 26px; background: #c8202f; transform: rotate(-4deg)"></div>'
            '<div style="position: relative; font: 400 20px %s; letter-spacing: 0.3em; color: #121014">ROUND 1</div>'
            '<div style="position: relative; font: 400 80px/1 %s; color: #121014">FIGHT</div></div>'
            '<div style="font: 400 13px %s; color: #b4aca0">A brush slash wipes across, then the word stamps down.</div>' % (GC, GC, BC))

def type_c():
    return ('<div style="display: flex; flex-direction: column; gap: 10px">'
            '<div style="font: 600 12px %s; letter-spacing: 0.18em; text-transform: uppercase; color: #b4aca0">Type</div>'
            '<div style="font: 400 48px/1.05 %s; color: #efe6d6">ANTON</div>'
            '<div style="font: 400 15px %s; color: #b4aca0">Display · names, numbers, announcer. Tall and condensed, so it hits like a poster.</div>'
            '<div style="font: 600 24px %s; color: #efe6d6; padding-top: 10px">IBM Plex Sans Condensed</div>'
            '<div style="font: 400 15px/1.5 %s; color: #b4aca0">Body · menus, move lists, frame data. Narrow and very readable in dense training panels.</div></div>'
            % (BC, GC, BC, BC, BC))

boards = [
    ('Main.dc.html', 'Direction A: Lantern Rite', 'family=Cinzel:wght@700;900&amp;family=Alegreya+Sans:ital,wght@0,400;0,500;0,600;1,400', '#140e26',
     board(A, hud_a(), 'desert', menu_a(), tiles_row(tile_a), ann_a(), type_a())),
    ('NeonVigil.dc.html', 'Direction B: Neon Vigil', 'family=Chakra+Petch:ital,wght@0,400;0,500;0,600;0,700;1,700', '#07070d',
     board(Bc, hud_b(), 'neon', menu_b(), tiles_row(tile_b), ann_b(), type_b())),
    ('InkAsh.dc.html', 'Direction C: Ink & Ash', 'family=Anton&amp;family=IBM+Plex+Sans+Condensed:wght@400;500;600', '#121014',
     board(C, hud_c(), 'volcanic', menu_c(), tiles_row(tile_c), ann_c(), type_c())),
]
os.makedirs(os.path.join(ROOT, 'project'), exist_ok=True)
for fn, title, fonts, ground, body in boards:
    with open(os.path.join(ROOT, 'project', fn), 'w') as f:
        f.write(page(title, fonts, ground, body))
canvas = {
    "v": 3, "createdOnFiles": {"v": 1, "at": "2026-12-02T21:00:00Z"},
    "title": "Toska UI: Visual Theme Directions",
    "launch": {"view": "canvas"}, "pages": [],
    "boards": {
        "Main.dc.html": {"x": 0, "y": 0, "w": 1600, "h": 1100, "title": "A · Lantern Rite"},
        "NeonVigil.dc.html": {"x": 1680, "y": 0, "w": 1600, "h": 1100, "title": "B · Neon Vigil"},
        "InkAsh.dc.html": {"x": 3360, "y": 0, "w": 1600, "h": 1100, "title": "C · Ink & Ash"},
    },
    "order": ["Main.dc.html", "NeonVigil.dc.html", "InkAsh.dc.html"],
    "notes": {"t1": {"x": 0, "y": -300, "text": "Toska UI · three visual theme directions", "kind": "title1", "maxW": 4960}},
    "designSystems": [],
}
with open(os.path.join(ROOT, 'project', 'canvas.json'), 'w') as f:
    json.dump(canvas, f, indent=1)
print('ok')
