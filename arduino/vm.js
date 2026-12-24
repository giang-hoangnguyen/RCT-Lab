/* Đọc và chạy một phần ngôn ngữ Arduino (C++) đủ dùng cho game: biến, hàm, mảng một chiều, if, for, while, do, switch, các hàm chân cắm và Serial.
   Kiểu dữ liệu tính như Uno: int 16 bit, chia int bỏ phần lẻ, tràn số thì quay vòng. Không đụng tới giao diện nên chạy được cả trong Node.
   compile(code) -> chương trình; lỗi thì ném { line, message }. run(chương trình, board) chạy setup rồi lặp loop tới khi board ném END. */
(root => {
class CodeError extends Error { constructor(line, message) { super(message); this.line = line; } }
const END = { end: true };

// ---------- Kiểu ----------
const TYPE = { int: 'int', short: 'int', int16_t: 'int', word: 'uint', uint16_t: 'uint', long: 'long', int32_t: 'long', uint32_t: 'ulong', byte: 'byte', uint8_t: 'byte', char: 'char', int8_t: 'char',
  bool: 'bool', boolean: 'bool', float: 'float', double: 'float', void: 'void', unsigned: 'uint', signed: 'int' };
const RANK = { int: 1, uint: 2, long: 3, ulong: 4, float: 5 };
const WRAP = { int: v => v << 16 >> 16, uint: v => v & 65535, long: v => v | 0, ulong: v => v >>> 0, byte: v => v & 255, char: v => v << 24 >> 24, bool: v => v ? 1 : 0, float: Math.fround, void: () => 0 };
const cast = (to, from) => from === to ? null : to === 'bool' || to === 'float' ? WRAP[to] : from === 'float' ? v => WRAP[to](Math.trunc(v)) : WRAP[to];
const up = t => RANK[t] ? t : 'int', common = (a, b) => RANK[up(a)] >= RANK[up(b)] ? up(a) : up(b);

// ---------- Hằng và hàm có sẵn ----------
const CONST = { HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13, true: 1, false: 0, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, PI: Math.PI };
const same = a => a.reduce((t, x) => common(t, x.t), 'int');
const LIB = {                                       // tên: [số tham số ít nhất, nhiều nhất, kiểu trả về, hàm(board, ...)]
  pinMode: [2, 2, 'void', (b, p, m) => b.pinMode(p, m)], digitalWrite: [2, 2, 'void', (b, p, v) => b.digitalWrite(p, v)], digitalRead: [1, 1, 'int', (b, p) => b.digitalRead(p)],
  analogWrite: [2, 2, 'void', (b, p, v) => b.analogWrite(p, v)], analogRead: [1, 1, 'int', (b, p) => b.analogRead(p)], pulseIn: [2, 3, 'ulong', (b, p, v, t) => b.pulseIn(p, v, t)],
  delay: [1, 1, 'void', (b, t) => b.advance(t < 0 ? 4294967296 + t : t)], delayMicroseconds: [1, 1, 'void', (b, t) => b.advance(t / 1000)], millis: [0, 0, 'ulong', b => Math.floor(b.now)], micros: [0, 0, 'ulong', b => Math.floor(b.now * 1000)],
  abs: [1, 1, same, (b, x) => Math.abs(x)], min: [2, 2, same, (b, x, y) => Math.min(x, y)], max: [2, 2, same, (b, x, y) => Math.max(x, y)], constrain: [3, 3, same, (b, x, l, h) => x < l ? l : x > h ? h : x],
  map: [5, 5, 'long', (b, x, a, c, d, e) => c === a ? -1 : Math.trunc((Math.trunc(x) - a) * (e - d) / (c - a)) + d], round: [1, 1, 'long', (b, x) => Math.round(x)], sqrt: [1, 1, 'float', (b, x) => Math.sqrt(x)], pow: [2, 2, 'float', (b, x, y) => Math.pow(x, y)],
  sin: [1, 1, 'float', (b, x) => Math.sin(x)], cos: [1, 1, 'float', (b, x) => Math.cos(x)], random: [1, 2, 'long', (b, a, c) => c === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (c - a))],
};
const KEY = new Set(['if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'const', 'static', 'constexpr', 'volatile', ...Object.keys(TYPE)]);

// ---------- Tách từ ----------
const OPS = ['<<=', '>>=', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', ...'+-*/%=<>!&|^~?:;,.(){}[]'];
function lex(src) {
  const out = [], def = new Map(); let i = 0, line = 1;
  const read = (end, into) => {
    while (i < end) {
      const c = src[i];
      if (c === '\n') { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (src.startsWith('//', i)) { while (i < end && src[i] !== '\n') i++; continue; }
      if (src.startsWith('/*', i)) { const e = src.indexOf('*/', i + 2); if (e < 0) throw new CodeError(line, 'Chú thích /* chưa có */ để đóng.'); line += src.slice(i, e).split('\n').length - 1; i = e + 2; continue; }
      if (c === '#') {
        let e = src.indexOf('\n', i); if (e < 0) e = src.length;
        const m = /^#\s*define\s+([A-Za-z_]\w*)[ \t]*(.*)$/.exec(src.slice(i, e).replace(/\r$/, ''));
        if (m) { i = e - m[2].length - (src[e - 1] === '\r' ? 1 : 0); const body = []; read(e, body); if (body.some(t => t.v === ';')) throw new CodeError(line, '#define không có dấu ; ở cuối.'); def.set(m[1], body); }
        else if (!/^#\s*include/.test(src.slice(i, e))) throw new CodeError(line, 'Game chỉ hiểu #define và #include.');
        i = e; continue;
      }
      let m = /^(0[xX][\da-fA-F]+|0[bB][01]+|(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?)([uUlLfF]*)/.exec(src.slice(i, i + 40));
      if (m) {
        const fl = /[.]|^[^xX]*[eE]/.test(m[1]) || /f/i.test(m[4]) && !/^0x/i.test(m[1]), v = Number(m[1]), suf = m[4].toLowerCase();
        into.push({ k: 'num', v: fl ? Math.fround(v) : v, t: fl ? 'float' : suf.includes('u') ? 'ulong' : suf.includes('l') || v > 32767 ? 'long' : 'int', line }); i += m[0].length;
        if (/[A-Za-z_]/.test(src[i] || '')) throw new CodeError(line, `Tên không được bắt đầu bằng chữ số: "${/^\w+/.exec(src.slice(i - m[0].length))[0]}".`);
        continue;
      }
      m = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 80));
      if (m) { i += m[0].length; if (def.has(m[0])) for (const t of def.get(m[0])) into.push({ ...t, line }); else into.push({ k: 'id', v: m[0], line }); continue; }
      if (c === '"' || c === "'") {
        let e = i + 1; while (e < src.length && src[e] !== c && src[e] !== '\n') e += src[e] === '\\' ? 2 : 1;
        if (src[e] !== c) throw new CodeError(line, `Chuỗi chưa đóng dấu ${c}.`);
        const s = src.slice(i + 1, e).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\(.)/g, '$1'); i = e + 1;
        into.push(c === '"' ? { k: 'str', v: s, line } : { k: 'num', v: s.charCodeAt(0) || 0, t: 'char', line }); continue;
      }
      const op = OPS.find(o => src.startsWith(o, i));
      if (!op) throw new CodeError(line, `Ký tự lạ: "${c}". ${c.charCodeAt(0) > 127 ? 'Kiểm tra lại bộ gõ tiếng Việt.' : ''}`.trim());
      into.push({ k: 'op', v: op, line }); i += op.length;
    }
  };
  read(src.length, out); out.push({ k: 'eof', v: '', line });
  return out;
}

// ---------- Phân tích và dịch thành hàm JavaScript: mỗi biểu thức là { t: kiểu, f: (ô nhớ của hàm) => số } ----------
const BRK = 1, CONT = 2, RET = 3;
function compile(src) {
  const T = lex(src), funcs = new Map(), glob = [], init = [], rt = { board: null, g: glob, depth: 0 };
  let p = 0, scopes = [new Map()], size = 0, inFn = null;
  const cur = () => T[p], is = v => T[p].v === v && T[p].k !== 'str', eat = v => is(v) ? (p++, true) : false;
  const err = (m, l) => { throw new CodeError(l || cur().line, m); }, prev = () => T[Math.max(0, p - 1)];
  const need = (v, m) => { if (!eat(v)) err(m || `Thiếu "${v}"${cur().k === 'eof' ? ' ở cuối đoạn code' : ` trước "${cur().v}"`}.`, v === ';' || v === ')' || v === ']' ? prev().line : cur().line); };
  const semi = () => need(';', 'Thiếu dấu ; ở cuối dòng này.');
  const isType = (q = p) => T[q].k === 'id' && (T[q].v in TYPE || ['const', 'static', 'constexpr', 'volatile'].includes(T[q].v));
  function type() {
    let t = null, c = false, st = false, w = [];
    while (isType()) { const v = T[p++].v; if (v === 'const' || v === 'constexpr') c = true; else if (v === 'static') st = true; else if (v !== 'volatile') w.push(v); }
    if (!w.length) err('Thiếu kiểu dữ liệu.');
    if (w[0] === 'unsigned') t = w.includes('long') ? 'ulong' : w.includes('char') ? 'byte' : 'uint'; else t = w.includes('long') ? 'long' : TYPE[w.at(-1)];
    return { t, c, st };
  }
  const find = n => { for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(n)) return scopes[i].get(n); return null; };
  const known = () => [...Object.keys(LIB), ...Object.keys(CONST), ...funcs.keys(), ...scopes.flatMap(s => [...s.keys()]), 'Serial', ...KEY];
  const like = n => { const k = known().find(x => x.toLowerCase() === n.toLowerCase()) || known().find(x => x.length > 3 && Math.abs(x.length - n.length) < 2 && near(x, n)); return k ? ` Ý bạn là "${k}"?` : ''; };
  const near = (a, b) => { let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) if (a[i] === b[j]) { i++; j++; } else { if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return true; };
  const conv = (e, t) => { const c = cast(t, e.t); if (e.t === 'void') err('Hàm này không trả về giá trị.', e.line); return c ? { t, f: (g => fr => c(g(fr)))(e.f), line: e.line } : e; };
  const declare = (n, t, o = {}) => {
    const s = scopes.at(-1); if (s.has(n)) err(`Biến "${n}" đã khai báo rồi.`, prev().line);
    if (KEY.has(n)) err(`"${n}" là từ khóa, không đặt làm tên được.`, prev().line);
    const v = { n, t, at: o.global ? glob.push(0) - 1 : size++, global: !!o.global, c: o.c, arr: o.arr }; s.set(n, v); return v;
  };
  const load = v => v.global ? () => glob[v.at] : fr => fr[v.at], store = v => v.global ? (fr, x) => (glob[v.at] = x) : (fr, x) => (fr[v.at] = x);

  // ----- biểu thức -----
  const LV = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
  function bin(op, a, b, line) {
    if (a.t === 'void' || b.t === 'void') err('Hàm này không trả về giá trị nên không tính tiếp được.', line);
    if (a.str || b.str) err('Game không hỗ trợ phép tính với chuỗi. Dùng Serial.print nhiều lần.', line);
    const f = a.f, g = b.f;
    if (op === '&&') return { t: 'bool', f: fr => f(fr) && g(fr) ? 1 : 0, line }; if (op === '||') return { t: 'bool', f: fr => f(fr) || g(fr) ? 1 : 0, line };
    const t = op === '<<' || op === '>>' ? up(a.t) : common(a.t, b.t), W = WRAP[t], ca = cast(t, a.t) || (x => x), cb = cast(t, b.t) || (x => x);
    const cmp = { '==': (x, y) => x === y, '!=': (x, y) => x !== y, '<': (x, y) => x < y, '>': (x, y) => x > y, '<=': (x, y) => x <= y, '>=': (x, y) => x >= y }[op];
    if (cmp) return { t: 'bool', f: fr => cmp(ca(f(fr)), cb(g(fr))) ? 1 : 0, line };
    if (t === 'float' && ['%', '&', '|', '^', '<<', '>>'].includes(op)) err(`Phép ${op} chỉ dùng cho số nguyên.`, line);
    const fl = t === 'float', un = t === 'ulong' || t === 'uint';
    const zero = () => { throw new CodeError(line, 'Chia cho 0.'); };
    const go = { '+': (x, y) => x + y, '-': (x, y) => x - y, '*': fl ? (x, y) => x * y : Math.imul, '/': fl ? (x, y) => x / y : (x, y) => y ? Math.trunc(x / y) : zero(), '%': (x, y) => y ? x % y : zero(),
      '&': (x, y) => x & y, '|': (x, y) => x | y, '^': (x, y) => x ^ y, '<<': (x, y) => x << y, '>>': un ? (x, y) => x >>> y : (x, y) => x >> y }[op];
    return { t, f: fr => W(go(ca(f(fr)), cb(g(fr)))), line };
  }
  function expr() {                                 // gán: a = b, a += b
    const a = cond(), op = cur().v, line = cur().line;
    if (cur().k !== 'op' || !/^([-+*/%&|^]|<<|>>)?=$/.test(op)) return a;
    if (!a.set) err('Vế trái của dấu = phải là một biến.', line);
    if (a.c) err(`"${a.n}" là hằng (const), không gán lại được.`, line);
    p++; const b = expr(), r = conv(op === '=' ? b : bin(op.slice(0, -1), a, b, line), a.t), set = a.set, f = r.f;
    return { t: a.t, f: fr => set(fr, f(fr)), line, did: true };
  }
  function cond() {
    const a = binary(1); if (!is('?')) return a;
    const line = cur().line; p++; const b = expr(); need(':'); const c = cond(), t = b.t === c.t ? b.t : common(b.t, c.t), x = conv(b, t).f, y = conv(c, t).f, f = a.f;
    return { t, f: fr => f(fr) ? x(fr) : y(fr), line };
  }
  function binary(min) {
    let a = unary();
    while (cur().k === 'op' && LV[cur().v] >= min) { const op = cur().v, line = cur().line; p++; a = bin(op, a, binary(LV[op] + 1), line); }
    return a;
  }
  function unary() {
    const line = cur().line;
    if (eat('-')) { const a = unary(); return a.lit ? { t: a.t, f: (v => () => v)(-a.f()), line, lit: true } : bin('-', { t: 'int', f: () => 0 }, a, line); }
    if (eat('+')) return unary();
    if (eat('!')) { const a = unary(), f = a.f; return { t: 'bool', f: fr => f(fr) ? 0 : 1, line }; }
    if (eat('~')) { const a = unary(), f = a.f, t = up(a.t); return { t, f: fr => WRAP[t](~f(fr)), line }; }
    if (is('++') || is('--')) { const d = T[p++].v === '++' ? 1 : -1, a = unary(); return step(a, d, false, line); }
    if (is('(') && isType(p + 1)) { p++; const { t } = type(); need(')'); return conv(unary(), t); }
    return postfix();
  }
  function step(a, d, post, line) {
    if (!a.set || a.c) err(a.c ? `"${a.n}" là hằng (const), không đổi được.` : '++ và -- chỉ dùng cho biến.', line);
    const { f, set, t } = a, W = WRAP[t]; return { t, line, did: true, f: fr => { const v = f(fr), n = set(fr, W(v + d)); return post ? v : n; } };
  }
  function postfix() {
    const a = primary(), line = cur().line;
    if (is('++') || is('--')) { const d = T[p++].v === '++' ? 1 : -1; return step(a, d, true, line); }
    return a;
  }
  function args() {
    const a = []; need('('); if (!eat(')')) { do a.push(expr()); while (eat(',')); need(')', 'Thiếu dấu ) để đóng lời gọi hàm.'); } return a;
  }
  function primary() {
    const k = cur(), line = k.line;
    if (k.k === 'num') { p++; const v = k.v; return { t: k.t, f: () => v, line, lit: true }; }
    if (k.k === 'str') { p++; const v = k.v; return { t: 'str', str: true, f: () => v, line }; }
    if (eat('(')) { const e = expr(); need(')', 'Thiếu dấu ) để đóng ngoặc.'); return { ...e, set: undefined }; }
    if (k.k !== 'id') err(k.k === 'eof' ? 'Đoạn code kết thúc giữa chừng.' : `Không hiểu "${k.v}" ở đây.`, k.v === ';' || k.v === ')' || k.v === '}' ? prev().line : line);
    if (isType() && T[p + 1].v === '(') { const { t } = type(); need('('); const e = expr(); need(')'); return conv(e, t); }
    p++; const n = k.v;
    if (n === 'Serial') return serial(line);
    if (is('(')) return call(n, line);
    const v = find(n);
    if (v) {
      if (v.arr) {
        if (!eat('[')) err(`"${n}" là mảng, cần chỉ số như ${n}[0].`, line);
        const i = expr(); need(']'); const f = i.f, get = load(v), at = fr => { const j = f(fr); if (j < 0 || j >= v.arr) throw new CodeError(line, `${n}[${j}] nằm ngoài mảng ${v.arr} phần tử.`); return j; };
        return { t: v.t, n: n, c: v.c, line, f: fr => get(fr)[at(fr)], set: (fr, x) => (get(fr)[at(fr)] = x) };
      }
      if (v.c && v.lit !== null) { const x = v.lit; return { t: v.t, n, c: true, line, lit: true, f: () => x, set: store(v) }; }   // hằng số: biết giá trị ngay khi dịch
      return { t: v.t, n, c: v.c, line, f: load(v), set: store(v) };
    }
    if (n in CONST) { const c = CONST[n]; return { t: n === 'PI' ? 'float' : n === 'true' || n === 'false' ? 'bool' : 'int', f: () => c, line, lit: true }; }
    if (n in LIB || funcs.has(n)) err(`${n} là hàm, cần dấu ngoặc: ${n}(...).`, line);
    return err(`Chưa khai báo "${n}".${like(n)}`, line);
  }
  function call(n, line) {
    const mine = funcs.get(n);
    if (!mine && !(n in LIB)) err(KEY.has(n) ? `Không hiểu "${n}" ở đây.` : `Không có hàm "${n}".${like(n) || ' Game chưa hỗ trợ hàm này.'}`, line);
    const a = args(); a.forEach(x => { if (x.str) err('Chỗ này cần một số, không phải chuỗi.', line); if (x.t === 'void') err('Tham số này không có giá trị.', line); });
    const [lo, hi] = mine ? [mine.n, mine.n] : LIB[n];
    if (a.length < lo || a.length > hi) err(`${n} cần ${lo === hi ? lo : `${lo} đến ${hi}`} tham số, ở đây có ${a.length}.`, line);
    const f = a.map(x => x.f);
    if (mine) return { t: mine.t, line, did: true, f: fr => {
      const loc = new Array(mine.size).fill(0); f.forEach((g, i) => { loc[i] = mine.in[i](g(fr)); });
      if (++rt.depth > 200) throw new CodeError(line, `Hàm ${n} tự gọi lại chính nó quá nhiều lần.`);
      loc.ret = 0; mine.body(loc); rt.depth--; return loc.ret;
    } };
    const [, , t0, go] = LIB[n], t = typeof t0 === 'function' ? t0(a) : t0, W = WRAP[t];
    return { t, line, did: true, f: a.length === 1 ? fr => W(go(rt.board, f[0](fr))) : a.length === 2 ? fr => W(go(rt.board, f[0](fr), f[1](fr))) : fr => W(go(rt.board, ...f.map(g => g(fr)))) };
  }
  function serial(line) {
    need('.', 'Sau Serial cần dấu chấm, ví dụ Serial.println(x).'); const n = T[p++].v;
    if (!['begin', 'print', 'println'].includes(n)) err(`Game chỉ có Serial.begin, Serial.print và Serial.println.${n.toLowerCase().startsWith('print') ? ` Ý bạn là "${/ln/i.test(n) ? 'println' : 'print'}"?` : ''}`, line);
    const a = args(); if (n === 'begin') return { t: 'void', line, did: true, f: () => 0 };
    if (n === 'print' && !a.length) err('Serial.print cần một giá trị.', line);
    const x = a[0]; if (x && x.t === 'void') err('Hàm này không trả về giá trị để in.', line);
    const show = x && (x.t === 'float' ? v => v.toFixed(2) : x.t === 'char' ? v => String.fromCharCode(v) : String), nl = n === 'println' ? '\n' : '';
    return { t: 'void', line, did: true, f: fr => { rt.board.print((x ? show(x.f(fr)) : '') + nl); return 0; } };
  }

  // ----- câu lệnh: hàm trả về 0 hoặc BRK, CONT, RET -----
  const block = () => {
    const l = []; scopes.push(new Map());
    while (!is('}')) { if (cur().k === 'eof') err('Thiếu dấu } để đóng khối lệnh.'); l.push(stmt()); }
    p++; scopes.pop(); return seq(l);
  };
  const seq = l => l.length === 1 ? l[0] : fr => { for (const s of l) { const r = s(fr); if (r) return r; } return 0; };
  const test = w => { need('(', `Sau ${w} cần dấu (.`); const e = expr(); need(')', `Thiếu dấu ) của ${w}.`); if (e.str || e.t === 'void') err(`Điều kiện của ${w} phải là một giá trị.`, e.line); return e.f; };
  const body = () => { scopes.push(new Map()); const s = stmt(); scopes.pop(); return s; };
  const loopy = (s, c, inc) => fr => { while (c(fr)) { const r = s(fr); if (r === BRK) break; if (r === RET) return r; if (inc) inc(fr); rt.board.tick(); } return 0; };
  function vars(global) {
    const { t, c, st } = type(), out = [];
    if (t === 'void') err('Biến không thể có kiểu void.', prev().line);
    do {
      const k = cur(); if (k.k !== 'id') err(`Cần tên biến, không phải "${k.v}".`, k.line); p++;
      const g = global || st, C = cast;
      if (eat('[')) {
        let n = is(']') ? 0 : expr().f([]); need(']'); let l = [];
        if (eat('=')) { need('{'); if (!is('}')) do { if (is('}')) break; l.push(conv(expr(), t).f); } while (eat(',')); need('}'); }
        n = n || l.length; if (!n || l.length > n) err('Số phần tử của mảng không khớp.', k.line);
        const v = declare(k.v, t, { global: g, c, arr: n }), set = store(v), f = fr => { set(fr, Array.from({ length: n }, (_, i) => l[i] ? l[i](fr) : 0)); return 0; };
        if (g) init.push(f); else out.push(f); continue;
      }
      let f = null, lit = null; if (eat('=')) { const e = expr(); if (e.str) err('Game chưa hỗ trợ biến chuỗi.', k.line); f = conv(e, t).f; if (c && e.lit) lit = f([]); }
      else if (c) err(`Hằng "${k.v}" phải có giá trị ngay khi khai báo.`, k.line);
      const v = declare(k.v, t, { global: g, c }), set = store(v); v.lit = lit; const go = fr => { set(fr, f ? f(fr) : 0); return 0; };
      if (g) init.push(go); else out.push(go);
    } while (eat(','));
    semi(); return out.length ? seq(out) : () => 0;
  }
  function stmt() {
    const line = cur().line, tick = f => fr => { rt.board.tick(); return f(fr); };
    if (eat('{')) return block();
    if (eat(';')) return () => 0;
    if (isType() && !(T[p + 1].v === '(')) return tick(vars(false));
    if (eat('if')) {
      const c = test('if'); if (is(';')) err('Có dấu ; ngay sau if (...), nên if không điều khiển lệnh nào.');
      const a = body(), b = eat('else') ? body() : null; return tick(b ? fr => c(fr) ? a(fr) : b(fr) : fr => c(fr) ? a(fr) : 0);
    }
    if (is('else')) err('else này không đi với if nào.');
    if (eat('while')) { const c = test('while'), s = body(); return tick(loopy(s, c)); }
    if (eat('do')) { const s = body(); if (!eat('while')) err('Thiếu while sau do.'); const c = test('while'); semi(); return tick(fr => { do { const r = s(fr); if (r === BRK) break; if (r === RET) return r; rt.board.tick(); } while (c(fr)); return 0; }); }
    if (eat('for')) {
      need('('); scopes.push(new Map()); let a = () => 0;
      if (isType()) a = vars(false); else if (!eat(';')) { const e = expr().f; semi(); a = fr => { e(fr); return 0; }; }
      const c = is(';') ? () => 1 : expr().f; need(';', 'Trong for cần hai dấu ;.'); let inc = null;
      if (!is(')')) { const l = []; do l.push(expr().f); while (eat(',')); inc = fr => l.forEach(f => f(fr)); }
      need(')', 'Thiếu dấu ) của for.'); const run = loopy(body(), c, inc); scopes.pop(); return tick(fr => { a(fr); return run(fr); });
    }
    if (eat('switch')) {
      const v = test('switch'), l = [], at = new Map(); let def = -1; need('{'); scopes.push(new Map());
      while (!eat('}')) {
        if (cur().k === 'eof') err('Thiếu dấu } để đóng switch.');
        if (eat('case')) { at.set(cond().f([]), l.length); need(':'); } else if (eat('default')) { need(':'); def = l.length; } else l.push(stmt());
      }
      scopes.pop(); return tick(fr => { const x = v(fr); for (let i = at.has(x) ? at.get(x) : def < 0 ? l.length : def; i < l.length; i++) { const r = l[i](fr); if (r === BRK) break; if (r) return r; } return 0; });
    }
    if (eat('break')) { semi(); return () => BRK; }
    if (eat('continue')) { semi(); return () => CONT; }
    if (eat('return')) {
      if (eat(';')) { if (inFn.t !== 'void') err(`Hàm ${inFn.name} phải trả về một giá trị.`, line); return () => RET; }
      const e = expr(); semi(); if (inFn.t === 'void') err(`Hàm ${inFn.name} có kiểu void nên không trả về giá trị.`, line);
      const f = conv(e, inFn.t).f; return tick(fr => { fr.ret = f(fr); return RET; });
    }
    const e = expr(); semi();
    if (!e.did) err(e.t === 'bool' ? 'Dòng này chỉ so sánh rồi bỏ đi. Gán giá trị dùng một dấu =.' : 'Dòng này không làm gì cả.', line);
    const f = e.f; return tick(fr => { f(fr); return 0; });
  }

  // ----- cả chương trình -----
  for (let i = 0, d = 0; i < T.length; i++) {       // ghi trước tên hàm, để gọi được hàm viết ở phía dưới
    if (T[i].v === '{' && T[i].k === 'op') d++; else if (T[i].v === '}' && T[i].k === 'op') d--;
    else if (!d && T[i].k === 'id' && T[i].v in TYPE && T[i + 1].k === 'id' && !(T[i + 1].v in TYPE) && T[i + 2].v === '(') {
      const n = T[i + 1].v; let t = TYPE[T[i].v], c = 0; if (T[i].v === 'long' || T[i].v === 'int') t = T[i - 1]?.v === 'unsigned' ? (t === 'long' ? 'ulong' : 'uint') : t;
      for (let j = i + 3, dep = 1; j < T.length && dep; j++) { if (T[j].v === '(') dep++; else if (T[j].v === ')') dep--; else if (T[j].v === ',' && dep === 1) c++; if (dep && !c && T[j].v !== 'void') c = 1; }
      funcs.set(n, funcs.get(n) || { name: n, t, n: c, in: [], size: 0, body: null });
    }
  }
  while (cur().k !== 'eof') {
    if (!isType()) err(is('}') ? 'Thừa một dấu }.' : cur().k === 'id' && T[p + 1].v === '(' ? `Lời gọi ${cur().v}(...) phải nằm trong một hàm, hoặc hàm này thiếu kiểu trả về như void.` : `Không hiểu "${cur().v}" ở ngoài các hàm.${like(String(cur().v))}`);
    let q = p; while (isType(q)) q++;
    if (T[q].k === 'id' && T[q + 1].v === '(') {
      const { t } = type(), n = T[p++].v, fn = funcs.get(n) || err(`Không đọc được hàm ${n}.`); need('('); if (fn.body) err(`Hàm ${n} được viết hai lần.`, prev().line);
      if (n in LIB) err(`${n} là hàm có sẵn, đặt tên khác.`, prev().line);
      scopes.push(new Map()); size = 0; fn.t = t; fn.in = []; if (is('void') && T[p + 1].v === ')') p++;
      if (!eat(')')) { do { const a = type(), k = T[p++]; if (k.k !== 'id') err('Thiếu tên tham số.', k.line); declare(k.v, a.t, { c: a.c }); fn.in.push(WRAP[a.t] && (x => WRAP[a.t](a.t === 'float' ? x : Math.trunc(x)))); } while (eat(',')); need(')', `Thiếu dấu ) của hàm ${n}.`); }
      if (eat(';')) { scopes.pop(); continue; }
      need('{', `Thiếu dấu { mở đầu hàm ${n}.`); inFn = fn; fn.body = block(); fn.size = size; scopes.pop(); inFn = null;
    } else vars(true);
  }
  for (const n of ['setup', 'loop']) if (!funcs.get(n)?.body) err(`Thiếu hàm void ${n}().`, 1);
  for (const f of funcs.values()) if (!f.body) err(`Hàm ${f.name} chưa có phần thân.`, 1);
  return { rt, init, size, setup: funcs.get('setup'), loop: funcs.get('loop') };
}
function run(prog, board) {                         // trả về null, hoặc lỗi khi đang chạy
  const { rt, init, setup, loop } = prog; rt.board = board; rt.depth = 0;
  try {
    const fr = []; init.forEach(f => f(fr));
    setup.body(new Array(setup.size).fill(0));
    for (;;) { rt.depth = 0; loop.body(new Array(loop.size).fill(0)); board.advance(.3); }
  } catch (e) { if (e === END) return null; if (e instanceof CodeError) return e; throw e; }
}
root.ArduinoVM = { compile, run, END, CodeError, KEY, LIB, CONST };
})(typeof window !== 'undefined' ? window : globalThis);
