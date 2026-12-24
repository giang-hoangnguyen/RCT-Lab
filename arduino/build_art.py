"""Dựng đồ họa cho game Arduino: bg0..6.png (bảy căn phòng), sprites.png, art.js, assets/arduino-game.webp.
Chạy từ thư mục site: py arduino/build_art.py   (cần Node để lấy vạch đen từ world.js và vẽ xe từ car.js)
Phòng và đồ đạc: LimeZu (Modern Interiors), chỉ cắt ghép. Xe và mạch nằm ở car.js; vạch đen, ô đích vẽ ở đây."""
import json
import re
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
FULL = SITE.parents[1] / 'assets-nguon/limezu-full'
INT = FULL / '1_Interiors/16x16'
load = lambda p: Image.open(p).convert('RGBA')
walls = load(INT / 'Room_Builder_subfiles/Room_Builder_Walls_16x16.png')
floors = load(INT / 'Room_Builder_subfiles/Room_Builder_Floors_16x16.png')
generic = load(INT / 'Theme_Sorter/1_Generic_16x16.png')
FOLDER = {p.name.split('_')[0]: p for p in (INT / 'Theme_Sorter_Singles').iterdir() if p.is_dir()}
FILES = {k: {int(re.findall(r'\d+', f.stem)[-1]): f for f in p.glob('*.png')} for k, p in FOLDER.items()}
trim = lambda im: im.crop(im.getbbox())
s = lambda theme, n: trim(load(FILES[str(theme)][n]))
g = lambda *box: trim(generic.crop(box))


def node(code):
    head = ''.join(f'require({json.dumps(str(HERE / f))});' for f in ('vm.js', 'world.js', 'car.js'))
    return subprocess.run(['node', '-e', head + code], capture_output=True, check=True).stdout


W, H = 288, 208
FADE = .16


def room(floor, wall, decor, paint=None, fade=FADE):
    """decor: (x trái, y đáy, hình), xếp từ xa tới gần. paint(d): vẽ lên sàn trước khi đặt đồ."""
    im = Image.new('RGBA', (W, H))
    tile = floors.crop((floor[0] * 64 + 16, floor[1] * 32 + 16, floor[0] * 64 + 32, floor[1] * 32 + 32))
    front = walls.crop((16 + 176 * wall[0], wall[1] * 32, 32 + 176 * wall[0], wall[1] * 32 + 32))
    for x in range(0, W, 16):
        for y in range(32, H, 16):
            im.paste(tile, (x, y))
        im.paste(front, (x, 0))
    im = Image.blend(im, Image.new('RGBA', im.size, (255, 250, 240, 255)), fade)
    ImageDraw.Draw(im, 'RGBA').rectangle([0, 32, W, 34], fill=(43, 43, 53, 50))      # bóng chân tường
    if paint:
        paint(ImageDraw.Draw(im, 'RGBA'))
    for x, y, thing in decor:
        im.alpha_composite(thing, (x, y - thing.height))
    return im


def line(i):                                             # vạch đen của màn dò line, kèm vạch xuất phát
    pts = json.loads(node(f'process.stdout.write(JSON.stringify(ArduinoLab.LEVELS[{i}].track))'))

    def paint(d):
        for x, y in pts:
            d.ellipse([x - 4, y - 4, x + 3, y + 3], fill=(44, 44, 58, 255))
    return paint


def dock(d):
    x, y = 236, 124
    d.rectangle([x - 21, y - 21, x + 20, y + 20], fill=(255, 250, 240, 200), outline=(222, 118, 54, 255), width=3)
    for k in range(-15, 16, 10):
        d.line([x + k - 3, y + 14, x + k + 3, y - 15], fill=(222, 118, 54, 90), width=2)


win = [g(85, 772, 125, 802), g(133, 772, 172, 802), g(181, 772, 220, 802)]   # cửa sổ có rèm: nâu, đỏ, tím
rug_red, rug_blue, rug_tall = g(146, 68, 207, 109), g(146, 116, 207, 157), g(212, 82, 253, 143)
sofa, table = g(96, 176, 145, 203), g(12, 128, 52, 167)
row = lambda x, y, step, things: [(x + i * step, y, t) for i, t in enumerate(things)]
glass = [s(16, 154), s(16, 155)]
A, B, C = s(19, 53), s(19, 54), s(19, 55)                # một thùng, ba thùng, chồng thùng
rack = [s(19, 57), s(19, 60)]
BG = [
    # phòng ngủ buổi tối: cửa sổ, giường, tủ sách; đèn, bàn mạch do game.js vẽ
    room((0, 12), (0, 7), [(126, 31, win[2]), (84, 154, rug_blue), (12, 58, s(5, 57)), (40, 58, s(5, 58)), (70, 26, s(22, 116)), (190, 28, s(22, 109)),
                           (240, 60, s(2, 37)), (12, 128, s(4, 3)), (54, 100, s(2, 65)), (8, 196, s(2, 18)), (256, 196, s(2, 14)), (214, 196, s(2, 57))]),
    # kho hàng: kệ sắt, thùng giấy
    room((1, 16), (0, 15), [*row(6, 58, 29, [rack[0], rack[1], rack[0], rack[1]]), *row(166, 58, 29, [rack[1], rack[0], rack[1], rack[0]]), (128, 26, s(19, 244)), (148, 26, s(19, 244)),
                            (10, 108, C), (28, 110, B), (262, 110, C), (244, 104, A), (246, 114, A), (14, 200, B), (34, 202, A), (222, 200, C), (240, 202, B), (258, 202, A), (120, 202, A), (136, 200, B)]),
    # xưởng: hai dãy kệ và thùng chặn hai bên đường đi
    room((2, 16), (2, 3), [*row(88, 60, 28, [rack[1], rack[0], rack[1], rack[0]]), *row(88, 92, 28, [rack[0], rack[1], rack[1], rack[0]]),
                           *row(88, 180, 16, [B, C, B, C, B, C, B]), *row(90, 202, 16, [C, B, C, A, C, B, C]),
                           (10, 60, s(19, 544)), (44, 60, s(19, 316)), (212, 58, s(19, 338)), (246, 60, s(19, 545)), (12, 200, s(2, 13)), (258, 200, s(2, 13)), (52, 26, s(19, 244))], dock),
    # phòng khách: ghế dài, tủ, lò sưởi
    room((1, 3), (0, 11), [(20, 30, win[0]), (118, 26, s(22, 116)), (160, 26, s(22, 119)), (200, 156, rug_tall), (66, 62, sofa), (120, 62, sofa), (8, 66, s(2, 14)),
                           (176, 60, s(2, 58)), (214, 62, s(5, 57)), (240, 62, s(5, 58)), (264, 68, s(2, 87)), (20, 200, s(2, 36)), (64, 202, s(2, 57)), (150, 202, s(2, 25)), (256, 202, s(2, 18))]),
    # bảo tàng: khủng long ở giữa đường dò line
    room((1, 15), (1, 16), [(14, 26, s(22, 106)), (56, 27, s(22, 100)), (80, 27, s(22, 111)), (126, 27, s(22, 119)), (172, 27, s(22, 120)), (218, 27, s(22, 109)),
                            (112, 166, s(22, 360))], line(4)),
    # nhà kính: vách kính, giá hoa, chậu cây
    room((1, 2), (2, 13), [*row(6, 28, 36, [glass[0]] * 8), *row(8, 52, 34, [s(16, n) for n in (425, 428, 427, 425, 428, 427, 425, 428)]),
                           (84, 146, s(16, 427)), (120, 148, s(16, 463)), (156, 146, s(16, 428)), (102, 158, s(16, 441)), (150, 158, s(16, 443))], line(5)),
    # lớp học: bảng, bàn ghế ở giữa đường dò line
    room((1, 3), (0, 6), [(130, 30, s(5, 36)), (92, 28, s(5, 31)), (168, 29, s(5, 32)), (52, 26, s(5, 33)), (212, 26, s(5, 33)), (4, 60, s(5, 57)), (30, 60, s(5, 58)), (232, 60, s(5, 57)), (258, 60, s(5, 58)),
                          (118, 66, s(5, 26)), (150, 66, s(5, 35)), *row(62, 126, 24, [s(5, 9), s(5, 5)]), *row(206, 126, 24, [s(5, 11), s(5, 7)]), *row(62, 164, 24, [s(5, n) for n in (5, 11, 9, 7, 5, 9, 11)])], line(6)),
]
for i, im in enumerate(BG):
    im.convert('RGB').quantize(160, dither=Image.Dither.NONE).save(HERE / f'bg{i}.png', optimize=True)

# ---------- Tờ hình: đèn, bàn đặt mạch, mèo, kính cửa sổ ban đêm ----------
cat = load(FULL / '3_Animated_objects/16x16/spritesheets/animated_cat.png')
cats = [cat.crop((k * 48, 0, k * 48 + 48, 16)) for k in range(12)]
bb = [c.getbbox() for c in cats]
cats = [c.crop((min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb))) for c in cats]
night = Image.new('RGBA', win[2].size)
for x in range(night.width):
    for y in range(night.height):
        r, gg, b, a = win[2].getpixel((x, y))
        if a and min(r, gg, b) > 205:                    # mặt kính sáng: đổi thành trời đêm
            night.putpixel((x, y), (46, 54, 104, 255))
items = {'den': [s(2, 87)], 'denkho': [s(2, 80)], 'ban': [table], 'thung': [B], 'dem': [night], 'meo': cats}
SHEET, pos, x, y, high = 400, {}, 0, 0, 0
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
(HERE / 'art.js').write_text('/* Tạo tự động bởi build_art.py: [x, y, rộng, cao, số khung]. Đồ họa: LimeZu, limezu.itch.io */\n(typeof window !== "undefined" ? window : globalThis).ARDUINO_ART = '
                             + json.dumps(pos, separators=(',', ':')) + ';\n', encoding='utf-8', newline='\n')

# ---------- Ảnh thẻ trên trang chủ: xe dò line trong bảo tàng ----------
card = BG[4].copy()
raw = node(f'const p=new Uint8ClampedArray({W * H * 4}),t=ArduinoLab.LEVELS[4].track,i=52,a=t[i],b=t[i+6];'
           f'ArduinoCar.car(p,{W},{H},{{x:a[0],y:a[1],a:Math.atan2(b[1]-a[1],b[0]-a[0]),wl:0,wr:0}},{{eyes:"line",see:[0,1],led:1}});process.stdout.write(Buffer.from(p))')
card.alpha_composite(Image.frombytes('RGBA', (W, H), raw))
card.crop((8, 46, 248, 206)).convert('RGB').resize((1200, 800), Image.NEAREST).save(SITE / 'assets/arduino-game.webp', lossless=True)
print(sheet.size, [p.stat().st_size // 1024 for p in sorted(HERE.glob('*.png'))], 'KB', pos)
