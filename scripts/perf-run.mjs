// Where the drawing time goes:  node scripts/perf-run.mjs [--stage sheol-circuit] [--p1 avner --p2 neta] [--frames 3000]
//
// Needs the dev server running (npm run dev) and Chrome or Edge (set CHROME to its path). In a hidden browser it
// plays a real match, CPU against CPU (the thinking CPU), with the real renderer, stage and HUD on a 1920 x 1080
// canvas, times every frame (the rules' step, and the drawing), and records which functions the time went to.
// Prints: average and worst frame times, the slowest frames with what was on screen, and the functions that cost most.
// It changes nothing in the game.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const URL0 = opt('url', 'http://localhost:5300');
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.log('Chrome not found (set CHROME to its path)'); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'toska-perf-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9391', `--user-data-dir=${profile}`, '--hide-scrollbars', '--window-size=1920,1080', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGE = async ({ stageId, p1, p2, frames, pal2, wait, noshock, nohud, nowarm }) => {
  const boot = await import('/src/ui/boot.js');
  const { createFightRenderer } = await import('/src/render/fight-renderer.js');
  const { createGame, step } = await import('/src/core/game.js');
  const { createCpu } = await import('/src/ui/cpu.js');
  const { W, H } = boot;
  const chars = boot.loadCharacters();
  const stage = boot.STAGES[stageId];
  const canvas = document.createElement('canvas');
  canvas.width = 1920; canvas.height = 1080;
  document.body.style.margin = '0';
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  const world = boot.makeWorld(chars[p1], chars[p2], boot.MATCH);
  const renderer = createFightRenderer(ctx, W, H);
  let game = createGame(world);
  const cpus = [createCpu(world, 0, { level: 'master', seed: 3 }), createCpu(world, 1, { level: 'master', seed: 9 })];
  const began = performance.now();
  const opts = { stage, palettes: [0, pal2], ...(noshock ? { shockwave: false } : {}), ...(nohud ? { hud: false } : {}), ...(nowarm ? { warm: false } : {}) };
  for (let i = 0; i < 40 || (wait && renderer.warmLeft() > 0 && i < 900); i++) { renderer.draw(game, world, opts); await new Promise((r) => setTimeout(r, 100)); } // let the pictures load
  window.__perf = { game, world, renderer, cpus, opts, step, createGame };
  return `${renderer.warmLeft()} (ready copies held: ${renderer.warmHeld()} MB; the wait took ${Math.round((performance.now() - began) / 1000)} s)`;
};
// The measured part (the functions' share is taken over this alone).
const RUN = async ({ frames }) => {
  const { world, renderer, cpus, opts, step, createGame } = window.__perf;
  let { game } = window.__perf;
  const rows = [], gaps = [];
  let n = 0, lastTick = 0;
  // Every single picture drawn that took over 2 ms: which picture it was.
  const slowPics = [], ctx0 = CanvasRenderingContext2D.prototype, real = ctx0.drawImage;
  ctx0.drawImage = function (img, ...a) {
    const t = performance.now();
    real.call(this, img, ...a);
    const ms = performance.now() - t;
    if (ms > 2) slowPics.push([ms, n, img.src ? decodeURIComponent(img.src.split('/').slice(-3).join('/').split('?')[0]) : `${img.constructor.name} ${img.width}x${img.height}`]);
  };
  // Slow restores (a clip or a blend being closed makes the browser paint everything waiting): where from.
  const slowEnds = new Map(), realRestore = ctx0.restore;
  ctx0.restore = function () {
    const t = performance.now();
    realRestore.call(this);
    const ms = performance.now() - t;
    if (ms > 1.5) { const at = (new Error().stack.split('\n')[2] ?? '').trim().replace(/^at /, '').replace(/\(?http.*\/([^/?]+)[^:]*:(\d+):\d+\)?/, '$1:$2'); const e = slowEnds.get(at) ?? [0, 0]; e[0]++; e[1] += ms; slowEnds.set(at, e); }
  };
  await new Promise((done, fail) => {
    const tick = () => { try { tock(); } catch (e) { fail(new Error(`frame ${n}: ${e.stack ?? e}`)); } };
    const tock = () => {
      // One game step and one drawing per display frame, as on a 60 Hz screen.
      const t0 = performance.now();
      if (lastTick) gaps.push(t0 - lastTick);
      lastTick = t0;
      const raws = [cpus[0].input(game), cpus[1].input(game)];
      const t1 = performance.now();
      step(game, raws, world);
      renderer.notice(game, world);
      const t2 = performance.now();
      renderer.draw(game, world, opts);
      const t3 = performance.now();
      rows.push([t1 - t0, t2 - t1, t3 - t2, `${game.players[0].state} / ${game.players[1].state} · ${game.projectiles.length} shots · f${game.frame}`]);
      if (game.match.phase === 'end') game = createGame(world);
      if (++n < frames) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
  const col = (i) => rows.map((r) => r[i]).sort((a, b) => a - b);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const stat = (a) => ({ avg: +(sum(a) / a.length).toFixed(2), worst5: +(sum(a.slice(-Math.ceil(a.length / 20))) / Math.ceil(a.length / 20)).toFixed(2), max: +a[a.length - 1].toFixed(2) });
  const slow = rows.map((r, i) => [r[2], i, r[3]]).sort((a, b) => b[0] - a[0]).slice(0, 12).map(([ms, i, what]) => `${ms.toFixed(1)} ms  frame ${i}  ${what}`);
  ctx0.drawImage = real; ctx0.restore = realRestore;
  const ends = [...slowEnds.entries()].sort((a, b) => b[1][1] - a[1][1]).slice(0, 8).map(([at, [c, ms]]) => `${Math.round(ms)} ms in all, ${c} times: ${at}`);
  const pics = slowPics.sort((a, b) => b[0] - a[0]).slice(0, 25).map(([ms, i, what]) => `${ms.toFixed(1)} ms  frame ${i}  ${what}`);
  return { left: renderer.warmLeft(), missed: renderer.warmMissed().slice(0, 12).map(([k, n]) => `${k} x${n}`), held: renderer.warmHeld(), ends, late: [gaps.filter((g) => g > 21).length, gaps.filter((g) => g > 38).length, Math.round(Math.max(...gaps))], pics, picCount: slowPics.length, cpu: stat(col(0)), step: stat(col(1)), draw: stat(col(2)), over8: rows.filter((r) => r[2] > 8).length, over16: rows.filter((r) => r[0] + r[1] + r[2] > 16).length, slow };
};

let exit = 0;
try {
  let target = null;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch('http://127.0.0.1:9391/json')).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
  }
  if (!target) throw new Error('the browser did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Inspector.targetCrashed') { console.log('ERROR the page crashed (out of memory?)'); chrome.kill(); process.exit(1); } if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Page.enable');
  await send('Inspector.enable');
  await send('Page.navigate', { url: `${URL0}/scripts/camera-shots.html` });
  await sleep(1500);
  const input = { stageId: opt('stage', 'sheol-circuit'), p1: opt('p1', 'avner'), p2: opt('p2', 'neta'), frames: Number(opt('frames', 3000)), pal2: Number(opt('pal2', 1)), wait: args.includes('--wait'), nowarm: args.includes('--nowarm'), noshock: args.includes('--noshock'), nohud: args.includes('--nohud') }; // --wait: start only once every sheet is ready (the steady state)
  const set = await send('Runtime.evaluate', { expression: `(${PAGE})(${JSON.stringify(input)})`, awaitPromise: true, returnByValue: true });
  if (set.result.exceptionDetails) throw new Error(JSON.stringify(set.result.exceptionDetails).slice(0, 1500));
  console.log(`sheets still being got ready when the match began: ${set.result.result.value}`);
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 200 });
  await send('Profiler.start');
  const res = await send('Runtime.evaluate', { expression: `(${RUN})(${JSON.stringify(input)})`, awaitPromise: true, returnByValue: true });
  const prof = (await send('Profiler.stop')).result.profile;
  if (res.result.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails).slice(0, 1500));
  const r = res.result.result.value;
  console.log(`${input.p1} vs ${input.p2} on ${input.stageId}, ${input.frames} frames`);
  console.log('cpu thinking (both)', r.cpu, '\nrules step         ', r.step, '\ndrawing            ', r.draw);
  console.log(`frames whose drawing took over 8 ms: ${r.over8}; whole frames over 16 ms: ${r.over16}`);
  console.log(`screen frames that came late (over 21 ms after the last): ${r.late[0]}; very late (over 38 ms): ${r.late[1]}; longest wait ${r.late[2]} ms`);
  console.log('slowest drawings:\n  ' + r.slow.join('\n  '));
  console.log(`single pictures that took over 2 ms to draw: ${r.picCount}\n  ` + r.pics.join('\n  '));
  // Self time per function.
  const self = new Map(), dt = prof.timeDeltas, byId = new Map(prof.nodes.map((n) => [n.id, n]));
  prof.samples.forEach((s, i) => {
    const n = byId.get(s), f = n.callFrame, k = `${f.functionName || '(anonymous)'}  ${f.url.split('/').slice(-1)[0].split('?')[0]}:${f.lineNumber + 1}`;
    self.set(k, (self.get(k) || 0) + (dt[i] || 0));
  });
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  console.log(`ready copies held at the end: ${r.held} MB, ${r.left} sheets still waiting; sheets drawn without ready copies: ${r.missed.join(', ') || 'none'}`);
  if (r.ends.length) console.log('slow ends of a clip or blend:\n  ' + r.ends.join('\n  '));
  console.log('where the time went (share of the whole run):');
  for (const [k, v] of [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, Number(opt('top', 28)))) console.log(`  ${((100 * v) / total).toFixed(1).padStart(5)}%  ${k}`);
  ws.close();
} catch (e) { exit = 1; console.log('ERROR', String(e.message ?? e).slice(0, 2000)); }
chrome.kill();
await sleep(500);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* still letting go of it */ }
process.exit(exit);
