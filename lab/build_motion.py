"""Ảnh động của chín đề tài: assets/*-project-px.webp, mỗi ảnh là một đoạn chuyện 16 đến 22 giây, khổ 2:1.
Chạy từ thư mục site: py -B lab/build_motion.py [tên ...] [--sheet thư_mục]
Nét vẽ cơ bản (khối, bánh, khớp, máy) lấy từ build_art.py."""
import math
import random
import sys
from functools import lru_cache
from PIL import Image, ImageDraw
from build_art import (BG, BLUE, DARK, GREY, INK, LEAF, LEAF2, LEAF3, LIGHT, MID, NAVY, ORANGE, ORANGE2, OUT, PALE, RUST, SKY, WHITE,
                       box, box34, egg, joint, limb, post, shadow, wheel)

FPS = 10
RED, YELLOW, GREEN, WATER, GAS = (214, 70, 58), (240, 186, 60), (90, 190, 100), (86, 156, 214), (146, 160, 88)
TAU = math.tau


def ease(u):
    return u * u * (3 - 2 * u)


def key(t, *pts):
    """Nội suy êm giữa các mốc (giây, giá trị)."""
    if t <= pts[0][0]:
        return pts[0][1]
    for (a, va), (b, vb) in zip(pts, pts[1:]):
        if t <= b:
            return va + (vb - va) * ease((t - a) / (b - a))
    return pts[-1][1]


def within(t, a, b):
    return a <= t < b


def canvas(w, h):
    return Image.new('RGBA', (w, h))


def veil(img, rgba, area=None):
    layer = Image.new('RGBA', img.size)
    ImageDraw.Draw(layer).rectangle(area or [0, 0, img.width, img.height], fill=rgba)
    img.alpha_composite(layer)


def blob(img, x, y, r, rgba):
    layer = Image.new('RGBA', img.size)
    ImageDraw.Draw(layer).ellipse([x - r, y - r, x + r, y + r], fill=rgba)
    img.alpha_composite(layer)


def wind(d, W, t, strength, ys, speed=90, colour=GREY):
    """Vệt gió chạy từ trái sang phải, đầu vệt có móc cuộn."""
    if strength <= .05:
        return
    for k, y in enumerate(ys):
        x = (t * speed + k * 67) % (W + 60) - 30
        n = int(26 * strength)
        d.line([x - n, y, x, y], fill=colour)
        d.arc([x - 4, y - 7, x + 3, y], 270, 90, fill=colour)
        d.line([x - n + 6, y + 4, x - 8, y + 4], fill=PALE)


# ---------- Biểu tượng 16 x 16, góc trên trái tại (x, y) ----------
def icon(d, kind, x, y, f=0):
    cx, cy = x + 8, y + 8
    if kind == 'sun':
        for k in range(8):
            a = k * TAU / 8 + f * .08
            d.line([cx + 6 * math.cos(a), cy + 6 * math.sin(a), cx + 8 * math.cos(a), cy + 8 * math.sin(a)], fill=ORANGE, width=1)
        d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=YELLOW, outline=INK)
    elif kind == 'wind':
        for k, (w, dy) in enumerate(((11, -4), (14, 0), (9, 4))):
            s = (f // 2 + k) % 3
            d.line([x + 1 + s, cy + dy, x + 1 + s + w - 3, cy + dy], fill=INK)
            d.arc([x + s + w - 4, cy + dy - 3, x + s + w + 1, cy + dy], 270, 90, fill=INK)
    elif kind == 'gas':
        for ox, oy, r in ((-3, 1, 4), (3, 1, 4), (0, -3, 4)):
            d.ellipse([cx + ox - r, cy + oy - r, cx + ox + r, cy + oy + r], fill=GAS, outline=INK)
        d.ellipse([cx - 5, cy - 3, cx + 5, cy + 4], fill=GAS)
        for ex in (-3, 2):
            d.rectangle([cx + ex, cy - 2, cx + ex + 1, cy - 1], fill=INK)
        d.line([cx - 2, cy + 2, cx + 2, cy + 2], fill=INK)
        d.line([cx - 3, cy + 7, cx - 3, cy + 6 + f % 2], fill=GAS)
        d.line([cx + 3, cy + 6, cx + 3, cy + 7 - f % 2], fill=GAS)
    elif kind == 'drop':
        d.polygon([(cx, y + 1), (cx + 5, cy + 2), (cx + 3, cy + 6), (cx - 3, cy + 6), (cx - 5, cy + 2)], fill=WATER, outline=INK)
        d.point((cx - 2, cy + 2), fill=WHITE)
    elif kind == 'moon':
        inside = lambda px, py: px * px + py * py <= 42 and (px - 4) ** 2 + (py + 3) ** 2 > 34
        for px in range(-7, 8):
            for py in range(-7, 8):
                if inside(px, py):
                    edge = not all(inside(px + a, py + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                    d.point((cx + px, cy + py), fill=INK if edge else YELLOW)
    elif kind == 'alert':
        d.polygon([(cx, y + 1), (x + 15, y + 14), (x + 1, y + 14)], fill=YELLOW, outline=INK)
        d.rectangle([cx - 1, y + 5, cx, y + 9], fill=INK)
        d.rectangle([cx - 1, y + 11, cx, y + 12], fill=INK)
    elif kind == 'check':
        d.ellipse([x + 1, y + 1, x + 15, y + 15], fill=GREEN, outline=INK)
        d.line([x + 4, cy, x + 7, cy + 3, x + 12, cy - 3], fill=WHITE, width=2)
    elif kind == 'temp':
        d.rectangle([cx - 2, y + 1, cx + 2, cy + 3], fill=WHITE, outline=INK)
        d.ellipse([cx - 4, cy + 1, cx + 4, cy + 9], fill=RED, outline=INK)
        d.line([cx, y + 8 - f % 4, cx, cy + 4], fill=RED)
    elif kind == 'wrench':
        d.line([x + 4, y + 12, x + 10, y + 6], fill=INK, width=5)
        d.line([x + 4, y + 12, x + 10, y + 6], fill=PALE, width=3)
        d.ellipse([x + 7, y + 1, x + 15, y + 9], fill=PALE, outline=INK)
        d.polygon([(x + 11, y + 5), (x + 15, y), (x + 16, y + 6)], fill=BG)
    elif kind == 'eye':
        d.ellipse([x + 1, cy - 4, x + 15, cy + 4], fill=WHITE, outline=INK)
        d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=NAVY)
        d.point((cx - 1, cy - 1), fill=WHITE)


def bubble(d, x, y, kind, f, tail=-1):
    """Bong bóng trạng thái 22 x 22."""
    box(d, x, y, 22, 22, WHITE, 3)
    d.polygon([(x + 3, y + 19), (x + 3 + tail * 6, y + 26), (x + 9, y + 20)], fill=WHITE, outline=INK)
    d.line([x + 4, y + 20, x + 8, y + 20], fill=WHITE)
    icon(d, kind, x + 3, y + 3, f)


# ---------- 1. Quadrone ----------
def quad_body(d, x, y, s, spin, tilt, lamp):
    """Nhìn 3/4; tilt > 0 là nghiêng xuống bên phải (xê dịch dọc theo tọa độ ngang)."""
    P = lambda u, v: (round(x + u * s), round(y + v * s + u * s * tilt))
    motors = ((-20, -9), (20, -9), (-25, 5), (25, 5))
    for mx, my in motors:
        d.line([P(0, 0), P(mx, my)], fill=INK, width=max(3, round(5 * s)))
        d.line([P(0, 0), P(mx, my)], fill=DARK, width=max(1, round(3 * s)))
    for k, (mx, my) in enumerate(motors):
        px, py = P(mx, my)
        w, up = 13 * s, round(6 * s)
        d.rectangle([px - round(3 * s), py - up + 1, px + round(3 * s), py + round(2 * s)], fill=PALE, outline=INK)
        a = spin * 2.3 + k * 1.3
        for extra in ((0, 1.5708) if spin else (0,)):
            dx, dy = w * math.cos(a + extra), 3 * s * math.sin(a + extra)
            d.line([px - dx, py - up - dy - dx * tilt, px + dx, py - up + dy + dx * tilt], fill=INK if not extra else GREY, width=max(1, round(1.6 * s)))
        d.point((px, py - up), fill=ORANGE)
        if k >= 2:
            d.rectangle([px - 1, py + round(3 * s), px + 1, py + round(3 * s) + 1], fill=lamp[k - 2])
    d.polygon([P(-12, -4), P(12, -4), P(13, 5), P(-13, 5)], fill=DARK, outline=INK)
    d.polygon([P(-8, -9), P(8, -9), P(9, -1), P(-9, -1)], fill=LEAF3, outline=INK)
    d.line([P(-6, -8), P(6, -8)], fill=LEAF)
    d.polygon([P(-4, -6), P(4, -6), P(4, -2), P(-4, -2)], fill=INK)
    d.point(P(5, -5), fill=ORANGE)
    d.point(P(0, 2), fill=SKY)


def scene_quad(t):
    W, H = 208, 104
    img = canvas(W, H)
    f = int(t * FPS)
    gust = key(t, (5.6, 0), (6.2, 1), (8.4, 1), (9.2, 0))
    speed = key(t, (0, 0), (.4, 0), (1.8, 1), (17, 1), (18.6, 0))                      # tốc độ cánh
    x = key(t, (0, 104), (6, 104), (7, 148), (8.2, 136), (9.6, 96), (10.4, 106), (11, 104),
            (13.8, 104), (14.4, 58), (15.4, 152), (16.2, 92), (16.8, 104))
    alt = key(t, (1.6, 0), (3.6, 42), (6, 42), (7, 38), (9.6, 44), (13.8, 42), (14.4, 30), (14.9, 50), (15.4, 30), (16.2, 46), (16.8, 40), (18.2, 0))
    s = key(t, (11, 1), (12, 1.38), (13, .68), (13.8, 1))                              # tiến lại gần rồi lùi xa
    x += (1.6 * math.sin(t * 3.1) if 2.6 < t < 17 else 0) + gust * 3 * math.sin(t * 9)
    bob = math.sin(t * 4.2) * 1.5 if alt > 4 else 0
    before = key(t - .2, (13.8, 104), (14.4, 58), (15.4, 152), (16.2, 92), (16.8, 104))
    tilt = -.22 * gust * (1 + .25 * math.sin(t * 11)) + (key(t, (13.8, 0), (14, -.1), (14.4, 0)) if t < 14.4 else 0)
    if 14.4 <= t < 16.8:
        tilt = max(-.26, min(.26, (x - before) * .006))
    if 8.2 <= t < 9.6:
        tilt = -.14
    y = 80 - alt - 3 * (s - 1) * 8 + bob

    d = ImageDraw.Draw(img)
    d.ellipse([78, 82, 130, 94], fill=LIGHT, outline=PALE)                             # bãi đáp
    d.line([96, 85, 96, 91], fill=GREY, width=2)
    d.line([112, 85, 112, 91], fill=GREY, width=2)
    d.line([96, 88, 112, 88], fill=GREY, width=2)
    r = max(8, (24 - alt * .25) * s)
    shadow(img, x - r, 85, x + r, 91)
    d = ImageDraw.Draw(img)
    wind(d, W, t, gust, (22, 40, 58, 72))
    if gust > .2:
        lx, ly = (t * 120) % 240 - 16, 34 + 12 * math.sin(t * 6)
        d.ellipse([lx, ly, lx + 5, ly + 3], fill=LEAF, outline=INK)
    if 14.3 <= t < 16.9:                                                               # vệt bay khi chao lượn
        for k in range(1, 8):
            u = t - k * .13
            d.point((key(u, (13.8, 104), (14.4, 58), (15.4, 152), (16.2, 92), (16.8, 104)),
                     80 - key(u, (13.8, 42), (14.4, 30), (14.9, 50), (15.4, 30), (16.2, 46), (16.8, 40))), fill=GREY)
    quad_body(d, x, y, s, t * 14 * speed if speed > .02 else 0, tilt, (BLUE if f % 8 < 4 else SKY, ORANGE if f % 8 >= 4 else LIGHT))
    if 2.6 < t < 16.8:
        for k in (-1, 1):                                                             # luồng khí đẩy xuống
            if f % 3 == 0:
                d.line([x + k * 25 * s, y + 9 * s, x + k * 27 * s, y + 13 * s], fill=PALE)
    if within(t, 6, 9.4):
        bubble(d, 172, 8, 'wind', f, -1)
    return img


# ---------- 2. Chậu cây IoT ----------
def leaf(d, x, y, dx, dy, shade):
    n = math.hypot(dx, dy)
    ux, uy = dx / n, dy / n
    at = lambda a, b: (round(x + ux * a - uy * b), round(y + uy * a + ux * b))
    d.polygon([at(0, 0), at(4, 4), at(9, 4), at(14, 0), at(9, -4), at(4, -4)], fill=shade[0], outline=INK)
    d.polygon([at(2, 0), at(5, -3), at(9, -3), at(12, 0)], fill=shade[1])
    d.line([at(1, 0), at(11, 0)], fill=LEAF3)


def face(d, mood, f):
    """Màn TFT 20 x 16 tại (94, 70)."""
    bg = {'gas': (110, 34, 34), 'night': (20, 30, 40)}.get(mood, (28, 58, 46))
    d.rectangle([94, 70, 113, 85], fill=bg)
    ink = {'gas': (255, 226, 120), 'night': (90, 130, 160), 'sad': (240, 190, 100)}.get(mood, (150, 230, 130))
    if mood == 'night':
        d.line([97, 76, 100, 76], fill=ink)
        d.line([107, 76, 110, 76], fill=ink)
        d.point((103, 80), fill=ink)
        z = (f // 4) % 3
        d.line([105 + z * 2, 72 - z // 2, 108 + z * 2, 72 - z // 2], fill=ink)
    elif mood == 'gas':
        for x in (97, 107):
            d.line([x, 73, x + 3, 76], fill=ink)
            d.line([x + 3, 73, x, 76], fill=ink)
        d.rectangle([99, 79, 108, 83], fill=ink)                                       # khẩu trang
        d.line([99, 81, 108, 81], fill=bg)
    else:
        blink = f % 34 > 31
        for x in (98, 108):
            d.rectangle([x, 74, x + 1, 74 if blink else 76], fill=ink)
        if mood == 'happy':
            d.line([(99, 80), (101, 82), (106, 82), (108, 80)], fill=ink)
        elif mood == 'sad':
            d.line([(99, 82), (101, 80), (106, 80), (108, 82)], fill=ink)
            d.point((97, 78 + f % 3), fill=WATER)
        else:
            d.line([100, 81, 107, 81], fill=ink)


def scene_iot(t):
    W, H = 208, 104
    img = canvas(W, H)
    f = int(t * FPS)
    breeze = key(t, (3.6, 0), (4.4, 1), (7.4, 1), (8.2, 0))
    gas = key(t, (8, 0), (9.4, 1), (11.4, 1), (12.4, 0))
    fan = key(t, (10.4, 0), (10.9, 1), (12.2, 1), (12.8, 0))
    dry = key(t, (12.4, 0), (14, 1), (15.4, 1), (16.8, 0))
    night = key(t, (17.4, 0), (18.6, 1), (20.6, 1), (21.6, 0))
    mood = ('night' if 18.2 <= t < 21 else 'gas' if 8.8 <= t < 11.8 else 'sad' if 13.4 <= t < 15.9 else 'calm' if 4.2 <= t < 8 else 'happy')

    d = ImageDraw.Draw(img)
    sunny = 1 - max(night, breeze * .8, gas)
    if sunny > .5:
        icon(d, 'sun', 22, 8, f)
        if dry > .3:
            d.ellipse([18, 4, 42, 28], outline=ORANGE)
        for k in range(3):                                                             # tia nắng chiếu xuống cây
            u = ((t * .7 + k / 3) % 1)
            x, y = 40 + u * 34, 22 + u * 18
            d.line([x, y, x + 4, y + 2], fill=YELLOW)
    cx = key(t, (3, -40), (4.6, 24), (7.6, 30), (9, -40), (9.1, -40))
    if breeze > 0 or within(t, 3, 9):
        for ox, oy, r in ((0, 4, 7), (9, 0, 9), (19, 4, 7)):
            d.ellipse([cx + ox - r, 14 + oy - r, cx + ox + r, 14 + oy + r], fill=WHITE, outline=GREY)
        d.rectangle([cx, 15, cx + 19, 24], fill=WHITE)
    if night > .4:
        icon(d, 'moon', 22, 8, f)
        for k, (sx, sy) in enumerate(((52, 10), (66, 26), (150, 12), (186, 30), (46, 34), (170, 8))):
            d.point((sx, sy), fill=YELLOW if (f // 3 + k) % 3 else WHITE)

    shadow(img, 80, 90, 136, 102)
    d = ImageDraw.Draw(img)
    d.polygon([(86, 58), (124, 58), (120, 96), (90, 96)], fill=WHITE, outline=INK)     # chậu in 3D
    for y in range(63, 94, 3):
        d.line([88 + (y - 58) // 10, y, 122 - (y - 58) // 10, y], fill=LIGHT)
    box(d, 84, 54, 42, 7, PALE, 2)
    soil = tuple(round(a + (b - a) * dry) for a, b in zip((109, 74, 62), (196, 162, 120)))
    d.rectangle([87, 55, 122, 57], fill=soil)
    if dry > .6:
        for x in (93, 104, 115):
            d.line([x, 55, x + 2, 57], fill=INK)
    box(d, 92, 68, 24, 20, DARK, 2)
    face(d, mood, f)

    shade = [tuple(round(a + (b - a) * max(dry, gas * .6)) for a, b in zip(base, sick))
             for base, sick in ((LEAF, (176, 160, 84)), (LEAF2, (148, 132, 70)))]
    sag = dry * 1.2 + gas * .4
    sway = breeze * (6 + 3 * math.sin(t * 7)) + .8 * math.sin(t * 2)
    top = (104 + sway, 30 + 7 * dry)
    for pts in (((105, 55), (105, 41), top), ((105, 48), (95 + sway * .5, 41), (90 + sway * .7, 37 + 6 * sag)),
                ((105, 45), (115 + sway * .5, 39), (121 + sway * .7, 35 + 6 * sag))):
        d.line(pts, fill=INK, width=4)
        d.line(pts, fill=LEAF3, width=2)
    flutter = breeze * math.sin(t * 17) * .35
    tx, ty = top
    for x, y, dx, dy in ((tx, ty + 2, breeze * .9, -1 + sag * 1.6), (tx - 1, ty + 5, -1, -.5 + sag + flutter), (tx, ty + 6, 1, -.6 + sag - flutter),
                         (90 + sway * .7, 37 + 6 * sag, -1 + breeze, -.4 + sag + flutter), (92 + sway * .6, 39 + 5 * sag, -.6 + breeze, .8),
                         (120 + sway * .7, 35 + 6 * sag, 1, -.3 + sag - flutter), (118 + sway * .6, 37 + 5 * sag, .5 + breeze, .9),
                         (102, 47, -1, .1 + sag * .6 - flutter), (108, 46, 1, .2 + sag * .6 + flutter)):
        leaf(d, x, y, dx, dy, shade)
    for k, (x, y) in enumerate(((93, 46), (114, 49), (109, 36))):                      # quả
        x += sway * .6
        y += 6 * sag
        d.line([x + 2, y - 3, x + 2, y], fill=INK)
        d.ellipse([x, y, x + 5, y + 6], fill=ORANGE, outline=INK)
        d.point((x + 2, y + 2), fill=WHITE)
    if breeze > .5:
        lx, ly = 116 + (t - 4.6) * 34, 40 + 9 * math.sin(t * 5) + (t - 4.6) * 6
        if lx < W:
            leaf(d, lx, ly, math.cos(t * 9), math.sin(t * 9), shade)

    box(d, 88, 46, 4, 12, BLUE)                                                        # cảm biến ẩm đất
    d.line([(90, 46), (82, 44), (80, 52), (84, 60)], fill=INK)
    box(d, 124, 50, 9, 9, DARK)                                                        # cảm biến khí
    d.ellipse([126, 52, 130, 56], fill=RED if gas > .3 and f % 4 < 2 else LIGHT)
    wind(d, W, t, breeze, (30, 48, 70, 86))

    for k in range(9):                                                                 # khí độc bay tới rồi bị quạt đẩy đi
        if gas <= 0:
            break
        u = (t * .33 + k / 9) % 1
        x = 206 - u * 66 + fan * u * 40
        y = 62 + 20 * math.sin(k * 2.3) - 8 * u - fan * u * 26
        blob(img, x, y, 4 + 4 * u + 2 * (k % 3), GAS + (int(165 * gas),))
        if k % 3 == 0:
            d = ImageDraw.Draw(img)
            d.point((x - 2, y - 1), fill=INK)
            d.point((x + 2, y - 1), fill=INK)
    d = ImageDraw.Draw(img)
    if within(t, 10.2, 13):                                                            # quạt hút được bật
        box(d, 58, 68, 20, 22, PALE, 3)
        d.ellipse([60, 70, 75, 85], fill=DARK, outline=INK)
        for k in range(3):
            a = t * 22 * fan + k * TAU / 3
            d.line([68, 78, 68 + 7 * math.cos(a), 78 + 7 * math.sin(a)], fill=LIGHT, width=2)
        d.line([66, 90, 70, 96], fill=INK, width=2)
        wind(d, W, t, fan, (72, 82), 120)

    if within(t, 14.6, 16.6):                                                          # bình tưới
        px = key(t, (14.6, 40), (15.1, 66), (16.1, 66), (16.6, 40))
        box(d, px - 8, 24, 20, 15, BLUE, 3)
        d.arc([px - 14, 26, px - 4, 38], 90, 270, fill=INK)
        d.line([px + 11, 34, px + 24, 26], fill=INK, width=4)
        d.line([px + 11, 34, px + 24, 26], fill=BLUE, width=2)
        if 15.1 <= t < 16.2:
            for k in range(7):
                u = (t * 2.6 + k / 7) % 1
                x, y = px + 25 + u * 9 + (k % 2) * 2, 27 + u * u * 28
                d.line([x, y, x, y + 2], fill=WATER)

    # bong bóng trạng thái và ba cột chỉ số: ánh sáng, không khí, ẩm đất
    kind = ('moon' if 18.2 <= t < 21 else 'gas' if 8.6 <= t < 11.6 else 'check' if 11.6 <= t < 12.6 or 16 <= t < 17.6 else
            'drop' if 13.2 <= t < 16 else 'wind' if 4 <= t < 8 else 'sun')
    bubble(d, 142, 8, kind, f)
    box(d, 168, 8, 30, 30, WHITE, 2)
    values = (max(.08, 1 - night - breeze * .5) if night < 1 else .08, 1 - .85 * gas, max(.12, .85 - .75 * dry))
    for k, (v, c) in enumerate(zip(values, (YELLOW, GREEN if gas < .3 else RED, WATER if dry < .5 else ORANGE))):
        x = 172 + k * 8
        d.rectangle([x, 12, x + 5, 33], fill=LIGHT)
        d.rectangle([x, 33 - round(21 * v), x + 5, 33], fill=c)
    if gas > .5 or dry > .7:                                                           # báo về điện thoại
        box(d, 176, 46, 16, 26, DARK, 3)
        d.rectangle([178, 49, 189, 67], fill=WHITE)
        icon(d, 'alert' if f % 6 < 4 else ('gas' if gas > .5 else 'drop'), 176, 50, f)
        for k in range(1 + (f // 2) % 3):
            d.arc([134 - 4 * k, 40 - 4 * k, 146 + 4 * k, 52 + 4 * k], -55, 15, fill=BLUE)
    if night > 0:
        veil(img, (40, 52, 110, int(80 * night)))
    return img


# ---------- 3. Xe hai bánh tự cân bằng ----------
def angle(t):
    """Góc nghiêng (độ) và vị trí trục bánh, mỗi cú va là một dao động tắt dần."""
    th, x = 1.2 * math.sin(t * 5.3), 96 + 1.5 * math.sin(t * 2.6)
    for hit, amp in ((3.2, 19), (7.2, -19)):
        u = t - hit
        if 0 < u < 3:
            th += amp * math.exp(-1.5 * u) * math.sin(5.2 * u)
            x += amp * 1.5 * math.exp(-1.1 * u) * math.sin(2.6 * u)
    u = t - 11
    if 0 < u < 2:
        th += 7 * math.exp(-2 * u) * math.sin(7 * u)
    th += key(t, (12.4, 0), (13, 9), (14.6, 7), (15.2, -9), (16, 0))                   # chúi tới để đi, ngả lại để phanh
    x += key(t, (12.6, 0), (15.2, 34), (16.2, 34), (18, 0))
    th += key(t, (16.2, 0), (16.7, -7), (17.6, -6), (18, 4), (18.6, 0))
    return th, x


def scene_balance(t):
    W, H = 208, 104
    img = canvas(W, H)
    f = int(t * FPS)
    deg, ax = angle(t)
    th, ax, ay = math.radians(deg), round(ax), 82
    c, s = math.cos(th), math.sin(th)

    def P(u, v, k=0.0):
        return (round(ax + u * c + v * s + 14 * k), round(ay + u * s - v * c - 8 * k))

    d = ImageDraw.Draw(img)
    d.line([8, 100, W - 8, 100], fill=PALE)
    for k in range(9):
        d.line([14 + k * 22, 100, 10 + k * 22, 103], fill=PALE)

    def poly(pts, fill):
        ImageDraw.Draw(img).polygon(pts, fill=fill, outline=INK)

    def block(u0, u1, v0, v1, k0, k1, top, front, side):
        poly([P(u1, v0, k0), P(u1, v0, k1), P(u1, v1, k1), P(u1, v1, k0)], side)
        poly([P(u0, v1, k0), P(u1, v1, k0), P(u1, v1, k1), P(u0, v1, k1)], top)
        poly([P(u0, v0, k0), P(u1, v0, k0), P(u1, v1, k0), P(u0, v1, k0)], front)

    turn = (ax - 96) / 17

    def wheel_at(cx, cy, far):
        d = ImageDraw.Draw(img)
        d.ellipse([cx - 17, cy - 17, cx + 17, cy + 17], fill=DARK if far else (70, 72, 96), outline=INK)
        d.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], fill=MID if far else LIGHT, outline=INK)
        for i in range(3):
            a = turn + i * math.pi / 3
            d.line([cx - 9 * math.cos(a), cy - 9 * math.sin(a), cx + 9 * math.cos(a), cy + 9 * math.sin(a)], fill=DARK if far else PALE, width=2)
        d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=ORANGE2 if far else ORANGE, outline=INK)

    shadow(img, ax - 30, ay + 10, ax + 38, ay + 22)
    wheel_at(ax + 14, ay - 8, True)
    block(-9, 9, -5, 7, .15, .85, (233, 190, 90), (222, 170, 66), (178, 130, 48))
    for level, v in enumerate((8, 27, 46)):
        block(-17, 17, v, v + 3, 0, 1, LIGHT, PALE, MID)
        if level == 0:
            block(-12, 12, v + 3, v + 13, .2, .8, (120, 160, 214), (84, 124, 184), (58, 88, 138))
        if level == 1:
            block(-9, 3, v + 3, v + 6, .25, .75, LEAF, LEAF2, LEAF3)
            block(6, 13, v + 3, v + 9, .3, .7, DARK, INK, INK)
        if level < 2:
            d = ImageDraw.Draw(img)
            for k in (1, 0):
                for u in (-14, 14):
                    d.line([P(u, v + 3, k), P(u, v + 19, k)], fill=INK, width=4)
                    d.line([P(u, v + 3, k), P(u, v + 19, k)], fill=PALE, width=2)
    block(-14, 14, 49, 52, .12, .88, (60, 66, 92), DARK, INK)
    block(-11, 1, 52, 55, .25, .75, LIGHT, PALE, MID)
    d = ImageDraw.Draw(img)
    lamp = P(9, 53, .5)
    d.rectangle([lamp[0] - 1, lamp[1] - 1, lamp[0] + 1, lamp[1]], fill=RED if abs(deg) > 6 else BLUE if f % 8 < 4 else SKY)

    # tải đặt lên nóc rồi nhấc đi
    if 9.6 <= t < 18.8:
        drop = key(t, (9.6, -52), (11, 0), (17.6, 0), (18.8, -52))
        if drop > -1:
            block(-8, 8, 55, 68, .2, .8, (236, 190, 120), ORANGE, ORANGE2)
            ImageDraw.Draw(img).line([P(0, 56, .2), P(0, 67, .2)], fill=RUST)
        else:
            q = P(0, 61, .5)
            d = ImageDraw.Draw(img)
            box(d, q[0] - 8, q[1] - 7 + drop, 17, 13, ORANGE)
            d.line([q[0], q[1] - 6 + drop, q[0], q[1] + 4 + drop], fill=RUST)
    wheel_at(ax, ay, False)

    d = ImageDraw.Draw(img)
    for hit, side in ((3.2, -1), (7.2, 1)):                                            # quả bóng bay tới rồi nảy ra
        u = t - hit
        if -.9 < u < .9:
            edge = 96 + side * 30
            bx = edge - side * 0 + side * (abs(u) * 110)
            by = 40 - 26 * math.sin(min(1, abs(u) * 1.4) * math.pi / 2) if u > 0 else 40 + u * 10
            d.ellipse([bx - 7, by - 7, bx + 7, by + 7], fill=RED, outline=INK)
            d.arc([bx - 4, by - 4, bx + 4, by + 4], 180, 270, fill=WHITE)
            if u < 0:
                for k in (-3, 3):
                    d.line([bx + side * 10, by + k, bx + side * 18, by + k], fill=GREY)
        if 0 <= u < .25:
            for a in range(0, 360, 60):
                cx, cy = 96 + side * 24, 40
                d.line([cx + 5 * math.cos(math.radians(a)), cy + 5 * math.sin(math.radians(a)),
                        cx + 11 * math.cos(math.radians(a)), cy + 11 * math.sin(math.radians(a))], fill=ORANGE)

    # đồ thị góc nghiêng 3 giây gần nhất
    box(d, 164, 4, 42, 30, WHITE, 2)
    d.line([167, 19, 202, 19], fill=PALE)
    pts = [(202 - i * 1.5, 19 - max(-12, min(12, angle(max(0, t - i * .12))[0] * .65))) for i in range(24)]
    d.line(pts, fill=RED if abs(deg) > 6 else BLUE, width=1)
    d.ellipse([201, pts[0][1] - 1, 203, pts[0][1] + 1], fill=ORANGE)
    return img


# ---------- 4. Xe mecanum dạng module ----------
def scene_mecanum(t):
    W, H = 224, 112
    img = canvas(W, H)
    f = int(t * FPS)
    # ox, oy: vị trí xe; scroll: sàn chạy lùi khi xe tiến
    ox = key(t, (0, 56), (3, 56), (6.6, 56), (8.6, 92), (10, 56))
    oy = key(t, (2.6, 58), (3.6, 50), (4.6, 66), (5.4, 58), (6.4, 58), (6.9, 66), (8.4, 66), (9, 58))
    run = key(t, (0, 0), (.4, 1), (2.4, 1), (2.8, 0))
    scroll = key(t, (0, 0), (2.8, 110)) - key(t, (17.6, 0), (19.6, 110))
    strafe = within(t, 2.8, 5.4) or within(t, 6.4, 6.9) or within(t, 8.4, 9)
    drive = run > .2 or within(t, 6.9, 8.4) or within(t, 8.6, 10) or within(t, 17.6, 19.6)
    back = within(t, 8.6, 10) or within(t, 17.6, 19.6)

    d = ImageDraw.Draw(img)
    for k in range(7):
        x = (k * 37 - scroll) % 256 - 16
        d.line([x, 108, x + 14, 108], fill=PALE, width=2)
    if within(t, 5.2, 9.4):                                                            # vật cản
        x = key(t, (5.2, 240), (6.2, 184), (8.4, 184), (9.4, 240))
        d.polygon([(x, 68), (x - 9, 92), (x + 9, 92)], fill=ORANGE, outline=INK)
        d.line([x - 4, 80, x + 4, 80], fill=WHITE, width=3)
        box(d, x - 12, 92, 25, 4, ORANGE2)
    lift = key(t, (11.9, 0), (12.7, 1))
    bx, by = 148, 90
    if within(t, 10.2, 11.9):
        box(d, key(t, (10.2, 242), (11, bx)) - 7, by - 6, 15, 12, ORANGE)

    shadow(img, ox - 6, oy + 34, ox + 86, oy + 48)
    d = ImageDraw.Draw(img)
    for cx in (ox + 16, ox + 64):
        box(d, cx - 7, oy - 4, 14, 8, DARK, 2)
    box34(d, ox, oy, 80, 13, 16, LIGHT, PALE, MID)
    for x in range(int(ox) + 30, int(ox) + 50, 4):
        d.line([x, oy + 18, x, oy + 22], fill=INK)
    d.rectangle([ox + 54, oy + 18, ox + 56, oy + 20], fill=GREEN if f % 8 < 4 else LIGHT)
    d.rectangle([ox + 60, oy + 18, ox + 62, oy + 20], fill=ORANGE if f % 8 >= 4 else LIGHT)

    # đổi module: lidar nhấc lên, camera hạ xuống, rồi đổi lại
    lidar_up = key(t, (14.2, 0), (15.2, -60), (17.4, -60), (18.4, 0))
    cam_down = key(t, (15.2, -60), (16.1, 0), (16.8, 0), (17.4, -60))
    my = oy + lidar_up
    if lidar_up > -59:
        box34(d, ox + 48, my - 4, 22, 5, 8, PALE, MID, DARK)
        box34(d, ox + 51, my - 11, 16, 5, 6, DARK, INK, INK)
        d.rectangle([ox + 58 + round(math.cos(t * 9) * 5), my - 9, ox + 60 + round(math.cos(t * 9) * 5), my - 8], fill=SKY)
    if cam_down > -59:
        cy = oy + cam_down
        box34(d, ox + 48, cy - 4, 22, 5, 8, PALE, MID, DARK)
        box(d, ox + 55, cy - 18, 12, 15, DARK, 2)
        d.ellipse([ox + 58, cy - 15, ox + 68, cy - 5], fill=INK, outline=LIGHT)
        d.point((ox + 61, cy - 12), fill=SKY)
    if 16.1 <= t < 16.5 or 18.4 <= t < 18.8:                                           # khớp nối sập vào
        for a in range(0, 360, 60):
            r = math.radians(a)
            d.line([ox + 59 + 9 * math.cos(r), oy + 9 * math.sin(r), ox + 59 + 15 * math.cos(r), oy + 15 * math.sin(r)], fill=YELLOW)
    d.line([ox + 74, oy + 2, ox + 74, oy - 18], fill=INK)
    d.ellipse([ox + 72, oy - 21, ox + 76, oy - 17], fill=ORANGE, outline=INK)
    for k in range((f // 3) % 4):
        r = 4 + 4 * k
        d.arc([ox + 78 - r, oy - 19 - r, ox + 78 + r, oy - 19 + r], -45, 45, fill=BLUE)
    if within(t, 5.6, 7):                                                              # lidar quét thấy vật cản
        src = (ox + 59, oy - 8)
        a = -.1 + .55 * math.sin(t * 9)
        d.line([src, (src[0] + 62 * math.cos(a), src[1] + 62 * math.sin(a))], fill=RED)
        d.arc([src[0] - 24, src[1] - 24, src[0] + 24, src[1] + 24], -35, 45, fill=RED)
        if f % 4 < 2:
            icon(d, 'alert', 166, 36, f)

    # tay máy: nghỉ, với ra gắp hộp, đặt lên lưng, trả lại sàn
    base = (ox + 17, oy + 3)
    rest, reach, deck = (ox + 30, oy - 27), (bx - 3, by - 8), (ox + 34, oy - 4)
    wx = key(t, (10.6, rest[0]), (11.8, reach[0]), (11.9, reach[0]), (13.1, deck[0]), (13.5, rest[0]))
    wy = key(t, (10.6, rest[1]), (11.8, reach[1]), (11.9, reach[1]), (12.5, oy - 30), (13.1, deck[1] - 6), (13.5, rest[1]))
    elbow = (round((base[0] + wx) / 2 - 8), round(min(base[1], wy) - 12 - 3 * math.sin(t * 2)))
    box34(d, ox + 8, oy - 1, 19, 4, 7, PALE, MID, DARK)
    limb(d, base, elbow, BLUE)
    limb(d, elbow, (round(wx), round(wy)), PALE)
    holding = 11.9 <= t < 13.1
    gap = 3 if holding else 5
    for side in (-1, 1):
        d.line([(wx + 2, wy + side * 2), (wx + 5, wy + side * gap), (wx + 9, wy + side * gap)], fill=INK, width=2)
    for p in (base, elbow, (round(wx), round(wy))):
        joint(d, p)
    if holding:
        box(d, wx + 2, wy + 3, 15, 12, ORANGE)
    elif 13.1 <= t < 19.6:                                                             # hộp nằm trên lưng xe, tới bến thì gửi đi
        x = key(t, (18.8, ox + 28), (19.6, -20))
        box(d, x, oy - 8, 15, 12, ORANGE)

    for k, cx in enumerate((ox + 14, ox + 66)):
        if strafe:
            phase = (f if k == 0 else -f) % 6                                          # hai bánh quay ngược nhau khi đi ngang
        elif drive:
            phase = (-f if back else f) * 2 % 6
        else:
            phase = 0
        wheel(d, int(cx), int(oy) + 28, phase)

    if strafe:                                                                          # mũi tên hướng đi ngang
        up = key(t, (2.8, 0), (3.6, 1)) if t < 3.6 else 1
        dirn = -1 if within(t, 2.8, 3.6) or within(t, 4.6, 5.4) or within(t, 8.4, 9) else 1
        for k in range(3):
            y = oy + 22 + dirn * (8 + k * 7 + (f % 4)) * up
            d.line([ox - 14, y - dirn * 4, ox - 9, y, ox - 4, y - dirn * 4], fill=BLUE, width=2)
    elif drive:
        for k in range(3):
            x = ox + (86 + k * 8 + f % 4 if not back else -12 - k * 8 - f % 4)
            s = 1 if not back else -1
            d.line([x, oy + 8, x + s * 4, oy + 13, x, oy + 18], fill=BLUE, width=2)
    return img


# ---------- 5. CoreXY và thị giác máy ----------
def block_item(d, x, y):
    box34(d, x - 6, y - 6, 12, 4, 8, (150, 196, 236), (84, 140, 200), (60, 100, 160))


def scene_corexy(t):
    W, H = 256, 128
    img = canvas(W, H)
    f = int(t * FPS)
    O = 32                                                                             # dời máy vào giữa khung
    A, B, L, R = 80, 108, 64, 124                                                      # hai chỗ cấp, hai đế phân loại
    # xe trượt: trứng (A) sang trái, khối (B) sang phải, soát lại, rồi trả về
    cx = key(t, (3, 94), (4, A), (5.6, A), (6.8, L), (7.8, L), (8.8, B), (10.2, B), (11.2, R), (12.2, R), (13.2, L), (14.6, L), (15.6, A),
             (16.6, A), (17.6, R), (18.8, R), (19.8, B), (20.8, B), (21.6, 94))
    down = key(t, (4, 0), (4.6, 1), (5.2, 1), (5.6, 0), (6.8, 0), (7.3, 1), (7.8, 0), (8.8, 0), (9.4, 1), (9.8, 1), (10.2, 0),
               (11.2, 0), (11.7, 1), (12.2, 0), (13.2, 0), (13.7, 1), (14.2, 1), (14.6, 0), (15.6, 0), (16.1, 1), (16.6, 0),
               (17.6, 0), (18.1, 1), (18.6, 1), (18.8, 0), (19.8, 0), (20.3, 1), (20.8, 0))
    egg_held, egg_at = False, A
    if 4.9 <= t < 7.4:
        egg_held = True
    elif 7.4 <= t < 14:
        egg_at = L
    elif 14 <= t < 16.2:
        egg_held = True
    blk_held, blk_at = False, B
    if 9.6 <= t < 11.8:
        blk_held = True
    elif 11.8 <= t < 18.4:
        blk_at = R
    elif 18.4 <= t < 20.4:
        blk_held = True
    if t >= 20.4:
        blk_at = B
    holding = egg_held or blk_held
    gx, gy = cx + O, round(50 + 20 * down)

    shadow(img, 36 + O, 108, 156 + O, 124)
    d = ImageDraw.Draw(img)
    post(d, 48 + O, 22, 96, MID)
    post(d, 136 + O, 22, 96, MID)
    box(d, 48 + O, 20, 94, 6, PALE)
    box34(d, 40 + O, 92, 112, 12, 12, LIGHT, PALE, MID)
    for x in (46, 140):
        d.rectangle([x + O, 107, x + O + 5, 110], fill=DARK)
    for x, c in ((L, (ORANGE, ORANGE2, RUST)), (R, ((150, 196, 236), (84, 140, 200), (60, 100, 160)))):
        box34(d, x + O - 10, 92, 20, 4, 4, *c)
    scan = within(t, 1, 3.2) or within(t, 12.3, 13.1)
    if scan:                                                                           # camera quét: nón sáng và vạch quét
        u = (t - 1) / 2.2 if t < 4 else (t - 12.3) / .8
        sx = 56 + O + 80 * (u if u < 1 else 1)
        layer = Image.new('RGBA', img.size)
        ImageDraw.Draw(layer).polygon([(96 + O, 22), (sx - 8, 92), (sx + 8, 92)], fill=(120, 200, 140, 90))
        img.alpha_composite(layer)
        d = ImageDraw.Draw(img)
        d.line([sx, 76, sx, 94], fill=GREEN, width=2)
    if not egg_held:
        egg(d, egg_at + O, 88)
    if not blk_held:
        block_item(d, blk_at + O, 90)
    if within(t, 1.8, 4.6) or within(t, 1.8, 9.2):                                     # khung nhận dạng quanh vật chưa gắp
        for shown, x, c, since in ((not egg_held and t < 5, A, ORANGE, 1.8), (not blk_held and t < 9.4, B, WATER, 2.6)):
            if shown and t >= since:
                x += O
                for sx in (-1, 1):
                    for sy in (-1, 1):
                        px, py = x + sx * 10, 85 + sy * 11
                        d.line([px, py, px - sx * 4, py], fill=c)
                        d.line([px, py, px, py - sy * 4], fill=c)

    d.line([43 + O, 30, 51 + O, 22], fill=INK, width=4)
    d.line([147 + O, 30, 139 + O, 22], fill=INK, width=4)
    box(d, 42 + O, 30, 108, 7, PALE)
    d.line([46 + O, 32, 145 + O, 32], fill=DARK)
    for x in range(44 + O + int(cx) % 4, 148 + O, 4):
        d.point((x, 34), fill=INK)
    box(d, gx - 8, 27, 17, 13, BLUE, 2)
    d.rectangle([gx - 5, 30, gx + 5, 31], fill=SKY)
    d.rectangle([gx - 2, 40, gx + 2, gy - 1], fill=PALE, outline=INK)
    for y in range(42, gy - 1, 3):
        d.line([gx - 1, y + 1, gx + 1, y], fill=DARK)
    if egg_held:
        egg(d, gx, gy + 18)
    if blk_held:
        block_item(d, gx, gy + 20)
    box(d, gx - 11, gy, 23, 8, DARK, 2)
    d.rectangle([gx - 8, gy + 2, gx - 6, gy + 3], fill=LEAF if holding else LIGHT)
    gap = 5 if egg_held else 6 if blk_held else 10
    for s in (-1, 1):
        x = gx + s * (gap + 2)
        box(d, x - 2, gy + 7, 5, 16, LIGHT)
        d.rectangle([x - s * 2 - (1 if s > 0 else 0), gy + 12, x - s * 2 + (1 if s < 0 else 0), gy + 19], fill=ORANGE)

    post(d, 36 + O, 30, 106, PALE)
    post(d, 150 + O, 30, 106, PALE)
    for x, s in ((36 + O, 1), (150 + O, -1)):
        d.polygon([(x + 3, 36), (x + 3, 44), (x + 3 + s * 7, 36)], fill=ORANGE, outline=INK)
    box(d, 86 + O, 11, 20, 11, DARK, 2)
    d.ellipse([92 + O, 13, 99 + O, 20], fill=INK)
    d.point((94 + O, 15), fill=GREEN if scan else SKY)
    d.rectangle([102 + O, 14, 103 + O, 15], fill=RED if scan and f % 4 < 2 else LIGHT)

    if holding:                                                                        # lực kẹp đo từ đệm xúc giác
        box(d, 216, 46, 28, 36, WHITE, 2)
        force = .35 if egg_held else .8
        for k in range(3):
            v = max(.1, force + .08 * math.sin(t * 9 + k * 2))
            d.rectangle([221 + k * 7, 76 - round(24 * v), 225 + k * 7, 76], fill=GREEN if v < .6 else ORANGE)
        d.line([219, 62, 241, 62], fill=PALE)
    if within(t, 1.8, 3.6):
        bubble(d, 218, 10, 'eye', f)
    elif within(t, 12.6, 14.2):
        bubble(d, 218, 10, 'check', f)
    return img


# ---------- 6. AI quản lý nhà máy ----------
def machine(d, x, y, f, lamp, working):
    for k, c in enumerate((RED, YELLOW, GREEN)):
        d.rectangle([x + 30, y - 12 + k * 4, x + 34, y - 9 + k * 4], fill=c if k == lamp else DARK, outline=INK)
    box34(d, x, y, 40, 7, 39, LIGHT, WHITE, BLUE)
    d.rectangle([x + 1, y + 37, x + 38, y + 44], fill=BLUE, outline=INK)
    d.rectangle([x + 6, y + 40, x + 18, y + 41], fill=NAVY)
    box(d, x + 3, y + 11, 24, 23, DARK)
    d.rectangle([x + 5, y + 13, x + 24, y + 31], fill=(38, 76, 58) if lamp else (96, 44, 40))
    d.line([x + 7, y + 15, x + 12, y + 20], fill=(90, 140, 112))
    tx = x + 14 + (round(math.sin(f * .7 + x) * 5) if working else 0)
    d.rectangle([tx - 3, y + 13, tx + 2, y + 19], fill=PALE, outline=INK)
    d.line([tx, y + 20, tx, y + 24], fill=LIGHT)
    box(d, x + 8, y + 25, 13, 6, ORANGE)
    if working:
        for k in range(3):
            d.point((tx - 4 + ((f * 3 + k * 5) % 9), y + 22 + ((f + k * 2) % 3)), fill=YELLOW)
    box(d, x + 29, y + 11, 9, 23, PALE)
    d.rectangle([x + 31, y + 13, x + 35, y + 19], fill=SKY)


def scene_factory(t):
    W, H = 256, 128
    img = canvas(W, H)
    f = int(t * FPS)
    hot = within(t, 4.6, 11.6)
    lamp2 = 2 if t < 4.6 else 1 if t < 7.2 else 0 if t < 11.6 else 2
    stopped = within(t, 7.2, 13)
    xs = (8, 58, 108)
    d = ImageDraw.Draw(img)
    for x in xs:
        d.line([(x + 20, 70), (x + 20, 56), (78, 56), (78, 52)], fill=INK)
    d.line([78, 40, 78, 32], fill=INK)
    for cx, cy, r in ((64, 24, 9), (78, 18, 13), (93, 24, 9)):
        d.ellipse([cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1], fill=INK)
    d.rectangle([56, 22, 102, 33], fill=INK)
    for cx, cy, r in ((64, 24, 9), (78, 18, 13), (93, 24, 9)):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=WHITE)
    d.rectangle([60, 24, 97, 32], fill=WHITE)
    alarm = within(t, 5.6, 11.6)
    box(d, 71, 15, 15, 15, RED if alarm and f % 6 < 3 else NAVY, 2)
    r = 6 if f % 8 < 4 else 4
    d.polygon([(78, 22 - r), (80, 20), (78 + r, 22), (80, 24), (78, 22 + r), (76, 24), (78 - r, 22), (76, 20)], fill=ORANGE)
    box34(d, 64, 38, 28, 5, 9, LIGHT, PALE, MID)
    for k in range(3):
        d.rectangle([69 + k * 6, 46, 71 + k * 6, 48], fill=(120, 230, 110) if (f + k * 3) % 8 < 5 else DARK)

    def packet(path, u, colour):
        lengths = [math.dist(a, b) for a, b in zip(path, path[1:])]
        at = u * sum(lengths)
        for (p, q), n in zip(zip(path, path[1:]), lengths):
            if at <= n:
                x, y = p[0] + (q[0] - p[0]) * at / n, p[1] + (q[1] - p[1]) * at / n
                d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=colour, outline=INK)
                return
            at -= n

    for i, x in enumerate(xs):
        path = [(x + 20, 70), (x + 20, 56), (78, 56), (78, 52)]
        if not (i == 1 and stopped):
            packet(path, (t * .8 + i / 3) % 1, RED if i == 1 and hot else ORANGE)
        if i == 1 and within(t, 9, 11):                                                # lệnh bảo trì đi ngược về máy
            packet(path[::-1], (t * 1.2) % 1, GREEN)
    packet([(78, 40), (78, 32)], (t * 1.6) % 1, RED if alarm else SKY)

    # phôi ra từ máy chạy trên băng tải
    box(d, 4, 116, 152, 8, PALE, 2)
    for x in range(8, 154, 8):
        d.line([x + int(t * 24) % 8 - 4, 118, x + int(t * 24) % 8 - 4, 121], fill=MID)
    made = t * 26
    for k in range(int(made // 26) + 6):
        born = k - 5
        px = 12 + (t - born) * 24 + 8
        if not (hot or stopped) or px > 90 or px < 50:
            if 10 < px < 152:
                d.ellipse([px - 3, 110, px + 3, 116], fill=LIGHT, outline=INK)
                d.point((px, 113), fill=INK)
    for i, x in enumerate(xs):
        shake = (f % 2) * 2 - 1 if i == 1 and within(t, 4.6, 7.2) else 0
        shadow(img, x - 3, 106, x + 45, 118)
        d = ImageDraw.Draw(img)
        machine(d, x + shake, 68, f, lamp2 if i == 1 else 2, not (i == 1 and stopped))
    if hot:
        for k in range(3):                                                             # khói nóng
            u = (t * .9 + k / 3) % 1
            blob(img, 74 + 8 * math.sin(k * 2 + t * 3), 66 - u * 14, 3 + 3 * u, (150, 150, 160, int(150 * (1 - u))))
        d = ImageDraw.Draw(img)
    if within(t, 4.8, 7.6):
        bubble(d, 90, 40, 'temp', f)
    elif within(t, 7.6, 9):
        bubble(d, 90, 40, 'alert', f)
    elif within(t, 9, 11.8):
        bubble(d, 90, 40, 'wrench', f)
        wob = round(3 * math.sin(t * 10))
        icon(d, 'wrench', 70 + wob, 84, f)
    elif within(t, 11.8, 13.4):
        bubble(d, 90, 40, 'check', f)

    # bảng theo dõi: ba thanh A, P, Q và đường OEE
    box(d, 164, 14, 86, 104, WHITE, 3)
    d.rectangle([168, 18, 245, 24], fill=NAVY)
    d.rectangle([170, 20, 196, 22], fill=LIGHT)
    levels = (key(t, (5.4, .92), (8, .55), (11.6, .55), (14, .92)),
              key(t, (4.8, .9), (7.2, .68), (11.6, .68), (13.6, .9)),
              key(t, (4.8, .96), (7, .8), (11.6, .8), (13, .96)))
    for k, (v, c) in enumerate(zip(levels, (GREEN, BLUE, WATER))):
        y = 30 + k * 11
        d.rectangle([170, y, 242, y + 6], fill=LIGHT)
        d.rectangle([170, y, 170 + round(72 * v), y + 6], fill=c if v > .75 else ORANGE if v > .6 else RED, outline=INK)

    def oee(u):
        return key(u, (5, .8), (8, .32), (11.6, .3), (14.4, .8))

    d.line([170, 108, 242, 108], fill=PALE)
    for y in (88, 68):
        for x in range(170, 243, 4):
            d.point((x, y), fill=PALE)
    pts = [(242 - i * 3, 108 - 50 * (oee(t - i * .28) + .02 * math.sin((t - i * .28) * 5))) for i in range(25)]
    d.line(pts, fill=GREEN if oee(t) > .65 else RED, width=2)
    d.ellipse([240, pts[0][1] - 2, 244, pts[0][1] + 2], fill=ORANGE, outline=INK)
    if alarm and f % 6 < 3:
        icon(d, 'alert', 228, 16, f)
    return img


# ---------- 7. Hexapod Mochi ----------
# Kích thước thật (mm) của bản Mochi: vị trí gốc sáu chân và ba khâu coxa, femur, tibia.
HEXA_LEGS = ((40.9, 70.84, 60), (81.8, 0, 0), (40.9, -70.84, -60), (-40.9, 70.84, 120), (-81.8, 0, 180), (-40.9, -70.84, -120))
COXA, FEMUR, TIBIA = 36.0, 43.6, 85.2
REACH, STEP = 100, .8                                              # tầm đặt chân tính từ gốc chân (mm), chu kỳ bước (s)
MINT, MINT2, PINK, PINK2, CREAM, CREAM2, CYAN = (158, 220, 178), (112, 180, 138), (214, 84, 132), (158, 52, 98), (232, 226, 214), (196, 188, 178), (92, 176, 214)


def hexa_pose(t):
    """Vị trí ngang (mm), góc quay thân (rad) và độ cao gốc chân (mm)."""
    x = key(t, (4.4, -100), (8.4, 100), (16.2, 100), (20.2, -100))
    yaw = math.radians(key(t, (2.7, 0), (4.3, 58), (8.6, 58), (10.2, 0)))
    z = key(t, (1.2, 22), (2.5, 66), (20.5, 66), (21.6, 22))
    return x, yaw, z


def hexa_turn(u, v, yaw):
    """Hệ thân (u sang phải robot, v về phía trước) sang hệ sàn (x sang phải ảnh, y về phía người xem)."""
    return -u * math.cos(yaw) + v * math.sin(yaw), u * math.sin(yaw) + v * math.cos(yaw)


def hexa_hold(leg, t):
    u, v, a = HEXA_LEGS[leg]
    x, yaw, _ = hexa_pose(t)
    fx, fy = hexa_turn(u + REACH * math.cos(math.radians(a)), v + REACH * math.sin(math.radians(a)), yaw)
    return x + fx, fy


def hexa_foot(leg, t):
    """Dáng đi ba chân: hai nhóm (0, 2, 4) và (1, 3, 5) thay nhau nhấc, nhóm còn lại đứng yên trên sàn."""
    s = t - leg % 2 * STEP / 2
    n = math.floor(s / STEP)
    u = (s - n * STEP) / (STEP / 2)
    start = n * STEP + leg % 2 * STEP / 2
    b = hexa_hold(leg, start + STEP * .75)
    if u >= 1:
        return *b, 0
    a = hexa_hold(leg, start - STEP * .25)
    move = math.hypot(b[0] - a[0], b[1] - a[1])
    e = ease(u)
    lift = min(1, move / 12) * 30 * math.sin(math.pi * u)
    return a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, lift


def scene_hexapod(t):
    W, H = 260, 130
    img = canvas(W, H)
    f = int(t * FPS)
    k = .42
    P = lambda x, y, z: (round(W / 2 + x * k), round(90 + y * k * .46 - z * k * .9))
    x0, yaw, z0 = hexa_pose(t)
    dance = key(t, (13.2, 0), (13.9, 1), (15.4, 1), (16, 0))
    lean = (.17 * dance * math.cos(t * 4.2), .17 * dance * math.sin(t * 4.2))           # nghiêng thân, bàn chân đứng yên
    z0 += .8 * math.sin(t * 2) if z0 > 60 else 0

    def body(u, v, z):
        x, y = hexa_turn(u, v, yaw)
        return x0 + x + z * lean[0], y + z * lean[1], z0 + z - x * lean[0] - y * lean[1]

    q = P(x0, 0, 0)
    shadow(img, q[0] - 46, q[1] - 14, q[0] + 46, q[1] + 18)

    legs = []
    for i, (u, v, _) in enumerate(HEXA_LEGS):
        hip, foot = body(u, v, 0), hexa_foot(i, t)
        wave = key(t, (10.4, 0), (11, 1), (12.6, 1), (13.2, 0)) if i == 0 else 0
        if wave:                                                    # chân trước giơ lên vẫy
            up = (hip[0] - 70 + 24 * math.sin(t * 9), hip[1] + 62, hip[2] + 95)
            foot = tuple(p + (q - p) * wave for p, q in zip(foot, up))
        dx, dy = foot[0] - hip[0], foot[1] - hip[1]
        r = math.hypot(dx, dy)
        dx, dy = dx / r, dy / r
        h, dz = r - COXA, foot[2] - hip[2]
        far = min(math.hypot(h, dz), FEMUR + TIBIA - .5)
        up = math.atan2(dz, h) + math.acos(max(-1, min(1, (FEMUR ** 2 + far ** 2 - TIBIA ** 2) / (2 * FEMUR * far))))
        j1 = (hip[0] + dx * COXA, hip[1] + dy * COXA, hip[2])
        out = COXA + FEMUR * math.cos(up)
        j2 = (hip[0] + dx * out, hip[1] + dy * out, hip[2] + FEMUR * math.sin(up))
        legs.append((hip[1], i, P(*hip), P(*j1), P(*j2), P(*foot)))
    legs.sort()

    def draw_leg(leg):
        _, i, hip, j1, j2, foot = leg
        d = ImageDraw.Draw(img)
        d.line([hip, j1], fill=INK, width=9)
        d.line([hip, j1], fill=DARK, width=5)
        light, dark = (PINK, PINK2) if i in (0, 3) else (DARK, INK)
        vx, vy = foot[0] - j2[0], foot[1] - j2[1]
        n = max(1, math.hypot(vx, vy))
        nx, ny = -vy / n, vx / n
        shin = [(j2[0] + nx * 5, j2[1] + ny * 5), (j2[0] - nx * 5, j2[1] - ny * 5), (j2[0] - nx * 4 + vx * .6, j2[1] - ny * 4 + vy * .6),
                (foot[0] - nx, foot[1] - ny), (foot[0] + nx, foot[1] + ny), (j2[0] + nx * 4 + vx * .6, j2[1] + ny * 4 + vy * .6)]
        d.polygon(shin, fill=light, outline=INK)
        d.line([(j2[0] + vx * .25, j2[1] + vy * .25), (j2[0] + vx * .6, j2[1] + vy * .6)], fill=dark, width=2)
        d.ellipse([foot[0] - 2, foot[1] - 2, foot[0] + 2, foot[1] + 1], fill=INK)
        d.line([j1, j2], fill=INK, width=11)
        for p in (j1, j2):
            d.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill=INK)
        d.line([j1, j2], fill=MINT2, width=9)
        for p in (j1, j2):
            d.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], fill=MINT2)
        d.line([(j1[0], j1[1] - 2), (j2[0], j2[1] - 2)], fill=MINT, width=5)
        for p in (j1, j2):
            d.ellipse([p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1], fill=INK)

    for leg in legs:
        if leg[0] < 0:
            draw_leg(leg)

    def disc(z, r, colour, grow=0):
        p = P(*body(0, 0, z))
        rx, ry = r * k + grow, r * k * .46 + grow
        ImageDraw.Draw(img).ellipse([p[0] - rx, p[1] - ry, p[0] + rx, p[1] + ry], fill=colour)

    dome = [(z, 80 * (1 - ((z - 12) / 62) ** 2.6) ** .5) for z in range(12, 73, 2)]
    for z in range(-14, 8, 2):
        disc(z, 80, INK, 1)
    for z in range(-12, 6, 2):
        disc(z, 80, DARK)
    for z, r in [(8, 86), (12, 86)] + dome:
        disc(z, r, INK, 1)
    disc(8, 86, CREAM2)
    disc(12, 86, CREAM)
    for z, r in dome:
        disc(z, r, CREAM2 if z < 24 else CREAM if z < 58 else WHITE)
    d = ImageDraw.Draw(img)
    for a in range(0, 360, 60):                                    # sáu lỗ thoáng trên nóc
        p = P(*body(12 * math.cos(math.radians(a)), 14 * math.sin(math.radians(a)), 74))
        d.point(p, fill=INK)

    # mắt kính ở mặt trước
    e = P(*body(0, 80, 30))
    w = max(3, round(9 * math.cos(yaw) ** .7))
    d.ellipse([e[0] - w - 2, e[1] - 11, e[0] + w + 2, e[1] + 11], fill=CYAN, outline=INK)
    d.ellipse([e[0] - w + 1, e[1] - 8, e[0] + w - 1, e[1] + 8], fill=WHITE, outline=INK)
    asleep = t < .9 or t > 21.5
    look = round(key(t, (4.2, 0), (4.6, 2), (8.4, 2), (8.8, 0), (16, 0), (16.4, -3), (20, -3), (20.4, 0)))
    lid = 0 if not asleep and f % 34 > 1 else 1
    for yy in range(-7, 8):
        half = round((w - 2) * math.sqrt(max(0, 1 - (yy / 8) ** 2)))
        if lid or yy > 3:
            d.line([e[0] - half, e[1] + yy, e[0] + half, e[1] + yy], fill=YELLOW)
    if lid:
        d.line([e[0] - w + 2, e[1] + 1, e[0] + w - 2, e[1] + 1], fill=INK)
    else:
        pw = 3 if w > 6 else 1
        d.ellipse([e[0] - pw + look, e[1] - 4, e[0] + pw + look, e[1] + 3], fill=INK)
        d.point((e[0] - 1 + look, e[1] - 2), fill=WHITE)

    for leg in legs:
        if leg[0] >= 0:
            draw_leg(leg)

    d = ImageDraw.Draw(img)
    if within(t, .2, 1.4) or within(t, 10.8, 12.8):                 # sóng WiFi từ người điều khiển
        q = P(*body(0, 0, 74))
        for n in range(1 + f // 2 % 3):
            r = 5 + n * 5
            d.arc([q[0] - r, q[1] - 8 - r, q[0] + r, q[1] - 8 + r], 225, 315, fill=BLUE, width=2)
        d.ellipse([q[0] - 1, q[1] - 10, q[0] + 1, q[1] - 8], fill=BLUE)
    return img


# ---------- 8. Camera giá rẻ và AI phân loại, chấm điểm ----------
STEP = 2.2                                                                             # mỗi nhịp băng tải: 1 giây chạy, 1,2 giây dừng để soi
ITEMS = [('fruit', 1), ('fruit', 0), ('fruit', 1), ('fruit', 1), ('exam', (1, 1, 1, 1, 1)), ('exam', (1, 0, 1, 1, 0)), ('exam', (1, 1, 0, 1, 1)),
         ('bottle', 1), ('bottle', 0), ('bottle', 1)]
ROT = (122, 74, 48)


def goods(d, kind, ok, x, y, s=1):
    """Vật trên băng tải, đáy giữa tại (x, y); s là độ phóng trong khung camera."""
    P = lambda a, b: (round(x + a * s), round(y + b * s))
    if kind == 'fruit':
        d.ellipse([*P(-6, -12), *P(6, 0)], fill=ORANGE if ok else ORANGE2, outline=INK)
        d.line([P(-3, -9), P(-1, -10)], fill=YELLOW if ok else ORANGE, width=max(1, round(s)))
        d.line([P(0, -12), P(0, -14)], fill=INK)
        d.polygon([P(0, -13), P(3, -16), P(6, -14), P(3, -12)], fill=LEAF if ok else GAS, outline=INK)
        if not ok:
            d.ellipse([*P(0, -7), *P(4, -3)], fill=ROT)
            d.ellipse([*P(-4, -5), *P(-2, -3)], fill=ROT)
            d.point(P(2, -5), fill=INK)
    elif kind == 'bottle':
        d.rectangle([*P(-2, -18), *P(2, -14)], fill=WHITE, outline=INK)
        d.rectangle([*P(-5, -14), *P(5, 0)], fill=WHITE, outline=INK)
        top = P(0, -12 if ok else -4)[1]
        d.rectangle([P(-5, 0)[0] + 1, top, P(5, 0)[0] - 1, P(0, 0)[1] - 1], fill=WATER)
        d.line([P(-3, 0)[0], top + 1, P(-3, 0)[0], P(0, 0)[1] - 2], fill=SKY)
        if ok:
            d.rectangle([*P(-3, -21), *P(3, -18)], fill=GREEN, outline=INK)
    else:                                                                              # tờ bài thi nằm trên băng
        d.polygon([(x - 11, y - 1), (x - 7, y - 7), (x + 11, y - 7), (x + 7, y - 1)], fill=WHITE, outline=INK)
        d.line([x - 4, y - 5, x + 5, y - 5], fill=GREY)
        d.line([x - 6, y - 3, x + 3, y - 3], fill=PALE)


def mark(d, x, y, ok):
    """Dấu đạt hoặc loại 5 x 5."""
    if ok:
        d.line([x, y + 2, x + 1, y + 4, x + 5, y], fill=BLUE, width=1)
        d.line([x, y + 3, x + 1, y + 5, x + 5, y + 1], fill=BLUE, width=1)
    else:
        for a in (0, 1):
            d.line([x + a, y, x + 4 + a, y + 4], fill=RED)
            d.line([x + a, y + 4, x + 4 + a, y], fill=RED)


def sheet_view(d, x, y, marks, seen, k):
    """Tờ bài trong khung camera: năm câu, mỗi câu bốn ô tròn."""
    d.rectangle([x, y, x + 32, y + 33], fill=WHITE, outline=INK)
    d.line([x + 4, y + 3, x + 18, y + 3], fill=GREY)
    for r in range(5):
        yy = y + 7 + r * 5
        d.point((x + 3, yy + 1), fill=INK)
        for c in range(4):
            on = c == (r * 3 + k) % 4
            d.rectangle([x + 6 + c * 5, yy, x + 8 + c * 5, yy + 2], fill=INK if on else WHITE, outline=INK if on else GREY)
        if r < seen:
            d.rectangle([x + 26, yy, x + 29, yy + 2], fill=BLUE if marks[r] else RED)


def hold(img, area, draw):
    """Vẽ vật trong một vùng cắt, để vật khuất sau miệng thùng."""
    layer = Image.new('RGBA', img.size)
    draw(ImageDraw.Draw(layer))
    img.alpha_composite(layer.crop(area), (area[0], area[1]))


def bin_box(d, x, y, w, h, colour, ok):
    d.polygon([(x, y), (x + w, y), (x + w - 2, y + h), (x + 2, y + h)], fill=colour, outline=INK)
    d.rectangle([x - 1, y - 2, x + w + 1, y + 1], fill=WHITE, outline=INK)
    d.rectangle([x + w // 2 - 4, y + 4, x + w // 2 + 5, y + 11], fill=WHITE)
    mark(d, x + w // 2 - 2, y + 5, ok)


def scene_vision(t):
    W, H = 208, 104
    img = canvas(W, H)
    f = int(t * FPS)
    n = int(t / STEP + 1e-6)
    u = max(0, t - n * STEP)
    s = ease(min(1, u / 1.0))
    look = max(0, u - 1.0)                                                             # số giây đã dừng dưới camera
    count = len(ITEMS)
    kind, ok = ITEMS[n % count]
    BELT, CAM, GATE = 74, 70, 110
    at = lambda i: CAM + 40 * (n - i + s - 1)
    fine = lambda i: ITEMS[i % count][0] == 'exam' or bool(ITEMS[i % count][1])

    shadow(img, 8, 90, 128, 101)
    d = ImageDraw.Draw(img)
    # cần đỡ camera và cơ cấu gạt, đứng sau băng tải
    post(d, 88, 14, 72, PALE)
    limb(d, (90, 14), (72, 12), PALE)
    box(d, GATE - 7, 54, 15, 13, MID)
    d.rectangle([GATE - 5, 56, GATE + 5, 58], fill=PALE)
    d.point((GATE + 5, 64), fill=GREEN if f % 6 < 3 else DARK)

    # băng tải
    for x in (22, 64, 106):
        d.rectangle([x, 84, x + 4, 97], fill=GREY, outline=INK)
    d.rectangle([11, 70, 121, 80], fill=DARK, outline=INK)                             # mặt băng nhìn chếch
    run = round(40 * (n + s)) % 10
    for x in range(12 + run, 121, 10):
        d.line([x, 71, x - 3, 79], fill=MID)
    box(d, 8, 79, 118, 8, PALE)
    d.line([10, 80, 123, 80], fill=LIGHT)
    for x in range(16, 122, 13):
        d.rectangle([x, 83, x + 2, 84], fill=GREY)

    # thanh gạt và vùng nhìn của webcam nằm sau vật
    push = 0 if fine(n - 1) or look < .1 else 13 * key(look, (.1, 0), (.4, 1), (.7, 1), (1.0, 0))
    d.rectangle([GATE - 1, 66, GATE + 2, 67 + round(push)], fill=LIGHT, outline=INK)   # thanh gạt
    d.rectangle([GATE - 7, 66 + round(push), GATE + 8, 69 + round(push)], fill=ORANGE, outline=INK)
    if 0 < look < 1.05:
        layer = Image.new('RGBA', img.size)
        ld = ImageDraw.Draw(layer)
        ld.polygon([(CAM - 4, 27), (CAM + 4, 27), (CAM + 17, 78), (CAM - 17, 78)], fill=SKY + (120,))
        img.alpha_composite(layer)
        d = ImageDraw.Draw(img)

    # vật đang chạy: còn trong hộp cấp thì khuất, bị loại thì gạt ra trước, đạt thì rơi vào thùng cuối băng
    for i in range(n + 1, n - 3, -1):
        if i < 0 and t < 0:
            continue
        k, good = ITEMS[i % count]
        x, y = at(i), BELT + 3
        if i == n - 2:
            if not fine(i):
                continue
            q = max(0, (x - 120) / 30)
            x, y = min(x, 120) + 15 * min(1, q * 1.3), y + 46 * q * q
        elif i == n - 1 and not fine(i) and look > .25:
            y += 44 * min(1, (look - .25) / .55) ** 1.6
        if x > 12 and y < 122:
            hold(img, (22 if x < 60 else 0, 0, W, 99), lambda g: goods(g, k, good, round(x), round(y)))
    d = ImageDraw.Draw(img)
    # hộp cấp vật ở đầu băng
    box(d, 3, 48, 22, 39, WHITE)
    d.rectangle([5, 50, 23, 53], fill=BLUE)
    d.rectangle([5, 80, 23, 85], fill=LIGHT)
    d.rectangle([20, 58, 24, 78], fill=INK)
    bin_box(d, GATE - 11, 88, 22, 13, RED, False)
    bin_box(d, 126, 86, 20, 15, GREEN, True)

    # webcam tròn kẹp trên cần, vạch quét chạy khi đang soi
    if 0 < look < 1.05:
        yy = 48 + round(29 * (look * 1.6 % 1))
        w = 4 + (yy - 27) * 13 // 51
        d.line([CAM - w, yy, CAM + w, yy], fill=GREEN)
    box(d, CAM - 6, 7, 13, 5, GREY)
    d.ellipse([CAM - 9, 9, CAM + 9, 27], fill=DARK, outline=INK)
    d.arc([CAM - 7, 11, CAM + 7, 25], 200, 280, fill=GREY)
    d.ellipse([CAM - 5, 15, CAM + 5, 25], fill=PALE, outline=INK)
    d.ellipse([CAM - 3, 17, CAM + 3, 23], fill=WATER, outline=INK)
    d.point((CAM - 1, 19), fill=WHITE)
    d.rectangle([CAM + 5, 12, CAM + 6, 13], fill=RED if look > 0 and f % 4 < 2 else MID)

    # dây từ camera xuống bo mạch AI, có xung khi đang soi
    path = [(CAM + 9, 5), (149, 5), (149, 92), (156, 92)]
    d.line([(CAM, 7), (CAM, 5)] + path[:1] + path[1:], fill=MID)
    if look > 0:
        total = 79 - 9 + 87 + 7
        for k in range(3):
            q = (look * 150 + k * 55) % total
            if q < 70:
                p = (CAM + 9 + q, 5)
            elif q < 157:
                p = (149, 5 + q - 70)
            else:
                p = (149 + q - 157, 92)
            d.rectangle([round(p[0]) - 1, round(p[1]) - 1, round(p[0]) + 1, round(p[1]) + 1], fill=ORANGE)

    # bo mạch AI
    shadow(img, 154, 97, 204, 102)
    d = ImageDraw.Draw(img)
    box(d, 156, 81, 46, 18, BLUE)
    d.line([158, 82, 199, 82], fill=LEAF)
    for x in range(160, 172, 3):
        d.rectangle([x, 95, x + 1, 97], fill=YELLOW)
    box(d, 172, 82, 17, 17, WHITE if look <= 0 else YELLOW)
    think = look > 0
    d.polygon([(180, 84), (182, 88), (186, 90), (182, 92), (180, 96), (178, 92), (174, 90), (178, 88)], fill=ORANGE2 if not think or f % 2 else RED)
    d.rectangle([191, 85, 198, 89], fill=INK)
    d.rectangle([191, 92, 198, 96], fill=PALE, outline=INK)
    d.rectangle([161, 86, 167, 91], fill=DARK, outline=INK)
    d.line([179, 73, 179, 80], fill=MID)

    # màn hình: khung nhìn của camera ở trên, kết quả ở dưới
    box(d, 153, 9, 52, 64, WHITE)
    view = Image.new('RGBA', (46, 38), LIGHT + (255,))
    vd = ImageDraw.Draw(view)
    done = look > .75
    for i in (n - 1, n):
        k, good = ITEMS[i % count]
        cx = round(23 + (at(i) - CAM) * 1.6)
        if -30 < cx < 76:
            if k == 'exam':
                seen = 5 if i < n else min(5, int(look / .16))
                sheet_view(vd, cx - 16, 2, good, seen, i)
            else:
                goods(vd, k, good, cx, 35 if k == 'bottle' else 32, 1.5 if k == 'bottle' else 1.75)
    if .15 < look:
        c = (BLUE if fine(n) else RED) if done or kind == 'exam' else ORANGE
        g = 0 if look > .45 else 3
        x0, y0, x1, y1 = (4 - g, 1, 41 + g, 36) if kind == 'exam' else (9 - g, 1, 36 + g, 36)
        for px, py, sx, sy in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
            for a in (0, 1):
                vd.line([px, py + a * sy, px + 6 * sx, py + a * sy], fill=c)
                vd.line([px + a * sx, py, px + a * sx, py + 6 * sy], fill=c)
    if done and kind != 'exam':
        vd.rectangle([37, 1, 45, 9], fill=WHITE, outline=INK)
        mark(vd, 38 + 1, 3, bool(ok))
    img.alpha_composite(view, (156, 12))
    d = ImageDraw.Draw(img)
    d.rectangle([155, 11, 202, 50], outline=INK)

    if kind == 'exam':                                                                 # điểm của bài: năm ô, đúng xanh, sai đỏ
        seen = min(5, int(look / .16))
        for r in range(5):
            c = LIGHT if r >= seen else BLUE if ok[r] else RED
            d.rectangle([157 + r * 9, 54, 164 + r * 9, 59], fill=c, outline=INK)
        score = sum(ok[:seen]) / 5
        d.rectangle([157, 63, 200, 68], fill=LIGHT, outline=INK)
        if score:
            d.rectangle([158, 64, 158 + round(41 * score), 67], fill=ORANGE)
    else:                                                                              # tỉ lệ đạt và loại của lô đang soi
        lot = [i for i in range(count) if ITEMS[i][0] == kind and (i < n % count or (i == n % count and done))]
        good = sum(bool(ITEMS[i][1]) for i in lot)
        bad = len(lot) - good
        for r, (v, c) in enumerate(((good, BLUE), (bad, RED))):
            mark(d, 157, 52 + r * 7, r == 0)
            for k in range(4 if kind == 'fruit' else 3):
                d.rectangle([165 + k * 9, 53 + r * 7, 171 + k * 9, 56 + r * 7], fill=c if k < v else LIGHT)
        d.rectangle([157, 66, 200, 70], fill=LIGHT, outline=INK)
        if lot:
            cut = 158 + round(41 * good / len(lot))
            d.rectangle([158, 67, 199, 69], fill=RED)
            d.rectangle([158, 67, cut, 69], fill=BLUE)
    return img


# ---------- 9. Micromouse dò đường trong mê cung ----------
MCOL, MROW, MCW, MCH, MX, MY, MWALL = 7, 5, 18, 15, 9, 15, 3                          # số ô, cỡ ô, góc trên trái, độ cao tường
MSTART, MGOAL, MSEED = (0, 4), (3, 2), 2832
MDIR = ((0, -1), (1, 0), (0, 1), (-1, 0))


def maze_walls(seed):
    """Tập cặp ô có tường ở giữa; mê cung sinh ngẫu nhiên rồi mở thêm vài lối để có đường vòng."""
    rnd = random.Random(seed)
    cells = [(c, r) for r in range(MROW) for c in range(MCOL)]
    near = lambda a: [(a[0] + x, a[1] + y) for x, y in MDIR if (a[0] + x, a[1] + y) in cells]
    walls = {frozenset((a, b)) for a in cells for b in near(a)}
    seen, stack = {MSTART}, [MSTART]
    while stack:
        free = [b for b in near(stack[-1]) if b not in seen]
        if not free:
            stack.pop()
            continue
        b = rnd.choice(free)
        walls.discard(frozenset((stack[-1], b)))
        seen.add(b)
        stack.append(b)
    first = frozenset((MSTART, (1, 4)))
    for w in rnd.sample(sorted(walls - {first}, key=lambda w: sorted(w)), 5):
        walls.discard(w)
    return walls | {first}


def flood(walls, target, allowed=None):
    """Số bước từ mỗi ô tới đích, loang ngược từ đích."""
    dist, queue = {target: 0}, [target]
    for a in queue:
        for x, y in MDIR:
            b = (a[0] + x, a[1] + y)
            if 0 <= b[0] < MCOL and 0 <= b[1] < MROW and b not in dist and frozenset((a, b)) not in walls and (allowed is None or b in allowed):
                dist[b] = dist[a] + 1
                queue.append(b)
    return dist


@lru_cache(None)
def mouse_plan(seed):
    """Chạy đúng thuật toán loang (flood fill): chỉ biết tường đã thấy, luôn bước sang ô có số nhỏ nhất."""
    walls = maze_walls(seed)
    known, path, logs, at, head = set(), [MSTART], [], MSTART, (0, -1)
    while True:
        known |= {w for w in walls if at in w}
        logs.append(frozenset(known))
        if at == MGOAL or len(path) > 60:
            break
        dist = flood(known, MGOAL)
        opts = [(dist[b], (x, y) != head, b, (x, y)) for x, y in MDIR
                for b in [(at[0] + x, at[1] + y)] if b in dist and frozenset((at, b)) not in known]
        _, _, at, head = min(opts)
        path.append(at)
    dist = flood(walls, MGOAL, set(path))
    best = [MSTART]
    while best[-1] != MGOAL:
        a = best[-1]
        best.append(next(b for x, y in MDIR for b in [(a[0] + x, a[1] + y)] if dist.get(b, 99) == dist[a] - 1 and frozenset((a, b)) not in walls))
    return walls, path, logs, best


def ride(path, u):
    """Vị trí (cột, hàng), góc và số ô đã qua khi đi được phần u của đường; vào cua bo tròn, ngõ cụt thì quay tại chỗ."""
    legs = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(path, path[1:])]
    ang = [math.atan2(y, x) for x, y in legs]
    back = [i for i in range(1, len(legs)) if legs[i] == (-legs[i - 1][0], -legs[i - 1][1])]
    s, turn = u * (len(legs) + len(back)), 0
    for i in back:
        if s <= i:
            break
        turn = min(1, s - i)
        s -= turn
        if turn < 1:
            return path[i][0], path[i][1], ang[i - 1] + math.pi * ease(turn), i
    s = min(s, len(legs))
    i, R = min(len(legs), int(s + .5)), .42
    if 0 < i < len(legs) and abs(s - i) < R and i not in back:
        q = (s - i + R) / (2 * R)
        (c, r), (ax, ay), (bx, by) = path[i], legs[i - 1], legs[i]
        p, n = (1 - q) ** 2 * R, q * q * R
        diff = (ang[i] - ang[i - 1] + math.pi) % TAU - math.pi
        return c - ax * p + bx * n, r - ay * p + by * n, ang[i - 1] + diff * q, i
    k = min(int(s), len(legs) - 1)
    return path[k][0] + legs[k][0] * (s - k), path[k][1] + legs[k][1] * (s - k), ang[k], i


def mouse_robot(img, x, y, a, beams, happy, f):
    """Xe hai bánh nhìn từ trên hơi chếch, hướng a; beams là tầm nhìn (px) của ba cảm biến trái, trước, phải."""
    co, si = math.cos(a), math.sin(a)
    P = lambda u, v, up=0: (round(x + u * co - v * si), round(y + (u * si + v * co) * .88) - up)
    if beams:
        layer = Image.new('RGBA', img.size)
        ld = ImageDraw.Draw(layer)
        for reach, (u, v), (du, dv) in zip(beams, ((3, -3), (5, 0), (3, 3)), ((0, -1), (1, 0), (0, 1))):
            ld.line([P(u, v), P(u + du * reach, v + dv * reach)], fill=(255, 120, 96, 230), width=1)
        img.alpha_composite(layer)
    d = ImageDraw.Draw(img)
    for side in (-1, 1):                                                               # bánh
        d.polygon([P(-4, side * 4), P(2, side * 4), P(2, side * 6), P(-4, side * 6)], fill=GREY, outline=INK)
        d.point(P(-1 + f % 2, side * 5, 1), fill=WHITE)
    hull = ((-5, -3), (2, -3), (6, -1), (6, 1), (2, 3), (-5, 3))
    d.polygon([P(u, v) for u, v in hull], fill=NAVY, outline=INK)
    d.polygon([P(u, v, 2) for u, v in hull], fill=GREEN, outline=INK)                  # bo mạch cũng là khung xe
    d.polygon([P(-4, -1, 3), P(-1, -1, 3), P(-1, 1, 3), P(-4, 1, 3)], fill=YELLOW if happy and f % 4 < 2 else WHITE)
    d.point(P(2, 0, 3), fill=INK)
    for v in (-1, 1):
        d.point(P(5, v, 2), fill=RED)


def scene_mouse(t):
    W, H = 208, 104
    img = canvas(W, H)
    d = ImageDraw.Draw(img)
    f = int(t * FPS + 1e-6)
    walls, path, logs, best = mouse_plan(MSEED)
    home = best[::-1]
    lead = lambda p: math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0])
    spin = lambda a, b, u: a + ((b - a + math.pi) % TAU - math.pi) * ease(min(1, max(0, u)))

    # kịch bản: dò đường, về vạch xuất phát, chạy nhanh theo đường ngắn nhất, ăn mừng, về chỗ cũ
    step, seeking, fast = len(path) - 1, False, 0
    if t < .9:
        c, r, a, step = *MSTART, lead(best), 0
    elif t < 10.2:
        c, r, a, step = ride(path, (t - .9) / 9.3)
        seeking = True
    elif t < 11.2:
        c, r, a = *MGOAL, spin(ride(path, 1)[2], lead(home), (t - 10.4) / .7)
    elif t < 13.6:
        c, r, a, _ = ride(home, (t - 11.2) / 2.4)
    elif t < 14.6:
        c, r, a = *MSTART, spin(ride(home, 1)[2], lead(best), (t - 13.6) / .6)
    elif t < 16.8:
        fast = (t - 14.6) / 2.2
        c, r, a, _ = ride(best, fast)
    elif t < 19.2:
        fast = 1
        end = ride(best, 1)[2]
        c, r, a = *MGOAL, end + 2 * TAU * ease((t - 16.8) / 1.6) if t < 18.4 else spin(end, lead(home), (t - 18.4) / .7)
    elif t < 21.4:
        c, r, a, _ = ride(home, (t - 19.2) / 2.2)
    else:
        c, r, a = *MSTART, spin(ride(home, 1)[2], lead(best), (t - 21.4) / .5)
    fade = min(1, max(0, (t - 19.4) / 2))                                              # bản đồ xóa dần trước lượt sau
    X, Y = lambda c: MX + c * MCW + MCW // 2 + 1, lambda r: MY + r * MCH + MCH // 2
    BW, BH = MCOL * MCW, MROW * MCH

    # mặt sàn và ô đích
    shadow(img, 4, 86, 141, 101)
    d = ImageDraw.Draw(img)
    box(d, MX - 3, MY - MWALL - 2, BW + 8, BH + MWALL + 11, PALE, 2)
    d.rectangle([MX - 2, MY + BH + 5, MX + BW + 3, MY + BH + 7], fill=GREY)
    d.rectangle([MX, MY, MX + BW + 1, MY + BH], fill=DARK)
    for i in range(MCOL):
        for j in range(MROW):
            if (i + j) % 2:
                d.rectangle([MX + i * MCW + 1, MY + j * MCH + 1, MX + i * MCW + MCW, MY + j * MCH + MCH], fill=(94, 97, 122))
    gx, gy = MX + MGOAL[0] * MCW + 2, MY + MGOAL[1] * MCH + 2
    for i in range(4):
        for j in range(3):
            d.rectangle([gx + i * 4, gy + j * 4, gx + i * 4 + 3, gy + j * 4 + 3], fill=YELLOW if (i + j) % 2 else WHITE)
    sx, sy = MX + 2, MY + 4 * MCH + 2
    d.rectangle([sx, sy, sx + 15, sy + 11], outline=SKY)

    # vệt chạy nhanh
    if fast and t < 21.2:
        pts = [ride(best, fast * k / 60) for k in range(61)]
        pts = [(round(X(p[0])), round(Y(p[1]))) for p in pts[int(60 * min(1, fade * 1.1)):]] if fade == 0 else \
              [(round(X(p[0])), round(Y(p[1]))) for p in pts[:max(0, int(61 * (1 - fade)))]]
        if len(pts) > 1:
            d.line(pts, fill=ORANGE, width=3)
            d.line(pts, fill=YELLOW, width=1)

    # tường và xe vẽ theo hàng, từ xa tới gần
    rx, ry = X(c), Y(r)
    here = (round(c), round(r))
    beams = None
    if seeking or t < .9 and f % 4 < 2:
        beams = []
        for turn in (-math.pi / 2, 0, math.pi / 2):
            dx, dy = round(math.cos(a + turn)), round(math.sin(a + turn))
            side = (here[0] + dx, here[1] + dy)
            shut = not (0 <= side[0] < MCOL and 0 <= side[1] < MROW) or frozenset((here, side)) in walls
            size = MCW if dx else MCH
            off = (here[0] - c) * MCW * dx + (here[1] - r) * MCH * dy
            beams.append(max(1, size / 2 + off - (5 if turn == 0 else 3) - 1) if shut else 13)
    south = lambda i, j: j == 0 or j == MROW or frozenset(((i, j - 1), (i, j))) in walls   # tường nằm trên mép trên của ô (i, j)
    east = lambda i, j: i == 0 or i == MCOL or frozenset(((i - 1, j), (i, j))) in walls    # tường ở mép trái của ô (i, j)
    TOP, CAP = RED, WHITE
    for j in range(MROW + 1):
        y = MY + j * MCH
        for i in range(MCOL):                                                          # tường ngang
            if south(i, j):
                x = MX + i * MCW
                d.rectangle([x, y - MWALL + 1, x + MCW + 1, y + 1], fill=CAP)
                d.line([x, y + 1, x + MCW + 1, y + 1], fill=PALE)
                d.rectangle([x, y - MWALL - 1, x + MCW + 1, y - MWALL], fill=TOP)
        for i in range(MCOL + 1):                                                      # cọc ở góc ô
            x = MX + i * MCW
            d.rectangle([x, y - MWALL + 1, x + 1, y + 1], fill=LIGHT)
            d.rectangle([x, y - MWALL - 1, x + 1, y - MWALL], fill=RUST)
        if j == MROW:
            break
        if j - .5 < r <= j + .5 or (j == 0 and r <= 0):
            mouse_robot(img, rx, ry, a, beams, 16.8 < t < 19.2 or 10.2 < t < 11.2, f)
            d = ImageDraw.Draw(img)
        for i in range(MCOL + 1):                                                      # tường dọc
            if east(i, j):
                x = MX + i * MCW
                d.rectangle([x, y - MWALL + 1, x + 1, y + MCH - MWALL - 2], fill=TOP)
                d.rectangle([x, y + MCH - MWALL - 1, x + 1, y + MCH + 1], fill=CAP)

    # cờ đích và giấy màu
    fx, fy = MX + MGOAL[0] * MCW + 15, MY + MGOAL[1] * MCH + 10
    d.line([fx, fy - 17, fx, fy], fill=INK)
    wave = f // 3 % 2
    d.polygon([(fx + 1, fy - 17), (fx + 10, fy - 15 + wave), (fx + 1, fy - 11)], fill=BLUE, outline=INK)
    if 16.9 < t < 19.4:
        u = (t - 16.9) / 2.5
        for k in range(26):
            ang, v = k * 2.4, 20 + k * 7 % 23
            px = fx - 6 + math.cos(ang) * v * min(1, u * 2.2)
            py = fy - 10 + math.sin(ang) * v * .6 * min(1, u * 2.2) - 14 * math.sin(min(1, u * 1.5) * math.pi) + 22 * u * u
            if py < 98 and (u < .75 or (k + f) % 2):
                d.rectangle([px, py, px + 1, py + 1], fill=(RED, YELLOW, GREEN, WATER, ORANGE)[k % 5])

    # màn hình: bản đồ robot đang nhớ, dưới là thời gian hai lượt chạy
    box(d, 150, 12, 54, 76, WHITE, 2)
    d.rectangle([152, 14, 201, 17], fill=NAVY)
    d.rectangle([154, 15, 154 + 14, 16], fill=PALE)
    d.point((199, 15), fill=GREEN if f % 6 < 3 else WHITE)
    qx, qy, q = 155, 21, 6
    shown = int(len(path) * (1 - fade)) if fade else step + 1
    seen, facts = set(path[:shown]), logs[min(shown, len(logs)) - 1] if shown else ()
    dist = flood(facts, MGOAL)
    far = max(dist.values())
    for i in range(MCOL):
        for j in range(MROW):
            colour = LIGHT
            if (i, j) in seen:
                k = dist.get((i, j), far) / far
                colour = tuple(round(p + (s - p) * k) for p, s in zip((104, 196, 112), (206, 232, 214)))
            if (i, j) == MGOAL:
                colour = YELLOW
            d.rectangle([qx + i * q + 1, qy + j * q + 1, qx + i * q + q - 1, qy + j * q + q - 1], fill=colour)
    d.rectangle([qx, qy, qx + MCOL * q, qy + MROW * q], outline=INK)
    for w in facts:
        (i, j), (m, n) = sorted(w)
        if i == m:
            d.line([qx + i * q, qy + n * q, qx + i * q + q, qy + n * q], fill=INK)
        else:
            d.line([qx + m * q, qy + j * q, qx + m * q, qy + j * q + q], fill=INK)
    if 10.6 < t and fade < .9:
        way = [(qx + i * q + 3, qy + j * q + 3) for i, j in best]
        d.line(way[:2 + int(len(way) * min(1, (t - 10.6) / 1.2))], fill=ORANGE, width=2)
    px, py = qx + c * q + 3, qy + r * q + 3
    d.rectangle([px - 1, py - 1, px + 1, py + 1], fill=RED)
    one = 42 * min(1, max(0, (t - .9) / 9.3)) * (1 - fade)
    two = 42 * min(1, max(0, (t - 14.6) / 2.2)) * 2.2 / 9.3 * (1 - fade)
    for y, value, colour, done in ((58, one, ORANGE, t > 10.2), (73, two, GREEN, t > 16.8)):
        d.ellipse([155, y, 161, y + 6], fill=WHITE, outline=INK)                       # đồng hồ bấm giờ
        d.line([158, y + 3, 158, y + 1], fill=INK)
        d.line([157, y - 1, 159, y - 1], fill=INK)
        if done and not fade:
            d.line([165, y + 3, 167, y + 5, 171, y + 1], fill=BLUE, width=2)
        d.rectangle([155, y + 8, 198, y + 11], fill=LIGHT, outline=INK)
        if value >= 1:
            d.rectangle([156, y + 9, 155 + value, y + 10], fill=colour)
    return img


SCENES = {'quadrone': (scene_quad, 19), 'iot-plant': (scene_iot, 22), 'balance': (scene_balance, 19),
          'mecanum': (scene_mecanum, 20), 'corexy': (scene_corexy, 22), 'factory': (scene_factory, 16), 'hexapod': (scene_hexapod, 22),
          'vision': (scene_vision, 22), 'micromouse': (scene_mouse, 22)}


def build(name, sheet_dir=None):
    fn, seconds = SCENES[name]
    frames = []
    for i in range(seconds * FPS):
        art = fn(i / FPS)
        k = math.ceil(960 / art.width)
        base = Image.new('RGBA', art.size, BG + (255,))
        base.alpha_composite(art)
        frames.append(base.convert('RGB').resize((art.width * k, art.height * k), Image.NEAREST))
    path = OUT / f'{name}-project-px.webp'
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=1000 // FPS, loop=0, lossless=True, method=4)
    if sheet_dir:                                                                      # tờ xem nhanh: một khung mỗi giây
        picks = [frames[i * FPS + FPS // 2].resize((416, 416 * frames[0].height // frames[0].width), Image.NEAREST) for i in range(seconds)]
        cols, ph = 4, picks[0].height
        sheet = Image.new('RGB', (cols * 420, (seconds + cols - 1) // cols * (ph + 4)), (120, 120, 130))
        for i, im in enumerate(picks):
            sheet.paste(im, (i % cols * 420, i // cols * (ph + 4)))
        sheet.save(f'{sheet_dir}/{name}.png')
    print(path.name, seconds, 's', frames[0].size, path.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    args = sys.argv[1:]
    sheet = None
    if '--sheet' in args:
        sheet = args[args.index('--sheet') + 1]
        del args[args.index('--sheet'):args.index('--sheet') + 2]
    for name in args or SCENES:
        build(name, sheet)
