/* Dữ liệu, mô hình và cách chấm của game Máy soi phế phẩm. Không đụng tới giao diện nên chạy được cả bằng Node.
   Mỗi màn sinh 24 ảnh mẫu (12 đạt, 12 phế phẩm) và một lô mới 40 cái (12 phế phẩm) từ hạt giống cố định. */
(root => {
const rand = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tools = r => {
  const u = (a, b) => a + (b - a) * r();
  return { r, u, n: (m, s) => m + s * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r()) };
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const f = (name, unit, dec) => ({ name, unit, dec });

/* make(t, bad, batch) trả về { look: thông số để vẽ, x: số đo camera đọc được } */
const LEVELS = [
  {
    name: 'Long đen lỗ rộng', part: 'washer', thing: 'long đen', seed: [11, 12], miss: 1, wrong: 2,
    spec: 'Phế phẩm: lỗ giữa quá rộng, vành kim loại còn mỏng.',
    hint: 'Bấm vào vài chấm rồi xem số nào của phế phẩm khác hẳn hàng đạt. Số không phân biệt được thì đừng đưa vào mô hình.',
    win: 'Chỉ đường kính lỗ mang thông tin. Đặc trưng thừa làm mô hình học theo nhiễu.',
    features: [f('Đường kính ngoài', 'mm', 1), f('Đường kính lỗ', 'mm', 1), f('Độ sáng', '', 0), f('Số vết xước', '', 0)],
    make(t, bad) {
      const R = t.u(11.3, 12.8), hole = bad ? t.u(7, 8.8) : t.u(4.2, 5.8), shade = t.u(.55, .9), cuts = Math.floor(t.u(0, 4));
      return { look: { R, hole, shade, cuts, turn: t.u(0, 6.28) }, x: [R * 2 + t.n(0, .2), hole * 2 + t.n(0, .25), shade * 100 + t.n(0, 2), cuts] };
    },
  },
  {
    name: 'Bánh răng mẻ răng', part: 'gear', thing: 'bánh răng', seed: [21, 22], miss: 1, wrong: 2,
    spec: 'Phế phẩm: bị mẻ vài răng liền nhau. Lô này trộn nhiều cỡ bánh răng.',
    hint: 'Bánh to mẻ răng vẫn nặng hơn bánh nhỏ lành. Phải xét diện tích so với đường kính.',
    win: 'Từng số đứng riêng thì lẫn, hai số đặt cạnh nhau thì một đường thẳng tách được.',
    features: [f('Đường kính đỉnh răng', 'mm', 1), f('Diện tích', 'mm²', 0), f('Độ sáng', '', 0), f('Đường kính lỗ trục', 'mm', 1)],
    make(t, bad) {
      const D = t.u(23, 37), lost = bad ? (t.r() < .5 ? 2 : 3) : 0, shade = t.u(.55, .9), bore = t.u(5.8, 8.2);
      return { look: { R: D * .4, lost, shade, bore: bore * .4, turn: t.u(0, 6.28) }, x: [D + t.n(0, .15), .7 * D * D * (1 - .075 * lost) * (1 + t.n(0, .006)), shade * 100 + t.n(0, 2), bore + t.n(0, .1)] };
    },
  },
  {
    name: 'Chốt ngắn hoặc dài', part: 'pin', thing: 'chốt', seed: [31, 32], miss: 1, wrong: 2,
    spec: 'Đạt: đầu chốt nằm giữa hai vạch dưỡng. Ngắn hơn hay dài hơn đều là phế phẩm.',
    hint: 'Phế phẩm nằm ở cả hai phía của hàng đạt, một đường thẳng chỉ cắt được một phía.',
    win: 'Vùng đạt nằm giữa hai vùng lỗi nên cần mô hình so với hàng xóm (kNN).',
    features: [f('Chiều dài', 'mm', 1), f('Đường kính thân', 'mm', 2), f('Độ sáng', '', 0), f('Độ cong', 'mm', 2)],
    make(t, bad, batch, i) {
      const L = !bad ? t.u(18.6, 21.4) : i % 2 ? t.u(23.6, 26.5) : t.u(13.5, 16.4), dia = t.u(4.8, 5.2), shade = t.u(.55, .9), bend = t.u(0, .3);
      return { look: { L, shade }, x: [L + t.n(0, .15), dia + t.n(0, .02), shade * 100 + t.n(0, 2), bend] };
    },
  },
  {
    name: 'Bánh quy cháy', part: 'cookie', thing: 'bánh', seed: [41, 42], miss: 0, wrong: 5,
    spec: 'Phế phẩm: bánh cháy, nâu sậm và có mảng đen. Không được để lọt cái nào ra cửa hàng.',
    hint: 'Trong lô mới có bánh chỉ hơi cháy. Kéo độ khắt khe lên, chấp nhận loại nhầm vài cái.',
    win: 'Khi để lọt lỗi đắt hơn loại nhầm, ngưỡng quyết định phải dời về phía an toàn.',
    features: [f('Độ sậm màu', '', 0), f('Diện tích vết đen', '%', 0), f('Đường kính', 'mm', 0), f('Số hạt sô cô la', '', 0)],
    make(t, bad, batch) {
      // lô mới: một phần phế phẩm chỉ cháy chớm, nằm giữa hai nhóm đã học
      const faint = batch && bad && t.r() < .5;
      const dark = faint ? t.n(53, 1.5) : bad ? t.n(68, 5) : t.n(40, 4.5), burn = clamp(faint ? t.n(10, 1) : bad ? t.n(18, 4) : t.n(2, 1.5), 0, 34);
      const size = t.u(52, 60), chips = Math.floor(t.u(3, 8));
      return { look: { dark, burn, R: size * .22, chips, seed: Math.floor(t.u(1, 1e6)) }, x: [dark + t.n(0, 1), clamp(burn + t.n(0, .6), 0, 40), size, chips] };
    },
  },
  {
    name: 'Nắp nhựa lúc nắng chiều', part: 'cap', thing: 'nắp', seed: [51, 52], miss: 1, wrong: 2,
    spec: 'Phế phẩm: nắp bị méo. Ảnh mẫu chụp buổi sáng, lô mới chạy buổi chiều khi nắng rọi vào băng tải.',
    hint: 'Sáng nay phế phẩm tình cờ sẫm màu hơn. Đặc trưng nào còn đúng khi ánh sáng đổi?',
    win: 'Đặc trưng đúng trên dữ liệu học có thể sai ngoài thực tế. Chọn số đo không phụ thuộc ánh sáng.',
    features: [f('Độ tròn', '', 2), f('Độ sáng', '', 0), f('Đường kính lớn', 'mm', 1), f('Số vết xước', '', 0)],
    make(t, bad, batch) {
      const round = clamp(bad ? t.n(.79, .025) : t.n(.96, .012), .7, 1), bright = (bad ? t.n(46, 3) : t.n(68, 3)) + (batch ? 30 : 0), R = t.u(11, 12.4), cuts = Math.floor(t.u(0, 4));
      return { look: { R, round, shade: bright / 100, cuts, turn: t.u(0, 3.14) }, x: [round + t.n(0, .006), bright, R * 2 + t.n(0, .2), cuts] };
    },
  },
  {
    name: 'Vỉ thuốc và nhãn sai', part: 'pack', thing: 'vỉ', seed: [63, 64], miss: 1, wrong: 2,
    spec: 'Phế phẩm: vỉ có viên bị vỡ hoặc mẻ, dù chỉ mẻ nhẹ. Người trước đã gán nhãn giúp, nhưng làm vội nên có nhãn sai.',
    hint: 'Đặt "Viên nhỏ nhất" vào trục ngang, rồi bấm vào chấm có màu khác hẳn các chấm quanh nó để xem ảnh nào cần sửa nhãn.',
    win: 'Máy học đúng những gì được dạy, kể cả nhãn sai. Dọn lại dữ liệu thường có ích hơn đổi mô hình.',
    features: [f('Viên nhỏ nhất', '%', 0), f('Tổng diện tích thuốc', 'mm²', 0), f('Độ sáng', '', 0), f('Chiều dài vỉ', 'mm', 1)],
    given(q) { let n = 0; return q.map(p => p.bad ? (p.look.left > .66 ? 1 : 2) : n++ < 2 ? 2 : 1); },     // nhãn có sẵn: bỏ sót viên mẻ nhẹ, nhầm hai vỉ lành
    make(t, bad, batch, i) {
      const left = !bad ? 1 : i % 2 ? t.u(.78, .87) : t.u(.4, .62), size = t.u(.9, 1.1), shade = t.u(.55, .9), long = t.u(47, 53);     // left: phần còn lại của viên hỏng
      return { look: { left, at: Math.floor(t.u(0, 6)), shade, turn: t.u(0, 6.28) }, x: [Math.min(100, left * 100 - (bad ? 0 : t.u(0, 6)) + t.n(0, 1)), 300 * size * (1 - (1 - left) / 6) + t.n(0, 2), shade * 100 + t.n(0, 2), long] };
    },
  },
];

function parts(level, batch) {                            // batch = true: lô mới
  const L = LEVELS[level], t = tools(rand(L.seed[+batch])), n = batch ? 40 : 24, bad = Array.from({ length: n }, (_, i) => i < 12);
  for (let i = n - 1; i; i--) { const j = Math.floor(t.r() * (i + 1)); [bad[i], bad[j]] = [bad[j], bad[i]]; }
  let k = 0;
  return bad.map(b => ({ bad: b, ...L.make(t, b, batch, b ? k++ : 0) }));
}

const STRICT = [.85, .7, .5, .3, .12];                    // độ khắt khe 1..5: loại khi xác suất lỗi đạt ngưỡng

/* cfg = { x, y (−1 là không dùng), type: 'line' | 'knn', k }, data = [{ x: số đo, bad }] đã gán nhãn.
   Trả về hàm số đo -> xác suất phế phẩm, hoặc null nếu mỗi loại chưa đủ 4 nhãn. */
function train(cfg, data) {
  const yes = data.filter(d => d.bad).length; if (yes < 4 || data.length - yes < 4) return null;
  const use = [...new Set([cfg.x, cfg.y])].filter(i => i >= 0);
  const mean = use.map(i => data.reduce((s, d) => s + d.x[i], 0) / data.length);
  const dev = use.map((i, j) => Math.sqrt(data.reduce((s, d) => s + (d.x[i] - mean[j]) ** 2, 0) / data.length) || 1);
  const z = x => use.map((i, j) => (x[i] - mean[j]) / dev[j]), Z = data.map(d => z(d.x)), y = data.map(d => +d.bad);
  if (cfg.type === 'knn') {
    return x => { const q = z(x); return Z.map((p, i) => [p.reduce((s, v, j) => s + (v - q[j]) ** 2, 0), y[i]]).sort((a, b) => a[0] - b[0]).slice(0, cfg.k).reduce((s, a) => s + a[1], 0) / cfg.k; };
  }
  const w = use.map(() => 0); let w0 = 0;                 // hồi quy logistic, hạ gradient
  const p = q => 1 / (1 + Math.exp(-(w0 + q.reduce((s, v, j) => s + v * w[j], 0))));
  for (let it = 0; it < 600; it++) {
    const g = w.map(v => v * .02); let g0 = 0;
    Z.forEach((q, i) => { const e = (p(q) - y[i]) / Z.length; g0 += e; q.forEach((v, j) => g[j] += e * v); });
    w0 -= .5 * g0; w.forEach((_, j) => w[j] -= .5 * g[j]);
  }
  return x => p(z(x));
}

function judge(level, prob, strict) {                      // chạy lô mới
  const rows = parts(level, true).map(q => ({ ...q, out: prob(q.x) >= STRICT[strict - 1] }));
  const miss = rows.filter(q => q.bad && !q.out).length, wrong = rows.filter(q => !q.bad && q.out).length, L = LEVELS[level];
  return { rows, miss, wrong, ok: miss <= L.miss && wrong <= L.wrong };
}

root.QC = { LEVELS, STRICT, parts, train, judge };
})(typeof window !== 'undefined' ? window : globalThis);
