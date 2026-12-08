// Pictures of the pause menu's command list on the real screen (its move icons and the demonstration panel):
//   node scripts/command-page-shots.mjs <out-folder> [--url http://localhost:5300] [--p1 avner --p2 largos]
// Needs the dev server running. Headless Chrome (or Edge: set CHROME to msedge.exe) opens the page for P1, picks a few
// rows and saves the screen partway through each demonstration; then the same for P2.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const OUT = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!OUT) { console.log('usage: node scripts/command-page-shots.mjs <out-folder>'); process.exit(1); }
const URL0 = opt('url', 'http://localhost:5300');
const PICKS = [opt('p1', 'avner'), opt('p2', 'largos')];
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.log('Chrome not found (set CHROME to its path)'); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'toska-cmd-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9381', `--user-data-dir=${profile}`, '--hide-scrollbars', '--window-size=1280,760', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGE = async (picks) => {
  const boot = await import('/src/ui/boot.js');
  const { createCommandPage } = await import('/src/ui/screens/command-page.js');
  const { W, H } = boot;
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const app = { ctx, W, H, chars: boot.loadCharacters(), makeWorld: boot.makeWorld };
  await new Promise((r) => setTimeout(r, 2500)); // sheets load
  const page = createCommandPage(app, picks.map((id) => ({ id })), 0);
  // Every sheet starts loading when the game loads: wait until they all have (or 20 s).
  for (let i = 0; i < 100 && [...document.images, ...performance.getEntriesByType('resource')].length && performance.getEntriesByType('resource').some((e) => !e.responseEnd); i++) await new Promise((r) => setTimeout(r, 200));
  await new Promise((r) => setTimeout(r, 8000));
  const shots = {};
  const run = (n, menu = []) => { page.step(menu); for (let i = 1; i < n; i++) page.step([]); };
  const shot = (name) => { ctx.fillStyle = '#2a2236'; ctx.fillRect(0, 0, W, H); page.draw(); shots[name] = canvas.toDataURL('image/png'); };
  // P1: the first row, then down to a special, a Rite move and the super, each part way through.
  run(45); shot('p1-first');
  const down = (k) => { for (let i = 0; i < k; i++) run(1, [{ down: true }]); };
  down(9); run(60); shot('p1-down9');
  down(5); run(55); shot('p1-down14');
  down(30); run(70); shot('p1-end');
  run(1, [{ right: true }]); run(50); shot('p2-first');
  down(16); run(60); shot('p2-down16');
  return { shots };
};

let exit = 0;
try {
  let target = null;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch('http://127.0.0.1:9381/json')).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Page.enable');
  await send('Page.navigate', { url: `${URL0}/?mode=lab` });
  await sleep(1500);
  const res = await send('Runtime.evaluate', { expression: `(${PAGE.toString()})(${JSON.stringify(PICKS)})`, awaitPromise: true, returnByValue: true });
  if (res.result?.exceptionDetails || !res.result?.result?.value) throw new Error(JSON.stringify(res.result?.exceptionDetails ?? res).slice(0, 1500));
  const { shots } = res.result.result.value;
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, png] of Object.entries(shots)) fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(png.split(',')[1], 'base64'));
  console.log(`${Object.keys(shots).length} pictures in ${OUT}`);
  ws.close();
} catch (e) { exit = 1; console.log('ERROR', String(e.message ?? e).slice(0, 2000)); }
chrome.kill();
await sleep(500);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* still letting go of it */ }
process.exit(exit);
