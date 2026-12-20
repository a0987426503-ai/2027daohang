import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const outDir = path.join(root, 'qa-output');
fs.mkdirSync(outDir, { recursive: true });

function listFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

function copyFiltered(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', '.astro', 'qa-output'].includes(e.name) || e.name.startsWith('.env')) continue;
    const sp = path.join(src, e.name);
    const dp = path.join(dest, e.name);
    if (e.isDirectory()) copyFiltered(sp, dp);
    else fs.copyFileSync(sp, dp);
  }
}

function buildZip(zipName, setupFn, readmeText) {
  const zipPath = path.join(outDir, zipName);
  const stageDir = path.join(outDir, `_stage_${zipName.replace(/\.zip$/, '')}`);
  const testDir = path.join(outDir, `_verify_${zipName.replace(/\.zip$/, '')}`);
  for (const p of [stageDir, testDir, zipPath]) {
    if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
  }
  fs.mkdirSync(stageDir, { recursive: true });
  setupFn(stageDir);
  fs.writeFileSync(path.join(stageDir, 'README.md'), readmeText, 'utf8');

  const files = listFiles(stageDir).sort();
  let totalBytes = 0;
  const manifestLines = [];
  for (const f of files) {
    const rel = path.relative(stageDir, f).replace(/\\/g, '/');
    const buf = fs.readFileSync(f);
    totalBytes += buf.length;
    manifestLines.push(`${crypto.createHash('sha256').update(buf).digest('hex')}  ${buf.length}  ${rel}`);
  }
  fs.writeFileSync(path.join(stageDir, 'MANIFEST.txt'), manifestLines.join('\n') + '\n', 'utf8');

  execFileSync('powershell.exe', ['-NoProfile', '-Command', `Compress-Archive -Path '${stageDir}\\*' -DestinationPath '${zipPath}' -Force`], { stdio: 'inherit' });
  execFileSync('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -Path '${zipPath}' -DestinationPath '${testDir}' -Force`], { stdio: 'inherit' });

  const stagedCount = listFiles(stageDir).length;
  const extractedCount = listFiles(testDir).length;
  const zipBuf = fs.readFileSync(zipPath);
  const sha = crypto.createHash('sha256').update(zipBuf).digest('hex');

  // Verify zero qa-output/zip leak inside source ZIP
  const extractedRels = listFiles(testDir).map((f) => path.relative(testDir, f).replace(/\\/g, '/'));
  const badInSource = zipName.includes('-source-')
    ? extractedRels.filter((r) => r.startsWith('qa-output/') || r.endsWith('.zip') || r.startsWith('dist/') || r.startsWith('node_modules/') || r.startsWith('.git/'))
    : [];

  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.rmSync(testDir, { recursive: true, force: true });

  if (stagedCount !== extractedCount) throw new Error(`Count mismatch for ${zipName}: ${stagedCount} vs ${extractedCount}`);
  if (badInSource.length > 0) throw new Error(`Forbidden files leaked in source ZIP: ${badInSource.join(', ')}`);

  return { zipName, zipPath, sizeBytes: zipBuf.length, uncompressedBytes: totalBytes, fileCount: stagedCount, sha256: sha, integrityOk: true };
}

const pricing = JSON.parse(fs.readFileSync(path.join(outDir, 'task10-pricing-report.json'), 'utf8'));
const nav = JSON.parse(fs.readFileSync(path.join(outDir, 'task10-nav-report.json'), 'utf8'));
const browser = JSON.parse(fs.readFileSync(path.join(outDir, 'task10-browser-qa.json'), 'utf8'));

const srcRes = buildZip(
  '2027daohang-homes-TASK10-source-20261221.zip',
  (stage) => {
    for (const d of ['src', 'public', 'planning', 'scripts']) {
      if (fs.existsSync(path.join(root, d))) copyFiltered(path.join(root, d), path.join(stage, d));
    }
    for (const f of ['package.json', 'package-lock.json', 'astro.config.mjs', 'tsconfig.json', '.node-version', '.gitignore']) {
      if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(stage, f));
    }
  },
  `# 2027 节点导航站 — TASK 10 整改版完整源码交付包\n\n- 域名：https://2027daohang.homes\n- 整改内容：\n  1. 全站统一 8 折参考价与年付月均折算主展示（14 家公开优惠码品牌 ×0.8，6 家无公开优惠码品牌保持原价；SSOT 原始 \`priceCny\` 未修改；全年共用总量池不拆算月流量；归档文章/FAQ/搜索页添加口径提示而不改写正文）。\n  2. 桌面端主导航（>=980px）相对于可视内容中心（\`clientWidth/2\`）绝对居中（最大偏移 ${nav.maxAbsClientCenterOffsetPx}px，与 Logo 最小间距 ${nav.minBrandNavGapPx}px），移动端抽屉无回归。\n- 资产完整保留：20 家品牌、78 档参考套餐、200/200 正式文章、2,220 条唯一 FAQ、Pagefind 全文搜索、Sitemap 双向一致、CSP 安全头。\n- 隔离保证：本源码包不包含 \`qa-output/\`、\`dist/\`、\`node_modules/\`、\`.git/\` 或任何内部验收截图与 ZIP。\n`
);

const evRes = buildZip(
  '2027daohang-homes-TASK10-evidence-20261221.zip',
  (stage) => {
    const rep = path.join(stage, 'reports');
    fs.mkdirSync(rep, { recursive: true });
    for (const f of fs.readdirSync(outDir)) {
      if (f.endsWith('.json') || f.endsWith('.md') || f.endsWith('.log')) {
        fs.copyFileSync(path.join(outDir, f), path.join(rep, f));
      }
    }
    for (const sub of ['task10-screenshots-before', 'task10-screenshots']) {
      const sp = path.join(outDir, sub);
      if (fs.existsSync(sp)) copyFiltered(sp, path.join(stage, sub));
    }
  },
  `# 2027 节点导航站 — TASK 10 整改验收证据包\n\n- 域名：https://2027daohang.homes\n- 价格专项 QA：${pricing.status}（${pricing.brandsTotal} 品牌：${pricing.promoBrandsCount} 家含码 8 折 / ${pricing.nonPromoBrandsCount} 家无码原价，${pricing.tiersTotal} 档，errors=${pricing.errorsCount}）\n- 导航居中 QA：桌面最大偏移 ${nav.maxAbsClientCenterOffsetPx}px（clientWidth 中心）/ ${nav.maxAbsPageCenterOffsetPx}px（页面主容器中心）/ ${nav.maxAbsInnerWidthOffsetPx}px（含 15px 滚动条的 innerWidth），Logo 最小间距 ${nav.minBrandNavGapPx}px\n- 真实 Chrome 8 视口 QA：${browser.status}（${browser.coreViewportChecks} 项核心检测 + ${browser.brandPagesChecked} 家品牌页，overflows=${browser.overflows.length}，consoleErrors=${browser.consoleErrors.length}）\n- 包含整改前后对比截图（\`task10-screenshots-before/\` 与 \`task10-screenshots/\`）及全部 JSON/MD/LOG 报告。\n`
);

const manifest = {
  generatedAt: new Date().toISOString(),
  sourceZip: srcRes,
  evidenceZip: evRes
};
fs.writeFileSync(path.join(outDir, 'task10-zips-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
console.log(JSON.stringify(manifest, null, 2));
