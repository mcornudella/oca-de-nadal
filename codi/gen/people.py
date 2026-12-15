"""LucasArts-style people generator: skeleton poses + automatic 4-tone shading + selective outline."""
import math, json
from PIL import Image

def hx(c):
    c = c.lstrip('#'); return tuple(int(c[i:i+2], 16) for i in (0, 2, 4))
def to_hex(t): return '#%02x%02x%02x' % tuple(max(0, min(255, int(v))) for v in t)
def tones(base, hi=None, sh=None, deep=None):
    b = hx(base)
    # warm highlights, cool shadows (classic VGA adventure look)
    H = hi or to_hex((b[0] * 1.0 + 48, b[1] * 1.0 + 42, b[2] * 1.0 + 30))
    S = sh or to_hex((b[0] * 0.72, b[1] * 0.70, b[2] * 0.78))
    D = deep or to_hex((b[0] * 0.42, b[1] * 0.38, b[2] * 0.48))
    return [H, base, S, D]

SKIN = ['#f8d8b8', '#e9b690', '#c88a64', '#7a4a32']

class Fig:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.m = [[None] * w for _ in range(h)]   # material name
        s.bk = [[False] * w for _ in range(h)]  # back-layer flag (darker)
        s.det = {}                               # detail pixels (x,y)->hex
    def put(s, x, y, mat, back=False):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < s.w and 0 <= y < s.h:
            s.m[y][x] = mat; s.bk[y][x] = back
    def ellipse(s, cx, cy, rx, ry, mat, back=False, cond=None):
        for y in range(s.h):
            for x in range(s.w):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    if cond is None or cond(x, y): s.put(x, y, mat, back)
    def disc(s, cx, cy, r, mat, back=False): s.ellipse(cx, cy, r, r, mat, back)
    def limb(s, x0, y0, x1, y1, wdt, mat, back=False):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) * 3))
        for i in range(n + 1):
            t = i / n; s.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, wdt / 2, mat, back)
    def quad(s, y0, y1, l0, r0, l1, r1, mat, back=False):
        for y in range(int(math.floor(y0)), int(math.ceil(y1))):
            t = (y + 0.5 - y0) / max(0.01, (y1 - y0)); t = max(0, min(1, t))
            l = l0 + (l1 - l0) * t; r = r0 + (r1 - r0) * t
            for x in range(int(math.floor(l)), int(math.ceil(r))):
                if x + 0.5 >= l and x + 0.5 <= r + 0.5: s.put(x, y, mat, back)
    def rect(s, x0, y0, x1, y1, mat, back=False):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): s.put(x, y, mat, back)
    def detail(s, x, y, col):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < s.w and 0 <= y < s.h: s.det[(x, y)] = col

    def render(s, pal):
        """pal: material -> 4 tones. returns rows of hex colours (None = empty)."""
        out = [[None] * s.w for _ in range(s.h)]
        M = s.m
        def same(x, y, m):
            return 0 <= x < s.w and 0 <= y < s.h and M[y][x] == m
        for y in range(s.h):
            for x in range(s.w):
                m = M[y][x]
                if m is None: continue
                t = 1
                L = not same(x - 1, y, m); R = not same(x + 1, y, m)
                U = not same(x, y - 1, m); D = not same(x, y + 1, m)
                if R or D: t = 2
                if (L or U) and not (R or D): t = 0
                if R and D: t = 3 if not L else 2
                if s.bk[y][x]: t = min(3, t + 1)
                out[y][x] = pal[m][t]
        # selective outline: darkest tone of the neighbouring material
        res = [row[:] for row in out]
        for y in range(s.h):
            for x in range(s.w):
                if M[y][x] is not None: continue
                nb = None
                for dx, dy in ((0, 1), (1, 0), (-1, 0), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < s.w and 0 <= yy < s.h and M[yy][xx] is not None: nb = M[yy][xx]; break
                if nb: res[y][x] = pal[nb][3]
        for (x, y), c in s.det.items(): res[y][x] = c
        return res

# ---------------------------------------------------------------- heads
def head(f, cx, cy, rx, ry, o):
    hair = o.get('hairstyle', 'short')
    f.ellipse(cx, cy, rx, ry, 'skin')
    # nose
    f.put(cx + rx + 0.1, cy + 0.6, 'skin')
    if o.get('bignose'): f.put(cx + rx + 0.1, cy + 1.4, 'skin')
    # hair mass
    def hairpx(x, y):
        fx, fy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
        if hair == 'bald': return fy < -0.75
        if fy < -0.35: return True                       # top
        if fx < -0.3 and fy < 0.55: return True          # back of the head
        if hair in ('long', 'pony', 'bob') and fx < -0.1 and fy < 0.85: return True
        return False
    if hair != 'none':
        f.ellipse(cx, cy, rx + 0.35, ry + 0.3, 'hair', cond=lambda x, y: hairpx(x, y))
        # fringe strands over the forehead
        if hair in ('short', 'kid', 'long', 'pony', 'bob', 'curly'):
            f.put(cx + rx * 0.55, cy - ry * 0.32, 'hair'); f.put(cx + rx * 0.2, cy - ry * 0.32, 'hair')
    if hair == 'long':
        f.quad(cy, cy + ry + 3.5, cx - rx - 0.3, cx - 0.3, cx - rx - 0.3, cx - 0.8, 'hair')
    if hair == 'pony':
        f.limb(cx - rx - 0.2, cy - ry * 0.2, cx - rx - 1.6, cy + ry * 0.9, 1.8, 'hair')
    if hair == 'bob':
        f.quad(cy, cy + ry * 0.9, cx - rx - 0.4, cx + rx * 0.1, cx - rx - 0.4, cx - 0.2, 'hair')
    if hair == 'bun':
        f.disc(cx - rx * 0.75, cy - ry * 0.75, 1.7, 'hair')
    if hair == 'curly':
        for a in range(0, 360, 40):
            f.put(cx + math.cos(math.radians(a)) * (rx + 0.6) * 0.9 - 0.3, cy - abs(math.sin(math.radians(a))) * (ry + 0.5) * 0.8, 'hair')
    if o.get('cap'):   # flat cap
        f.ellipse(cx - 0.2, cy - ry * 0.55, rx + 0.6, ry * 0.5, 'acc', cond=lambda x, y: y + 0.5 < cy - ry * 0.25)
        f.limb(cx + rx * 0.3, cy - ry * 0.45, cx + rx + 1.2, cy - ry * 0.35, 1.3, 'acc')
    if o.get('kidcap'):
        f.ellipse(cx, cy - ry * 0.45, rx + 0.4, ry * 0.6, 'acc2', cond=lambda x, y: y + 0.5 < cy - ry * 0.2)
        f.limb(cx + rx * 0.4, cy - ry * 0.35, cx + rx + 1.8, cy - ry * 0.3, 1.2, 'acc2')
    if o.get('sunhat'):   # a wide sun hat (tourists)
        f.ellipse(cx - 0.2, cy - ry * 0.5, rx + 0.7, ry * 0.62, 'acc2', cond=lambda x, y: y + 0.5 < cy - ry * 0.2)
        f.ellipse(cx, cy - ry * 0.28, rx + 3.0, 0.9, 'acc2')
    if o.get('toque'):
        f.rect(int(cx - rx), int(cy - ry - 4), int(cx + rx), int(cy - ry * 0.4), 'hat')
        f.ellipse(cx, cy - ry - 4, rx + 1, 1.8, 'hat')
    # face details
    ex, ey = cx + rx * 0.45, cy - 0.1
    o['_eye'] = (ex, ey)
    eyecol = o.get('eyecol', '#2a1a14')
    f.detail(ex, ey, eyecol)
    if o.get('child'): f.detail(ex - 1, ey, '#ffffff')
    if hair not in ('bald', 'none') and not o.get('toque'): f.detail(ex, ey - 1.2, tones(o['hc'])[2])
    f.detail(cx + rx * 0.62, cy + ry * 0.62, SKIN[3] if not o.get('lips') else o['lips'])
    if hair not in ('long', 'pony', 'bob') and not o.get('child'): f.detail(cx - rx * 0.05, cy + 0.6, SKIN[2])  # ear
    if o.get('glasses'):
        f.detail(ex + 1, ey, '#4a3a3a'); f.detail(ex - 1, ey, '#4a3a3a'); f.detail(ex, ey - 1, '#4a3a3a'); f.detail(ex, ey + 1, '#4a3a3a')
        f.detail(ex - 2, ey, '#4a3a3a'); f.detail(ex - 3, ey - 0.4, '#4a3a3a')
    if o.get('mustache'):
        f.detail(cx + rx * 0.7, cy + ry * 0.4, '#f0f0f0'); f.detail(cx + rx * 0.7 + 1, cy + ry * 0.4, '#f0f0f0'); f.detail(cx + rx * 0.7 - 1, cy + ry * 0.45, '#d8d8d8')
    if o.get('beard'):
        f.ellipse(cx + 0.4, cy + ry * 0.55, rx * 0.95, ry * 0.5, 'hair', cond=lambda x, y: y + 0.5 > cy + ry * 0.25 and x + 0.5 > cx - rx * 0.3)
        f.detail(cx + rx * 0.62, cy + ry * 0.62, tones(o['hc'])[3])
    if o.get('blink'):
        f.detail(ex, ey, SKIN[2]); f.detail(ex - 1, ey, SKIN[1]); f.detail(ex, ey + 0.6, '#2a1a14')
    if o.get('ouch'):
        f.detail(cx + rx * 0.6, cy + ry * 0.62, '#5a1a1a'); f.detail(cx + rx * 0.6, cy + ry * 0.62 + 1, '#5a1a1a')

# ---------------------------------------------------------------- bodies
def person(o, pose, frame):
    """o: dict of looks. pose: 'walk','stand','wave','jump','hunch'. Returns Fig facing right."""
    kid = o.get('child')
    W = o.get('W', 30); Hh = 46 if not kid else int(30 + max(0, o.get('size', 1) - 1) * 22)
    f = Fig(W, Hh)
    cx = o.get('cx', 14) + 0.5
    oy = 5 if not kid else 2
    hunch = o.get('hunch', 0)
    if kid:
        hcy, rx, ry = oy + 4.6, 3.9, 4.6
        sh_y, hip_y, knee_y, ank_y = oy + 10.2, oy + 16.3, oy + 20.0, oy + 23.3
        sw, hw = 3.2, 2.9
        sz = o.get('size', 1.0)   # (Oca de Nadal) body length: 0.8 a toddler, 1.4 an 8-year-old
        if sz != 1.0:
            if sz > 1: hcy, rx, ry = oy + 4.4, 3.6, 4.3; sw, hw = 3.4, 3.0
            sh_y = hcy + ry + 1.0
            hip_y, knee_y, ank_y = [sh_y + (v - (oy + 10.2)) * sz for v in (oy + 16.3, oy + 20.0, oy + 23.3)]
    else:
        hcy, rx, ry = oy + 4.3, 3.4, 3.9
        sh_y, hip_y, knee_y, ank_y = oy + 9.8, oy + 20.5, oy + 27.5, oy + 34.5
        sw, hw = 3.4 if not o.get('female') else 2.9, 2.6 if not o.get('female') else 3.1
    if pose == 'sit':
        dy = (ank_y + 0.2) - hip_y
        hcy += dy; sh_y += dy; hip_y += dy
    hx_ = cx + hunch * 1.4
    neck_top = hcy + ry - 0.8
    # ---- legs: (knee dx, ankle dx, ankle lift) for near/far leg
    stride = o.get('stride', 3.4 if not kid else 2.4)
    if pose == 'walk' or pose == 'hunch':
        sh = stride * (0.7 if pose == 'hunch' else 1)
        fr = [(sh * .55, sh, 0, -sh * .35, -sh, 0), (sh * .35, 0.2, 0, 0.3, -sh * .25, 1.2),
              (-sh * .35, -sh, 0, sh * .55, sh, 0), (0.3, -sh * .25, 1.2, sh * .35, 0.2, 0)][frame % 4]
    elif pose == 'jump':
        fr = (3.0, 1.0, -3.0, -0.5, -3.5, -1.5)
    else:
        fr = (0.8, 1.3, 0, -0.6, -1.0, 0)
    nk, na, nl, fk, fa, fl = fr
    legmat = 'bottom'
    lw = 2.6 if not kid else 2.5
    def leg(kdx, adx, lift, back):
        hxp = cx + (0.8 if not back else -0.6)
        if pose == 'sit':
            kx, ky, ax, ay = cx + 3.2 + (0 if not back else -0.6), hip_y - 0.6, cx + 6.6 + (0 if not back else -0.6), hip_y + 0.4
            f.limb(hxp, hip_y, kx, ky, lw + 0.4, 'bottom', back)
            f.limb(kx, ky, ax, ay, lw, legmat, back)
            f.limb(ax + 0.4, ay - 1.6, ax + 0.9, ay + 0.6, 2.0, 'shoe', back)
            return
        kx, ky = cx + kdx, knee_y
        ax, ay = cx + adx, ank_y - lift
        f.limb(hxp, hip_y, kx, ky, lw + 0.4, 'bottom', back)
        f.limb(kx, ky, ax, ay, lw, legmat if not o.get('shorts') else 'skin', back)
        if o.get('boots'): f.limb(kx + (ax - kx) * 0.5, ky + (ay - ky) * 0.5, ax, ay, lw, 'shoe', back)
        f.limb(ax - 0.8, ay + 1.0, ax + (2.6 if not kid else 2.0), ay + 1.0, 2.0, 'shoe', back)
    # ---- arms
    if pose == 'walk' or pose == 'hunch':
        sw_ = [(-1.5, -2.6), (-0.4, -0.8), (1.5, 2.8), (0.4, 0.8)][frame % 4]
        if o.get('swing'): sw_ = (sw_[0] * o['swing'], sw_[1] * o['swing'])
    elif pose == 'jump':
        sw_ = (2.0, 2.5)
    else:
        sw_ = (0.3, 0.6)
    arm_len1 = 5.5 if not kid else 3.8 * o.get('size', 1) ** 0.8; arm_len2 = 5.5 if not kid else 3.6 * o.get('size', 1) ** 0.8
    shx = hx_ + (0.6 if not hunch else 1.5)
    def arm(ex_, hx2, back, raise_=None, hy_override=None):
        sx, sy = shx + (-0.6 if back else 0.4), sh_y + 0.8
        if raise_ is not None:
            (exx, eyy), (hxx, hyy) = raise_
        else:
            exx, eyy = sx + ex_ * 0.6, sy + arm_len1
            hxx, hyy = sx + hx2, sy + arm_len1 + arm_len2 - abs(hx2) * 0.25
            if hy_override: hyy = hy_override
        f.limb(sx, sy, exx, eyy, 2.3, 'top', back)
        f.limb(exx, eyy, hxx, hyy, 2.1, 'top' if not o.get('shortsleeve') else 'skin', back)
        f.disc(hxx + 0.3, hyy + 0.6, 1.15, 'skin', back)
        return hxx, hyy
    # far side
    if o.get('backpack'):
        f.quad(sh_y - 0.4, hip_y - 0.6, cx - sw - 2.6, cx - sw + 1, cx - sw - 2.8, cx - sw + 1, 'acc')
    if pose == 'jump':
        arm(0, 0, True, raise_=((shx - 1.5, sh_y + 3), (shx - 3, sh_y + 6)))
    elif pose == 'sit':
        arm(0, 0, True, raise_=((shx - 2.2, sh_y + 3), (shx - 3.6, hip_y + 0.2)))
    else:
        arm(-sw_[0], -sw_[1], True)
    leg(fk, fa, fl, True)
    # torso
    top_l, top_r = hx_ - sw + 0.2 + hunch * 0.3, hx_ + sw - 0.2 + hunch * 0.6
    f.quad(sh_y - 0.6, hip_y + 0.5, top_l, top_r, cx - hw, cx + hw, 'top')
    f.rect(int(hx_ - 0.6), int(neck_top), int(hx_ + 0.6), int(sh_y), 'skin')
    if o.get('dress') or o.get('coat'):
        bot = knee_y + (1.5 if o.get('coat') else -0.5)
        f.quad(hip_y - 0.5, bot, cx - hw - 0.3, cx + hw + 0.3, cx - hw - 1.6, cx + hw + 1.9, 'top')
    elif not kid:
        f.quad(hip_y - 1.2, hip_y + 0.8, cx - hw, cx + hw, cx - hw, cx + hw, 'bottom')
    if kid:
        f.quad(hip_y - 1.0, hip_y + 0.6, cx - hw, cx + hw, cx - hw, cx + hw, 'bottom')
    leg(nk, na, nl, False)
    head(f, hx_, hcy, rx, ry, o)
    if o.get('emblem'):
        f.detail(cx + 0.5, sh_y + 2.5, o['emblem']); f.detail(cx + 1.5, sh_y + 2.5, o['emblem']); f.detail(cx + 1, sh_y + 1.5, o['emblem'])
    if pose == 'wave':
        up = [((shx + 5.2, sh_y + 0.5), (shx + 7.0, sh_y - 5.0)), ((shx + 5.4, sh_y + 0.8), (shx + 8.6, sh_y - 3.6))][frame % 2]
        arm(0, 0, False, raise_=up)
    elif pose == 'jump':
        arm(0, 0, False, raise_=((shx + 2.5, sh_y - 1), (shx + 4, sh_y - 4)))
    elif pose == 'sit' and o.get('eat'):   # sitting, an ice cream held up near the mouth
        hx2, hy2 = arm(0, 0, False, raise_=((shx + 2.6, sh_y + 2.4), (shx + 3.4, sh_y - 1.2)))
        o['_hand'] = (hx2, hy2)
    elif pose == 'sit':
        arm(0, 0, False, raise_=((shx + 1.6, sh_y + 3), (shx + 3.2, sh_y + 5)))
    elif pose == 'nose':
        arm(0, 0, False, raise_=((shx + 2.4, sh_y + 2.6), (hx_ + rx - 0.6, hcy + 1.2)))
    elif o.get('photo'):   # holding a camera up to the eye (tourists)
        hx2, hy2 = arm(0, 0, False, raise_=((shx + 3.0, sh_y + 2.2), (hx_ + rx + 1.4, hcy + 1.0)))
        f.rect(int(round(hx_ + rx)), int(round(hcy - 1)), int(round(hx_ + rx + 3)), int(round(hcy + 1)), 'wheel')
        f.detail(hx_ + rx + 3, hcy, '#9ad0f0'); f.detail(hx_ + rx + 1, hcy - 1.2, '#f0f0f0')
        o['_hand'] = (hx2, hy2)
    elif o.get('handup'):  # one arm straight up (a guide's flag, the bubble man's sticks)
        hx2, hy2 = arm(0, 0, False, raise_=((shx + 4.0, sh_y - 1.6), (shx + 5.6, sh_y - 8.4)))
        o['_hand'] = (hx2, hy2)
    elif o.get('tray'):    # a waiter carrying a tray at shoulder height
        hx2, hy2 = arm(0, 0, False, raise_=((shx + 3.4, sh_y + 4.6), (shx + 6.4, sh_y + 3.2)))
        o['_hand'] = (hx2, hy2)
    elif o.get('cane'):
        hx2, hy2 = arm(2.5, 4.0, False)
        f.limb(hx2 + 1.0, hy2 + 1.0, hx2 + 2.2 + (frame % 2) * 0.6, ank_y + 2, 1.2, 'cane')
        f.limb(hx2 + 0.2, hy2 + 0.6, hx2 + 1.4, hy2 + 0.4, 1.1, 'cane')
    elif o.get('holdout'):
        arm(1.8, 3.6, False)
    else:
        arm(sw_[0], sw_[1], False)
    return f

def trolley(f, x0, base_y, hand):
    # tartan shopping trolley behind the grandma
    f.rect(x0, base_y - 15, x0 + 7, base_y - 4, 'bag')
    for y in range(base_y - 14, base_y - 4, 3):
        for x in range(x0, x0 + 8): f.detail(x, y, '#2d6a3a')
    for x in range(x0 + 1, x0 + 8, 3):
        for y in range(base_y - 15, base_y - 4): f.detail(x, y, '#2d6a3a')
    f.limb(x0 + 7, base_y - 15, hand[0], hand[1], 1.0, 'cane')
    f.disc(x0 + 1.5, base_y - 2, 1.6, 'wheel'); f.disc(x0 + 6.5, base_y - 2, 1.6, 'wheel')

def fig_rows(f, pal):
    rows = f.render(pal)
    # trim empty rows at the top and bottom
    while rows and all(c is None for c in rows[0]): rows.pop(0)
    while rows and all(c is None for c in rows[-1]): rows.pop()
    return rows

# ---------------------------------------------------------------- the cast
def pal_for(o):
    P = {'skin': SKIN, 'hair': tones(o['hc']), 'top': tones(o['top']), 'bottom': tones(o.get('bottom', o['top'])),
         'shoe': tones(o.get('shoes', '#4a3020')), 'acc': tones(o.get('acc', '#3aa0d8')), 'acc2': tones(o.get('acc2', '#e8402a')),
         'cane': tones('#8b5a2b'), 'hat': ['#ffffff', '#f2f2f6', '#d0d0dc', '#8a8aa0'], 'bag': tones('#c8342c'), 'wheel': tones('#3a3a44')}
    return P

ERNEST = dict(child=True, hairstyle='kid', hc='#f2cf68', top='#8a4fd8', bottom='#2b5fc0', shoes='#e8e8f0', acc='#e8a020', backpack=True, shortsleeve=True)
KIDS = [
    dict(child=True, hairstyle='kid', hc='#4a2c18', top='#f2c12e', bottom='#3a4a7a', shoes='#e8402a', acc='#e8402a', backpack=True),
    dict(child=True, hairstyle='bob', hc='#b8562a', top='#e8603a', bottom='#2b3f6b', shoes='#f4f4f4', acc='#3fae4a', backpack=True),
    dict(child=True, hairstyle='pony', hc='#2a1a12', top='#ff8a1e', bottom='#2b4fa3', shoes='#ff6fa0', acc='#2f6fe0', backpack=True),
    dict(child=True, hairstyle='kid', hc='#e8c870', top='#3fae4a', bottom='#5a4a3a', shoes='#3a3a44', acc='#ffd23d', backpack=True, kidcap=True, acc2='#2f6fe0'),
]
ADULTS = [
    dict(female=True, hairstyle='long', hc='#3a2216', top='#c8506a', bottom='#2b3f6b', shoes='#3a2216'),
    dict(hairstyle='short', hc='#7a5230', top='#5a6abf', bottom='#4a4a5a', shoes='#2a1a10', beard=True),
    dict(female=True, hairstyle='pony', hc='#c09040', top='#2fa0a8', dress=True, bottom='#d8a888', shoes='#5a2a1a'),
    dict(hairstyle='curly', hc='#2a2018', top='#b8462a', bottom='#b8a070', shoes='#3a2a1a', glasses=True),
]
MAMA = dict(female=True, hairstyle='pony', hc='#6b4226', top='#f2c12e', bottom='#3a5fa8', shoes='#f4f4f4')
PAPA = dict(hairstyle='short', hc='#5a3a22', top='#4a9a5a', bottom='#b8a478', shoes='#4a3020')
AVI = dict(hairstyle='short', hc='#d8d8de', top='#b8a070', bottom='#5a5a6a', shoes='#2a1a10', cap=True, acc='#7a5a3a', glasses=True, mustache=True, cane=True, hunch=1, bignose=True)
AVIA = dict(female=True, hairstyle='bun', hc='#e4e4ec', top='#8e4fa8', bottom='#b89a8a', dress=True, shoes='#2a1a10', glasses=True, hunch=1, holdout=True)
TEACHER = dict(female=True, hairstyle='bob', hc='#8a5a3a', top='#d0607e', bottom='#3e4a6a', shoes='#3a2a2a', glasses=True)
BAKER = dict(hairstyle='none', hc='#3a2a1e', top='#f4f4f6', bottom='#e4e4ec', shoes='#3a3a44', toque=True, mustache=False, bignose=True)

def build_all():
    S = {}
    def add(name, o, pose, frames, extra=None):
        out = []
        for fr in frames:
            oo = dict(o);
            if extra: oo.update(extra)
            f = person(oo, pose, fr)
            if name.startswith('avia'):
                g = Fig(f.w + 12, f.h)
                # shift grandma to the right and add the trolley behind her
                for y in range(f.h):
                    for x in range(f.w):
                        if f.m[y][x]: g.m[y][x + 12] = f.m[y][x]; g.bk[y][x + 12] = f.bk[y][x]
                for (x, y), c in f.det.items(): g.det[(x + 12, y)] = c
                base = max(y for y in range(f.h) if any(f.m[y]))
                trolley(g, 4, base + 1, (24, base - 18))
                f = g
            out.append(fig_rows(f, pal_for(oo)))
        S[name] = out
    add('ernest_walk', ERNEST, 'walk', [0, 1, 2, 3])
    add('ernest_stand', ERNEST, 'stand', [0])
    add('ernest_blink', ERNEST, 'stand', [0], {'blink': True})
    add('ernest_jump', ERNEST, 'jump', [0])
    add('ernest_hurt', ERNEST, 'stand', [0], {'blink': True, 'ouch': True})
    add('ernest_sit', ERNEST, 'sit', [0], {'blink': True, 'ouch': True})
    add('ernest_nose', ERNEST, 'nose', [0], {'blink': True})
    for i, k in enumerate(KIDS): add('kid%d' % i, k, 'walk', [0, 1, 2, 3])
    k3 = dict(KIDS[3]); k3.pop('kidcap', None); add('kid3_nocap', k3, 'walk', [0, 1, 2, 3])
    for i, a in enumerate(ADULTS): add('adult%d_wave' % i, a, 'wave', [0, 1])
    for i, a in enumerate(ADULTS): add('adult%d' % i, a, 'walk', [0, 1, 2, 3])
    add('mama', MAMA, 'wave', [0, 1]); add('papa', PAPA, 'wave', [1, 0])
    add('mama_walk', MAMA, 'walk', [0, 1, 2, 3]); add('papa_walk', PAPA, 'walk', [0, 1, 2, 3])   # walking behind Ernest to school
    add('avi', AVI, 'hunch', [0, 1, 2, 3]); add('avia', AVIA, 'hunch', [0, 1, 2, 3])
    add('baker', BAKER, 'wave', [0, 1])
    add('teacher', TEACHER, 'wave', [0, 1]); add('teacher_walk', TEACHER, 'walk', [0, 1, 2, 3]); add('teacher_stand', TEACHER, 'stand', [0])
    return S

def to_js(S):
    lines = ['/* LucasArts-style people (generated) */', 'const PEOPLE = {']
    for name, frames in S.items():
        fr_js = []
        for rows in frames:
            cols = sorted({c for r in rows for c in r if c})
            chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!$%&*+-=?@^_~'
            mp = {c: chars[i] for i, c in enumerate(cols)}
            rs = [''.join(mp[c] if c else '.' for c in r) for r in rows]
            fr_js.append('{r:%s,p:%s}' % (json.dumps(rs), json.dumps({v: k for k, v in mp.items()})))
        lines.append('  %s: [%s],' % (name, ','.join(fr_js)))
    lines.append('};')
    return '\n'.join(lines)

def preview(S, path, scale=5):
    items = [(n, i, rows) for n, fr in S.items() for i, rows in enumerate(fr)]
    cellw = 44; cellh = 52; cols = 12
    rowsn = (len(items) + cols - 1) // cols
    img = Image.new('RGB', (cols * cellw, rowsn * cellh), (110, 170, 220))
    for k, (n, i, rows) in enumerate(items):
        ox = (k % cols) * cellw + 4; oy = (k // cols) * cellh + cellh - 2 - len(rows)
        for y, r in enumerate(rows):
            for x, c in enumerate(r):
                if c: img.putpixel((ox + x, oy + y), hx(c))
    img = img.resize((img.width * scale, img.height * scale), Image.NEAREST)
    img.save(path)

if __name__ == '__main__':
    S = build_all()
    open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 'people.js'), 'w').write(to_js(S))
    preview(S, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 'people_preview.png'), 4)
    print({k: (len(v[0]), len(v[0][0])) for k, v in S.items()})
