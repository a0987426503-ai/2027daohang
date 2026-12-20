import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const parentRoot = 'D:\\公司赞助';
const targetName = '2027daohang.homes';
const outDir = path.join(root, 'qa-output');
fs.mkdirSync(outDir, { recursive: true });

// Minimal objective fact exclusions (ONLY exact brand/protocol/client/code tokens; never prose or sentences)
const MIN_FACT_TERMS = [
  '环球梯', '大佬云', '云界线', '神行加速', '闪电鼠', '榴莲云', '闪跃', '极连云', '光速云',
  '光年梯', '梯子云', '可信云', '浪网', '暮光加速', '快狸', '边缘节点', '飞V', '速界', '隐形人', '灵动云',
  'Clash Verge Rev', 'Shadowrocket', 'Mihomo', 'FlClash', 'v2rayN', 'v2rayNG', 'sing-box',
  'Hiddify', 'Karing', 'Stash', 'Surge', 'VLESS', 'Trojan', 'Shadowsocks', 'IEPL', 'IPLC', 'BGP',
  'HQ66', 'dly88', 'yjx888', 'sx0077', 'sds88', 'll88', 'shanyue', 'JLY888', 'AMM', 'GNT80', 'kxy80', 'kl888', 'xk808', 'sujie888'
];

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&amp;|&lt;|&gt;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function norm(text) {
  return text.replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, '').toLowerCase();
}

function normStrict(text) {
  let s = text;
  for (const t of MIN_FACT_TERMS) s = s.split(t).join('');
  return norm(s);
}

function ngrams(s, n = 8) {
  const set = new Set();
  for (let i = 0; i <= s.length - n; i++) set.add(s.slice(i, i + n));
  return set;
}

function walkHtml(dir, out = [], depth = 0) {
  if (!fs.existsSync(dir) || depth > 5) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['pagefind', '_astro', 'node_modules'].includes(e.name)) continue;
      walkHtml(p, out, depth + 1);
    } else if (e.isFile() && e.name.endsWith('.html')) {
      out.push(p);
    }
  }
  return out;
}

// 1. Pre-index ONLY our 10 new articles (inverted index -> exact same math, ~2MB RAM)
const articles = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-published.json'), 'utf8'));
const targetEntries = [];
const rawGramToIdx = new Map(); // gram -> Set of article indices
const strictGramToIdx = new Map();
const targetTitleMap = new Map(); // normTitle -> [article idx]
const targetFaqMap = new Map(); // normFaqQ -> [{idx, q}]

articles.forEach((art, idx) => {
  const htmlPath = path.join(root, 'dist', 'articles', art.slug, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const mainM = html.match(/<main[\s\S]*?<\/main>/i);
  const txt = stripTags(mainM ? mainM[0] : html);
  const rGrams = ngrams(norm(txt), 8);
  const sGrams = ngrams(normStrict(txt), 8);
  const cnChars = (txt.match(/[\u4e00-\u9fff]/g) || []).length;

  for (const g of rGrams) {
    if (!rawGramToIdx.has(g)) rawGramToIdx.set(g, []);
    rawGramToIdx.get(g).push(idx);
  }
  for (const g of sGrams) {
    if (!strictGramToIdx.has(g)) strictGramToIdx.set(g, []);
    strictGramToIdx.get(g).push(idx);
  }

  const tn = norm(art.title);
  if (!targetTitleMap.has(tn)) targetTitleMap.set(tn, []);
  targetTitleMap.get(tn).push(idx);

  for (const f of art.faqs) {
    const qn = norm(f.question);
    if (!targetFaqMap.has(qn)) targetFaqMap.set(qn, []);
    targetFaqMap.get(qn).push({ idx, q: f.question });
  }

  targetEntries.push({
    art,
    cnChars,
    rawTotal: rGrams.size,
    strictTotal: sGrams.size,
    rawHits: new Map(), // gram -> first owner "site/rel"
    strictHits: new Set(),
    titleDupSources: new Set(),
    faqDupList: new Set(),
    siteHitCounts: {}
  });
});

// Check internal duplicates among the 10 articles themselves
for (const [tn, idxs] of targetTitleMap) {
  if (idxs.length > 1) {
    for (const i of idxs) targetEntries[i].titleDupSources.add('internal-batch');
  }
}
for (const [qn, list] of targetFaqMap) {
  if (list.length > 1) {
    for (const x of list) targetEntries[x.idx].faqDupList.add(x.q);
  }
}

// 2. Stream ALL readable HTML files across ALL 44 historical dirs (read-only)
const histDirs = fs.readdirSync(parentRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== targetName)
  .map((d) => d.name)
  .sort();

const histCoverage = [];
let totalHistPages = 0;

for (const dir of histDirs) {
  const distP = path.join(parentRoot, dir, 'dist');
  if (!fs.existsSync(distP)) {
    histCoverage.push({ dir, status: 'skipped-no-dist', pages: 0 });
    continue;
  }
  const files = walkHtml(distP);
  let pagesRead = 0;
  for (const f of files) {
    try {
      const rel = path.relative(distP, f).replace(/\\/g, '/');
      if (rel.startsWith('search/') || rel === '404.html') continue;
      const html = fs.readFileSync(f, 'utf8');
      const owner = `${dir}/${rel}`;

      // Title / H1 exact check
      const tm = html.match(/<title[^>]*>([^<]{2,160})<\/title>/i);
      if (tm) {
        const tn = norm(tm[1]);
        if (targetTitleMap.has(tn)) {
          for (const i of targetTitleMap.get(tn)) targetEntries[i].titleDupSources.add(owner);
        }
      }
      const h1m = html.match(/<h1[^>]*>([\s\S]{2,200}?)<\/h1>/i);
      if (h1m) {
        const hn = norm(stripTags(h1m[1]));
        if (targetTitleMap.has(hn)) {
          for (const i of targetTitleMap.get(hn)) targetEntries[i].titleDupSources.add(owner);
        }
      }

      // FAQ exact check
      for (const sm of html.matchAll(/<summary[^>]*>([\s\S]{6,220}?)<\/summary>/gi)) {
        const qn = norm(stripTags(sm[1]));
        if (targetFaqMap.has(qn)) {
          for (const x of targetFaqMap.get(qn)) targetEntries[x.idx].faqDupList.add(`${x.q} [${owner}]`);
        }
      }

      // Exact 8-gram containment check
      const mainM = html.match(/<main[\s\S]*?<\/main>/i);
      const txt = stripTags(mainM ? mainM[0] : html);
      const rNorm = norm(txt);
      const seenPageRaw = new Set();
      for (let i = 0; i <= rNorm.length - 8; i++) {
        const g = rNorm.slice(i, i + 8);
        const list = rawGramToIdx.get(g);
        if (!list) continue;
        for (const idx of list) {
          const te = targetEntries[idx];
          if (!te.rawHits.has(g)) te.rawHits.set(g, owner);
          if (!seenPageRaw.has(`${idx}:${g}`)) {
            seenPageRaw.add(`${idx}:${g}`);
            te.siteHitCounts[dir] = (te.siteHitCounts[dir] || 0) + 1;
          }
        }
      }
      const sNorm = normStrict(txt);
      for (let i = 0; i <= sNorm.length - 8; i++) {
        const g = sNorm.slice(i, i + 8);
        const list = strictGramToIdx.get(g);
        if (!list) continue;
        for (const idx of list) targetEntries[idx].strictHits.add(g);
      }
      pagesRead++;
    } catch { /* skip unreadable */ }
  }
  totalHistPages += pagesRead;
  histCoverage.push({ dir, status: 'scanned', pages: pagesRead });
}

// 3. Summarize results
let rawTotal = 0, rawHitsTotal = 0, strictTotal = 0, strictHitsTotal = 0, zeroTolHits = 0;
const results = targetEntries.map((te) => {
  const rCount = te.rawHits.size;
  const sCount = te.strictHits.size;
  rawTotal += te.rawTotal; rawHitsTotal += rCount;
  strictTotal += te.strictTotal; strictHitsTotal += sCount;

  const rawPct = Number(((rCount / Math.max(1, te.rawTotal)) * 100).toFixed(2));
  const strictPct = Number(((sCount / Math.max(1, te.strictTotal)) * 100).toFixed(2));
  const tDup = te.titleDupSources.size > 0;
  const fDup = te.faqDupList.size;
  if (tDup) zeroTolHits++;
  zeroTolHits += fDup;

  const topMatchingSites = Object.entries(te.siteHitCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([site, count]) => ({ site, count }));

  const sampleHitFragments = [...te.rawHits.entries()].slice(0, 8).map(([gram, source]) => ({ gram, source }));

  return {
    id: te.art.id,
    slug: te.art.slug,
    title: te.art.title,
    articleType: te.art.articleType,
    searchIntent: te.art.searchIntent,
    bodyChineseChars: te.cnChars,
    raw8gramCount: te.rawTotal,
    rawHitCount: rCount,
    rawOverlapPct: rawPct,
    strict8gramCount: te.strictTotal,
    strictHitCount: sCount,
    strictOverlapPct: strictPct,
    titleExactDup: tDup,
    titleDupSources: [...te.titleDupSources],
    faqDupCount: fDup,
    faqDups: [...te.faqDupList],
    topMatchingSites,
    sampleHitFragments,
    pass: strictPct <= 10 && !tDup && fDup === 0
  };
});

const batchRawPct = Number(((rawHitsTotal / Math.max(1, rawTotal)) * 100).toFixed(2));
const batchStrictPct = Number(((strictHitsTotal / Math.max(1, strictTotal)) * 100).toFixed(2));
const maxRawPct = Math.max(...results.map((r) => r.rawOverlapPct));
const maxStrictPct = Math.max(...results.map((r) => r.strictOverlapPct));
const overallPass = batchStrictPct <= 10 && maxStrictPct <= 10 && zeroTolHits === 0 && results.every((r) => r.pass);

const report = {
  generatedAt: new Date().toISOString(),
  target: targetName,
  algorithm: 'Inverted exact 8-gram character containment against ALL readable HTML pages across 44 historical directories (both raw unexcluded and strict minimal-fact exclusion disclosed)',
  thresholdPct: 10,
  historicalDirsTotal: histDirs.length,
  historicalDirsScanned: histCoverage.filter((c) => c.status === 'scanned').length,
  historicalDirsSkipped: histCoverage.filter((c) => c.status !== 'scanned').length,
  historicalPagesIndexed: totalHistPages,
  skippedDirs: histCoverage.filter((c) => c.status !== 'scanned'),
  articlesChecked: results.length,
  batchRawOverlapPct: batchRawPct,
  batchStrictOverlapPct: batchStrictPct,
  maxArticleRawPct: maxRawPct,
  maxArticleStrictPct: maxStrictPct,
  zeroToleranceHits: zeroTolHits,
  overallPass,
  articles: results
};

fs.writeFileSync(path.join(outDir, 'task04-originality-report.json'), JSON.stringify(report, null, 2), 'utf8');

const md = [
  '# 2027 节点导航站 — 10 篇正式文章跨 44 站原创性检测报告',
  '',
  `- 生成时间：${report.generatedAt}`,
  `- 对照范围：\`D:\\公司赞助\\\` 下 ${report.historicalDirsTotal} 个历史目录（扫描 **${report.historicalDirsScanned}** 个 / 共 **${totalHistPages}** 个 HTML 页面，无 dist 跳过 ${report.historicalDirsSkipped} 个）`,
  `- 门禁上限：单篇及整组跨站实质重合度 \`≤10%\`，标题/FAQ 精确重复零容忍`,
  `- 整组原始 8-gram 包含率：**${batchRawPct}%**（最高单篇 **${maxRawPct}%**）`,
  `- 整组最小客观事实排除后实质包含率：**${batchStrictPct}%**（最高单篇 **${maxStrictPct}%**）`,
  `- 零容忍命中（标题重复 / FAQ 题干重复）：**${zeroTolHits}**`,
  `- 总结论：**${overallPass ? 'PASS' : 'FAIL'}**`,
  '',
  '| 内部ID | 文章标题 | 类型 | 正文汉字 | 原始% | 排除后% | 最高对照来源 | 重复标题 | 重复FAQ | 结论 |',
  '| :--- | :--- | :--- |---:|---:|---:| :--- | :---: |---:| :---: |',
  ...results.map((r) => `| ${r.id} | ${r.title} | ${r.articleType} | ${r.bodyChineseChars} | ${r.rawOverlapPct}% | ${r.strictOverlapPct}% | ${r.topMatchingSites.slice(0, 2).map((s) => `${s.site}(${s.count})`).join(', ') || '无'} | ${r.titleExactDup ? '是' : '否'} | ${r.faqDupCount} | ${r.pass ? 'PASS' : 'FAIL'} |`),
  '',
  '## 跳过目录（无 dist/）',
  ...report.skippedDirs.map((s) => `- \`${s.dir}\`: ${s.status}`)
];
fs.writeFileSync(path.join(outDir, 'task04-originality-report.md'), md.join('\n') + '\n', 'utf8');

console.log(`HIST_SCANNED=${report.historicalDirsScanned}/${report.historicalDirsTotal} PAGES=${totalHistPages}`);
console.log(`BATCH_RAW=${batchRawPct}% MAX_RAW=${maxRawPct}%`);
console.log(`BATCH_STRICT=${batchStrictPct}% MAX_STRICT=${maxStrictPct}% ZERO_TOL=${zeroTolHits}`);
console.log('PER_ARTICLE=' + JSON.stringify(results.map((r) => ({ id: r.id, cn: r.bodyChineseChars, raw: r.rawOverlapPct, strict: r.strictOverlapPct, tdup: r.titleExactDup, fdup: r.faqDupCount, top: r.topMatchingSites[0]?.site || '' }))));
console.log('ORIGINALITY_EXIT=' + (overallPass ? 'PASS' : 'FAIL'));
process.exit(overallPass ? 0 : 1);
