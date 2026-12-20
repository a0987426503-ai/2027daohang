import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const outDir = path.join(root, 'qa-output');
fs.mkdirSync(outDir, { recursive: true });

const stamp = '20261220';
const zipName = `2027daohang-homes-TASK02-foundation-${stamp}.zip`;
const zipPath = path.join(outDir, zipName);
const stageDir = path.join(outDir, '_stage');

if (fs.existsSync(stageDir)) fs.rmSync(stageDir, { recursive: true, force: true });
if (fs.existsSync(zipPath)) fs.rmSync(zipPath, { force: true });
fs.mkdirSync(stageDir, { recursive: true });

const includeDirs = ['src', 'public', 'planning', 'scripts'];
const includeFiles = ['package.json', 'package-lock.json', 'astro.config.mjs', 'tsconfig.json', '.node-version', '.gitignore'];

function copyFiltered(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist' || e.name.startsWith('.env')) continue;
    const sp = path.join(src, e.name);
    const dp = path.join(dest, e.name);
    if (e.isDirectory()) copyFiltered(sp, dp);
    else fs.copyFileSync(sp, dp);
  }
}

for (const d of includeDirs) {
  const sp = path.join(root, d);
  if (fs.existsSync(sp)) copyFiltered(sp, path.join(stageDir, d));
}
for (const f of includeFiles) {
  const sp = path.join(root, f);
  if (fs.existsSync(sp)) fs.copyFileSync(sp, path.join(stageDir, f));
}

const qaDest = path.join(stageDir, 'qa-reports');
fs.mkdirSync(qaDest, { recursive: true });
for (const f of fs.readdirSync(outDir)) {
  if (f.endsWith('.json') || f.endsWith('.md') || f.endsWith('.log')) {
    fs.copyFileSync(path.join(outDir, f), path.join(qaDest, f));
  }
}

const readme = `# 2027 节点导航站 — TASK 02 交付快照包

- 项目名称：2027 节点导航站
- 正式域名：https://2027daohang.homes
- 阶段：TASK 02（项目初始化、独立 Site DNA、SSOT 数据、基础 Astro + Pagefind 站点与 200 篇内容规划）
- Git 状态：未初始化 Git（遵循本轮禁止 git init/commit/push 的要求）
- 分层状态：
  - PLANNING_COMPLETE: PASS（project-manifest、视觉差异化简报、SSOT 规划、信息架构、200 篇规划含 10 篇试生产、2,200 FAQ 架构）
  - SOURCE_IMPLEMENTED: PASS（Astro + Pagefind 基础站点已构建；20 家品牌详情、78 档参考套餐、220 条去重 FAQ 已集成；200 篇正式文章正文尚未生产，当前 0/200 已发布）
  - SITE_ACCEPTANCE_PASS: CONDITIONAL（静态构建、Pagefind、24 项 QA、跨站指纹与源码核验完成；待真实浏览器多视口截图与正式文章批次验收）
  - PRODUCTION_DEPLOYED: NOT_DEPLOYED
- 排除项：node_modules/、dist/、.astro/、.env*、.git/、历史博客目录。
`;
fs.writeFileSync(path.join(stageDir, 'README.md'), readme, 'utf8');

function listFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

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

const testDir = path.join(outDir, '_verify_extract');
if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
execFileSync('powershell.exe', [
  '-NoProfile', '-Command',
  `Expand-Archive -Path '${zipPath}' -DestinationPath '${testDir}' -Force`
], { stdio: 'inherit' });

const extractedCount = listFiles(testDir).length;
const stagedCount = listFiles(stageDir).length;
const zipBuf = fs.readFileSync(zipPath);
const zipSha256 = crypto.createHash('sha256').update(zipBuf).digest('hex');

fs.rmSync(stageDir, { recursive: true, force: true });
fs.rmSync(testDir, { recursive: true, force: true });

console.log(`ZIP_PATH=${zipPath}`);
console.log(`ZIP_SIZE_BYTES=${zipBuf.length}`);
console.log(`ZIP_SHA256=${zipSha256}`);
console.log(`STAGED_FILES=${stagedCount} EXTRACTED_FILES=${extractedCount}`);
console.log(`UNCOMPRESSED_BYTES=${totalBytes}`);
console.log(`INTEGRITY_OK=${stagedCount === extractedCount}`);
if (stagedCount !== extractedCount) process.exit(1);
