import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const srcDir = path.join(root, 'src');
const outDir = path.join(root, 'qa-output');
fs.mkdirSync(outDir, { recursive: true });

const SITE = 'https://2027daohang.homes';
const results = [];
let failures = 0;

function check(name, pass, detail) {
  results.push({ name, pass, detail });
  if (!pass) failures++;
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}: ${detail}`);
}

function walkFiles(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (!ext || e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function getBody(html) {
  const m = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return m ? m[1] : html;
}

function urlFromHtmlFile(file) {
  const rel = path.relative(distDir, file).replace(/\\/g, '/');
  if (rel === 'index.html') return `${SITE}/`;
  if (rel === '404.html') return `${SITE}/404/`;
  if (rel.endsWith('/index.html')) return `${SITE}/${rel.slice(0, -'index.html'.length)}`;
  return `${SITE}/${rel}`;
}

// 1. SSOT checks
const brands = JSON.parse(fs.readFileSync(path.join(srcDir, 'data', 'brands.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(srcDir, 'data', 'rankings.lock.json'), 'utf8'));
const hqt = JSON.parse(fs.readFileSync(path.join(srcDir, 'data', 'huanqiuti-ssot.json'), 'utf8'));
const brandFaqs = JSON.parse(fs.readFileSync(path.join(srcDir, 'data', 'brand-faqs.json'), 'utf8'));
const siteFaqs = JSON.parse(fs.readFileSync(path.join(srcDir, 'data', 'site-faqs.json'), 'utf8'));
const plan = JSON.parse(fs.readFileSync(path.join(root, 'planning', 'articles-plan-200.json'), 'utf8'));

const totalTiers = brands.reduce((s, b) => s + b.tiers.length, 0);
check('ssot-counts', brands.length === 20 && totalTiers === 78 && hqt.tiers.length === 10, `brands=${brands.length}, tiers=${totalTiers}, hqtTiers=${hqt.tiers.length}`);

const fixedOk =
  lock.order[0].slug === 'huanqiuti' &&
  lock.order[1].slug === 'dalaoyun' &&
  lock.order[2].slug === 'yunjixiexian' &&
  lock.order[6].slug === 'shanyue' &&
  lock.order[7].slug === 'jilianyun' &&
  lock.order[8].slug === 'guangsuyun' &&
  ['shenxingjiasu', 'liulianyun', 'shandianshu'].every((s) => [4, 5, 6].includes(lock.order.find((o) => o.slug === s)?.rank));
check('ranking-lock', fixedOk, lock.order.slice(0, 9).map((o) => `${o.rank}:${o.name}`).join(', '));

const jly = brands.find((b) => b.slug === 'jilianyun');
const gnt = brands.find((b) => b.slug === 'guangnianti');
const hqtBrand = brands.find((b) => b.slug === 'huanqiuti');
const affExact =
  jly?.affiliateUrl === 'https://vipmjj01.jlyvipaff.com/#/?code=jwCMOvQO' &&
  gnt?.affiliateUrl === 'https://gnt001.gntvipaff.cc/#/?code=bB9oEFva' &&
  hqtBrand?.affiliateUrl === 'https://123pps01.huanqiutiaff.com/#/?code=j5VBUvw0' &&
  hqtBrand?.promoCode === 'HQ66';
check('affiliate-20261220-ssot', affExact, `jly=${jly?.affiliateUrl} | gnt=${gnt?.affiliateUrl}`);

const planOk =
  plan.totalPlanned === 200 &&
  plan.batchCounts.B1 === 20 &&
  plan.batchCounts.B2 === 20 &&
  plan.batchCounts.B3 === 100 &&
  plan.batchCounts.B4 === 60 &&
  plan.trialCount === 10 &&
  plan.trialTypes.length >= 5;
check('article-plan-200', planOk, `total=${plan.totalPlanned}, batches=${JSON.stringify(plan.batchCounts)}, trial=${plan.trialCount}, trialTypes=${plan.trialTypes.length}`);

// Check brand & site FAQs length + uniqueness
const publishedArticles = JSON.parse(fs.readFileSync(path.join(srcDir, 'data', 'articles-published.json'), 'utf8'));
const articleFaqs = publishedArticles.flatMap((a) => a.faqs);
const allFaqs = [...siteFaqs.homeFaqs, ...siteFaqs.hubFaqs, ...brandFaqs.flatMap((g) => g.faqs), ...articleFaqs];
const faqQSet = new Set();
let dupFaq = 0;
let minCn = Infinity;
let maxCn = 0;
let artMinCn = Infinity;
let artMaxCn = 0;
for (const f of allFaqs) {
  if (faqQSet.has(f.question)) dupFaq++;
  faqQSet.add(f.question);
  const cn = (f.answer.match(/[\u4e00-\u9fff]/g) || []).length;
  if (cn < minCn) minCn = cn;
  if (cn > maxCn) maxCn = cn;
}
for (const f of articleFaqs) {
  const cn = (f.answer.match(/[\u4e00-\u9fff]/g) || []).length;
  if (cn < artMinCn) artMinCn = cn;
  if (cn > artMaxCn) artMaxCn = cn;
}
check('published-articles-count', publishedArticles.length === 200 && publishedArticles.every((a) => a.faqs.length === 10), `published=${publishedArticles.length}/200, articleFaqs=${articleFaqs.length}/2000`);
check('faq-ssot-quality', allFaqs.length === 2220 && dupFaq === 0 && minCn >= 50 && artMinCn >= 50, `unique=${allFaqs.length} (brand=200, article=${articleFaqs.length}, home+hub=20), dup=${dupFaq}, minCn=${minCn}, maxCn=${maxCn}, artMinCn=${artMinCn}, artMaxCn=${artMaxCn}`);

// 2. Scan all dist HTML files
const htmlFiles = walkFiles(distDir, '.html');
const indexableUrls = [];
const titles = new Map();
const titleDupes = [];
const h1Issues = [];
const canonIssues = [];
const brokenLinks = [];
const goHits = [];
const bannedProdHits = [];
const bannedRssSitemapHits = [];
const bannedBrandNavHits = [];
const oldAffHits = [];
const oldTgHits = [];
const ban15Hits = [];
const badRelHits = [];
const sensitiveHits = [];
const faqSchemaMismatch = [];
const navEntranceMissing = [];

const bannedProdTerms = [
  '试生产', '首轮10篇', '首轮 10 篇',
  '第1批', '第2批', '第3批', '第4批', '第 1 批',
  '批次编号', '技术分片', '分片编号', '内部 QA', '内部QA', 'QA状态', 'QA 状态',
  '待生产', '待验收', '未生产', '待发布', 'TASK 01', 'TASK 02', 'TASK 03', 'TASK 04', 'TASK 05', 'TASK 06', 'TASK 07', 'TASK 08', 'SSOT'
];
const bannedIdRe = /\bA(0\d{2}|1\d{2}|200)\b/;
const bannedBrandNavTerms = ['环球梯专题', '环球梯专栏', '环球梯专区', '环球梯核心主推', '环球梯推荐中心'];
const oldAffTerms = ['haozevpn.jlyvipaff.com', 'PQhPFDhO'];
const sensitivePatterns = [/D:\\公司赞助/i, /C:\\Users\\/i, /\/planning\//i, /qa-output/i];
const sensitiveAttrPatterns = [/\b(?:href|src|action|data-url)="[^"]*(?:localhost:\d+|127\.0\.0\.1)/i];

let headerHasTg = false;
let footerHasTg = false;
let contactHasTg = false;
let faqDomPages = 0;

for (const file of htmlFiles) {
  const rel = path.relative(distDir, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');
  const url = urlFromHtmlFile(file);
  const body = getBody(html);
  const visible = stripTags(body);
  const isSearch = rel.startsWith('search/');
  const is404 = rel === '404.html';

  if (!isSearch && !is404) {
    indexableUrls.push(url);
    // Title
    const tm = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = tm ? tm[1].trim() : '';
    if (!title) titleDupes.push(`EMPTY:${rel}`);
    else if (titles.has(title)) titleDupes.push(`DUP:${rel}==${titles.get(title)}`);
    else titles.set(title, rel);

    // Canonical
    const cm = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i);
    if (!cm || cm[1] !== url) canonIssues.push(`${rel}: got=${cm ? cm[1] : 'NONE'} exp=${url}`);

    // H1
    const h1s = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripTags(m[1]));
    if (h1s.length !== 1 || !h1s[0]) h1Issues.push(`${rel}: count=${h1s.length}`);
  }

  // Nav check
  const headerM = body.match(/<header[\s\S]*?<\/header>/i);
  if (headerM) {
    const hdr = headerM[0];
    if (!hdr.includes('href="/articles/"') || !hdr.includes('文稿总目') || !hdr.includes('href="/qa/"') || !hdr.includes('疑问汇编')) {
      navEntranceMissing.push(`${rel}:desktop-or-header`);
    }
    const mnavM = hdr.match(/<nav[^>]*aria-label="移动端主导航"[\s\S]*?<\/nav>/i);
    if (!mnavM || !mnavM[0].includes('href="/articles/"') || !mnavM[0].includes('href="/qa/"')) {
      navEntranceMissing.push(`${rel}:mobile`);
    }
    if (hdr.includes('@swbl1100') || hdr.includes('t.me/')) headerHasTg = true;
  }

  // Footer TG
  const footerM = body.match(/<footer[\s\S]*?<\/footer>/i);
  if (footerM && footerM[0].includes('@swbl1100') && footerM[0].includes('https://t.me/swbl1100')) {
    footerHasTg = true;
  }
  if (rel === 'contact/index.html' && body.includes('@swbl1100') && body.includes('https://t.me/swbl1100')) {
    contactHasTg = true;
  }

  // Banned internal production markers in visible body text
  for (const term of bannedProdTerms) {
    if (visible.includes(term)) bannedProdHits.push(`${rel}:${term}`);
  }
  const idMatch = visible.match(bannedIdRe);
  if (idMatch) bannedProdHits.push(`${rel}:${idMatch[0]}`);

  // Banned visible RSS / Sitemap links or text inside <body>
  if (/\bRSS\b|rss\.xml|sitemap|网站地图|站点地图/i.test(visible)) {
    bannedRssSitemapHits.push(rel);
  }
  if (/href="[^"]*(?:rss\.xml|sitemap)/i.test(body)) {
    bannedRssSitemapHits.push(`${rel}:href`);
  }

  // Banned Huanqiuti standalone nav
  for (const term of bannedBrandNavTerms) {
    if (body.includes(term)) bannedBrandNavHits.push(`${rel}:${term}`);
  }

  // Old TG / old affiliate / 15 CNY cancelled plan / /go/
  if (html.includes('@ace668811')) oldTgHits.push(rel);
  for (const oa of oldAffTerms) {
    if (html.includes(oa)) oldAffHits.push(`${rel}:${oa}`);
  }
  if (/href="[^"]*\/go\//i.test(html)) goHits.push(rel);
  if (/15\s*元(?:套餐|档|入门)|¥15(?![\d.])/i.test(visible)) ban15Hits.push(rel);

  // Sensitive scan (absolute paths/internal dirs anywhere; loopback hosts inside real attributes/URLs)
  for (const pat of sensitivePatterns) {
    if (pat.test(html)) sensitiveHits.push(`${rel}:${pat}`);
  }
  for (const pat of sensitiveAttrPatterns) {
    if (pat.test(html)) sensitiveHits.push(`${rel}:attr-loopback`);
  }

  // Affiliate rel/target + internal links
  for (const am of body.matchAll(/<a\b([^>]+)>/gi)) {
    const attrs = am[1];
    const hm = attrs.match(/href="([^"]+)"/i);
    if (!hm) continue;
    const href = hm[1];
    if (href.startsWith('http') && /aff\.com|ttt\.sbs|ttt\.buzz|ttt\.homes|vipaff/i.test(href)) {
      const okTarget = /target="_blank"/i.test(attrs);
      const rm = attrs.match(/rel="([^"]+)"/i);
      const relStr = rm ? rm[1].toLowerCase() : '';
      const okRel = ['nofollow', 'sponsored', 'noopener', 'noreferrer'].every((t) => relStr.includes(t));
      if (!okTarget || !okRel) badRelHits.push(`${rel}:${href}`);
    }
    if (href.startsWith('/') && !href.startsWith('//')) {
      const clean = href.split('#')[0].split('?')[0];
      if (!clean || clean === '/') continue;
      if (clean.startsWith('/pagefind/')) continue;
      const try1 = path.join(distDir, clean);
      const try2 = path.join(distDir, clean, 'index.html');
      if (!fs.existsSync(try1) && !fs.existsSync(try2)) {
        brokenLinks.push(`${rel} -> ${href}`);
      }
    }
  }

  // FAQ DOM vs JSON-LD 1:1
  const domFaqMatches = [...body.matchAll(/<details class="dh-faq-item"[\s\S]*?<summary>([\s\S]*?)<\/summary>[\s\S]*?<p class="dh-answer">([\s\S]*?)<\/p>/gi)];
  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  const faqSchemas = [];
  for (const lm of ldMatches) {
    try {
      const obj = JSON.parse(lm[1]);
      if (obj['@type'] === 'FAQPage') faqSchemas.push(obj);
    } catch { /* ignore */ }
  }
  if (domFaqMatches.length > 0 || faqSchemas.length > 0) {
    faqDomPages++;
    const domPairs = domFaqMatches.map((m) => ({
      q: stripTags(m[1].replace(/<span class="dh-faq-cat">[\s\S]*?<\/span>/i, '')),
      a: stripTags(m[2])
    }));
    const ldPairs = (faqSchemas[0]?.mainEntity || []).map((e) => ({
      q: e.name.trim(),
      a: e.acceptedAnswer.text.trim()
    }));
    if (domPairs.length !== ldPairs.length) {
      faqSchemaMismatch.push(`${rel}: dom=${domPairs.length} ld=${ldPairs.length}`);
    } else {
      for (let i = 0; i < domPairs.length; i++) {
        if (domPairs[i].q !== ldPairs[i].q || domPairs[i].a !== ldPairs[i].a) {
          faqSchemaMismatch.push(`${rel}: idx=${i} text mismatch`);
          break;
        }
      }
    }
  }
}

// 3. Sitemap bidirectional check
const idxXmlPath = path.join(distDir, 'sitemap-index.xml');
const sitemapUrls = [];
const sitemapDupes = [];
let invalidDomain = 0;
if (fs.existsSync(idxXmlPath)) {
  const idxXml = fs.readFileSync(idxXmlPath, 'utf8');
  const childLocs = [...idxXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const seen = new Set();
  for (const cl of childLocs) {
    const fileName = cl.split('/').pop();
    const childPath = path.join(distDir, fileName);
    if (!fs.existsSync(childPath)) {
      sitemapDupes.push(`MISSING_CHILD:${fileName}`);
      continue;
    }
    const cXml = fs.readFileSync(childPath, 'utf8');
    for (const u of [...cXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())) {
      if (!u.startsWith(SITE + '/')) invalidDomain++;
      if (seen.has(u)) sitemapDupes.push(u);
      else seen.add(u);
      sitemapUrls.push(u);
    }
  }
}
const idxSet = new Set(indexableUrls);
const smSet = new Set(sitemapUrls);
const missing = [...idxSet].filter((u) => !smSet.has(u));
const extra = [...smSet].filter((u) => !idxSet.has(u));

check('sitemap-bidirectional', missing.length === 0 && extra.length === 0 && sitemapDupes.length === 0 && invalidDomain === 0,
  `indexable=${idxSet.size}, sitemap=${smSet.size}, missing=${missing.length}, extra=${extra.length}, dupes=${sitemapDupes.length}, invalidDomain=${invalidDomain}`);
check('unique-title', titleDupes.length === 0, titleDupes.length ? titleDupes.join('; ') : `unique=${titles.size}`);
check('canonical-exact', canonIssues.length === 0, canonIssues.length ? canonIssues.join('; ') : `checked=${indexableUrls.length}`);
check('single-h1', h1Issues.length === 0, h1Issues.length ? h1Issues.join('; ') : `checked=${indexableUrls.length}`);
check('nav-articles-and-qa-visible', navEntranceMissing.length === 0, navEntranceMissing.length ? navEntranceMissing.join('; ') : 'desktop+mobile 100% present');
check('telegram-rule', !headerHasTg && footerHasTg && contactHasTg && oldTgHits.length === 0, `headerTg=${headerHasTg}, footerTg=${footerHasTg}, contactTg=${contactHasTg}, oldAceHits=${oldTgHits.length}`);
check('ban-internal-prod-markers', bannedProdHits.length === 0, bannedProdHits.length ? bannedProdHits.join('; ') : 'hits=0');
check('ban-visible-rss-sitemap', bannedRssSitemapHits.length === 0, bannedRssSitemapHits.length ? bannedRssSitemapHits.join('; ') : 'hits=0');
check('ban-huanqiuti-special-nav', bannedBrandNavHits.length === 0, bannedBrandNavHits.length ? bannedBrandNavHits.join('; ') : 'hits=0');
check('ban-go-gateway', goHits.length === 0, goHits.length ? goHits.join('; ') : 'hits=0');
check('ban-old-affiliate-urls', oldAffHits.length === 0, oldAffHits.length ? oldAffHits.join('; ') : 'hits=0');
check('ban-15-cny-plan', ban15Hits.length === 0, ban15Hits.length ? ban15Hits.join('; ') : 'hits=0');
check('affiliate-rel-target', badRelHits.length === 0, badRelHits.length ? badRelHits.join('; ') : 'all compliant');
check('internal-links', brokenLinks.length === 0, brokenLinks.length ? brokenLinks.slice(0, 10).join('; ') : 'broken=0');
check('faq-dom-jsonld-1to1', faqSchemaMismatch.length === 0 && faqDomPages === 222, `pages=${faqDomPages}, mismatches=${faqSchemaMismatch.length} ${faqSchemaMismatch.join('; ')}`);
check('sensitive-scan-dist', sensitiveHits.length === 0, sensitiveHits.length ? sensitiveHits.join('; ') : 'hits=0');

// Check headers & Pagefind artifacts
const hdrPath = path.join(distDir, '_headers');
const headersOk = fs.existsSync(hdrPath) && fs.readFileSync(hdrPath, 'utf8').includes("'wasm-unsafe-eval'");
check('cloudflare-headers-wasm-csp', headersOk, headersOk ? 'dist/_headers includes wasm-unsafe-eval' : 'MISSING');
const pfOk = fs.existsSync(path.join(distDir, 'pagefind', 'pagefind.js'));
check('pagefind-index-exists', pfOk, pfOk ? 'dist/pagefind/pagefind.js ready' : 'MISSING');

// Source scan for old URLs / @ace668811
const srcFiles = walkFiles(srcDir);
const srcBad = [];
for (const sf of srcFiles) {
  const txt = fs.readFileSync(sf, 'utf8');
  if (txt.includes('@ace668811')) srcBad.push(`${path.relative(root, sf)}:@ace668811`);
  if (txt.includes('haozevpn.jlyvipaff.com')) srcBad.push(`${path.relative(root, sf)}:old-jly`);
  if (txt.includes('PQhPFDhO')) srcBad.push(`${path.relative(root, sf)}:old-gnt`);
}
check('src-old-values-zero', srcBad.length === 0, srcBad.length ? srcBad.join('; ') : 'hits=0');

const report = {
  generatedAt: new Date().toISOString(),
  site: SITE,
  htmlFileCount: htmlFiles.length,
  indexableUrlCount: idxSet.size,
  sitemapUrlCount: smSet.size,
  missingUrls: missing,
  extraUrls: extra,
  uniqueFaqCount: allFaqs.length,
  totalChecks: results.length,
  passedChecks: results.length - failures,
  failedChecks: failures,
  checks: results
};
fs.writeFileSync(path.join(outDir, 'qa-verify.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(`QA_SUMMARY: ${report.passedChecks}/${report.totalChecks} passed (failures=${failures})`);
process.exit(failures === 0 ? 0 : 1);
