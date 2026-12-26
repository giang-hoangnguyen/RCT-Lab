// ---------- Clip bánh mecanum, hình pixel ----------
// Nhìn từ trên vẽ con lăn CHẠM ĐẤT (nhìn xuyên): FL, RR là "/", FR, RL là "\". Lực khi bánh quay tiến hướng dọc trục con lăn.
{
  const { C, mod, ramp, glide } = PX, ART = 12;                                       // hình đổi 12 lần mỗi giây, chữ vẫn mượt
  const WHEELS = [['FL', -1, -1, 1], ['FR', 1, -1, -1], ['RL', -1, 1, -1], ['RR', 1, 1, 1]];      // tên, bên, trước/sau, chiều nghiêng con lăn
  const MOVES = [
    { name: 'Tiến', spin: [1, 1, 1, 1], go: [0, -1], far: 26 }, { name: 'Đi ngang', spin: [1, -1, -1, 1], go: [1, 0], far: 54 },
    { name: 'Quay tại chỗ', spin: [1, -1, 1, -1], turn: 1, far: 48 }, { name: 'Đi chéo', spin: [1, 0, 0, 1], go: [.5, -.5], far: 48 }];
  const T = [0, 6.6, 10.6, 15.4, 20.2, 25.4, 30];
  const roller = (s, n, hot) => { const q = mod(s, n) / n; return q < .24 ? C.DARK : hot ? (q < .45 || q > .9 ? C.ORANGE : C.PEACH) : q < .42 || q > .9 ? C.PALE : q < .75 ? C.LIGHT : C.WHITE; };

  function car(cx, cy, ang, shift) {
    const co = Math.cos(ang), si = Math.sin(ang), P = (u, v) => [cx + u * co - v * si, cy + u * si + v * co];
    const quad = (u, v, w, h, fill, edge = C.INK) => PX.poly([P(u, v), P(u + w, v), P(u + w, v + h), P(u, v + h)], fill, edge);
    const shell = d => [[-22, -39], [22, -39], [30, -31], [30, 31], [22, 39], [-22, 39], [-30, 31], [-30, -31]].map(([u, v]) => P(u - Math.sign(u) * d, v - Math.sign(v) * d));
    PX.poly([[-45, -38], [45, -38], [45, 38], [-45, 38]].map(([u, v]) => { const p = P(u, v); return [p[0] + 2, p[1] + 4]; }), C.SHADE);
    [-23, 23].forEach(v => quad(-36, v - 3, 72, 6, C.MID));
    WHEELS.forEach(([, a, b, k], i) => {
      const u0 = a * 39, v0 = b * 23;
      quad(u0 - 7, v0 - 13, 14, 26, (x, y) => { const du = (x - cx) * co + (y - cy) * si - u0, dv = -(x - cx) * si + (y - cy) * co - v0; return roller(Math.round(du) + k * (Math.round(dv) - shift[i]), 6); });
    });
    PX.poly(shell(0), C.PALE, C.INK); PX.poly(shell(4), C.LIGHT, C.GREY);
    [-1, 1].forEach(a => quad(a * 15 - 5, -38, 10, 3, C.YELLOW));                                 // hai đèn pha chỉ phía trước
    quad(-20, -28, 18, 14, C.LEAF); quad(-15, -24, 7, 6, C.INK); PX.dot(...P(-5, -17), C.WHITE);    // mạch điều khiển
    quad(-21, 10, 22, 18, C.ORANGE); quad(-21, 15, 22, 4, C.ORANGE2, null);                        // pin
    PX.disc(...P(13, 12), 9, C.MID, C.INK); PX.disc(...P(13, 12), 5, C.DARK, C.INK);               // lidar
    const w = shift[4] || 0; PX.rect(...P(13 + 3 * Math.cos(w), 12 + 3 * Math.sin(w)).map(v => Math.round(v) - 1), 2, 2, C.SKY);
    PX.line(...P(-2, -21), ...P(13, -21), C.INK); PX.line(...P(13, -21), ...P(13, 2), C.INK);      // dây nối
    return P;
  }
  const label = (s, p, size = 17, color = NAVY) => text(s, p[0] * 3, p[1] * 3 + size * .36, size, color, 700, 'center');
  function legend(ring) {
    PX.arrow(14, 171, 14, 158, C.ORANGE, 1, 3, 8, 6); PX.arrow(53, 158, 53, 171, C.NAVY, 1, 3, 8, 6); PX.arrow(87, 165, 101, 165, C.GREEN, 1, 3, 8, 6);
    if (ring) PX.disc(125, 165, 4, C.BG, C.GREY);
    return () => { [['quay tiến', 63], ['quay lùi', 180], ['lực', 315]].forEach(([s, x]) => text(s, x, 499, 15, INK, 600)); if (ring) text('đứng yên', 396, 499, 15, INK, 600); };
  }

  function wheelScene(t, q) {
    const roll = q * 22;                                            // quãng đường bánh lăn, tính bằng điểm lưới
    const cx = 67, cy = 99, r = 31, spin = roll / r, up = [183, 99];
    for (let x = -12; x < 60; x++) { const a = mod(x * 12 - roll, 108); if (x < 9) PX.line(14 + a, 131, 14 + Math.min(108, a + 6), 131, C.GREY); }
    PX.line(14, 130, 122, 130, C.INK);
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y); if (d > r + .4) continue;
      const a = mod(Math.atan2(y, x) - spin + (d - 26) * .035, Math.PI / 6) / (Math.PI / 6);
      PX.dot(cx + x, cy + y, d > r - .7 ? C.INK : d > 20 ? (a < .2 ? C.DARK : a < .38 ? C.PALE : a < .75 ? C.LIGHT : C.WHITE) : d > 19 ? C.INK : x + y < -12 ? C.LIGHT : C.PALE);
    }
    for (let i = 0; i < 6; i++) PX.box(Math.round(cx + 12 * Math.cos(spin + i * Math.PI / 3)) - 2, Math.round(cy + 12 * Math.sin(spin + i * Math.PI / 3)) - 2, 5, 5, C.WHITE);
    PX.disc(cx, cy, 6, C.ORANGE, C.INK); PX.rect(cx - 1, cy - 1, 3, 3, C.WHITE);
    PX.arc(cx, cy, 40, 212, 312, C.ORANGE, ramp(q, .4, 1.2), 3);

    const see = q > 1.3;
    if (see) {
      const n = 16, x0 = up[0] - 18, y0 = up[1] - 36, sh = Math.round(roll), near = Math.floor((0 + 8 - sh) / n);        // con lăn đang ở chính giữa là con lăn chạm đất
      PX.rect(x0 + 3, y0 + 4, 37, 73, C.SHADE); PX.box(x0 - 1, y0 - 1, 39, 75, C.DARK);
      for (let y = 0; y < 73; y++) for (let x = 0; x < 37; x++) { const s = x - 18 + y - 36 - sh + 8; PX.dot(x0 + x, y0 + y, roller(s, n, Math.floor(s / n) === near && q > 1.9)); }
      [[0, 0], [36, 0], [0, 72], [36, 72]].forEach(([x, y]) => PX.dot(x0 + x, y0 + y, C.INK));
      PX.arrow(155, 114, 155, 84, C.ORANGE, ramp(q, 1.4, 1.9), 3, 9, 7);
      const F = ramp(q, 2.5, 3.1), d1 = ramp(q, 3.4, 3.9), d2 = ramp(q, 3.9, 4.4), L = 38;
      if (d1 > 0) { PX.line(up[0], up[1], up[0], up[1] - L * d1, C.NAVY, 3, 2); if (d1 === 1) PX.poly([[up[0] - 3, up[1] - L + 5], [up[0], up[1] - L], [up[0] + 3, up[1] - L + 5]], C.NAVY, C.NAVY); }
      if (d2 > 0) { PX.line(up[0], up[1], up[0] + L * d2, up[1], C.NAVY, 3, 2); if (d2 === 1) PX.poly([[up[0] + L - 5, up[1] - 3], [up[0] + L, up[1]], [up[0] + L - 5, up[1] + 3]], C.NAVY, C.NAVY); }
      if (d2 === 1) { PX.line(up[0] + 4, up[1] - L, up[0] + L, up[1] - L, C.GREY, 2, 2); PX.line(up[0] + L, up[1] - L, up[0] + L, up[1] - 4, C.GREY, 2, 2); }
      PX.arrow(up[0], up[1], up[0] + L, up[1] - L, C.GREEN, F, 4, 12, 9);
      if (q > 4.6) PX.box(up[0] + 25, up[1] - 19, 24, 12, C.WHITE);
    }
    PX.show(); title('BÁNH MECANUM', 'Con lăn nghiêng 45°');
    g.globalAlpha = show(t, .7, 99); text('quay tiến', 201, 146, 17, TAG, 700, 'center'); text('nhìn từ bên', 201, 432, 15, MUTED, 600, 'center');
    g.globalAlpha = show(t, 1.5, 99); text('con lăn chạm đất, nhìn từ trên', 549, 447, 15, MUTED, 600, 'center');
    g.globalAlpha = show(t, 2.9, 99); text('F', 670, 178, 22, '#1d7a4a', 700);
    g.globalAlpha = show(t, 3.7, 99); text('dọc', 549, 175, 16, NAVY, 700, 'center');
    g.globalAlpha = show(t, 4.2, 99); text('ngang', 672, 303, 16, NAVY, 700);
    if (q > 4.6) { g.globalAlpha = 1; text('45°', 660, 263.5, 15, TAG, 700, 'center'); }
  }

  const CX = 135, CY = 97, names = (P, turn) => WHEELS.forEach(([n, a, b]) => label(n, P(a * 39, b * (turn ? 45 : 43))));
  const force = (P, i, dir, grow, color = C.GREEN) => { const [, a, b, k] = WHEELS[i], u = a * 39, v = b * 23, L = 17 * dir; PX.arrow(...P(u - k * L * .25, v + L * .25), ...P(u + k * L, v - L), color, grow, 3, 9, 6); };

  function overview(t, q) {
    const y = Math.round(12 * (1 - glide(q, 0, 1.5)));
    const P = car(CX, CY + y, 0, Array(4).fill(-y));
    WHEELS.forEach((_, i) => force(P, i, 1, ramp(q, 2 + i * .2, 2.35 + i * .2)));
    const words = legend(); PX.show(); title('XE MECANUM', 'Nhìn từ trên');
    g.globalAlpha = show(t, 1.3, 99); names(P); text('phía trước', 405, 161, 14, NAVY, 600, 'center');
    g.globalAlpha = 1; words();
    g.globalAlpha = show(t, 2, 99); text('lực khi bánh quay tiến', 768, 499, 15, MUTED, 600, 'right');
  }
  function move(t, q, m, len) {
    const way = glide(q, 1.5, len - .2), far = Math.round(way * m.far), ang = m.turn ? way * 2 * Math.PI : 0;
    const [gx, gy] = m.go || [0, 0]; const cx = CX + Math.round(gx * (far - m.far / 2)), cy = CY + Math.round(gy * (far - m.far / 2));      // xe đi đúng quãng đường bánh lăn
    const P = car(cx, cy, ang, [...m.spin.map(s => s * far), q * 3]);
    m.spin.forEach((s, i) => {
      const [, a, b] = WHEELS[i], u = a * 55, v = b * 23, gr = ramp(q, .4 + i * .1, .8 + i * .1);
      if (s) { PX.arrow(...P(u, v + 10 * s), ...P(u, v - 10 * s), s > 0 ? C.ORANGE : C.NAVY, gr, 3, 9, 6); force(P, i, s, ramp(q, 1, 1.4)); }
      else if (gr > .5) PX.disc(...P(u, v), 4, C.BG, C.GREY);
    });
    const big = ramp(q, 1.5, 2), d = gx && gy ? 19 : 24;
    if (m.turn) PX.arc(CX, CY, 17, -210, 70, C.ORANGE, big, 4);
    else PX.arrow(cx - Math.sign(gx) * d, cy - Math.sign(gy) * d, cx + Math.sign(gx) * (d + 3), cy + Math.sign(gy) * (d + 3), C.ORANGE, big, 6, 16, 11);
    const words = legend(m.spin.includes(0));
    const on = m.spin.map((_, i) => q > .5 + i * .1); on.forEach((v, i) => v && PX.box(171 + i * 22, 159, 20, 13, C.WHITE));
    PX.show(); title('XE MECANUM', m.name); names(P, m.turn);
    if (!m.turn) text('phía trước', cx * 3, cy * 3 - 130, 14, NAVY, 600, 'center');
    words();
    on.forEach((v, i) => { const s = m.spin[i]; if (v) text(WHEELS[i][0] + (s > 0 ? ' +' : s < 0 ? ' −' : ' 0'), 543 + i * 66, 502, 14, s > 0 ? TAG : s < 0 ? NAVY : MUTED, 700, 'center'); });
  }
  CLIPS.mecanum = [t => {
    const i = Math.max(0, T.findIndex((_, k) => t < T[k + 1])), s = t - T[i], q = Math.floor(s * ART + 1e-6) / ART;
    g.globalAlpha = 1; PX.clear();
    if (i === 0) wheelScene(s, q); else if (i === 1) overview(s, q); else move(s, q, MOVES[i - 2], T[i + 1] - T[i]);
    g.globalAlpha = 1;
  }, 30];
}
