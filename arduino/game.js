/* Giao diện game Arduino: ô sửa code, phát lại kết quả mô phỏng, chấm sao. Mô phỏng và cách chấm nằm ở world.js. */
(() => {
const LAB = window.ArduinoLab, CAR = window.ArduinoCar, VM = window.ArduinoVM, ART = window.ARDUINO_ART, { LEVELS, W, H, FRAME } = LAB;
const $ = s => document.querySelector(s), S = 3, N = LEVELS.length;
const KEY = 'rct-code'; let save = { open: 0, stars: [], code: {} };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* trình duyệt chặn lưu thì chơi không lưu */ }
if (save.stars[5]) save.open = Math.max(save.open, 6);         // đã qua màn 6 từ trước khi có màn 7
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) { /* như trên */ } };

let level = Math.min(save.open, N - 1), run = null, t = 0, last = 0, paused = false, told = true, miss = 0, peek = false, bad = 0;
const img = src => { const i = new Image(); i.onload = () => draw(); i.src = src; return i; };
const rooms = LEVELS.map((_, i) => img(`bg${i}.png?v=2`)), sheet = img('sprites.png?v=2');
const ctx = $('#view').getContext('2d'), mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); }, lx = mk(), dx = mk();
$('#view').width = W * S; $('#view').height = H * S;
const spr = (n, x, y, f = 0) => { const [a, b, w, h, k] = ART[n]; ctx.drawImage(sheet, a + (f % k) * w, b, w, h, Math.round(x), Math.round(y), w, h); };

// ---------- Vẽ cảnh ----------
function pose() {                                    // nội suy giữa hai khung hình đã ghi
  const F = run.frames, u = Math.max(0, Math.min(F.length - 1, t / FRAME)), i = Math.floor(u), a = F[i], b = F[Math.min(i + 1, F.length - 1)], k = u - i;
  if (!a.car || Math.abs(a.car.a - b.car.a) > 2) return a;
  const car = { ...a.car }; for (const q of ['x', 'y', 'a', 'wl', 'wr']) car[q] += (b.car[q] - a.car[q]) * k; return { ...a, car };
}
function wire(pts, color) { for (const [c, w] of [['#3a3a50', 2.4], [color, 1.1]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.stroke(); } }
function arrows(c) {                                 // mũi tên chỉ chiều quay từng bánh
  for (const [v, w] of [[-18, c.l], [18, c.r]]) {
    if (Math.abs(w) < 4) continue; const [x, y] = LAB.at(c, 0, v), n = Math.sign(w) * (4 + Math.abs(w) / 14);
    ctx.save(); ctx.translate(x, y); ctx.rotate(c.a); ctx.strokeStyle = ctx.fillStyle = w > 0 ? '#24573f' : '#b3261e'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-n, 0); ctx.lineTo(n * .5, 0); ctx.stroke(); const s = Math.sign(w); ctx.beginPath(); ctx.moveTo(n + s, 0); ctx.lineTo(n * .4, -3); ctx.lineTo(n * .4, 3); ctx.fill(); ctx.restore();
  }
}
function draw() {
  if (!run || !run.frames.length || ![rooms[level], sheet].every(i => i.complete && i.naturalWidth)) return;
  const f = pose(), px = lx.createImageData(W, H), d = px.data, lamp = level === 0 ? [214, 92] : [184, 90];
  ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(rooms[level], 0, 0);
  if (level === 0) {
    ctx.globalAlpha = f.dark; spr('dem', 126, 31 - ART.dem[3]); ctx.globalAlpha = (1 - f.dark) * .4; ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.moveTo(130, 34); ctx.lineTo(158, 34); ctx.lineTo(178, 84); ctx.lineTo(118, 84); ctx.fill(); ctx.globalAlpha = 1;
    spr('ban', 125, 92); wire([[150, 108], [186, 112], [214, 116]], '#e9803d'); wire([[144, 104], [144, 42]], '#a9dbc0'); spr('den', 207, 84);
    CAR.board(d, W, H, 144, 108, f.led > .5); CAR.ldr(d, W, H, 144, 38);
  } else if (level === 1) {
    wire([[104, 118], [142, 122]], '#a9dbc0'); wire([[104, 114], [184, 112]], '#e9803d'); spr('thung', 90, 112); spr('denkho', 177, 82); CAR.board(d, W, H, 98, 114, f.led > .5); CAR.eye(d, W, H, 144, 122, f.see);
    ctx.fillStyle = f.see ? 'rgba(179,38,30,.75)' : 'rgba(179,38,30,.35)'; ctx.fillRect(143, 129, 2, f.see ? 10 : 50);
  }
  if (level === 3) spr('meo', run.st.cat - 2, 118, Math.floor(t / 160));
  if (f.car) CAR.car(d, W, H, f.car, { eyes: level === 3 ? 'sonar' : level > 3 ? 'line' : undefined, see: f.see, led: level === 5 ? f.led : undefined });
  lx.putImageData(px, 0, 0); ctx.drawImage(lx.canvas, 0, 0);
  if (f.car && level > 1) arrows(f.car);
  if (f.dark > .01) {                                // màn tối, đèn sáng thì khoét ba vòng
    dx.globalCompositeOperation = 'source-over'; dx.clearRect(0, 0, W, H); dx.fillStyle = `rgba(28,32,70,${.62 * Math.min(1, f.dark * 1.3)})`; dx.fillRect(0, 0, W, H); dx.globalCompositeOperation = 'destination-out';
    if (f.led > 0) for (const r of [96, 70, 44]) { dx.fillStyle = `rgba(0,0,0,${.5 * f.led})`; dx.beginPath(); dx.ellipse(lamp[0], lamp[1] + 14, r, r * .72, 0, 0, 7); dx.fill(); }
    ctx.drawImage(dx.canvas, 0, 0);
  }
  if (level < 2 && f.led > 0) { ctx.fillStyle = `rgba(255,232,120,${.55 * f.led})`; ctx.beginPath(); ctx.ellipse(lamp[0], lamp[1], 9, 7, 0, 0, 7); ctx.fill(); }
  if (level === 5 && f.led) { const [x, y] = LAB.at(f.car, 8.6, 0); ctx.fillStyle = 'rgba(255,232,120,.45)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); }
  const out = run.out.filter(o => o[0] <= t), text = out.slice(-6).map(o => o[1]).join('').trim().split('\n').pop();
  $('#hud').replaceChildren(...[...f.hud, ...(text ? [['Serial', text.slice(0, 24)]] : [])].map(([a, b]) => { const s = document.createElement('span'); s.textContent = `${a}: ${b}`; return s; }));
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(60, now - last); last = now; if (!run || !run.frames.length || paused) return;
  const end = run.frames.length * FRAME; t += dt * (LEVELS[level].rate || (level === 5 ? 1.5 : 1));
  if (t >= end && !told) finish(); if (t >= end + 1600) { if (matchMedia('(prefers-reduced-motion: reduce)').matches || run.ok) pause(true); else t = 0; }
  draw();
}
const pause = on => { paused = on; $('#play').textContent = on ? 'Xem lại' : 'Dừng hình'; };

// ---------- Ô sửa code ----------
const ed = $('#code'), esc = s => s.replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;');
const TOKEN = /(\/\/.*|\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|\b(\d[\w.]*)\b|\b(void|int|long|float|double|bool|boolean|byte|char|unsigned|const|static|if|else|for|while|do|switch|case|break|continue|return|default)\b|\b(HIGH|LOW|OUTPUT|INPUT|INPUT_PULLUP|true|false|A[0-5])\b|(#\w+)|\b([A-Za-z_]\w*)(?=\s*\()/g;
function paint() {
  const src = ed.value; let out = '', at = 0;
  for (const m of src.matchAll(TOKEN)) { const k = [1, 2, 3, 4, 5, 6, 7].find(i => m[i] !== undefined); out += esc(src.slice(at, m.index)) + `<i class="t${k}">${esc(m[0])}</i>`; at = m.index + m[0].length; }
  $('#ink').innerHTML = out + esc(src.slice(at)) + '\n';
  $('#nums').innerHTML = src.split('\n').map((_, i) => i + 1 === bad ? `<b>${i + 1}</b>` : i + 1).join('\n'); scroll();
}
function scroll() { $('#ink').style.transform = `translate(${-ed.scrollLeft}px,${-ed.scrollTop}px)`; $('#nums').style.transform = `translateY(${-ed.scrollTop}px)`; }
ed.addEventListener('scroll', scroll);
ed.addEventListener('input', () => { bad = 0; save.code[level] = ed.value; keep(); paint(); });
ed.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); upload(); }
  else if (e.key === 'Enter') { const line = ed.value.slice(0, ed.selectionStart).split('\n').pop(); e.preventDefault(); document.execCommand('insertText', false, '\n' + line.match(/^ */)[0] + (/\{\s*$/.test(line) ? '  ' : '')); }
});

// ---------- Lượt chơi ----------
const say = (kind, title, body = '') => { const v = $('#say'), b = document.createElement('b'); v.className = `say ${kind}`; b.textContent = title; v.replaceChildren(b, body); };
const start = r => { run = r; t = 0; pause(false); draw(); };
function upload() {
  const r = LAB.simulate(level, ed.value); bad = r.line || 0; paint();
  if (r.compile) { miss++; const h = parseFloat(getComputedStyle(ed).lineHeight); ed.scrollTop = Math.max(0, (r.line - 4) * h); return say('no', ...r.why); }
  told = false; say('', 'Đang chạy code của bạn'); start(r);
  if (innerWidth <= 900) $('#view').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function finish() {
  told = true; if (!run.ok) { miss++; return say('no', ...run.why); }
  const n = Math.max(1, (miss <= 1 ? 3 : miss <= 3 ? 2 : 1) - (peek ? 1 : 0)), L = LEVELS[level];
  save.stars[level] = Math.max(save.stars[level] || 0, n); save.open = Math.max(save.open, Math.min(N - 1, level + 1)); keep(); tabs();
  say('yes', `Qua màn ${level + 1}: ${'★'.repeat(n)}${'☆'.repeat(3 - n)}`, L.win);
  if (level < N - 1) { const b = document.createElement('button'), to = level + 1; b.type = 'button'; b.className = 'go'; b.textContent = `Sang màn ${to + 1}`; b.onclick = () => load(to); $('#say').append(b); }
}
function load(i) {
  level = i; miss = 0; peek = false; bad = 0; told = true; const L = LEVELS[i], pins = [];
  ed.value = save.code[i] ?? L.code; ed.scrollTop = 0; paint(); tabs();
  $('#goal').textContent = L.goal; $('#hint').textContent = L.hint; $('#hint').hidden = true; $('#peek').hidden = false;
  for (const [name, p] of L.pins) if (name) pins.push([name, LAB.pinName(p)]); else pins[pins.length - 1][1] += `, ${LAB.pinName(p)}`;
  $('#pins').replaceChildren(...pins.flatMap(([a, b]) => { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; return [x, y]; }));
  const r = LAB.simulate(i, L.code); say('', `Code gốc: ${r.why[0].charAt(0).toLowerCase()}${r.why[0].slice(1)}`, 'Sửa code rồi bấm Nạp code.'); start(r);
}
function tabs() {
  document.querySelectorAll('[data-level]').forEach((b, i) => { const s = save.stars[i] || 0; b.disabled = i > save.open; b.setAttribute('aria-pressed', i === level); b.textContent = `${i + 1}${s ? ' ' + '★'.repeat(s) : ''}`; b.title = LEVELS[i].name; b.setAttribute('aria-label', `Màn ${i + 1}: ${LEVELS[i].name}`); });
  $('#name').textContent = `Màn ${level + 1}: ${LEVELS[level].name}`;
}
$('#levels').replaceChildren(...LEVELS.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.level = i; b.onclick = () => load(i); return b; }));
$('#go').onclick = upload; $('#play').onclick = () => { if (paused) t = 0; pause(!paused); };
$('#peek').onclick = () => { peek = true; $('#hint').hidden = false; $('#peek').hidden = true; };
$('#reset').onclick = () => { ed.focus(); ed.select(); document.execCommand('insertText', false, LEVELS[level].code); ed.scrollTop = 0; };
load(level); requestAnimationFrame(frame);
})();
