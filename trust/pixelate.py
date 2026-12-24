"""Chuyển hình nhân vật của game sang pixel art có khử răng cưa.

Mỗi ô b×b của ảnh gốc gộp thành một điểm; ô ở mép nhận độ phủ theo 3 mức nên
đường cong không thành bậc thang. Máy, số, chữ, nút giữ như bản gốc.
Chạy từ gốc site:  py -B trust/pixelate.py <thư_mục_clone_trust-vn>
Ảnh giữ nguyên kích thước nên atlas JSON và CSS không phải sửa.
"""
import json
import pathlib
import shutil
import sys

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
LEVELS = 3
# cỡ ô theo px ảnh gốc, chọn theo tỉ lệ hiển thị của từng ảnh
BLOCK = {"iterated_peep.png": 4, "tournament_peep.png": 3, "splash_peep.png": 5,
         "peep_characters.png": 5, "sandbox_hats.png": 4, "evolution_intro.png": 4,
         "summary.png": 4}


def pixel(im, b):
    w, h = im.size
    a = np.array(im.convert("RGBA"), float)
    a = np.pad(a, ((0, -h % b), (0, -w % b), (0, 0)))
    H, W = a.shape[0] // b, a.shape[1] // b
    t = a.reshape(H, b, W, b, 4).swapaxes(1, 2).reshape(H, W, b * b, 4)
    alpha = t[..., 3:] / 255
    rgb = (t[..., :3] * alpha).sum(2) / np.maximum(alpha.sum(2), 1e-6)
    cover = np.round(alpha.mean(2) * LEVELS) / LEVELS * 255
    out = np.concatenate([np.round(rgb / 17) * 17, cover], -1)
    out = np.clip(out, 0, 255).astype(np.uint8).repeat(b, 0).repeat(b, 1)[:h, :w]
    return Image.fromarray(out, "RGBA")


def boxes(src, im):
    """Vùng cần đổi: từng khung của atlas, hoặc cả ảnh."""
    atlas = src.with_suffix(".json")
    if atlas.exists():
        for f in json.loads(atlas.read_text(encoding="utf-8-sig"))["frames"].values():
            r = f["frame"]
            yield r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]
    elif src.name == "summary.png":          # ô giữa là bảng điểm có số, để nguyên
        yield 0, 0, im.width, 240
        yield 0, 460, im.width, im.height
    else:
        yield 0, 0, im.width, im.height


if __name__ == "__main__":
    root = pathlib.Path(sys.argv[1])
    for src in (root / "assets").rglob("*.png"):
        dst = HERE / src.relative_to(root)
        if src.name not in BLOCK:
            shutil.copyfile(src, dst)
            continue
        im = Image.open(src).convert("RGBA")
        for box in boxes(src, im):
            im.paste(pixel(im.crop(box), BLOCK[src.name]), box[:2])
        im.save(dst, optimize=True)
        print(src.name)
