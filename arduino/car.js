/* Vẽ xe hai bánh và mạch Arduino bằng pixel, nhìn từ trên xuống. Ghi thẳng vào mảng RGBA nên game.js và build_art.py (qua Node) dùng chung. */
(root => {
const INK = [58, 58, 80], DARK = [86, 89, 114], MID = [108, 110, 133], GREY = [139, 139, 171], PALE = [172, 175, 191], LIGHT = [221, 228, 235], WHITE = [248, 248, 248];
const CAM = [[176, 84, 44], [222, 118, 54], [243, 153, 82], [255, 203, 146]], PCB = [[24, 92, 84], [34, 122, 108], [58, 156, 134]];
const ON = [255, 232, 120], OFF = [150, 74, 62], SEE = [120, 226, 120];

// tô các điểm quanh tâm; f(u, v) nhận tọa độ gắn với vật (u hướng tới trước, v sang phải) và trả về màu
function paint(px, W, H, cx, cy, a, R, f) {
  const c = Math.cos(a), s = Math.sin(a);
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const dx = x + .5 - cx, dy = y + .5 - cy, q = f(dx * c + dy * s, dy * c - dx * s); if (!q) continue;
    const i = (y * W + x) * 4; px[i] = q[0]; px[i + 1] = q[1]; px[i + 2] = q[2]; px[i + 3] = q[3] ?? 255;
  }
}
const rect = (u, v, u0, u1, v0, v1, r = 0) => {     // khoảng cách tới mép hộp bo góc; âm là ở trong
  const x = Math.abs(u - (u0 + u1) / 2) - (u1 - u0) / 2 + r, y = Math.abs(v - (v0 + v1) / 2) - (v1 - v0) / 2 + r;
  return Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(Math.max(x, y), 0) - r;
};
function mach(u, v, led) {                           // bo Arduino dài 16, rộng 11, tâm ở gốc
  const d = rect(u, v, -8, 8, -5.5, 5.5, 1); if (d > 0) return null;
  if (rect(u, v, -9, -4.5, -4, 0) < 0) return rect(u, v, -9, -4.5, -4, 0) > -1 ? GREY : LIGHT;       // cổng USB
  if (rect(u, v, -8, -4, 1.6, 4.2) < 0) return INK;                                                  // giắc nguồn
  if (rect(u, v, -1.5, 6, .6, 3) < 0) return INK;                                                    // vi điều khiển
  if (Math.abs(v) > 4 && u > -3 && u < 7.2) return Math.floor(u + 20) % 2 ? INK : DARK;               // hàng chân cắm
  if (led !== undefined && Math.hypot(u - .5, v + 1.9) < 1.1) return led ? ON : OFF;
  return d > -1 ? PCB[0] : v < -2.4 ? PCB[2] : PCB[1];
}
function car(px, W, H, c, o = {}) {
  const ca = Math.cos(c.a), sa = Math.sin(c.a), lit = (nu, nv) => (nu * ca - nv * sa) * -.5 + (nu * sa + nv * ca) * -.87;   // nắng từ trên, hơi lệch trái
  paint(px, W, H, c.x + 1, c.y + 2.5, c.a, 19, (u, v) => rect(u, v, -14, 12, -12.5, 12.5, 4) < 0 ? [43, 43, 53, 60] : null);
  paint(px, W, H, c.x, c.y, c.a, 21, (u, v) => {
    if (o.eyes === 'sonar') {
      for (const k of [-1, 1]) { const d = Math.hypot(u - 13, v - k * 3.6); if (d < 3) return d > 2 ? INK : d > 1.1 ? LIGHT : DARK; }
      if (rect(u, v, 10.5, 12.5, -8, 8) < 0) return PCB[1];
    }
    if (o.eyes === 'line') for (const k of [0, 1]) {
      const d = rect(u, v, 11, 15.5, (k * 2 - 1) * 7 - 2, (k * 2 - 1) * 7 + 2, .6);
      if (d < 0) return Math.hypot(u - 13.2, v - (k * 2 - 1) * 7) < 1.25 ? (o.see?.[k] ? SEE : OFF) : d > -1 ? INK : DARK;
    }
    if (o.led !== undefined) { const d = Math.hypot(u - 8.6, v); if (d < 2.3) return d > 1.4 ? INK : o.led ? ON : OFF; }
    const m = mach(u + 2.5, v); if (m) return m;
    const b = rect(u, v, -14, 12, -8, 8, 3);
    if (b < 0) {
      if (b > -1.05) return INK;
      if (b > -2.2) { const nu = Math.abs(u + 1) - 13 > Math.abs(v) - 8 ? Math.sign(u + 1) : 0, l = lit(nu, nu ? 0 : Math.sign(v)); return l > .3 ? CAM[3] : l < -.3 ? CAM[0] : CAM[2]; }
      return CAM[1 + (v < 0 ? 1 : 0)];
    }
    for (const k of [-1, 1]) {                       // bánh xe, gai lốp chạy theo quãng đường của bánh
      const d = rect(u, v, -6.5, 6.5, k * 11 - 2.6, k * 11 + 2.6, 1.4); if (d > 0) continue;
      if (d > -1) return INK; const t = (((u + (k < 0 ? c.wl : c.wr)) % 4) + 4) % 4; return t < 1.5 ? GREY : DARK;
    }
    return null;
  });
}
const board = (px, W, H, x, y, led) => { paint(px, W, H, x + 1, y + 1.5, 0, 11, (u, v) => rect(u, v, -8, 8, -5.5, 5.5, 1) < 0 ? [43, 43, 53, 70] : null); paint(px, W, H, x, y, 0, 11, (u, v) => mach(u, v, led)); };
function ldr(px, W, H, x, y) {                       // mô-đun cảm biến ánh sáng
  paint(px, W, H, x, y, 0, 8, (u, v) => { const e = Math.hypot(u, v + 1.5); if (e < 3.2) return e > 2.3 ? INK : Math.abs(v + 1.5) < .6 ? OFF : [232, 190, 110]; const d = rect(u, v, -4, 4, -4, 6, 1); return d > 0 ? null : d > -1 ? PCB[0] : PCB[2]; });
}
function eye(px, W, H, x, y, see) {                  // mắt hồng ngoại, hai mắt hướng xuống
  paint(px, W, H, x, y, 0, 9, (u, v) => {
    for (const k of [-1, 1]) { const d = Math.hypot(u - k * 2.6, v - 4.5); if (d < 2.1) return d > 1.2 ? INK : k < 0 ? LIGHT : DARK; }
    if (Math.hypot(u, v + 2.4) < 1.2) return see ? SEE : OFF; const d = rect(u, v, -5, 5, -5.5, 4, 1); return d > 0 ? null : d > -1 ? PCB[0] : [58, 110, 176];
  });
}
root.ArduinoCar = { car, board, ldr, eye };
})(typeof window !== 'undefined' ? window : globalThis);
