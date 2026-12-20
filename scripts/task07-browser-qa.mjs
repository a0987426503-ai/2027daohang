import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { spawn } from 'node:child_process';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'qa-output');
const shotDir = path.join(outDir, 'task07-screenshots');
fs.mkdirSync(shotDir, { recursive: true });

const allArticles = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-published.json'), 'utf8'));
const b3Articles = allArticles.filter((a) => {
  const n = Number(a.id.slice(1));
  return n >= 41 && n <= 140;
});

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
      if (idx > 0) cur.headers[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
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
      if (!path.resolve(filePath).startsWith(path.resolve(serveRoot))) {
        res.statusCode = 403; res.end('Forbidden'); return;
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dh-t07-cdp-'));
  const proc = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', '--disable-gpu',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-sync', '--hide-scrollbars=false',
    `--user-data-dir=${userDataDir}`, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome startup timeout: ' + stderr)), 15000);
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`Chrome exited early (${code}): ${stderr}`)); });
  });
  const port = new URL(wsUrl).port;
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const pageTarget = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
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
  const send = (method, params = {}) => {
    const id = nextId++;
    return new Promise((res, rej) => { pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  };
  const on = (method, fn) => { if (!listeners.has(method)) listeners.set(method, []); listeners.get(method).push(fn); };
  const close = async () => {
    try { ws.close(); } catch {}
    try { proc.kill('SIGTERM'); } catch {}
    await new Promise((r) => setTimeout(r, 400));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };
  return { send, on, close };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function saveShot(cdp, outFile, { fullPage = false } = {}) {
  let clip;
  if (fullPage) {
    const metrics = await cdp.send('Page.getLayoutMetrics');
    const content = metrics.cssContentSize || metrics.contentSize;
    clip = { x: 0, y: 0, width: Math.ceil(content.width), height: Math.min(Math.ceil(content.height), 9000), scale: 1 };
  }
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: fullPage, ...(clip ? { clip } : {}) });
  fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
}
async function evalJs(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error('JS eval error: ' + JSON.stringify(res.exceptionDetails));
  return res.result.value;
}

const BANNED_PROD_TERMS = [
  '试生产', '首轮10篇', '首轮 10 篇', '第1批', '第2批', '第3批', '第4批',
  '批次编号', '技术分片', '分片编号', '内部QA', '内部 QA', 'QA状态', 'QA 状态',
  '待生产', '待验收', '未生产', '待发布',
  'TASK 01', 'TASK 02', 'TASK 03', 'TASK 04', 'TASK 05', 'TASK 06', 'TASK 07', 'SSOT'
];
const VIEWPORTS = [
  { w: 320, h: 640, mobile: true },
  { w: 390, h: 844, mobile: true },
  { w: 1440, h: 900, mobile: false }
];

// Core routes + 10 representative articles (1 from each shard S01..S10) across 3 viewports!
const SAMPLE_IDS = ['A041', 'A055', 'A061', 'A075', 'A085', 'A095', 'A105', 'A115', 'A125', 'A135'];
const SAMPLE_ARTICLES = SAMPLE_IDS.map((id) => b3Articles.find((a) => a.id === id)).filter(Boolean);
const CORE_PAGES = ['/', '/articles/', '/qa/', '/search/', '/nodes/'];

const headerRules = parseCfHeaders(path.join(distDir, '_headers'));
const mainSrv = await startStaticServer(distDir, headerRules);
const cdp = await launchChrome();

const consoleErrors = [], pageExceptions = [], cspViolations = [], failedRequests = [];
const capturedHeaders = {};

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
    if (/content security policy|csp|wasm-unsafe-eval|compileerror/i.test(txt)) cspViolations.push({ page: curTag, source: 'browser-log', text: txt });
  }
});
cdp.on('Runtime.consoleAPICalled', (p) => {
  if (p.type === 'error') {
    const txt = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
    consoleErrors.push({ page: curTag, text: txt });
    if (/content security policy|csp|wasm-unsafe-eval|compileerror/i.test(txt)) cspViolations.push({ page: curTag, source: 'console', text: txt });
  }
});
cdp.on('Runtime.exceptionThrown', (p) => pageExceptions.push({ page: curTag, text: p.exceptionDetails?.text || 'exception' }));
cdp.on('Network.responseReceived', (p) => {
  const u = p.response.url, st = p.response.status;
  if (u.startsWith(mainSrv.baseUrl)) {
    const rel = u.slice(mainSrv.baseUrl.length);
    if (rel === '/' || rel === '/articles/' || rel === '/search/' || rel === '/qa/') capturedHeaders[rel] = { status: st, headers: p.response.headers };
    if (st >= 400) failedRequests.push({ page: curTag, url: rel, status: st });
  }
});

const probeJs = `(() => {
  const htmlEl = document.documentElement;
  const txt = document.body.innerText || '';
  const overflowPx = Math.max(0, htmlEl.scrollWidth - htmlEl.clientWidth);
  const h1s = Array.from(document.querySelectorAll('h1')).filter(el => {
    const st = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0 && el.innerText.trim().length > 0;
  });
  const bannedHits = ${JSON.stringify(BANNED_PROD_TERMS)}.filter(t => txt.includes(t));
  const codeHits = (txt.match(/\\bA(?:0\\d{2}|1\\d{2}|200)\\b/g) || []);
  const rssHits = /\\bRSS\\b|rss\\.xml|sitemap|网站地图|站点地图/i.test(txt);
  const hqtNavHits = /环球梯专题|环球梯专栏|环球梯专区|环球梯核心主推/.test(txt);
  const faqDom = document.querySelectorAll('.dh-faq-item summary').length;
  let faqJson = 0;
  for (const sc of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const j = JSON.parse(sc.textContent || '{}');
      if (j['@type'] === 'FAQPage' && Array.isArray(j.mainEntity)) faqJson += j.mainEntity.length;
    } catch {}
  }
  return {
    overflowPx, h1Count: h1s.length,
    brokenImgs: Array.from(document.querySelectorAll('img')).filter(i => !(i.complete && i.naturalWidth > 0)).length,
    bannedHits: [...bannedHits, ...codeHits], rssHits, hqtNavHits, faqDom, faqJson,
    hasOldAce: txt.includes('@ace668811')
  };
})()`;

const pageSummaries = [];
const allResults = [];

const testList = [
  ...CORE_PAGES.map((pg) => ({ pg, isArt: false, vps: VIEWPORTS })),
  ...SAMPLE_ARTICLES.map((a) => ({ pg: `/articles/${a.slug}/`, id: a.id, isArt: true, vps: VIEWPORTS }))
];

for (const item of testList) {
  const rows = [];
  for (const vp of item.vps) {
    curTag = `${item.pg}@${vp.w}x${vp.h}`;
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.mobile });
    await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}${item.pg}` });
    await sleep(item.pg === '/qa/' ? 350 : 180);
    const p = await evalJs(cdp, probeJs);
    rows.push({ vp: `${vp.w}x${vp.h}`, ...p });
    allResults.push({ page: item.pg, vp: `${vp.w}x${vp.h}`, ...p });

    if (item.pg === '/' && vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'home-1440-fold.png'));
    if (item.pg === '/articles/' && vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'articles-1440-fold.png'));
    if (item.pg === '/articles/' && vp.w === 320) await saveShot(cdp, path.join(shotDir, 'articles-320.png'));
    if (item.pg === '/qa/' && vp.w === 390) await saveShot(cdp, path.join(shotDir, 'qa-390.png'));
    if (item.id === 'A055' && vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'a055-shadowrocket-1440.png'));
    if (item.id === 'A085' && vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'a085-protocol-1440.png'));
    if (item.id === 'A115' && vp.w === 320) await saveShot(cdp, path.join(shotDir, 'a115-combo-320.png'));
    if (item.id === 'A115' && vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'a115-combo-1440.png'));
    if (item.id === 'A135' && vp.w === 390) await saveShot(cdp, path.join(shotDir, 'a135-meeting-390.png'));
  }
  pageSummaries.push({
    page: item.pg, id: item.id || null,
    maxOverflowPx: Math.max(...rows.map((r) => r.overflowPx)),
    allSingleH1: rows.every((r) => r.h1Count === 1),
    zeroBannedHits: rows.every((r) => r.bannedHits.length === 0),
    zeroRssSitemap: rows.every((r) => !r.rssHits),
    zeroHqtNav: rows.every((r) => !r.hqtNavHits),
    zeroBrokenImgs: rows.every((r) => r.brokenImgs === 0),
    zeroOldAce: rows.every((r) => !r.hasOldAce),
    faqDom: rows[0].faqDom, faqJson: rows[0].faqJson,
    faqMatch: !item.isArt || rows.every((r) => r.faqDom === 10 && r.faqJson === 10)
  });
}

// Interactions at 1440x900
const interactions = {};
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

curTag = 'interaction:articles-filter';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/articles/` });
await sleep(250);
interactions.articlesFilter = await evalJs(cdp, `(() => {
  const q = document.getElementById('art-q');
  const cat = document.getElementById('art-cat');
  const cnt = document.getElementById('art-count');
  const initial = cnt.textContent;
  cat.value = '线路与协议'; cat.dispatchEvent(new Event('change', { bubbles: true }));
  const linesCount = cnt.textContent;
  cat.value = ''; cat.dispatchEvent(new Event('change', { bubbles: true }));
  q.value = 'Shadowrocket'; q.dispatchEvent(new Event('input', { bubbles: true }));
  const kwCount = cnt.textContent;
  return { initial, linesCount, kwCount };
})()`);

curTag = 'interaction:qa-filter';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/qa/` });
await sleep(450);
interactions.qaFilter = await evalJs(cdp, `(() => {
  const q = document.getElementById('qa-q');
  const cnt = document.getElementById('qa-count');
  const initial = cnt.textContent;
  q.value = 'Shadowrocket'; q.dispatchEvent(new Event('input', { bubbles: true }));
  const kwCount = cnt.textContent;
  return { initial, kwCount };
})()`);

interactions.pagefindSearches = {};
for (const query of ['Shadowrocket', '旁路由', '不限时流量包', '跨境电商']) {
  curTag = `interaction:pagefind:${query}`;
  await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/search/` });
  await sleep(220);
  await evalJs(cdp, `(() => {
    window.__cspEvents = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__cspEvents.push({ violated: e.violatedDirective, blocked: e.blockedURI }));
    document.getElementById('pf-input').value = ${JSON.stringify(query)};
    document.getElementById('pf-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  })()`);
  await sleep(1200);
  interactions.pagefindSearches[query] = await evalJs(cdp, `(() => {
    const status = document.getElementById('pf-status').textContent;
    const links = Array.from(document.querySelectorAll('#pf-results article a')).map(el => ({ text: el.textContent || '', href: el.getAttribute('href') || '' }));
    return { status, resultCount: links.length, hasArticleHit: links.some(l => l.href.includes('/articles/')), topResults: links.slice(0, 3), cspEvents: window.__cspEvents || [] };
  })()`);
  if (query === 'Shadowrocket') await saveShot(cdp, path.join(shotDir, 'search-pagefind-sr-1440.png'));
}

// Contact sheets
const toDataUrl = (p) => 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
async function renderSheet(title, items, outFile, cols = 3) {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
    body{margin:0;padding:18px;background:#eceae6;font-family:sans-serif;color:#222;}
    h1{font-size:18px;margin:0 0 12px;}
    .g{display:grid;grid-template-columns:repeat(${cols},1fr);gap:10px;}
    .c{background:#fff;border:1px solid #ccc;border-radius:5px;padding:8px;}
    .t{font-size:12px;font-weight:700;margin-bottom:4px;}
    img{width:100%;height:auto;max-height:460px;object-fit:contain;object-position:top;border:1px solid #eee;display:block;}
  </style></head><body><h1>${title}</h1><div class="g">` +
  items.map((it) => `<div class="c"><div class="t">${it.label}</div><img src="${toDataUrl(path.join(shotDir, it.file))}"></div>`).join('') +
  `</div></body></html>`;
  const tmpHtml = path.join(outDir, '_t07_sheet.html');
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: 'file:///' + tmpHtml.replace(/\\/g, '/') });
  await sleep(300);
  await saveShot(cdp, outFile, { fullPage: true });
  fs.rmSync(tmpHtml, { force: true });
}

await renderSheet('TASK 07 — 桌面端实测图集（140篇文稿 / 1,620条问答）', [
  { label: '首页 1440px（140篇 / 1620条）', file: 'home-1440-fold.png' },
  { label: '文稿总目 1440px（显示140篇）', file: 'articles-1440-fold.png' },
  { label: '客户端教程（Shadowrocket）1440px', file: 'a055-shadowrocket-1440.png' },
  { label: '协议技术解析（S05 抽检）1440px', file: 'a085-protocol-1440.png' },
  { label: '主备组合 30元方案 1440px', file: 'a115-combo-1440.png' },
  { label: 'Pagefind 搜索：Shadowrocket', file: 'search-pagefind-sr-1440.png' }
], path.join(shotDir, 'task07-desktop-sheet.png'), 3);

await renderSheet('TASK 07 — 移动端实测图集（320px / 390px）', [
  { label: '文稿总目 320px', file: 'articles-320.png' },
  { label: '疑问汇编 390px（1,620条）', file: 'qa-390.png' },
  { label: '主备组合 320px', file: 'a115-combo-320.png' },
  { label: '视频会议分流 390px', file: 'a135-meeting-390.png' }
], path.join(shotDir, 'task07-mobile-sheet.png'), 2);

await mainSrv.server.close();
await cdp.close();

const anyFail =
  pageSummaries.some((s) => s.maxOverflowPx > 0 || !s.allSingleH1 || !s.zeroBannedHits || !s.zeroRssSitemap || !s.zeroHqtNav || !s.zeroBrokenImgs || !s.zeroOldAce || !s.faqMatch) ||
  consoleErrors.length > 0 || pageExceptions.length > 0 || cspViolations.length > 0 || failedRequests.length > 0 ||
  interactions.articlesFilter.initial !== '显示 140 篇' ||
  interactions.qaFilter.initial !== '显示 1620 条' ||
  Object.values(interactions.pagefindSearches).some((r) => r.resultCount === 0 || !r.hasArticleHit || (r.cspEvents || []).length > 0);

const report = {
  generatedAt: new Date().toISOString(),
  chromeBinary: CHROME,
  testMatrix: { pages: pageSummaries.length, totalViewportChecks: allResults.length },
  pageSummaries, interactions, capturedHeaders,
  consoleErrors, pageExceptions, cspViolations, failedRequests,
  overallPass: !anyFail
};
fs.writeFileSync(path.join(outDir, 'task07-browser-qa.json'), JSON.stringify(report, null, 2), 'utf8');

console.log('PAGES_CHECKED=' + pageSummaries.length + ' TOTAL_CHECKS=' + allResults.length);
console.log('OVERFLOW_MAX=' + Math.max(...pageSummaries.map((s) => s.maxOverflowPx)));
console.log('BANNED_FAILS=' + pageSummaries.filter((s) => !s.zeroBannedHits).length);
console.log('FAQ_MATCH_FAILS=' + pageSummaries.filter((s) => !s.faqMatch).length);
console.log('INTERACTIONS=' + JSON.stringify(interactions));
console.log('ERRORS=' + JSON.stringify({ console: consoleErrors.length, exceptions: pageExceptions.length, csp: cspViolations.length, failedReqs: failedRequests.length }));
console.log('BROWSER_QA_T07_EXIT=' + (anyFail ? 'FAIL' : 'PASS'));
process.exit(anyFail ? 1 : 0);
