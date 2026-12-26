// ---------- Clip quadrotor khung chữ X, hình pixel ----------
// Nhìn từ trên: 1 trước trái, 2 trước phải, 3 sau phải, 4 sau trái. 1, 3 quay thuận chiều kim đồng hồ; 2, 4 quay ngược.
{
  const { C, ramp, glide } = PX, ART = 12;
  const ROTORS = [[-1, -1, 1], [1, -1, -1], [1, 1, 1], [-1, 1, -1]];                       // bên, trước/sau, chiều quay
  const T = [0, 5, 10, 15, 20, 25, 31, 37];
  const LOOK = { fast: [C.PEACH, C.ORANGE, 9], slow: [C.PALE, C.NAVY, 3], keep: [C.SKY, C.GREEN, 6], dim: ['#ebedf0', C.PALE, 2] };   // nền, viền, tốc độ (rad/s; dưới nửa vòng cánh mỗi hình)
  const say = (a, t, f) => { g.globalAlpha = show(t, a, 99, .35); f(); g.globalAlpha = 1; };

  // góc cánh sau q giây: chạy đều ở tốc độ "giữ nguyên" rồi đổi sang tốc độ mới tại các mốc
  const phase = (q, steps) => steps.reduce((s, [a, st], i) => s + LOOK[st][2] * Math.max(0, Math.min(q, steps[i + 1]?.[0] ?? 1e9) - a), 0);
  const now = (q, steps) => steps.reduce((s, [a, st]) => q >= a ? st : s, steps[0][1]);

  // quad nhìn từ trên; mỗi cánh { st, ph }; trả về hàm viết chữ
  function top(cx, cy, k, ang, rot, { shadow = 5, front = 1, num = 15 } = {}) {
    const co = Math.cos(ang), si = Math.sin(ang), P = (u, v) => [cx + (u * co - v * si) * k, cy + (u * si + v * co) * k], deg = ang * 180 / Math.PI;
    const A = 33, r = Math.round(17 * k), at = ROTORS.map(([a, b]) => P(a * A, b * A));
    at.forEach(([x, y]) => PX.disc(x + shadow * .6, y + shadow, r, C.SHADE));
    PX.poly([[-13, -13], [13, -13], [13, 13], [-13, 13]].map(([u, v]) => { const p = P(u, v); return [p[0] + shadow * .6, p[1] + shadow]; }), C.SHADE);
    ROTORS.forEach(([a, b]) => PX.poly([P(a * 3, -b * 3), P(-a * 3, b * 3), P(a * (A - 3), b * (A + 3)), P(a * (A + 3), b * (A - 3))], C.GREY, C.INK));
    at.forEach(([x, y], i) => {
      const { st, ph } = rot[i], [fill, edge] = LOOK[st], m = ROTORS[i][2], a = m * ph + ang + .7, L = r - 2, X = Math.round(x), Y = Math.round(y);
      PX.disc(X, Y, r, fill, edge);
      const B = (u, v) => [X + u * Math.cos(a) - v * Math.sin(a), Y + u * Math.sin(a) + v * Math.cos(a)];
      PX.poly([B(-L, -2), B(L, -2), B(L, 2), B(-L, 2)], st === 'dim' ? C.LIGHT : C.MID, st === 'dim' ? C.PALE : C.INK);
      PX.disc(X, Y, num > 13 ? 5 : 4, C.WHITE, st === 'dim' ? C.PALE : C.INK);
      const a0 = i < 2 ? 190 : 10;
      if (st !== 'dim') PX.arc(X, Y, r + 5, a0 + m * deg, a0 + 90 + m * deg, st === 'keep' ? C.LEAF : edge, 1, st === 'fast' ? 2 : 1, m);
    });
    const oct = h => [[-h + 4, -h], [h - 4, -h], [h, -h + 4], [h, h - 4], [h - 4, h], [-h + 4, h], [-h, h - 4], [-h, -h + 4]].map(([u, v]) => P(u, v));
    PX.poly(oct(14), C.PALE, C.INK); PX.poly(oct(11), C.LIGHT, C.GREY);
    PX.poly([P(0, -11), P(5, -5), P(-5, -5)], C.ORANGE, C.INK);                            // mũi quad
    PX.poly([P(-5, -1), P(5, -1), P(5, 8), P(-5, 8)], C.LEAF, C.INK); PX.poly([P(-2, 2), P(2, 2), P(2, 5), P(-2, 5)], C.INK, C.INK);
    if (front) PX.arrow(...P(0, -17), ...P(0, -31), C.NAVY, 1, 3, 9, 6);
    return () => {
      at.forEach(([x, y], i) => text(String(i + 1), Math.round(x) * 3 + 1.5, Math.round(y) * 3 + 1.5 + num * .36, num, rot[i].st === 'dim' ? '#8d929c' : INK, 700, 'center'));
      if (front) { const p = P(0, -39 - 8 * Math.abs(si)); text('TRƯỚC', p[0] * 3 + 1.5, p[1] * 3 + 5, 15, NAVY, 700, 'center'); }
    };
  }

  // quad nhìn ngang hoặc từ sau; hai đầu [trạng thái, góc cánh, độ dài lực đẩy]
  function side(cx, cy, tilt, ends) {
    const co = Math.cos(tilt), si = Math.sin(tilt), P = (u, v) => [cx + u * co - v * si, cy + u * si + v * co];
    const quad = (u, v, w, h, fill, edge = C.INK) => PX.poly([P(u, v), P(u + w, v), P(u + w, v + h), P(u, v + h)], fill, edge);
    ends.forEach(([st, , len], i) => { const u = i ? 28 : -28; PX.arrow(...P(u, -13), ...P(u, -13 - len), st === 'keep' ? C.LEAF : LOOK[st][1], 1, 3, 9, 6); });
    quad(-28, -2, 56, 4, C.GREY);
    [-9, 9].forEach(u => { PX.line(...P(u, 5), ...P(u * 1.3, 11), C.INK); PX.line(...P(u * 1.3 - 3, 11), ...P(u * 1.3 + 3, 11), C.INK); });
    ends.forEach(([st, ph], i) => {
      const u = i ? 28 : -28, w = 4 + 10 * Math.abs(Math.cos(ph));
      quad(u - 3, -9, 6, 11, C.DARK); PX.line(...P(u - 14, -11), ...P(u + 14, -11), C.PALE);
      quad(u - w, -12, 2 * w, 2, st === 'keep' ? C.LEAF : LOOK[st][1]);
    });
    quad(-13, -5, 26, 10, C.PALE); quad(-10, -3, 20, 3, C.LIGHT, null); quad(8, -1, 3, 2, C.ORANGE, null);
    return P;
  }

  // nửa vòng phía gần người xem, dir = 1 chỉ sang phải
  function sag(cx, y, w, depth, dir, fill, gr = 1) {
    if (gr < .15) return;
    const n = Math.round(2 * w * gr), pt = i => [cx - dir * w + dir * i, y + depth * (1 - ((i - w) / w) ** 2)];
    for (const [p, s] of [[1, C.INK], [0, fill]]) for (let i = 0; i <= n - 3; i++) { const [x, v] = pt(i); PX.rect(Math.round(x) - p, Math.round(v) - p, 2 + 2 * p, 2 + 2 * p, s); }
    const [x, v] = pt(n), sl = -2 * depth * (n - w) / w / w, L = Math.hypot(1, sl), ux = dir / L, uy = sl / L;
    PX.poly([[x + ux * 3, v + uy * 3 + 1], [x - ux * 5 - uy * 5, v - uy * 5 + ux * 5 + 1], [x - ux * 5 + uy * 5, v - uy * 5 - ux * 5 + 1]], fill, C.INK);
  }

  const panel = (x, y, w, h) => { PX.rect(x + 2, y + 3, w, h, C.SHADE); PX.box(x, y, w, h, C.WHITE); };
  const PXX = 167, PM = 212;                                         // khung phải: mép trái, tâm
  const head = s => text(s, 516, 150, 14, MUTED, 600);
  function legend(items) {
    items.forEach(([st], i) => PX.disc([17, 48, 81][i], 165, 4, LOOK[st][0], LOOK[st][1]));
    return () => items.forEach(([, s], i) => text(s, [72, 165, 264][i], 500, 15, INK, 600));
  }
  const LEG = [['fast', 'nhanh'], ['slow', 'chậm'], ['keep', 'giữ nguyên']];
  function pills(list) {                                             // [chữ, màu, bề rộng], xếp từ phải sang
    let x = 258; const at = list.slice().reverse().map(([s, c, w]) => { x -= w; PX.box(x, 158, w, 14, C.WHITE); const m = (x + w / 2) * 3; x -= 2; return [s, c, m]; });
    return () => at.forEach(([s, c, m]) => text(s, m, 501, 14, c, 700, 'center'));
  }

  const QX = 87, QY = 98;
  const all = (q, sts) => sts.map(st => { const steps = Array.isArray(st) ? st : [[0, st]]; return { st: now(q, steps), ph: phase(q, steps) }; });
  const from = (a, st) => [[0, 'keep'], [a, st]];

  function s1(t, q) {
    const w = top(QX, QY, 1, 0, all(q, ['keep', 'keep', 'keep', 'keep']));
    if (q > .9) {
      panel(PXX, 42, 91, 108);
      if (q > 1.2) PX.arc(180, 70, 8, 200, 320, C.ORANGE, ramp(q, 1.2, 1.7), 2);
      if (q > 2) PX.arc(184, 97, 8, 200, 320, C.NAVY, ramp(q, 2, 2.5), 2, -1);
      if (q > 3) PX.line(173, 118, 251, 118, C.PALE);
    }
    PX.show(); title('QUADROTOR', 'Bốn cánh quạt, khung chữ X'); w();
    if (q > .9) head('chiều quay');
    say(1.4, t, () => { text('1, 3 quay thuận', 588, 203, 16, INK, 700); text('chiều kim đồng hồ', 588, 225, 13.5, MUTED, 600); });
    say(2.2, t, () => { text('2, 4 quay ngược', 588, 284, 16, INK, 700); text('chiều kim đồng hồ', 588, 306, 13.5, MUTED, 600); });
    say(3.1, t, () => { text('Hai cặp chéo quay', 519, 390, 16, NAVY, 700); text('ngược nhau', 519, 415, 16, NAVY, 700); });
  }

  function s2(t, q) {
    const one = [[0, 'keep'], [3.3, 'fast']], ph = phase(q, one), len = 21 + Math.round(9 * ramp(q, 3.3, 3.8)), wd = 6 + 22 * Math.abs(Math.cos(ph));
    const w = top(QX, QY, 1, 0, [{ st: 'fast', ph }, ...all(q, ['dim', 'dim', 'dim'])]);
    panel(PXX, 42, 91, 108);
    PX.arrow(PM, 91, PM, 91 - len, C.ORANGE, ramp(q, .5, 1), 4, 12, 8);
    PX.box(PM - 5, 95, 11, 15, C.DARK); PX.rect(PM - 3, 97, 2, 11, C.GREY);
    PX.box(PM - 32, 109, 65, 6, C.PALE); PX.rect(PM - 31, 110, 63, 2, C.LIGHT);
    PX.line(PM - 29, 93, PM + 29, 93, C.PALE); PX.box(Math.round(PM - wd), 91, Math.round(2 * wd) + 1, 4, C.ORANGE);
    sag(PM, 96, 25, 5, -1, C.ORANGE, ramp(q, 1.1, 1.6));                                   // quạt thuận chiều kim đồng hồ: mép gần chạy sang trái
    sag(PM, 117, 25, 5, 1, C.NAVY, ramp(q, 1.9, 2.4));                                     // thân bị xoắn sang phải
    const l = legend([['fast', 'quạt đang xét']]);
    PX.show(); title('QUADROTOR', 'Mỗi quạt: lực đẩy và mô-men'); w(); l(); head('một quạt, nhìn ngang');
    say(.8, t, () => text('lực đẩy', 668, 228, 16, TAG, 700));
    say(2.2, t, () => text('thân bị xoắn ngược lại', 637.5, 396, 14.5, NAVY, 700, 'center'));
    say(3.4, t, () => text('Quay nhanh → lực đẩy lớn hơn', 637.5, 432, 14, INK, 700, 'center'));
  }

  function s3(t, q) {                                                // bay lên, rồi trở về tốc độ cũ để lơ lửng
    const st = [[0, 'keep'], [.7, 'fast'], [3.3, 'keep']], up = glide(q, .9, 3.4), r = all(q, [st, st, st, st]);
    const w = top(QX, QY, 1, 0, r, { shadow: 3 + Math.round(6 * up) });
    panel(PXX, 42, 91, 108);
    const len = 20 + Math.round(8 * (ramp(q, .7, 1.1) - ramp(q, 3.3, 3.7))), cy = 111 - Math.round(12 * up);
    PX.arrow(PM, cy + 6, PM, cy + 27, C.NAVY, 1, 3, 9, 6);
    side(PM, cy, 0, [[r[0].st, r[0].ph, len], [r[1].st, r[1].ph + 1, len]]);
    const l = legend(LEG), p = q >= .9 && q < 3.3 ? pills([['1, 2, 3, 4 nhanh', TAG, 48]]) : () => {};
    PX.show(); title('QUADROTOR', 'Cả 4 cùng nhanh → bay lên'); w(); l(); p(); head('nhìn ngang');
    text('trọng lực', 660, (cy + 23) * 3, 14.5, NAVY, 700);
    say(3.5, t, () => text('Lực đẩy = trọng lực → lơ lửng', 637.5, 432, 14, INK, 700, 'center'));
  }

  // tiến và sang phải dùng chung: hai quạt nhanh nâng một bên, thân nghiêng về bên chậm
  function lean(name, view, fast, go, label, chips) {
    return (t, q) => {
      const r = all(q, [0, 1, 2, 3].map(i => from(.8, fast.includes(i) ? 'fast' : 'slow'))), k = ramp(q, .8, 1.3), way = glide(q, 1.7, 5), w = top(QX + Math.round(go[0] * (38 * way - 20)), QY + Math.round(go[1] * (9 * way - 2)), 1, 0, r);
      panel(PXX, 42, 91, 108);
      const L = r[3], Rr = r[go[0] ? 1 : 0], P = side(PM - 1, 102, .24 * ramp(q, 1, 1.8), [[L.st, L.ph, 20 + Math.round(8 * k)], [Rr.st, Rr.ph, 20 - Math.round(8 * k)]]);
      PX.arrow(176, 139, 206, 139, C.ORANGE, ramp(q, 1.9, 2.4), 5, 14, 9);
      const l = legend(LEG), p = q >= .9 ? pills(chips) : () => {};
      PX.show(); title('QUADROTOR', name); w(); l(); p(); head(view);
      if (!go[0]) { const a = P(28, 11); text('trước', a[0] * 3, a[1] * 3 + 5, 14, NAVY, 700, 'center'); }
      say(2.1, t, () => text(label, 630, 423, 17, TAG, 700));
    };
  }
  const s4 = lean('Sau nhanh, trước chậm → tiến', 'nhìn ngang', [2, 3], [0, -1], 'tiến', [['3, 4 nhanh', TAG, 35], ['1, 2 chậm', NAVY, 34]]);
  const s5 = lean('Trái nhanh, phải chậm → sang phải', 'nhìn từ phía sau', [0, 3], [1, 0], 'sang phải', [['1, 4 nhanh', TAG, 35], ['2, 3 chậm', NAVY, 34]]);

  function s6(t, q) {
    const r = all(q, [0, 1, 2, 3].map(i => from(.7, i % 2 ? 'fast' : 'slow'))), ang = Math.PI / 2 * glide(q, 1.4, 5.4), deg = ang * 180 / Math.PI;
    const w = top(QX, QY, .84, ang, r);
    const gr = ramp(q, 1.2, 1.7); [-32, 148].forEach(a => PX.arc(QX, QY, 17, a + deg, a + deg + 58, C.ORANGE, gr, 2));
    panel(PXX, 42, 91, 108); PX.arc(PM + 14, 66, 10, -60, 200, C.ORANGE, ramp(q, 1.4, 2.1), 3);
    if (q > 3.6) PX.line(173, 125, 251, 125, C.PALE);
    const l = legend(LEG), p = q >= .8 ? pills([['2, 4 nhanh', TAG, 35], ['1, 3 chậm', NAVY, 34]]) : () => {};
    PX.show(); title('QUADROTOR', 'Lệch mô-men → xoay tại chỗ'); w(); l(); p(); head('vì sao xoay?');
    say(1, t, () => { text('Quạt 2, 4 (quay ngược)', 516, 270, 14.5, INK, 700); text('nhanh hơn quạt 1, 3', 516, 294, 14.5, INK, 700); });
    say(2, t, () => text('→ mô-men lệch', 516, 322, 14.5, NAVY, 700));
    say(2.7, t, () => text('→ thân xoay phải', 516, 348, 14.5, TAG, 700));
    say(3.7, t, () => { text('Tổng lực đẩy giữ nguyên', 516, 402, 14, MUTED, 600); text('→ không đổi độ cao', 516, 426, 14, MUTED, 600); });
  }

  // bốn tín hiệu độc lập: hai quạt bên trái nhỉnh hơn để tựa vào gió từ phải, cộng phần bù nhiễu
  const level = (i, q) => clamp(.5 + ramp(q, 1, 1.6) * ((i === 0 || i === 3 ? .12 : -.12) * ramp(q, 2.4, 3) + .27 * Math.sin(q * (1.7 + i * .35) + i * 2.1)), .15, .9);
  const mood = v => v > .6 ? 'fast' : v < .4 ? 'slow' : 'keep';
  function s7(t, q) {
    const n = Math.round(q * ART), r = [0, 1, 2, 3].map(i => { let ph = 0; for (let k = 0; k < n; k++) ph += (2 + 8 * level(i, k / ART)) / ART; return { st: mood(level(i, q)), ph }; });
    const gust = ramp(q, 2.4, 3), x = 141 - Math.round(gust * (2 + 1.5 * Math.sin(q * 5))), y = 86 + Math.round(gust * Math.sin(q * 7));
    panel(14, 42, 70, 92);
    [0, 1, 2, 3].forEach(i => { const v = level(i, q), s = mood(v); PX.rect(47, 60 + i * 18, 33, 7, C.LIGHT); PX.box(46, 59 + i * 18, Math.max(5, Math.round(35 * v)), 9, s === 'keep' ? C.LEAF : LOOK[s][1]); });
    PX.arrow(88, 86, 106, 86, C.NAVY, ramp(q, .5, .9), 3, 9, 6);
    const w = top(x, y, .62, 0, r, { front: 0, num: 12, shadow: 4 });
    PX.arrow(141, 122, 141, 142, C.NAVY, ramp(q, 1.6, 2), 3, 9, 6);
    if (gust > 0) [66, 82, 98].forEach((yy, i) => {
      const x1 = 185 + i % 2 * 5; for (let k = 238; k > x1 + 4; k--) if (PX.mod(k + n * 2, 7) < 4) { PX.dot(k, yy, C.GREEN); PX.dot(k, yy + 1, C.GREEN); }
      PX.poly([[x1, yy], [x1 + 6, yy - 4], [x1 + 6, yy + 5]], C.LEAF, C.INK);
    });
    if (q > 3) { let p = [192, 47]; for (let k = 1; k <= 7; k++) { const z = [192 + k * 4, 47 + (k % 2 ? -1 : 1) * (2 + PX.mod(k * 5 + n, 3))]; PX.line(...p, ...z, C.ORANGE2); PX.line(p[0], p[1] + 1, z[0], z[1] + 1, C.ORANGE); p = z; } }
    if (q > 3.8) PX.box(14, 151, 243, 20, C.SKY);
    PX.show(); title('QUADROTOR', 'Bài toán điều khiển quadrotor'); w(); text('bộ điều khiển', 57, 150, 14, MUTED, 600);
    for (let i = 0; i < 4; i++) text('động cơ ' + (i + 1), 54, 196 + i * 54, 14.5, INK, 700);
    say(1.8, t, () => text('trọng lực', 445, 414, 15, NAVY, 700));
    say(2.6, t, () => text('gió', 729, 253, 17, NAVY, 700));
    say(3.1, t, () => text('nhiễu', 675, 148, 17, TAG, 700));
    if (q > 3.8) text('Điều khiển độc lập 4 động cơ, chống lại trọng lực, gió và nhiễu', 406, 489, 18, INK, 700, 'center');
  }

  const SCENES = [s1, s2, s3, s4, s5, s6, s7];
  CLIPS.quadrotor = [t => {
    const i = Math.max(0, SCENES.findIndex((_, k) => t < T[k + 1])), s = t - T[i];
    g.globalAlpha = 1; PX.clear(); SCENES[i](s, Math.floor(s * ART + 1e-6) / ART); g.globalAlpha = 1;
  }, 37];
}
