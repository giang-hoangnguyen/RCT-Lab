"""Cảnh chúc Giáng sinh và năm mới 2027 ở mục Tin mới: assets/festive-2027-px.webp, nền trong suốt, 16 giây lặp lại.
Chạy từ thư mục site: py -B lab/build_festive.py. Chữ trên biển là chữ của trang (index.html), không nằm trong ảnh."""
import math
import random
import sys
from PIL import Image, ImageDraw
from build_art import BLUE, DARK, GREY, INK, LEAF3, LIGHT, MID, ORANGE, OUT, PALE, RUST, WHITE
from build_motion import FPS, GREEN, RED, TAU, WATER, YELLOW, canvas, key

W, H, SECONDS, SCALE, GROUND = 256, 60, 16, 4, 54
SNOW_EDGE, SNOW_SHADE = (150, 184, 212), (214, 228, 240)
LAMPS = (RED, YELLOW, WATER, ORANGE)
WOOD, WOOD2 = (176, 118, 72), (142, 90, 54)
SIGN = (72, 27, 97, 24)                                                                # x, y, rộng, cao: khớp .festive span trong theme.css
FLAKES = [(random.Random(k).randrange(W), random.Random(k + 99).random(), 1 + k % 2) for k in range(26)]
# lúc nổ, tâm, bán kính, màu
BURSTS = ((5.8, 180, 17, 11, RED), (6.4, 146, 17, 11, GREEN), (7.0, 106, 17, 11, ORANGE), (7.5, 196, 17, 10, WATER), (8.0, 126, 17, 11, YELLOW),
          (8.6, 166, 17, 11, RED), (9.1, 92, 17, 11, WATER), (9.6, 188, 17, 11, GREEN), (10.1, 138, 17, 11, ORANGE), (10.6, 112, 17, 10, RED))


def rect(d, x, y, w, h, fill, line=INK):
    d.rectangle([x, y, x + w - 1, y + h - 1], fill=fill, outline=line)


def santa(d, x, y, w):
    """Mũ Noel, vành trắng rộng w đặt đáy tại y."""
    d.polygon([(x + 1, y - 3), (x + w - 2, y - 3), (x + w // 2 + 2, y - 9), (x + w // 2 - 1, y - 9)], fill=RED, outline=INK)
    d.line([x + w // 2 + 2, y - 9, x + w, y - 6], fill=INK)
    d.rectangle([x + w - 1, y - 6, x + w + 1, y - 4], fill=WHITE, outline=INK)
    rect(d, x - 1, y - 3, w + 2, 4, WHITE)


def tree(d, f):
    cx = 23
    rect(d, cx - 3, 46, 7, 9, WOOD2)
    for top, bottom, half in ((32, 48, 19), (22, 37, 15), (13, 26, 10)):
        d.polygon([(cx, top), (cx + half, bottom), (cx - half, bottom)], fill=BLUE, outline=INK)
        d.polygon([(cx - 1, top + 3), (cx - 1, bottom - 2), (cx - half + 5, bottom - 2)], fill=GREEN)
        for k in range(-half + 2, half - 2, 6):                                        # tuyết đọng ở mép tán
            d.rectangle([cx + k, bottom - 1, cx + k + 3, bottom], fill=WHITE)
    for k, (x, y) in enumerate(((20, 22), (27, 23), (14, 34), (22, 31), (31, 34), (10, 45), (18, 42), (27, 43), (36, 45), (25, 38))):
        on = (k + f // 5) % 3
        d.rectangle([x, y, x + 1, y + 1], fill=LAMPS[k % 4] if on else WHITE)
    star = YELLOW if f % 10 < 7 else WHITE
    d.polygon([(cx, 5), (cx + 2, 9), (cx + 5, 9), (cx + 3, 12), (cx + 4, 16), (cx, 13), (cx - 4, 16), (cx - 3, 12), (cx - 5, 9), (cx - 2, 9)],
              fill=star, outline=RUST)


def parcel(d, x, y, w, h, colour, ribbon, lid=0):
    """Hộp quà đáy tại y; lid là độ cao nắp đang bật."""
    rect(d, x, y - h, w, h, colour)
    m = x + w // 2
    d.rectangle([m - 1, y - h + 1, m, y - 2], fill=ribbon)
    rect(d, x - 1, y - h - 2 - lid, w + 2, 4, colour)
    d.rectangle([m - 1, y - h - 1 - lid, m, y - h - lid], fill=ribbon)
    d.rectangle([m - 3, y - h - 4 - lid, m - 2, y - h - 3 - lid], fill=ribbon)
    d.rectangle([m + 1, y - h - 4 - lid, m + 2, y - h - 3 - lid], fill=ribbon)


def snowman(d, t):
    x = 59
    up = round(2 * math.sin(t * TAU / 2)) if 5.5 < t < 11.5 else 0                     # vẫy tay khi có pháo hoa
    d.line([x + 6, 42, x + 11, 38 - up], fill=WOOD2)
    d.line([x - 6, 42, x - 10, 40 + up], fill=WOOD2)
    d.ellipse([x - 8, 39, x + 8, 55], fill=WHITE, outline=INK)
    d.ellipse([x - 6, 27, x + 6, 39], fill=WHITE, outline=INK)
    d.arc([x - 6, 41, x + 6, 53], 20, 100, fill=SNOW_SHADE)
    for dx in (-3, 2):
        d.rectangle([x + dx, 31, x + dx, 32], fill=INK)
    d.line([x, 34, x + 3, 34], fill=ORANGE)
    d.rectangle([x - 5, 37, x + 5, 39], fill=ORANGE)
    d.rectangle([x + 2, 39, x + 4, 44], fill=ORANGE)
    for y in (44, 48):
        d.point((x - 1, y), fill=INK)
    santa(d, x - 5, 28, 10)


def sign(d, f):
    x, y, w, h = SIGN
    for px in (x + 9, x + w - 13):
        rect(d, px, y + h - 1, 4, GROUND - y - h + 3, WOOD2)
    rect(d, x, y, w, h, WOOD)
    rect(d, x + 2, y + 2, w - 4, h - 4, (255, 250, 240), WOOD2)
    d.rectangle([x, y - 2, x + w - 1, y], fill=WHITE)                                  # tuyết phủ mép trên
    d.line([x + 1, y - 3, x + w - 2, y - 3], fill=SNOW_EDGE)


def house(d, f):
    x = 218
    rect(d, x + 24, 17, 6, 14, RUST)
    d.rectangle([x + 23, 15, x + 30, 17], fill=WHITE, outline=SNOW_EDGE)
    for k in range(3):                                                                 # khói bếp, chu kỳ 4 giây
        s = (f + k * 13) % 40
        if s < 22:
            r = 1 + s // 11
            sx, sy = x + 27 + round(2 * math.sin(s / 6)), 13 - s // 3
            d.rectangle([sx - r, sy - r, sx + r - 1, sy + r - 1], fill=PALE)
    rect(d, x + 2, 34, 32, 21, ORANGE)
    for y in (39, 44, 49):
        d.line([x + 3, y, x + 32, y], fill=RUST)
    d.polygon([(x + 18, 19), (x + 37, 35), (x - 1, 35)], fill=RUST, outline=INK)
    d.polygon([(x + 18, 18), (x + 37, 34), (x + 31, 34), (x + 18, 24), (x + 5, 34), (x - 1, 34)], fill=WHITE, outline=SNOW_EDGE)
    rect(d, x + 6, 43, 9, 12, WOOD2)
    d.point((x + 13, 49), fill=YELLOW)
    rect(d, x + 20, 40, 10, 9, YELLOW if f % 40 < 34 else (255, 222, 130))
    d.line([x + 25, 40, x + 25, 48], fill=INK)
    d.line([x + 20, 44, x + 29, 44], fill=INK)
    for k in range(5):
        d.rectangle([x + 4 + k * 7, 36, x + 5 + k * 7, 37], fill=LAMPS[(k + f // 5) % 4])


def robot(d, x, y, t, cargo):
    """Xe robot nhỏ đội mũ Noel, nhìn ngang, đáy bánh tại y."""
    happy = 5.6 < t < 11.4
    for wx in (x + 4, x + 17):
        d.ellipse([wx - 4, y - 8, wx + 4, y], fill=DARK, outline=INK)
        a = x * .25
        d.point((wx + round(2 * math.cos(a)), y - 4 + round(2 * math.sin(a))), fill=WHITE)
        d.rectangle([wx - 1, y - 5, wx, y - 4], fill=ORANGE)
    rect(d, x - 1, y - 14, 24, 8, GREY)
    d.line([x, y - 13, x + 21, y - 13], fill=LIGHT)
    d.rectangle([x + 2, y - 10, x + 7, y - 9], fill=GREEN)
    rect(d, x + 9, y - 26, 14, 13, PALE)                                               # đầu ở phía sau, chỗ để quà ở phía trước
    rect(d, x + 10, y - 24, 11, 8, INK)
    for ex in (x + 12, x + 17):
        if happy:
            d.point([(ex, y - 20), (ex + 1, y - 21), (ex + 2, y - 20)], fill=GREEN)
        else:
            d.rectangle([ex, y - 21, ex + 1, y - 20 if int(t * FPS) % 27 else y - 21], fill=GREEN)
    d.line([x + 13, y - 18, x + 17, y - 18], fill=GREEN)
    santa(d, x + 11, y - 25, 10)
    if cargo:
        parcel(d, x - 1, y - 13, 9, 8, RED, YELLOW)


def burst(d, u, x, y, r, colour):
    """Chùm pháo hoa, u từ 0 đến 1."""
    if not 0 <= u < 1:
        return
    reach = r * (1 - (1 - u) ** 3)
    for k in range(12):
        a = k * TAU / 12
        for back, c in ((0, colour), (.28, YELLOW if colour != YELLOW else ORANGE)):
            q = reach * (1 - back) if k % 2 == 0 else reach * (.62 - back)
            if q < 1 or (u > .75 and (k + int(u * 30)) % 2):
                continue
            px, py = round(x + q * math.cos(a)), round(y + q * math.sin(a) + 3 * u * u)
            d.rectangle([px, py, px + (1 if back == 0 and u < .7 else 0), py + (1 if back == 0 and u < .7 else 0)], fill=c)


def scene(t):
    img = canvas(W, H)
    d = ImageDraw.Draw(img)
    f = int(t * FPS + 1e-6)
    for x, phase, laps in FLAKES:                                                      # tuyết rơi, đủ số vòng chẵn trong 16 giây
        v = (phase + t * laps / SECONDS * 2) % 1
        px, py = round(x + 3 * math.sin(v * 9 + x)) % W, round(6 + v * (GROUND - 6))
        d.rectangle([px, py, px + laps - 1, py + laps - 1], fill=(168, 200, 228))
    for at, x, y, r, c in BURSTS:
        burst(d, (t - at) / 1.7, x, y, r, c)
        if at > 5.8 and at - .5 < t < at:                                              # vệt pháo bay lên từ sau biển và mái nhà
            q = (t - at + .5) / .5
            yy = round(30 - (30 - y) * q)
            d.line([x, yy, x, yy + 3], fill=ORANGE)

    # nền tuyết
    d.polygon([(0, 59), (3, 56), (12, 54), (60, 53), (110, 54), (170, 53), (236, 53), (249, 55), (255, 59)], fill=WHITE, outline=SNOW_EDGE)
    d.line([1, 59, 254, 59], fill=SNOW_SHADE)
    for x in range(10, 246, 17):
        d.line([x, 57, x + 6, 57], fill=SNOW_SHADE)

    tree(d, f)
    parcel(d, 36, 56, 11, 8, ORANGE, WHITE)
    parcel(d, 3, 57, 9, 7, WATER, YELLOW)
    snowman(d, t)
    sign(d, f)

    # robot mang quà từ sau nhà ra, đặt xuống, xem pháo hoa rồi quay về
    x = round(key(t, (.3, 222), (2.6, 190), (11.8, 190), (14.2, 222)))
    hop = abs(math.sin((t - 5.8) * TAU / 1.0)) * 2 if 5.8 < t < 10.8 else 0
    if .2 < t < 14.4:
        robot(d, x, 56 - round(hop), t, t < 3)
    if 3 <= t < 13.6:
        q = min(1, (t - 3) / .7)
        gx, gy = round(189 - 13 * q), round(43 + 13 * q * q - 8 * math.sin(q * math.pi))
        lid = round(key(t, (4.8, 0), (5.1, 5), (11.2, 5), (11.6, 0)))
        if t < 13 or f % 2:
            parcel(d, gx, gy, 9, 8, RED, YELLOW, lid)
        if lid > 2:
            d.rectangle([gx + 1, gy - 8 - lid + 2, gx + 7, gy - 8], fill=YELLOW)
        if 5.1 < t < 5.8:                                                              # quả pháo đầu tiên bay ra từ hộp quà
            q = (t - 5.1) / .7
            yy = round(44 - 27 * q)
            d.rectangle([180, yy, 181, yy + 3], fill=RED)
            d.line([180, yy + 4, 180, yy + 6 + f % 2], fill=YELLOW)
    house(d, f)
    return img


if __name__ == '__main__':
    frames = [scene(i / FPS).resize((W * SCALE, H * SCALE), Image.NEAREST) for i in range(SECONDS * FPS)]
    path = OUT / 'festive-2027-px.webp'
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=1000 // FPS, loop=0, lossless=True, method=4)
    print(path.name, frames[0].size, path.stat().st_size // 1024, 'KB')
    if len(sys.argv) > 1:                                                              # tờ xem nhanh
        picks = [scene(t) for t in (0, 1.5, 3.3, 4.5, 5.5, 6.4, 7.2, 8.8, 10.4, 12.8)]
        sheet = Image.new('RGB', (W * 3 * 2 + 10, (H * 3 + 8) * 5), (246, 240, 224))
        for i, im in enumerate(picks):
            im = im.resize((W * 3, H * 3), Image.NEAREST)
            sheet.paste(im, (i % 2 * (W * 3 + 10), i // 2 * (H * 3 + 8)), im)
        sheet.save(sys.argv[1])
