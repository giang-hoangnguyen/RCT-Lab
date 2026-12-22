/* Phòng lab RCT. Đồ họa LimeZu; phòng và đồ đạc dựng sẵn bằng build_room.py (room.png, room-data.js).
   File này lo lịch hoạt động, đi lại và phần chuyển động.
   Lịch theo ca 40 phút, seed = ngày + số ca; nhân vật đi bằng BFS trên lưới 8 px. */
(async () => {
const CFG = await fetch('config.json?v=8').then(r => r.json());
const ROOM = window.ROOM;
const atlas = new Image(); atlas.src = 'room.png?v=15'; await atlas.decode();

/* ---------- Seed và bốc theo trọng số ---------- */
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (w, r) => { const e = Object.entries(w).filter(([, v]) => v > 0); if (!e.length) return Object.keys(w)[0];
  let x = r() * e.reduce((a, [, v]) => a + v, 0); for (const [k, v] of e) if ((x -= v) < 0) return k; return e[e.length - 1][0]; };

/* ---------- Giờ Việt Nam, ngày lab bắt đầu lúc dayStart ---------- */
const DAY = 86400000;
const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const START = toMin(CFG.dayStart);
function vnNowMs() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: CFG.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
}
const labKey = ms => new Date(ms - START * 60000).toISOString().slice(0, 10);
const labMin = ms => (((ms - START * 60000) % DAY) + DAY) % DAY / 60000;

/* ---------- Ai có mặt trong mỗi ca ---------- */
const BLOCK = CFG.blockMinutes || 40;
const STUDENTS = CFG.people.filter(p => p.role !== 'PI');
const cache = new Map();
function rosterFor(day, b) {
  const k = day + '|' + b;
  if (cache.has(k)) return cache.get(k);
  const r = rng(hash(k)), list = [];
  if (CFG.people.some(p => p.role === 'PI') && r() * 100 < CFG.piRate) list.push(CFG.people.find(p => p.role === 'PI'));
  const n = Math.min(STUDENTS.length, +pick(CFG.studentsPresent, r));   // luôn ít nhất 1 sinh viên
  const pool = [...STUDENTS];
  for (let i = 0; i < n; i++) list.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const plan = list.map(p => {
    const act = pick(CFG.roles[p.role], r), vs = CFG.actions[act].variants;
    return { p, act, variant: +pick(Object.fromEntries(vs.map((v, i) => [i, v.w ?? 1])), r) };
  });
  cache.set(k, plan);
  return plan;
}
const blockOf = m => Math.floor(m / BLOCK);

/* ---------- Mặt bằng: lấy từ room-data.js ---------- */
const { w: W, h: H, cell: CELL, spots: SPOTS } = ROOM;
const walkable = (c, r) => ROOM.grid[r]?.[c] === '.';
const tileOf = (x, y) => [Math.floor(x / CELL), Math.floor((y - 1) / CELL)];
// ô đi được gần nhất, dùng khi ghế nằm trong chỗ bị chắn
function free(c, r) {
  for (let d = 0; d < 8; d++) for (let dc = -d; dc <= d; dc++) for (const dr of [d - Math.abs(dc), Math.abs(dc) - d]) if (walkable(c + dc, r + dr)) return [c + dc, r + dr];
  return [c, r];
}

function bfs(sc, sr, tc, tr) {
  [sc, sr] = free(sc, sr); [tc, tr] = free(tc, tr);
  const key = (c, r) => c + ',' + r, prev = new Map([[key(sc, sr), null]]), q = [[sc, sr]];
  for (let i = 0; i < q.length; i++) {
    const [c, r] = q[i];
    if (c === tc && r === tr) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr, k = key(nc, nr);
      if (!prev.has(k) && walkable(nc, nr)) { prev.set(k, [c, r]); q.push([nc, nr]); }
    }
  }
  const out = []; let cur = prev.has(key(tc, tr)) ? [tc, tr] : null;
  while (cur) { out.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
  // bỏ các điểm thẳng hàng cho bước đi gọn
  const pts = out.map(([c, r]) => ({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 + 2 }));
  return pts.filter((p, i) => i === pts.length - 1 || i === 0 || !((pts[i - 1].x === p.x && pts[i + 1].x === p.x) || (pts[i - 1].y === p.y && pts[i + 1].y === p.y))).slice(1);
}

/* ---------- Ai đang ở đâu ---------- */
const PEOPLE = [...CFG.people].sort((a, b) => (b.role === 'PI') - (a.role === 'PI'));
const spotOf = (name, p) => name === 'ban_rieng' ? 'desk_' + p.desk : (name === 'tu_sach' && p.role === 'PI') ? 'tu_sach_PI' : name;
function resolveAll(ms) {
  const day = labKey(ms), m = labMin(ms), occ = {}, out = {};
  const plan = rosterFor(day, blockOf(m));
  for (const p of PEOPLE) {
    const it = plan.find(x => x.p.id === p.id);
    if (!it) { out[p.id] = { act: null, spot: 'door', seat: SPOTS.door[0], key: 'door', pose: 'stand' }; continue; }
    let act = it.act, variant = it.variant, A = CFG.actions[act];
    if (A.needsPI) {
      const pi = PEOPLE.find(q => q.role === 'PI'), piNow = pi && out[pi.id];
      if (!piNow || piNow.spot !== 'desk_' + pi.desk) { act = A.fallback; A = CFG.actions[act]; variant = 0; }
    }
    const v = A.variants[variant] || A.variants[0];
    let spot = spotOf(v.spot, p), seat;
    // PI vắng thì phòng PI khóa: sinh viên đọc sách ở góc thư viện ngoài lab
    if (spot === 'ghe_doc' && p.role !== 'PI' && !plan.some(x => x.p.role === 'PI')) spot = 'sofa';
    if (!SPOTS[spot]) spot = 'san';
    const n = occ[spot] || 0;
    if (n < SPOTS[spot].length) seat = n;
    else { act = 'viet_bang'; spot = (occ.bang_trang || 0) < 2 ? 'bang_trang' : 'san'; seat = Math.min(occ[spot] || 0, SPOTS[spot].length - 1); }
    occ[spot] = (occ[spot] || 0) + 1;
    const st = SPOTS[spot][seat];
    let pose = st.pose || 'stand';
    if (pose === 'sit') pose = v.pose === 'sleep' ? 'sleep' : v.pose === 'type' ? 'type' : 'sit';
    if (pose === 'sitdown' && v.pose === 'read') pose = 'read';
    out[p.id] = { act, spot, seat: st, key: spot + ':' + seat + ':' + act, pose };
  }
  return out;
}

/* ---------- Nhân vật LimeZu (khung 16x32, chân ở hàng 31), cắt thẳng từ atlas ---------- */
function buildChar(id) {
  const row = ROOM.people[id] ?? ROOM.people.hieu;
  const seq = (from, h, n = 6) => Array.from({ length: n }, (_, j) => ({ sx: (from + j) * 16, sy: row + 8, h }));
  const F = {};
  ['right', 'up', 'left', 'down'].forEach((d, k) => { F[d] = { idle: seq(24 + k * 6, 24), walk: seq(k * 6, 24) }; });
  F.sitUp = seq(30, 19); F.sitDown = seq(42, 22); F.read = seq(48, 22);   // ngồi: chỉ lấy phần trên, ghế/bàn che chân
  F.side = { right: seq(60, 24), left: seq(66, 24) };                      // ngồi nghiêng trên ghế
  return F;
}
const SPAWN = SPOTS.door[0];
const chars = PEOPLE.map((p, i) => ({ p, i, F: buildChar(p.id), x: SPAWN.x, y: SPAWN.y, dir: 'up', pose: 'stand', path: [], hidden: true, key: null, act: null, anim: 0, final: null }));
const SPEED = 40;
function retarget(ch, r, snap) {
  ch.key = r.key; ch.act = r.act; ch.final = r;
  if (snap) { ch.hidden = r.spot === 'door'; ch.x = r.seat.x; ch.y = r.seat.y; ch.path = []; ch.dir = r.seat.dir; ch.pose = r.pose; return; }
  if (ch.hidden && r.spot === 'door') { ch.path = []; return; }
  if (ch.hidden) { ch.hidden = false; ch.x = SPAWN.x; ch.y = SPAWN.y; }
  const [sc, sr] = tileOf(ch.x, ch.y), [tc, tr] = tileOf(r.seat.x, r.seat.y);
  ch.path = [...bfs(sc, sr, tc, tr), { x: r.seat.x, y: r.seat.y }];
  ch.pose = 'walk';
}
function step(ch, dt) {
  if (ch.hidden || !ch.path.length) return;
  let move = SPEED * dt;
  while (move > 0 && ch.path.length) {
    const n = ch.path[0], dx = n.x - ch.x, dy = n.y - ch.y, d = Math.hypot(dx, dy);
    if (d > 0.01) ch.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (d <= move) { ch.x = n.x; ch.y = n.y; ch.path.shift(); move -= d; } else { ch.x += dx / d * move; ch.y += dy / d * move; move = 0; }
  }
  ch.anim += dt;
  if (!ch.path.length) {
    if (ch.final.spot === 'door') { ch.hidden = true; return; }
    ch.dir = ch.final.seat.dir; ch.pose = ch.final.pose;
  }
}

/* ---------- Khung hình: mọi thứ vẽ ra đều là ảnh và hoạt ảnh của LimeZu ---------- */
const scene = document.createElement('canvas'); scene.width = W; scene.height = H;
const g = scene.getContext('2d');
const blit = (sx, sy, w, h, x, y) => g.drawImage(atlas, sx, sy, w, h, x, y, w, h);

function drawChar(ch, t) {
  const x = Math.round(ch.x), y = Math.round(ch.y), F = ch.F;
  const loop = (list, fps) => list[Math.floor((t * fps + ch.i * 1.7) % list.length)];
  let f, off = 23;
  if (ch.pose === 'walk') f = F[ch.dir].walk[Math.floor(ch.anim * 10) % 6];
  else if (ch.pose === 'sit') f = loop(F.sitUp, 4);
  else if (ch.pose === 'type') f = loop(F.sitUp, 10);
  else if (ch.pose === 'sleep') f = F.sitUp[0];
  else if (ch.pose === 'side') f = loop(F.side[ch.dir], 4);
  else if (ch.pose === 'sitdown') { f = loop(F.sitDown, 4); off = 22; }
  else if (ch.pose === 'read') { f = loop(F.read, 3); off = 22; }
  else f = loop(F[ch.dir].idle, 6);
  blit(f.sx, f.sy, 16, f.h, x - 8, y - off);
  return { x, y: y - off };
}

const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const S = 3; cv.width = W * S; cv.height = H * S;
// cửa phòng PI: mở khi có người đang đi qua, đóng lại sau đó
let doorOpen = 0, doorT = 0;
function render(now) {
  const t = now / 1000;
  blit(0, 0, W, H, 0, 0);
  const items = ROOM.props.map(([base, x, y, sx, sy, w, h]) => ({ y: base, d: () => blit(sx, sy, w, h, x, y) }));
  for (const [sx, sy, w, h, n, x, y, base, fps, phase] of ROOM.anims)
    items.push({ y: base, d: () => blit(sx + (Math.floor(t * fps + phase) % n) * w, sy, w, h, x, y) });
  const D = ROOM.door, dt = Math.min(0.1, Math.max(0, t - doorT)); doorT = t;
  const near = chars.some(c => !c.hidden && c.pose === 'walk' && Math.abs(c.x - D.x - D.w / 2) < D.w / 2 + 4 && c.y > D.y - 20 && c.y < D.y + D.h + 14);
  doorOpen = Math.max(0, Math.min(D.n - 1, doorOpen + (near ? dt : -dt) * 12));
  items.push({ y: D.y, d: () => blit(D.sx + Math.round(doorOpen) * D.w, D.sy, D.w, D.h, D.x, D.y) });
  const infos = [];
  for (const c of chars.filter(c => !c.hidden)) items.push({ y: c.y, d: () => infos.push([c, drawChar(c, t)]) });
  items.sort((a, b) => a.y - b.y).forEach(it => it.d());
  for (const [c, info] of infos) {
    const em = c.pose === 'walk' ? null : ROOM.emotes[CFG.actions[c.act]?.icon];
    const top = Math.max(0, info.y - (c.pose === 'stand' ? 13 : 18));
    if (em) blit(em[0] + (Math.floor(t * 2 + c.i) % 2) * 16, em[1], 16, 16, info.x - 8, top);
    if (c.p.id === selected) {
      const [sx, sy, w, h, n] = ROOM.arrow;
      blit(sx + (Math.floor(t * 8) % n) * w, sy, w, h, info.x - w / 2, Math.max(0, top - h + (em ? 2 : 10)));
    }
  }
  ctx.imageSmoothingEnabled = false; ctx.drawImage(scene, 0, 0, W * S, H * S);
}

/* ---------- Điều khiển ---------- */
const $ = id => document.getElementById(id);
let simMs = vnNowMs(), speed = 1, selected = null, lastSig = '';
// ?t=2026-11-12T15:10 mở đúng thời điểm đó (giờ VN); ?speed=0 để dừng
const Q = new URLSearchParams(location.search);
if (Q.get('t') && !isNaN(Date.parse(Q.get('t') + 'Z'))) simMs = Date.parse(Q.get('t') + 'Z');
if (Q.has('speed')) speed = +Q.get('speed') || 0;
cv.addEventListener('click', e => {
  const b = cv.getBoundingClientRect(), ax = (e.clientX - b.left) / b.width * W, ay = (e.clientY - b.top) / b.height * H;
  const hit = chars.filter(c => !c.hidden && Math.abs(c.x - ax) < 9 && ay < c.y + 6 && ay > c.y - 26);
  selected = hit.length ? hit[hit.length - 1].p.id : null; lastSig = '';
});
function renderNow(res) {
  const list = $('now'); if (!list) return;
  const here = chars.filter(c => !c.hidden && res[c.p.id].act);
  const sig = here.map(c => c.p.id + ':' + res[c.p.id].act + ':' + (c.path.length ? 'w' : '')).join(',') + '|' + selected;
  if (sig === lastSig) return; lastSig = sig;
  list.innerHTML = here.map(c => {
    const A2 = CFG.actions[res[c.p.id].act], doing = c.path.length ? 'đang đi tới chỗ ' + A2.label : 'đang ' + A2.label;
    return `<li class="${c.p.role === 'PI' ? 'pi' : ''}${selected === c.p.id ? ' sel' : ''}"><b>${c.p.name}</b><span class="role">${c.p.role}</span><span>${doing}</span></li>`;
  }).join('');
}

let last = performance.now(), uiT = 1, lastSim = null;
function tick(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
  simMs += dt * 1000 * speed;
  const res = resolveAll(simMs);
  const snap = lastSim === null || Math.abs(simMs - lastSim) > 20 * 60000; lastSim = simMs;
  for (const ch of chars) { const r = res[ch.p.id]; if (r.key !== ch.key || (snap && ch.path.length)) retarget(ch, r, snap); step(ch, dt * Math.min(Math.max(1, speed / 60), 4)); }
  render(Math.max(0, now));
  uiT += dt;
  if (uiT > 0.2) { uiT = 0; renderNow(res); }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
window.__lab = { resolveAll, rosterFor, CFG, chars, SPOTS, walkable, bfs, tileOf, set sim(v) { simMs = v; }, get sim() { return simMs; } };
})();
