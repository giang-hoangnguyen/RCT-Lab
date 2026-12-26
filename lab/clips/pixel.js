// Lớp hình pixel cho clip bài giảng: vẽ trên lưới 270 x 180, phóng 6 lần không làm mượt; chữ do clips.html viết đè lên ở độ nét đầy đủ.
// Bảng màu và cách viền mực giống lab/build_art.py.
const PX = (() => {
  const W = 270, H = 180, K = 3;                                    // 1 điểm lưới = 3 đơn vị vẽ của clip (810 x 540)
  const C = { BG: '#f4f5f7', INK: '#3a3a50', DARK: '#565972', MID: '#6c6e85', GREY: '#8b8bab', PALE: '#acafbf', LIGHT: '#dde4eb', WHITE: '#f8f8f8',
    ORANGE: '#ca8854', ORANGE2: '#b35e3f', PEACH: '#f0c49c', GREEN: '#2f9e64', NAVY: '#24573f', SKY: '#badecc', LEAF: '#61af5f', YELLOW: '#f0ba3c', SHADE: '#d6d8de', TILE: '#d9dde4' };
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), img = c.createImageData(W, H), buf = new Uint32Array(img.data.buffer), pack = {};
  const col = s => pack[s] ??= (0xff000000 | parseInt(s.slice(5, 7), 16) << 16 | parseInt(s.slice(3, 5), 16) << 8 | parseInt(s.slice(1, 3), 16)) >>> 0;
  const R = Math.round;
  const dot = (x, y, s) => { x = R(x); y = R(y); if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = col(s); };
  const rect = (x, y, w, h, s) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, s); };
  function line(x0, y0, x1, y1, s, on = 1, off = 0) {
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1);
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) if (i % (on + off) < on) dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, s);
  }
  // fill là mã màu, hoặc hàm (x, y) trả về mã màu
  function poly(pts, fill, edge) {
    const p = pts.map(q => [R(q[0]), R(q[1])]), ys = p.map(q => q[1]), xs = p.map(q => q[0]);
    if (fill) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      let inside = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
      if (inside) dot(x, y, typeof fill === 'function' ? fill(x, y) : fill);
    }
    if (edge) p.forEach((q, i) => line(...q, ...p[(i + 1) % p.length], edge));
  }
  function disc(x, y, r, fill, edge) {
    x = R(x); y = R(y);
    for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const q = Math.hypot(i, j); if (q <= r + .35) dot(x + i, y + j, edge && q > r - .65 ? edge : fill); }
  }
  function box(x, y, w, h, fill, edge = C.INK) { rect(x + 1, y, w - 2, h, edge); rect(x, y + 1, w, h - 2, edge); rect(x + 1, y + 1, w - 2, h - 2, fill); }
  // mũi tên có viền mực; g từ 0 đến 1 là phần đã mọc ra
  function arrow(x0, y0, x1, y1, fill, g = 1, w = 3, head = 9, hl = 6) {
    const L = Math.hypot(x1 - x0, y1 - y0) * g; if (L < hl + 1) return;
    const ux = (x1 - x0) / Math.hypot(x1 - x0, y1 - y0), uy = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0);
    const P = (a, b) => [x0 + ux * a - uy * b, y0 + uy * a + ux * b];
    poly([P(0, -w / 2), P(L - hl, -w / 2), P(L - hl, -head / 2), P(L, 0), P(L - hl, head / 2), P(L - hl, w / 2), P(0, w / 2)], fill, C.INK);
  }
  // mũi tên mảnh không viền, cho các liên kết phụ
  function thin(x0, y0, x1, y1, s) {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, P = (a, b) => [x1 - ux * a - uy * b, y1 - uy * a + ux * b];
    for (let i = 0; i < L - 4; i++) rect(R(x0 + ux * i), R(y0 + uy * i), 2, 2, s);
    poly([P(0, 0), P(6, 4), P(6, -4)], s, s);
  }
  // cung tròn dày có đầu mũi tên, góc tính bằng độ, chiều kim đồng hồ; m = -1 lật ngang thành ngược chiều
  function arc(x, y, r, a0, a1, fill, g = 1, w = 2, m = 1) {
    x = R(x); y = R(y);
    const end = a0 + (a1 - a0) * g, rad = Math.PI / 180; if (g <= .06) return;
    for (const [pad, s] of [[1, C.INK], [0, fill]])
      for (let j = -r - 5; j <= r + 5; j++) for (let i = -r - 5; i <= r + 5; i++) {
        const q = Math.abs(Math.hypot(i, j) - r), a = ((Math.atan2(j, i) / rad - a0) % 360 + 360) % 360;
        if (q <= w / 2 + pad && a <= end - a0) dot(x + m * i, y + j, s);
      }
    const h = w + 3, P = (d, k) => { const a = end * rad; return [x + m * ((r + k) * Math.cos(a) - d * Math.sin(a)), y + (r + k) * Math.sin(a) + d * Math.cos(a)]; };
    poly([P(0, -h), P(h + 3, 0), P(0, h)], fill, C.INK);
  }
  // hàm thời gian dùng chung
  const mod = (a, n) => (a % n + n) % n;
  const ramp = (t, a, b) => ease(clamp((t - a) / (b - a)));

  const glide = (t, a, b, e = .5) => { const s = clamp(t - a, 0, b - a), n = b - a - e; return s < e ? s * s / (2 * e * n) : s > b - a - e ? 1 - (b - a - s) ** 2 / (2 * e * n) : (s - e / 2) / n; };
  // vẽ một nhóm hình rồi chồng ngay lên khung theo độ mờ hiện tại, để xen kẽ được với chữ
  const layer = f => { buf.fill(0); f(); out.show(); };
  const G = v => R(v / K);
  function card(x, y, w, h, edge = C.INK, fat = false) {              // toạ độ theo đơn vị của clip
    [x, y, w, h] = [x, y, w, h].map(G); rect(x + 1, y + 2, w, h, C.SHADE); box(x, y, w, h, C.WHITE, edge);
    if (fat) { rect(x + 1, y + 1, w - 2, h - 2, edge); rect(x + 2, y + 2, w - 4, h - 4, C.WHITE); }
  }
  function bar(x, y, w, u, fill, h = 5) { [x, y, w] = [x, y, w].map(G); box(x, y, w, h, C.LIGHT); const n = R((w - 2) * u); if (n > 0) rect(x + 1, y + 1, n, h - 2, fill); }
  const TEMP = ['..###..', '..#.#..', '..#.#..', '..#.#..', '..###..', '..###..', '.#####.', '.#####.', '.#####.', '..###..'];
  const SUN = ['.....#.....', '.#...#...#.', '..#.....#..', '....###....', '...#####...', '##.#####.##', '...#####...', '....###....', '..#.....#..', '.#...#...#.', '.....#.....'];
  function icon(k, x, y, s) {
    x = G(x); y = G(y); const art = k === 'temp' ? TEMP : k === 'light' ? SUN : null;
    if (art) art.forEach((r, j) => [...r].forEach((v, i) => v === '#' && dot(x + i - (r.length >> 1), y + j - (art.length >> 1), s)));
    if (k === 'sound') [-4, -2, 0, 2, 4].forEach((q, i) => { const h = [1, 3, 5, 3, 1][i]; rect(x + q, y - h, 1, 2 * h + 1, s); });
    if (k === 'touch') { disc(x, y, 5, C.WHITE, s); disc(x, y, 2, s); }
  }
  // khung màn OLED; hình 128 x 64 đặt lên sau, mỗi điểm đúng 2k điểm video nên vuông đều
  function frame(cx, cy, k) { const x0 = Math.floor((cx - 64 * k) / K) - 2, x1 = Math.ceil((cx + 64 * k) / K) + 2, y0 = Math.floor((cy - 32 * k) / K) - 2, y1 = Math.ceil((cy + 32 * k) / K) + 2; box(x0, y0, x1 - x0, y1 - y0, C.DARK); rect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4, OFF); }
  function glass(cx, cy, k) { layer(() => frame(cx, cy, k)); g.imageSmoothingEnabled = false; g.drawImage(oled, cx - 64 * k, cy - 32 * k, 128 * k, 64 * k); g.imageSmoothingEnabled = true; }
  function pill(s, x, y, color) {
    g.font = '700 15px "Be Vietnam Pro"'; const w = G(g.measureText(s).width + 27);
    layer(() => box(G(x) - (w >> 1), G(y) - 5, w, 11, C.WHITE)); text(s, (G(x) - (w >> 1) + w / 2) * K, y + 6, 15, color, 700, 'center');
  }
  const out = { W, H, K, C, mod, ramp, glide, layer, card, bar, icon, glass, pill, dot, rect, line, poly, disc, box, arrow, thin, arc,
    clear: () => buf.fill(col(C.BG)),
    show() { c.putImageData(img, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, W * K, H * K); g.imageSmoothingEnabled = true; } };
  return out;
})();
