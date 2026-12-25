"""Chuyển nút, biểu tượng, hình minh họa sang ô vuông 2 px (khi hiển thị), mép có sắc trung gian.

Nhân vật: thay vệt màu sáp bằng mảng phẳng có viền, sáng, tối; js/sim/Simulations.js vẽ
chúng cùng đường nối ở độ phân giải thấp nên không cần chia ô ở đây.
Chạy từ gốc site:  py -B crowds/pixelate.py <thư_mục_clone_ncase/crowds>
"""
import pathlib
import sys

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
# cỡ ô theo px ảnh gốc, bằng 2 px sau khi trình duyệt thu nhỏ
BLOCK = {"button_large": 4, "red_button": 8, "nasa": 4, "small_world": 4, "tutorial_connect": 4,
         "tutorial_disconnect": 4, "ui/arrow": 7, "ui/bonus": 5, "ui/sound": 4,
         "icons/blue": 8, "icons/red": 7, "icons/yellow": 10,
         "bonus/connection1": 4, "bonus/connection2": 4, "bonus/contagion1": 4, "bonus/contagion2": 4,
         "bonus/contagion3": 4, "bonus/contagion4": 4, "bonus/trust": 6, "bonus/polygons": 5}


def pixel(im, b):
    w, h = im.size
    a = np.pad(np.array(im.convert("RGBA"), float), ((0, -h % b), (0, -w % b), (0, 0)), mode="edge")
    H, W = a.shape[0] // b, a.shape[1] // b
    t = a.reshape(H, b, W, b, 4).swapaxes(1, 2).reshape(H, W, b * b, 4)
    alpha = t[..., 3:] / 255
    rgb = (t[..., :3] * alpha).sum(2) / np.maximum(alpha.sum(2), 1e-6)
    out = np.concatenate([np.round(rgb / 17) * 17, np.round(alpha.mean(2) * 4) / 4 * 255], -1)
    out = np.clip(out, 0, 255).astype(np.uint8).repeat(b, 0).repeat(b, 1)[:h, :w]
    return Image.fromarray(out, "RGBA")


def bodies(im):
    """Sáu khung đầu của peeps.png là thân tròn."""
    a = np.array(im.convert("RGBA"), float)
    y, x = np.mgrid[:200, :200]
    for i in range(6):
        f = a[:, i * 200:(i + 1) * 200]
        solid = f[..., 3] > 128
        base = f[solid][:, :3].mean(0)
        cy, cx, r = y[solid].mean(), x[solid].mean(), (solid.sum() / np.pi) ** .5 + 2
        d = np.hypot(x - cx, y - cy)
        rgb = np.broadcast_to(base, (200, 200, 3)).copy()
        rgb[np.hypot(x - cx + 14, y - cy + 16) > r - 6] = base * .86          # tối, phía dưới bên phải
        rgb[np.hypot(x - cx + 30, y - cy + 38) < 15] = base * .4 + 255 * .6   # đốm sáng
        rgb[d > r - 11] = base * .52                                          # viền
        f[..., :3], f[..., 3] = rgb, np.clip(r - d + .5, 0, 1) * 255
    return Image.fromarray(a.astype(np.uint8), "RGBA")


if __name__ == "__main__":
    src = pathlib.Path(sys.argv[1]) / "sprites"
    bodies(Image.open(src / "peeps.png")).save(HERE / "sprites/peeps.png", optimize=True)
    for name, b in BLOCK.items():
        im = Image.open(src / f"{name}.png")
        pixel(im, b).save(HERE / "sprites" / f"{name}.png", optimize=True)
