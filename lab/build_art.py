"""Vẽ ảnh minh họa đề tài dạng pixel thành assets/*-project-px.webp (ảnh động).
Mỗi ảnh chỉ có vật chính của đề tài trên nền xám nhạt, tự vẽ bằng PIL, không dùng sprite ngoài.
Chạy từ thư mục site: py lab/build_art.py [--preview thư_mục]
"""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw

SITE = Path(__file__).resolve().parents[1]
OUT = SITE / 'assets'


W, H, N = 192, 128, 16                 # khung vẽ (pixel gốc) và số khung hình mặc định
OUT_W, OUT_H = 960, 640
BG = (244, 245, 247)
INK, DARK, MID, GREY = (58, 58, 80), (86, 89, 114), (108, 110, 133), (139, 139, 171)
PALE, LIGHT, WHITE, LILAC = (172, 175, 191), (221, 228, 235), (248, 248, 248), (198, 189, 213)
ORANGE, ORANGE2, RUST = (202, 136, 84), (179, 94, 63), (161, 58, 48)
BLUE, NAVY, SKY = (47, 158, 100), (36, 87, 63), (186, 222, 204)   # tên cũ, nay là ba mức xanh lá
LEAF, LEAF2, LEAF3 = (97, 175, 95), (86, 141, 97), (78, 110, 97)


def box(d, x, y, w, h, fill, r=1):
    """Khối viền mực, góc vát 1 px như đồ của LimeZu."""
    x1, y1 = x + w - 1, y + h - 1
    d.rectangle([x + r, y, x1 - r, y1], fill=INK)
    d.rectangle([x, y + r, x1, y1 - r], fill=INK)
    d.rectangle([x + 1, y + 1, x1 - 1, y1 - 1], fill=fill)


def box34(d, x, y, w, top, front, c_top, c_front, c_low):
    """Khối nhìn 3/4: mặt trên sáng, mặt trước đậm hơn."""
    box(d, x, y, w, top + front, c_front, 2)
    d.rectangle([x + 1, y + 1, x + w - 2, y + top], fill=c_top)
    d.line([x + 1, y + top + 1, x + w - 2, y + top + 1], fill=INK)
    d.rectangle([x + 1, y + top + front - 4, x + w - 2, y + top + front - 2], fill=c_low)
    d.line([x + 2, y + 1, x + w - 3, y + 1], fill=WHITE)


def shadow(img, x0, y0, x1, y1):
    layer = Image.new('RGBA', img.size)
    ImageDraw.Draw(layer).ellipse([x0, y0, x1, y1], fill=(58, 58, 80, 40))
    img.alpha_composite(layer)


def waves(d, x, y, f):
    for k in range(3):
        if (f // 2) % 4 >= k + 1:
            r = 3 + 3 * k
            d.arc([x - r, y - r, x + r, y + r], -45, 45, fill=BLUE)


# ---------- 1. Xe mecanum dạng module ----------
def wheel(d, cx, cy, phase):
    r = 11
    for y in range(-r, r + 1):
        for x in range(-r, r + 1):
            q = x * x + y * y
            if q > r * r + 4:
                continue
            if q > (r - 1) ** 2:
                c = INK
            elif q > 30:
                c = PALE if (x + y + phase) % 6 < 3 else DARK      # con lăn nghiêng 45 độ
                if (x + y + phase) % 6 == 0:
                    c = INK
            elif q > 20:
                c = INK
            elif q > 3:
                c = ORANGE if x + y < 2 else ORANGE2
            else:
                c = LIGHT
            d.point((cx + x, cy + y), fill=c)


def limb(d, p, q, colour):
    d.line([p, q], fill=INK, width=7)
    d.line([p, q], fill=colour, width=5)
    d.line([(p[0], p[1] - 1), (q[0], q[1] - 1)], fill=LIGHT, width=1)


def joint(d, p):
    d.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], fill=ORANGE, outline=INK)
    d.point(p, fill=WHITE)


def scene_mecanum(f):
    img = Image.new('RGBA', (W, H))
    # đường đi hình vuông: tiến, đi ngang, lùi, đi ngang trở lại
    leg, t = f // 4, (f % 4) / 4
    path = [(-9, -4), (9, -4), (9, 4), (-9, 4)]
    (ax, ay), (bx, by) = path[leg], path[(leg + 1) % 4]
    dx, dy = round(ax + (bx - ax) * t), round(ay + (by - ay) * t)

    ox, oy = 36 + dx, 70 + dy
    shadow(img, ox - 6, oy + 34, ox + 86, oy + 48)
    d = ImageDraw.Draw(img)
    for cx in (ox + 16, ox + 64):                                  # hai bánh phía sau ló lên
        box(d, cx - 7, oy - 4, 14, 8, DARK, 2)
    box34(d, ox, oy, 80, 13, 16, LIGHT, PALE, MID)
    for x in range(ox + 30, ox + 50, 4):
        d.line([x, oy + 18, x, oy + 22], fill=INK)
    d.rectangle([ox + 54, oy + 18, ox + 56, oy + 20], fill=BLUE if f % 4 < 2 else LIGHT)
    d.rectangle([ox + 60, oy + 18, ox + 62, oy + 20], fill=ORANGE if f % 4 >= 2 else LIGHT)

    # module lidar và camera
    box34(d, ox + 48, oy - 4, 22, 5, 8, PALE, MID, DARK)
    box34(d, ox + 51, oy - 11, 16, 5, 6, DARK, INK, INK)
    a = f / N * 2 * math.pi * 2
    d.rectangle([ox + 58 + round(math.cos(a) * 5), oy - 9, ox + 60 + round(math.cos(a) * 5), oy - 8], fill=SKY)
    d.line([ox + 74, oy + 2, ox + 74, oy - 18], fill=INK, width=1)
    d.ellipse([ox + 72, oy - 21, ox + 76, oy - 17], fill=ORANGE, outline=INK)
    waves(d, ox + 78, oy - 19, f)

    # tay máy
    swing = math.sin(f / N * 2 * math.pi)
    base = (ox + 17, oy + 3)
    elbow = (ox + 8 + round(3 * swing), oy - 22)
    wrist = (ox + 30 + round(6 * swing), oy - 27 + round(3 * swing))
    box34(d, ox + 8, oy - 1, 19, 4, 7, PALE, MID, DARK)
    limb(d, base, elbow, BLUE)
    limb(d, elbow, wrist, PALE)
    gap = 4 if f % 8 < 4 else 2
    for s in (-1, 1):
        d.line([(wrist[0] + 2, wrist[1] + s * 2), (wrist[0] + 5, wrist[1] + s * gap), (wrist[0] + 9, wrist[1] + s * gap)], fill=INK, width=2)
    for p in (base, elbow, wrist):
        joint(d, p)

    for cx in (ox + 14, ox + 66):
        wheel(d, cx, oy + 28, (f * (1 if leg % 2 == 0 else 2)) % 6 if leg in (0, 3) else (-f) % 6)

    return img


# ---------- 2. Chậu cây IoT ----------
def scene_iot(f):
    img = Image.new('RGBA', (W, H))
    shadow(img, 56, 90, 110, 102)
    d = ImageDraw.Draw(img)

    # chậu in 3D: thân trắng có vân lớp in, màn TFT
    d.polygon([(64, 58), (102, 58), (98, 96), (68, 96)], fill=WHITE, outline=INK)
    for y in range(63, 94, 3):
        d.line([66 + (y - 58) // 10, y, 100 - (y - 58) // 10, y], fill=LIGHT)
    box(d, 62, 54, 42, 7, PALE, 2)
    d.rectangle([65, 55, 100, 57], fill=(109, 74, 62))
    box(d, 71, 68, 24, 20, DARK, 2)
    d.rectangle([73, 70, 92, 85], fill=(28, 58, 46))
    blink = f % 8 == 7
    for x in (76, 81):
        d.rectangle([x, 74, x + 1, 74 if blink else 75], fill=LEAF)
    d.line([(76, 79), (77, 80), (81, 80), (82, 79)], fill=LEAF)
    for k, c in enumerate((LEAF, ORANGE, BLUE)):
        h = 3 + round(3 * (1 + math.sin(f / N * 2 * math.pi + k * 2)))
        d.rectangle([85 + k * 3, 83 - h, 86 + k * 3, 83], fill=c)

    # cây: thân và lá vẽ từng chiếc theo bảng màu cây của LimeZu, đung đưa nhẹ
    d = ImageDraw.Draw(img)
    sway = 1 if f % 8 < 4 else 0
    for pts in (((83, 55), (83, 40), (82, 27)), ((83, 48), (73, 40), (68, 37)), ((83, 45), (93, 38), (99, 35))):
        d.line(pts, fill=INK, width=4)
        d.line(pts, fill=LEAF3, width=2)

    def leaf(x, y, dx, dy, top=False):
        x += sway if top else 0
        ux, uy = dx / math.hypot(dx, dy), dy / math.hypot(dx, dy)
        px, py = -uy, ux
        at = lambda a, b: (round(x + ux * a + px * b), round(y + uy * a + py * b))
        d.polygon([at(0, 0), at(4, 4), at(9, 4), at(14, 0), at(9, -4), at(4, -4)], fill=LEAF, outline=INK)
        d.polygon([at(2, 0), at(5, -3), at(9, -3), at(12, 0)], fill=LEAF2)
        d.line([at(1, 0), at(11, 0)], fill=LEAF3)

    leaf(82, 29, 0, -1, True)
    leaf(82, 33, -1, -0.5, True)
    leaf(83, 34, 1, -0.6, True)
    leaf(68, 37, -1, -0.4)
    leaf(70, 39, -0.6, 0.8)
    leaf(98, 35, 1, -0.3)
    leaf(96, 37, 0.5, 0.9)
    leaf(80, 47, -1, 0.1)
    leaf(86, 46, 1, 0.2)
    for x, y in ((71, 46), (92, 49), (87, 36)):                      # quả
        d.line([x + 2, y - 3, x + 2, y], fill=INK)
        d.ellipse([x, y, x + 5, y + 6], fill=ORANGE, outline=INK)
        d.point((x + 2, y + 2), fill=WHITE)
    box(d, 66, 46, 4, 12, BLUE)                                      # cảm biến độ ẩm đất
    d.line([(68, 46), (60, 44), (58, 52), (62, 60)], fill=INK)

    return img


# ---------- 3. Ngón tay robot CoreXY ----------
def egg(d, x, y):
    d.ellipse([x - 5, y - 7, x + 5, y + 5], fill=WHITE, outline=INK)
    d.line([x - 2, y - 4, x - 3, y - 2], fill=LIGHT)
    d.ellipse([x - 1, y + 1, x + 3, y + 3], fill=LILAC)


def post(d, x, y0, y1, colour):
    box(d, x, y0, 6, y1 - y0, colour)
    d.line([x + 2, y0 + 2, x + 2, y1 - 3], fill=LIGHT)


def scene_corexy(f):
    img = Image.new('RGBA', (W, H))
    # nửa chu kỳ 16 khung: hạ, kẹp, nhấc, đi ngang, hạ, nhả, nhấc; nửa sau đi ngược lại
    half, h = f // 16, f % 16
    ends = (62, 108) if half == 0 else (108, 62)
    down = (0.35, 0.7, 1, 1, 1, 0.5, 0, 0, 0, 0, 0, 0.5, 1, 1, 0.5, 0)[h]
    move = min(max((h - 6) / 4, 0), 1)
    holding = 3 <= h <= 12
    cx = round(ends[0] + (ends[1] - ends[0]) * move)
    gy = round(52 + 20 * down)
    gap = 5 if holding else 9
    ex = cx if holding else (ends[0] if h < 3 else ends[1])
    ey = gy + 16 if holding else 88

    shadow(img, 36, 108, 156, 124)
    d = ImageDraw.Draw(img)
    post(d, 52, 22, 96, MID)                                            # cột sau
    post(d, 132, 22, 96, MID)
    box(d, 52, 20, 86, 6, PALE)
    box34(d, 40, 92, 112, 12, 12, LIGHT, PALE, MID)                     # bàn máy
    for x in (46, 140):
        d.rectangle([x, 107, x + 5, 110], fill=DARK)
    for x in (62, 108):                                                 # hai đế đặt vật
        box34(d, x - 9, 92, 18, 4, 4, ORANGE, ORANGE2, RUST)
    egg(d, ex, ey)

    d.line([47, 30, 55, 22], fill=INK, width=4)                         # ray hai bên
    d.line([143, 30, 135, 22], fill=INK, width=4)
    box(d, 46, 30, 100, 7, PALE)                                        # dầm X
    d.line([50, 32, 141, 32], fill=DARK)
    off = cx % 4
    for x in range(48 + off, 144, 4):
        d.point((x, 34), fill=INK)                                      # dây đai răng chạy
    box(d, cx - 8, 27, 17, 13, BLUE, 2)                                 # xe trượt
    d.rectangle([cx - 5, 30, cx + 5, 31], fill=SKY)
    d.rectangle([cx - 2, 40, cx + 2, gy - 1], fill=PALE, outline=INK)   # trục vít Z
    for y in range(42, gy - 1, 3):
        d.line([cx - 1, y + 1, cx + 1, y], fill=DARK)
    box(d, cx - 11, gy, 23, 8, DARK, 2)                                 # thân tay kẹp
    d.rectangle([cx - 8, gy + 2, cx - 6, gy + 3], fill=LEAF if holding else LIGHT)
    for s in (-1, 1):
        x = cx + s * (gap + 2)
        box(d, x - 2, gy + 7, 5, 16, LIGHT)
        d.rectangle([x - s * 2 - (1 if s > 0 else 0), gy + 12, x - s * 2 + (1 if s < 0 else 0), gy + 19], fill=ORANGE)  # đệm xúc giác

    post(d, 40, 30, 106, PALE)                                          # cột trước
    post(d, 146, 30, 106, PALE)
    for x in (40, 146):
        d.polygon([(x + 3, 36), (x + 3, 44), (x + (10 if x == 40 else -4), 36)], fill=ORANGE, outline=INK)
    box(d, 86, 11, 20, 11, DARK, 2)                                     # camera trên đỉnh
    d.ellipse([92, 13, 99, 20], fill=INK)
    d.point((94, 15), fill=SKY)
    d.rectangle([102, 14, 103, 15], fill=RUST if f % 8 < 4 else LIGHT)

    return img


# ---------- 4. AI quản lý nhà máy ----------
def cnc(d, x, y, f, lamp):
    for k, c in enumerate((RUST, ORANGE, LEAF)):                        # cột đèn tín hiệu
        on = k == lamp
        lit = {0: (235, 72, 60), 1: (250, 196, 60), 2: (120, 230, 110)}[k]
        d.rectangle([x + 30, y - 12 + k * 4, x + 34, y - 9 + k * 4], fill=lit if on else (MID if k else DARK), outline=INK)
    box34(d, x, y, 40, 7, 39, LIGHT, WHITE, BLUE)
    d.rectangle([x + 1, y + 37, x + 38, y + 44], fill=BLUE, outline=INK)
    d.rectangle([x + 6, y + 40, x + 18, y + 41], fill=NAVY)
    box(d, x + 3, y + 11, 24, 23, DARK)
    d.rectangle([x + 5, y + 13, x + 24, y + 31], fill=(38, 76, 58))
    d.line([x + 7, y + 15, x + 12, y + 20], fill=(90, 140, 112))
    tx = x + 14 + (round(math.sin((f + x) / 2) * 5) if lamp == 2 else 0)
    d.rectangle([tx - 3, y + 13, tx + 2, y + 19], fill=PALE, outline=INK)
    d.line([tx, y + 20, tx, y + 24], fill=LIGHT)
    box(d, x + 8, y + 25, 13, 6, ORANGE)
    if lamp == 2:
        for k in range(3):
            d.point((tx - 4 + ((f * 3 + k * 5) % 9), y + 22 + ((f + k * 2) % 3)), fill=(250, 196, 60))
    box(d, x + 29, y + 11, 9, 23, PALE)
    d.rectangle([x + 31, y + 13, x + 35, y + 19], fill=SKY)
    for k in range(6):
        d.point((x + 31 + (k % 2) * 3, y + 22 + (k // 2) * 3), fill=(RUST, ORANGE, INK)[k // 2])


def scene_factory(f):
    img = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(img)

    tops = (28, 72, 116)
    for x in tops:                                                       # cáp từ máy lên bộ gom dữ liệu
        d.line([(x, 70), (x, 56), (72, 56), (72, 52)], fill=INK)
    d.line([72, 40, 72, 32], fill=INK)

    # đám mây và chip AI
    for cx, cy, r in ((58, 24, 9), (72, 18, 13), (87, 24, 9)):
        d.ellipse([cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1], fill=INK)
    d.rectangle([50, 22, 96, 33], fill=INK)
    for cx, cy, r in ((58, 24, 9), (72, 18, 13), (87, 24, 9)):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=WHITE)
    d.rectangle([54, 24, 91, 32], fill=WHITE)
    for k in range(4):
        d.line([66 + k * 4, 13, 66 + k * 4, 31], fill=MID)
        d.line([63, 16 + k * 4, 81, 16 + k * 4], fill=MID)
    box(d, 65, 15, 15, 15, NAVY, 2)
    r = 5 if f % 8 < 4 else 4
    d.polygon([(72, 22 - r), (74, 20), (72 + r, 22), (74, 24), (72, 22 + r), (70, 24), (72 - r, 22), (70, 20)], fill=ORANGE)

    box34(d, 58, 38, 28, 5, 9, LIGHT, PALE, MID)                         # bộ gom dữ liệu
    d.line([83, 38, 83, 31], fill=INK)
    d.point((83, 30), fill=ORANGE)
    for k in range(3):
        d.rectangle([63 + k * 6, 46, 65 + k * 6, 48], fill=(120, 230, 110) if (f + k * 3) % 8 < 5 else DARK)

    def packet(path, u, colour):
        lengths = [math.dist(path[i], path[i + 1]) for i in range(len(path) - 1)]
        at = u * sum(lengths)
        for i, n in enumerate(lengths):
            if at <= n:
                p, q = path[i], path[i + 1]
                x = p[0] + (q[0] - p[0]) * at / n
                y = p[1] + (q[1] - p[1]) * at / n
                d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=colour, outline=INK)
                return
            at -= n

    u = (f % 16) / 16
    for i, x in enumerate(tops):
        packet([(x, 70), (x, 56), (72, 56), (72, 52)], (u + i / 3) % 1, ORANGE)
    packet([(72, 40), (72, 32)], (u * 2) % 1, SKY)

    lamps = (2, 1 if 8 <= f % 16 else 2, 2)
    for x, lamp in zip((8, 52, 96), lamps):
        shadow(img, x - 3, 108, x + 45, 120)
        d = ImageDraw.Draw(img)
        cnc(d, x, 70, f, lamp)

    return img


# ---------- 5. Quadrone mini ----------
def drone(d, x, y, s, f, tint):
    """Quadrone nhìn 3/4: hai động cơ sau nhỏ và cao, hai động cơ trước thấp."""
    motors = ((-20, -9), (20, -9), (-25, 5), (25, 5))
    for mx, my in motors:
        d.line([x, y, x + mx * s, y + my * s], fill=INK, width=max(2, round(5 * s)))
        d.line([x, y, x + mx * s, y + my * s], fill=DARK, width=max(1, round(3 * s)))
    for k, (mx, my) in enumerate(motors):
        px, py = x + round(mx * s), y + round(my * s)
        w, up = round(13 * s), round(6 * s)
        d.rectangle([px - round(3 * s), py - up + 1, px + round(3 * s), py + round(2 * s)], fill=PALE, outline=INK)
        d.ellipse([px - w, py - up - round(3 * s), px + w, py - up + round(3 * s)], outline=PALE)
        turn = (f + k) % 4
        dx, dy = ((w, 0), (round(w * .6), round(2 * s)), (0, round(3 * s)), (-round(w * .6), round(2 * s)))[turn]
        d.line([px - dx, py - up - dy, px + dx, py - up + dy], fill=INK, width=max(1, round(2 * s)))
        d.point((px, py - up), fill=ORANGE)
        if k >= 2:
            d.rectangle([px - 1, py + round(2 * s) + 1, px + 1, py + round(2 * s) + 2], fill=tint[k - 2])
    bw, bh = round(24 * s), round(12 * s)
    box(d, x - bw // 2, y - bh // 2, bw, bh, DARK, 2)
    d.rectangle([x - round(8 * s), y - round(8 * s), x + round(8 * s), y + round(1 * s)], fill=LEAF3, outline=INK)
    d.rectangle([x - round(4 * s), y - round(6 * s), x + round(3 * s), y - round(2 * s)], fill=INK)
    d.point((x + round(5 * s), y - round(5 * s)), fill=ORANGE)


def scene_quad(f):
    img = Image.new('RGBA', (W, H))
    a = f / 32 * 2 * math.pi
    x, y = 90 + round(4 * math.sin(a)), 62 + round(3 * math.sin(2 * a))
    shadow(img, x - 22, 86, x + 22, 93)
    d = ImageDraw.Draw(img)
    drone(d, x, y, 1.0, f, (BLUE if f % 8 < 4 else SKY, ORANGE if f % 8 >= 4 else LIGHT))
    return img


def save(fn, name, n=N):
    layers = [fn(f) for f in range(n)]
    boxes = [im.getbbox() for im in layers]
    crop = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    w, h = crop[2] - crop[0], crop[3] - crop[1]
    k = min(8, int(min(OUT_W * 0.92 / w, OUT_H * 0.92 / h)))
    frames = []
    for im in layers:
        frame = Image.new('RGBA', (OUT_W, OUT_H), BG + (255,))
        frame.alpha_composite(im.crop(crop).resize((w * k, h * k), Image.NEAREST), ((OUT_W - w * k) // 2, (OUT_H - h * k) // 2))
        frames.append(frame.convert('RGB'))
    path = OUT / f'{name}-project-px.webp'
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=130, loop=0, lossless=True, method=6)
    if '--preview' in sys.argv:
        frames[2].save(Path(sys.argv[sys.argv.index('--preview') + 1]) / f'px-{name}.png')
    print(path.name, f'x{k}', path.stat().st_size // 1024, 'KB')


save(scene_mecanum, 'mecanum')
save(scene_corexy, 'corexy', 32)
save(scene_factory, 'factory')
save(scene_quad, 'quadrone', 32)
save(scene_iot, 'iot-plant')
