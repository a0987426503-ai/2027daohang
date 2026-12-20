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
    if (['node_modules', '.git', 'dist', '.astro'].includes(e.name) || e.name.startsWith('.env')) continue;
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
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    manifestLines.push(`${hash}  ${buf.length}  ${rel}`);
  }
  fs.writeFileSync(path.join(stageDir, 'MANIFEST.txt'), manifestLines.join('\n') + '\n', 'utf8');

  execFileSync('powershell.exe', [
    '-NoProfile', '-Command',
    `Compress-Archive -Path '${stageDir}\\*' -DestinationPath '${zipPath}' -Force`
  ], { stdio: 'inherit' });

  execFileSync('powershell.exe', [
    '-NoProfile', '-Command',
    `Expand-Archive -Path '${zipPath}' -DestinationPath '${testDir}' -Force`
  ], { stdio: 'inherit' });

  const stagedCount = listFiles(stageDir).length;
  const extractedCount = listFiles(testDir).length;
  const zipBuf = fs.readFileSync(zipPath);
  const sha = crypto.createHash('sha256').update(zipBuf).digest('hex');
  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.rmSync(testDir, { recursive: true, force: true });
  if (stagedCount !== extractedCount) throw new Error(`Count mismatch for ${zipName}: ${stagedCount} vs ${extractedCount}`);
  return { zipName, zipPath, sizeBytes: zipBuf.length, uncompressedBytes: totalBytes, fileCount: stagedCount, sha256: sha, integrityOk: true };
}

const orig = JSON.parse(fs.readFileSync(path.join(outDir, 'task07-originality-report.json'), 'utf8'));

const srcRes = buildZip(
  '2027daohang-homes-TASK07-source-20261220.zip',
  (stage) => {
    for (const d of ['src', 'public', 'planning', 'scripts']) {
      if (fs.existsSync(path.join(root, d))) copyFiltered(path.join(root, d), path.join(stage, d));
    }
    for (const f of ['package.json', 'package-lock.json', 'astro.config.mjs', 'tsconfig.json', '.node-version', '.gitignore']) {
      if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(stage, f));
    }
  },
  `# 2027 节点导航站 — TASK 07 完整源码快照包（B3 全量 100 篇完成）\n\n- 域名：https://2027daohang.homes\n- 交付范围：B3 全部 100 篇正式文章（A041–A140，10 个独立技术分片 S01–S10）及 1,000 条新增文章 FAQ；原 A001–A040 SHA-256 校验零改动保留。\n- 当前总量：正式文章 140/200、文章 FAQ 1,400/2,000、品牌 FAQ 200、首页及站点 FAQ 20、全站唯一 FAQ 1,620 条；尚未生产 A141–A200（60 篇）。\n- 原创性门禁（44 个历史目录 / 扫描 ${orig.historicalDirsScanned} 个 / ${orig.historicalPagesIndexed} 页）：整组原始 ${orig.batchRawOverlapPct}%、排除客观事实后 ${orig.batchStrictOverlapPct}%、单篇最高 ${orig.maxArticleStrictPct}%、零容忍命中 ${orig.zeroToleranceHits}。\n- Git 状态：未初始化 Git（遵循禁止 git init/commit/push 边界）。\n`
);

const evRes = buildZip(
  '2027daohang-homes-TASK07-evidence-20261220.zip',
  (stage) => {
    const rep = path.join(stage, 'reports');
    fs.mkdirSync(rep, { recursive: true });
    for (const f of fs.readdirSync(outDir)) {
      if (f.endsWith('.json') || f.endsWith('.md') || f.endsWith('.log')) {
        fs.copyFileSync(path.join(outDir, f), path.join(rep, f));
      }
    }
    const sqa = path.join(outDir, 'b3-shard-qa');
    if (fs.existsSync(sqa)) copyFiltered(sqa, path.join(stage, 'b3-shard-qa'));
    const sp = path.join(outDir, 'task07-screenshots');
    if (fs.existsSync(sp)) copyFiltered(sp, path.join(stage, 'task07-screenshots'));
  },
  `# 2027 节点导航站 — TASK 07 验收证据包（B3 全量 100 篇完成）\n\n- 域名：https://2027daohang.homes\n- 包含：全部 JSON/MD QA 报告（reports/）、10 个分片独立 QA 报告（b3-shard-qa/S01.json–S10.json）、320px/390px/1440px 实测截图与图集（task07-screenshots/）。\n`
);

console.log(JSON.stringify([srcRes, evRes], null, 2));
