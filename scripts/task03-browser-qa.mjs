import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { spawn } from 'node:child_process';

const root = process.cwd();
const parentRoot = 'D:\\公司赞助';
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'qa-output');
const shotDir = path.join(outDir, 'task03-screenshots');
const histShotDir = path.join(shotDir, 'historical');
fs.mkdirSync(histShotDir, { recursive: true });

const CHROME = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('No Chrome/Edge binary found');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.pf_meta': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pagefind': 'application/octet-stream'
};

function parseCfHeaders(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const rules = [];
  let cur = null;
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.replace(/\r$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      cur = { pattern: line.trim(), headers: {} };
      rules.push(cur);
    } else if (cur) {
      const idx = line.indexOf(':');
      if (idx > 0) {
        cur.headers[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    }
  }
  return rules;
}

function matchPattern(pattern, urlPath) {
  if (pattern === '/*') return true;
  if (pattern.endsWith('/*')) return urlPath.startsWith(pattern.slice(0, -1));
  return urlPath === pattern;
}

function startStaticServer(serveRoot, headerRules = []) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const cleanPath = decodeURIComponent(reqUrl.pathname);

      for (const r of headerRules) {
        if (matchPattern(r.pattern, cleanPath)) {
          for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v);
        }
      }

      let filePath = path.join(serveRoot, cleanPath);
      if (cleanPath.endsWith('/')) filePath = path.join(filePath, 'index.html');
      else if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      } else if (!fs.existsSync(filePath) && fs.existsSync(filePath + '.html')) {
        filePath = filePath + '.html';
      }

      // Prevent traversal
      if (!path.resolve(filePath).startsWith(path.resolve(serveRoot))) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
        res.statusCode = 200;
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      const fallback404 = path.join(serveRoot, '404.html');
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      if (fs.existsSync(fallback404)) fs.createReadStream(fallback404).pipe(res);
      else res.end('Not Found');
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dh-cdp-'));
  const proc = spawn(CHROME, [
    '--headless=new',
    '--remote-debugging-port=0',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-sync',
    '--hide-scrollbars=false',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome startup timeout: ' + stderr)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}): ${stderr}`));
    });
  });

  // Connect to first page target
  const port = new URL(wsUrl).port;
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const pageTarget = targets.find((t) => t.type === 'page');
  if (!pageTarget) throw new Error('No page target');

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
      else res(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((res, rej) => {
      pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  function on(method, fn) {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(fn);
  }
  function clearListeners() {
    listeners.clear();
  }
  async function close() {
    try { ws.close(); } catch { /* ignore */ }
    try { proc.kill('SIGTERM'); } catch { /* ignore */ }
    await new Promise((r) => setTimeout(r, 400));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  return { send, on, clearListeners, close };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function saveShot(cdp, outFile, { fullPage = false } = {}) {
  let clip;
  if (fullPage) {
    const metrics = await cdp.send('Page.getLayoutMetrics');
    const content = metrics.cssContentSize || metrics.contentSize;
    clip = { x: 0, y: 0, width: Math.ceil(content.width), height: Math.min(Math.ceil(content.height), 9000), scale: 1 };
  }
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: fullPage,
    ...(clip ? { clip } : {})
  });
  fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
}

async function evalJs(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) {
    throw new Error('JS eval error: ' + JSON.stringify(res.exceptionDetails));
  }
  return res.result.value;
}

const BANNED_PROD_TERMS = [
  '试生产', '首轮10篇', '首轮 10 篇', 'A001', 'A010', '第1批', '第2批', '第3批', '第4批',
  '批次编号', '技术分片', '分片编号', '内部QA', '内部 QA', 'QA状态', 'QA 状态',
  '待生产', '待验收', '未生产', '待发布', 'TASK 01', 'TASK 02', 'TASK 03', 'SSOT'
];

const VIEWPORTS = [
  { w: 320, h: 640, mobile: true },
  { w: 375, h: 812, mobile: true },
  { w: 390, h: 844, mobile: true },
  { w: 430, h: 932, mobile: true },
  { w: 768, h: 1024, mobile: false },
  { w: 1024, h: 768, mobile: false },
  { w: 1440, h: 900, mobile: false },
  { w: 1920, h: 1080, mobile: false }
];

const PAGES = [
  '/',
  '/nodes/',
  '/compare/',
  '/articles/',
  '/qa/',
  '/standards/',
  '/search/',
  '/nodes/huanqiuti/',
  '/nodes/jilianyun/',
  '/about/',
  '/contact/',
  '/this-page-does-not-exist/'
];

const headerRules = parseCfHeaders(path.join(distDir, '_headers'));
const mainSrv = await startStaticServer(distDir, headerRules);
const cdp = await launchChrome();

const consoleErrors = [];
const pageExceptions = [];
const cspViolations = [];
const failedRequests = [];
const capturedHeaders = {};
const wasmRequests = [];

await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Network.enable');
await cdp.send('Log.enable');

let curTag = '';
cdp.on('Log.entryAdded', (p) => {
  const e = p.entry || {};
  if (e.level === 'error') {
    const txt = `[${e.source}] ${e.text}`;
    consoleErrors.push({ page: curTag, text: txt });
    if (/content security policy|csp|wasm-unsafe-eval|compileerror/i.test(txt)) {
      cspViolations.push({ page: curTag, source: 'browser-log', text: txt });
    }
  }
});
cdp.on('Runtime.consoleAPICalled', (p) => {
  if (p.type === 'error') {
    const txt = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
    consoleErrors.push({ page: curTag, text: txt });
    if (/content security policy|csp|wasm-unsafe-eval|compileerror/i.test(txt)) {
      cspViolations.push({ page: curTag, source: 'console', text: txt });
    }
  }
});
cdp.on('Runtime.exceptionThrown', (p) => {
  pageExceptions.push({ page: curTag, text: p.exceptionDetails?.text || 'exception' });
});
cdp.on('Network.responseReceived', (p) => {
  const u = p.response.url;
  const st = p.response.status;
  if (u.startsWith(mainSrv.baseUrl)) {
    const rel = u.slice(mainSrv.baseUrl.length);
    if (rel === '/' || rel === '/search/' || rel.includes('.wasm') || rel.includes('pagefind.js')) {
      capturedHeaders[rel] = { status: st, headers: p.response.headers };
    }
    if (rel.includes('.wasm') || rel.includes('pagefind')) {
      wasmRequests.push({ url: rel, status: st, mimeType: p.response.mimeType });
    }
    if (st >= 400 && !curTag.startsWith('/this-page-does-not-exist/')) {
      failedRequests.push({ page: curTag, url: rel, status: st });
    }
  }
});

const viewportResults = [];
const pageSummaries = [];

console.log(`CHROME_SERVER=${mainSrv.baseUrl}`);

for (const pg of PAGES) {
  const is404 = pg === '/this-page-does-not-exist/';
  const vpRows = [];
  for (const vp of VIEWPORTS) {
    curTag = `${pg}@${vp.w}x${vp.h}`;
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.mobile
    });
    await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}${pg}` });
    await sleep(300);

    // Register CSP event listener inside page on first run
    const probe = await evalJs(cdp, `(() => {
      const htmlEl = document.documentElement;
      const body = document.body;
      const overflowPx = Math.max(0, htmlEl.scrollWidth - htmlEl.clientWidth);
      const h1s = Array.from(document.querySelectorAll('h1')).filter(el => {
        const st = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0 && el.innerText.trim().length > 0;
      });
      const imgs = Array.from(document.querySelectorAll('img')).map(i => ({
        src: i.getAttribute('src'),
        ok: i.complete && i.naturalWidth > 0,
        nw: i.naturalWidth, nh: i.naturalHeight
      }));
      const txt = body.innerText || '';
      const bannedHits = ${JSON.stringify(BANNED_PROD_TERMS)}.filter(t => txt.includes(t));
      const rssHits = /\\bRSS\\b|rss\\.xml|sitemap|网站地图|站点地图/i.test(txt);
      const hqtNavHits = /环球梯专题|环球梯专栏|环球梯专区|环球梯核心主推/.test(txt);
      const footerSecs = document.querySelectorAll('footer section').length;
      const headerLinks = Array.from(document.querySelectorAll('header a')).map(a => ({
        text: (a.textContent || '').trim(),
        href: a.getAttribute('href'),
        vis: getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().width > 0
      }));
      const desktopArt = headerLinks.some(l => l.href === '/articles/' && l.vis);
      const desktopQa = headerLinks.some(l => l.href === '/qa/' && l.vis);
      const mnavToggle = document.querySelector('.dh-mnav summary');
      const mnavVisible = mnavToggle ? (mnavToggle.getBoundingClientRect().width > 0) : false;
      const bodyStyle = getComputedStyle(body);
      const h1Style = h1s[0] ? getComputedStyle(h1s[0]) : null;
      return {
        title: document.title,
        overflowPx,
        scrollW: htmlEl.scrollWidth,
        clientW: htmlEl.clientWidth,
        h1Count: h1s.length,
        h1Text: h1s[0]?.innerText.trim().slice(0, 60) || '',
        bodyFontSize: bodyStyle.fontSize,
        bodyLineHeight: bodyStyle.lineHeight,
        h1FontSize: h1Style?.fontSize || '',
        brokenImgs: imgs.filter(i => !i.ok).length,
        imgCount: imgs.length,
        bannedHits,
        rssHits,
        hqtNavHits,
        footerSecs,
        desktopArt,
        desktopQa,
        mnavVisible,
        hasTgInFooter: (document.querySelector('footer')?.innerText || '').includes('@swbl1100'),
        hasTgInHeader: (document.querySelector('header')?.innerText || '').includes('@swbl1100'),
        hasOldAce: txt.includes('@ace668811')
      };
    })()`);

    vpRows.push({ vp: `${vp.w}x${vp.h}`, ...probe });
    viewportResults.push({ page: pg, vp: `${vp.w}x${vp.h}`, is404, ...probe });

    // Capture screenshots for homepage at ALL 8 viewports (viewport-fold for crisp sheets, plus full-page copies)
    if (pg === '/') {
      await saveShot(cdp, path.join(shotDir, `home-${vp.w}x${vp.h}.png`), { fullPage: false });
      if (vp.w === 1440) {
        await saveShot(cdp, path.join(shotDir, `home-1440-above-fold.png`), { fullPage: false });
        await saveShot(cdp, path.join(shotDir, `home-1440-full.png`), { fullPage: true });
        // Scroll to footer
        await evalJs(cdp, `window.scrollTo(0, document.body.scrollHeight)`);
        await sleep(150);
        await saveShot(cdp, path.join(shotDir, `footer-1440.png`), { fullPage: false });
      }
      if (vp.w === 390) {
        await saveShot(cdp, path.join(shotDir, `home-390-full.png`), { fullPage: true });
      }
    }
    // Capture key pages at 1440 (fullPage) + 390 (above fold) + 320 (above fold)
    const slug = pg === '/' ? 'home' : pg.replace(/^\/|\/$/g, '').replace(/\//g, '-');
    if (pg !== '/' && ['/nodes/', '/compare/', '/articles/', '/qa/', '/standards/', '/search/', '/nodes/huanqiuti/', '/nodes/jilianyun/', '/this-page-does-not-exist/'].includes(pg)) {
      if (vp.w === 1440) {
        await saveShot(cdp, path.join(shotDir, `${slug}-1440.png`), { fullPage: pg !== '/qa/' });
        if (pg === '/qa/') await saveShot(cdp, path.join(shotDir, `${slug}-1440-fold.png`), { fullPage: false });
      } else if (vp.w === 390) {
        await saveShot(cdp, path.join(shotDir, `${slug}-390.png`), { fullPage: false });
      } else if (vp.w === 320 && ['/nodes/', '/articles/', '/qa/', '/compare/'].includes(pg)) {
        await saveShot(cdp, path.join(shotDir, `${slug}-320.png`), { fullPage: false });
      }
    }
  }
  pageSummaries.push({
    page: pg,
    maxOverflowPx: Math.max(...vpRows.map((r) => r.overflowPx)),
    allSingleH1: vpRows.every((r) => r.h1Count === 1),
    zeroBannedHits: vpRows.every((r) => r.bannedHits.length === 0),
    zeroRssSitemap: vpRows.every((r) => !r.rssHits),
    zeroHqtNav: vpRows.every((r) => !r.hqtNavHits),
    zeroBrokenImgs: vpRows.every((r) => r.brokenImgs === 0)
  });
}

// Interactive tests
const interactions = {};

// 1) Mobile nav open/close at 320x640 and 390x844
for (const vp of [{ w: 320, h: 640 }, { w: 390, h: 844 }]) {
  curTag = `interaction:mnav@${vp.w}`;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: true });
  await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/` });
  await sleep(250);
  const res = await evalJs(cdp, `(() => {
    const sum = document.querySelector('.dh-mnav summary');
    sum.click();
    const open = document.querySelector('.dh-mnav').open;
    const links = Array.from(document.querySelectorAll('.dh-mnav-panel a')).map(a => {
      const r = a.getBoundingClientRect();
      return { text: a.textContent.trim(), href: a.getAttribute('href'), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
    });
    const ov = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
    return { open, links, overflowPx: ov, hasArticles: links.some(l=>l.href==='/articles/'), hasQa: links.some(l=>l.href==='/qa/'), maxRight: Math.max(...links.map(l=>l.right)) };
  })()`);
  await saveShot(cdp, path.join(shotDir, `mobile-nav-open-${vp.w}.png`), { fullPage: false });
  interactions[`mnav_${vp.w}`] = res;
}

// 2) FAQ toggle on /
curTag = 'interaction:home-faq';
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/` });
await sleep(250);
interactions.homeFaqToggle = await evalJs(cdp, `(() => {
  const d = document.querySelector('.dh-faq-item');
  const sum = d.querySelector('summary');
  sum.click();
  const ans = d.querySelector('.dh-answer');
  return { open: d.open, ansHeight: Math.round(ans.getBoundingClientRect().height), textLen: ans.innerText.trim().length };
})()`);

// 3) /qa/ search & group filter
curTag = 'interaction:qa-filter';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/qa/` });
await sleep(250);
interactions.qaFilter = await evalJs(cdp, `(() => {
  const q = document.getElementById('qa-q');
  const count = document.getElementById('qa-count');
  const before = count.textContent;
  q.value = 'HQ66';
  q.dispatchEvent(new Event('input', { bubbles: true }));
  const afterHq = count.textContent;
  q.value = '';
  q.dispatchEvent(new Event('input', { bubbles: true }));
  const grp = document.getElementById('qa-group');
  grp.value = '环球梯';
  grp.dispatchEvent(new Event('change', { bubbles: true }));
  const afterGrp = count.textContent;
  return { before, afterHq, afterGrp };
})()`);

// 4) /compare/ calculator & cycle filter
curTag = 'interaction:compare';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/compare/` });
await sleep(250);
interactions.compareTool = await evalJs(cdp, `(() => {
  const p = document.getElementById('calc-price');
  const g = document.getElementById('calc-gb');
  const c = document.getElementById('calc-cycle');
  const out = document.getElementById('calc-out');
  p.value = '96'; g.value = '60'; c.value = '12';
  c.dispatchEvent(new Event('input', { bubbles: true }));
  const calcRes = out.textContent;
  const cyc = document.getElementById('tier-cycle');
  cyc.value = 'onetime';
  cyc.dispatchEvent(new Event('change', { bubbles: true }));
  const onetimeCount = document.getElementById('tier-visible-count').textContent;
  return { calcRes, onetimeCount };
})()`);

// 5) /nodes/ protocol filter
curTag = 'interaction:nodes-filter';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/nodes/` });
await sleep(250);
interactions.nodesFilter = await evalJs(cdp, `(() => {
  const proto = document.getElementById('node-filter-proto');
  proto.value = 'Trojan';
  proto.dispatchEvent(new Event('change', { bubbles: true }));
  return { trojanCount: document.getElementById('node-filter-count').textContent };
})()`);

// 6) /search/ real Pagefind + CSP WASM test
curTag = 'interaction:pagefind-csp';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/search/` });
await sleep(300);
await evalJs(cdp, `(() => {
  window.__cspEvents = [];
  document.addEventListener('securitypolicyviolation', (e) => {
    window.__cspEvents.push({ violated: e.violatedDirective, blocked: e.blockedURI });
  });
  const inp = document.getElementById('pf-input');
  inp.value = '环球梯';
  document.getElementById('pf-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
})()`);
await sleep(1600);
interactions.pagefindSearch = await evalJs(cdp, `(() => {
  const status = document.getElementById('pf-status').textContent;
  const cards = Array.from(document.querySelectorAll('#pf-results article')).map(el => el.querySelector('a')?.textContent || '');
  return { status, resultCount: cards.length, topResults: cards.slice(0, 5), cspEvents: window.__cspEvents || [] };
})()`);
await saveShot(cdp, path.join(shotDir, `search-pagefind-results-1440.png`), { fullPage: false });

// 7) Verify real header navigation clicks (/articles/ and /qa/)
curTag = 'interaction:nav-click';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/` });
await sleep(200);
await evalJs(cdp, `document.querySelector('.dh-nav-desktop a[href="/articles/"]').click()`);
await sleep(300);
const navArtUrl = await evalJs(cdp, `location.pathname`);
await evalJs(cdp, `document.querySelector('.dh-nav-desktop a[href="/qa/"]').click()`);
await sleep(300);
const navQaUrl = await evalJs(cdp, `location.pathname`);
interactions.navClicks = { articlesPath: navArtUrl, qaPath: navQaUrl };

await mainSrv.server.close();

// 8) Capture TOP 10 historical sites read-only desktop (1440x900) & mobile (390x844)
const diffJson = JSON.parse(fs.readFileSync(path.join(outDir, 'template-and-content-diff.json'), 'utf8'));
const top10 = diffJson.top10TemplateMatches;
const histCaptures = [];
for (const entry of top10) {
  const hDist = path.join(parentRoot, entry.dir, 'dist');
  if (!fs.existsSync(path.join(hDist, 'index.html'))) {
    histCaptures.push({ dir: entry.dir, status: 'missing-dist' });
    continue;
  }
  const hSrv = await startStaticServer(hDist, []);
  try {
    curTag = `hist:${entry.dir}`;
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: `${hSrv.baseUrl}/` });
    await sleep(350);
    const deskFile = path.join(histShotDir, `${entry.dir}-1440.png`);
    await saveShot(cdp, deskFile, { fullPage: false });

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp.send('Page.navigate', { url: `${hSrv.baseUrl}/` });
    await sleep(250);
    const mobFile = path.join(histShotDir, `${entry.dir}-390.png`);
    await saveShot(cdp, mobFile, { fullPage: false });

    histCaptures.push({
      dir: entry.dir,
      status: 'captured',
      templatePct: entry.templateFingerprintPct,
      contentPct: entry.content8gramPct,
      desktopPng: path.relative(outDir, deskFile).replace(/\\/g, '/'),
      mobilePng: path.relative(outDir, mobFile).replace(/\\/g, '/')
    });
  } catch (err) {
    histCaptures.push({ dir: entry.dir, status: 'error', error: err.message });
  } finally {
    await hSrv.server.close();
  }
}

// 9) Build crisp labeled side-by-side PNG composites via Chrome CDP (no native image deps)
function toDataUrl(filePath) {
  return 'data:image/png;base64,' + fs.readFileSync(filePath).toString('base64');
}

async function renderComposite(html, outFile, width, height) {
  const tmpHtml = path.join(outDir, '_comp_tmp.html');
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: 'file:///' + tmpHtml.replace(/\\/g, '/') });
  await sleep(350);
  await saveShot(cdp, outFile, { fullPage: true });
  fs.rmSync(tmpHtml, { force: true });
}

const curDeskUrl = toDataUrl(path.join(shotDir, 'home-1440-above-fold.png'));
const curMobUrl = toDataUrl(path.join(shotDir, 'home-390x844.png'));

function makeSideBySideHtml(title, rows) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
    body{margin:0;padding:20px;background:#eceae6;font-family:sans-serif;color:#222;}
    h1{font-size:20px;margin:0 0 14px;}
    .row{display:grid;grid-template-columns:1fr 1fr 220px 220px;gap:10px;background:#fff;padding:10px;margin-bottom:12px;border:1px solid #ccc;border-radius:6px;align-items:start;}
    .cap{font-size:12px;font-weight:700;margin-bottom:4px;color:#444;}
    img{width:100%;height:auto;border:1px solid #ddd;display:block;}
  </style></head><body><h1>${title}</h1>` +
  rows.map((r) => `<div class="row">
    <div><div class="cap">本站 2027daohang.homes (1440)</div><img src="${curDeskUrl}"></div>
    <div><div class="cap">历史站 ${r.dir} (指纹 ${r.templatePct}% / 文本 ${r.contentPct}%)</div><img src="${toDataUrl(path.join(outDir, r.desktopPng))}"></div>
    <div><div class="cap">本站 390px</div><img src="${curMobUrl}"></div>
    <div><div class="cap">${r.dir} 390px</div><img src="${toDataUrl(path.join(outDir, r.mobilePng))}"></div>
  </div>`).join('') + `</body></html>`;
}

const capOk = histCaptures.filter((h) => h.status === 'captured');
if (capOk.length >= 5) {
  await renderComposite(
    makeSideBySideHtml('2027 节点导航站 vs TOP 1–5 最相似历史站（桌面 1440 + 移动 390）', capOk.slice(0, 5)),
    path.join(shotDir, 'top1-5-side-by-side.png'),
    1440, 2200
  );
}
if (capOk.length >= 10) {
  await renderComposite(
    makeSideBySideHtml('2027 节点导航站 vs TOP 6–10 最相似历史站（桌面 1440 + 移动 390）', capOk.slice(5, 10)),
    path.join(shotDir, 'top6-10-side-by-side.png'),
    1440, 2200
  );
}

// 8-viewport homepage contact sheet
const vpGridHtml = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
  body{margin:0;padding:18px;background:#eceae6;font-family:sans-serif;color:#222;}
  h1{font-size:18px;margin:0 0 12px;}
  .g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;}
  .c{background:#fff;border:1px solid #ccc;border-radius:5px;padding:8px;}
  .t{font-size:12px;font-weight:700;margin-bottom:4px;}
  img{width:100%;height:auto;max-height:360px;object-fit:contain;object-position:top;border:1px solid #eee;display:block;}
</style></head><body><h1>2027 节点导航站首页 — 8 视口实测截图总览</h1><div class="g">` +
VIEWPORTS.map((v) => `<div class="c"><div class="t">${v.w}×${v.h}</div><img src="${toDataUrl(path.join(shotDir, `home-${v.w}x${v.h}.png`))}"></div>`).join('') +
`</div></body></html>`;
await renderComposite(vpGridHtml, path.join(shotDir, 'home-8-viewports-sheet.png'), 1440, 900);

await cdp.close();

// Exclude historical console errors from main site report
const mainConsoleErrors = consoleErrors.filter((e) => !e.page.startsWith('hist:') && !e.page.startsWith('/this-page-does-not-exist/'));
const expected404Logs = consoleErrors.filter((e) => e.page.startsWith('/this-page-does-not-exist/'));
const mainPageExceptions = pageExceptions.filter((e) => !e.page.startsWith('hist:'));
const mainCspViolations = cspViolations.filter((e) => !e.page.startsWith('hist:'));
const mainFailedReqs = failedRequests.filter((e) => !e.page.startsWith('hist:'));

const report = {
  generatedAt: new Date().toISOString(),
  chromeBinary: CHROME,
  testMatrix: { pages: PAGES.length, viewports: VIEWPORTS.length, totalChecks: viewportResults.length },
  pageSummaries,
  interactions,
  capturedHeaders,
  wasmRequests,
  mainConsoleErrors,
  expected404Logs,
  mainPageExceptions,
  mainCspViolations,
  mainFailedReqs,
  historicalTop10: histCaptures,
  viewportResults
};
fs.writeFileSync(path.join(outDir, 'task03-browser-qa.json'), JSON.stringify(report, null, 2), 'utf8');

console.log('PAGE_SUMMARIES=' + JSON.stringify(pageSummaries));
console.log('INTERACTIONS=' + JSON.stringify(interactions));
console.log('WASM_REQS=' + JSON.stringify(wasmRequests));
console.log('MAIN_HEADERS_SEARCH=' + JSON.stringify((capturedHeaders['/search/'] || {}).headers || {}));
console.log('ERRORS=' + JSON.stringify({ console: mainConsoleErrors.length, exceptions: mainPageExceptions.length, csp: mainCspViolations.length, failedReqs: mainFailedReqs.length }));
console.log('HIST_CAPTURED=' + capOk.length + '/' + top10.length);

const anyFail =
  pageSummaries.some((s) => s.maxOverflowPx > 0 || !s.allSingleH1 || !s.zeroBannedHits || !s.zeroRssSitemap || !s.zeroHqtNav || !s.zeroBrokenImgs) ||
  mainConsoleErrors.length > 0 ||
  mainPageExceptions.length > 0 ||
  mainCspViolations.length > 0 ||
  mainFailedReqs.length > 0 ||
  !interactions.mnav_320.hasArticles || !interactions.mnav_320.hasQa ||
  !interactions.mnav_390.hasArticles || !interactions.mnav_390.hasQa ||
  interactions.pagefindSearch.resultCount === 0 ||
  (interactions.pagefindSearch.cspEvents || []).length > 0;

console.log('BROWSER_QA_EXIT=' + (anyFail ? 'FAIL' : 'PASS'));
process.exit(anyFail ? 1 : 0);
