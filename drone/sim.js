/* Mô phỏng độ cao drone một trục và điều kiện qua màn. Không đụng tới giao diện nên chạy được cả trong Node.
   z'' = a - g - c(z' - w)          a: lực đẩy chia khối lượng, w: vận tốc gió theo phương đứng
   a'  = (a_lệnh - a) / tau         động cơ và cánh quạt đáp ứng trễ
   a_lệnh = g + Kp.e + Ki.∫e dt - Kd.z', chặn trong [0, 2g]
   e và z' lấy từ số đo cách đó LAG bước (cảm biến trễ 0,1 s), nên hệ số lớn quá thì drone rung
   Khi giá trị đặt không đổi thì de/dt = -z', dùng -z' để tránh giật lúc giá trị đặt nhảy bậc. */
(root => {
const G = 9.81, C = 1, TAU = 0.2, LAG = 5, DT = 0.02, SUB = 4, CEIL = 5.7, HARD = 2.5;
const PX = 60, M = 24, HALF = 13, TALL = 14 / 24;      // px mỗi giây, px mỗi mét, nửa bề rộng (px) và chiều cao (m) của drone

// sp: [từ giây, độ cao đặt]; wind: [từ, đến, m/s]
// obs: [giây ở giữa vật, tên hình, mép dưới (m) nếu là đồ treo]. Đồ đứng thì mép trên lấy theo chiều cao hình.
// star: sai lệch (m) tối đa để được 3 sao, 2 sao
const LEVELS = [
  { T: 14, use: ['kp'], start: { kp: 0.2, ki: 0, kd: 0 }, star: [.24, .29], sp: [[0.5, 2.6]], wind: [],
    obs: [[4.6, 'tusach'], [5.8, 'dongho', 3.8], [7, 'tuao'], [8.2, 'tranhdoi', 3.5], [9.6, 'beca'], [11, 'tranh', 3.5], [12.2, 'giasach']] },
  { T: 19, use: ['kp', 'kd'], start: { kp: 5, ki: 0, kd: 0 }, star: [.13, .18], sp: [[0.5, 2.55], [5, 0.9], [9.5, 3.7], [14, 1.6]], wind: [],
    obs: [[3, 'tulop'], [3.9, 'bandocao', 3.42], [7.2, 'bang', 1.75], [11.2, 'dan'], [12.2, 'loa', 4.52], [16, 'tranhlon', 2.45], [17.3, 'binhgom']] },
  { T: 22, use: ['kp', 'ki', 'kd'], start: { kp: 6, ki: 0, kd: 3 }, star: [.19, .24], sp: [[0.5, 2.6], [16.8, 1.6]], wind: [[5, 12.5, -4], [12.5, 22, 3]],
    obs: [[3.4, 'maychu'], [7.5, 'kevp'], [8.8, 'manhinh', 3.42], [10.7, 'maychu'], [15.1, 'cuaso', 3.42], [18.6, 'bongbay', 2.45], [20.1, 'caykieng']] },
];

const at = (list, t) => { let v = 0; for (const [t0, x] of list) if (t >= t0) v = x; return v; };
const windAt = (lv, t) => { for (const [a, b, w] of lv.wind) if (t >= a && t < b) return w; return 0; };

class Flight {
  constructor(level, gains) {
    this.lv = LEVELS[level]; this.g = gains;
    this.t = 0; this.z = 0; this.v = 0; this.a = 0; this.int = 0;
    this.boxes = this.lv.obs.map(([tc, name, low]) => {
      const [, , w, h] = root.DRONE_ART[name], half = (w / 2 - 2 + HALF) / PX;
      return { a: tc - half, b: tc + half, hang: low !== undefined, edge: low !== undefined ? low : (h - 3) / M };
    });
    this.log = []; this.hits = this.boxes.map(() => null); this.touch = this.boxes.map(() => null); this.miss = this.boxes.map(() => 0); this.crash = null; this.done = false;
    this.record();
  }
  record() { this.log.push([this.t, this.z, at(this.lv.sp, this.t), this.v, this.a]); }
  step() {
    if (this.done) return;
    const { lv, g } = this, sp = at(lv.sp, this.t), old = this.log[Math.max(0, this.log.length - 1 - LAG)], e = sp - old[1], w = windAt(lv, this.t);
    let cmd = 0;
    if (sp > 0) {
      const raw = G + g.kp * e + g.ki * this.int - g.kd * old[3];
      cmd = Math.min(2 * G, Math.max(0, raw));
      if (raw === cmd || (raw - cmd) * e < 0) this.int += e * DT;      // ngừng tích phân khi lực đẩy đã chạm giới hạn
    }
    const h = DT / SUB;
    for (let i = 0; i < SUB; i++) {
      this.a += (cmd - this.a) / TAU * h;
      this.v += (this.a - G - C * (this.v - w)) * h;
      this.z += this.v * h;
      if (this.z <= 0) {
        if (this.v < -HARD) this.crash = 'ground';
        this.z = 0; this.v = Math.max(0, this.v);
      }
    }
    this.t = Math.round((this.t + DT) * 1e6) / 1e6;
    this.boxes.forEach((o, i) => {
      if (this.t < o.a || this.hits[i] === true) return;
      if (this.t > o.b) { if (this.hits[i] === null) this.hits[i] = true; return; }
      this.miss[i] = Math.max(this.miss[i], Math.abs(this.z - at(lv.sp, this.t)));
      if (this.hits[i] === null && (o.hang ? this.z + TALL > o.edge : this.z < o.edge)) { this.hits[i] = false; this.touch[i] = this.t; }
    });
    if (this.z >= CEIL) this.crash = 'ceil';
    this.record();
    if (this.crash || this.t >= lv.T) this.done = true;
  }
  run() { while (!this.done) this.step(); return this; }
  get won() { return this.done && !this.crash && this.hits.every(Boolean); }
}

// chấm theo sai lệch lớn nhất khi đi qua từng đồ vật, lấy trung bình
const stars = f => { const m = f.miss.reduce((s, d) => s + d, 0) / f.miss.length, [a, b] = f.lv.star; return m <= a ? 3 : m <= b ? 2 : 1; };

/* Đọc đáp ứng, trả về lỗi chính và hướng chỉnh (+1 tăng, -1 giảm).
   slow: tới chậm; swing: vọt lố, dao động; heavy: Kd hãm quá mạnh; jerk: Kp lớn so với độ trễ;
   weak: Kp quá nhỏ so với gió; offset: phần I bù gió chưa kịp; windup: phần I cộng dồn quá nhiều. */
function diagnose(level, f) {
  const lv = LEVELS[level], g = f.g, L = f.log;
  // lần đổi giá trị đặt hoặc đổi gió gần nhất trước chỗ hỏng
  const bad = f.hits.indexOf(false), tEnd = bad >= 0 ? f.touch[bad] : f.t;
  const marks = [...lv.sp.map(s => s[0]), ...lv.wind.map(w => w[0])].filter(t => t < tEnd);
  const t0 = Math.max(...marks), seg = L.filter(r => r[0] >= t0 && r[0] <= tEnd + (f.crash ? 0 : 1.5));
  const e = seg.map(r => r[2] - r[1]), n = e.length;
  let cross = 0; for (let i = 1; i < n; i++) if (e[i] * e[i - 1] < 0) cross++;
  const swing = f.crash || cross >= 2;
  if (level === 0) return swing ? { why: 'swing', move: { kp: -1 } } : { why: 'slow', move: { kp: 1 } };
  if (level === 1) {
    if (g.kp < 2) return { why: 'slow', move: { kp: 1 } };
    if (g.kd < 3) return swing || cross === 1 ? { why: 'swing', move: { kd: 1 } } : { why: 'slow', move: { kp: 1 } };
    if (g.kd > 4) return { why: 'heavy', move: { kd: -1 } };
    return g.kp < 5.5 ? { why: 'slow', move: { kp: 1 } } : { why: 'jerk', move: { kp: -1 } };
  }
  if (g.ki === 0) return { why: 'offset', move: { ki: 1 } };
  if (g.kd < 4) return { why: 'swing', move: { kd: 1 } };
  if (g.kd > 4.5) return { why: 'heavy', move: { kd: -1 } };
  if (g.kp < 7) return g.ki > g.kp + 2 ? { why: 'windup', move: { ki: -1 } } : { why: 'weak', move: { kp: 1 } };
  if (g.kp > 8) return { why: 'jerk', move: { kp: -1 } };
  return g.ki < 8 ? { why: 'offset', move: { ki: 1 } } : { why: 'windup', move: { ki: -1 } };
}

root.DroneSim = { stars, diagnose, G, C, TAU, DT, CEIL, PX, M, TALL, LEVELS, Flight, windAt, spAt: at };
if (typeof module !== 'undefined') module.exports = root.DroneSim;
})(typeof window !== 'undefined' ? window : globalThis);
