// Xuất clip từ clips.html bằng Chrome không cửa sổ và ffmpeg.
// Chạy từ thư mục site:  node lab/clips/render.mjs pet pet-clip        (xuất assets/pet-clip.mp4, .webm)
//                        node lab/clips/render.mjs pet --sheet out.png 2 9 15   (chỉ chụp vài mốc giây)
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [clip, out, ...rest] = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), 'clip-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', pathToFileURL(resolve('lab/clips/clips.html')).href + '#render'], { stdio: ['ignore', 'ignore', 'pipe'] });
const port = await new Promise(ok => chrome.stderr.on('data', d => { const m = /ws:\/\/[^:]+:(\d+)/.exec(d); if (m) ok(m[1]); }));
let page; while (!(page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page' && p.url.includes('clips.html')))) await new Promise(r => setTimeout(r, 100));
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = new Map();
ws.onmessage = m => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d.result); wait.delete(d.id); } };
const run = async expression => { const r = await new Promise(ok => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
const shot = async t => Buffer.from((await run(`draw('${clip}',${t}), cv.toDataURL('image/jpeg',.96)`)).split(',')[1], 'base64');
try {
  while (!await run('document.readyState === "complete" && !!window.ready')) await new Promise(r => setTimeout(r, 100));
  if (!await run('ready')) throw new Error('chưa nạp được font');
  console.log(await run('JSON.stringify(FACTS)'));
  if (out === '--sheet') {
    const [png, ...ts] = rest; const files = [];
    for (const [i, t] of ts.entries()) { const f = join(dir, `s${i}.jpg`); writeFileSync(f, await shot(t)); files.push(f); }
    const n = files.length, cols = 2;
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, 's%d.jpg'), '-vf', `scale=810:-1,tile=${cols}x${Math.ceil(n / cols)}`, '-frames:v', '1', png], { stdio: 'inherit' });
  } else {
    const total = Math.round(await run(`CLIPS['${clip}'][1]*FPS`));
    // JPEG là bt601 đủ dải; phải đổi sang bt709 dải hẹp, nếu không trình duyệt hiện màu ngả vàng
    const colour = ['-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
      '-map', '0', '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', ...colour, '-movflags', '+faststart', `assets/${out}.mp4`,
      '-map', '0', '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-row-mt', '1', '-cpu-used', '4', ...colour, `assets/${out}.webm`], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < total; i++) if (!ff.stdin.write(await shot(i / 30))) await new Promise(r => ff.stdin.once('drain', r));
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(out, total, 'khung');
  }
} finally { ws.close(); chrome.kill(); await new Promise(r => setTimeout(r, 800)); try { rmSync(dir, { recursive: true, force: true }); } catch {} }
