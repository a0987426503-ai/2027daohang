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

const srcRes = buildZip(
  '2027daohang-homes-TASK03-source-20261220.zip',
  (stage) => {
    for (const d of ['src', 'public', 'planning', 'scripts']) {
      if (fs.existsSync(path.join(root, d))) copyFiltered(path.join(root, d), path.join(stage, d));
    }
    for (const f of ['package.json', 'package-lock.json', 'astro.config.mjs', 'tsconfig.json', '.node-version', '.gitignore']) {
      if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(stage, f));
    }
  },
  `# 2027 节点导航站 — TASK 03 源码快照包\n\n- 域名：https://2027daohang.homes\n- Git 状态：未初始化 Git（遵循用户禁止 git init/commit/push 边界）\n- 修复项：5 处内联脚本已外置至 public/js/*.js 以兼容严格 CSP script-src 'self' 'wasm-unsafe-eval'；修复页脚重复年份、页脚末行失衡、费率对比表列折行、首屏排版、移动端筛选条与菜单阴影。\n- 文章状态：正式文章 0/200 已发布（未开始 10 篇正文生产）。\n`
);

const evRes = buildZip(
  '2027daohang-homes-TASK03-evidence-20261220.zip',
  (stage) => {
    const rep = path.join(stage, 'reports');
    fs.mkdirSync(rep, { recursive: true });
    for (const f of fs.readdirSync(outDir)) {
      if (f.endsWith('.json') || f.endsWith('.md') || f.endsWith('.log')) {
        fs.copyFileSync(path.join(outDir, f), path.join(rep, f));
      }
    }
    for (const sub of ['task03-screenshots', 'task03-screenshots-before']) {
      const sp = path.join(outDir, sub);
      if (fs.existsSync(sp)) copyFiltered(sp, path.join(stage, sub));
    }
  },
  `# 2027 节点导航站 — TASK 03 浏览器视觉验收与整改证据包\n\n- 域名：https://2027daohang.homes\n- 包含：修复前截图 (task03-screenshots-before/)、修复后截图及 TOP 10 历史站并排对比图 (task03-screenshots/)、全部 JSON/MD QA 报告 (reports/)。\n- 范围：12 页面 × 8 视口 (96 组)、交互、拟真 Cloudflare _headers CSP + Pagefind WASM 实测、TOP 10 历史站只读截图。\n`
);

console.log(JSON.stringify([srcRes, evRes], null, 2));
