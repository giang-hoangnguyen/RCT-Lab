"""Dựng đồ họa cho game drone: bg0..3.png (tường nền từng màn), sprites.png, art.js, assets/drone-game.webp.
Chạy từ thư mục site: py drone/build_art.py
Tường và đồ vật: LimeZu (Modern Interiors, Modern Office), chỉ cắt ghép, không vẽ thêm.
Màn 4: chủ đề Hospital. Drone: hàm drone() của ảnh đề tài quadrone trong lab/build_art.py."""
import json
import re
import sys
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
sys.path.insert(0, str(SITE / 'lab'))
import build_art as art  # noqa: E402

ASSETS = SITE.parents[1] / 'assets-nguon'
OFF, FULL = ASSETS / 'limezu-office', ASSETS / 'limezu-full'
INT = FULL / '1_Interiors/16x16'
load = lambda p: Image.open(p).convert('RGBA')
walls = load(INT / 'Room_Builder_subfiles/Room_Builder_Walls_16x16.png')
floors = load(INT / 'Room_Builder_subfiles/Room_Builder_Floors_16x16.png')
rbo = load(OFF / '1_Room_Builder_Office/Room_Builder_Office_16x16.png')
office = load(OFF / 'Modern_Office_16x16.png')
generic = load(INT / 'Theme_Sorter/1_Generic_16x16.png')
jail = load(INT / 'Theme_Sorter/18_Jail_16x16.png')
film = load(INT / 'Theme_Sorter/23_Television_and_Film_Studio.png')
FOLDER = {p.name.split('_')[0]: p for p in (INT / 'Theme_Sorter_Singles').iterdir() if p.is_dir()}
FILES = {k: {int(re.findall(r'\d+', f.stem)[-1]): f for f in p.glob('*.png')} for k, p in FOLDER.items()}

trim = lambda im: im.crop(im.getbbox())
s = lambda theme, n: trim(load(FILES[str(theme)][n]))
o = lambda n: trim(load(OFF / '4_Modern_Office_singles/16x16' / f'Modern_Office_Singles_{n}.png'))
cut = lambda im, *r: trim(im.crop(r))


def anim(name, n):
    sheet = load(FULL / '3_Animated_objects/16x16/spritesheets' / f'animated_{name}.png')
    fw = sheet.width // n
    fr = [sheet.crop((i * fw, 0, (i + 1) * fw, sheet.height)) for i in range(n)]
    b = [f.getbbox() for f in fr if f.getbbox()]
    box = (min(q[0] for q in b), min(q[1] for q in b), max(q[2] for q in b), max(q[3] for q in b))
    return [f.crop(box) for f in fr]


def stack(*rows, gap=0, lap=0):
    """Chồng các hàng từ trên xuống; mỗi hàng là một ảnh hoặc danh sách ảnh đặt cạnh nhau (đáy bằng nhau)."""
    ims = []
    for row in rows:
        row = row if isinstance(row, list) else [row]
        im = Image.new('RGBA', (sum(i.width for i in row) + 3 * (len(row) - 1), max(i.height for i in row)))
        x = 0
        for i in row:
            im.alpha_composite(i, (x, im.height - i.height)); x += i.width + 3
        ims.append(im)
    out = Image.new('RGBA', (max(i.width for i in ims), sum(i.height for i in ims) + (gap - lap) * (len(ims) - 1)))
    y = 0
    for i in ims:
        out.alpha_composite(i, ((out.width - i.width) // 2, y)); y += i.height + gap - lap
    return out


shelf = cut(load(INT / 'Theme_Sorter/5_Classroom_and_library_16x16.png'), 0, 208, 48, 256)
rack = cut(jail, 128, 328, 160, 368)
screens = cut(jail, 64, 250, 128, 296)
window = cut(generic, 162, 692, 190, 716)
curtain = [cut(generic, x, 774, x + 38, 800) for x in (84, 132, 180)]
ac = office.crop((178, 178, 206, 193))
board2 = cut(office, 144, 230, 176, 255)
truss = cut(film, 164, 4, 252, 17)

pack = s(19, 54)                                                              # thùng hàng drone chở ở màn 4
# ---------- Đồ vật phải tránh. Đứng: đáy chạm sàn. Treo: mép dưới do sim.js đặt ----------
cuckoo = anim('cuckoo_clock', 10)
balloons = [anim(f'party_balloon_{c}', 5) for c in ('red', 'yellow', 'blue')]
OBJ = {
    # phòng khách, phòng đọc
    'tusach': stack([s(22, 52), s(2, 16), s(22, 51)], shelf, lap=5),
    'dongho': [stack(s(22, 113), c, gap=3) for c in cuckoo],
    'tuao': stack(s(5, 34), s(2, 37), lap=4),
    'tranhdoi': stack([s(22, 116), s(22, 109)]),
    'beca': [stack(f, s(2, 37), lap=4) for f in anim('fishtank_orange', 8)],
    'tranh': stack(s(22, 119), [s(22, 100), s(22, 106)], gap=3),
    'giasach': stack([s(5, 35), s(2, 15)], [s(5, 71), s(5, 72)], lap=4),
    # lớp học, phòng nhạc, bảo tàng
    'tulop': stack([s(5, 34), s(2, 15)], [s(5, 57), s(5, 57)], lap=4),
    'bang': stack(s(5, 33), [s(5, 31), s(5, 32)], [s(5, 36), s(5, 36)], gap=4),
    'bandocao': stack(s(5, 31), s(5, 32), gap=3),
    'dan': stack(s(22, 45), s(6, 196), lap=6),
    'loa': stack(truss, [s(6, 109), s(6, 110)], [s(6, 100), s(6, 96), s(6, 102)], gap=3),
    'tranhlon': stack(s(22, 121), s(22, 115), s(22, 111), gap=4),
    'binhgom': stack([s(22, 57), s(22, 60)]),
    # văn phòng, tường ngoài trời
    'maychu': stack([s(2, 16), s(2, 16)], [rack, rack], lap=4),
    'manhinh': stack(ac, screens, gap=4),
    'kevp': stack([s(2, 15), s(2, 16)], [shelf], lap=5),
    'cuaso': stack([curtain[0], curtain[0]], [curtain[0], curtain[0]], gap=8),
    'bongbay': [stack([b[f] for b in balloons]) for f in range(5)],
    'caykieng': stack([s(2, 13), s(2, 14), s(2, 13)]),
    # bệnh viện
    'thung': pack,
    'tuthuoc': stack([s(19, 54), s(19, 54)], [s(19, 57), s(19, 60)], lap=4),
    'bienbao': stack([s(19, 265)], [s(19, 241), s(19, 242)], gap=3),
    'xelay': s(19, 339),
    'giuong': stack([s(19, 53)], [s(19, 353)], lap=3),
    'manhinhkham': stack([s(19, 168), s(19, 168)], [s(19, 122)], gap=3),
    'mayct': s(19, 240),
    'tutreo': stack([s(19, 540), s(19, 542)]),
    'maynuoc': stack([s(19, 55), s(19, 54)], [s(19, 106), s(19, 118)], lap=5),
    'xegiao': s(19, 338),
    'bienloi': stack([s(19, 266), s(19, 120)], [s(19, 372), s(19, 335)], gap=3),
    'chaucay': stack([s(19, 70), s(19, 71), s(19, 70)]),
}
if '--sizes' in sys.argv:
    for k, v in OBJ.items():
        v = v[0] if isinstance(v, list) else v
        print(k, v.size, round(v.height / 24, 2))

# ---------- Tường nền từng màn. Gốc x = 0 của thế giới nằm ở cột X0; 60 px ứng với 1 giây ----------
H, BASE, X0, PX = 184, 174, 100, 60
SIM = (HERE / 'sim.js').read_text(encoding='utf-8')
TIMES = [float(t) for t in re.findall(r'\{ T: ([\d.]+)', SIM)]
wall = lambda col, row: ((80 + 176 * col, row * 32), (16 + 176 * col, row * 32 + 16))
floor_tile = lambda x, y: floors.crop((x, y, x + 16, y + 16))
bar = rbo.crop((121, 32, 128, 48))


def backdrop(T, scenes, decor, obs):
    w = round(X0 + T * PX + 460)
    im = Image.new('RGBA', (w, H))
    for k, (t0, tile, _) in enumerate(scenes):
        a = 0 if k == 0 else round(X0 + t0 * PX)
        b = w if k + 1 == len(scenes) else round(X0 + scenes[k + 1][0] * PX)
        (mx, my), (bx, by) = tile
        mid, foot = walls.crop((mx, my, mx + 16, my + 16)), walls.crop((bx, by, bx + 16, by + 16))
        part = Image.new('RGBA', (b - a, H))
        for x in range(0, b - a, 16):
            for y in range(BASE - 192, BASE - 16, 16):
                part.paste(mid, (x, y))
            part.paste(foot, (x, BASE - 16))
        im.paste(part, (a, 0))
    for t, y, thing in decor:                                   # y None: đứng trên sàn; chồng lên đồ phải tránh hoặc vách thì bỏ
        x, y = round(X0 + t * PX - thing.width / 2), BASE + 1 - thing.height if y is None else y
        hit = any(x < b + 8 and x + thing.width > a - 8 and y < d + 8 and y + thing.height > c - 8 for a, c, b, d in obs)
        if not hit and not any(x - 6 < X0 + t0 * PX < x + thing.width + 6 for t0, *_ in scenes[1:]):
            im.alpha_composite(thing, (x, y))
    im = Image.blend(im, Image.new('RGBA', im.size, (255, 250, 240, 255)), 0.42)   # nền nhạt để đồ phải tránh nổi lên
    d = ImageDraw.Draw(im)
    d.rectangle([0, BASE, w, H], fill=(178, 166, 148, 255))
    d.line([0, BASE, w, BASE], fill=art.INK)
    for t0, *_ in scenes[1:]:
        x = round(X0 + t0 * PX)
        for y in range(0, BASE, 16):
            im.paste(bar, (x - 3, y))
    return im.convert('RGB').quantize(160, dither=Image.Dither.NONE)


OBS = [[(float(a), k, float(z) if z else None) for a, k, z in re.findall(r"\[([\d.]+), '(\w+)'(?:, ([\d.]+))?\]", row)] for row in re.findall(r'obs: (.*)', SIM)[1:]]


def place(t, k, low):
    """Hình của đồ phải tránh và khung [trái, trên, phải, dưới] trong ảnh nền."""
    im = OBJ[k][0] if isinstance(OBJ[k], list) else OBJ[k]
    x, y = round(X0 + t * PX - im.width / 2), BASE + 2 - im.height if low is None else round(BASE - low * 24 - im.height)
    return im, (x, y, x + im.width, y + im.height)


win3 = stack([window, window, window])
BG = [
    ([(0, wall(0, 7), ''), (8.98, wall(0, 11), '')],
     [(-0.6, 50, win3), (0.9, None, s(2, 107)), (2.3, 52, win3), (2.4, None, s(2, 58)), (3.7, None, s(2, 87)), (4.7, None, s(2, 18)), (4.6, 48, s(22, 118)),
      (6.6, 40, window), (10.9, None, s(2, 87)), (12.6, 40, stack([window, window])), (16.6, 50, win3), (17.6, None, shelf), (19, None, s(2, 18)), (20.4, None, shelf), (20.4, 56, s(22, 116))]),
    ([(0, wall(2, 13), ''), (9.4, wall(1, 6), ''), (13.7, wall(2, 10), '')],
     [(-0.4, 50, win3), (1.2, None, s(5, 25)), (2.7, 44, win3), (4.7, None, s(5, 9)), (5.4, None, s(5, 11)), (7.7, None, s(6, 25)), (9.0, None, s(5, 39)), (10.5, 54, win3),
      (15.6, None, s(22, 131)), (16.4, None, s(22, 256)), (21, None, s(22, 360)), (21, 40, s(22, 119)), (23, None, s(22, 58)), (24.4, None, s(22, 257)), (24.6, 40, s(22, 109)), (26.4, None, s(22, 57))]),
    ([(0, wall(2, 3), ''), (12.5, wall(0, 8), '')],
     [(-0.4, 50, win3), (1.2, None, o(325)), (2.3, 44, win3), (3.0, None, o(173)), (5.5, 14, ac), (5.8, None, o(320)), (6.6, 60, board2), (9.5, None, o(98)), (11.8, None, o(325)), (11.9, 14, ac),
      (13.4, 60, curtain[1]), (14.2, None, s(2, 13)), (16.5, None, s(2, 13)), (17.7, 60, curtain[1]), (18, None, s(2, 14)), (20.6, 50, curtain[1]), (23, 60, curtain[1]), (23.4, None, s(2, 14)), (25, 60, curtain[1]), (25.4, None, s(2, 13)), (27, 60, curtain[1]), (27.4, None, s(2, 13))]),
    ([(0, wall(1, 15), ''), (9.8, wall(0, 3), ''), (17.6, wall(1, 15), '')],
     [(-0.4, 50, win3), (0.9, None, s(19, 142)), (1.6, 60, s(19, 49)), (4.4, None, s(19, 354)), (9.0, None, s(19, 196)), (9.0, 40, s(19, 335)), (10.3, None, s(19, 316)), (12.6, None, s(19, 545)), (13.4, 60, s(19, 48)), (13.7, None, s(19, 339)),
      (16.5, None, s(19, 208)), (16.8, 50, win3), (18.2, None, s(19, 192)), (20.6, None, s(19, 208)), (23, None, s(19, 354)), (23, 50, win3), (24.6, None, s(19, 194)), (26, None, s(19, 355)), (26.2, 50, win3), (28, None, s(19, 209))]),
]
bgs = []
for i, ((scenes, decor), T) in enumerate(zip(BG, TIMES)):
    im = backdrop(T, scenes, decor, [place(*o)[1] for o in OBS[i]])
    im.save(HERE / f'bg{i}.png', optimize=True)
    bgs.append(im.convert('RGBA'))

# ---------- Bảng sprite ----------
layers = []
for f in range(4):
    im = Image.new('RGBA', (64, 40))
    art.drone(ImageDraw.Draw(im), 32, 22, 0.42, f, (art.BLUE if f < 2 else art.SKY, art.ORANGE if f >= 2 else art.LIGHT))
    layers.append(im)
b = [im.getbbox() for im in layers]
box = (min(q[0] for q in b), min(q[1] for q in b), max(q[2] for q in b), max(q[3] for q in b))
items = {'drone': [im.crop(box) for im in layers]}
items.update({k: v if isinstance(v, list) else [v] for k, v in OBJ.items()})
SHEET, pos, x, y, row = 520, {}, 0, 0, 0
for name, fr in items.items():
    w = sum(i.width for i in fr)
    if x + w > SHEET:
        x, y, row = 0, y + row + 1, 0
    pos[name] = [x, y, fr[0].width, fr[0].height, len(fr)]
    x += w + 1
    row = max(row, fr[0].height)
sheet = Image.new('RGBA', (SHEET, y + row))
for name, fr in items.items():
    for i, im in enumerate(fr):
        sheet.paste(im, (pos[name][0] + i * im.width, pos[name][1]))
sheet.save(HERE / 'sprites.png', optimize=True)
(HERE / 'art.js').write_text('/* Tạo tự động bởi build_art.py: [x, y, rộng, cao, số khung]. Đồ họa: LimeZu, limezu.itch.io */\n(typeof window !== "undefined" ? window : globalThis).DRONE_ART = '
                             + json.dumps(pos, separators=(',', ':')) + ';\n', encoding='utf-8', newline='\n')

# ---------- Ảnh ở mục Lớp học: phòng khách màn 1, drone bay trên tủ, sắp qua dưới tranh ----------
card = bgs[0].copy()
for ob in OBS[0][:3]:
    im, (x, y, *_) = place(*ob)
    card.alpha_composite(im, (x, y))
d, dx, dy = ImageDraw.Draw(card), round(X0 + 5.1 * PX), BASE - 62
for x in range(round(X0 + 3 * PX), dx - 10, 5):
    d.rectangle([x, dy - 7, x + 1, dy - 6], fill=(217, 102, 31, 255))
im = items['drone'][0]
card.alpha_composite(im, (dx - im.width // 2, dy - im.height))
x = 331
card.crop((x, H - 160, x + 240, H)).convert('RGB').resize((1200, 800), Image.NEAREST).save(SITE / 'assets/drone-game.webp', lossless=True)
print([im.size for im in bgs], sheet.size, [p.stat().st_size // 1024 for p in sorted(HERE.glob('*.png'))], 'KB')
