"""Vẽ các hình cho polygons/img. Chạy từ gốc site:  py -B polygons/art.py

Hình lớn 100 px, js/pixel.js thu về lưới ô vuông khi vẽ lên bảng chơi.
"""
import math
import pathlib

from PIL import Image, ImageDraw

OUT = pathlib.Path(__file__).resolve().parent / "img"
K = 8   # vẽ lớn gấp 8 rồi thu nhỏ
SHAPES = {
    "square": dict(body=[(9, 12), (90, 16), (87, 88), (8, 80)], base=(86, 125, 255), line=(43, 66, 168),
                   legs=[[(34, 84), (34, 97), (24, 97)], [(64, 86), (62, 97), (72, 97)]], face=(48, 50)),
    "triangle": dict(body=[(48, 7), (93, 86), (6, 90)], base=(255, 217, 74), line=(163, 122, 20),
                     legs=[[(36, 88), (36, 98), (27, 98)], [(64, 87), (64, 98), (73, 98)]], face=(49, 64)),
    "pentagon": dict(body=[(50, 6), (93, 42), (78, 88), (23, 90), (7, 44)], base=(86, 235, 150), line=(28, 128, 76),
                     legs=[[(36, 88), (32, 97), (24, 97)], [(66, 88), (68, 97), (76, 97)]], face=(50, 52)),
}


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def draw(kind, face):
    s = SHAPES[kind]
    im = Image.new("RGBA", (100 * K, 100 * K))
    d = ImageDraw.Draw(im)
    up = lambda pts: [(x * K, y * K) for x, y in pts]
    for leg in s["legs"]:
        d.line(up(leg), fill=s["line"], width=5 * K, joint="curve")
    d.polygon(up(s["body"]), fill=s["line"])
    cx = sum(x for x, _ in s["body"]) / len(s["body"])
    cy = sum(y for _, y in s["body"]) / len(s["body"])
    r = min(abs((x2 - x1) * (y1 - cy) - (x1 - cx) * (y2 - y1)) / math.dist((x1, y1), (x2, y2))
            for (x1, y1), (x2, y2) in zip(s["body"], s["body"][1:] + s["body"][:1]))
    inset = lambda px, dx=0, dy=0: [((x - cx) * (1 - px / r) + cx + dx, (y - cy) * (1 - px / r) + cy + dy) for x, y in s["body"]]
    # thân: mảng tối ở dưới bên phải, mảng sáng ở trên bên trái
    inner = Image.new("L", im.size)
    ImageDraw.Draw(inner).polygon(up(inset(6)), fill=255)
    skin = Image.new("RGBA", im.size, mix(s["base"], s["line"], .3) + (255,))
    sd = ImageDraw.Draw(skin)
    sd.polygon(up(inset(6, -6, -6)), fill=mix(s["base"], (255, 255, 255), .45))
    sd.polygon(up(inset(8, -1, -1)), fill=s["base"])
    im.paste(skin, (0, 0), inner)
    fx, fy = s["face"]
    ink = mix(s["line"], (0, 0, 0), .45)
    dot = lambda x, y, q: d.ellipse(up([(x - q, y - q), (x + q, y + q)]), fill=ink)
    for x in (fx - 17, fx + 17):
        if face == "blink":
            d.line(up([(x - 7, fy), (x + 7, fy)]), fill=ink, width=6 * K)
        else:
            dot(x, fy, 6.5)
    if face in ("yay", "blink"):
        d.arc(up([(fx - 10, fy - 6), (fx + 10, fy + 13)]), 10, 170, fill=ink, width=6 * K)
    elif face == "meh":
        d.line(up([(fx - 9, fy + 9), (fx + 9, fy + 9)]), fill=ink, width=6 * K)
    elif face == "sad":
        d.pieslice(up([(fx - 11, fy + 1), (fx + 11, fy + 31)]), 180, 360, fill=ink)
    elif face == "big":
        d.pieslice(up([(fx - 12, fy - 13), (fx + 12, fy + 20)]), 0, 180, fill=ink)
    return im.resize((100, 100), Image.LANCZOS)


def blocks(size, cell, colour):
    """Ảnh từ hàm màu, mỗi ô cell px một màu."""
    im = Image.new("RGBA", size)
    d = ImageDraw.Draw(im)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            d.rectangle([x, y, x + cell - 1, y + cell - 1], fill=colour(x + cell / 2, y + cell / 2))
    return im


def shade(x, y):
    r = math.hypot((x - 640) / 600, (y - 275) / 262)
    return (0, 0, 0, round(min(1, max(0, (r - .72) / .42)) * 10) * 23)


def box(x, y):
    """Ô tình bạn 200 x 200 chia múi theo góc."""
    edge = min(x, y, 200 - x, 200 - y) < 10
    hue = round(((math.degrees(math.atan2(y - 100, x - 100)) + 360) % 360) / 24) * 24
    c = Image.new("HSV", (1, 1), (round(hue / 360 * 255) % 256, 170 if edge else 85, 215 if edge else 242)).convert("RGB")
    return c.getpixel((0, 0)) + (255,)


def face_icon(mood):
    im = Image.new("RGBA", (13, 7))
    ink = (0, 0, 0, 150)
    for x, y in {"happy": [(0, 1), (1, 1), (0, 2), (1, 2), (11, 1), (12, 1), (11, 2), (12, 2), (4, 3), (4, 4), (5, 5), (6, 5), (7, 5), (8, 4), (8, 3)],
                 "sad": [(0, 1), (1, 1), (0, 2), (1, 2), (11, 1), (12, 1), (11, 2), (12, 2), (5, 2), (6, 2), (7, 2)]
                        + [(x, y) for x in range(4, 9) for y in (3, 4, 5)]}[mood]:
        im.putpixel((x, y), ink)
    return im.resize((39, 21), Image.NEAREST)


if __name__ == "__main__":
    for kind in ("square", "triangle"):
        for face in ("yay", "blink", "meh", "sad", "big"):
            draw(kind, face).save(OUT / f"{face}_{kind}.png", optimize=True)
    draw("pentagon", "big").save(OUT / "big_pentagon.png", optimize=True)
    blocks((1280, 550), 5, shade).save(OUT / "shade.png", optimize=True)
    blocks((200, 200), 4, box).save(OUT / "friendship.png", optimize=True)
    for mood in ("happy", "sad"):
        face_icon(mood).save(OUT / f"ds_{mood}.png", optimize=True)
