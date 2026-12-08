# Hybrid boards: C's palette with B's glow. Reuses the helpers from gen_boards.py.
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'gen_boards.py')).read()
src = src.split('\nboards = [')[0]
sys.argv = [sys.argv[0], sys.argv[1]]
exec(src)

INK, ASH, BONE, CRIM, GOLD, HOT = '#121014', '#3a353b', '#efe6d6', '#c8202f', '#d4a640', '#ff4d5e'
GLOW_R = 'drop-shadow(0 0 6px rgba(255,77,94,0.9)) drop-shadow(0 0 16px rgba(200,32,47,0.7))'
GLOW_G = 'drop-shadow(0 0 6px rgba(255,200,90,0.9)) drop-shadow(0 0 16px rgba(212,166,64,0.6))'
GLOW_B = 'drop-shadow(0 0 5px rgba(239,230,214,0.7))'
TGLOW_R = '0 0 8px #ff4d5e, 0 0 22px #c8202f'
TGLOW_G = '0 0 8px #ffc85a, 0 0 22px #d4a640'

SW = [('Ink', INK, 'ground'), ('Ash', ASH, 'panels'), ('Bone', BONE, 'text · health'),
      ('Gold Leaf', GOLD, 'P1 · meter'), ('Crimson', CRIM, 'P2 · damage'), ('Hot Core', HOT, 'glow center · hits')]

# ---------------------------------------------------------------- D: Ember Ink (C's shapes, glowing)
D = dict(C)
D.update(eyebrow='Hybrid D · C build + B glow', name='Ember Ink',
         tagline='Ink & Ash kept whole (ragged brush frames, stamped seals, poster type), but the ink now burns. Gold and crimson light up from behind like embers, and the glow grows with meter and danger.',
         chips=['C shapes', 'C palette', 'B glow', 'Glow means "charged"'], swatches=SW)

def hud_d():
    def bar(side, flip, w):
        fill_pos = 'left: 5px' if not flip else 'right: 5px'
        dmg_pos = ('left: %d%%' % w) if not flip else ('right: %d%%' % w)
        glow = GLOW_G if not flip else GLOW_R
        return ('<div style="position: absolute; top: 18px; %s; width: 404px; height: 32px; filter: %s">'
                '<div style="position: absolute; inset: 0; background: %s; clip-path: %s">'
                '<div style="position: absolute; top: 7px; bottom: 7px; %s; width: %d%%; background: %s"></div>'
                '<div style="position: absolute; top: 7px; bottom: 7px; %s; width: 9%%; background: %s"></div></div></div>'
                % (side, glow, INK, RAG, fill_pos, w, BONE, dmg_pos, HOT))
    timer = ('<div style="position: absolute; left: 484px; top: 8px; width: 72px; height: 72px; box-sizing: border-box; border-radius: 50%%; border: 6px solid %s; background: %s; '
             'box-shadow: 0 0 0 2px %s, 0 0 18px 4px rgba(255,77,94,0.75); display: flex; align-items: center; justify-content: center">'
             '<div style="font: 400 36px/1 %s; color: %s">99</div></div>' % (INK, BONE, HOT, GC, INK))
    def name(side, n, flip, col, glow):
        seal = lambda on: ('<div style="width: 14px; height: 14px; background: %s; border: 2px solid %s; transform: rotate(%s); box-shadow: %s"></div>'
                           % (col if on else BONE, INK, '4deg' if on else '-3deg', ('0 0 10px ' + col) if on else 'none'))
        txt = '<div style="padding: 2px 10px; background: %s; font: 400 20px %s; color: %s; letter-spacing: 0.04em; text-shadow: %s">%s</div>' % (INK, GC, BONE, glow, n)
        pips = '<div style="display: flex; gap: 6px">' + seal(True) + seal(False) + '</div>'
        return ('<div style="position: absolute; top: 54px; %s; display: flex; gap: 10px; align-items: center">%s</div>'
                % (side, (txt + pips) if not flip else (pips + txt)))
    def devotion(side, flip, n, col, glowf):
        cells = ''.join('<div style="filter: %s"><div style="width: 48px; height: 18px; background: %s; clip-path: %s"></div></div>'
                        % (glowf if i < n else 'none', col if i < n else ASH, RAG) for i in range(4))
        num = ('<div style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; background: %s; border: 2px solid %s; box-shadow: 0 0 14px %s; font: 400 32px/1 %s; color: %s; text-shadow: 0 0 10px %s">%d</div>'
               % (INK, col, col, GC, col, col, n))
        lab = '<div style="padding: 1px 8px; background: %s; font: 600 12px %s; letter-spacing: 0.25em; color: %s">DEVOTION</div>' % (INK, BC, BONE)
        meter = '<div style="display: flex; gap: 4px; padding: 5px; background: %s">%s</div>' % (INK, cells)
        row = (num + meter) if not flip else (meter + num)
        return ('<div style="position: absolute; bottom: 18px; %s; display: flex; flex-direction: column; gap: 6px; align-items: %s"><div style="display: flex; gap: 8px; align-items: center">%s</div>%s</div>'
                % (side, 'flex-start' if not flip else 'flex-end', row, lab))
    combo = ('<div style="position: absolute; left: 28px; top: 140px; display: flex; flex-direction: column; align-items: flex-start">'
             '<div style="font: 400 72px/0.9 %s; color: %s; text-shadow: 3px 3px 0 %s, %s">12</div>'
             '<div style="padding: 2px 10px; background: %s; font: 400 20px %s; color: %s; transform: rotate(-3deg); box-shadow: 0 0 16px %s">HITS</div>'
             '<div style="font: 600 14px %s; color: %s; text-shadow: 1px 1px 0 %s; padding-top: 6px">4,320 damage</div></div>'
             % (GC, BONE, INK, TGLOW_G, CRIM, GC, BONE, HOT, BC, BONE, INK))
    return (bar('left: 26px', False, 78) + bar('right: 26px', True, 64) + timer
            + name('left: 26px', 'AVNER', False, GOLD, TGLOW_G) + name('right: 26px', 'MALIK', True, CRIM, TGLOW_R)
            + devotion('left: 26px', False, 3, GOLD, GLOW_G) + devotion('right: 26px', True, 2, CRIM, GLOW_R) + combo)

def menu_d():
    def item(label, state):
        if state == 'on':
            st = 'background: %s; color: %s; box-shadow: 6px 6px 0 %s, 0 0 22px rgba(255,77,94,0.65)' % (BONE, INK, CRIM)
        elif state == 'off':
            st = 'background: transparent; color: #6d666f'
        else:
            st = 'background: transparent; color: %s' % BONE
        return ('<button type="button" style="height: 48px; padding: 0 20px; border: 0; font: 400 24px %s; letter-spacing: 0.04em; text-align: left; %s">%s</button>' % (GC, st, label))
    return ('<div style="display: flex; flex-direction: column; gap: 8px; align-items: flex-start">' + item('VERSUS', 'on') + item('TRAINING', '') + item('ONLINE', 'off')
            + '</div><div style="font: 400 13px %s; color: #b4aca0">Selected · idle · locked</div>' % BC)

def tile_d(cid, i):
    ring = ''
    if cid == 'avner':
        ring = ('<div style="position: absolute; inset: -6px; border: 4px solid %s; box-shadow: 0 0 16px %s, inset 0 0 10px %s"></div><div style="position: absolute; left: -6px; top: -26px; padding: 0 6px; background: %s; font: 400 15px %s; color: %s; box-shadow: 0 0 12px %s">P1</div>'
                % (GOLD, GOLD, GOLD, GOLD, GC, INK, GOLD))
    if cid == 'malik':
        ring = ('<div style="position: absolute; inset: -6px; border: 4px solid %s; box-shadow: 0 0 16px %s, inset 0 0 10px %s"></div><div style="position: absolute; right: -6px; top: -26px; padding: 0 6px; background: %s; font: 400 15px %s; color: %s; box-shadow: 0 0 12px %s">P2</div>'
                % (HOT, CRIM, CRIM, CRIM, GC, BONE, HOT))
    return ('<div style="position: relative; width: 104px; flex: none; display: flex; flex-direction: column; gap: 8px">'
            '<div style="position: relative; width: 104px; height: 128px">'
            '<div style="position: absolute; inset: 0; overflow: hidden; background: %s; border: 3px solid %s; box-sizing: border-box">%s</div>%s</div>'
            '<div style="font: 400 16px %s; color: %s">%s</div></div>'
            % (BONE, INK, portrait(cid, 98, 122), ring, GC, BONE, NAMES[cid].upper()))

def ann_d():
    return ('<div style="position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 150px; background: %s; overflow: hidden">'
            '<div style="position: absolute; left: -20px; right: -20px; top: 66px; height: 26px; background: %s; transform: rotate(-4deg); box-shadow: 0 0 26px 6px rgba(255,77,94,0.7)"></div>'
            '<div style="position: relative; font: 400 20px %s; letter-spacing: 0.3em; color: %s; text-shadow: %s">ROUND 1</div>'
            '<div style="position: relative; font: 400 80px/1 %s; color: %s; text-shadow: 4px 4px 0 %s, %s">FIGHT</div></div>'
            '<div style="font: 400 13px %s; color: #b4aca0">The brush slash ignites, then the word stamps down in bone.</div>'
            % (INK, CRIM, GC, GOLD, TGLOW_G, GC, BONE, INK, TGLOW_R, BC))

# ---------------------------------------------------------------- E: Crimson Vigil (B's shapes, C's palette)
E = dict(Bc)
E.update(eyebrow='Hybrid E · B build + C palette', name='Crimson Vigil',
         tagline='Neon Vigil\'s slants, hexagon timer and tube-light glow, rewired in Ink & Ash colors. Gold neon for P1, crimson neon for P2, bone-white text. Still fast and loud, but darker and less candy than cyan and magenta.',
         chips=['B shapes', 'C palette', 'B glow', 'Gold vs crimson neon'],
         ink=BONE, dim='#b4aca0', accent=GOLD, chipBorder='rgba(212,166,64,0.5)', card='#1b181b', cardBorder='rgba(200,32,47,0.35)', swatches=SW)

def hud_e():
    def bar(side, flip, col, w):
        sk = 'skewX(-20deg)' if not flip else 'skewX(20deg)'
        fill_pos = 'left: 0' if not flip else 'right: 0'
        dmg_pos = ('left: %d%%' % w) if not flip else ('right: %d%%' % w)
        return ('<div style="position: absolute; top: 24px; %s; width: 392px; height: 22px; transform: %s; border: 2px solid %s; background: rgba(18,16,20,0.88); box-shadow: 0 0 14px %s">'
                '<div style="position: absolute; top: 2px; bottom: 2px; %s; width: %d%%; background: %s; box-shadow: 0 0 10px rgba(239,230,214,0.6)"></div>'
                '<div style="position: absolute; top: 2px; bottom: 2px; %s; width: 9%%; background: %s"></div></div>'
                % (side, sk, col, col, fill_pos, w, BONE, dmg_pos, HOT))
    hexclip = 'polygon(18%% 0, 82%% 0, 100%% 50%%, 82%% 100%%, 18%% 100%%, 0 50%%)'
    timer = (('<div style="position: absolute; left: 482px; top: 14px; width: 76px; height: 60px; filter: %s"><div style="position: absolute; inset: 0; background: %s; clip-path: ' + hexclip + '">'
              '<div style="position: absolute; inset: 2px; background: %s; clip-path: ' + hexclip + '; display: flex; align-items: center; justify-content: center; font: 700 30px %s; color: %s">99</div></div></div>')
             % (GLOW_R, CRIM, INK, GB, BONE))
    def name(side, n, col, align):
        pip = lambda on: '<div style="width: 16px; height: 7px; transform: skewX(-20deg); border: 1.5px solid %s; background: %s; box-shadow: %s"></div>' % (col, col if on else 'transparent', ('0 0 8px ' + col) if on else 'none')
        return ('<div style="position: absolute; top: 54px; %s; display: flex; gap: 12px; align-items: center; flex-direction: %s">'
                '<div style="font: 700 18px %s; font-style: italic; color: %s; letter-spacing: 0.06em">%s</div>'
                '<div style="display: flex; gap: 6px">%s%s</div></div>' % (side, align, GB, BONE, n, pip(True), pip(False)))
    def devotion(side, flip, n, col):
        cells = ''.join('<div style="width: 46px; height: 16px; transform: skewX(-20deg); border: 1.5px solid %s; background: %s; box-shadow: %s"></div>'
                        % (col, col if i < n else 'rgba(18,16,20,0.85)', ('0 0 12px ' + col) if i < n else 'none') for i in range(4))
        num = '<div style="font: 700 40px/1 %s; font-style: italic; color: %s; text-shadow: 0 0 12px %s">%d</div>' % (GB, col, col, n)
        lab = '<div style="font: 600 11px %s; letter-spacing: 0.3em; color: %s">DEVOTION</div>' % (GB, BONE)
        grp = '<div style="display: flex; gap: 6px">' + cells + '</div>'
        row = (num + grp) if not flip else (grp + num)
        return ('<div style="position: absolute; bottom: 20px; %s; display: flex; flex-direction: column; gap: 6px; align-items: %s"><div style="display: flex; gap: 12px; align-items: center">%s</div>%s</div>'
                % (side, 'flex-start' if not flip else 'flex-end', row, lab))
    combo = ('<div style="position: absolute; left: 28px; top: 150px; transform: skewX(-8deg)">'
             '<div style="display: flex; align-items: baseline; gap: 6px"><div style="font: 700 60px/1 %s; color: %s; text-shadow: %s">12</div>'
             '<div style="font: 700 20px %s; color: %s">HIT</div></div>'
             '<div style="font: 500 14px %s; color: %s">4,320 DMG</div></div>' % (GB, GOLD, TGLOW_G, GB, BONE, GB, BONE))
    return (bar('left: 36px', False, GOLD, 78) + bar('right: 36px', True, CRIM, 64) + timer
            + name('left: 32px', 'AVNER', GOLD, 'row') + name('right: 32px', 'MALIK', CRIM, 'row-reverse')
            + devotion('left: 32px', False, 3, GOLD) + devotion('right: 32px', True, 2, CRIM) + combo)

def menu_e():
    def item(label, state):
        if state == 'on':
            st = 'background: %s; color: %s; box-shadow: 0 0 18px rgba(212,166,64,0.7)' % (GOLD, INK)
        elif state == 'off':
            st = 'background: %s; color: #77707a' % ASH
        else:
            st = 'background: %s; color: %s' % (ASH, BONE)
        return ('<button type="button" style="height: 46px; padding: 0 22px; border: 0; clip-path: polygon(12px 0, 100%% 0, calc(100%% - 12px) 100%%, 0 100%%); font: 700 18px %s; font-style: italic; letter-spacing: 0.06em; text-align: left; %s">%s</button>'
                % (GB, st, label))
    return ('<div style="display: flex; flex-direction: column; gap: 8px">' + item('VERSUS', 'on') + item('TRAINING', '') + item('ONLINE', 'off')
            + '</div><div style="font: 400 13px %s; color: #b4aca0">Selected · idle · locked</div>' % GB)

def tile_e(cid, i):
    ring = ''
    if cid == 'avner':
        ring = '<div style="position: absolute; inset: -4px; border: 3px solid %s; box-shadow: 0 0 14px %s"></div><div style="position: absolute; left: -4px; top: -24px; padding: 2px 6px; background: %s; font: 700 12px %s; color: %s">P1</div>' % (GOLD, GOLD, GOLD, GB, INK)
    if cid == 'malik':
        ring = '<div style="position: absolute; inset: -4px; border: 3px solid %s; box-shadow: 0 0 14px %s"></div><div style="position: absolute; right: -4px; top: -24px; padding: 2px 6px; background: %s; font: 700 12px %s; color: %s">P2</div>' % (HOT, CRIM, CRIM, GB, BONE)
    return ('<div style="position: relative; width: 104px; flex: none; display: flex; flex-direction: column; gap: 8px">'
            '<div style="position: relative; width: 104px; height: 128px">'
            '<div style="position: absolute; inset: 0; overflow: hidden; background: %s; clip-path: polygon(14px 0, 100%% 0, calc(100%% - 14px) 100%%, 0 100%%)">%s</div>%s</div>'
            '<div style="font: 700 13px %s; font-style: italic; color: %s">%s</div></div>'
            % (ASH, portrait(cid, 104, 128), ring, GB, BONE, NAMES[cid].upper()))

def ann_e():
    return ('<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; height: 150px; background: %s">'
            '<div style="font: 700 22px %s; font-style: italic; letter-spacing: 0.3em; color: %s; text-shadow: 0 0 10px %s">ROUND 1</div>'
            '<div style="font: 700 76px/1 %s; font-style: italic; color: %s; text-shadow: 0 0 2px %s, %s">FIGHT!</div></div>'
            '<div style="font: 400 13px %s; color: #b4aca0">Flickers on like a sign, in crimson instead of magenta.</div>'
            % (INK, GB, GOLD, GOLD, GB, BONE, HOT, TGLOW_R, GB))

def type_e():
    return ('<div style="display: flex; flex-direction: column; gap: 10px">'
            '<div style="font: 600 12px %s; letter-spacing: 0.18em; text-transform: uppercase; color: #b4aca0">Type</div>'
            '<div style="font: 700 44px/1.05 %s; font-style: italic; color: %s">Chakra Petch</div>'
            '<div style="font: 400 15px/1.5 %s; color: #b4aca0">Kept from B. Its cut corners match the slants. Anton (from C) could take over just the announcer text for extra weight.</div>'
            '<div style="display: flex; gap: 18px; padding-top: 8px; font: 700 28px %s; color: %s; text-shadow: 0 0 10px %s">0123456789<span style="color: %s">∞</span></div></div>'
            % (GB, GB, BONE, GB, GB, GOLD, GOLD, HOT))

out = [
    ('EmberInk.dc.html', 'Hybrid D: Ember Ink', 'family=Anton&amp;family=IBM+Plex+Sans+Condensed:wght@400;500;600', INK,
     board(D, hud_d(), 'volcanic', menu_d(), tiles_row(tile_d), ann_d(), type_c())),
    ('CrimsonVigil.dc.html', 'Hybrid E: Crimson Vigil', 'family=Chakra+Petch:ital,wght@0,400;0,500;0,600;0,700;1,700', '#0d0b0e',
     board(E, hud_e(), 'neon', menu_e(), tiles_row(tile_e), ann_e(), type_e())),
]
for fn, title, fonts, ground, body in out:
    with open(os.path.join(ROOT, 'project', fn), 'w') as f:
        f.write(page(title, fonts, ground, body))
print('ok')
