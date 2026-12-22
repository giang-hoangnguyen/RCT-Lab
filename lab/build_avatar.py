"""Ảnh đại diện của trang chính, cắt từ nhân vật trong lab/room.png (sprite LimeZu).
Chạy từ thư mục site: py lab/build_avatar.py. Cần lab/room.png (chạy build_room.py trước)."""
import json
from pathlib import Path
from PIL import Image

SITE = Path(__file__).resolve().parents[1]
room = json.loads((SITE / 'lab' / 'room-data.js').read_text(encoding='utf-8').split('window.ROOM = ', 1)[1].rstrip().rstrip(';'))

# 20×20 điểm, phóng 4×, không viền (viền do CSS vẽ).
y = room['people']['giang']
face = Image.new('RGBA', (20, 20), (232, 240, 250, 255))
face.alpha_composite(Image.open(SITE / 'lab' / 'room.png').convert('RGBA').crop((42 * 16, y + 8, 43 * 16, y + 28)), (2, 0))
face.resize((80, 80), Image.NEAREST).save(SITE / 'assets' / 'members' / 'giang-ava.png', optimize=True)
