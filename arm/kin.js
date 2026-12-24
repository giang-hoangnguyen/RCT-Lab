/* Động học tay máy phẳng, đọc biểu thức người chơi gõ và chấm kết quả. Không đụng tới giao diện nên chạy được cả trong Node.
   Góc tính bằng độ, dài tính bằng cm, gốc tọa độ ở khớp 1, x sang phải, y lên trên, góc dương ngược chiều kim đồng hồ.
   θ1 đo từ trục x; θ2, θ3 đo từ phương của khâu ngay trước đó. */
(root => {
const L = [30, 25, 12], SC = 2.2, UP = 36;          // chiều dài khâu; px mỗi cm; độ cao khớp 1 so với sàn (px)
const TOL = 1, TOLA = 2;                            // sai số cho phép: cm, độ
const LIM = [[-30, 210], [-160, 160], [-160, 160]]; // giới hạn khớp
const HOME = [[110, -150], [110, -150], [110, -150, 60], [110, -150], [110, -150]];
const RUN = 2;                                      // màn 5: số giây tay máy đi từ thế nghỉ tới điểm đón
const D = Math.PI / 180, cos = a => Math.cos(a * D), sin = a => Math.sin(a * D);
const wrap = a => { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; };         // (-180, 180]
const norm = q => q.map((a, i) => i ? wrap(a) : wrap(a - 90) + 90);                       // θ1 đưa về (-90, 270]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------- Động học ----------
function fk(q) {                                    // trả về vị trí các khớp và điểm kẹp
  const p = [[0, 0]]; let a = 0;
  q.forEach((t, i) => { a += t; const [x, y] = p[i]; p.push([x + L[i] * cos(a), y + L[i] * sin(a)]); });
  return p;
}
const tip = q => fk(q).at(-1);
function ik(x, y, phi) {                            // mọi nghiệm; có phi thì tính cho tay 3 khâu
  const wx = phi === undefined ? x : x - L[2] * cos(phi), wy = phi === undefined ? y : y - L[2] * sin(phi);
  const c = (wx * wx + wy * wy - L[0] ** 2 - L[1] ** 2) / (2 * L[0] * L[1]);
  if (Math.abs(c) > 1) return [];
  return [1, -1].map(s => {
    const t2 = s * Math.acos(c) / D, t1 = (Math.atan2(wy, wx) - Math.atan2(L[1] * sin(t2), L[0] + L[1] * cos(t2))) / D;
    return norm(phi === undefined ? [t1, t2] : [t1, t2, phi - t1 - t2]);
  });
}
const inLimit = q => q.findIndex((a, i) => a < LIM[i][0] || a > LIM[i][1]);              // -1: trong giới hạn

// ---------- Va chạm ----------
const FLOOR = -(UP - 4) / SC;
function segHits(a, b, r) {                         // đoạn thẳng cắt chữ nhật r = [x0, y0, x1, y1]
  let t0 = 0, t1 = 1;
  for (const k of [0, 1]) {
    const d = b[k] - a[k], lo = r[k] - a[k], hi = r[k + 2] - a[k];
    if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) return false; continue; }
    t0 = Math.max(t0, Math.min(lo / d, hi / d)); t1 = Math.min(t1, Math.max(lo / d, hi / d));
  }
  return t0 <= t1;
}
function clash(q, rect) {
  const p = fk(q);
  if (p.slice(1).some(([, y]) => y < FLOOR)) return 'floor';
  if (rect) for (let i = 1; i < p.length; i++) if (segHits(p[i - 1], p[i], rect)) return 'rect';
  return null;
}
const lerp = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
function path(from, to, rect) {                     // tỉ lệ quãng đường đi được trước khi chạm, và chạm gì
  for (let k = 1; k <= 120; k++) { const h = clash(lerp(from, to, k / 120), rect); if (h) return { u: (k - 1) / 120, hit: h }; }
  return { u: 1, hit: null };
}

// ---------- Đọc biểu thức: số, + - * / ^, ngoặc, sin cos tan asin acos atan atan2 sqrt abs (góc tính bằng độ) ----------
const FN = { sin, cos, tan: a => Math.tan(a * D), asin: v => Math.asin(v) / D, acos: v => Math.acos(v) / D, atan: v => Math.atan(v) / D,
  atan2: (y, x) => Math.atan2(y, x) / D, sqrt: Math.sqrt, abs: Math.abs };
function calc(text, vars = {}) {
  const s = String(text).toLowerCase().replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/[÷:]/g, '/').replace(/²/g, '^2').replace(/√/g, 'sqrt')
    .replace(/°/g, '').replace(/θ/g, 't').replace(/\*\*/g, '^').replace(/[[{]/g, '(').replace(/[\]}]/g, ')');
  let i = 0, two = 0;                               // two > 0: đang ở ngoặc của atan2, dấu phẩy ngăn hai số
  const fail = m => { throw new Error(m); }, skip = () => { while (s[i] === ' ') i++; }, eat = c => { skip(); if (s[i] === c) { i++; return true; } return false; };
  const sum = () => { let v = term(); for (;;) { if (eat('+')) v += term(); else if (eat('-')) v -= term(); else return v; } };
  const term = () => {
    let v = unary();
    for (;;) {
      if (eat('*')) v *= unary(); else if (eat('/')) v /= unary();
      else { skip(); if (i < s.length && /[a-z0-9(.]/.test(s[i])) v *= power(); else return v; }              // 2cos(30) hiểu là 2*cos(30)
    }
  };
  const unary = () => eat('-') ? -unary() : eat('+') ? unary() : power();
  const power = () => { const b = atom(); return eat('^') ? Math.pow(b, unary()) : b; };
  const atom = () => {
    skip();
    if (eat('(')) { const keep = two; two = 0; const v = sum(); two = keep; if (!eat(')')) fail('Thiếu dấu đóng ngoặc.'); return v; }
    let m = /^(\d+([.,]\d+)?|\.\d+)/.exec(s.slice(i));
    if (m && two && m[0].includes(',')) m = /^\d+/.exec(s.slice(i));
    if (m) { i += m[0].length; return parseFloat(m[0].replace(',', '.')); }
    m = /^[a-z]+\d*/.exec(s.slice(i));
    if (!m) fail(i < s.length ? `Không hiểu "${s[i]}".` : 'Biểu thức còn thiếu.');
    i += m[0].length;
    const n = m[0];
    if (Object.hasOwn(FN, n)) {
      if (!eat('(')) fail(`Sau ${n} cần dấu ngoặc.`);
      const keep = two; two = n === 'atan2' ? 1 : 0;
      const a = [sum()]; if (n === 'atan2') { if (!eat(',') && !eat(';')) fail('atan2 cần hai số: atan2(y, x).'); a.push(sum()); }
      two = keep; if (!eat(')')) fail('Thiếu dấu đóng ngoặc.');
      return FN[n](...a);
    }
    if (n === 'pi') return Math.PI;
    if (Object.hasOwn(vars, n)) return vars[n];
    return fail(`Không có biến "${n}".`);
  };
  skip(); if (i >= s.length) fail('Chưa nhập.');
  const v = sum(); skip();
  if (i < s.length) fail(`Không hiểu "${s[i]}".`);
  if (!Number.isFinite(v)) fail('Kết quả không phải là số (chia cho 0, hoặc acos, căn của số ngoài miền).');
  return v;
}
const LEN = { l1: L[0], l2: L[1], l3: L[2] };

// ---------- Ra đề: đồ luôn nằm trên băng tải, băng vào từ mép màn hình và dừng cách khớp 1 một quãng ----------
const ITEMS = [
  ['thung', 'cuuhoa', 'xo'],                                                         // kho hàng
  ['gio1', 'gio2', 'gio3', 'banh1', 'banh2'],                                        // siêu thị
  ['lo1', 'lo2', 'cau', 'noi'],                                                      // phòng thí nghiệm
  ['hoa1', 'hoa2', 'hoa3', 'hoa4', 'sen1', 'sen2', 'lo3', 'lo4'],                    // nhà kính
  ['mon1', 'mon2', 'mon3', 'mon4', 'mon5', 'mon6'],                                  // nhà bếp
];
const EDGE = 130, LIP = 8;                          // cm: mép ngoài của băng (ngoài màn hình), phần băng thò quá món đồ
const topOf = (item, y) => y - root.ARM_ART[item][3] / 2 / SC;                       // mặt băng khi tâm món đồ ở độ cao y
function beltBox(item, x, y) {                      // vùng băng tải chiếm chỗ: [trái, dưới, phải, trên]
  const top = topOf(item, y); return x > 0 ? [x - LIP, -UP / SC, EDGE, top] : [-EDGE, -UP / SC, x + LIP, top];
}
const over = (a, b, m = 0) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
function sols(level, T) {                           // nghiệm nằm trong giới hạn, đi từ thế nghỉ tới nơi không chạm sàn
  return ik(T.x, T.y, T.phi).filter(q => inLimit(q) < 0 && !path(HOME[level], q, T.rect).hit);
}
function pose(side, item, rng = Math.random) {      // thế tay ngẫu nhiên có tay kẹp ở phía side, không đè lên băng tải
  for (let n = 0; n < 20000; n++) {
    const q = [20 + Math.floor(rng() * 141), (rng() < .5 ? 1 : -1) * (20 + Math.floor(rng() * 101))], [x, y] = tip(q);
    if (y < 0 || y > 34 || Math.abs(x) < 19 || Math.sign(x) !== side) continue;
    const box = beltBox(item, x, y);
    if (clash(q, [box[0], box[1], box[2], box[3] - 2])) continue;
    if (dist([x, y], [L[0] * cos(q[0]) + L[1] * cos(q[1]), L[0] * sin(q[0]) + L[1] * sin(q[1])]) < 6) continue;
    return { q, x, y, item, box };
  }
  throw new Error('không ra được thế tay');
}
function place(rng, side, level) {                  // đặt một món đồ lên băng tải
  const item = ITEMS[level][Math.floor(rng() * ITEMS[level].length)], down = rng() < .5;
  const x = side * (18 + Math.floor(rng() * 35)), y = Math.floor(rng() * (level === 2 && down ? 23 : 37)) - 3;
  return { item, x, y, phi: level === 2 ? (down ? -90 : side > 0 ? 0 : 180) : undefined, box: beltBox(item, x, y) };
}
function moving(T, side, k, rng) {                  // màn 5: x là điểm đón, x0 là chỗ camera thấy đồ, vx là vận tốc băng
  let v = 4 + 2 * Math.floor(rng() * 5);            // cm/s, số chẵn
  if (k === 2) { T.dia = 4 + Math.floor(rng() * 3); T.rpm = 20 + 5 * Math.floor(rng() * 5); v = Math.PI * T.dia * T.rpm / 60; T.x0 = side * Math.ceil(Math.abs(T.x) + v * RUN); }
  else T.x0 = T.x + side * v * RUN;
  T.vx = -side * v; T.x = T.x0 + T.vx * RUN; T.box = beltBox(T.item, T.x, T.y);
  if (k === 1) T.back = T.x0 - T.vx * .5;           // vị trí nửa giây trước đó
  return Math.abs(T.back || T.x0) <= 55;
}
function make(level, k, rng = Math.random) {
  for (let n = 0; n < 20000; n++) {
    const side = level === 3 ? [1, -1, 1, -1, 1][k] : k === 1 ? -1 : rng() < .5 && k ? -1 : 1;
    if (level === 0) return pose(side, ITEMS[0][Math.floor(rng() * ITEMS[0].length)], rng);          // cho góc, hỏi tọa độ
    const T = place(rng, side, level);
    if (level === 4 && !moving(T, side, k, rng)) continue;
    const r = Math.hypot(T.x, T.y);
    if (dist(tip(HOME[level]), [T.x, T.y]) < 14) continue;                                             // món đồ không nằm sẵn trong tay kẹp ở thế nghỉ
    if (level < 3 && r > 53 || level > 2 && r > 50 || r < 18) continue;
    const S = sols(level, T);
    if (level > 2 ? S.length < 2 : !S.length) continue;
    if (level === 1 && k === 2) {                   // món thứ ba: chặn một nghiệm, chỉ còn nghiệm kia đi được
      if (S.length < 2) continue;
      const bad = S[rng() < .5 ? 0 : 1], [ex, ey] = fk(bad)[1], A = root.ARM_ART.can, w = A[2] / 2 / SC, h = A[3] / 2 / SC;
      const cx = ex + (rng() - .5) * 6, cy = ey + (rng() - .5) * 6, rect = [cx - w, cy - h, cx + w, cy + h];
      if (rect[1] < -UP / SC || rect[3] > 60 || over(rect, T.box, 1) || over(rect, [T.x - 4, T.y - 5, T.x + 4, T.y + 5], 1) || over(rect, [-9, -UP / SC, 9, 3], 1)) continue;
      T.rect = rect;
      if (path(HOME[level], [90, -90], rect).hit || sols(level, T).length !== 1) continue;
    }
    if (!sols(level, T).some(q => !clash(q, [T.box[0], T.box[1], T.box[2], T.box[3] - 2]))) continue;   // còn ít nhất một nghiệm không vắt ngang băng
    return T;
  }
  throw new Error('không ra được đề');
}
function drop(level, side, item) {                  // chỗ thả đồ sang băng tải bên kia, tay cong lên trên
  const x = side * 32, y = 6, q = ik(x, y, level === 2 ? -90 : undefined).filter(a => inLimit(a) < 0).sort((a, b) => fk(b)[1][1] - fk(a)[1][1])[0];
  return { q, x, y, item };
}

// ---------- Chấm và đoán lỗi sai ----------
const near = (a, b, t = TOL) => Math.abs(a - b) <= t, nearP = (a, b) => dist(a, b) <= TOL;
function checkFK(T, x, y) {
  const err = dist([x, y], [T.x, T.y]), [a, b] = T.q, [l1, l2] = L;
  if (err <= TOL) return { ok: true, err };
  const at = (c, s) => [l1 * c(a) + l2 * c(a + b), l1 * s(a) + l2 * s(a + b)];
  let why = `Điểm bạn nhập cách tay kẹp ${err.toFixed(1).replace('.', ',')} cm.`;
  if (nearP([x, y], [l1 * cos(a) + l2 * cos(b), l1 * sin(a) + l2 * sin(b)])) why = 'Bạn dùng thẳng θ2 cho khâu 2. θ2 đo từ khâu 1, nên khâu 2 nghiêng so với trục x một góc khác.';
  else if (nearP([x, y], at(Math.cos, Math.sin))) why = 'Máy tính của bạn đang để rad, còn góc ở đây tính bằng độ.';
  else if (nearP([x, y], [T.y, T.x])) why = 'Bạn đổi chỗ x và y, hoặc đổi chỗ sin và cos.';
  else if (nearP([x, y], [l1 * cos(a) + l2 * cos(a - b), l1 * sin(a) + l2 * sin(a - b)])) why = 'Sai dấu θ2: góc dương là ngược chiều kim đồng hồ.';
  else if (nearP([x, y], [l1 * cos(a), l1 * sin(a)])) why = 'Đây mới là vị trí khớp 2, chưa cộng khâu 2.';
  else if (nearP([Math.abs(x), Math.abs(y)], [Math.abs(T.x), Math.abs(T.y)])) why = 'Độ lớn đúng nhưng sai dấu. x bên trái khớp 1 là số âm.';
  else if (near(x, T.x)) why = 'x đúng, y sai.';
  else if (near(y, T.y)) why = 'y đúng, x sai.';
  return { ok: false, err, why };
}
function checkIK(level, T, raw) {
  const q = norm(raw), P = tip(q), err = dist(P, [T.x, T.y]), da = T.phi === undefined ? 0 : Math.abs(wrap(q[0] + q[1] + q[2] - T.phi));
  const lim = inLimit(q), way = path(HOME[level], q, T.rect), out = { q, err, way, ok: false };
  if (lim >= 0) return { ...out, lim, why: `θ${lim + 1} vượt giới hạn khớp (${LIM[lim][0]}° đến ${LIM[lim][1]}°).${err <= TOL ? ' Vị trí đúng, hãy lấy nghiệm có khuỷu tay ở phía kia.' : ''}`.replace(/-/g, '−') };
  const S = ik(T.x, T.y, T.phi), hitPos = err <= TOL;
  const bump = way.hit === 'floor' ? 'Tay máy chạm sàn. ' : way.hit ? 'Tay máy chạm vật cản. ' : '';
  if (bump && hitPos) return { ...out, why: `${bump}Vị trí đúng, nhưng phải dùng nghiệm khuỷu tay ở phía kia: đổi dấu θ2 rồi tính lại θ1.` };
  if (hitPos && da <= TOLA) return { ...out, ok: true };
  if (T.vx !== undefined) {                         // màn 5: nhận ra lỗi ở phần tính điểm đón
    const near5 = x => ik(x, T.y).some(s => Math.abs(wrap(s[0] - q[0])) <= 2 && Math.abs(wrap(s[1] - q[1])) <= 2), go = T.vx * RUN;
    if (near5(T.x0)) return { ...out, why: `${bump}Hai góc này đưa tay tới chỗ camera thấy đồ. Trong ${RUN} giây tay chạy, đồ đã đi thêm ${Math.abs(go).toFixed(1).replace('.', ',')} cm.` };
    if (near5(T.x0 - go)) return { ...out, why: `${bump}Bạn tính đồ đi ngược chiều. Băng chạy về phía tay máy, nên |x| giảm dần.` };
    if (near5(T.x0 + go / 2)) return { ...out, why: `${bump}Quãng đường đồ đi mới tính được một nửa. ${T.rpm ? 'Chu vi con lăn là π × đường kính.' : `Tay máy cần ${RUN} giây, xem lại phép đổi ra cm mỗi giây.`}` };
    if (near5(T.x0 + go * 2)) return { ...out, why: `${bump}Quãng đường đồ đi bị tính gấp đôi.${T.rpm ? ' Đề cho đường kính, không phải bán kính.' : ''}` };
  }
  let why = bump ? 'Kiểm tra lại hai góc vừa nhập.' : `Tay kẹp dừng cách vật ${err.toFixed(1).replace('.', ',')} cm.`;
  const w = T.phi === undefined ? [T.x, T.y] : [T.x - L[2] * cos(T.phi), T.y - L[2] * sin(T.phi)];
  const same = (a, b) => Math.abs(wrap(a - b)) <= 2, any = f => S.some(f);
  if (hitPos) why = `Tới đúng chỗ nhưng tay kẹp lệch hướng ${Math.round(da)}°. Hướng kẹp là tổng ba góc.`;
  else if (any(s => s.every((v, i) => Math.abs(raw[i] - v * D) < .04))) why = 'Bạn nhập góc theo rad, ở đây dùng độ.';
  else if (T.phi !== undefined && ik(T.x, T.y).some(s => same(s[0], q[0]) && same(s[1], q[1]))) why = 'Bạn tính θ1, θ2 cho đầu kẹp. Phải lùi từ vật về cổ tay một đoạn L3 theo hướng kẹp trước.';
  else if (T.phi !== undefined && any(s => same(s[0], q[0]) && same(s[1], q[1]))) why = 'θ1, θ2 đúng, θ3 sai.';
  else if (any(s => same(s[0], q[0]) && same(s[0] + s[1], q[1]))) why = 'Bạn nhập góc của khâu 2 so với trục x. θ2 phải đo từ khâu 1.';
  else if (any(s => same(s[1], q[1]) && same(q[0], Math.atan2(w[1], w[0]) / D))) why = 'θ2 đúng. θ1 mới là hướng từ khớp 1 tới đích, chưa trừ góc lệch do khâu 2 gập.';
  else if (any(s => same(s[1], q[1]) && same(q[0], s[0] + 180))) why = 'θ1 lệch 180°: atan không phân biệt được bên trái và bên phải, hãy dùng atan2(y, x).';
  else if (S.length === 2 && any(s => same(s[1], q[1])) && any(s => same(s[0], q[0]))) why = 'θ1 và θ2 lấy từ hai nghiệm khác nhau. Đổi dấu θ2 thì θ1 cũng phải tính lại.';
  else if (any(s => near(Math.abs(q[1]), 180 - Math.abs(s[1]), 2))) why = 'Bạn lấy góc trong của tam giác. θ2 bù với góc đó: hai góc cộng lại bằng 180°.';
  else if (any(s => same(s[1], q[1]))) why = 'θ2 đúng, θ1 sai.';
  else if (any(s => same(s[0], q[0]))) why = 'θ1 đúng, θ2 sai.';
  return { ...out, why: bump + why };
}

// ---------- Màn 4: chạy công thức của người chơi ----------
function runIK(f, T) {                              // f: {x, y, t1, t2} là chuỗi; t1 và t2 được dùng kết quả của nhau
  const v = { ...LEN, x: T.x, y: T.y }, order = /t1|θ1/i.test(f.t2) ? ['t1', 't2'] : ['t2', 't1'];
  for (const k of order) { try { v[k] = calc(f[k], v); } catch (e) { return { bad: k, why: e.message }; } }
  return { q: [v.t1, v.t2] };
}
function runFK(f, q) {
  const v = { ...LEN, t1: q[0], t2: q[1] }, r = {};
  for (const k of ['x', 'y']) { try { r[k] = calc(f[k], v); } catch (e) { return { bad: k, why: e.message }; } }
  return r;
}

root.ArmKin = { L, SC, UP, TOL, LIM, HOME, LEN, RUN, EDGE, LIP, topOf, pose, drop, fk, tip, ik, norm, wrap, lerp, path, clash, calc, make, sols, checkFK, checkIK, runIK, runFK };
if (typeof module !== 'undefined') module.exports = root.ArmKin;
})(typeof window !== 'undefined' ? window : globalThis);
