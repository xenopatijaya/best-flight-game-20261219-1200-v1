// Headless playtest + screenshot staging via Chrome DevTools Protocol.
//   node tests/playtest.mjs           full playtest, console errors counted
//   node tests/playtest.mjs --shots   also write screenshots/*.jpg 1280x720
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME
  ?? join(homedir(), '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const PORT = 8947, DBG = 9347;
const root = new URL('..', import.meta.url).pathname;
const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: root, stdio: 'ignore' });
const chrome = spawn(CHROME, ['--headless', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${DBG}`, '--remote-debugging-address=127.0.0.1',
  '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, msgId = 0;
const pending = new Map(), consoleErrors = [];
function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => pending.set(id, resolve));
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
}
async function navigate(url) { await send('Page.navigate', { url }); await sleep(1100); }
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
  mkdirSync(join(root, 'screenshots'), { recursive: true });
  const buf = Buffer.from(r.result.data, 'base64');
  writeFileSync(join(root, 'screenshots', name), buf);
  console.log(`shot ${name}: ${buf.length} bytes`);
  return buf.length;
}
try {
  let targets = null;
  for (let i = 0; i < 40 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${DBG}/json`)).json(); } catch { await sleep(400); }
  }
  if (!targets) throw new Error('chrome devtools never came up');
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
      consoleErrors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    if (m.method === 'Runtime.exceptionThrown')
      consoleErrors.push(m.params.exceptionDetails?.exception?.description ?? 'exception');
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')
      consoleErrors.push(m.params.entry.text);
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const base = `http://127.0.0.1:${PORT}/`;
  let checks = 0;
  const check = (name, cond) => { checks++; console.log(`${cond ? 'ok' : 'FAIL'} ${checks} - ${name}`); if (!cond) process.exitCode = 1; };

  await navigate(base);
  check('menu title SOLSTICE POST', await evaluate(`document.querySelector('h1').textContent.includes('SOLSTICE')`));
  check('7 sortie cards', await evaluate(`document.querySelectorAll('.card').length`) === 7);
  check('5 plane cards', await evaluate(`document.querySelectorAll('.plane').length`) === 5);
  check('4 refit chips', await evaluate(`document.querySelectorAll('.refit').length`) === 4);
  await evaluate(`document.getElementById('btn-how').click()`);
  check('howto opens', await evaluate(`!document.getElementById('howto').classList.contains('hidden')`));
  await evaluate(`document.getElementById('btn-how-close').click()`);
  await evaluate(`document.querySelectorAll('.card')[1].click()`);
  await evaluate(`document.getElementById('btn-fly').click()`);
  await sleep(1600);
  check('drop sortie flying', await evaluate(`window.__game.state().screen`) === 'play');
  const y1 = await evaluate(`window.__game.state().y`);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))`);
  await sleep(700);
  check('plane airborne & moving', (await evaluate(`window.__game.state().speed`)) > 30 && y1 > 100);
  await evaluate(`window.__game.toMenu()`);
  await evaluate(`document.querySelectorAll('.card')[0].click(); document.getElementById('btn-fly').click()`);
  await sleep(1400);
  check('ring sortie flying', await evaluate(`window.__game.state().screen`) === 'play');
  await evaluate(`window.__game.toMenu()`);
  await evaluate(`document.querySelectorAll('.card')[4].click(); document.getElementById('btn-fly').click()`);
  await sleep(1500);
  check('aurora photo sortie flying', await evaluate(`window.__game.state().screen`) === 'play');
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))`);
  await sleep(400);
  check('shutter fired, still flying', await evaluate(`window.__game.state().screen`) === 'play');
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP'}))`);
  check('pause overlay', await evaluate(`!document.getElementById('paused').classList.contains('hidden')`));
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP'})); window.__game.toMenu()`);
  await evaluate(`document.querySelectorAll('.card')[5].click(); document.querySelectorAll('.plane')[4].click(); document.getElementById('btn-fly').click()`);
  await sleep(1500);
  check('pinewood fire sortie flying', await evaluate(`window.__game.state().screen`) === 'play');
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}))`);
  await sleep(300);
  check('flaps toggle on', await evaluate(`window.__game.state().flaps`) === true);
  check('engine heat tracked', typeof await evaluate(`window.__game.state().heat`) === 'number');
  await evaluate(`window.__game.toMenu()`);
  await evaluate(`document.querySelectorAll('.card')[6].click(); document.getElementById('btn-fly').click()`);
  await sleep(1500);
  check('lantern grand tour flying', await evaluate(`window.__game.state().screen`) === 'play');

  if (process.argv.includes('--shots')) {
    const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
    for (const s of shots) {
      await navigate(base + s.query);
      await sleep(500);
      const bytes = await shot(s.name);
      check(`${s.name} <= 256KiB`, bytes <= 262144);
    }
  }
  check('0 console errors', consoleErrors.length === 0);
  if (consoleErrors.length) console.log(consoleErrors.join('\n'));
  console.log(`playtest: ${checks} checks, ${consoleErrors.length} console errors`);
} finally {
  chrome.kill(); server.kill();
}
