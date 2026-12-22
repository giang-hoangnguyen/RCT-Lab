"""Cắt 2 ảnh pixel của trang chính từ gói LimeZu (assets-nguon/, ngoài repo): mũi tên trên ảnh đề tài và ảnh đại diện.
Chạy từ thư mục site: py lab/build_icons.py. Cần lab/room.png (chạy build_room.py trước)."""
import json
from pathlib import Path
from PIL import Image

SITE = Path(__file__).resolve().parents[1]
UI = SITE.parents[1] / 'assets-nguon' / 'limezu-full' / '4_User_Interface_Elements' / 'UI_16x16.png'
load = lambda p: Image.open(p).convert('RGBA')
room = json.loads((SITE / 'lab' / 'room-data.js').read_text(encoding='utf-8').split('window.ROOM = ', 1)[1].rstrip().rstrip(';'))

arrow = load(UI).crop((0, 16, 16, 32))
(SITE / 'assets' / 'icons').mkdir(exist_ok=True)
arrow.crop(arrow.getbbox()).save(SITE / 'assets' / 'icons' / 'open.png')

# Ảnh đại diện 20×20 điểm, phóng 4×, không viền (viền do CSS vẽ).
y = room['people']['giang']
face = Image.new('RGBA', (20, 20), (232, 240, 250, 255))
face.alpha_composite(load(SITE / 'lab' / 'room.png').crop((42 * 16, y + 8, 43 * 16, y + 28)), (2, 0))
face.resize((80, 80), Image.NEAREST).save(SITE / 'assets' / 'members' / 'giang-ava.png', optimize=True)
