import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { spawn } from 'node:child_process';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'qa-output');
const shotDir = path.join(outDir, 'task04-screenshots');
fs.mkdirSync(shotDir, { recursive: true });

const articles = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-published.json'), 'utf8'));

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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dh-t04-cdp-'));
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
  async function close() {
    try { ws.close(); } catch { /* ignore */ }
    try { proc.kill('SIGTERM'); } catch { /* ignore */ }
    await new Promise((r) => setTimeout(r, 400));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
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
  '试生产', '首轮10篇', '首轮 10 篇', '第1批', '第2批', '第3批', '第4批',
  '批次编号', '技术分片', '分片编号', '内部QA', '内部 QA', 'QA状态', 'QA 状态',
  '待生产', '待验收', '未生产', '待发布', 'TASK 01', 'TASK 02', 'TASK 03', 'TASK 04', 'SSOT'
];

const VIEWPORTS = [
  { w: 320, h: 640, mobile: true },
  { w: 390, h: 844, mobile: true },
  { w: 1440, h: 900, mobile: false }
];

const ARTICLE_URLS = articles.map((a) => `/articles/${a.slug}/`);
const PAGES = [
  '/',
  '/articles/',
  '/qa/',
  '/search/',
  ...ARTICLE_URLS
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
    if (rel === '/' || rel === '/articles/' || rel === '/search/' || rel.includes('.pagefind') || rel.includes('pagefind.js')) {
      capturedHeaders[rel] = { status: st, headers: p.response.headers };
    }
    if (rel.includes('.wasm') || rel.includes('pagefind')) {
      wasmRequests.push({ url: rel, status: st, mimeType: p.response.mimeType });
    }
    if (st >= 400) {
      failedRequests.push({ page: curTag, url: rel, status: st });
    }
  }
});

const viewportResults = [];
const pageSummaries = [];

for (const pg of PAGES) {
  const vpRows = [];
  for (const vp of VIEWPORTS) {
    curTag = `${pg}@${vp.w}x${vp.h}`;
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.mobile
    });
    await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}${pg}` });
    await sleep(250);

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
        ok: i.complete && i.naturalWidth > 0
      }));
      const txt = body.innerText || '';
      const bannedHits = ${JSON.stringify(BANNED_PROD_TERMS)}.filter(t => txt.includes(t));
      const codeHits = (txt.match(/\\bA0(0[1-9]|10)\\b/g) || []);
      const allBanned = [...bannedHits, ...codeHits];
      const rssHits = /\\bRSS\\b|rss\\.xml|sitemap|网站地图|站点地图/i.test(txt);
      const hqtNavHits = /环球梯专题|环球梯专栏|环球梯专区|环球梯核心主推/.test(txt);
      const headerLinks = Array.from(document.querySelectorAll('header a')).map(a => ({
        href: a.getAttribute('href'),
        vis: getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().width > 0
      }));
      const desktopArt = headerLinks.some(l => l.href === '/articles/' && l.vis);
      const desktopQa = headerLinks.some(l => l.href === '/qa/' && l.vis);
      const faqDom = Array.from(document.querySelectorAll('.dh-faq-item summary')).map(s => (s.textContent || '').trim());
      let faqJsonCount = 0;
      for (const sc of document.querySelectorAll('script[type="application/ld+json"]')) {
        try {
          const j = JSON.parse(sc.textContent || '{}');
          if (j['@type'] === 'FAQPage' && Array.isArray(j.mainEntity)) faqJsonCount += j.mainEntity.length;
          if (Array.isArray(j['@graph'])) {
            for (const g of j['@graph']) {
              if (g['@type'] === 'FAQPage' && Array.isArray(g.mainEntity)) faqJsonCount += g.mainEntity.length;
            }
          }
        } catch {}
      }
      return {
        title: document.title,
        overflowPx,
        h1Count: h1s.length,
        h1Text: h1s[0]?.innerText.trim().slice(0, 50) || '',
        brokenImgs: imgs.filter(i => !i.ok).length,
        bannedHits: allBanned,
        rssHits,
        hqtNavHits,
        desktopArt,
        desktopQa,
        faqDomCount: faqDom.length,
        faqJsonCount,
        hasTgInFooter: (document.querySelector('footer')?.innerText || '').includes('@swbl1100'),
        hasOldAce: txt.includes('@ace668811')
      };
    })()`);

    vpRows.push({ vp: `${vp.w}x${vp.h}`, ...probe });
    viewportResults.push({ page: pg, vp: `${vp.w}x${vp.h}`, ...probe });

    // Save screenshots for key pages
    if (pg === '/') {
      if (vp.w === 320) await saveShot(cdp, path.join(shotDir, 'home-320.png'));
      if (vp.w === 390) await saveShot(cdp, path.join(shotDir, 'home-390.png'));
      if (vp.w === 1440) {
        await saveShot(cdp, path.join(shotDir, 'home-1440-fold.png'));
        await saveShot(cdp, path.join(shotDir, 'home-1440-full.png'), { fullPage: true });
        await evalJs(cdp, `window.scrollTo(0, document.body.scrollHeight)`);
        await sleep(120);
        await saveShot(cdp, path.join(shotDir, 'footer-1440.png'));
      }
    } else if (pg === '/articles/') {
      if (vp.w === 320) await saveShot(cdp, path.join(shotDir, 'articles-320.png'));
      if (vp.w === 390) await saveShot(cdp, path.join(shotDir, 'articles-390.png'));
      if (vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'articles-1440-full.png'), { fullPage: true });
    } else if (pg === '/qa/') {
      if (vp.w === 320) await saveShot(cdp, path.join(shotDir, 'qa-320.png'));
      if (vp.w === 390) await saveShot(cdp, path.join(shotDir, 'qa-390.png'));
      if (vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'qa-1440-fold.png'));
    } else if (pg === ARTICLE_URLS[0]) {
      if (vp.w === 320) await saveShot(cdp, path.join(shotDir, 'article-a001-320.png'));
      if (vp.w === 390) await saveShot(cdp, path.join(shotDir, 'article-a001-390.png'));
      if (vp.w === 1440) await saveShot(cdp, path.join(shotDir, 'article-a001-1440-full.png'), { fullPage: true });
    } else if (pg === ARTICLE_URLS[4] && vp.w === 1440) {
      await saveShot(cdp, path.join(shotDir, 'article-a005-1440-fold.png'));
    } else if (pg === ARTICLE_URLS[4] && vp.w === 320) {
      await saveShot(cdp, path.join(shotDir, 'article-a005-320.png'));
    } else if (pg === ARTICLE_URLS[7] && vp.w === 1440) {
      await saveShot(cdp, path.join(shotDir, 'article-a008-1440-fold.png'));
    } else if (pg === ARTICLE_URLS[7] && vp.w === 390) {
      await saveShot(cdp, path.join(shotDir, 'article-a008-390.png'));
    }
  }

  const isArt = ARTICLE_URLS.includes(pg);
  pageSummaries.push({
    page: pg,
    maxOverflowPx: Math.max(...vpRows.map((r) => r.overflowPx)),
    allSingleH1: vpRows.every((r) => r.h1Count === 1),
    zeroBannedHits: vpRows.every((r) => r.bannedHits.length === 0),
    zeroRssSitemap: vpRows.every((r) => !r.rssHits),
    zeroHqtNav: vpRows.every((r) => !r.hqtNavHits),
    zeroBrokenImgs: vpRows.every((r) => r.brokenImgs === 0),
    zeroOldAce: vpRows.every((r) => !r.hasOldAce),
    faqDomCount: vpRows[0].faqDomCount,
    faqJsonCount: vpRows[0].faqJsonCount,
    faqMatch: !isArt || (vpRows[0].faqDomCount === 10 && vpRows[0].faqJsonCount === 10)
  });
}

// Interactive tests
const interactions = {};

// 1) Mobile nav at 320 and 390
for (const vp of [{ w: 320, h: 640 }, { w: 390, h: 844 }]) {
  curTag = `interaction:mnav@${vp.w}`;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: true });
  await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/` });
  await sleep(200);
  interactions[`mnav_${vp.w}`] = await evalJs(cdp, `(() => {
    const sum = document.querySelector('.dh-mnav summary');
    sum.click();
    const links = Array.from(document.querySelectorAll('.dh-mnav-panel a')).map(a => a.getAttribute('href'));
    return {
      open: document.querySelector('.dh-mnav').open,
      hasArticles: links.includes('/articles/'),
      hasQa: links.includes('/qa/'),
      overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)
    };
  })()`);
  await saveShot(cdp, path.join(shotDir, `mobile-nav-open-${vp.w}.png`));
}

// 2) /articles/ live search + category filter
curTag = 'interaction:articles-filter';
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/articles/` });
await sleep(250);
interactions.articlesFilter = await evalJs(cdp, `(() => {
  const q = document.getElementById('art-q');
  const cat = document.getElementById('art-cat');
  const cnt = document.getElementById('art-count');
  const initial = cnt.textContent;
  q.value = 'Clash';
  q.dispatchEvent(new Event('input', { bubbles: true }));
  const afterKw = cnt.textContent;
  q.value = '';
  q.dispatchEvent(new Event('input', { bubbles: true }));
  cat.value = '线路与协议';
  cat.dispatchEvent(new Event('change', { bubbles: true }));
  const afterCat = cnt.textContent;
  return { initial, afterKw, afterCat };
})()`);
await saveShot(cdp, path.join(shotDir, 'articles-filtered-1440.png'));

// 3) Article detail FAQ toggle
curTag = 'interaction:article-faq';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}${ARTICLE_URLS[0]}` });
await sleep(200);
interactions.articleFaqToggle = await evalJs(cdp, `(() => {
  const d = document.querySelector('.dh-faq-item');
  d.querySelector('summary').click();
  const ans = d.querySelector('.dh-answer');
  return { open: d.open, ansHeight: Math.round(ans.getBoundingClientRect().height), textLen: ans.innerText.trim().length };
})()`);

// 4) /qa/ filter checking 320 total
curTag = 'interaction:qa-filter';
await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/qa/` });
await sleep(250);
interactions.qaFilter = await evalJs(cdp, `(() => {
  const q = document.getElementById('qa-q');
  const grp = document.getElementById('qa-group');
  const cnt = document.getElementById('qa-count');
  const initial = cnt.textContent;
  q.value = '环球轻享';
  q.dispatchEvent(new Event('input', { bubbles: true }));
  const afterKw = cnt.textContent;
  q.value = '';
  q.dispatchEvent(new Event('input', { bubbles: true }));
  grp.value = '品牌对比';
  grp.dispatchEvent(new Event('change', { bubbles: true }));
  const afterGrp = cnt.textContent;
  return { initial, afterKw, afterGrp };
})()`);

// 5) Real Pagefind searches under Cloudflare _headers CSP
interactions.pagefindSearches = {};
for (const query of ['Clash Verge', 'VLESS', '环球梯']) {
  curTag = `interaction:pagefind:${query}`;
  await cdp.send('Page.navigate', { url: `${mainSrv.baseUrl}/search/` });
  await sleep(250);
  await evalJs(cdp, `(() => {
    window.__cspEvents = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__cspEvents.push({ violated: e.violatedDirective, blocked: e.blockedURI });
    });
    const inp = document.getElementById('pf-input');
    inp.value = ${JSON.stringify(query)};
    document.getElementById('pf-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  })()`);
  await sleep(1400);
  interactions.pagefindSearches[query] = await evalJs(cdp, `(() => {
    const status = document.getElementById('pf-status').textContent;
    const links = Array.from(document.querySelectorAll('#pf-results article a')).map(el => ({
      text: el.textContent || '',
      href: el.getAttribute('href') || ''
    }));
    return {
      status,
      resultCount: links.length,
      hasArticleHit: links.some(l => l.href.includes('/articles/')),
      topResults: links.slice(0, 5),
      cspEvents: window.__cspEvents || []
    };
  })()`);
  if (query === 'Clash Verge') await saveShot(cdp, path.join(shotDir, 'search-pagefind-clash-1440.png'));
  if (query === '环球梯') await saveShot(cdp, path.join(shotDir, 'search-pagefind-huanqiuti-1440.png'));
}

// 6) Build compact contact sheets for subagent visual audit
function toDataUrl(filePath) {
  return 'data:image/png;base64,' + fs.readFileSync(filePath).toString('base64');
}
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
  const tmpHtml = path.join(outDir, '_t04_sheet.html');
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: 'file:///' + tmpHtml.replace(/\\/g, '/') });
  await sleep(350);
  await saveShot(cdp, outFile, { fullPage: true });
  fs.rmSync(tmpHtml, { force: true });
}

await renderSheet('TASK 04 — 桌面端重点页面实测图集（1440px）', [
  { label: '首页 1440px 首屏', file: 'home-1440-fold.png' },
  { label: '文稿总目 1440px 列表', file: 'articles-1440-full.png' },
  { label: '文稿总目筛选后（线路与协议）', file: 'articles-filtered-1440.png' },
  { label: '文章 A005（环球梯拆解）', file: 'article-a005-1440-fold.png' },
  { label: '文章 A008（大佬云 vs 云界线）', file: 'article-a008-1440-fold.png' },
  { label: 'Pagefind 搜索：Clash Verge', file: 'search-pagefind-clash-1440.png' }
], path.join(shotDir, 'task04-desktop-sheet.png'), 3);

await renderSheet('TASK 04 — 移动端关键视口实测图集（320px / 390px）', [
  { label: '首页 320px', file: 'home-320.png' },
  { label: '文稿总目 320px', file: 'articles-320.png' },
  { label: '文章 A001 320px', file: 'article-a001-320.png' },
  { label: '文章 A005 320px', file: 'article-a005-320.png' },
  { label: '疑问汇编 390px', file: 'qa-390.png' },
  { label: '文章 A008 390px', file: 'article-a008-390.png' }
], path.join(shotDir, 'task04-mobile-sheet.png'), 3);

await mainSrv.server.close();
await cdp.close();

const anyFail =
  pageSummaries.some((s) => s.maxOverflowPx > 0 || !s.allSingleH1 || !s.zeroBannedHits || !s.zeroRssSitemap || !s.zeroHqtNav || !s.zeroBrokenImgs || !s.zeroOldAce || !s.faqMatch) ||
  consoleErrors.length > 0 ||
  pageExceptions.length > 0 ||
  cspViolations.length > 0 ||
  failedRequests.length > 0 ||
  !interactions.mnav_320.hasArticles || !interactions.mnav_320.hasQa ||
  !interactions.mnav_390.hasArticles || !interactions.mnav_390.hasQa ||
  interactions.pagefindSearches['Clash Verge'].resultCount === 0 ||
  !interactions.pagefindSearches['Clash Verge'].hasArticleHit ||
  Object.values(interactions.pagefindSearches).some((r) => (r.cspEvents || []).length > 0);

const report = {
  generatedAt: new Date().toISOString(),
  chromeBinary: CHROME,
  testMatrix: { pages: PAGES.length, viewports: VIEWPORTS.length, totalChecks: viewportResults.length },
  pageSummaries,
  interactions,
  capturedHeaders,
  wasmRequests,
  consoleErrors,
  pageExceptions,
  cspViolations,
  failedRequests,
  viewportResults,
  overallPass: !anyFail
};
fs.writeFileSync(path.join(outDir, 'task04-browser-qa.json'), JSON.stringify(report, null, 2), 'utf8');

console.log('PAGES_CHECKED=' + PAGES.length + ' VIEWPORTS=' + VIEWPORTS.length + ' TOTAL=' + viewportResults.length);
console.log('OVERFLOW_MAX=' + Math.max(...pageSummaries.map((s) => s.maxOverflowPx)));
console.log('BANNED_FAILS=' + pageSummaries.filter((s) => !s.zeroBannedHits).length);
console.log('FAQ_MATCH_FAILS=' + pageSummaries.filter((s) => !s.faqMatch).length);
console.log('INTERACTIONS=' + JSON.stringify(interactions));
console.log('ERRORS=' + JSON.stringify({ console: consoleErrors.length, exceptions: pageExceptions.length, csp: cspViolations.length, failedReqs: failedRequests.length }));
console.log('BROWSER_QA_T04_EXIT=' + (anyFail ? 'FAIL' : 'PASS'));
process.exit(anyFail ? 1 : 0);
