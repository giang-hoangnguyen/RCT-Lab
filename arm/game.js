/* Giao diện và vẽ cảnh cho game cánh tay robot. Phần tính toán, ra đề và chấm nằm ở kin.js. */
(() => {
const K = window.ArmKin, ART = window.ARM_ART, { L, SC, UP } = K;
const $ = s => document.querySelector(s);
const vi = (x, n = 1) => { const s = (+x).toFixed(n); return (+s === 0 ? (0).toFixed(n) : s).replace('.', ',').replace('-', '−'); };

const NAME = ['Thuận', 'Nghịch', 'Hướng kẹp', 'Viết công thức'];
const FIELD = [
  [['x', 'x', 'cm'], ['y', 'y', 'cm']],
  [['t1', 'θ1', '°'], ['t2', 'θ2', '°']],
  [['t1', 'θ1', '°'], ['t2', 'θ2', '°'], ['t3', 'θ3', '°']],
  [['x', 'x =', ''], ['y', 'y =', ''], ['t2', 't2 =', ''], ['t1', 't1 =', '']],
];
const COUNT = [3, 3, 3, 5];
const GO = ['Gọi drone', 'Chạy tay máy', 'Chạy tay máy', 'Chạy chương trình'];
const GOAL = [
  'Tay máy đang giữ đồ. Từ hai góc khớp, tính tọa độ tay kẹp để drone bay tới hứng.',
  'Biết chỗ đặt đồ, tính hai góc khớp để tay kẹp tới đúng đó.',
  'Tay có thêm khâu 3. Tính ba góc để tay kẹp tới đúng chỗ và đúng hướng.',
  'Viết công thức để tay máy tự gắp 5 món liền. Từ x, y tính t1, t2 cho tay máy; từ t1, t2 tính x, y cho drone tới hứng.',
];
const HINT = [
  '<p>Cộng hình chiếu của từng khâu:</p><p class="fx">x = L1·cos(θ1) + L2·cos(θ1 + θ2)<br>y = L1·sin(θ1) + L2·sin(θ1 + θ2)</p>',
  '<p>Định lý cosin cho θ2, rồi lấy hướng tới vật trừ góc lệch do khâu 2 gập:</p><p class="fx">cos(θ2) = (x² + y² − L1² − L2²) / (2·L1·L2)<br>θ1 = atan2(y, x) − atan2(L2·sin(θ2), L1 + L2·cos(θ2))</p><p>θ2 dương và θ2 âm là hai nghiệm, ứng với khuỷu tay ở hai phía.</p>',
  '<p>Lùi từ vật về cổ tay, giải như tay hai khâu, phần còn lại là θ3:</p><p class="fx">xc = x − L3·cos(φ), yc = y − L3·sin(φ)<br>θ3 = φ − θ1 − θ2</p><p>θ1, θ2 tính từ xc, yc như màn 2.</p>',
  '<p>Đổi công thức màn 1 và màn 2 sang cách gõ của máy: dấu nhân là *, bình phương là ^2, hàm có acos, atan2(y, x).</p><p>Tính t2 trước, rồi dùng t2 để tính t1.</p>',
];
const WIN = [
  'Bạn vừa làm động học thuận: từ góc khớp ra vị trí tay kẹp.',
  'Bạn vừa làm động học nghịch. Một vị trí thường có hai nghiệm, chọn nghiệm không va chạm.',
  'Lùi về cổ tay trước rồi mới giải hai khâu đầu: cách này dùng được cho nhiều tay máy thật.',
  'Công thức của bạn đúng ở cả 5 vị trí, bên trái lẫn bên phải. Đây là phần lõi của chương trình điều khiển tay máy.',
];

// ---------- Tiến độ lưu trên máy người chơi ----------
const KEY = 'rct-arm';
let save = { open: 0, stars: [0, 0, 0, 0], code: {} };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* trình duyệt chặn lưu thì chơi không lưu */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) { /* như trên */ } };

// ---------- Trạng thái ----------
let level = Math.min(save.open, 3), k = 0, task = null, miss = 0, peek = false, busy = false, done = false, run = 0;
let q = [...K.HOME[0]], grip = 0, held = null, drone = null, loose = null, showT = true, mark = null, clock = 0;

// ---------- Vẽ cảnh ----------
const img = src => { const i = new Image(); i.onload = () => draw(); i.src = src; return i; };
const walls = [0, 1, 2, 3].map(i => img(`bg${i}.png?v=3`)), sheet = img('sprites.png?v=3');
const view = $('#view'), ctx = view.getContext('2d'), H = 190, BASE = 174, S = 3, OY = BASE - UP;
const layer = document.createElement('canvas'), lx = layer.getContext('2d');
let W = 480, OX = 240;
const X = x => OX + x * SC, Y = y => OY - y * SC;
const spr = (name, x, y, f = 0) => { const [a, b, w, h, n] = ART[name]; ctx.drawImage(sheet, a + (f % n) * w, b, w, h, Math.round(x), Math.round(y), w, h); };
const item = (name, x, y) => spr(name, X(x) - ART[name][2] / 2, Y(y) - ART[name][3] / 2);

function resize() {
  W = Math.max(250, Math.min(510, Math.round((view.clientWidth || 1040) / 2))); OX = Math.round(W / 2);
  view.width = W * S; view.height = H * S; view.style.aspectRatio = `${W}/${H}`; layer.width = W; layer.height = H; draw();
}

function arm(angles, open) {                       // hình tay máy nằm ở robot.js
  const out = lx.createImageData(W, H);
  window.ArmRobot.draw(out.data, W, H, K.fk(angles).map(([x, y]) => [Math.round(X(x)), Math.round(Y(y))]), open);
  lx.putImageData(out, 0, 0); ctx.drawImage(layer, 0, 0);
}

function text(s, x, y, color = '#24573f', align = 'center') {
  ctx.font = '700 6.6px "Be Vietnam Pro","Segoe UI",sans-serif'; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const w = ctx.measureText(s).width / 2, cx = align === 'center' ? Math.max(w + 3, Math.min(W - w - 3, x)) : x;
  ctx.strokeStyle = 'rgba(255,250,240,.95)'; ctx.lineWidth = 2.6; ctx.strokeText(s, cx, y); ctx.fillStyle = color; ctx.fillText(s, cx, y);
}
function dash(x0, y0, x1, y1, color) { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); }
function angleMark(p, from, turn, r, label) {       // cung chỉ góc: from là phương gốc, turn là góc quay (độ)
  const D = Math.PI / 180, a = -from * D, b = -(from + turn) * D, tight = Math.abs(turn) < 80;
  dash(p[0], p[1], p[0] + Math.cos(a) * (r + 14), p[1] + Math.sin(a) * (r + 14), '#24573f');
  for (const [c, w] of [['rgba(255,250,240,.95)', 3], ['#24573f', 1.3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(p[0], p[1], r, a, b, turn > 0); ctx.stroke(); }
  const m = -(tight ? from - Math.sign(turn) * 24 : from + turn / 2) * D, R = tight ? r + 18 : r + 16;   // góc hẹp: đặt nhãn ngoài cung cho khỏi đè lên khâu
  text(label, p[0] + Math.cos(m) * R, p[1] + Math.sin(m) * R * .9);
}

function draw() {
  const wall = walls[level];
  if (![wall, sheet].every(i => i.complete && i.naturalWidth)) return;
  ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(wall, Math.round(OX - 260), 0);
  const T = task, asking = !busy && !done;
  // trục tọa độ gắn ở khớp 1
  const ax = Math.min(W / 2 - 8, 57 * SC);
  dash(OX - ax, OY, OX + ax, OY, 'rgba(36,87,63,.55)'); dash(OX, OY, OX, 6, 'rgba(36,87,63,.55)');
  text('x', OX + ax - 2, OY + 7); text('y', OX + 7, 9);
  if (T && T.box) {
    if (showT) item(T.item, T.x, T.y);
    const [x0, , x1, y1] = T.box, h = ART[T.on][3]; spr(T.on, X((x0 + x1) / 2) - ART[T.on][2] / 2, T.shelf ? Y(y1) : BASE + 2 - h);
    if (T.rect) spr('can', X(T.rect[0]), Y(T.rect[3]));
  }
  spr('de', OX - ART.de[2] / 2, BASE + 8 - ART.de[3]);
  if (loose) item(loose.item, loose.x, loose.y);
  arm(q, grip);
  if (held) item(held, ...K.tip(q));
  if (drone) { if (drone.item) item(drone.item, drone.x, drone.y); spr('drone', X(drone.x) - ART.drone[2] / 2, Y(drone.y) + drone.h / 2 - 3, Math.floor(clock * 20)); }
  if (level === 0 && T && asking) {
    const P = K.fk(q).map(([x, y]) => [X(x), Y(y)]);
    angleMark(P[0], 0, T.q[0], 19, `θ1 = ${vi(T.q[0], 0)}°`); angleMark(P[1], T.q[0], T.q[1], 17, `θ2 = ${vi(T.q[1], 0)}°`);
  }
  if (level && T && showT) {
    if (asking) text(`(${vi(T.x, 0)}; ${vi(T.y, 0)})`, X(T.x), Y(T.y) - ART[T.item][3] / 2 - 6);
    if (T.phi !== undefined && asking) {            // mũi tên chỉ hướng kẹp phải theo
      const a = T.phi * Math.PI / 180, r0 = 34, r1 = 17, c = Math.cos(a), s = -Math.sin(a), p = [X(T.x) - c * r1, Y(T.y) - s * r1], o = [X(T.x) - c * r0, Y(T.y) - s * r0];
      const lift = T.phi === -90 ? 15 : 0; p[1] -= lift; o[1] -= lift;
      ctx.fillStyle = '#a34a1b'; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - c * 6 + s * 4, p[1] - s * 6 - c * 4); ctx.lineTo(p[0] - c * 6 - s * 4, p[1] - s * 6 + c * 4); ctx.fill();
      ctx.strokeStyle = '#a34a1b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(p[0] - c * 5, p[1] - s * 5); ctx.stroke();
    }
  }
  if (mark) { const x = X(mark[0]), y = Y(mark[1]); ctx.strokeStyle = '#b3261e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
}

// ---------- Chuyển động ----------
const ease = u => u * u * (3 - 2 * u);
const STOP = Symbol('đổi màn');
function play(sec, f) {                             // f(u) với u từ 0 đến 1; đổi màn giữa chừng thì dừng
  const id = run, t = level === 3 ? sec * .7 : sec; let t0 = 0;
  return new Promise((res, rej) => {
    const step = now => {
      if (id !== run) return rej(STOP);
      if (!t0) t0 = now;
      const u = Math.min(1, (now - t0) / 1000 / t); clock = now / 1000; f(ease(u)); draw();
      if (u < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
const moveTo = (to, limit = 1) => {
  const from = [...q], far = Math.max(...to.map((v, i) => Math.abs(v - from[i])));
  return play(Math.max(.25, far * limit / 150), u => { q = K.lerp(from, to, u * limit); });
};
const wait = s => play(s, () => {});
async function flyIn(x, y, name) {
  const far = (W / 2 + 30) / SC, side = x < 0 ? -1 : 1; drone = { x: side * far, y: 40, h: ART[name][3], item: null };
  const cx = Math.max(-far, Math.min(far, x)), cy = Math.max(-14, Math.min(66, y));
  await play(1.1, u => { drone.x = side * far + (cx - side * far) * u; drone.y = 40 + (cy - 40) * u; });
}
async function flyOut() {
  const x = drone.x, y = drone.y, far = (W / 2 + 40) / SC * (x < 0 ? -1 : 1);
  await play(.9, u => { drone.x = x + (far - x) * u * u; drone.y = y + (46 - y) * u; }); drone = null;
}
async function drop() {
  const [x, y] = K.tip(q), low = (-UP + ART[held][3] / 2) / SC; loose = { item: held, x, y }; held = null; grip = 1;
  await play(.55, u => { loose.y = y + (low - y) * u * u; }); await wait(.5); loose = null;
}
async function handOver(x, y) {                     // drone tới (x, y); trả về true nếu hứng được đồ
  await flyIn(x, y, held); await wait(.2);
  const p = K.tip(q), ok = Math.hypot(p[0] - x, p[1] - y) <= K.TOL;
  if (ok) { drone.item = held; held = null; grip = 1; await wait(.25); await flyOut(); }
  else { await drop(); await flyOut(); }
  return ok;
}

// ---------- Lượt chơi ----------
const say = (title, body) => { const g = $('#goal'); g.replaceChildren(); if (title) { const b = document.createElement('b'); b.textContent = title; g.append(b); } g.append(body || ''); };
const inputs = () => Object.fromEntries(FIELD[level].map(([id]) => [id, $(`#f-${id}`).value]));

function given() {
  const T = task, len = `L1 = ${L[0]} cm, L2 = ${L[1]} cm${level === 2 ? `, L3 = ${L[2]} cm` : ''}`;
  $('#given').textContent = level === 0 ? `θ1 = ${vi(T.q[0], 0)}°, θ2 = ${vi(T.q[1], 0)}°; ${len}`
    : level === 3 ? `Biến có sẵn: x, y, t1, t2, L1, L2 (${len})` : `x = ${vi(T.x, 0)} cm, y = ${vi(T.y, 0)} cm${level === 2 ? `, hướng kẹp φ = ${vi(T.phi, 0)}°` : ''}; ${len}`;
}
function hud() {
  $('#h-k').textContent = done ? `Xong ${COUNT[level]}/${COUNT[level]} món` : `Món ${k + 1}/${COUNT[level]}`;
  $('#h-m').textContent = level === 3 ? `Đã chạy hỏng ${miss} lần` : `Sai ${miss} lần`;
}
function lock(on) {
  busy = on; $('#go').disabled = on || done; document.querySelectorAll('#fields input').forEach(i => { i.disabled = on || done; }); hud(); draw();
}
function next() {
  task = K.make(level, k); showT = level > 0; mark = null; given();
}
async function begin() {                            // đưa tay máy vào thế ban đầu của món đang làm
  if (level === 0) { held = task.item; grip = 0; await moveTo(task.q); }
}
function load(i) {
  run++; level = i; k = 0; miss = 0; peek = false; done = false; held = drone = loose = mark = null; grip = 1; q = [...K.HOME[i]];
  $('#result').hidden = true; $('#hint').hidden = true; $('#peek').hidden = false; $('#hint').innerHTML = HINT[i];
  $('#fields').replaceChildren(...FIELD[i].map(([id, name, unit]) => {
    const d = document.createElement('div'); d.className = 'field';
    d.innerHTML = `<label for="f-${id}">${name}</label><input id="f-${id}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"><output for="f-${id}"></output>`;
    const inp = d.children[1]; inp.dataset.unit = unit;
    if (i === 3) { inp.value = save.code[id] || ''; inp.addEventListener('input', () => { save.code[id] = inp.value; keep(); }); }
    else inp.addEventListener('input', () => preview(inp));
    return d;
  }));
  $('#go').textContent = GO[i]; $('#fig2').toggleAttribute('hidden', i === 2); $('#fig3').toggleAttribute('hidden', i !== 2);
  document.querySelector('#form').classList.toggle('code', i === 3); say('', GOAL[i]); tabs(); next(); lock(true); begin().then(() => lock(false)).catch(quiet);
}
const quiet = e => { if (e !== STOP) throw e; };
function preview(inp) {                             // hiện giá trị của biểu thức đang gõ
  const o = inp.nextElementSibling, v = inp.value.trim();
  if (!v || /^[-−]?\d+([.,]\d+)?$/.test(v)) { o.textContent = v ? inp.dataset.unit : ''; return; }
  try { o.textContent = `= ${vi(K.calc(v, K.LEN), 2)} ${inp.dataset.unit}`; } catch (_) { o.textContent = ''; }
}
function read() {                                   // đọc số ở màn 1 đến 3; lỗi thì báo và trả về null
  const out = [];
  for (const [id, name] of FIELD[level]) {
    try { out.push(K.calc($(`#f-${id}`).value, K.LEN)); }
    catch (e) { say(`Chưa đọc được ${name}`, e.message); $(`#f-${id}`).focus(); return null; }
  }
  return out;
}

async function pickUp(to) { await moveTo(to); await wait(.15); grip = 0; showT = false; held = task.item; await wait(.25); }
async function step1([x, y]) {
  const r = K.checkFK(task, x, y);
  if (!r.ok) mark = [x, y];
  await handOver(x, y);
  if (!r.ok) { mark = null; held = task.item; grip = 0; say('Drone hứng trượt', r.why); }
  return r.ok;
}
async function step2(raw) {
  if (K.HOME[level].some((v, i) => Math.abs(q[i] - v) > .01)) await moveTo(K.HOME[level]);
  const r = K.checkIK(level, task, raw); grip = 1;
  if (r.lim !== undefined) { say('Tay máy không quay được', r.why); return false; }
  if (r.way.hit) { await moveTo(r.q, r.way.u); mark = null; say('Tay máy dừng khẩn cấp', r.why); return false; }
  if (!r.ok) { await moveTo(r.q); grip = 0; await wait(.3); say('Gắp trượt', r.why); return false; }
  await pickUp(r.q); await moveTo(K.HOME[level]); await handOver(...K.tip(q)); return true;
}
async function program() {                          // màn 4: chạy công thức cho cả 5 món
  const f = inputs();
  for (const [id, name] of FIELD[3]) if (!f[id].trim()) { say(`Chưa có công thức ${name.replace(' =', '')}`, 'Điền đủ bốn ô rồi chạy.'); $(`#f-${id}`).focus(); return null; }
  for (k = 0; k < 5; k++) {
    if (k) next(); hud();
    const at = `Món ${k + 1} ở (${vi(task.x, 0)}; ${vi(task.y, 0)})`, r = K.runIK(f, task);
    if (r.bad) { say(`${at}: lỗi ở ô ${r.bad}`, r.why); return false; }
    const c = K.checkIK(3, task, r.q), got = `t1 = ${vi(r.q[0])}°, t2 = ${vi(r.q[1])}°. `; grip = 1;
    if (!c.ok) {
      if (c.lim === undefined) { await moveTo(c.q, c.way.hit ? c.way.u : 1); if (!c.way.hit) { grip = 0; await wait(.2); } }
      say(`${at}: gắp trượt`, got + c.why.replace(/θ/g, 't')); return false;
    }
    await pickUp(c.q);
    const T = K.make(0, k % 3), pose = T.q; await moveTo(pose);
    const p = K.runFK(f, pose); if (p.bad) { say(`Lỗi ở ô ${p.bad}`, p.why); return false; }
    const e = K.checkFK(T, p.x, p.y); if (!e.ok) mark = [p.x, p.y];
    await handOver(p.x, p.y);
    if (!e.ok) { mark = null; say('Drone hứng trượt', `Với t1 = ${vi(pose[0], 0)}, t2 = ${vi(pose[1], 0)}, công thức cho x = ${vi(p.x)}, y = ${vi(p.y)}. ${e.why.replace(/θ/g, 't').replace('Bạn dùng', 'Công thức dùng')}`); return false; }
    await moveTo(K.HOME[3]);
  }
  return true;
}
async function go() {
  if (busy || done) return;
  if (level === 3) {
    k = 0; held = loose = drone = null; next(); say('', GOAL[3]); lock(true);
    if (K.HOME[3].some((v, i) => Math.abs(q[i] - v) > .01)) { grip = 1; await moveTo(K.HOME[3]); }
    const ok = await program(); k = Math.min(k, 4);
    if (ok) return win(); if (ok === false) miss++; held = null; return lock(false);
  }
  const v = read(); if (!v) return;
  say('', GOAL[level]); lock(true);
  const ok = await (level === 0 ? step1(v) : step2(v));
  if (!ok) { miss++; return lock(false); }
  k++; if (k >= COUNT[level]) { k = COUNT[level] - 1; return win(); }
  document.querySelectorAll('#fields input').forEach(i => { i.value = ''; preview(i); });
  next(); say('Đúng rồi', level === 1 && k === 2 ? 'Món cuối có biển chắn: chỉ một trong hai nghiệm đi lọt.' : `Còn ${COUNT[level] - k} món.`);
  await begin(); lock(false); $('#fields input').focus({ preventScroll: true });
}

// ---------- Kết quả ----------
function win() {
  done = true; task = level ? task : null; showT = false; lock(false);
  const n = Math.max(1, (miss === 0 ? 3 : miss <= 2 ? 2 : 1) - (peek ? 1 : 0)), box = $('#result');
  save.stars[level] = Math.max(save.stars[level] || 0, n); save.open = Math.max(save.open, Math.min(3, level + 1)); keep(); tabs();
  const h = document.createElement('h2'), p = document.createElement('p'), b = document.createElement('button');
  h.textContent = `Qua màn ${level + 1}: ${'★'.repeat(n)}${'☆'.repeat(3 - n)}`; p.textContent = WIN[level] + (n < 3 ? ' Được 3 sao khi không sai lần nào và không xem công thức.' : '');
  b.type = 'button'; b.className = 'next'; b.textContent = level < 3 ? `Sang màn ${level + 2}` : 'Chơi lại với số khác'; const to = level < 3 ? level + 1 : 3; b.onclick = () => load(to);
  box.replaceChildren(h, p, b); box.hidden = false; say('', GOAL[level]); b.focus({ preventScroll: true });
}
function tabs() {
  document.querySelectorAll('[data-level]').forEach(b => {
    const i = +b.dataset.level, s = save.stars[i] || 0;
    b.disabled = i > save.open; b.setAttribute('aria-pressed', i === level); b.textContent = `${i + 1}. ${NAME[i]}${s ? ' ' + '★'.repeat(s) : ''}`; b.title = i > save.open ? `Qua màn ${i} để mở` : '';
  });
}
document.querySelectorAll('[data-level]').forEach(b => { b.onclick = () => load(+b.dataset.level); });
$('#form').addEventListener('submit', e => { e.preventDefault(); go().catch(quiet); });
$('#peek').onclick = () => { peek = true; $('#hint').hidden = false; $('#peek').hidden = true; };
addEventListener('resize', resize);
load(level); resize();
if (document.fonts) document.fonts.ready.then(draw);
})();
