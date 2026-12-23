// Screenshots every card as GitHub draws it: at the README's measured width, on GitHub's page colour.
// Usage: node tools/shoot.mjs <out-dir> [t]   t = seconds to wait before the shot (default 6, after every animation)
// Needs Chrome. Writes <variant>-<theme>.png: the cards in README order, one under another.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [outDir = join(root, 'shots'), wait = '6'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const WIDTH = { phone: 308, medium: 590, wide: 846 };  // the README at 390, 1024 and 1280 px windows
const PAGE = { dark: '#0d1117', light: '#ffffff' };
const CARDS = ['hero', 'kinsync', 'reflex', 'flood', 'access', 'stack'];
const port = 9500 + Math.floor(Math.random() * 400);
const chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'shoot-'))}`,
  process.env.CALM ? '--force-prefers-reduced-motion' : '--force-prefers-no-reduced-motion', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((go) => setTimeout(go, ms));
try {
  let target;
  for (let i = 0; i < 50 && !target; i += 1) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ } }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((go) => ws.addEventListener('open', go));
  let id = 0;
  const call = (method, params = {}) => new Promise((go) => { const me = ++id; const on = (e) => { const m = JSON.parse(e.data); if (m.id === me) { ws.removeEventListener('message', on); go(m.result); } }; ws.addEventListener('message', on); ws.send(JSON.stringify({ id: me, method, params })); });
  const work = mkdtempSync(join(tmpdir(), 'shoot-page-'));
  for (const [v, w] of Object.entries(WIDTH)) {
    for (const [theme, bg] of Object.entries(PAGE)) {
      const imgs = CARDS.map((c) => `<img src="${pathToFileURL(join(root, 'img', `${c}-${v}.svg`)).href}" style="display:block;width:${w}px;margin:0 0 16px">`).join('')
        + `<p><img src="${pathToFileURL(join(root, 'img', 'linkedin.svg')).href}" height="44"> <img src="${pathToFileURL(join(root, 'img', 'email.svg')).href}" height="44"></p>`;
      const file = join(work, `${v}-${theme}.html`);
      // The page's colour scheme picks each picture's theme, as GitHub's does.
      writeFileSync(file, `<!doctype html><html style="color-scheme:${theme}"><body style="margin:0;padding:16px;background:${bg};width:${w}px">${imgs}</body></html>`);
      // Tall enough to hold every card: Chrome pauses the animation of a picture that is off screen.
      await call('Emulation.setDeviceMetricsOverride', { width: w + 32, height: 6000, deviceScaleFactor: 1, mobile: false });
      await call('Page.navigate', { url: pathToFileURL(file).href });
      await sleep(Number(wait) * 1000);
      const height = (await call('Runtime.evaluate', { expression: 'document.body.getBoundingClientRect().height', returnByValue: true })).result.value;
      const shot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: w + 32, height: Math.ceil(height), scale: 1 } });
      writeFileSync(join(outDir, `${v}-${theme}.png`), Buffer.from(shot.data, 'base64'));
      console.log(`${v}-${theme}.png`, Math.ceil(height));
    }
  }
} finally { chrome.kill(); }
