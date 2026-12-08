// Pictures of training mode on the real screen (the overlay, the attack data, the TRAINING menu pages):
//   node scripts/training-shots.mjs <out-folder> [--url http://localhost:5300] [--p1 avner --p2 largos]
// Needs the dev server running. Headless Chrome (or Edge: set CHROME to msedge.exe) opens training, presses keys the way
// a player would and saves the screen after each step of the script below. Also reads the screen's own frame-time
// readout with every overlay on.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const OUT = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!OUT) { console.log('usage: node scripts/training-shots.mjs <out-folder>'); process.exit(1); }
const URL0 = opt('url', 'http://localhost:5300');
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.log('Chrome not found (set CHROME to its path)'); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'toska-train-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9383', `--user-data-dir=${profile}`, '--hide-scrollbars', '--window-size=960,540', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// [what to press, ms to wait after, picture name or null]. Keys: event.code.
const SCRIPT = [
  [[], 5000, null], // load
  [['KeyJ'], 250, null], [['KeyK'], 400, null], [['KeyL'], 900, 'combo'],
  [['F2'], 400, 'menu-dummy'],
  [['ArrowRight'], 300, 'menu-reversals'],
  [['ArrowRight'], 300, 'menu-recording'],
  [['ArrowRight'], 300, null], [['ArrowDown'], 300, 'menu-resources'],
  [['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown'], 300, 'menu-resources-down'],
  [['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight'], 300, 'menu-display'],
  [['F2'], 300, null],
  [['F3'], 200, null], [['KeyS', 'KeyL'], 700, 'boxes-low'],
  [['F6'], 600, 'countdown'],
  [['F6'], 300, null],
  [['BracketLeft'], 300, 'state-saved'],
  [['KeyJ'], 250, null], [['KeyK'], 300, null], [['KeyL'], 4000, 'perf'], // every overlay on: boxes, frames, attack data, history
];

let exit = 0;
try {
  let target = null;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch('http://127.0.0.1:9383/json')).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${URL0}/?mode=training&p1=${opt('p1', 'avner')}&p2=${opt('p2', 'largos')}` });
  fs.mkdirSync(OUT, { recursive: true });
  const key = async (code, type) => send('Input.dispatchKeyEvent', { type, code, key: code, windowsVirtualKeyCode: 0 });
  for (const [keys, wait, shot] of SCRIPT) {
    // Chords (KeyS + KeyL) go down together; single keys are tapped.
    const together = keys.length === 2 && keys[0] === 'KeyS';
    if (together) { for (const k of keys) await key(k, 'keyDown'); await sleep(80); for (const k of keys) await key(k, 'keyUp'); }
    else for (const k of keys) { await key(k, 'keyDown'); await sleep(60); await key(k, 'keyUp'); await sleep(60); }
    await sleep(wait);
    if (shot) {
      const pic = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, `${shot}.png`), Buffer.from(pic.result.data, 'base64'));
    }
  }
  const t = await send('Runtime.evaluate', { expression: 'document.body.innerText', returnByValue: true });
  console.log('screen text:', String(t.result?.result?.value ?? '').replace(/\s+/g, ' ').slice(0, 300));
  console.log(`pictures in ${OUT}`);
  ws.close();
} catch (e) { exit = 1; console.log('ERROR', String(e.message ?? e).slice(0, 2000)); }
chrome.kill();
await sleep(500);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* still letting go of it */ }
process.exit(exit);
