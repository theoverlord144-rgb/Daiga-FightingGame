import os, json
OUT = os.path.join(os.path.dirname(__file__), 'canvas', 'project')
ART = '/_blob/fc864bbf9540d0a6c382100716d5a688'
VIO, ABY, HAZE, MIST, WHITE = '#1b142a', '#0e0a17', '#3a2f55', '#b3a8cc', '#f6f2ff'
CORAL, LAV, PERI, DIS = '#ee8581', '#b9acf4', '#a7b4f4', '#6e6488'
ENERGY = 'linear-gradient(90deg,#efb0a5 0%,#ee8581 18%,#ec899a 34%,#ef9ac5 50%,#ebb0f5 64%,#b9acf4 78%,#a7b4f4 92%,#a9cdf7 100%)'
GLOW = 'drop-shadow(0 0 6px rgba(238,133,129,.9)) drop-shadow(0 0 18px rgba(185,172,244,.6))'
GLOW_HOT = 'drop-shadow(0 0 8px rgba(255,255,255,.95)) drop-shadow(0 0 26px rgba(238,133,129,.8))'
D = "font-family:'Anton',sans-serif"
B = "font-family:'IBM Plex Sans Condensed',sans-serif"
ITEMS = ['VERSUS', 'VERSUS CPU', 'TRAINING', 'ONLINE', 'REPLAYS', 'SETTINGS', 'QUIT']
SEL = 2
DESC = 'Practice combos with frame data, input display and dummy settings.'

def para(s):  # forward-leaning parallelogram, s = slant px
    return 'clip-path:polygon(%dpx 0,100%% 0,calc(100%% - %dpx) 100%%,0 100%%)' % (s, s)

def spikes(x, y, color):
    out = ''
    for dy, w, h in ((-10, 90, 3), (2, 130, 4), (14, 70, 2)):
        out += ('<div style="position:absolute;left:%dpx;top:%dpx;width:%dpx;height:%dpx;'
                'background:linear-gradient(90deg,rgba(0,0,0,0),%s);clip-path:polygon(0 50%%,100%% 0,100%% 100%%)"></div>') % (x - w, y + dy, w, h, color)
    return out

def label(text, color, size=30, extra=''):
    return ('<span style="%s;font-size:%dpx;line-height:1;letter-spacing:.05em;color:%s;display:inline-block;transform:skewX(-10deg);%s">%s</span>'
            % (D, size, color, extra, text))

# ---------- style 1: slash bars ----------
def slash_bar(text, state, w=440, h=52):
    S = 19
    if state == 'idle':
        return ('<div style="position:relative;width:%dpx;height:%dpx"><div style="position:absolute;inset:0;background:rgba(14,10,23,.78);%s"></div>'
                '<div style="position:absolute;left:0;top:0;width:%dpx;height:%dpx;background:%s;%s"></div>'
                '<div style="position:absolute;left:38px;top:11px">%s</div></div>') % (w, h, para(S), S + 5, h, HAZE, para(S), label(text, MIST))
    if state == 'disabled':
        return ('<div style="position:relative;width:%dpx;height:%dpx"><div style="position:absolute;inset:0;background:rgba(14,10,23,.5);%s"></div>'
                '<div style="position:absolute;left:38px;top:11px">%s</div>'
                '<div style="position:absolute;right:34px;top:17px;%s;font-weight:600;font-size:13px;letter-spacing:.18em;color:%s">SOON</div></div>') % (w, h, para(S), label(text, DIS), B, DIS)
    hot = state == 'confirm'
    W = w + 40
    return ('<div style="position:relative;width:%dpx;height:%dpx;transform:translateX(24px)">%s'
            '<div style="position:absolute;inset:0;filter:%s">'
            '<div style="position:absolute;left:10px;top:7px;width:%dpx;height:%dpx;background:%s;%s"></div>'
            '<div style="position:absolute;left:0;top:0;width:%dpx;height:%dpx;background:%s;%s"></div></div>'
            '<div style="position:absolute;left:38px;top:11px">%s</div></div>') % (
        W, h, spikes(14, h // 2 - 1, CORAL), GLOW_HOT if hot else GLOW, W, h, ENERGY, para(S), W, h, '#ffffff' if hot else WHITE, para(S), label(text, VIO))

# ---------- style 2: light rails ----------
def rail(text, state, w=440, h=50):
    S = 18
    if state in ('idle', 'disabled'):
        c = MIST if state == 'idle' else DIS
        extra = '' if state == 'idle' else ('<div style="position:absolute;left:%dpx;top:17px;%s;font-weight:600;font-size:13px;letter-spacing:.18em;color:%s">SOON</div>' % (w - 90, B, DIS))
        return ('<div style="position:relative;width:%dpx;height:%dpx"><div style="position:absolute;left:44px;right:60px;bottom:0;height:1px;background:linear-gradient(90deg,rgba(58,47,85,.9),rgba(58,47,85,0))"></div>'
                '<div style="position:absolute;left:44px;top:10px">%s</div>%s</div>') % (w, h, label(text, c), extra)
    hot = state == 'confirm'
    fill = ('linear-gradient(90deg,rgba(255,255,255,.95),rgba(239,154,197,.7) 45%,rgba(167,180,244,0) 100%)' if hot else
            'linear-gradient(90deg,rgba(238,133,129,.9) 0%,rgba(239,154,197,.6) 35%,rgba(185,172,244,.35) 65%,rgba(167,180,244,0) 100%)')
    return ('<div style="position:relative;width:%dpx;height:%dpx">'
            '<div style="position:absolute;left:28px;top:0;width:%dpx;height:%dpx;background:%s;%s"></div>'
            '<div style="position:absolute;left:4px;top:17px;width:16px;height:16px;transform:rotate(45deg);background:%s;filter:%s"></div>'
            '<div style="position:absolute;left:44px;top:10px">%s</div></div>') % (
        w, h, w + 40, h, fill, para(S), ENERGY, GLOW, label(text, WHITE, extra='text-shadow:0 0 10px rgba(238,133,129,.8)'))

# ---------- style 3: stepped stack ----------
def step_bar(text, state, idx, w=440, h=52):
    S = 19
    num = '<div style="position:absolute;left:30px;top:17px;%s;font-weight:600;font-size:14px;letter-spacing:.1em;color:%s">%02d</div>'
    if state in ('idle', 'disabled'):
        c = MIST if state == 'idle' else DIS
        return ('<div style="position:relative;width:%dpx;height:%dpx"><div style="position:absolute;inset:0;background:rgba(27,20,42,.88);%s"></div>'
                '<div style="position:absolute;left:0;top:0;width:100%%;height:3px;background:%s;%s"></div>%s'
                '<div style="position:absolute;left:66px;top:11px">%s</div></div>') % (w, h, para(S), HAZE, para(1), num % (B, DIS, idx), label(text, c))
    hot = state == 'confirm'
    W = w + 70
    return ('<div style="position:relative;width:%dpx;height:%dpx">%s<div style="position:absolute;inset:0;filter:%s">'
            '<div style="position:absolute;inset:0;background:%s;%s"></div></div>%s'
            '<div style="position:absolute;left:66px;top:11px">%s</div></div>') % (
        W, h, spikes(10, h // 2 - 1, CORAL), GLOW_HOT if hot else GLOW, '#ffffff' if hot else ENERGY, para(S), num % (B, VIO, idx), label(text, VIO))

# ---------- shared screen pieces ----------
def screen_bg():
    return ('<div style="position:absolute;inset:0;background:url(%s) 0%% 50%%/cover no-repeat"></div>'
            '<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,10,23,.8) 0%%,rgba(14,10,23,.45) 30%%,rgba(14,10,23,0) 52%%)"></div>'
            '<div style="position:absolute;left:0;right:0;bottom:0;height:300px;background:linear-gradient(0deg,rgba(14,10,23,.85),rgba(14,10,23,0))"></div>') % ART

def glyph(k):
    return ('<span style="display:inline-block;width:30px;height:30px;border-radius:50%%;border:2px solid %s;%s;font-weight:600;font-size:15px;line-height:26px;text-align:center;color:%s;box-sizing:border-box;margin-right:10px">%s</span>' % (MIST, B, WHITE, k))

def hint_bar():
    return ('<div style="position:absolute;left:0;right:0;bottom:0;height:64px;background:rgba(14,10,23,.82);border-top:1px solid rgba(58,47,85,.9)"></div>'
            '<div style="position:absolute;left:96px;bottom:20px;%s;font-size:19px;color:%s"><span style="font-weight:600;letter-spacing:.16em;color:%s;margin-right:14px">TRAINING</span>%s</div>'
            '<div style="position:absolute;right:96px;bottom:17px;%s;font-weight:500;font-size:17px;color:%s;display:flex;align-items:center;gap:30px">'
            '<span style="display:flex;align-items:center">%sSelect</span><span style="display:flex;align-items:center">%sBack</span></div>') % (
        B, MIST, CORAL, DESC, B, WHITE, glyph('A'), glyph('B'))

def doc(title, w, h, body):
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
<style>body{margin:0}</style>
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
''' % (title, w, h, ABY, body, w, h)

def state_of(i):
    return 'selected' if i == SEL else ('disabled' if ITEMS[i] == 'ONLINE' else 'idle')

def menu_screen(kind):
    top, step = 540, 62
    body = screen_bg()
    for i, t in enumerate(ITEMS):
        st = state_of(i)
        if kind == 1:
            x, el = 96, slash_bar(t, st)
        elif kind == 2:
            x, el = 80, rail(t, st)
        else:
            x, el = 96 + (len(ITEMS) - 1 - i) * 23, step_bar(t, st, i + 1)
        body += '<div style="position:absolute;left:%dpx;top:%dpx">%s</div>' % (x, top + i * step, el)
    body += hint_bar()
    return body

# ---------- parts board ----------
def h(text, size=40, color=WHITE):
    return '<div style="%s;font-size:%dpx;line-height:1.05;color:%s">%s</div>' % (D, size, color, text)

def small(text, color=MIST, size=15, extra=''):
    return '<div style="%s;font-size:%dpx;line-height:1.45;color:%s;%s">%s</div>' % (B, size, color, extra, text)

def at(x, y, inner):
    return '<div style="position:absolute;left:%dpx;top:%dpx">%s</div>' % (x, y, inner)

def parts():
    b = '<div style="position:absolute;inset:0;background:%s"></div>' % VIO
    b += at(64, 56, small('DAIGA · MAIN MENU V1', CORAL, 15, 'font-weight:600;letter-spacing:.2em')
             + '<div style="padding-top:8px">' + h('Menu bars: three simple styles', 72) + '</div>'
             + '<div style="padding-top:10px;max-width:1240px">' + small(
                 'One bar per item, all leaning 20° like the logo. Idle bars stay quiet. Only the selected bar gets the coral-to-periwinkle energy and glow, '
                 'so your eye always lands on one thing. Pick a style (or mix parts), and it carries into the pause menu, settings and training menus.', MIST, 19) + '</div>')
    rows = [('1 · SLASH BARS', 'Dark glass bars. Selected flips to moon white, slides 24 px right, with an energy shadow and speed spikes.', slash_bar, 0),
            ('2 · LIGHT RAILS', 'No plates, just text on a hairline. Selected gets an energy streak fading to the right and a diamond seal cursor.', rail, 0),
            ('3 · STEPPED STACK', 'Solid violet bars stepped along the slant, with item numbers. Selected fills with the full energy gradient.', step_bar, 1)]
    cols = [('IDLE', 'idle', 'SETTINGS'), ('SELECTED', 'selected', 'TRAINING'), ('CONFIRM (2 frames)', 'confirm', 'TRAINING'), ('DISABLED', 'disabled', 'ONLINE')]
    y = 330
    for name, note, fn, numbered in rows:
        b += at(64, y, h(name, 34) + '<div style="padding-top:8px;width:300px">' + small(note, MIST, 16) + '</div>')
        for j, (cap, st, txt) in enumerate(cols):
            x = 420 + j * 380
            el = fn(txt, st, 3, w=300) if numbered else fn(txt, st, w=300)
            b += at(x, y, small(cap, CORAL if st in ('selected', 'confirm') else MIST, 13, 'font-weight:600;letter-spacing:.18em'))
            b += at(x, y + 34, el)
        y += 210
    # specs
    y += 10
    b += at(64, y, h('SIZES', 34))
    b += at(64, y + 52, small('Game px (960×540) · mockup px are double', MIST, 14))
    specs = [('Bar', '220 × 26 (selected 240 × 26)'), ('Gap', '5 between bars'), ('Slant', '20° · 9–10 px offset'),
             ('Label', 'Anton 15 · tracking 5%'), ('Menu top-left', 'x 48, y 270'), ('Hint bar', '32 tall, full width')]
    for i, (k, v) in enumerate(specs):
        b += at(64 + (i % 3) * 300, y + 90 + (i // 3) * 54, small(k.upper(), CORAL, 12, 'font-weight:600;letter-spacing:.18em') + small(v, WHITE, 17))
    b += at(1010, y, h('MOTION', 34))
    motion = ['<b style="color:%s">Move:</b> new bar slides in 24 px over 6 frames (ease-out); old bar slides back over 4. Glow fades in with it.' % WHITE,
              '<b style="color:%s">Confirm:</b> bar flashes white for 2 frames, then shoots right and the screen wipes on the slant.' % WHITE,
              '<b style="color:%s">Back:</b> bars slide out left, staggered 2 frames apart.' % WHITE,
              '<b style="color:%s">Idle:</b> the selected bar\'s energy drifts slowly left to right (a 2-second loop), like the timer.' % WHITE]
    b += at(1010, y + 52, '<div style="width:840px">' + ''.join(small('· ' + m, MIST, 17, 'padding-bottom:8px') for m in motion) + '</div>')
    return b

boards = {
    'MenuSlash.dc.html': ('Main menu · 1 Slash bars', 1920, 1080, menu_screen(1)),
    'MenuRails.dc.html': ('Main menu · 2 Light rails', 1920, 1080, menu_screen(2)),
    'MenuStepped.dc.html': ('Main menu · 3 Stepped stack', 1920, 1080, menu_screen(3)),
    'MenuParts.dc.html': ('Main menu · bar parts & states', 1920, 1300, parts()),
}
for f, (t, w, hh, body) in boards.items():
    open(os.path.join(OUT, f), 'w').write(doc(t, w, hh, body))

c = json.load(open(os.path.join(OUT, 'canvas.json')))
c['title'] = 'DAIGA UI'
if not any(p['id'] == 'menu' for p in c['pages']):
    c['pages'].append({'id': 'menu', 'name': 'Main menu'})
pos = {'MenuSlash.dc.html': (0, 0), 'MenuRails.dc.html': (2000, 0), 'MenuStepped.dc.html': (4000, 0), 'MenuParts.dc.html': (0, 1260)}
for f, (t, w, hh, _) in boards.items():
    c['boards'][f] = {'x': pos[f][0], 'y': pos[f][1], 'w': w, 'h': hh, 'title': t, 'page': 'menu'}
    if f not in c['order']:
        c['order'].append(f)
c['notes']['t4'] = {'x': 0, 'y': -300, 'text': 'Main menu v1 · simple menu bars on the key art', 'kind': 'title1', 'maxW': 5920, 'page': 'menu'}
c['launch'] = {'view': 'canvas', 'page': 'menu'}
json.dump(c, open(os.path.join(OUT, 'canvas.json'), 'w'), indent=1)
print('ok')
