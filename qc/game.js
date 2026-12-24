/* Giao diện game Máy soi phế phẩm: gán nhãn, đồ thị đặc trưng, băng tải chạy lô mới, chấm sao. Dữ liệu và mô hình ở model.js. */
(() => {
const Q = window.QC, D = window.QCDraw, { LEVELS } = Q, N = LEVELS.length, B = D.BELT;
const $ = s => document.querySelector(s), W = 288, H = 168, S = 3, SPEED = 135, GAP = 62, DROP = .45;
const KEY = 'rct-qc'; let save = { open: 0, stars: [], labels: {}, cfg: {} };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* trình duyệt chặn lưu thì chơi không lưu */ }
if (save.stars[4]) save.open = Math.max(save.open, 5);         // đã qua màn 5 từ trước khi có màn 6
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) { /* như trên */ } };
const num = (x, d) => x.toFixed(d).replace('.', ',');

let level = Math.min(save.open, N - 1), samples, labels, cfg, prob = null, sel = -1, run = null, fails = 0, peek = false, t0 = 0, raf = 0;
const rooms = LEVELS.map((_, i) => { const im = new Image(); im.onload = () => { if (i === level) scene(); }; im.src = `bg${i}.png?v=2`; return im; });
const ctx = $('#view').getContext('2d'), buf = document.createElement('canvas'); buf.width = W; buf.height = H; const bx = buf.getContext('2d');
$('#view').width = W * S; $('#view').height = H * S;

// ---------- Ảnh một sản phẩm ----------
function thumb(q, marks) {
  const c = document.createElement('canvas'); c.width = D.TW; c.height = D.TH; const x = c.getContext('2d'), px = x.createImageData(D.TW, D.TH);
  const kind = LEVELS[level].part; D.shadow(px.data, D.TW, D.TH, D.TW / 2, D.TH / 2); D.part(px.data, D.TW, D.TH, D.TW / 2, D.TH / 2, kind, q.look, marks); x.putImageData(px, 0, 0); return c;
}

// ---------- Cảnh băng tải ----------
function scene() {
  const bg = rooms[level]; if (!bg.complete || !bg.naturalWidth) return;
  const t = run ? run.t : 0, px = bx.createImageData(W, H), d = px.data, kind = LEVELS[level].part;
  D.belt(d, W, H, t * SPEED);
  let flash = false, ext = 0; const falling = [];
  const put = (x, y, q) => { D.shadow(d, W, H, x, y); D.part(d, W, H, x, y, kind, q.look); };
  if (!run) [samples[0], samples[1], samples[2]].forEach((q, i) => put(40 + i * GAP + (i ? 24 : 0), 104, q));
  else run.res.rows.forEach((q, i) => {
    const x = -24 - i * GAP + t * SPEED; if (x < -24 || x > B.end + 20) { if (x > B.end + 20 && q.out) falling.push([q, 9]); return; }
    if (Math.abs(x - B.cam) < 9) flash = true;
    if (q.out && x >= B.arm) {
      const u = (x - B.arm) / SPEED / DROP; if (u < 1) ext = Math.max(ext, Math.sin(Math.PI * u));
      if (u < 1.2) falling.push([q, u]); return;
    }
    put(Math.round(x), 104, q);
  });
  D.crate(d, W, H); D.bin(d, W, H);
  for (const [q, u] of falling) if (u < 1.2) put(B.arm, 104 + Math.round(Math.min(1, u) * 46), q);
  D.camera(d, W, H, flash); D.arm(d, W, H, ext);
  bx.putImageData(px, 0, 0);
  ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(bg, 0, 0);
  ctx.fillStyle = flash ? 'rgba(255,232,120,.45)' : 'rgba(255,244,196,.22)';
  ctx.beginPath(); ctx.moveTo(B.cam - 4, 66); ctx.lineTo(B.cam + 5, 66); ctx.lineTo(B.cam + 22, B.y1 - 5); ctx.lineTo(B.cam - 21, B.y1 - 5); ctx.fill();
  ctx.drawImage(buf, 0, 0);
  if (level === 4 && run) {                              // nắng chiều rọi xiên qua cửa sổ
    ctx.fillStyle = 'rgba(255,184,72,.24)';
    for (const x of [30, 128, 214]) { ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x + 34, 30); ctx.lineTo(x - 22, H); ctx.lineTo(x - 74, H); ctx.fill(); }
  }
}

function hud(items) { $('#hud').replaceChildren(...items.map(a => { const s = document.createElement('span'); s.textContent = a; return s; })); }
function idleHud() { const y = labels.filter(l => l === 1).length, n = labels.filter(l => l === 2).length; hud([`Mẫu đạt: ${y}`, `Mẫu phế phẩm: ${n}`]); }
function runHud() {
  let seen = 0, miss = 0, wrong = 0;
  run.res.rows.forEach((q, i) => { if (-24 - i * GAP + run.t * SPEED < B.arm) return; seen++; if (q.bad && !q.out) miss++; if (!q.bad && q.out) wrong++; });
  hud([`Đã soi ${seen}/${run.res.rows.length}`, `Lọt: ${miss}`, `Loại nhầm: ${wrong}`]);
}
const lasts = () => (B.end + 44 + (run.res.rows.length - 1) * GAP) / SPEED;
function tick(now) {
  if (!run) return;
  run.t += Math.min(.06, (now - t0) / 1000); t0 = now;
  if (run.t >= lasts()) return finish();
  scene(); runHud(); raf = requestAnimationFrame(tick);
}
function stop() { cancelAnimationFrame(raf); run = null; $('#skip').hidden = true; }

// ---------- Đồ thị ----------
const plot = $('#plot'), pc = plot.getContext('2d'), P = { l: 54, r: 470, t: 8, b: 274 };
let dots = [];
function axis(f) {
  const v = samples.map(q => q.x[f]), lo = Math.min(...v), hi = Math.max(...v), m = (hi - lo || 1) * .1;
  return [lo - m, hi + m];
}
function chart() {
  const L = LEVELS[level]; pc.clearRect(0, 0, 480, 320); dots = [];
  pc.fillStyle = '#fff'; pc.fillRect(P.l, P.t, P.r - P.l, P.b - P.t);
  pc.font = `600 ${Math.round(Math.min(20, Math.max(15, 5800 / (plot.clientWidth || 480))))}px "Be Vietnam Pro",sans-serif`; pc.fillStyle = '#5e5d66'; pc.textBaseline = 'middle';
  if (cfg.x < 0) { pc.textAlign = 'center'; pc.fillText('Chọn đặc trưng cho trục ngang', (P.l + P.r) / 2, (P.t + P.b) / 2); frame(); return; }
  const ax = axis(cfg.x), ay = cfg.y >= 0 ? axis(cfg.y) : null;
  const X = v => P.l + (v - ax[0]) / (ax[1] - ax[0]) * (P.r - P.l), Y = v => P.b - (v - ay[0]) / (ay[1] - ay[0]) * (P.b - P.t);
  if (prob) {
    const nx = 52, ny = ay ? 34 : 1, cw = (P.r - P.l) / nx, ch = (P.b - P.t) / ny, th = Q.STRICT[cfg.s - 1], probe = samples[0].x.slice();
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      probe[cfg.x] = ax[0] + (i + .5) / nx * (ax[1] - ax[0]); if (ay) probe[cfg.y] = ay[1] - (j + .5) / ny * (ay[1] - ay[0]);
      pc.fillStyle = prob(probe) >= th ? '#f8d5b5' : '#dff1e4'; pc.fillRect(P.l + i * cw, P.t + j * ch, cw + 1, ch + 1);
    }
  }
  frame();
  pc.fillStyle = '#5e5d66'; pc.textBaseline = 'top';
  const tag = f => L.features[f].name + (L.features[f].unit ? ` (${L.features[f].unit})` : '');
  for (const [k, a] of [[0, 'left'], [.5, 'center'], [1, 'right']]) { pc.textAlign = a; pc.fillText(num(ax[0] + k * (ax[1] - ax[0]), L.features[cfg.x].dec), P.l + k * (P.r - P.l), P.b + 4); }
  pc.textAlign = 'center'; pc.fillText(tag(cfg.x), (P.l + P.r) / 2, P.b + 24);
  if (ay) {
    pc.textAlign = 'right';
    for (const [k, base] of [[0, 'bottom'], [1, 'top']]) { pc.textBaseline = base; pc.fillText(num(ay[0] + k * (ay[1] - ay[0]), L.features[cfg.y].dec), P.l - 4, P.b - k * (P.b - P.t)); }
    pc.save(); pc.translate(12, (P.t + P.b) / 2); pc.rotate(-Math.PI / 2); pc.textAlign = 'center'; pc.textBaseline = 'middle'; pc.fillText(tag(cfg.y), 0, 0); pc.restore();
  }
  samples.forEach((q, i) => {
    const x = X(q.x[cfg.x]), y = ay ? Y(q.x[cfg.y]) : P.t + 30 + ((i * 7) % 24) * (P.b - P.t - 60) / 23, l = labels[i];
    dots.push([x, y, i]);
    pc.lineWidth = 2; pc.strokeStyle = l ? '#2b2b35' : '#6b6a72'; pc.fillStyle = l === 1 ? '#2f8f63' : l === 2 ? '#d4611f' : '#fff';
    pc.beginPath(); if (l === 2) pc.rect(x - 6, y - 6, 12, 12); else pc.arc(x, y, 6.5, 0, 7); pc.fill(); pc.stroke();
    if (i === sel) { pc.lineWidth = 3; pc.beginPath(); pc.arc(x, y, 12, 0, 7); pc.stroke(); }
  });
}
function frame() { pc.lineWidth = 2; pc.strokeStyle = '#a9dbc0'; pc.strokeRect(P.l, P.t, P.r - P.l, P.b - P.t); }

function readout() {
  if (sel < 0) return void ($('#read').textContent = 'Bấm vào một chấm để xem số đo.');
  $('#read').textContent = `Mẫu ${sel + 1}: ` + LEVELS[level].features.map((f, i) => `${f.name.toLowerCase()} ${num(samples[sel].x[i], f.dec)}${f.unit ? (f.unit === '%' ? '%' : ' ' + f.unit) : ''}`).join('; ') + '.';
}
function pick(i) {
  sel = i; [...$('#grid').children].forEach((b, k) => b.setAttribute('aria-current', k === i)); readout(); chart();
}

// ---------- Huấn luyện lại sau mỗi thay đổi ----------
function update() {
  if (run) { const live = !run.done; stop(); if (live) say('', 'Đã dừng lô đang chạy', 'Bạn vừa đổi nhãn hoặc mô hình, hãy chạy lại.'); }
  const data = samples.map((q, i) => ({ x: q.x, bad: labels[i] === 2, l: labels[i] })).filter(q => q.l);
  prob = cfg.x >= 0 ? Q.train(cfg, data) : null;
  const yes = data.filter(q => !q.bad).length, no = data.length - yes;
  if (yes < 4 || no < 4) $('#score').textContent = `Cần gán ít nhất 4 mẫu đạt và 4 phế phẩm (đang có ${yes} và ${no}).`;
  else if (!prob) $('#score').textContent = 'Chọn đặc trưng để huấn luyện.';
  else $('#score').textContent = `Đúng trên mẫu đã gán: ${data.filter(q => (prob(q.x) >= Q.STRICT[cfg.s - 1]) === q.bad).length}/${data.length}.`;
  $('#k').disabled = cfg.type !== 'knn'; $('#sout').textContent = `${cfg.s} trên 5`;
  save.labels[level] = labels; save.cfg[level] = cfg; keep(); chart(); scene(); idleHud();
}

// ---------- Ảnh mẫu ----------
const NAMES = ['chưa gán', 'đạt', 'phế'], SHORT = ['?', 'đạt', 'phế'];
function card(b, i) {
  b.dataset.l = labels[i]; b.lastChild.textContent = SHORT[labels[i]];
  b.setAttribute('aria-label', `Mẫu ${i + 1}: ${NAMES[labels[i]]}`);
}
function gallery() {
  $('#grid').replaceChildren(...samples.map((q, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.append(thumb(q, level === 2), document.createElement('span')); card(b, i);
    b.onclick = () => { labels[i] = (labels[i] + 1) % 3; card(b, i); pick(i); update(); };
    return b;
  }));
}

// ---------- Lượt chơi ----------
const say = (kind, title, body = '') => { const v = $('#say'), b = document.createElement('b'); v.className = `say box ${kind}`; b.textContent = title; v.replaceChildren(b, body); };
function upload() {
  if (!prob) { say('no', 'Máy chưa học được', 'Gán ít nhất 4 mẫu đạt, 4 phế phẩm và chọn đặc trưng cho trục ngang.'); return; }
  stop(); run = { res: Q.judge(level, prob, cfg.s), t: 0 };
  say('', 'Đang soi lô mới', `${run.res.rows.length} ${LEVELS[level].thing} máy chưa từng thấy.`);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
  $('#skip').hidden = false; t0 = performance.now(); raf = requestAnimationFrame(tick);
  if (innerWidth <= 900) $('#view').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function finish() {
  cancelAnimationFrame(raf); $('#skip').hidden = true; run.t = lasts(); run.done = true; scene();
  const { rows, miss, wrong, ok } = run.res, L = LEVELS[level];
  hud([`Đã soi ${rows.length}/${rows.length}`, `Lọt: ${miss}`, `Loại nhầm: ${wrong}`]);
  if (ok) {
    const n = Math.max(1, (fails <= 1 ? 3 : fails <= 3 ? 2 : 1) - (peek ? 1 : 0));
    save.stars[level] = Math.max(save.stars[level] || 0, n); save.open = Math.max(save.open, Math.min(N - 1, level + 1)); keep(); tabs();
    say('yes', `Qua màn ${level + 1}: ${'★'.repeat(n)}${'☆'.repeat(3 - n)}`, `Lọt ${miss} phế phẩm, loại nhầm ${wrong}. ${L.win}`);
    if (level < N - 1) { const b = document.createElement('button'), to = level + 1; b.type = 'button'; b.className = 'go'; b.textContent = `Sang màn ${to + 1}`; b.onclick = () => load(to); $('#say').append(b); }
    return;
  }
  fails++;
  const odd = samples.filter((q, i) => labels[i] && (labels[i] === 2) !== q.bad).length;
  say('no', `Chưa đạt: lọt ${miss} phế phẩm, loại nhầm ${wrong}`, odd ? `Có ${odd} ảnh mẫu mang nhãn trái quy cách.` : 'Nhãn đều đúng, hãy xem lại đặc trưng, mô hình hoặc độ khắt khe.');
  const strip = document.createElement('div'); strip.className = 'miss';
  for (const q of rows.filter(q => q.bad !== q.out).slice(0, 8)) {
    const f = document.createElement('figure'), c = document.createElement('figcaption'); c.textContent = q.bad ? 'lọt' : 'nhầm'; f.append(thumb(q, level === 2), c); strip.append(f);
  }
  $('#say').append(strip);
}

function tabs() {
  document.querySelectorAll('[data-level]').forEach((b, i) => { const s = save.stars[i] || 0; b.disabled = i > save.open; b.setAttribute('aria-pressed', i === level); b.textContent = `${i + 1}${s ? ' ' + '★'.repeat(s) : ''}`; b.title = LEVELS[i].name; b.setAttribute('aria-label', `Màn ${i + 1}: ${LEVELS[i].name}`); });
  $('#name').textContent = `Màn ${level + 1}: ${LEVELS[level].name}`;
}
function load(i) {
  stop(); level = i; fails = 0; peek = false; sel = -1;
  const L = LEVELS[i]; samples = Q.parts(i, false);
  labels = save.labels[i]?.length === samples.length ? save.labels[i].slice() : L.given ? L.given(samples) : samples.map(() => 0);
  cfg = { x: -1, y: -1, type: 'line', k: 3, s: 3, ...save.cfg[i] };
  for (const [id, none] of [['#fx', 'chọn đặc trưng'], ['#fy', 'không dùng']]) $(id).replaceChildren(new Option(none, -1), ...L.features.map((f, k) => new Option(f.name, k)));
  $('#fx').value = cfg.x; $('#fy').value = cfg.y; $('#type').value = cfg.type; $('#k').value = cfg.k; $('#s').value = cfg.s;
  $('#spec').textContent = L.spec; $('#limit').textContent = `Qua màn khi lô 40 ${L.thing} lọt không quá ${L.miss} phế phẩm và loại nhầm không quá ${L.wrong}.`;
  $('#hint').textContent = L.hint; $('#hint').hidden = true; $('#peek').hidden = false;
  tabs(); gallery(); readout(); say('', ...(L.given ? ['Ảnh mẫu đã có nhãn sẵn', 'Soi lại nhãn, chọn đặc trưng, rồi cho chạy lô mới.'] : ['Máy chưa biết gì về phế phẩm', 'Gán nhãn ảnh mẫu, chọn đặc trưng, rồi cho chạy lô mới.'])); update();
}

$('#levels').replaceChildren(...LEVELS.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.level = i; b.onclick = () => load(i); return b; }));
for (const [id, key] of [['#fx', 'x'], ['#fy', 'y'], ['#k', 'k']]) $(id).onchange = e => { cfg[key] = +e.target.value; update(); };
$('#type').onchange = e => { cfg.type = e.target.value; update(); };
$('#s').oninput = e => { cfg.s = +e.target.value; update(); };
$('#go').onclick = upload; $('#skip').onclick = () => { if (run) finish(); };
$('#peek').onclick = () => { peek = true; $('#hint').hidden = false; $('#peek').hidden = true; };
$('#reset').onclick = () => { labels = labels.map(() => 0); [...$('#grid').children].forEach(card); update(); };
plot.addEventListener('click', e => {
  const r = plot.getBoundingClientRect(), x = (e.clientX - r.left) * 480 / r.width, y = (e.clientY - r.top) * 320 / r.height;
  const near = dots.map(d => [Math.hypot(d[0] - x, d[1] - y), d[2]]).sort((a, b) => a[0] - b[0])[0];
  if (near && near[0] < 22) pick(near[1]);
});
document.fonts?.ready.then(() => chart());
load(level);
})();
