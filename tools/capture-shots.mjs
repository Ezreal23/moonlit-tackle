// capture-shots.mjs — render the four screenshot scenes in headless Chrome.
// One job: drive Chrome over CDP, wait for window.__shotReady, save JPEGs.
// Run: node tools/capture-shots.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const outDir = join(root, 'screenshots');
mkdirSync(outDir, { recursive: true });

const SCENES = [
  ['01-cover.jpg', 'cover'],
  ['02-fight.jpg', 'fight'],
  ['03-catch.jpg', 'catch'],
  ['04-shop.jpg', 'shop'],
];
const PORT = 9224;

const chrome = spawn('/opt/meta-chromium/chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  '--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt',
  '--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6',
  `--remote-debugging-port=${PORT}`,
  '--window-size=1200,750',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDebugger() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('Chrome debugging port never came up');
}

async function main() {
  const wsUrl = await waitForDebugger();
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  // Exact 1200x750 viewport so the canvas fills the frame edge to edge.
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1200, height: 750, deviceScaleFactor: 1, mobile: false,
  });

  for (const [name, scene] of SCENES) {
    const url = pathToFileURL(join(root, 'game', 'index.html'));
    url.search = `?shot=${scene}&seed=20261213`;
    await send('Page.navigate', { url: url.href });
    let ready = false;
    for (let i = 0; i < 80 && !ready; i++) {
      const { result } = await send('Runtime.evaluate', {
        expression: 'window.__shotReady === true', returnByValue: true,
      });
      ready = result.value === true;
      if (!ready) await sleep(150);
    }
    if (!ready) throw new Error(`scene ${scene} never set __shotReady`);
    await sleep(120); // let fonts/layout settle before the shutter
    const { data } = await send('Page.captureScreenshot', {
      format: 'jpeg', quality: 85,
      clip: { x: 0, y: 0, width: 1200, height: 750, scale: 1 },
      captureBeyondViewport: false,
    });
    const bytes = Buffer.from(data, 'base64');
    writeFileSync(join(outDir, name), bytes);
    console.log(`${name}: ${bytes.length} bytes`);
    if (bytes.length > 256 * 1024) throw new Error(`${name} exceeds 256 KiB`);
  }
  ws.close();
}

main()
  .then(() => { chrome.kill(); })
  .catch((err) => { console.error(err); chrome.kill(); process.exit(1); });
