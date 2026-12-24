/* Vẽ sản phẩm, băng tải, camera và tay gạt bằng pixel. Ghi thẳng vào mảng RGBA nên game.js và build_art.py (qua Node) dùng chung. */
(root => {
const INK = [58, 58, 80], DARK = [86, 89, 114], MID = [108, 110, 133], GREY = [139, 139, 171], PALE = [172, 175, 191], LIGHT = [221, 228, 235];
const RED = [[140, 44, 40], [184, 66, 54], [222, 98, 74]], GREEN = [[36, 87, 63], [70, 132, 96], [118, 180, 136]], CAM = [[176, 84, 44], [222, 118, 54], [243, 153, 82]];
const TW = 44, TH = 40;                                   // khung của một sản phẩm

function dot(px, W, H, x, y, q) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4, a = (q[3] ?? 255) / 255, b = px[i + 3] / 255, o = a + b * (1 - a);
  for (let k = 0; k < 3; k++) px[i + k] = (q[k] * a + px[i + k] * b * (1 - a)) / (o || 1);
  px[i + 3] = o * 255;
}
// tô các điểm trong khung quanh (cx, cy); f(u, v) trả về màu hoặc null
function paint(px, W, H, cx, cy, rx, ry, f) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const q = f(x + .5 - cx, y + .5 - cy); if (q) dot(px, W, H, x, y, q);
  }
}
const box = (px, W, H, x0, y0, x1, y1, fill, edge = INK) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) dot(px, W, H, x, y, x === x0 || y === y0 || x === x1 - 1 || y === y1 - 1 ? edge : fill);
};
const tone = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k)));
const seg = (u, v, a, b, c, d) => { const x = c - a, y = d - b, t = Math.max(0, Math.min(1, ((u - a) * x + (v - b) * y) / (x * x + y * y || 1))); return Math.hypot(u - a - t * x, v - b - t * y); };
const rand = s => () => (s = (s * 48271) % 2147483647) / 2147483647;

const KIND = {
  washer(px, W, H, cx, cy, o) {
    const base = tone([168, 174, 190], .45 + .72 * o.shade);
    paint(px, W, H, cx, cy, 15, 15, (u, v) => {
      const d = Math.hypot(u, v); if (d > o.R || d < o.hole) return null;
      if (d > o.R - 1 || d < o.hole + 1) return INK;
      for (let i = 0; i < o.cuts; i++) { const a = o.turn + i * 2.1, m = (o.R + o.hole) / 2, x = Math.cos(a) * m, y = Math.sin(a) * m; if (seg(u, v, x - 1.5, y + 1, x + 1.5, y - 1) < .6) return tone(base, .55); }
      return tone(base, 1 - (u + v) / o.R * .2);
    });
  },
  gear(px, W, H, cx, cy, o) {
    const base = tone([214, 164, 82], .5 + .65 * o.shade), N = 10;
    const rim = a => { const s = ((a / (Math.PI * 2) * N) % N + N) % N, k = Math.floor(s), f = s - k; return k < o.lost ? o.R * .7 : f > .2 && f < .75 ? o.R : o.R * .76; };
    paint(px, W, H, cx, cy, 17, 17, (u, v) => {
      const d = Math.hypot(u, v), a = Math.atan2(v, u) + o.turn, r = rim(a); if (d > r || d < o.bore) return null;
      if (d > r - 1 || d < o.bore + 1) return INK;
      if (Math.abs(d - o.R * .5) < .6) return tone(base, .7);
      return tone(base, 1 - (u + v) / o.R * .18);
    });
  },
  pin(px, W, H, cx, cy, o, marks) {
    const base = tone([176, 182, 198], .45 + .72 * o.shade), tip = 6 + (o.L - 20) * 2.2;   // phóng đại chiều dài cho dễ nhìn
    paint(px, W, H, cx, cy, 22, 11, (u, v) => {
      const head = u >= -19 && u <= -13 && Math.abs(v) <= 7, shaft = u > -13 && u <= tip && Math.abs(v) <= 4 - Math.max(0, u - tip + 2);
      if (!head && !shaft) return null;
      const h = head ? 7 : 4 - Math.max(0, u - tip + 2);
      if (Math.abs(v) > h - 1 || (head && (u < -18 || u > -14)) || u > tip - 1) return INK;
      return tone(base, v < -1 ? 1.15 : v > 1 ? .72 : .95);
    });
    if (marks) for (const x of [1.6, 10.4]) for (let y = -13; y <= 13; y++) if ((y + 13) % 4 < 2 && Math.abs(y) > 5) dot(px, W, H, Math.round(cx + x - .5), Math.round(cy + y), [36, 87, 63]);
  },
  cookie(px, W, H, cx, cy, o) {
    const k = Math.max(0, Math.min(1, (o.dark - 30) / 45)), base = [236 - 118 * k, 190 - 122 * k, 116 - 78 * k], r = rand(o.seed);
    const at = m => { const a = r() * 6.28, d = Math.sqrt(r()) * o.R * m; return [Math.cos(a) * d, Math.sin(a) * d]; };
    const chips = Array.from({ length: o.chips }, () => at(.75)), n = o.burn < 1.5 ? 0 : o.burn > 13 ? 2 : 1;
    const burns = Array.from({ length: n }, () => [...at(.55), Math.sqrt(o.burn / 100 / n) * o.R]);
    paint(px, W, H, cx, cy, 16, 16, (u, v) => {
      const d = Math.hypot(u, v), edge = o.R + .7 * Math.sin(5 * Math.atan2(v, u) + o.seed); if (d > edge) return null;
      if (d > edge - 1) return tone(base, .55);
      for (const [x, y, s] of burns) { const e = Math.hypot(u - x, v - y); if (e < s) return [46, 30, 30]; if (e < s + .9) return tone(base, .6); }
      for (const [x, y] of chips) if (Math.hypot(u - x, v - y) < 1.3) return [104, 62, 44];
      return tone(base, 1 - (u + v) / o.R * .1 + ((Math.floor(u + 20) * 7 + Math.floor(v + 20) * 13) % 11 === 0 ? -.08 : 0));
    });
  },
  cap(px, W, H, cx, cy, o) {
    const base = tone([74, 132, 190], .45 + o.shade), c = Math.cos(o.turn), s = Math.sin(o.turn);
    paint(px, W, H, cx, cy, 15, 15, (u, v) => {
      const a = u * c + v * s, b = v * c - u * s, q = Math.hypot(a / o.R, b / (o.R * o.round)); if (q > 1) return null;
      if (q > .91) return INK;
      if (q > .7 && Math.floor(Math.atan2(b, a) * 16 / Math.PI + 32) % 2) return tone(base, .72);
      if (q > .52 && q < .62) return tone(base, .72);
      for (let i = 0; i < o.cuts; i++) { const t = i * 2.4 + 1; if (seg(a, b, Math.cos(t) * 3, Math.sin(t) * 3, Math.cos(t) * 5.5, Math.sin(t) * 5.5 - 2) < .6) return tone(base, 1.35); }
      return tone(base, 1 - (u + v) / o.R * .18);
    });
  },
  pack(px, W, H, cx, cy, o) {                               // vỉ sáu viên; left: phần còn lại của viên thứ at, turn: hướng vết vỡ
    const foil = tone([190, 196, 208], .5 + .6 * o.shade), r = 4.6, c = Math.cos(o.turn), s = Math.sin(o.turn);
    let cut = r; if (o.left < 1) while (cut > -r && 1 - (Math.acos(cut / r) - cut / r * Math.sqrt(1 - (cut / r) ** 2)) / Math.PI > o.left) cut -= .05;
    paint(px, W, H, cx, cy, 19, 13, (u, v) => {
      const a = Math.abs(u), b = Math.abs(v); if (a > 19 || b > 13 || a + b > 30.5) return null;
      if (a > 18 || b > 12 || a + b > 29.5) return INK;
      const i = u < -6 ? 0 : u < 6 ? 1 : 2, j = v < 0 ? 0 : 1, p = u - (i - 1) * 12, q = v - (j ? 6 : -6), d = Math.hypot(p, q);
      if (d < r) return i + 3 * j === o.at && p * c + q * s > cut ? [92, 96, 124] : tone([240, 236, 226], 1 - (p + q) / r * .07 - (d > r - 1 ? .16 : 0));
      if (d < r + .9) return tone(foil, .62);
      return tone(foil, 1 - (u + v) * .006);
    });
  },
};
// marks: chỉ chốt có hai vạch dưỡng
function part(px, W, H, cx, cy, kind, look, marks) { KIND[kind](px, W, H, cx, cy, look, marks); }
function shadow(px, W, H, cx, cy) { paint(px, W, H, cx + 2, cy + 3, 14, 13, (u, v) => (u / 13) ** 2 + (v / 12) ** 2 < 1 ? [43, 43, 53, 45] : null); }

const BELT = { y0: 84, y1: 124, cam: 112, arm: 202, end: 260 };
function belt(px, W, H, shift) {
  const { y0, y1, end } = BELT;
  for (let x = 0; x < end; x += 44) box(px, W, H, x + 10, y1, x + 16, y1 + 14, MID);     // chân băng tải
  for (let y = y0; y < y1; y++) for (let x = 0; x < end; x++) {
    const rail = y < y0 + 4 || y >= y1 - 5, edge = y === y0 || y === y1 - 1 || y === y0 + 3 || y === y1 - 5;
    let c = edge ? INK : rail ? (y >= y1 - 5 ? MID : PALE) : ((x - Math.floor(shift)) % 14 + 14) % 14 < 2 ? [116, 118, 142] : [148, 150, 172];
    if (rail && !edge && x % 22 < 2) c = DARK;
    dot(px, W, H, x, y, c);
  }
}
function crate(px, W, H) {                                   // thùng hàng đạt ở cuối băng tải
  box(px, W, H, 258, 80, 287, 130, GREEN[1]); box(px, W, H, 262, 84, 283, 122, GREEN[0]); box(px, W, H, 258, 122, 287, 130, GREEN[2]);
}
function bin(px, W, H) {                                     // thùng phế phẩm
  const x = BELT.arm - 20; box(px, W, H, x, 138, x + 40, 166, RED[1]); box(px, W, H, x + 3, 141, x + 37, 152, RED[0]); box(px, W, H, x, 152, x + 40, 158, RED[2]);
}
function camera(px, W, H, flash) {
  const x = BELT.cam;
  for (const s of [-24, 21]) box(px, W, H, x + s, 40, x + s + 4, 90, GREY);
  box(px, W, H, x - 24, 37, x + 25, 44, PALE); box(px, W, H, x - 11, 42, x + 11, 60, CAM[1]); box(px, W, H, x - 9, 44, x + 9, 49, CAM[2], CAM[0]);
  paint(px, W, H, x, 60, 7, 6, (u, v) => { const d = Math.hypot(u, v); return v < 0 || d > 6 ? null : d > 4.5 ? INK : d > 2.5 ? DARK : flash ? [255, 232, 120] : LIGHT; });
}
function arm(px, W, H, ext) {                                // tay gạt khí nén, ext 0..1
  const x = BELT.arm, tip = 68 + Math.round(ext * 34);
  for (const s of [-18, 15]) box(px, W, H, x + s, 46, x + s + 3, 88, GREY);
  box(px, W, H, x - 3, 62, x + 3, tip, LIGHT); box(px, W, H, x - 13, tip, x + 13, tip + 6, CAM[1]); box(px, W, H, x - 11, 42, x + 11, 64, CAM[1]); box(px, W, H, x - 8, 45, x + 8, 51, CAM[2], CAM[0]);
}

root.QCDraw = { TW, TH, BELT, part, shadow, belt, crate, bin, camera, arm };
})(typeof window !== 'undefined' ? window : globalThis);
