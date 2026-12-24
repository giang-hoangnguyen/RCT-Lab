"""Vẽ ảnh minh họa bốn buổi học thành assets/mc1-buoi*.webp (ảnh động) và giữ các nét vẽ dùng chung.
Ảnh sáu đề tài nằm ở build_motion.py. Tự vẽ bằng PIL trên nền xám nhạt, không dùng sprite ngoài.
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


# ---------- 3. Ngón tay robot CoreXY ----------
def egg(d, x, y):
    d.ellipse([x - 5, y - 7, x + 5, y + 5], fill=WHITE, outline=INK)
    d.line([x - 2, y - 4, x - 3, y - 2], fill=LIGHT)
    d.ellipse([x - 1, y + 1, x + 3, y + 3], fill=LILAC)


def post(d, x, y0, y1, colour):
    box(d, x, y0, 6, y1 - y0, colour)
    d.line([x + 2, y0 + 2, x + 2, y1 - 3], fill=LIGHT)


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


# ---------- Lớp MC1: ảnh cho 4 buổi ----------
def pcb(d, x, y, w, h):
    box(d, x, y, w, h, LEAF3, 2)
    for k in range(x + 3, x + w - 3, 4):                           # hàng chân cắm trên và dưới
        for py in (y - 2, y + h):
            d.rectangle([k, py, k + 1, py + 1], fill=INK)
    for px, py in ((x + 2, y + 2), (x + w - 3, y + 2), (x + 2, y + h - 3), (x + w - 3, y + h - 3)):
        d.point((px, py), fill=LIGHT)


def wire(d, pts, f, colour):
    d.line(pts, fill=INK, width=3)
    d.line(pts, fill=colour, width=1)
    segs = [(a, b, math.dist(a, b)) for a, b in zip(pts, pts[1:])]
    total = sum(g[2] for g in segs)
    for k in range(3):                                             # xung tín hiệu chạy trên dây
        u = ((f / N) + k / 3) % 1 * total
        for a, b, n in segs:
            if u <= n:
                x, y = a[0] + (b[0] - a[0]) * u / n, a[1] + (b[1] - a[1]) * u / n
                d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=ORANGE)
                break
            u -= n


def dc_motor(d, x, y, f):
    """Động cơ DC giảm tốc nhìn ngang, bánh xe quay ở đầu trục."""
    box34(d, x, y, 24, 7, 12, LIGHT, PALE, MID)                    # thân motor
    box34(d, x + 24, y - 2, 13, 8, 15, ORANGE, ORANGE2, RUST)      # hộp số
    d.rectangle([x - 3, y + 6, x, y + 12], fill=DARK, outline=INK)
    cx, cy = x + 45, y + 9
    d.rectangle([x + 36, cy - 1, cx, cy + 1], fill=PALE, outline=INK)
    d.ellipse([cx - 5, cy - 13, cx + 9, cy + 13], fill=DARK, outline=INK)
    d.ellipse([cx - 1, cy - 7, cx + 5, cy + 7], fill=LIGHT, outline=INK)
    a = f / N * 2 * math.pi
    for k in range(3):
        t = a + k * 2 * math.pi / 3
        d.line([cx + 2, cy, cx + 2 + 3 * math.cos(t), cy + 6 * math.sin(t)], fill=INK)


def servo(d, x, y, f):
    box34(d, x, y, 22, 5, 13, SKY, BLUE, NAVY)
    d.rectangle([x - 3, y + 6, x, y + 10], fill=BLUE, outline=INK)
    d.rectangle([x + 22, y + 6, x + 25, y + 10], fill=BLUE, outline=INK)
    hx, hy = x + 7, y - 2
    a = math.radians(-90 + 55 * math.sin(f / N * 2 * math.pi))
    tip = (hx + 12 * math.cos(a), hy + 12 * math.sin(a))
    d.line([(hx, hy), tip], fill=INK, width=5)
    d.line([(hx, hy), tip], fill=PALE, width=3)
    d.ellipse([hx - 3, hy - 3, hx + 3, hy + 3], fill=LIGHT, outline=INK)
    d.point((hx, hy), fill=INK)


def scene_parts(f):
    img = Image.new('RGBA', (W, H))
    shadow(img, 14, 92, 178, 106)
    d = ImageDraw.Draw(img)
    wire(d, [(44, 72), (44, 66), (80, 66)], f, BLUE)      # motor -> mạch lái
    wire(d, [(112, 68), (124, 68), (124, 76), (136, 76)], f, ORANGE)  # mạch lái -> vi điều khiển
    dc_motor(d, 14, 74, f)
    pcb(d, 80, 54, 32, 34)                                         # mạch cầu H có tản nhiệt
    box(d, 86, 58, 20, 17, DARK)
    for x in range(89, 104, 3):
        d.line([x, 60, x, 72], fill=INK)
    d.rectangle([84, 79, 89, 83], fill=ORANGE, outline=INK)
    d.rectangle([101, 79, 106, 83], fill=ORANGE, outline=INK)
    d.point((96, 81), fill=WHITE if f % 8 < 4 else INK)
    pcb(d, 136, 62, 40, 28)                                        # board vi điều khiển
    box(d, 148, 69, 14, 14, DARK)
    d.rectangle([137, 70, 143, 79], fill=PALE, outline=INK)
    d.rectangle([168, 67, 170, 69], fill=ORANGE if f % 8 < 4 else LIGHT)
    d.rectangle([168, 74, 170, 76], fill=WHITE)
    servo(d, 116, 34, f)
    d.line([(127, 52), (127, 58), (144, 58), (144, 62)], fill=INK)
    return img


def scene_principle(f):
    img = Image.new('RGBA', (W, H))
    shadow(img, 16, 100, 176, 112)
    d = ImageDraw.Draw(img)
    # màn hiện sóng: xung PWM rộng hẹp dần
    box34(d, 88, 30, 86, 6, 58, PALE, MID, DARK)
    d.rectangle([93, 40, 169, 82], fill=(30, 58, 48))
    for x in range(93, 170, 11):
        d.line([x, 40, x, 82], fill=(52, 86, 72))
    duty = 0.5 + 0.3 * math.sin(f / N * 2 * math.pi)
    period, pts = 24, []
    for x in range(95, 168):
        u = ((x - 95 + f * 3) % period) / period
        pts.append((x, 48 if u < duty else 72))
    d.line(pts, fill=(186, 222, 204), width=1)
    d.line([95, round(72 - 24 * duty), 167, round(72 - 24 * duty)], fill=ORANGE)   # điện áp trung bình
    for x in (96, 106):
        d.rectangle([x, 86, x + 5, 89], fill=LIGHT, outline=INK)
    d.rectangle([162, 85, 167, 89], fill=ORANGE, outline=INK)
    # động cơ nhìn chính diện, đĩa encoder quay
    cx, cy = 40, 62
    box34(d, cx - 22, cy + 22, 44, 5, 12, PALE, MID, DARK)
    d.ellipse([cx - 27, cy - 27, cx + 27, cy + 27], fill=LIGHT, outline=INK)
    a = f / N * 2 * math.pi / 4
    for k in range(12):
        t = a + k * math.pi / 6
        d.line([cx + 17 * math.cos(t), cy + 17 * math.sin(t), cx + 24 * math.cos(t), cy + 24 * math.sin(t)], fill=DARK, width=4)
    d.ellipse([cx - 13, cy - 13, cx + 13, cy + 13], fill=ORANGE, outline=INK)
    d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=PALE, outline=INK)
    d.line([cx, cy, cx + 4 * math.cos(a * 4), cy + 4 * math.sin(a * 4)], fill=INK)
    box(d, cx - 6, cy - 36, 12, 12, DARK)                          # mắt đọc encoder
    d.rectangle([cx - 2, cy - 29, cx + 1, cy - 27], fill=ORANGE if f % 2 else WHITE)
    wire(d, [(cx + 6, cy - 31), (74, cy - 31), (74, 52), (88, 52)], f, ORANGE)     # phản hồi về
    wire(d, [(88, 76), (74, 76), (74, cy + 8), (cx + 26, cy + 8)], f, BLUE)        # lệnh ra động cơ
    return img


def scene_code(f):
    img = Image.new('RGBA', (W, H))
    shadow(img, 18, 100, 178, 114)
    d = ImageDraw.Draw(img)
    # laptop
    box(d, 24, 24, 96, 66, DARK, 3)
    d.rectangle([28, 28, 115, 85], fill=(30, 58, 48))
    for k, (x, w, c) in enumerate(((32, 18, ORANGE), (38, 30, LIGHT), (38, 22, SKY), (44, 16, LIGHT), (38, 26, SKY), (32, 10, ORANGE))):
        y = 33 + k * 6
        d.rectangle([x, y, x + w - 1, y + 2], fill=c)
        if k == (f // 3) % 6 and f % 2 == 0:
            d.rectangle([x + w + 2, y - 1, x + w + 3, y + 3], fill=WHITE)
    # đáp ứng bước: vọt lố rồi bám giá trị đặt
    d.rectangle([73, 33, 111, 80], fill=LIGHT, outline=INK)
    for x in range(76, 109, 4):
        d.line([x, 46, x + 1, 46], fill=ORANGE)
    d.line([76, 36, 76, 76, 108, 76], fill=INK)
    pts = [(77 + i, round(76 - 30 * (1 - math.exp(-i / 6) * math.cos(i / 3.4)))) for i in range(31)]
    shown = pts[:19 + round(12 * min(1, (f % N) / (N * 0.6)))]
    d.line(shown, fill=BLUE, width=2)
    d.polygon([(18, 90), (126, 90), (132, 98), (12, 98)], fill=PALE, outline=INK)
    d.line([14, 96, 130, 96], fill=MID)
    d.rectangle([62, 92, 82, 94], fill=MID)
    # board nhận chương trình
    pcb(d, 144, 66, 34, 28)
    box(d, 154, 73, 13, 13, DARK)
    d.rectangle([145, 74, 150, 83], fill=PALE, outline=INK)
    d.rectangle([171, 71, 173, 73], fill=ORANGE if f % 8 < 4 else LIGHT)
    d.rectangle([171, 78, 173, 80], fill=(120, 220, 140) if f % 4 < 2 else LIGHT)
    wire(d, [(126, 93), (136, 93), (136, 80), (145, 80)], f, BLUE)
    return img


def tyre(d, cx, cy, f):
    d.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], fill=DARK, outline=INK)
    d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=LIGHT, outline=INK)
    a = f / 16 * 2 * math.pi
    for k in range(4):
        t = a + k * math.pi / 2
        d.line([cx, cy, cx + 5 * math.cos(t), cy + 5 * math.sin(t)], fill=MID)
    d.rectangle([cx - 1, cy - 1, cx + 1, cy + 1], fill=ORANGE)


def scene_vehicles(f):
    img = Image.new('RGBA', (W, H))
    a = f / 32 * 2 * math.pi
    shadow(img, 8, 96, 108, 110)
    shadow(img, 126, 96, 170, 104)
    d = ImageDraw.Draw(img)
    ox, oy = 18, 62 + (1 if f % 8 < 4 else 0)
    for cx in (ox + 20, ox + 60):                                  # hai bánh phía sau ló lên
        box(d, cx - 8, oy - 5, 16, 9, DARK, 2)
    box34(d, ox, oy, 80, 13, 17, LIGHT, PALE, MID)
    box34(d, ox + 14, oy - 8, 30, 7, 9, BLUE, NAVY, NAVY)          # board điều khiển
    box34(d, ox + 50, oy - 4, 20, 5, 7, PALE, MID, DARK)           # pin
    d.rectangle([ox + 68, oy + 19, ox + 72, oy + 21], fill=ORANGE if f % 4 < 2 else LIGHT)
    for cx in (ox + 15, ox + 65):
        tyre(d, cx, oy + 30, f)
    for k in range(3):                                             # vệt gió phía sau xe
        x = ox - 6 - (f + k * 3) % 8
        d.line([x - 5, oy + 10 + k * 8, x, oy + 10 + k * 8], fill=PALE)
    drone(d, 148 + round(3 * math.sin(a)), 46 + round(3 * math.sin(2 * a)), 0.82, f,
          (BLUE if f % 8 < 4 else SKY, ORANGE if f % 8 >= 4 else LIGHT))
    return img


def save(fn, name, n=N, suffix=''):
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
    path = OUT / f'{name}{suffix}.webp'
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=130, loop=0, lossless=True, method=6)
    if '--preview' in sys.argv:
        frames[2].save(Path(sys.argv[sys.argv.index('--preview') + 1]) / f'px-{name}.png')
    print(path.name, f'x{k}', path.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    for _k, _fn in enumerate((scene_parts, scene_principle, scene_code, scene_vehicles), 1):
        save(_fn, f'mc1-buoi{_k}', 32 if _fn is scene_vehicles else N)
