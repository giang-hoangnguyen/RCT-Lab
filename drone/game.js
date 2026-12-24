/* Giao diện và vẽ cảnh cho game drone. Vật lý và điều kiện qua màn nằm ở sim.js. */
(() => {
const { Flight, LEVELS, DT, PX, M, TALL, ROPE, BOX, diagnose, stars } = window.DroneSim, ART = window.DRONE_ART;
const $ = s => document.querySelector(s);
const vi = (x, n = 1) => x.toFixed(n).replace('.', ',');

const MAX = [{ kp: 6 }, { kp: 12, kd: 6 }, { kp: 12, ki: 10, kd: 6 }, { kp: 12, ki: 10, kd: 6, ff: 8 }];
const NAME = { kp: 'Kp', ki: 'Ki', kd: 'Kd', ff: 'bù tải' }, KEYS = Object.keys(NAME), TAB = ['P', 'PD', 'PID', 'PID + bù tải'], LAST = TAB.length - 1;
const GOAL = [
  'Chỉ có P: lực đẩy tỉ lệ với khoảng cách tới độ cao đặt. Tìm Kp để drone lên 2,6 m, bay trên tủ và dưới tranh, đồng hồ.',
  'Độ cao đặt đổi ba lần: chui dưới bảng, vượt qua đàn, vào bảo tàng. Thêm D để drone không vọt lố.',
  'Máy lạnh thổi xuống, ra ngoài thì gió hất lên. Thêm I để drone tự bù gió, không chạm đồ vật.',
  'Drone nặng 0,8 kg nhận thùng thuốc 0,32 kg rồi giao ở cuối đường. Bù tải là gia tốc cộng thêm ngay lúc nhận hàng: tính nó từ hai khối lượng, lấy g = 9,81 m/s².',
];
const WHY = {
  slow: 'Drone tới độ cao đặt quá chậm vì lực kéo về còn yếu.',
  swing: 'Drone vọt lố và dao động: nó tới nơi khi vẫn còn vận tốc nên trôi quá.',
  weak: 'Gió đẩy lệch nhiều hơn lực kéo về: Kp nhỏ thì drone phải lệch xa mới đủ lực chống gió.',
  offset: 'Có gió là drone lệch và về chậm: P chỉ sinh lực khi còn sai lệch, phần I cần cộng dồn đủ để bù gió.',
  heavy: 'D hãm quá mạnh: drone vừa tăng tốc đã bị kìm lại nên tới chậm.',
  jerk: 'Kp lớn so với độ trễ của cảm biến và động cơ: lực đẩy đổi chiều muộn nên drone vọt qua rồi mới quay lại.',
  windup: 'I cộng dồn quá nhanh so với P nên drone vọt qua độ cao đặt.',
  sag: 'Nhận hàng là drone sụt xuống: lực đẩy đang vừa đủ cho riêng drone, chưa có phần cho thùng.',
  over: 'Bù thừa: nhận hàng là drone vọt lên. Lực cộng thêm chỉ cần bằng trọng lượng thùng.',
  thin: 'Có thùng hàng thì cả cụm nặng hơn, cùng một lực kéo về nhưng drone đổi hướng chậm hơn.',
};
const CRASH = { ceil: 'Drone chạm trần.', ground: 'Drone rơi xuống sàn.' };
const QUIZ = [
  { q: 'Chỉ dùng P mà tăng Kp quá lớn thì sao?',
    a: ['Drone lên nhanh và bay êm hơn', 'Drone dao động, có thể mất ổn định', 'Drone không đủ lực để lên'], ok: 1,
    why: 'Tới độ cao đặt thì drone vẫn còn vận tốc nên trôi quá. Kp lớn cộng với động cơ đáp ứng trễ làm dao động mạnh thêm.' },
  { q: 'Vì sao thêm D thì bớt vọt lố?',
    a: ['D cộng dồn sai lệch từ trước', 'D làm động cơ khỏe hơn', 'D sinh lực ngược chiều chuyển động'], ok: 2,
    why: 'D phản ứng theo tốc độ. Drone lao càng nhanh tới độ cao đặt thì lực hãm càng lớn.' },
  { q: 'Gió thổi đều, chỉ có PD. Drone sẽ dừng ở đâu?',
    a: ['Lệch độ cao đặt một khoảng không đổi', 'Đúng độ cao đặt', 'Trôi xa mãi theo gió'], ok: 0,
    why: 'P cần có sai lệch mới sinh lực chống gió. Trong game, gió 4 m/s với Kp = 8 làm lệch 4/8 = 0,5 m. I cộng dồn đến khi sai lệch về 0.' },
  { q: 'Đã có I tự bù, vì sao vẫn cần bù tải?',
    a: ['Vì I không bù được trọng lượng', 'Vì bù tải làm thùng nhẹ đi', 'Vì bù tải có lực ngay, không chờ sai lệch'], ok: 2,
    why: 'I phải thấy drone sụt rồi mới cộng dồn dần. Khối lượng thùng đã biết trước nên tính sẵn được: 9,81 × 0,32 / 0,8 ≈ 3,9 m/s². Cách này gọi là bù trước (feedforward).' },
];

// ---------- Tiến độ lưu trên máy người chơi ----------
const KEY = 'rct-drone';
let save = { open: 0, stars: [], gains: [] };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* trình duyệt chặn lưu thì chơi không lưu */ }
if (save.stars[2]) save.open = Math.max(save.open, 3);         // đã qua màn 3 từ trước khi có màn 4
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) { /* như trên */ } };

let level = Math.min(save.open, LAST), flight, prev = null, mode = 'ready', acc = 0, last = 0, fall = null, clock = 0;
const gains = () => Object.fromEntries(KEYS.map(k => [k, +$('#' + k).value]));

// ---------- Vẽ cảnh ----------
const img = src => { const i = new Image(); i.onload = () => draw(); i.src = src; return i; };
const walls = TAB.map((_, i) => img(`bg${i}.png?v=6`)), sheet = img('sprites.png?v=6');
const view = $('#view'), ctx = view.getContext('2d'), H = 184, BASE = 174, X0 = 100, K = 3;
let W = 480, homeX = 100;                             // homeX: tâm drone trên màn hình; X0: mốc 0 giây trong ảnh nền
const [, , DW, DH] = ART.drone, INK = '#3a3a50';
const snap = v => Math.round(v * K) / K;
const spr = (name, x, y, f = 0) => {
  const [sx, sy, w, h, n] = ART[name];
  ctx.drawImage(sheet, sx + (f % n) * w, sy, w, h, snap(x), snap(y), w, h);
};
const yOf = z => BASE - z * M;                       // mép dưới của drone

function resize() {
  const css = view.clientWidth || 1040;
  W = Math.max(240, Math.min(510, Math.round(css / 2)));
  homeX = W < 340 ? 60 : 100;
  view.width = W * K; view.height = H * K; view.style.aspectRatio = `${W}/${H}`;
  draw(); chart();
}

// dấu đạt / chạm bằng điểm ảnh, đặt cạnh đồ vật vừa qua
const MARK = { ok: ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'], no: ['#...#', '##.##', '.###.', '##.##', '#...#'] };
function mark(kind, x, y) {
  const m = MARK[kind], w = m[0].length + 4, h = m.length + 4;
  x = Math.round(x - w / 2); y = Math.round(y);
  ctx.fillStyle = INK; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = kind === 'ok' ? '#e0f2e0' : '#fde6cf'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = kind === 'ok' ? '#24573f' : '#b3261e';
  m.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') ctx.fillRect(x + 2 + i, y + 2 + j, 1, 1); }));
}

function parcel(lv, t, sx) {                         // thùng hàng: trên bàn lấy, treo dưới drone, trên bàn giao
  const { t1, t2 } = lv.load, [, , w, h] = ART.thung, u = v => Math.max(0, Math.min(1, v / .25));
  const desk = tc => { const o = lv.obs.find(q => q[0] === tc); return [sx(tc), BASE + 6 - ART[o[1]][3] - h]; };
  const hang = z => [homeX, yOf(z) + ROPE * M], mix = ([a, b], [c, d], k) => [a + (c - a) * k, b + (d - b) * k];
  let p;
  if (fall && flight.carry) p = [homeX, Math.min(BASE - h, fall.y + DH + ROPE * M)];
  else if (t < t1) p = desk(t1);
  else if (t < t2) p = mix(desk(t1), hang(flight.z), u(t - t1));
  else p = mix([sx(t2), hang(flight.log[Math.round(t2 / DT)][1])[1]], desk(t2), u(t - t2));
  if (flight.carry) { ctx.fillStyle = INK; const y = fall ? fall.y + DH : yOf(flight.z); ctx.fillRect(homeX - .5, y - 2, 1, Math.max(0, p[1] - y + 3)); }
  spr('thung', p[0] - w / 2, p[1]);
}

function draw() {
  const wall = walls[level];
  if (![wall, sheet].every(i => i.complete && i.naturalWidth)) return;
  const lv = LEVELS[level], t = flight.t, sx = tt => homeX + (tt - t) * PX;
  ctx.setTransform(K, 0, 0, K, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(wall, snap(homeX - X0 - t * PX), 0);

  for (const [a, b, w] of lv.wind) {                  // vệt gió chạy theo chiều thổi
    const x0 = Math.max(0, sx(a)), x1 = Math.min(W, sx(b));
    if (x1 <= x0) continue;
    ctx.fillStyle = w < 0 ? 'rgba(74,140,190,.13)' : 'rgba(233,128,61,.13)'; ctx.fillRect(x0, 0, x1 - x0, BASE);
    ctx.fillStyle = w < 0 ? '#4a8cbe' : '#c9662b';
    for (let i = 0; i < (b - a) * 6; i++) {
      const x = sx(a) + ((i * 37) % ((b - a) * PX)), y = (((i * 53 - Math.sign(w) * clock * 20 * Math.abs(w)) % 150) + 150) % 150 + 10;
      if (x >= 0 && x <= W) ctx.fillRect(Math.round(x), Math.round(y), 1, 9);
    }
  }
  ctx.fillStyle = '#24573f';                          // độ cao đặt
  lv.sp.forEach(([a, z], i) => {
    const b = i + 1 < lv.sp.length ? lv.sp[i + 1][0] : lv.T;
    for (let x = sx(a); x < sx(b); x += 8) if (x > -8 && x < W) ctx.fillRect(x, yOf(z) - DH / 2, 4, 1);
  });

  lv.obs.forEach(([tc, name, low], i) => {            // đồ vật phải tránh
    const [, , w, h] = ART[name], cx = sx(tc); if (cx + w < 0 || cx - w > W) return;
    const y = low === undefined ? BASE + 2 - h : yOf(low) - h, hit = flight.touch[i], since = hit === null ? 9 : t - hit;
    const shake = since < .7 ? Math.round(2 * Math.sin(since * 40) * (1 - since / .7)) : 0;
    spr(name, cx - w / 2 + shake, y, Math.floor(clock * 6));
    if (flight.hits[i] !== null) mark(flight.hits[i] ? 'ok' : 'no', cx, low === undefined ? y + h / 2 - 4 : y + h - 14);
  });

  if (lv.load) parcel(lv, t, sx);
  ctx.fillStyle = '#d9661f';                          // vệt bay chính là đồ thị độ cao theo thời gian
  for (let i = 0; i < flight.log.length; i += 4) {
    const r = flight.log[i], x = sx(r[0]); if (x > -2) ctx.fillRect(x, yOf(r[1]) - DH / 2, 2, 2);
  }
  spr('drone', homeX - DW / 2, fall ? fall.y : yOf(flight.z) - DH, mode === 'fly' && !fall ? Math.floor(clock * 20) : 0);
  if (fall) { ctx.fillStyle = 'rgba(94,93,102,.6)'; for (let i = 0; i < 6; i++) { const u = (clock * 1.5 + i / 6) % 1, s = 2 + 3 * u; ctx.fillRect(homeX - 5 + (i * 7) % 11, fall.y - u * 22, s, s); } }

  $('#h-t').textContent = `${vi(t)} s`; $('#h-z').textContent = `${vi(flight.z)} m`;
  $('#h-g').textContent = `Qua ${flight.hits.filter(Boolean).length}/${lv.obs.length} đồ vật`;
}

// ---------- Đồ thị ----------
const cv = $('#chart'), g = cv.getContext('2d');
function chart() {
  const r = Math.min(3, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, lv = LEVELS[level];
  if (!w) return;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
  const L = 30, B = 18, X = t => L + t / lv.T * (w - L - 24), Y = z => h - B - z / 6 * (h - B - 6);
  g.font = '11px "Be Vietnam Pro","Segoe UI",sans-serif'; g.fillStyle = '#5e5d66'; g.strokeStyle = '#dcd6c8'; g.lineWidth = 1;
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const z of [0, 2, 4, 6]) { g.beginPath(); g.moveTo(L, Y(z)); g.lineTo(w - 24, Y(z)); g.stroke(); g.fillText(z === 6 ? '6 m' : z, L - 5, Y(z) + (z === 6 ? 4 : 0)); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (let t = 0; t <= lv.T; t += 3) g.fillText(t + 3 > lv.T ? `${t} s` : t, X(t), h - 4);
  for (const [a, b, wv] of lv.wind) { g.fillStyle = wv < 0 ? 'rgba(74,140,190,.16)' : 'rgba(233,128,61,.16)'; g.fillRect(X(a), Y(6), X(b) - X(a), Y(0) - Y(6)); g.fillStyle = '#5e5d66'; g.fillText(wv < 0 ? 'gió xuống' : 'gió lên', (X(a) + X(b)) / 2, Y(0) - 5); }
  g.strokeStyle = '#24573f'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(0), Y(0));
  lv.sp.forEach(([a, z], i) => { g.lineTo(X(a), Y(i ? lv.sp[i - 1][1] : 0)); g.lineTo(X(a), Y(z)); }); g.lineTo(X(lv.T), Y(lv.sp.at(-1)[1])); g.stroke(); g.setLineDash([]);
  const line = (log, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); log.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(Math.min(6, p[1])))); g.stroke(); };
  if (prev) line(prev, '#a5a29a', 1.5);
  line(flight.log, '#e9803d', 2.5);
  flight.boxes.forEach((o, i) => {                    // vùng đồ vật chiếm chỗ, tính theo mép dưới của drone
    const s = flight.hits[i], x = X(o.a), w = X(o.b) - x, y = o.hang ? Y(6) : Y(o.edge), h = o.hang ? Y(o.edge - TALL) - Y(6) : Y(0) - Y(o.edge);
    g.fillStyle = s === false ? 'rgba(179,38,30,.38)' : 'rgba(94,93,102,.24)'; g.fillRect(x, y, w, h);
  });
}

// ---------- Kết quả, gợi ý, câu hỏi ----------
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const box = $('#result');
function showLose() {
  const d = diagnose(level, flight), [k, dir] = Object.entries(d.move)[0], hit = flight.hits.filter(Boolean).length;
  $('#goal').replaceChildren(el('b', '', `${flight.crash ? CRASH[flight.crash] : `Chạm ${flight.hits.filter(h => h === false).length} đồ vật.`} Qua ${hit}/${flight.hits.length}`),
    `${WHY[d.why]} Thử ${dir > 0 ? 'tăng' : 'giảm'} ${NAME[k]}.`);
}
function showWin() {
  const n = stars(flight), q = QUIZ[level], first = n > (save.stars[level] || 0);
  if (first) save.stars[level] = n;
  save.gains[level] = gains(); keep(); tabs();
  const field = el('fieldset', 'quiz'), row = el('div'), why = el('p');
  field.append(el('legend', '', q.q), row); why.setAttribute('role', 'status');
  q.a.forEach((text, i) => {
    const b = el('button', '', text); b.type = 'button';
    b.onclick = () => {
      if (i !== q.ok) { b.className = 'wrong'; b.textContent = `${text} (chưa đúng)`; b.disabled = true; return; }
      row.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.className = 'right'; b.textContent = `${text} ✓`;
      why.textContent = q.why;
      save.open = Math.max(save.open, Math.min(LAST, level + 1)); keep(); tabs();
      if (level < LAST) { const nx = el('button', 'next', `Sang màn ${level + 2}`); nx.type = 'button'; nx.onclick = () => load(level + 1); box.append(nx); nx.focus({ preventScroll: true }); }
      else { const a = el('a', 'next', 'Xem nội dung khóa học'); a.href = '../mc1/'; box.append(el('p', '', 'Bạn đã qua cả 4 màn. Buổi 3 của khóa học dạy lập trình P, PID trên vi điều khiển.'), a); }
    };
    row.append(b);
  });
  box.replaceChildren(el('h2', '', `Qua màn ${level + 1}: ${'★'.repeat(n)}${'☆'.repeat(3 - n)}`),
    el('p', '', n === 3 ? 'Drone bám sát độ cao đặt. Trả lời câu này để đi tiếp:' : 'Bám sát độ cao đặt hơn thì được thêm sao. Trả lời câu này để đi tiếp:'), field, why);
  box.hidden = false;
}

// ---------- Điều khiển ----------
function tabs() {
  document.querySelectorAll('[data-level]').forEach(b => {
    const i = +b.dataset.level, s = save.stars[i] || 0;
    b.disabled = i > save.open || mode === 'fly'; b.setAttribute('aria-pressed', i === level);
    b.textContent = `Màn ${i + 1}: ${TAB[i]}${s ? ' ' + '★'.repeat(s) : ''}`;
    b.title = i > save.open ? `Qua màn ${i} để mở` : '';
  });
}
function lock() {
  const fly = mode === 'fly';
  document.querySelectorAll('.gain input').forEach(i => { i.disabled = fly; });
  $('#go').textContent = fly ? 'Dừng' : flight.log.length > 1 ? 'Bay lại' : 'Bay';
  tabs();
}
function load(i) {
  level = i; prev = null; mode = 'ready'; fall = null; box.hidden = true;
  const use = LEVELS[i].use, val = save.gains[i] || LEVELS[i].start;
  for (const k of KEYS) {
    const on = use.includes(k), inp = $('#' + k);
    document.querySelector(`[data-gain="${k}"]`).hidden = !on;
    inp.max = MAX[i][k] || 1; inp.value = on ? val[k] || 0 : 0; label(inp);
  }
  $('#goal').textContent = GOAL[i];
  flight = new Flight(i, gains()); lock(); draw(); chart();
}
function label(inp) { inp.parentElement.querySelector('output').textContent = vi(+inp.value); }
function start() {
  if (flight.log.length > 1) prev = flight.log;
  flight = new Flight(level, gains()); mode = 'fly'; acc = 0; last = 0; fall = null; box.hidden = true; $('#goal').textContent = GOAL[level];
  lock(); requestAnimationFrame(tick);
}
function finish(stopped) {
  mode = 'ready'; lock(); chart();
  if (stopped) return;
  if (flight.won) showWin(); else showLose();
}
const ground = () => BASE - DH - (flight.carry ? BOX * M : 0);  // chở hàng thì thùng chạm sàn trước
function tick(now) {
  if (mode !== 'fly') return;
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; clock += dt;
  if (!flight.done) {
    acc += dt * ($('#fast').checked ? 2 : 1);
    while (acc >= DT && !flight.done) { flight.step(); acc -= DT; }
    if (flight.crash) fall = { y: yOf(flight.z) - DH, v: 0 };
  } else if (fall && fall.y < ground()) {                  // rơi xuống sàn rồi mới báo kết quả
    fall.v += 420 * dt; fall.y = Math.min(ground(), fall.y + fall.v * dt);
  } else { draw(); finish(false); return; }
  draw(); chart(); requestAnimationFrame(tick);
}

document.querySelectorAll('.gain input').forEach(i => i.addEventListener('input', () => label(i)));
document.querySelectorAll('[data-level]').forEach(b => { b.onclick = () => load(+b.dataset.level); });
$('#go').onclick = () => mode === 'fly' ? finish(true) : start();
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.target.closest('button,a,summary,input[type=checkbox]')) return;
  e.preventDefault(); $('#go').click();
});
addEventListener('resize', resize);
load(level); resize();
if (document.fonts) document.fonts.ready.then(chart);
})();
