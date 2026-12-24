/* Mạch và xe mô phỏng cho game Arduino: chân cắm, cảm biến, động cơ, bảy màn và cách chấm.
   simulate(màn, code) chạy trọn kịch bản rồi trả về các khung hình để game.js phát lại. Khung cảnh 288 x 208 px, 1 cm = 1,5 px, trục y hướng xuống. */
(root => {
const VM = root.ArduinoVM, W = 288, H = 208, CM = 1.5, DT = 5, FRAME = 40;
const ROOM = [8, 46, 280, 202];                     // phần sàn xe đi được
const CAR = { r: 12, nose: 14, track: 18, vmax: 110, lag: .08, dead: 45 };
const pinName = p => p >= 14 && p <= 19 ? `A${p - 14}` : `${p}`;
const vi = (x, n = 0) => (+x).toFixed(n).replace('.', ',').replace('-', '−');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- Mạch ----------
class Board {
  constructor(level, rng) {
    this.level = level; this.now = 0; this.sim = 0; this.next = 0; this.mode = {}; this.lat = {}; this.pwm = {}; this.warn = new Map(); this.frames = []; this.out = []; this.outLen = 0;
    this.wired = new Set(level.pins.map(p => p[1])); this.st = level.init(rng); this.end = Infinity;
  }
  note(key, text) { if (!this.warn.has(key)) this.warn.set(key, text); }
  pin(p) { p = Math.trunc(p); if (!this.wired.has(p)) this.note(`w${p}`, `Chân ${pinName(p)} không nối với linh kiện nào, xem lại bảng nối dây.`); return p; }
  pinMode(p, m) { this.mode[this.pin(p)] = m; }
  digitalWrite(p, v) { p = this.pin(p); if (this.mode[p] !== 1) this.note(`m${p}`, `Chân ${pinName(p)} chưa đặt là OUTPUT bằng pinMode.`); this.lat[p] = v ? 1 : 0; delete this.pwm[p]; this.level.wrote?.(this.st, p, v, this); }
  analogWrite(p, v) {
    p = this.pin(p); if (v < 0 || v > 255) this.note('pwm', 'analogWrite chỉ nhận giá trị từ 0 đến 255.');
    this.mode[p] = 1; v = Math.trunc(v) & 255; if ([3, 5, 6, 9, 10, 11].includes(p)) this.pwm[p] = v; else { delete this.pwm[p]; this.lat[p] = v < 128 ? 0 : 1; }
  }
  duty(p) { return this.mode[p] !== 1 ? 0 : p in this.pwm ? this.pwm[p] : this.lat[p] ? 255 : 0; }       // 0..255 thật sự ra khỏi chân
  high(p) { return this.duty(p) > 127; }
  digitalRead(p) { p = this.pin(p); if (this.mode[p] === 1) return this.lat[p] || 0; return this.wired.has(p) ? this.level.read(this.st, p, this) > (p >= 14 ? 511 : 0) ? 1 : 0 : this.mode[p] === 2 ? 1 : 0; }
  analogRead(p) { if (p < 6) p += 14; p = this.pin(p); this.tick(.1); if (p < 14 || p > 19) { this.note('an', 'analogRead chỉ đọc được các chân A0 đến A5.'); return 0; } return this.wired.has(p) ? Math.round(this.level.read(this.st, p, this)) : 0; }
  pulseIn(p, v, limit = 1000000) {
    p = this.pin(p); const us = this.level.pulse ? this.level.pulse(this.st, p, this) : 0;
    if (!us || us > limit) { this.advance(limit / 1000); return 0; }
    this.advance(us / 1000); return Math.round(us);
  }
  print(s) { if (this.outLen < 20000) { this.outLen += s.length; this.out.push([this.now, s]); } }
  tick(ms = .004) { this.advance(ms); }
  advance(ms) {
    this.now += ms;
    while (this.sim + DT <= this.now) {
      this.sim += DT; this.level.step(this.st, DT / 1000, this);
      if (this.sim >= this.next) { this.next += FRAME; this.frames.push(this.shot()); }
      if (this.st.over && this.end === Infinity) this.end = this.sim + 700;
      if (this.sim >= Math.min(this.end, this.level.dur * 1000)) throw VM.END;
    }
  }
  shot() { const s = this.st, c = s.car; return { t: this.sim, car: c && { ...c }, hud: this.level.hud(s, this), led: s.led || 0, dark: s.dark || 0, see: s.see, stopped: !!s.over }; }
}

// ---------- Xe hai bánh ----------
const MOTOR = [['ENA (tốc độ bánh trái)', 5], ['IN1, IN2 (chiều bánh trái)', 7], ['', 8], ['ENB (tốc độ bánh phải)', 6], ['IN3, IN4 (chiều bánh phải)', 9], ['', 10]];
const newCar = (x, y, a = 0) => ({ x, y, a, l: 0, r: 0, wl: 0, wr: 0, gone: 0, turn: 0 });
const wheel = (b, en, a, c) => { const d = b.duty(en), dir = (b.high(a) ? 1 : 0) - (b.high(c) ? 1 : 0); return dir && d >= CAR.dead ? dir * d / 255 * CAR.vmax : 0; };
function drive(s, dt, b, solid = []) {              // mỗi bánh bám theo tốc độ đặt với trễ bậc một; chạm đồ vật thì dừng
  const c = s.car, k = Math.min(1, dt / CAR.lag); c.l += (wheel(b, 5, 7, 8) - c.l) * k; c.r += (wheel(b, 6, 9, 10) - c.r) * k;
  if (Math.abs(c.l) < .3) c.l = 0; if (Math.abs(c.r) < .3) c.r = 0;
  const v = (c.l + c.r) / 2, w = (c.l - c.r) / CAR.track, x = c.x + Math.cos(c.a) * v * dt, y = c.y + Math.sin(c.a) * v * dt;
  c.a += w * dt; c.turn += w * dt; c.wl += c.l * dt; c.wr += c.r * dt;
  const hit = x < ROOM[0] + CAR.r || x > ROOM[2] - CAR.r || y < ROOM[1] + CAR.r || y > ROOM[3] - CAR.r ? 'tường'
    : solid.find(o => Math.hypot(x - clamp(x, o[0], o[2]), y - clamp(y, o[1], o[3])) < CAR.r)?.[4];
  if (hit) { s.hit = hit; s.over = true; c.l = c.r = 0; return; }
  c.gone += Math.abs(v) * dt; c.x = x; c.y = y; s.fast = Math.max(s.fast || 0, Math.abs(c.l), Math.abs(c.r));
}
const wheelHud = c => [['Bánh trái', `${vi(c.l / CM)} cm/s`], ['Bánh phải', `${vi(c.r / CM)} cm/s`]];
const at = (c, u, v) => [c.x + Math.cos(c.a) * u - Math.sin(c.a) * v, c.y + Math.sin(c.a) * u + Math.cos(c.a) * v];
const still = b => { const m = [...b.warn.values()]; return { why: ['Xe không nhúc nhích', m[0] || 'Kiểm tra lại các chân IN1 đến IN4, tốc độ ENA, ENB và điều kiện gọi hàm chạy.'] }; };

// ---------- Vạch đen dò line ----------
function track(pts) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, [a, b, c, d] = [0, 1, 2, 3].map(j => pts[(i + j) % n]);
    out.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  return out;
}
const off = (tr, p, i, span) => { let best = 1e9, at = i; for (let k = -span; k <= span; k++) { const j = (i + k + tr.length) % tr.length, d = Math.hypot(tr[j][0] - p[0], tr[j][1] - p[1]); if (d < best) { best = d; at = i + k; } } return [best, at]; };
const lineStart = tr => { const a = tr[0], b = tr[6]; return { car: newCar(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0])), i: 0, far: 0, see: [0, 0] }; };
function followLine(tr, s, dt, b, wide = 24) {       // wide: đầu xe cách vạch quá chừng này (px) là lạc
  drive(s, dt, b); const nose = at(s.car, 13, 0), [d, i] = off(tr, nose, s.i, 14); s.i = i;
  s.see = [-7, 7].map(v => off(tr, at(s.car, 13, v), s.i, 14)[0] < 4 ? 1 : 0);
  if (d > wide) { s.lost = true; s.over = true; } if (s.i >= tr.length) { s.done = true; s.over = true; }
}
function judgeLine(s, b, dur) {
  if (s.done) return null; const m = [...b.warn.values()][0] || '', part = Math.max(0, Math.round(s.i / s.n * 100));
  if (!s.fast || s.car.gone < 6 && !s.lost) return still(b);
  if (s.hit) return { why: [`Xe đâm vào ${s.hit}`, m || 'Xe đã rời vạch đen trước đó.'] };
  if (s.lost) return { why: [`Xe trượt khỏi vạch, mới đi được ${part}% vòng`, m || s.tip] };
  return { why: [`Hết ${dur} giây mà xe mới đi được ${part}% vòng`, m || 'Xe phải đi trọn một vòng.'] };
}
const SENSE = [['Mắt dò trái', 2], ['Mắt dò phải', 4]];
const seeHud = s => [['Trái (2)', s.see[0] ? 'HIGH' : 'LOW'], ['Phải (4)', s.see[1] ? 'HIGH' : 'LOW']];

// ---------- Đèn: so trạng thái đèn với lúc cần sáng ----------
function judgeLamp(b, want, name) {
  let on = 0, need = 0, bad = 0, wrongOn = 0, wrongOff = 0, first = null, lag = 0; const F = b.frames;
  F.forEach((f, i) => {
    const w = want(f); if (w === null || f.t < 400) { lag = 0; return; } const lit = f.led > .5; on += lit; need += w; if (lit === !!w) { lag = 0; return; }
    if (++lag * FRAME < 320) return; bad++; if (first === null) first = f.t; if (lit) wrongOn++; else wrongOff++;
  });
  if (!bad) return null; const m = [...b.warn.values()][0], sec = `giây thứ ${vi(first / 1000, 1)}`;
  if (F.some(f => f.led > 0 && f.led < .5) && !on) return { why: ['Đèn chỉ sáng lờ mờ', m || 'Chân đèn chưa được đặt là OUTPUT.'] };
  if (!on) return { why: ['Đèn không sáng lần nào', m || 'Không có lệnh nào đưa chân đèn lên HIGH.'] };
  if (wrongOn && wrongOff && on - wrongOn < need * .2) return { why: ['Đèn đang làm ngược', name.reverse] };
  if (!wrongOff) return { why: ['Đèn sáng rồi không tắt đúng lúc', name.stuck] };
  return { why: [`Đèn sai ở ${sec}`, m || name.other] };
}

const LEVELS = [
  { name: 'Đèn tự sáng', dur: 13, pins: [['Đèn', 13], ['Cảm biến ánh sáng', 14]],
    goal: 'Trời tối thì đèn phải sáng, trời sáng thì đèn tắt. Cảm biến ở A0 cho số lớn khi trời sáng (khoảng 800), số nhỏ khi trời tối (khoảng 150).',
    hint: 'Đọc điều kiện trong if thành lời: "nếu ánh sáng lớn hơn 500 thì bật đèn". Đó là lúc trời sáng hay trời tối?',
    win: 'Cảm biến analog cho một con số từ 0 đến 1023, còn việc so sánh với ngưỡng nào, theo chiều nào là do code quyết định.',
    code: `const int DEN = 13;
const int CAM_BIEN = A0;

void setup() {
  pinMode(DEN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int sang = analogRead(CAM_BIEN);
  Serial.println(sang);

  if (sang > 500) {
    digitalWrite(DEN, HIGH);
  } else {
    digitalWrite(DEN, LOW);
  }
  delay(100);
}
`,
    init: rng => { const k = []; let t = 0, day = 1; while (t < 14000) { const len = 2400 + rng() * 1600; k.push([t, t + len, day]); t += len + 900; day = 1 - day; } return { k, lux: 1, t: 0 }; },
    step(s, dt, b) { s.t += dt * 1000; const i = s.k.findIndex(q => s.t < q[1] + 900), q = s.k[i], u = clamp((s.t - q[1]) / 900, 0, 1); s.lux = q[2] + (1 - 2 * q[2]) * u; s.dark = 1 - s.lux; s.led = b.mode[13] === 1 ? b.duty(13) / 255 : b.lat[13] ? .12 : 0; },
    read: s => 150 + 650 * s.lux + 12 * Math.sin(s.t / 90),
    hud(s, b) { return [['A0', Math.round(this.read(s))], ['Chân 13', b.high(13) ? 'HIGH' : 'LOW']]; },
    judge: (s, b) => judgeLamp(b, f => f.dark > .9 ? 1 : f.dark < .1 ? 0 : null, { reverse: 'Trời sáng thì đèn bật, trời tối thì đèn tắt. Xem lại chiều so sánh trong if.', stuck: 'Đèn vẫn sáng khi trời đã sáng.', other: 'So số đọc được ở A0 với ngưỡng trong code.' }) },

  { name: 'Đèn kho', dur: 14, pins: [['Đèn', 13], ['Mắt hồng ngoại', 2]],
    goal: 'Xe đi ngang mắt hồng ngoại thì đèn kho sáng, xe đi qua thì đèn tắt. Loại mắt này báo LOW khi thấy vật, HIGH khi không thấy gì. Có hai lỗi.',
    hint: 'Lỗi 1 nằm trong setup: mỗi chân ra phải được khai báo. Lỗi 2 nằm trong loop: tìm xem lệnh nào đưa đèn về LOW.',
    win: 'Chân nào điều khiển linh kiện đều phải đặt OUTPUT. Và chân ra giữ nguyên mức cũ cho tới khi có lệnh khác, nên bật rồi thì phải có chỗ tắt.',
    code: `const int DEN = 13;
const int MAT = 2;      // LOW khi có vật ở trước

void setup() {
  pinMode(MAT, INPUT);
}

void loop() {
  int vat = digitalRead(MAT);

  if (vat == LOW) {
    digitalWrite(DEN, HIGH);
  }
}
`,
    init: rng => ({ car: newCar(-24, 150), dir: 1, wait: .5 + rng() * .8, rng, dark: .55, see: 0 }),
    step(s, dt, b) {
      const c = s.car, v = 70 * s.dir; if (s.wait > 0) s.wait -= dt; else { c.x += v * dt; c.l = c.r = 70; c.wl += 70 * dt; c.wr += 70 * dt; if (c.x > W + 26 || c.x < -26) { s.dir *= -1; c.a = s.dir > 0 ? 0 : Math.PI; s.wait = .4 + s.rng() * 1.3; c.x = clamp(c.x, -25, W + 25); } }
      s.see = Math.abs(c.x - 144) < 34 ? 1 : 0; s.led = b.mode[13] === 1 ? b.duty(13) / 255 : b.lat[13] ? .12 : 0;
    },
    read: s => s.see ? 0 : 1,
    hud: (s, b) => [['Chân 2', s.see ? 'LOW' : 'HIGH'], ['Chân 13', b.high(13) ? 'HIGH' : 'LOW']],
    judge: (s, b) => judgeLamp(b, f => f.see ? 1 : 0, { reverse: 'Đèn tắt khi xe đi qua và sáng khi kho trống. Mắt này báo LOW khi thấy vật.', stuck: 'Xe đã đi qua mà đèn vẫn sáng: chưa có lệnh nào đưa chân đèn về LOW.', other: 'Đèn phải sáng ngay khi xe tới và tắt ngay khi xe đi.' }) },

  { name: 'Xe chạy thẳng', dur: 9, pins: MOTOR, start: [40, 124], dock: [236, 124], solid: [[88, 46, 200, 92, 'kệ hàng'], [88, 158, 200, 202, 'thùng hàng']],
    goal: 'Xe phải chạy thẳng tới ô đích, nhưng đang quay tròn tại chỗ. IN1 HIGH, IN2 LOW thì bánh trái quay tới; IN3 HIGH, IN4 LOW thì bánh phải quay tới. Có hai lỗi.',
    hint: 'Lỗi 1: so chiều của hai bánh, dòng IN3 và IN4. Lỗi 2: so tốc độ của hai bánh, hai dòng analogWrite.',
    win: 'Chiều quay do cặp IN quyết định, tốc độ do PWM ở chân EN. Hai bánh cùng chiều, cùng tốc độ thì xe đi thẳng.',
    code: `const int ENA = 5, IN1 = 7, IN2 = 8;    // bánh trái
const int ENB = 6, IN3 = 9, IN4 = 10;   // bánh phải

void setup() {
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(ENB, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
}

void chayToi() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);
  analogWrite(ENA, 150);
  analogWrite(ENB, 110);
}

void loop() {
  chayToi();
}
`,
    init() { return { car: newCar(...this.start) }; },
    step(s, dt, b) { if (s.done) { s.car.l = s.car.r = 0; return; } drive(s, dt, b, this.solid); if (Math.hypot(s.car.x - this.dock[0], s.car.y - this.dock[1]) < 9) { s.done = s.over = true; } },
    read: () => 0, hud: s => wheelHud(s.car),
    judge(s, b) {
      if (s.done) return null; const c = s.car, m = [...b.warn.values()][0], side = c.y > this.start[1] ? 'phải' : 'trái', slow = side === 'phải' ? 'bánh phải' : 'bánh trái';
      if (!s.fast) return still(b);
      if (Math.abs(c.turn) > 4 && Math.hypot(c.x - this.start[0], c.y - this.start[1]) < 40) return { why: ['Xe quay tròn tại chỗ', m || (Math.sign(c.l) * Math.sign(c.r) < 0 ? 'Hai bánh đang quay ngược chiều nhau.' : 'Chỉ một bánh quay, hoặc hai bánh lệch tốc độ quá nhiều.')] };
      if (c.x < this.start[0] - 6) return { why: ['Xe chạy lùi', 'Cả hai bánh đang quay ngược.'] };
      if (Math.abs(c.y - this.start[1]) > 8) return { why: [`Xe lệch sang ${side}${s.hit ? `, đâm vào ${s.hit}` : ''}`, m || `Hai bánh cùng chiều nhưng ${slow} quay chậm hơn.`] };
      return { why: ['Xe chưa tới đích', m || 'Xe chạy quá chậm, hoặc dừng giữa đường.'] };
    } },

  { name: 'Dừng trước vật cản', dur: 10, pins: [...MOTOR, ['TRIG siêu âm', 11], ['ECHO siêu âm', 12]], start: [36, 126],
    goal: 'Xe chạy tới và phải dừng khi còn cách con mèo khoảng 20 cm (chấp nhận từ 13 đến 27 cm). Xe đang đứng im. Có hai lỗi.',
    hint: 'Lỗi 1: đọc điều kiện trong loop thành lời, xa hơn 20 cm thì xe nên làm gì? Lỗi 2: sóng âm đi từ xe tới vật rồi quay về, nên quãng đường đo được gấp đôi khoảng cách.',
    win: 'Âm thanh đi 0,034 cm mỗi micro giây và phải đi cả lượt về, nên khoảng cách = thời gian × 0,034 / 2.',
    code: `const int ENA = 5, IN1 = 7, IN2 = 8;    // bánh trái
const int ENB = 6, IN3 = 9, IN4 = 10;   // bánh phải
const int TRIG = 11, ECHO = 12;

void setup() {
  for (int i = 5; i <= 11; i++) {
    pinMode(i, OUTPUT);
  }
  pinMode(ECHO, INPUT);
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
  Serial.begin(9600);
}

float doKhoangCach() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long t = pulseIn(ECHO, HIGH);   // micro giây
  return t * 0.034;               // cm
}

void chay(int tocDo) {
  analogWrite(ENA, tocDo);
  analogWrite(ENB, tocDo);
}

void loop() {
  float cm = doKhoangCach();
  Serial.println(cm);

  if (cm > 20) {
    chay(0);
  } else {
    chay(120);
  }
  delay(30);
}
`,
    init(rng) { const x = 186 + Math.round(rng() * 46); return { car: newCar(...this.start), cat: x, solid: [[x, 116, x + 25, 134, 'con mèo']], rest: 0 }; },
    gap(s) { const [x, y] = at(s.car, CAR.nose, 0), ux = Math.cos(s.car.a), uy = Math.sin(s.car.a); for (let d = 0; d < 300; d++) { const px = x + ux * d, py = y + uy * d, o = s.solid[0]; if (px > o[0] && px < o[2] && py > o[1] - 2 && py < o[3] + 2 || px < ROOM[0] || px > ROOM[2] || py < ROOM[1] || py > ROOM[3]) return d / CM; } return 200; },
    step(s, dt, b) { drive(s, dt, b, s.solid); if (s.fast > 5 && !s.car.l && !s.car.r) s.rest += dt; else s.rest = 0; if (s.rest > .9) s.over = true; },
    wrote(s, p, v, b) { if (p !== 11 || b.mode[11] !== 1) return; if (v) s.up = b.now; else if (s.up !== undefined) { if (b.now - s.up >= .009) s.echo = true; s.up = undefined; } },
    pulse(s, p, b) { if (p !== 12 || b.mode[12] === 1 || !s.echo) { b.note('echo', 'Cảm biến siêu âm không trả lời: cần phát xung ở TRIG (11) rồi đo ở ECHO (12).'); return 0; } s.echo = false; return this.gap(s) * 2 / .0343; },
    read: () => 0,
    hud(s) { return [['Cách mèo', `${vi(this.gap(s))} cm`], ...wheelHud(s.car).slice(0, 1)]; },
    judge(s, b) {
      const g = this.gap(s), m = [...b.warn.values()][0];
      if (s.hit) return { why: [`Xe đụng ${s.hit}`, m || 'Xe không dừng lại dù đã tới gần.'] }; if (!s.fast || s.car.gone < 8) return { why: ['Xe đứng im', m || `Phía trước còn trống ${vi(g)} cm mà code vẫn cho xe dừng.`] };
      if (s.car.x < this.start[0] - 5) return { why: ['Xe chạy lùi', 'Xem lại các chân IN.'] }; if (s.car.l || s.car.r) return { why: ['Hết giờ mà xe chưa dừng hẳn', m || 'Xe chạy quá chậm hoặc cứ nhích tới, nhích lui.'] };
      if (g < 13) return { why: [`Xe dừng quá gần, chỉ còn ${vi(g)} cm`, m || 'Số cm trong code đang lớn hơn khoảng cách thật. So Serial với ô "Cách mèo".'] }; if (g > 27) return { why: [`Xe dừng quá xa, còn ${vi(g)} cm`, m || 'Số cm trong code đang nhỏ hơn khoảng cách thật, hoặc ngưỡng dừng quá lớn.'] };
      return null;
    } },

  { name: 'Dò line', dur: 32, rate: 1.5, pins: [...MOTOR, ...SENSE],
    goal: 'Xe phải bám vạch đen đi trọn một vòng. Hai mắt dò nằm hai bên vạch, mắt nào chạm vạch đen thì báo HIGH. Có hai lỗi.',
    hint: 'Lỗi 1: so số chân của hai mắt dò trong code với bảng nối dây. Lỗi 2: mắt trái chạm vạch nghĩa là vạch ở bên trái, xe phải rẽ trái, tức là bánh nào chậm lại?',
    win: 'Mắt bên nào chạm vạch thì rẽ về bên đó. Muốn rẽ trái thì bánh trái chậm hơn bánh phải.',
    code: `const int ENA = 5, IN1 = 7, IN2 = 8;    // bánh trái
const int ENB = 6, IN3 = 9, IN4 = 10;   // bánh phải
const int MAT_TRAI = 2;
const int MAT_PHAI = 3;

void setup() {
  for (int i = 5; i <= 10; i++) {
    pinMode(i, OUTPUT);
  }
  pinMode(MAT_TRAI, INPUT);
  pinMode(MAT_PHAI, INPUT);
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
}

void chay(int trai, int phai) {
  analogWrite(ENA, trai);
  analogWrite(ENB, phai);
}

void loop() {
  int trai = digitalRead(MAT_TRAI);
  int phai = digitalRead(MAT_PHAI);

  if (trai == HIGH) {
    chay(150, 0);       // rẽ trái
  } else if (phai == HIGH) {
    chay(0, 150);       // rẽ phải
  } else {
    chay(150, 150);     // đi thẳng
  }
}
`,
    track: track([[176, 184], [104, 184], [54, 172], [38, 124], [58, 78], [106, 68], [146, 90], [186, 68], [232, 78], [250, 124], [232, 172]]),
    init() { return { ...lineStart(this.track), n: this.track.length, tip: 'Vạch ở bên nào thì xe phải rẽ về bên đó.' }; },
    step(s, dt, b) { if (!s.over) followLine(this.track, s, dt, b); else s.car.l = s.car.r = 0; },
    read: (s, p) => p === 2 ? s.see[0] : p === 4 ? s.see[1] : 0, hud: s => seeHud(s),
    judge(s, b) { return judgeLine(s, b, this.dur); } },

  { name: 'Vừa đi vừa nháy đèn', dur: 32, pins: [...MOTOR, ...SENSE, ['Đèn trên xe', 13]],
    goal: 'Xe phải bám vạch đi trọn một vòng, đồng thời đèn trên xe nháy đều: mỗi lần sáng hoặc tắt kéo dài từ 0,2 đến 1 giây. Phần dò line đã đúng, nhưng thêm đèn nháy vào thì xe lạc đường.',
    hint: 'Trong lúc delay, Arduino không đọc mắt dò được. Dùng millis(): nhớ lần đổi đèn trước, mỗi vòng loop hỏi "đã qua 400 ms chưa", rồi mới đổi. Ví dụ: if (millis() - truoc >= 400) { truoc = millis(); sang = !sang; digitalWrite(DEN, sang); }',
    win: 'delay làm cả chương trình đứng chờ. millis cho phép làm nhiều việc cùng lúc, robot thật nào cũng cần cách này.',
    code: `const int ENA = 5, IN1 = 7, IN2 = 8;    // bánh trái
const int ENB = 6, IN3 = 9, IN4 = 10;   // bánh phải
const int MAT_TRAI = 2, MAT_PHAI = 4;
const int DEN = 13;

void nhayDen() {
  digitalWrite(DEN, HIGH);
  delay(400);
  digitalWrite(DEN, LOW);
  delay(400);
}

void setup() {
  for (int i = 5; i <= 10; i++) {
    pinMode(i, OUTPUT);
  }
  pinMode(DEN, OUTPUT);
  pinMode(MAT_TRAI, INPUT);
  pinMode(MAT_PHAI, INPUT);
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
}

void chay(int trai, int phai) {
  analogWrite(ENA, trai);
  analogWrite(ENB, phai);
}

void doLine() {
  if (digitalRead(MAT_TRAI) == HIGH) {
    chay(0, 150);
  } else if (digitalRead(MAT_PHAI) == HIGH) {
    chay(150, 0);
  } else {
    chay(150, 150);
  }
}

void loop() {
  doLine();
  nhayDen();
}
`,
    track: track([[132, 178], [74, 178], [40, 152], [54, 112], [50, 78], [100, 70], [148, 88], [198, 70], [242, 84], [246, 124], [222, 146], [226, 172], [184, 180]]),
    init() { return { ...lineStart(this.track), n: this.track.length, led: 0, flip: [], tip: 'Trong lúc delay, xe vẫn chạy mà không đọc mắt dò.' }; },
    step(s, dt, b) {
      const on = b.high(13) ? 1 : 0; if (on !== s.led) { s.led = on; s.flip.push(b.sim); }
      if (!s.over) followLine(this.track, s, dt, b); else s.car.l = s.car.r = 0;
    },
    read: (s, p) => p === 2 ? s.see[0] : p === 4 ? s.see[1] : 0, hud: (s, b) => [...seeHud(s), ['Chân 13', b.high(13) ? 'HIGH' : 'LOW']],
    judge(s, b) {
      const r = judgeLine(s, b, this.dur); if (r) return r;
      const g = s.flip.slice(1).map((t, i) => t - s.flip[i]), m = [...b.warn.values()][0];
      if (g.length < 5) return { why: ['Xe đi đủ vòng nhưng đèn không nháy', m || 'Đèn phải bật tắt đều trong lúc xe chạy.'] };
      if (g.some(x => x < 190)) return { why: ['Xe đi đủ vòng nhưng đèn nháy quá nhanh', `Có lần đèn chỉ giữ ${vi(Math.min(...g))} ms, cần từ 200 ms.`] };
      if (g.some(x => x > 1050)) return { why: ['Xe đi đủ vòng nhưng đèn nháy quá chậm', `Có lần đèn giữ tới ${vi(Math.max(...g) / 1000, 1)} giây, cần tối đa 1 giây.`] };
      return null;
    } },

  { name: 'Dò line thật nhanh', dur: 9, pins: [...MOTOR, ['Mắt dò trái (analog)', 14], ['Mắt dò phải (analog)', 15]],
    goal: 'Xe phải bám vạch đi trọn một vòng trong 9 giây. Hai mắt dò giờ là loại analog: càng nằm trên vạch đen, số đọc được càng lớn. Code tính độ lệch rồi chỉnh tốc độ hai bánh theo độ lệch đó. Có hai lỗi.',
    hint: 'Lỗi 1: kiểu int chỉ giữ số nguyên, vậy KP đang bằng bao nhiêu? Lỗi 2: lech lớn hơn 0 nghĩa là vạch nằm bên trái, vậy bánh nào phải chậm lại?',
    win: 'Đây là điều khiển tỉ lệ (P): lệch ít thì chỉnh ít, lệch nhiều thì chỉnh nhiều, nên xe chạy nhanh mà ít lắc. Kp trong game drone cũng cùng ý này.',
    code: `const int ENA = 5, IN1 = 7, IN2 = 8;    // bánh trái
const int ENB = 6, IN3 = 9, IN4 = 10;   // bánh phải
const int NEN = 190;      // tốc độ khi đi thẳng
const int KP = 0.15;      // lệch 100 thì chỉnh 15

void setup() {
  for (int i = 5; i <= 10; i++) {
    pinMode(i, OUTPUT);
  }
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
}

void chay(int trai, int phai) {
  analogWrite(ENA, constrain(trai, 0, 255));   // giữ trong 0 đến 255
  analogWrite(ENB, constrain(phai, 0, 255));
}

void loop() {
  int matTrai = analogRead(A0);
  int matPhai = analogRead(A1);

  int lech = matTrai - matPhai;   // lớn hơn 0: vạch ở bên trái
  int bu = KP * lech;
  chay(NEN + bu, NEN - bu);
}
`,
    track: track([[150, 184], [96, 182], [52, 176], [32, 142], [38, 98], [70, 70], [108, 80], [136, 110], [170, 116], [192, 88], [222, 68], [254, 88], [258, 130], [240, 168], [200, 184]]),
    init() { return { ...lineStart(this.track), n: this.track.length, val: [0, 0], tip: 'In bu ra Serial để xem code có chỉnh gì không, chỉnh về phía nào.' }; },
    step(s, dt, b) { if (s.over) { s.car.l = s.car.r = 0; return; } followLine(this.track, s, dt, b, 16); s.val = [-7, 7].map(v => 860 - 800 * clamp((off(this.track, at(s.car, 13, v), s.i, 14)[0] - 1) / 12, 0, 1)); },
    read: (s, p) => p === 14 ? s.val[0] : p === 15 ? s.val[1] : 0, hud: s => [['Trái (A0)', Math.round(s.val[0])], ['Phải (A1)', Math.round(s.val[1])]],
    judge(s, b) { return judgeLine(s, b, this.dur); } },
];

function simulate(i, code, rng = Math.random) {
  const level = LEVELS[i], b = new Board(level, rng); let error = null;
  try { error = VM.run(VM.compile(code), b); } catch (e) { if (!(e instanceof VM.CodeError)) throw e; return { ok: false, compile: true, line: e.line, why: [`Lỗi biên dịch ở dòng ${e.line}`, e.message], frames: [], out: [] }; }
  if (error) return { ok: false, line: error.line, why: [`Chương trình dừng ở dòng ${error.line}`, error.message], frames: b.frames, out: b.out, st: b.st };
  const bad = level.judge(b.st, b);
  return { ok: !bad, why: bad ? bad.why : null, frames: b.frames, out: b.out, st: b.st };
}
root.ArduinoLab = { LEVELS, simulate, W, H, CAR, FRAME, ROOM, pinName, vi, at };
})(typeof window !== 'undefined' ? window : globalThis);
