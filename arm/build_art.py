"""Dựng đồ họa cho game cánh tay robot: bg0..4.png (bối cảnh), sprites.png, art.js, assets/arm-game.webp.
Chạy từ thư mục site: py arm/build_art.py   (ảnh thẻ cần Node để gọi robot.js)
Bối cảnh và đồ vật: LimeZu (Modern Interiors), chỉ cắt ghép, không vẽ thêm.
Tay máy và băng tải nằm ở robot.js, riêng đế vẽ ở đây."""
import json
import math
import re
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
sys.path.insert(0, str(SITE / 'lab'))
import build_art as art  # noqa: E402

INT = SITE.parents[1] / 'assets-nguon/limezu-full/1_Interiors/16x16'
load = lambda p: Image.open(p).convert('RGBA')
walls = load(INT / 'Room_Builder_subfiles/Room_Builder_Walls_16x16.png')
floors = load(INT / 'Room_Builder_subfiles/Room_Builder_Floors_16x16.png')
FOLDER = {p.name.split('_')[0]: p for p in (INT / 'Theme_Sorter_Singles').iterdir() if p.is_dir()}
FILES = {k: {int(re.findall(r'\d+', f.stem)[-1]): f for f in p.glob('*.png')} for k, p in FOLDER.items()}
trim = lambda im: im.crop(im.getbbox())
s = lambda theme, n: trim(load(FILES[str(theme)][n]))


def join(theme, *ns):                                    # ghép các mảnh nối tiếp của cùng một món đồ
    parts = [s(theme, n) for n in ns]
    out = Image.new('RGBA', (sum(p.width for p in parts), max(p.height for p in parts)))
    x = 0
    for p in parts:
        out.paste(p, (x, 0))
        x += p.width
    return out


OBJ = {
    # kho hàng
    'thung': s(19, 53), 'cuuhoa': s(19, 52), 'xo': s(16, 241),
    # siêu thị
    'gio1': s(16, 118), 'gio2': s(16, 119), 'gio3': s(16, 125), 'banh1': s(16, 242), 'banh2': s(16, 243),
    # phòng thí nghiệm
    'lo1': s(19, 203), 'lo2': s(19, 207), 'cau': s(5, 34), 'noi': s(19, 466),
    # nhà kính
    'hoa1': s(16, 441), 'hoa2': s(16, 443), 'hoa3': s(16, 445), 'hoa4': s(16, 442), 'sen1': s(16, 455), 'sen2': s(16, 458), 'lo3': s(16, 476), 'lo4': s(16, 477),
    # nhà bếp
    'mon1': s(12, 384), 'mon2': s(12, 386), 'mon3': s(12, 389), 'mon4': s(12, 214), 'mon5': s(12, 402), 'mon6': s(12, 201),
    # vật cản
    'can': s(22, 27),
}

# ---------- Bối cảnh: tường, sàn, rồi đồ đạc; làm nhạt để tay máy và đồ gắp nổi lên ----------
W, H, BASE, MID = 520, 190, 174, 260
FADE = .42


def scene(col, row, floor, decor, bands=None):
    """bands = (hàng màu phần trên, dải giữa, hàng màu phần dưới, độ cao phần dưới): kéo giãn tường có sọc cho cao bằng cảnh."""
    im = Image.new('RGBA', (W, H))
    front = walls.crop((16 + 176 * col, row * 32, 32 + 176 * col, row * 32 + 32))
    line = lambda n, h: front.crop((0, n, 16, n + 1)).resize((16, h), Image.NEAREST)
    tile = floors.crop((floor[0] * 64 + 16, floor[1] * 32 + 16, floor[0] * 64 + 32, floor[1] * 32 + 32))
    for x in range(0, W, 16):
        if bands:
            up, (a, b), lo, high = bands
            im.paste(line(up, BASE - high), (x, 0))
            im.paste(line(lo, high), (x, BASE - high))
            im.paste(front.crop((0, a, 16, b)), (x, BASE - high - (b - a)))
            im.paste(front.crop((0, 28, 16, 32)), (x, BASE - 4))
        else:
            for y in range(BASE - 16 * 12, BASE, 16):
                im.paste(walls.crop((80 + 176 * col, row * 32, 96 + 176 * col, row * 32 + 16)), (x, y))
            im.paste(front.crop((0, 16, 16, 32)), (x, BASE - 16))
        im.paste(tile, (x, BASE))
    for x, y, thing in decor:                            # y là đáy món đồ; None: đứng trên sàn
        im.alpha_composite(thing, (x, (BASE + 2 if y is None else y) - thing.height))
    im = Image.blend(im, Image.new('RGBA', im.size, (255, 250, 240, 255)), FADE)
    ImageDraw.Draw(im).line([0, BASE, W, BASE], fill=(120, 116, 128, 255))
    return im


glass = join(16, 154, 155)
flip = lambda im: im.transpose(Image.FLIP_LEFT_RIGHT)
row = lambda x, y, step, things: [(x + i * step, y, t) for i, t in enumerate(things)]
F = lambda n: s(16, n)
K = lambda n: s(12, n)
gate = Image.new('RGBA', (124, 48))                      # cửa cuốn kho: mép trái, giữa, mép phải
for gx, part in ((0, s(19, 259)), (32, s(19, 260)), (62, s(19, 260)), (92, flip(s(19, 259)))):
    gate.paste(part, (gx, 0))
rack = [s(19, 57), s(19, 60)]
aisle = join(16, 98, 103, 100, 105, 101, 102, 99)
beam = lambda n: join(16, 369, *[370] * n, 371)          # kệ treo dài
BG = [
    # kho hàng: tường gạch, cửa cuốn, kệ sắt hai tầng, thùng giấy
    scene(0, 8, (3, 17), [*row(22, 44, 100, [glass] * 5),
                          (14, None, gate), (142, None, s(19, 55)), (46, 110, s(19, 244)), (84, 110, s(19, 244)), (146, 122, s(19, 52)),
                          (354, None, s(19, 54)), *row(374, None, 30, [rack[1], rack[0], rack[1], rack[0]]), (496, None, s(19, 55)),
                          *row(374, 120, 30, [rack[0], rack[1], rack[1], rack[0]]), (368, 128, beam(6))]),
    # siêu thị: kệ hàng, quầy hoa quả, tủ mát, bảng giảm giá
    scene(0, 3, (1, 14), [(22, None, aisle), *row(26, 114, 18, [F(409), F(412), F(414), F(410), F(413), F(415)]), (18, 121, beam(5)),
                          *row(362, None, 28, [F(60), F(70), F(75), F(60), F(70)]), *row(372, 118, 44, [s(19, 268)] * 3),
                          *row(36, 50, 62, [F(94), F(95), F(96), F(94), F(97), F(95), F(96), F(94)])], (12, (26, 27), 12, 60)),
    # phòng thí nghiệm: máy phân tích, tủ hóa chất, màn hình
    scene(1, 15, (2, 16), [(18, None, s(19, 549)), (54, None, s(19, 545)), (94, None, s(19, 316)), (128, None, s(19, 346)),
                           (360, None, s(19, 315)), (394, None, s(19, 544)), (434, None, s(19, 338)), (468, None, s(19, 549)),
                           *row(56, 104, 24, [s(19, 538)] * 4), *row(368, 104, 24, [s(19, 538)] * 4),
                           (30, 70, s(19, 241)), (476, 70, s(19, 242)), *row(66, 52, 150, [glass] * 3)], (10, (17, 20), 23, 58)),
    # nhà kính: vách kính, giá hoa, cây trồng chậu
    scene(2, 13, (1, 16), [*[g for k in range(5) for g in row(12, 24 + 24 * k, 62, [glass] * 8)],
                           (14, None, F(452)), (50, None, F(427)), (86, None, F(425)), (118, None, F(431)),
                           (352, None, F(434)), (372, None, F(428)), (408, None, F(463)), (444, None, F(427)), (480, None, F(450))], (10, (16, 18), 22, 46)),
    # nhà bếp: tủ lạnh, bếp, lò, chạn bát, đồ treo tường
    scene(0, 12, (0, 12), [(16, None, K(162)), (50, None, K(159)), *row(82, None, 17, [K(94), K(98), K(94)]), (84, BASE - 13, K(133)), (138, None, K(150)), (138, BASE - 60, K(157)), (160, None, K(114)),
                           (352, None, K(153)), (352, BASE - 60, K(157)), *row(374, None, 17, [K(112), K(116), K(118), K(114)]), (392, BASE - 14, K(146)), (450, None, K(192)), (484, None, K(163)),
                           *row(20, 96, 40, [K(268), K(270), K(271)]), *row(86, 112, 24, [K(376), K(377), K(378)]), *row(376, 112, 24, [K(377), K(378), K(376)]), *row(40, 58, 146, [glass] * 4)], (10, (17, 20), 23, 58)),
]
for i, im in enumerate(BG):
    im.convert('RGB').quantize(160, dither=Image.Dither.NONE).save(HERE / f'bg{i}.png', optimize=True)

# ---------- Đế tay máy: mâm bắt sàn, thân trụ, cổ xoay ----------
INK, DARK, MIDC, GREY, PALE, LIGHT, WHITE = art.INK, art.DARK, art.MID, art.GREY, art.PALE, art.LIGHT, art.WHITE
CAM = [(176, 84, 44), (222, 118, 54), (243, 153, 82), (255, 203, 146)]
base = Image.new('RGBA', (48, 46))
bp = base.load()


def drum(x0, x1, y0, y1, tones, curve):                  # khối trụ nhìn hơi từ trên: sáng bên trái, đáy cong
    cx, r = (x0 + x1) / 2, (x1 - x0) / 2
    for xx in range(x0, x1 + 1):
        u = (xx - cx) / r
        dip = round(curve * math.sqrt(max(0, 1 - u * u)))
        c = tones[1] if u < -.72 else tones[3] if u < -.4 else tones[2] if u < .1 else tones[1] if u < .6 else tones[0]
        for yy in range(y0 + dip, y1 + dip + 1):
            edge = xx in (x0, x1) or yy == y1 + dip
            bp[xx, yy] = (*(INK if edge else c), 255)
        for yy in range(y0 - dip, y0 + dip + 1):         # mặt trên hình bầu dục
            bp[xx, yy] = (*(INK if yy in (y0 - dip, y0 + dip) or xx in (x0, x1) else tones[3]), 255)


XAM, BAC = [DARK, MIDC, GREY, PALE], [GREY, PALE, LIGHT, WHITE]
drum(2, 45, 36, 40, XAM, 4)
for bx in (8, 16, 31, 39):                               # bu lông trên mâm
    bp[bx, 37 if bx in (8, 39) else 38] = (*INK, 255)
drum(10, 37, 23, 34, BAC, 3)
for xx in range(11, 37):                                 # dải cam quanh thân
    u = (xx - 23.5) / 13.5
    dip = round(3 * math.sqrt(max(0, 1 - u * u)))
    for yy in (29, 30, 31):
        bp[xx, yy + dip] = (*(CAM[2] if u < -.3 else CAM[1] if u < .5 else CAM[0]), 255)
drum(13, 34, 15, 20, XAM, 2)
for yy in range(0, 17):                                  # cổ xoay ôm lấy khớp 1
    hw = 7 + yy * .22
    for xx in range(48):
        u = (xx - 23.5) / hw
        if abs(u) <= 1:
            bp[xx, yy] = (*(INK if abs(xx - 23.5) > hw - 1.1 else CAM[1] if u < -.5 else CAM[2] if u < 0 else CAM[1] if u < .5 else CAM[0]), 255)
stand = trim(base)

# ---------- Tờ hình ----------
items = {'de': [stand], **{k: [v] for k, v in OBJ.items()}}
SHEET, pos, x, y, high = 256, {}, 0, 0, 0
for name, fr in items.items():
    w = sum(i.width for i in fr)
    if x + w > SHEET:
        x, y, high = 0, y + high + 1, 0
    pos[name] = [x, y, fr[0].width, fr[0].height, len(fr)]
    x += w + 1
    high = max(high, fr[0].height)
sheet = Image.new('RGBA', (SHEET, y + high))
for name, fr in items.items():
    for i, im in enumerate(fr):
        sheet.paste(im, (pos[name][0] + i * im.width, pos[name][1]))
sheet.save(HERE / 'sprites.png', optimize=True)
(HERE / 'art.js').write_text('/* Tạo tự động bởi build_art.py: [x, y, rộng, cao, số khung]. Đồ họa: LimeZu, limezu.itch.io */\n(typeof window !== "undefined" ? window : globalThis).ARM_ART = '
                             + json.dumps(pos, separators=(',', ':')) + ';\n', encoding='utf-8', newline='\n')

# ---------- Ảnh thẻ: tay máy gắp chậu hoa trên băng tải trong nhà kính ----------
CW, CH, OX = 240, 160, 92
TOP = H - 4 - CH
card = BG[3].crop((MID - 176, TOP, MID - 176 + CW, TOP + CH))
O = (OX, BASE - 36 - TOP)
t1, t2 = math.radians(98), math.radians(-112)
P1 = (round(O[0] + 66 * math.cos(t1)), round(O[1] - 66 * math.sin(t1)))
E = (round(P1[0] + 78 * math.cos(t1 + t2)), round(P1[1] - 78 * math.sin(t1 + t2)))
v, floor = OBJ['hoa4'], BASE - TOP


def node(call):
    code = f"require({json.dumps(str(HERE / 'robot.js'))});const p=new Uint8ClampedArray({CW * CH * 4});{call};process.stdout.write(Buffer.from(p))"
    return Image.frombytes('RGBA', (CW, CH), subprocess.run(['node', '-e', code], capture_output=True, check=True).stdout)


top = E[1] + 22
card.alpha_composite(node(f'ArmRobot.belt(p,{CW},{CH},{OX + 40},{CW + 60},{top},{floor},3)'))
for bx, k in ((E[0] + 34, 'lo4'), (E[0] + 60, 'hoa3')):
    card.alpha_composite(OBJ[k], (bx - OBJ[k].width // 2, top - OBJ[k].height))
card.alpha_composite(stand, (OX - stand.width // 2, BASE + 8 - stand.height - TOP))
card.alpha_composite(node(f'ArmRobot.draw(p,{CW},{CH},{json.dumps([O, P1, E])},0)'))
card.alpha_composite(v, (E[0] - v.width // 2, E[1] - v.height // 2))
card.convert('RGB').resize((CW * 5, CH * 5), Image.NEAREST).save(SITE / 'assets/arm-game.webp', lossless=True)
print(sheet.size, [p.stat().st_size // 1024 for p in sorted(HERE.glob('*.png'))], 'KB', {k: v[2:4] for k, v in pos.items()})
