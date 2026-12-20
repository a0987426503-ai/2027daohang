import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const parentRoot = 'D:\\公司赞助';
const targetName = '2027daohang.homes';
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'qa-output');
fs.mkdirSync(outDir, { recursive: true });

function jaccard(setA, setB) {
  if (!setA.size && !setB.size) return 0;
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, '')
    .trim();
}

function ngrams(text, n = 8) {
  const s = text.replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, '').toLowerCase();
  const set = new Set();
  for (let i = 0; i <= s.length - n; i++) set.add(s.slice(i, i + n));
  return set;
}

function extractCssTokens(css) {
  const colors = new Set();
  for (const m of css.matchAll(/#[0-9a-fA-F]{6}\b/g)) colors.add(m[0].toUpperCase());
  const vars = new Set();
  for (const m of css.matchAll(/--([a-z0-9-]+)/gi)) vars.add(m[1].toLowerCase());
  return { colors, vars };
}

function extractDomClasses(html) {
  const s = new Set();
  for (const m of html.matchAll(/class="([^"]+)"/gi)) {
    for (const cls of m[1].split(/\s+/)) {
      if (cls && !cls.startsWith('astro-')) s.add(cls);
    }
  }
  return s;
}

function extractNavLabels(html) {
  const s = new Set();
  for (const nm of html.matchAll(/<nav[^>]*>([\s\S]{0,4000}?)<\/nav>/gi)) {
    for (const a of nm[1].matchAll(/<a[^>]*>([\s\S]{1,80}?)<\/a>/gi)) {
      const t = a[1].replace(/<[^>]+>/g, '').replace(/\s+/g, '').trim();
      if (t) s.add(t);
    }
  }
  return s;
}

function extractTagSignature(html) {
  const bodyM = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyM ? bodyM[1] : html;
  const tags = [...body.matchAll(/<(header|nav|main|section|article|aside|table|footer|details|form)\b/gi)].map((m) => m[1].toLowerCase());
  const bigrams = new Set();
  for (let i = 0; i < tags.length - 1; i++) bigrams.add(`${tags[i]}>${tags[i + 1]}`);
  return bigrams;
}

// Target features
const curHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const curCss = fs.readFileSync(path.join(root, 'src', 'styles', 'atlas.css'), 'utf8');
const curText = stripTags(curHtml.match(/<main[\s\S]*?<\/main>/i)?.[0] || curHtml);
const curGrams = ngrams(curText, 8);
const curTokens = extractCssTokens(curCss);
const curClasses = extractDomClasses(curHtml);
const curNavs = extractNavLabels(curHtml);
const curTagSig = extractTagSignature(curHtml);

// Compare against all 44 historical dirs read-only
const dirs = fs.readdirSync(parentRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== targetName)
  .map((d) => d.name)
  .sort();

const compared = [];
const skipped = [];

for (const name of dirs) {
  const full = path.join(parentRoot, name);
  const idx = path.join(full, 'dist', 'index.html');
  if (!fs.existsSync(idx)) {
    skipped.push({ dir: name, reason: 'no dist/index.html' });
    continue;
  }
  const hHtml = fs.readFileSync(idx, 'utf8');
  let hCss = '';
  const cssDirs = [path.join(full, 'src', 'styles'), path.join(full, 'dist', '_astro')];
  for (const cd of cssDirs) {
    if (!fs.existsSync(cd)) continue;
    for (const f of fs.readdirSync(cd)) {
      if (f.endsWith('.css')) hCss += fs.readFileSync(path.join(cd, f), 'utf8').slice(0, 15000);
    }
    if (hCss) break;
  }
  const hText = stripTags(hHtml.match(/<main[\s\S]*?<\/main>/i)?.[0] || hHtml);
  const hGrams = ngrams(hText, 8);
  const hTokens = extractCssTokens(hCss);
  const hClasses = extractDomClasses(hHtml);
  const hNavs = extractNavLabels(hHtml);
  const hTagSig = extractTagSignature(hHtml);

  const contentOverlap = jaccard(curGrams, hGrams);
  const colorSim = jaccard(curTokens.colors, hTokens.colors);
  const varSim = jaccard(curTokens.vars, hTokens.vars);
  const classSim = jaccard(curClasses, hClasses);
  const navSim = jaccard(curNavs, hNavs);
  const tagSim = jaccard(curTagSig, hTagSig);
  // Weighted automated template/DOM/style fingerprint similarity (disclosed explicitly; does NOT replace human visual review)
  const templateScore = 0.25 * colorSim + 0.15 * varSim + 0.25 * classSim + 0.2 * navSim + 0.15 * tagSim;

  compared.push({
    dir: name,
    content8gramPct: Number((contentOverlap * 100).toFixed(2)),
    templateFingerprintPct: Number((templateScore * 100).toFixed(2)),
    dims: {
      colorPct: Number((colorSim * 100).toFixed(2)),
      cssVarPct: Number((varSim * 100).toFixed(2)),
      classPct: Number((classSim * 100).toFixed(2)),
      navPct: Number((navSim * 100).toFixed(2)),
      tagBigramPct: Number((tagSim * 100).toFixed(2))
    }
  });
}

compared.sort((a, b) => b.templateFingerprintPct - a.templateFingerprintPct);
const maxContent = Math.max(...compared.map((c) => c.content8gramPct));
const maxTemplate = Math.max(...compared.map((c) => c.templateFingerprintPct));
const passContent = maxContent <= 10;
const passTemplate = maxTemplate <= 10;

const report = {
  generatedAt: new Date().toISOString(),
  target: targetName,
  algorithm: {
    contentMetric: '8-gram character Jaccard on normalized <main> text (raw, unexcluded)',
    templateMetric: '0.25*colorHex + 0.15*cssVar + 0.25*className + 0.20*navLabel + 0.15*tagBigram (automated DOM/CSS proxy; not a substitute for human screenshot review)',
    thresholdPct: 10
  },
  totalHistoricalDirs: dirs.length,
  comparedCount: compared.length,
  skippedCount: skipped.length,
  skipped,
  maxContent8gramPct: maxContent,
  maxTemplateFingerprintPct: maxTemplate,
  contentPass: passContent,
  templatePass: passTemplate,
  top10TemplateMatches: compared.slice(0, 10),
  top5ContentMatches: [...compared].sort((a, b) => b.content8gramPct - a.content8gramPct).slice(0, 5),
  allResults: compared
};

fs.writeFileSync(path.join(outDir, 'template-and-content-diff.json'), JSON.stringify(report, null, 2), 'utf8');

const mdLines = [
  '# 跨站原创性与模板/视觉指纹基线对照报告',
  '',
  `- 生成时间：${report.generatedAt}`,
  `- 目标站点：\`https://${targetName}\``,
  `- 历史只读目录总数：${dirs.length}（完成成品比对 ${compared.length} 个，无 dist 跳过 ${skipped.length} 个）`,
  `- 门槛：内容实质重合度 \`≤10%\`、模板/视觉指纹相似度 \`≤10%\``,
  `- 首页 8-gram 原始最高值：**${maxContent}%**（${passContent ? 'PASS' : 'FAIL'}）`,
  `- 模板/CSS/DOM 自动化指纹最高值：**${maxTemplate}%**（${passTemplate ? 'PASS' : 'FAIL'}）`,
  '',
  '> 说明：自动化 DOM/CSS 指纹仅为机器代理指标，不等同于人工视觉截图审查；无 `dist/index.html` 的 5 个目录已如实列明。',
  '',
  '## 模板指纹最相似 Top 10',
  '| 历史目录 | 综合指纹 % | 色彩 % | CSS变量 % | 类名 % | 导航 % | 标签结构 % | 首页8-gram % |',
  '| :--- |---:|---:|---:|---:|---:|---:|---:|',
  ...compared.slice(0, 10).map((c) => `| \`${c.dir}\` | ${c.templateFingerprintPct} | ${c.dims.colorPct} | ${c.dims.cssVarPct} | ${c.dims.classPct} | ${c.dims.navPct} | ${c.dims.tagBigramPct} | ${c.content8gramPct} |`),
  '',
  '## 跳过目录（无 dist/index.html）',
  ...skipped.map((s) => `- \`${s.dir}\`: ${s.reason}`)
];
fs.writeFileSync(path.join(outDir, 'template-and-content-diff.md'), mdLines.join('\n') + '\n', 'utf8');

console.log(`DIFF_COMPARED=${compared.length} SKIPPED=${skipped.length}`);
console.log(`MAX_CONTENT_8GRAM=${maxContent}% (${passContent ? 'PASS' : 'FAIL'})`);
console.log(`MAX_TEMPLATE_FP=${maxTemplate}% (${passTemplate ? 'PASS' : 'FAIL'})`);
console.log('TOP5_TEMPLATE=' + JSON.stringify(compared.slice(0, 5).map((c) => ({ d: c.dir, t: c.templateFingerprintPct, c: c.content8gramPct, tag: c.dims.tagBigramPct, col: c.dims.colorPct, nav: c.dims.navPct }))));
process.exit(passContent && passTemplate ? 0 : 1);
