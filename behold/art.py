"""Vẽ lại các hình có chữ và nhiễu tivi. Chạy từ gốc site:  py -B behold/art.py <thư_mục_clone_ncase/wbwwb>"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = pathlib.Path(__file__).resolve().parent
SRC = pathlib.Path(sys.argv[1]) / "sprites"
OUT = HERE / "sprites"

# Màn mở đầu: chỉ lấp nét chữ của tựa cũ và mảng sáng góc dưới bằng màu nền quanh nó


def blur(x, r):
    """Trung bình trong ô vuông cạnh 2r + 1."""
    for _ in range(2):
        c = np.cumsum(np.pad(x, ((r + 1, r), (0, 0)), mode="edge"), 0)
        x = (c[2 * r + 1:] - c[:-2 * r - 1]).T / (2 * r + 1)
    return x


a = np.array(Image.open(SRC / "bg_preload.png").convert("RGB"), float)
hole = np.zeros(a.shape[:2])
hole[15:250, 40:560] = a[15:250, 40:560].min(-1) > 172
hole = (blur(hole, 5) > .002) * 1.
hole[425:500, 330:475] = 1
weight = np.maximum(blur(1 - hole, 45), 1e-3)
fill = np.dstack([blur(a[..., i] * (1 - hole), 45) / weight for i in range(3)])
soft = np.clip(blur(hole, 4) * 1.6, 0, 1)[..., None]
Image.fromarray(np.clip(a * (1 - soft) + fill * soft, 0, 255).astype(np.uint8)).save(OUT / "bg_preload.png", optimize=True)

# Nút chơi: đang tải, thường, rê chuột
im = Image.new("RGBA", (512, 512))
d = ImageDraw.Draw(im)
for i, (base, dark, light) in enumerate([("#000", "#000", "#000"), ("#cc2727", "#8f1717", "#e46060"), ("#ea3a3a", "#a82020", "#ff8585")]):
    d.rectangle([2, i * 85 + 2, 392, i * 85 + 82], fill=dark)
    d.rectangle([2, i * 85 + 2, 392, i * 85 + 73], fill=light)
    d.rectangle([8, i * 85 + 8, 392, i * 85 + 73], fill=base)
im.save(OUT / "misc/preload_play.png", optimize=True)

# Tiếng "hừ": thay chữ ở đúng chỗ chữ cũ
im = Image.open(SRC / "peeps/face_snobby_hmph.png").convert("RGBA")
d = ImageDraw.Draw(im)
font = ImageFont.truetype(str(HERE / "css/PatrickHand-Regular.ttf"), 40)
for x, y in ((120, 0), (0, 140), (120, 140)):
    box = im.crop((x, y, x + 120, y + 140)).getbbox()
    d.rectangle([x, y, x + 119, y + 139], fill=(0, 0, 0, 0))
    d.text((x + (box[0] + box[2]) / 2, y + (box[1] + box[3]) / 2 - 3), "HỪ!", font=font, fill="#000", anchor="mm", stroke_width=1)
im.save(OUT / "peeps/face_snobby_hmph.png", optimize=True)

# Tia nhiều màu cho dòng tin "chẳng có gì": bỏ chữ cũ trong thanh đen
im = Image.open(SRC / "chyron3.png").convert("RGBA")
d = ImageDraw.Draw(im)
bar = Image.open(SRC / "chyron2.png").convert("RGBA")
im.paste(bar.crop((110, 800, 1920, 1080)), (110, 800))
im.save(OUT / "chyron3.png", optimize=True)

# Nhiễu tivi: ô 4 px, mờ dần vào giữa như bản gốc
a = np.array(Image.open(SRC / "snow.png").convert("RGBA").resize((240, 135), Image.BOX), float)
rng = np.random.default_rng(1)
a[..., :3] = rng.choice([20, 90, 170, 255], size=(135, 240, 1), p=[.35, .25, .2, .2])
a[..., 3] = np.round(a[..., 3] / 32) * 32
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA").resize((960, 540), Image.NEAREST).save(OUT / "snow.png", optimize=True)
