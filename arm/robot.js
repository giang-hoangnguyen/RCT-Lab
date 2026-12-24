/* Vẽ tay máy kiểu robot công nghiệp bằng pixel. Nhận tọa độ khớp đã đổi ra px, ghi thẳng vào mảng RGBA,
   nên game.js (trình duyệt) và build_art.py (qua Node, làm ảnh thẻ) dùng chung một hình. */
(root => {
const INK = [58, 58, 80], DARK = [86, 89, 114], MID = [108, 110, 133], GREY = [139, 139, 171], PALE = [172, 175, 191], LIGHT = [221, 228, 235], WHITE = [248, 248, 248];
const CAM = [[176, 84, 44], [222, 118, 54], [243, 153, 82], [255, 203, 146]];       // cam: tối, thường, sáng, bóng
const XAM = [DARK, MID, GREY, PALE], BAC = [GREY, PALE, LIGHT, WHITE];
const LX = -.5, LY = -.87;                          // hướng sáng: từ trên, hơi lệch trái
const tone = (set, t) => set[t < -.38 ? 0 : t < .22 ? 1 : t < .55 ? 2 : t < .8 ? 3 : 2];

function draw(px, W, H, P, open) {
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  const scan = (x0, y0, x1, y1, f) => { for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { const c = f(x, y); if (c) put(x, y, c); } };
  const unit = (a, b) => { const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / n, (b[1] - a[1]) / n, n]; };
  const go = (p, u, a, b = 0) => [p[0] + u[0] * a - u[1] * b, p[1] + u[1] * a + u[0] * b];

  // khâu thon từ r0 tới r1; skin(dọc theo khâu tính từ a, dài, lệch ngang / bán kính, độ sáng) trả về màu
  const link = (a, b, r0, r1, skin) => {
    const u = unit(a, b), n = u[2], R = Math.max(r0, r1) + 1, l = -u[1] * LX + u[0] * LY, nl = Math.sign(l || 1) * Math.max(.75, Math.abs(l));
    scan(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (x, y) => {
      const t = (x - a[0]) * u[0] + (y - a[1]) * u[1], s = -(x - a[0]) * u[1] + (y - a[1]) * u[0], c = Math.max(0, Math.min(n, t)), r = r0 + (r1 - r0) * c / n, d = Math.hypot(t - c, s);
      return d > r ? null : d > r - 1.1 ? INK : skin(t, n, s / r, s / r * nl * 1.15);
    });
  };
  // hộp xoay theo khâu: nửa dài hx, nửa rộng hy
  const box = (c, u, hx, hy, set) => {
    const R = hx + hy + 1, nl = -u[1] * LX + u[0] * LY, tl = u[0] * LX + u[1] * LY;
    scan(c[0] - R, c[1] - R, c[0] + R, c[1] + R, (x, y) => {
      const t = (x - c[0]) * u[0] + (y - c[1]) * u[1], s = -(x - c[0]) * u[1] + (y - c[1]) * u[0], e = Math.max(Math.abs(t) - hx, Math.abs(s) - hy);
      return e > 0 ? null : e > -1.05 ? INK : tone(set, (s / hy * nl + t / hx * tl) * .7);
    });
  };
  const joint = (p, r, ang) => {                    // vỏ động cơ: vành tối, nắp sáng, ba bu lông xoay theo khâu
    const bolts = [0, 1, 2].map(k => [Math.cos(ang + k * 2.094) * r * .42, Math.sin(ang + k * 2.094) * r * .42]);
    scan(p[0] - r, p[1] - r, p[0] + r, p[1] + r, (x, y) => {
      const dx = x - p[0], dy = y - p[1], d = Math.hypot(dx, dy), l = (dx * LX + dy * LY) / r;
      if (d > r) return null;
      if (d > r - 1.1) return INK;
      if (d > r - 2.5) return l > .25 ? GREY : DARK;
      if (r > 6 && bolts.some(b => Math.hypot(dx - b[0], dy - b[1]) < .75)) return MID;
      if (r <= 6 && d < .8) return MID;
      return l > .22 ? WHITE : l > -.2 ? LIGHT : PALE;
    });
  };

  const n = P.length - 1, E = P[n], end = unit(P[n - 1], E), angle = i => Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]);
  const palm = go(E, end, -13);

  // cẳng tay (và khâu kẹp ở tay 3 khâu): có hộp động cơ phía sau khuỷu, vòng cổ sáng gần đầu
  for (let i = n; i >= 2; i--) {
    const a = P[i - 1], u = unit(a, P[i]), b = i === n ? go(P[i], u, -15) : P[i], small = i === 3;
    if (!small) link(go(a, u, -10), go(a, u, 4), 5.6, 6.2, (t, len, s, l) => (t > 0 && t < 5 && Math.round(t) % 2 ? DARK : tone(XAM, l)));
    link(a, b, small ? 4.4 : 6, small ? 4 : 4.3, (t, len, s, l) => {
      if (t > len - 4 && t < len - 1.8) return tone(BAC, l);
      if (!small && t > 13 && t < len - 9 && Math.abs(s) < .3) return CAM[0];
      return tone(CAM, l);
    });
  }
  // bàn kẹp hai ngón song song, má trong có đệm sáng
  const g = 6 + open * 3;
  for (const k of [-1, 1]) {
    const c = go(E, end, -4.5, k * (g + 1.2)); box(c, end, 7.5, 2.1, BAC);
    const p = go(E, end, .5, k * (g - .7)); box(p, end, 2.6, 1.3, [CAM[1], CAM[1], CAM[2], CAM[2]]);
  }
  box(palm, end, 2.9, 10.4, XAM);
  // bắp tay
  link(P[0], P[1], 7.6, 6.6, (t, len, s, l) => {
    if (t > 14 && t < len - 13 && Math.abs(s) < .36) return Math.abs(s) > .2 || t < 15.2 || t > len - 14.2 ? CAM[0] : (Math.floor(t / 4) % 2 ? DARK : MID);
    if (t > len - 11.5 && t < len - 9.5) return tone(BAC, l);
    return tone(CAM, l);
  });
  joint(P[0], 8.4, angle(0)); joint(P[1], 7.4, angle(1)); if (n > 2) joint(P[2], 5.4, angle(2));
}
/* Băng tải nhìn ngang, nâng hạ được: x0..x1 là hai đầu, top là mặt băng, floor là sàn, shift là quãng băng đã chạy (px) */
const XANH = [[36, 87, 63], [70, 132, 96], [118, 180, 136]];
function belt(px, W, H, x0, x1, top, floor, shift) {
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  const box = (a, b, c, d, f) => { for (let y = b; y < d; y++) for (let x = a; x < c; x++) put(x, y, x === a || x === c - 1 || y === b || y === d - 1 ? INK : f(x - a, y - b)); };
  x0 = Math.round(x0); x1 = Math.round(x1); top = Math.round(top); const T = 12, cy = top + T / 2 - .5, r = T / 2, low = top + T;
  for (const x of x0 < 0 ? [x1 - 18, x1 - 84, x1 - 150] : [x0 + 10, x0 + 76, x0 + 142]) {      // chân: ống ngoài đứng yên, trục trong thò ra theo độ cao
    const mid = Math.max(low + 1, floor - 16);
    if (mid > low) box(x + 2, low - 1, x + 7, mid + 1, u => u < 2 ? WHITE : PALE);
    box(x, mid, x + 9, floor, u => u < 3 ? XANH[2] : u < 6 ? XANH[1] : XANH[0]); box(x - 3, floor - 3, x + 12, floor + 1, () => GREY);
  }
  for (let y = top; y < low; y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const c = Math.max(x0 + r, Math.min(x1 - r, x)), d = Math.hypot(x - c, y - cy); if (d > r) continue;
    const side = y < cy ? 1 : -1, tick = (((x - side * shift) % 8) + 8) % 8 < 1.5;
    if (d > r - 1) { put(x, y, INK); continue; }
    if (d > r - 2.6) { put(x, y, tick ? PALE : DARK); continue; }                              // dây băng
    const e = Math.min(Math.hypot(x - x0 - r, y - cy), Math.hypot(x - x1 + r, y - cy));         // con lăn hai đầu
    const m = (((x - x0 - r) % 22) + 22) % 22 - 11;
    put(x, y, e < 1.2 ? INK : e < 3.4 ? LIGHT : Math.hypot(m, y - cy) < 1.6 ? DARK : y < cy ? XANH[2] : XANH[1]);
  }
}
root.ArmRobot = { draw, belt };
})(typeof window !== 'undefined' ? window : globalThis);
