"""Dựng đồ họa cho game Máy soi phế phẩm: bg0..5.png (sáu xưởng) và assets/qc-game.webp.
Chạy từ thư mục site: py -B qc/build_art.py   (cần Node để vẽ máy móc và sản phẩm từ draw.js)
Phòng và đồ đạc: LimeZu (Modern Interiors), chỉ cắt ghép. Băng tải, máy và sản phẩm nằm ở draw.js."""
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
FILES = {p.name.split('_')[0]: {int(re.findall(r'\d+', f.stem)[-1]): f for f in p.glob('*.png')}
         for p in (INT / 'Theme_Sorter_Singles').iterdir() if p.is_dir()}
trim = lambda im: im.crop(im.getbbox())
s = lambda theme, n: trim(load(FILES[str(theme)][n]))

W, H = 288, 168


def room(floor, wall, decor, fade=.16):
    """decor: (x trái, y đáy, hình), xếp từ xa tới gần. Chừa dải y 84..138 cho băng tải."""
    im = Image.new('RGBA', (W, H))
    tile = floors.crop((floor[0] * 64 + 16, floor[1] * 32 + 16, floor[0] * 64 + 32, floor[1] * 32 + 32))
    front = walls.crop((16 + 176 * wall[0], wall[1] * 32, 32 + 176 * wall[0], wall[1] * 32 + 32))
    for x in range(0, W, 16):
        for y in range(32, H, 16):
            im.paste(tile, (x, y))
        im.paste(front, (x, 0))
    im = Image.blend(im, Image.new('RGBA', im.size, (255, 250, 240, 255)), fade)
    ImageDraw.Draw(im, 'RGBA').rectangle([0, 32, W, 34], fill=(43, 43, 53, 50))
    for x, y, thing in decor:
        im.alpha_composite(thing, (x, y - thing.height))
    return im


row = lambda x, y, step, things: [(x + i * step, y, t) for i, t in enumerate(things)]
A, B, C = s(19, 53), s(19, 54), s(19, 55)
rack = [s(19, 57), s(19, 60)]
shelf = s(19, 244)
BG = [
    # kho cơ khí: kệ sắt hai bên, thùng hàng
    room((1, 16), (0, 15), [*row(6, 62, 29, [rack[0], rack[1], rack[0]]), *row(196, 62, 29, [rack[1], rack[0], rack[1]]), (138, 27, shelf), (158, 27, shelf),
                            (8, 166, C), (28, 164, B), (48, 166, A), (112, 164, B), (132, 166, A), (240, 166, C), (260, 164, B)]),
    # tầng hầm sửa máy: thang, bàn máy, thùng
    room((2, 16), (2, 3), [(14, 62, s(14, 64)), (44, 66, s(14, 195)), (74, 66, s(14, 194)), (150, 62, rack[0]), (226, 62, s(14, 65)), (258, 66, s(14, 218)),
                           (10, 166, B), (30, 164, C), (64, 162, s(14, 72)), (120, 166, A), (136, 164, B), (246, 166, C)]),
    # phòng đo: cửa sổ, tủ, cây
    room((1, 2), (0, 11), [(10, 27, s(14, 241)), (50, 27, s(14, 241)), (142, 66, s(16, 51)), (170, 66, s(16, 55)), (226, 27, s(14, 242)), (260, 68, s(16, 449)),
                           (8, 164, s(16, 451)), (40, 160, s(16, 449)), (116, 162, B), (140, 164, A), (252, 164, s(16, 451))]),
    # tiệm bánh: lò nướng, tủ bánh, kệ bánh mì
    room((0, 12), (0, 7), [(8, 68, s(16, 257)), (34, 68, s(16, 258)), (60, 68, s(16, 259)), (140, 66, s(16, 201)), (156, 66, s(16, 202)), (172, 66, s(16, 204)),
                           (226, 68, s(16, 250)), (256, 68, s(16, 252)), (10, 164, s(16, 262)), (54, 162, s(16, 262)), (118, 162, s(16, 378)), (244, 164, s(16, 262))]),
    # xưởng nhựa đón nắng chiều: dãy cửa sổ lớn
    room((1, 15), (1, 16), [*row(6, 30, 40, [s(14, 241)] * 2), *row(148, 30, 40, [s(14, 241)] * 3), (8, 68, rack[1]), (36, 68, rack[0]), (254, 68, C),
                            (10, 164, B), (32, 166, B), (112, 164, A), (130, 166, C), (240, 162, s(16, 451)), (264, 166, A)]),
    # nhà thuốc: tủ kính, kệ thuốc, bảng
    room((0, 3), (0, 1), [(6, 64, s(19, 194)), (36, 64, s(19, 57)), (66, 64, s(19, 58)), (140, 27, s(19, 538)), (142, 64, s(19, 209)), (220, 64, s(19, 59)), (250, 64, s(19, 196)), (186, 26, s(19, 242)), (202, 26, s(19, 241)),
                          (8, 164, s(19, 344)), (26, 164, s(19, 345)), (62, 164, s(19, 208)), (116, 164, s(19, 142)), (136, 164, s(19, 143)), (240, 164, s(19, 70)), (262, 164, B)]),
]
for i, im in enumerate(BG):
    im.convert('RGB').quantize(160, dither=Image.Dither.NONE).save(HERE / f'bg{i}.png', optimize=True)

# ---------- Ảnh thẻ: băng tải bánh quy trong tiệm bánh ----------
code = ''.join(f'require({json.dumps(str(HERE / f))});' for f in ('model.js', 'draw.js'))
code += (f'const W={W},H={H},D=QCDraw,p=new Uint8ClampedArray(W*H*4),B=D.BELT;'
         'D.belt(p,W,H,0);D.crate(p,W,H);D.bin(p,W,H);'
         'const good=QC.parts(3,false).filter(q=>!q.bad),bad=QC.parts(3,false).filter(q=>q.bad);'
         '[[34,good[0]],[B.cam,good[1]],[158,good[2]],[B.arm,bad[0]]].forEach(([x,q],i)=>{const y=i===3?116:104;D.shadow(p,W,H,x,y);D.part(p,W,H,x,y,"cookie",q.look)});'
         'D.camera(p,W,H,true);D.arm(p,W,H,.55);process.stdout.write(Buffer.from(p))')
raw = subprocess.run(['node', '-e', code], capture_output=True, check=True).stdout
card = BG[3].copy()
card.alpha_composite(Image.frombytes('RGBA', (W, H), raw))
card.crop((24, 8, 264, 168)).convert('RGB').resize((1200, 800), Image.NEAREST).save(SITE / 'assets/qc-game.webp', lossless=True)
print([p.stat().st_size // 1024 for p in sorted(HERE.glob('bg*.png'))], 'KB')
