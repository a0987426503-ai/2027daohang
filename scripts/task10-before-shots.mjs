import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { spawn } from 'node:child_process';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const shotDir = path.join(root, 'qa-output', 'task10-screenshots-before');
fs.mkdirSync(shotDir, { recursive: true });

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('dist/index.html missing — cannot capture before screenshots');
}

const CHROME = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('No Chrome/Edge binary found');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};

function startStaticServer(serveRoot) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const cleanPath = decodeURIComponent(reqUrl.pathname);
      let filePath = path.join(serveRoot, cleanPath);
      if (cleanPath.endsWith('/')) filePath = path.join(filePath, 'index.html');
      else if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.setHeader('Content-Type', MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream');
        res.statusCode = 200;
        fs.createReadStream(filePath).pipe(res);
        return;
      }
      res.statusCode = 404;
      res.end('Not Found');
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dh-t10-before-'));
  const proc = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', '--disable-gpu',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    `--user-data-dir=${userDataDir}`, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome timeout')), 15000);
    proc.stderr.on('data', (c) => {
      stderr += c.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`Chrome exit ${code}`)); });
  });
  const port = new URL(wsUrl).port;
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    }
  });
  return {
    send: (m, p = {}) => new Promise((res, rej) => {
      const id = nextId++;
      pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method: m, params: p }));
    }),
    close: async () => {
      try { ws.close(); } catch {}
      try { proc.kill('SIGTERM'); } catch {}
      await new Promise((r) => setTimeout(r, 300));
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    }
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function shot(cdp, outFile, fullPage = false) {
  let clip;
  if (fullPage) {
    const m = await cdp.send('Page.getLayoutMetrics');
    clip = { x: 0, y: 0, width: Math.ceil(m.contentSize.width), height: Math.min(Math.ceil(m.contentSize.height), 4500), scale: 1 };
  }
  const res = await cdp.send('Page.captureScreenshot', fullPage ? { format: 'png', clip, captureBeyondViewport: true } : { format: 'png' });
  fs.writeFileSync(outFile, Buffer.from(res.data, 'base64'));
}

const { server, baseUrl } = await startStaticServer(distDir);
const cdp = await launchChrome();
const measurements = [];

try {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  const jobs = [
    { route: '/', vp: [1440, 900], file: 'before-home-1440.png', fullPage: true },
    { route: '/', vp: [1920, 1080], file: 'before-home-1920.png', fullPage: false },
    { route: '/', vp: [390, 844], file: 'before-home-390.png', fullPage: false },
    { route: '/nodes/', vp: [1440, 900], file: 'before-nodes-1440.png', fullPage: true },
    { route: '/nodes/huanqiuti/', vp: [1440, 900], file: 'before-huanqiuti-1440.png', fullPage: true },
    { route: '/compare/', vp: [1440, 900], file: 'before-compare-1440.png', fullPage: false },
    { route: '/nodes/tiziyun/', vp: [1440, 900], file: 'before-tiziyun-1440.png', fullPage: false }
  ];

  for (const j of jobs) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: j.vp[0], height: j.vp[1], deviceScaleFactor: 1, mobile: j.vp[0] < 768
    });
    await cdp.send('Page.navigate', { url: `${baseUrl}${j.route}` });
    await sleep(450);
    const evalRes = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const vw = window.innerWidth;
        const nav = document.querySelector('.dh-nav-desktop');
        const brand = document.querySelector('.dh-brand');
        const header = document.querySelector('.dh-header');
        const nr = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect() : null;
        const br = brand ? brand.getBoundingClientRect() : null;
        const hr = header ? header.getBoundingClientRect() : null;
        const firstPrice = document.querySelector('.dh-folio-price')?.textContent?.trim() || null;
        return {
          vw,
          navCenter: nr ? Number(((nr.left + nr.right) / 2).toFixed(2)) : null,
          vpCenter: Number((vw / 2).toFixed(2)),
          offsetFromCenter: nr ? Number((((nr.left + nr.right) / 2) - vw / 2).toFixed(2)) : null,
          navLeft: nr ? Number(nr.left.toFixed(1)) : null,
          navRight: nr ? Number(nr.right.toFixed(1)) : null,
          brandRight: br ? Number(br.right.toFixed(1)) : null,
          headerHeight: hr ? Number(hr.height.toFixed(1)) : null,
          firstPrice
        };
      })()`,
      returnByValue: true
    });
    const m = evalRes.result.value;
    measurements.push({ route: j.route, vp: `${j.vp[0]}x${j.vp[1]}`, file: j.file, ...m });
    await shot(cdp, path.join(shotDir, j.file), j.fullPage);
    console.log(`${j.file}: offset=${m.offsetFromCenter}px, nav=[${m.navLeft}, ${m.navRight}], brandRight=${m.brandRight}, firstPrice=${m.firstPrice}`);
  }
  fs.writeFileSync(path.join(shotDir, 'before-metrics.json'), JSON.stringify(measurements, null, 2), 'utf8');
} finally {
  await cdp.close();
  server.close();
}
