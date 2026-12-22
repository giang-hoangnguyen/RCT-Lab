"""Dựng phòng lab từ đồ họa LimeZu thành lab/room.png và lab/room-data.js.
Chạy từ thư mục site: py lab/build_room.py [--preview file.png]
Mọi hình và hoạt ảnh lấy nguyên từ hai gói LimeZu, không tự vẽ. Bố cục bàn có vách theo
Office_Design_2 của Modern Office (single đặt trên lưới 16 px, khung 32x48).
Văn phòng PI cắt nguyên phần dưới của Office_Design_2. Sân ngoài nhà ghép từ Modern Interiors.
Nguồn (để ngoài repo, assets-nguon/):
  limezu-office/  Modern Office Revamped
  limezu-full/    Modern Interiors bản full v41
Cả hai đã mua: dùng được cho cả dự án thương mại, không được phát tán lại gói; Modern Interiors bắt buộc ghi nguồn limezu.itch.io.
"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

LAB = Path(__file__).resolve().parent
ASSETS = LAB.parents[2] / 'assets-nguon'
OFF = ASSETS / 'limezu-office'
FULL = ASSETS / 'limezu-full'
THEME = FULL / '1_Interiors' / '16x16' / 'Theme_Sorter'
ANIM = FULL / '3_Animated_objects' / '16x16' / 'spritesheets'
UI = FULL / '4_User_Interface_Elements'

load = lambda p: Image.open(p).convert('RGBA')
office = load(OFF / 'Modern_Office_16x16.png')
rbo = load(OFF / '1_Room_Builder_Office' / 'Room_Builder_Office_16x16.png')
floors = load(FULL / '1_Interiors' / '16x16' / 'Room_Builder_subfiles' / 'Room_Builder_Floors_16x16.png')
theme = {n.split('_')[0]: load(THEME / f'{n}.png') for n in (
    '1_Generic_16x16', '2_LivingRoom_16x16', '5_Classroom_and_library_16x16', '9_Fishing_16x16',
    '14_Basement_16x16', '22_Museum')}

W, H = 480, 320
CELL = 8


def trim(im):
    box = im.getbbox()
    assert box, 'sprite rỗng'
    return im.crop(box)


def single(n):
    """Single Modern Office nguyên khung 32x48 (giữ vị trí trong khung)."""
    return load(OFF / '4_Modern_Office_singles' / '16x16' / f'Modern_Office_Singles_{n}.png')


o = lambda n: trim(single(n))
pick = lambda t, *r: trim(theme[t].crop(r))

# ---------- Cảnh ----------
NIGHT = rbo.getpixel((136, 8))                  # màu nền ngoài nhà của bộ Office
bg = Image.new('RGBA', (W, H), NIGHT)
props = []       # (base, x, y, ảnh)
solids = []      # hình chắn đường (x0, y0, x1, y1)
anims = []       # (dải frame, rộng, cao, số frame, x, y, base, fps, lệch pha)


def paste(im, x, y):
    bg.alpha_composite(im, (x, y))


def on_bg(im, mid, bottom):
    paste(im, round(mid - im.width / 2), bottom - im.height)


def prop(base, parts, solid=None):
    """parts: [(ảnh, x trái, y trên)] ghép thành một vật, xếp lớp theo base."""
    layer = Image.new('RGBA', (W + 64, H + 96))
    for im, x, y in parts:
        layer.alpha_composite(im, (x + 32, y + 48))
    b = layer.getbbox()
    props.append((base, b[0] - 32, b[1] - 48, layer.crop(b)))
    if solid:
        solids.append(solid)


def put(im, mid, bottom, solid=True, base=None, depth=8):
    """Một món đồ đứng trên sàn: tâm ngang mid, đáy bottom; chắn phần chân cao depth px."""
    x, y = round(mid - im.width / 2), bottom - im.height
    prop(bottom if base is None else base, [(im, x, y)],
         (x + 1, bottom - depth, x + im.width - 1, bottom) if solid else None)


def frames_of(name, n):
    sheet = load(ANIM / f'{name}.png')
    fw = sheet.width // n
    frames = [sheet.crop((i * fw, 0, (i + 1) * fw, sheet.height)) for i in range(n)]
    boxes = [f.getbbox() for f in frames if f.getbbox()]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    return [f.crop(box) for f in frames]


def strip_of(frames):
    w, h = frames[0].size
    out = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames):
        out.paste(f, (i * w, 0))
    return out, w, h, len(frames)


def anim(name, n, mid, bottom, fps, base=None, solid=None, phase=0):
    s, w, h, n = strip_of(frames_of(name, n))
    anims.append((s, w, h, n, round(mid - w / 2), bottom - h, bottom if base is None else base, fps, phase))
    if solid:
        solids.append(solid)


# ---------- Sàn, mặt tường, viền tường (gạch Room Builder) ----------
def floor(sheet, x0, y0, x1, y1, plain, top, left):
    for y in range(y0, y1, 16):
        for x in range(x0, x1, 16):
            src = top if y == y0 else left if x == x0 else plain
            t = sheet.crop((src[0], src[1], src[0] + 16, src[1] + 16))
            paste(t.crop((0, 0, min(16, x1 - x), min(16, y1 - y))), x, y)


def face(sy, x0, y, x1):
    """Mặt tường cao 32 px (đã có viền trắng phía trên)."""
    t = rbo.crop((16, sy, 32, sy + 32))
    for x in range(x0, x1, 16):
        paste(t.crop((0, 0, min(16, x1 - x), 32)), x, y)


HBAR, VBAR = rbo.crop((128, 16, 144, 22)), rbo.crop((121, 32, 128, 48))
BAR_FILL = HBAR.getpixel((8, 2))
bars = []
hbar = lambda x0, x1, y: bars.append(('h', x0, y, x1 - x0, 6))
vbar = lambda y0, y1, x: bars.append(('v', x, y0, 7, y1 - y0))


def build_bars():
    for kind, x, y, w, h in bars:
        tile = HBAR if kind == 'h' else VBAR
        seg = Image.new('RGBA', (w, h))
        for i in range(0, w if kind == 'h' else h, 16):
            seg.paste(tile, (i, 0) if kind == 'h' else (0, i))
        ImageDraw.Draw(seg).rectangle([0, 0, w - 1, h - 1], outline=HBAR.getpixel((8, 0)))
        paste(seg, x, y)
    for _, x, y, w, h in bars:                  # lấp ruột sau cùng để mối nối liền nhau
        paste(Image.new('RGBA', (w - 2, h - 2), BAR_FILL), x + 1, y + 1)


FACE_BRICK, FACE_WHITE = 144, 176
def px(n, x, y):
    """Đặt single (đã cắt viền) đúng toạ độ pixel đo được trong Office_Design_2."""
    paste(o(n), x, y)


# ---------- Trong nhà chiếm 3/4 chiều dài (x 0..360); sân là dải bên phải ----------
floor(floors, 360, 32, 480, 320, (80, 208), (80, 192), (64, 208))
floor(floors, 16, 256, 368, 320, (80, 208), (80, 208), (64, 208))
face(FACE_BRICK, 364, 0, 480)

# ---------- Lab (bố cục phần trên Office_Design_2, nới sang phải thành góc thư viện và họp) ----------
floor(rbo, 16, 32, 360, 160, (176, 96), (176, 80), (160, 96))
floor(rbo, 352, 104, 368, 136, (176, 96), (176, 96), (176, 96))         # cửa ra sân
face(FACE_WHITE, 12, 0, 364)

# ---------- Văn phòng PI: lõi cắt từ Office_Design_2, nới ngang 3/4 chiều dài bản đồ ----------
OF_PLAIN, OF_TOP, OF_LEFT = (224, 96), (224, 80), (208, 96)
floor(rbo, 16, 192, 368, 256, OF_PLAIN, OF_TOP, OF_LEFT)
face(FACE_BRICK, 12, 160, 368)
design = Image.open(OFF / '6_Office_Designs' / 'Office_Design_2.gif').convert('RGBA')
design = design.resize((design.width // 2, design.height // 2), Image.NEAREST)
paste(design.crop((56, 160, 248, 262)), 56, 160)
px(104, 114, 181); px(103, 210, 212)
for x0 in (48, 240):                                   # bỏ hai tường bên cũ của lõi
    face(FACE_BRICK, x0, 160, x0 + 16)
    floor(rbo, x0, 192, x0 + 16, 256, OF_PLAIN, OF_TOP, OF_PLAIN)
paste(rbo.crop((16, FACE_BRICK + 28, 32, FACE_BRICK + 32)), 96, 188)   # bỏ hai đống tiền
floor(rbo, 96, 192, 112, 208, OF_PLAIN, OF_TOP, OF_PLAIN)
floor(rbo, 80, 240, 112, 256, OF_PLAIN, OF_PLAIN, OF_PLAIN)
floor(rbo, 64, 208, 72, 240, OF_PLAIN, OF_PLAIN, OF_PLAIN)         # vệt bóng của tường bên cũ
face(FACE_BRICK, 12, 262, 304)                         # mặt ngoài tường văn phòng
floor(floors, 296, 192, 368, 320, (80, 208), (80, 192), (80, 208))     # sàn gỗ ban công

hbar(9, 367, 0)
vbar(0, 166, 9)
vbar(0, 104, 360); vbar(136, 166, 360)                 # chỉ lab có cửa ra sân
vbar(160, 262, 297)                                    # tường phải phòng PI, bên kia là ban công
hbar(9, 160, 160); hbar(192, 367, 160)
vbar(160, 262, 9)
hbar(9, 304, 256)
hbar(361, 480, 0)
vbar(0, 320, 473)
vbar(262, 320, 9)
hbar(9, 372, 312); hbar(404, 480, 312)                 # cổng vào sân
floor(rbo, 160, 160, 192, 192, OF_PLAIN, OF_PLAIN, OF_PLAIN)         # lối cửa đôi
floor(rbo, 160, 192, 192, 208, OF_PLAIN, OF_PLAIN, OF_PLAIN)
build_bars()

# ================= LAB: bàn có vách =================
TOP = [(2, [(235, 1), (136, 2), (236, 3)]), (5, [(229, 1), (139, 2), (230, 3)]), (8, [(231, 1), (128, 2), (232, 3)])]
BOTTOM = [(1, [(225, 1), (136, 2), (230, 3)]), (4, [(231, 1), (128, 2)]), (7, [(233, 1), (234, 3)]),
          (10, [(225, 1), (136, 2), (230, 3)])]
BACK_ITEMS = {0: [(237, 49, 38), (240, 66, 37)], 1: [(239, 33, 102), (243, 50, 103), (244, 65, 100), (238, 129, 102), (241, 146, 104)]}
cubicles = []
for row, (r, cols) in enumerate(((2, TOP), (6, BOTTOM))):
    back_ids, desk_ids = ((5, 12, 11), (210, 211, 212)) if row == 0 else ((73, 80, 79), (213, 214, 215))
    y = r * 16
    for i, (c, items) in enumerate(cols):
        back = [(single(n), (c + 1 + j) * 16, (r - 2) * 16) for j, n in enumerate(back_ids)]
        prop(y + 17, back + [(single(208), (c + 1) * 16, y), (single(209), (c + 3) * 16, y)]
             + ([(single(207), c * 16, y)] if i == 0 else []))
        parts = [(single(n), (c + 1 + j) * 16, y) for j, n in enumerate(desk_ids)]
        parts += [(single(n), (c + dc) * 16, y) for n, dc in items]
        prop(y + 48, parts, (c * 16 + 13, y + 14, (c + 4) * 16, y + 47))
        sx = (c + 2) * 16 + 8
        cubicles.append({'x': sx, 'y': y + 51, 'dir': 'up', 'pose': 'sit'})
        prop(y + 55, [(single(106), (c + 2) * 16, y + 16)], (sx - 7, y + 52, sx + 7, y + 60) if row == 0 else None)   # dãy dưới sát tường: không chắn lối đi
    prop(y + 18, [(o(n), x, yy) for n, x, yy in BACK_ITEMS[row]])
for x in (49, 145):                                                     # ghế phía sau dãy dưới
    put(o(102), x + 7, 111, solid=False)

# tường và góc phải của lab, đúng toạ độ trong thiết kế mẫu
px(165, 19, 3); px(170, 81, 7); px(114, 113, 10); px(171, 161, 7); px(163, 210, 9)
px(99, 192, 20); px(167, 210, 23)
paste(trim(office.crop((112, 200, 144, 234))), 130, 9)                  # kệ sách
prop(43, [(o(333), 34, 20)])
prop(38, [(o(173), 226, 8)], (226, 30, 240, 38))
prop(76, [(o(325), 211, 49)], (212, 62, 238, 76))
prop(167, [(o(98), 224, 139)], (225, 159, 239, 167))
put(o(320), 228, 102, depth=10)                                         # bàn cà phê
anim('animated_coffee', 6, 222, 92, 5, base=102.5)

# ================= VĂN PHÒNG PI: phần che khuất, vật cản, góc đọc =================
prop(250, [(design.crop((192, 237, 224, 256)), 192, 237)])              # mép bàn trước che chân người ngồi
solids.extend([(64, 190, 94, 206), (113, 196, 126, 204), (129, 190, 144, 246), (112, 222, 129, 240),
               (74, 214, 96, 234), (64, 244, 79, 256), (144, 190, 160, 198),
               (224, 192, 240, 200), (192, 208, 201, 240), (192, 238, 224, 256), (225, 244, 240, 256)])

LIB = pick('5', 0, 208, 48, 256)
put(LIB, 40, 208, depth=14)
put(LIB, 272, 208, depth=14)


def join(parts, down):
    """Ghép các mảnh sofa mô-đun của LimeZu theo chiều dọc (down) hoặc ngang."""
    w = max(p.width for p in parts) if down else sum(p.width for p in parts)
    h = sum(p.height for p in parts) if down else max(p.height for p in parts)
    out, at = Image.new('RGBA', (w, h)), 0
    for part in parts:
        out.paste(part, (0, at) if down else (at, 0))
        at += part.height if down else part.width
    return trim(out)


cut = lambda *r: theme['14'].crop(r)
SOFA_BACK = join([cut(112, 128, 128, 160), cut(144, 128, 160, 160)], False)      # 2 chỗ
SOFA_SIDE = join([cut(120, 64, 144, 96), cut(120, 112, 144, 128), cut(120, 112, 144, 128), cut(120, 96, 144, 112)], True)

# phòng PI: sofa 2 chỗ kê sát tường dưới, quay lưng ra, nhìn vào tủ sách; lưng ghế che thân người ngồi
prop(256, [(SOFA_BACK, 258, 256 - SOFA_BACK.height)], (258, 244, 290, 256))
read_seats = [{'x': 266 + 16 * i, 'y': 242, 'dir': 'up', 'pose': 'sit'} for i in range(2)]
put(o(98), 22, 228, depth=6)
put(o(100), 251, 254, depth=6)

# ================= SÂN NGOÀI: trang trọng, nhiều cây =================
TOPIARY, PALM = pick('1', 214, 456, 234, 488), pick('1', 210, 406, 238, 440)
BUSH, BIG_BUSH = pick('1', 112, 906, 128, 940), pick('1', 132, 904, 156, 940)
VINE = pick('22', 112, 624, 176, 666)
FLOWER_BLUE, FLOWER_PINK = pick('22', 112, 672, 176, 704), pick('22', 112, 704, 176, 736)

# giàn cây leo trên tường gạch phía bắc, hàng cây dọc tường ngoài
put(VINE, 422, 62, depth=14); put(BIG_BUSH, 378, 60, depth=8); put(TOPIARY, 464, 64)
put(PALM, 460, 106)


# ban công: vườn cây, cũng là chỗ đo cảm biến IoT cho cây
put(VINE, 336, 208, depth=14)
put(TOPIARY, 315, 244); put(PALM, 317, 288); put(BIG_BUSH, 350, 272)


def table(x, y, items):
    """Bàn gỗ dài 64 px, góc trái trên của khung single tại (x, y)."""
    parts = [(single(n), x + 16 * j, y) for j, n in enumerate((185, 186, 186, 187))]
    parts += [(o(n), x + dx, y + dy) for n, dx, dy in items]
    prop(y + 47, parts, (x + 2, y + 30, x + 62, y + 46))


def side_chair(x, bottom, facing, indoor=False):
    """Ghế nhìn nghiêng; trả về chỗ ngồi (dùng khung ngồi trái/phải của LimeZu)."""
    im = o({'right': 104, 'left': 103}[facing] if indoor else {'right': 110, 'left': 109}[facing])
    prop(bottom - 4, [(im, x - im.width // 2, bottom - im.height)], (x - 6, bottom - 6, x + 6, bottom))
    return {'x': x + (2 if facing == 'right' else -2), 'y': bottom - 1, 'dir': facing, 'pose': 'side'}


meet_seats, work_seats, tea_seats = [], [], []

# góc thư viện trong lab: kệ sách, sofa, bàn họp
put(LIB, 264, 52, depth=14); put(LIB, 312, 52, depth=14)
sofa_x, sofa_y = 360 - SOFA_SIDE.width, 103 - SOFA_SIDE.height
prop(sofa_y + 30, [(SOFA_SIDE, sofa_x, sofa_y)], (sofa_x + 2, sofa_y + 14, 360, 102))
rest_seats = [{'x': sofa_x + 9, 'y': sofa_y + 30 + 14 * i, 'dir': 'left', 'pose': 'side'} for i in range(4)]
table(268, 88, ((136, 10, 24), (153, 34, 30), (139, 48, 24)))
meet_seats += [side_chair(259, 134, 'right', indoor=True), side_chair(341, 134, 'left', indoor=True)]
for sx in (288, 312):                                                   # hai ghế quay lưng phía dưới bàn
    prop(143, [(single(106), sx - 8, 104)])
    meet_seats.append({'x': sx, 'y': 139, 'dir': 'up', 'pose': 'sit'})

# bàn trà ngoài sân
put(o(320), 420, 112, depth=8)
anim('animated_coffee', 6, 414, 102, 5, base=112.5, phase=2)
tea_seats += [side_chair(394, 112, 'right'), side_chair(447, 112, 'left')]

# bàn lắp ráp ngoài hiên: kê sát tường phải, chừa lối đi bên trái; hai người ngồi ghế dài nâu phía dưới bàn
table(406, 128, [(231, -4, 8), (154, 40, 28)])
BENCH = pick('14', 108, 220, 148, 248)
prop(178, [(BENCH.crop((0, 0, BENCH.width, 15)), 439 - BENCH.width // 2, 165)], (420, 172, 458, 180))   # cắt chân, vẽ trước người ngồi
work_seats += [{'x': sx, 'y': 179, 'dir': 'up', 'pose': 'sit'} for sx in (431, 447)]

pond = pick('22', 176, 743, 256, 800)
lilies = [(pick('22', cell, 803, cell + 14, 815), lx, ly) for lx, ly, cell in ((408, 214, 180), (440, 226, 196), (424, 210, 212))]
prop(194 + pond.height, [(pond, 390, 194)] + lilies, (392, 200, 468, 248))

# cây áp tường ngoài của văn phòng, góc cổng
for i, x in enumerate((44, 112, 180, 248, 316)):
    put(FLOWER_PINK if i % 2 else FLOWER_BLUE, x, 312, depth=12)
for x in (78, 146, 214, 282):
    put(BUSH, x, 304, depth=6)
put(TOPIARY, 356, 310); put(BIG_BUSH, 458, 310)
put(FLOWER_PINK, 438, 270, depth=12)

anim('animated_cat', 12, 428, 298, 3, base=296)
for name, x, y, phase in (('animated_butterfly_1_idle', 388, 46, 0), ('animated_butterfly_2', 448, 190, 2),
                          ('animated_butterfly_3', 214, 290, 1)):
    anim(name, 4, x, y, 7, base=1000, phase=phase)

# ---------- Cửa phòng PI: 5 khung đóng đến mở, lắp vào mặt tường phía lab ----------
leaf = load(ANIM / 'animated_door_4.png')
DOOR = {'x': 160, 'y': 160, 'w': 32, 'h': 32, 'n': 5}
door_strip = Image.new('RGBA', (32 * 5, 32))
for i in range(5):
    one = leaf.crop((16 * i, 0, 16 * i + 16, 32))
    for y in range(12, 32):                                             # cửa đôi không có trụ giữa khi đã mở
        if one.getpixel((13, y))[3] == 0:
            one.putpixel((14, y), (0, 0, 0, 0))
    door_strip.alpha_composite(one, (32 * i + 1, 0))                      # mỗi cánh có 1 px đệm hai bên: dồn lại cho khít
    door_strip.alpha_composite(one.transpose(Image.FLIP_LEFT_RIGHT), (32 * i + 15, 0))
lintel = bg.crop((128, 160, 144, 171))
prop(192, [(lintel, 160, 160), (lintel, 176, 160)])   # mảng tường trên khung cửa, người đi qua nằm phía sau

# ================= Đi lại =================
FLOORS = [(16, 34, 360, 159), (16, 192, 297, 256), (304, 194, 372, 312), (368, 40, 473, 312)]
DOORS = [(352, 104, 376, 136), (160, 154, 192, 196), (372, 300, 404, 320)]


def walk(c, r):
    x, y = c * CELL + CELL / 2, r * CELL + CELL / 2
    if not any(a <= x < c2 and b <= y < d for a, b, c2, d in FLOORS + DOORS):
        return False
    return not any(a - 3 <= x < c2 + 3 and b - 1 <= y < d + 3 for a, b, c2, d in solids)


COLS, ROWS = W // CELL, H // CELL + 2
grid = [''.join('.' if walk(c, r) else '#' for c in range(COLS)) for r in range(ROWS)]

S = lambda x, y, d='up', pose=None: {'x': x, 'y': y, 'dir': d, **({'pose': pose} if pose else {})}
spots = {
    'desk_SV': cubicles[:6],
    'corexy': cubicles[6:],
    'desk_PI': [S(214, 233, 'left', 'side')],
    'canh_ban_PI': [S(178, 232, 'right')],
    'tu_sach_PI': [S(272, 214)],
    'bang_trang': [S(96, 40), S(176, 40)],
    'tu_sach': [S(146, 46), S(312, 62)],
    'may_in': [S(222, 86)],
    'pantry': [S(232, 44), S(218, 114, 'right')],
    'ban_hop': meet_seats,
    'ban_lap_rap': work_seats,
    'ghe_doc': read_seats,
    'sofa': rest_seats,
    'tram_iot': [S(336, 222)],
    'san_thu': [S(396, 192, 'right'), S(456, 264, 'down')],
    'ban_cong': tea_seats + [S(380, 264, 'right')],
    'san': [S(396, 284, 'down'), S(420, 188, 'down')],
    'door': [S(388, 318)],
}


# mọi ghế phải đi tới được từ cửa
def nearest(x, y):
    c0, r0 = int(x) // CELL, int(y - 1) // CELL
    return min((abs(c - c0) + abs(r - r0), c, r) for r in range(ROWS) for c in range(COLS) if grid[r][c] == '.')


seen, stack = set(), [nearest(388, 280)[1:]]
while stack:
    c, r = stack.pop()
    if (c, r) in seen or not (0 <= c < COLS and 0 <= r < ROWS) or grid[r][c] != '.':
        continue
    seen.add((c, r))
    stack += [(c + 1, r), (c - 1, r), (c, r + 1), (c, r - 1)]
bad = [(name, seat, nearest(seat['x'], seat['y'])[0]) for name, seats in spots.items() for seat in seats
       if nearest(seat['x'], seat['y'])[1:] not in seen or nearest(seat['x'], seat['y'])[0] > 5]

# ================= Nhân vật: ghép lớp Character Generator =================
CG = FULL / '2_Characters' / 'Character_Generator'
PEOPLE = {  # id: (thân, mắt, trang phục, tóc, phụ kiện)
    'giang': (3, 1, '05_02', '02_07', '15_Glasses_01'),
    'anh':   (2, 2, '01_07', '04_04', None),
    'sang':  (3, 1, '10_02', '03_07', None),
    'triet': (7, 3, '04_01', '17_03', None),
    'khiet': (2, 1, '01_01', '16_04', '15_Glasses_04'),
    'hieu':  (3, 4, '17_01', '05_04', None),
}
layer = lambda kind, name: load(CG / kind / '16x16' / f'{name}.png').crop((0, 0, 896, 656))


def strip(body, eyes, outfit, hair, acc):
    """24 khung chạy, 24 khung đứng (phải, lên, trái, xuống, mỗi hướng 6), 12 đọc sách, 12 ngồi (phải, trái)."""
    im = layer('Bodies', f'Body_{body:02d}')
    for kind, name in (('Eyes', f'Eyes_{eyes:02d}'), ('Outfits', f'Outfit_{outfit}'), ('Hairstyles', f'Hairstyle_{hair}')):
        im.alpha_composite(layer(kind, name))
    if acc:
        im.alpha_composite(layer('Accessories', f'Accessory_{acc}'))
    reading = im.copy()
    reading.alpha_composite(layer('Books', 'Book_01'))
    rows = [(im, 2, 24), (im, 1, 24), (reading, 7, 12), (im, 4, 12)]
    out = Image.new('RGBA', (16 * 72, 32))
    x = 0
    for src, r, n in rows:
        out.paste(src.crop((0, r * 32, n * 16, r * 32 + 32)), (x, 0))
        x += n * 16
    return out


chars = {k: strip(*v) for k, v in PEOPLE.items()}


def avatar(strip_im):
    im = Image.new('RGBA', (20, 20), (232, 240, 250, 255))
    im.alpha_composite(strip_im.crop((42 * 16, 8, 43 * 16, 28)), (2, 0))
    ImageDraw.Draw(im).rectangle([0, 0, 19, 19], outline=(44, 33, 55, 255))
    return im.resize((80, 80), Image.NEAREST)


for name, im in chars.items():
    avatar(im).save(LAB.parent / 'assets' / 'members' / f'{name}.png', optimize=True)

# ---------- Bong bóng biểu cảm và mũi tên chọn (UI của LimeZu) ----------
emote_sheet = load(UI / 'UI_thinking_emotes_animation_16x16.png')
EMOTES = {  # icon trong config.json: ô đầu của cặp 2 khung
    'laptop': (32, 144), 'chip': (0, 64), 'printer': (0, 96), 'wrench': (64, 64), 'paper': (32, 64),
    'board': (32, 96), 'talk': (128, 96), 'coffee': (64, 80), 'zzz': (96, 80), 'tv': (96, 96), 'sun': (32, 128),
}
emote_strip = Image.new('RGBA', (32 * len(EMOTES), 16))
for i, (x, y) in enumerate(EMOTES.values()):
    emote_strip.paste(emote_sheet.crop((x, y, x + 32, y + 16)), (i * 32, 0))
gif = Image.open(UI / 'Animated_Spritesheets' / 'UI_arrow_pointing_down_16x16.gif')
arrow_frames = []
for i in range(gif.n_frames):
    gif.seek(i)
    arrow_frames.append(gif.convert('RGBA'))
arrow_strip, aw, ah, an = strip_of(arrow_frames)

# ================= Xuất =================
AW = max([W, arrow_strip.width, emote_strip.width] + [c.width for c in chars.values()]
         + [a[0].width for a in anims])
atlas = Image.new('RGBA', (AW, 4096))
atlas.paste(bg, (0, 0))
x, y, row = 0, H + 1, 0
out_props = []
for base, px0, py0, im in sorted(props, key=lambda p: -p[3].height):
    if x + im.width > AW:
        x, y, row = 0, y + row + 1, 0
    atlas.paste(im, (x, y))
    out_props.append([base, px0, py0, x, y, im.width, im.height])
    x, row = x + im.width + 1, max(row, im.height)
y += row + 1


def stack_strip(im):
    global y
    at_y = y
    atlas.paste(im, (0, y))
    y += im.height + 1
    return at_y


out_anims = [[0, stack_strip(s), fw, fh, n, ax, ay, base, fps, phase] for s, fw, fh, n, ax, ay, base, fps, phase in anims]
people = {name: stack_strip(im) for name, im in chars.items()}
ey = stack_strip(emote_strip)
emotes = {name: [i * 32, ey] for i, name in enumerate(EMOTES)}
arrow = [0, stack_strip(arrow_strip), aw, ah, an]
door = {**DOOR, 'sx': 0, 'sy': stack_strip(door_strip)}
atlas.crop((0, 0, AW, y)).save(LAB / 'room.png', optimize=True)
data = {'w': W, 'h': H, 'cell': CELL, 'props': out_props, 'grid': grid, 'spots': spots, 'people': people,
        'anims': out_anims, 'emotes': emotes, 'arrow': arrow, 'door': door}
(LAB / 'room-data.js').write_text(
    '/* Sinh bởi build_room.py, không sửa tay. Đồ họa: LimeZu (Modern Office, Modern Interiors). */\n'
    f'window.ROOM = {json.dumps(data, separators=(",", ":"))};\n', encoding='utf-8')
print('room.png', AW, y, len(out_props), 'props')

if '--preview' in sys.argv:
    out = bg.copy()
    items = [(base, im, px0, py0) for base, px0, py0, im in props]
    ids = list(chars)
    k = 0
    for name, seats in spots.items():
        if name in ('door', 'san'):
            continue
        for s in seats:
            strip_im = chars[ids[k % len(ids)]]
            pose = s.get('pose')
            fi = 24 + {'right': 0, 'up': 6, 'left': 12, 'down': 18}[s['dir']]
            top, h, off = (8, 19, 23) if pose == 'sit' else (8, 22, 22) if pose == 'sitdown' else (8, 24, 23)
            if pose == 'side':
                fi = 60 if s['dir'] == 'right' else 66
            items.append((s['y'], strip_im.crop((fi * 16, top, fi * 16 + 16, top + h)), s['x'] - 8, s['y'] - off))
            k += 1
    items.append((DOOR['y'], door_strip.crop((0, 0, 32, 32)), DOOR['x'], DOOR['y']))
    for strip_im, fw, fh, n, ax, ay, base, *_ in anims:
        items.append((base, strip_im.crop((0, 0, fw, fh)), ax, ay))
    for base, im, px0, py0 in sorted(items, key=lambda i: i[0]):
        layer_ = Image.new('RGBA', (W + 64, H + 96))
        layer_.alpha_composite(im, (px0 + 32, py0 + 48))
        out.alpha_composite(layer_.crop((32, 48, 32 + W, 48 + H)))
    if '--clean' in sys.argv:
        out = bg.copy()
        for base, im, px0, py0 in sorted([(b, i, a, c) for b, a, c, i in props]
                                         + [(a[6], a[0].crop((0, 0, a[1], a[2])), a[4], a[5]) for a in anims],
                                         key=lambda i: i[0]):
            layer_ = Image.new('RGBA', (W + 64, H + 96))
            layer_.alpha_composite(im, (px0 + 32, py0 + 48))
            out.alpha_composite(layer_.crop((32, 48, 32 + W, 48 + H)))
    out.resize((W * 3, H * 3), Image.NEAREST).convert('RGB').save(sys.argv[sys.argv.index('--preview') + 1])

assert not bad, f'không tới được: {bad}'
