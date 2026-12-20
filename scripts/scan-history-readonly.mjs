import fs from 'node:fs';
import path from 'node:path';

const root = 'D:\\公司赞助';
const target = '2027daohang.homes';
const projectRoot = path.join(root, target);
const outPath = path.join(projectRoot, 'planning', 'historical-baseline-inventory.json');

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const dirs = fs.readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== target)
  .map((d) => d.name)
  .sort();

const items = [];
const navFreq = {};
const bgFreq = {};
const accFreq = {};
const layoutFreq = {};
const candidateNavs = ['节点总览', '服务目录', '梯队名单', '阅读索引', '疑问汇编', '费率对比', '资费换算', '站内查找', '评测口径', '节点名录', '文稿总目', '常见疑问', '航线总表', '套餐精算'];

for (const name of dirs) {
  const full = path.join(root, name);
  const rec = {
    dir: name,
    access: 'ok',
    framework: 'unknown',
    hasSrc: false,
    hasDist: false,
    distHtmlCount: 0,
    title: '',
    navLabels: [],
    bgTokens: [],
    accentTokens: [],
    layoutSignals: [],
    h1Text: ''
  };
  try {
    const pkgPath = path.join(full, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const deps = Object.assign({}, pkg.dependencies || {}, pkg.devDependencies || {});
      if (deps.astro) rec.framework = 'astro ' + deps.astro;
      else if (deps.vitepress) rec.framework = 'vitepress ' + deps.vitepress;
      else if (deps.next) rec.framework = 'next ' + deps.next;
      else if (deps.vite) rec.framework = 'vite ' + deps.vite;
      else rec.framework = 'other';
    }
    rec.hasSrc = fs.existsSync(path.join(full, 'src'));
    rec.hasDist = fs.existsSync(path.join(full, 'dist'));

    const idx = path.join(full, 'dist', 'index.html');
    if (fs.existsSync(idx)) {
      const html = fs.readFileSync(idx, 'utf8');
      const tm = html.match(/<title[^>]*>([^<]{0,160})<\/title>/i);
      if (tm) rec.title = tm[1].trim();
      const h1m = html.match(/<h1[^>]*>([\s\S]{0,300}?)<\/h1>/i);
      if (h1m) rec.h1Text = h1m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 100);

      const navMatches = [...html.matchAll(/<nav[^>]*>([\s\S]{0,5000}?)<\/nav>/gi)];
      const seenNav = new Set();
      for (const nm of navMatches.slice(0, 3)) {
        for (const m of nm[1].matchAll(/<a[^>]*>([\s\S]{1,120}?)<\/a>/gi)) {
          const l = m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
          if (l && l.length <= 24 && !seenNav.has(l)) {
            seenNav.add(l);
            rec.navLabels.push(l);
            navFreq[l] = (navFreq[l] || 0) + 1;
          }
        }
      }

      const signals = [];
      if (/class="[^"]*hero/i.test(html)) signals.push('hero-class');
      if (/sidebar/i.test(html)) signals.push('sidebar');
      if (/<aside/i.test(html)) signals.push('aside');
      if (/<table/i.test(html)) signals.push('home-table');
      if (/pagefind/i.test(html)) signals.push('pagefind');
      if (/drawer|mobile-menu/i.test(html)) signals.push('mobile-drawer');
      if (/grid-template-columns/i.test(html)) signals.push('inline-grid');
      if (/topbar|top-bar/i.test(html)) signals.push('topbar');
      rec.layoutSignals = signals;
      for (const s of signals) layoutFreq[s] = (layoutFreq[s] || 0) + 1;

      let cnt = 0;
      const walk = (p, depth) => {
        if (depth > 4) return;
        for (const e of fs.readdirSync(p, { withFileTypes: true })) {
          if (e.isFile() && e.name.endsWith('.html')) cnt++;
          else if (e.isDirectory()) walk(path.join(p, e.name), depth + 1);
        }
      };
      walk(path.join(full, 'dist'), 0);
      rec.distHtmlCount = cnt;
    }

    const cssFiles = [];
    const scanCss = (dir, depth) => {
      if (!fs.existsSync(dir) || depth > 2) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isFile() && e.name.endsWith('.css')) cssFiles.push(p);
        else if (e.isDirectory() && e.name !== 'node_modules') scanCss(p, depth + 1);
      }
    };
    scanCss(path.join(full, 'src', 'styles'), 0);
    if (!cssFiles.length) scanCss(path.join(full, 'dist', '_astro'), 0);
    for (const cf of cssFiles.slice(0, 3)) {
      const css = fs.readFileSync(cf, 'utf8').slice(0, 15000);
      for (const m of css.matchAll(/--[a-z0-9-]*(?:bg|canvas|paper|surface)[a-z0-9-]*\s*:\s*(#[0-9a-fA-F]{3,8})/gi)) {
        const c = m[1].toUpperCase();
        if (!rec.bgTokens.includes(c) && rec.bgTokens.length < 5) rec.bgTokens.push(c);
        bgFreq[c] = (bgFreq[c] || 0) + 1;
      }
      for (const m of css.matchAll(/--[a-z0-9-]*(?:accent|primary|brand|cta)[a-z0-9-]*\s*:\s*(#[0-9a-fA-F]{3,8})/gi)) {
        const c = m[1].toUpperCase();
        if (!rec.accentTokens.includes(c) && rec.accentTokens.length < 5) rec.accentTokens.push(c);
        accFreq[c] = (accFreq[c] || 0) + 1;
      }
    }
  } catch (err) {
    rec.access = 'error:' + err.message;
  }
  items.push(rec);
}

const inv = {
  generatedAt: new Date().toISOString(),
  targetProject: '2027 节点导航站',
  targetDomain: 'https://2027daohang.homes',
  mode: 'read-only-inventory',
  totalHistoricalDirs: items.length,
  distAvailableCount: items.filter((i) => i.hasDist).length,
  missingDistDirs: items.filter((i) => !i.hasDist).map((i) => i.dir),
  layoutSignalCounts: layoutFreq,
  commonNavLabels: Object.entries(navFreq).sort((a, b) => b[1] - a[1]).slice(0, 40),
  commonBgColors: Object.entries(bgFreq).sort((a, b) => b[1] - a[1]).slice(0, 25),
  commonAccentColors: Object.entries(accFreq).sort((a, b) => b[1] - a[1]).slice(0, 25),
  candidateNavCollisions: candidateNavs.map((k) => ({ label: k, usedByCount: navFreq[k] || 0 })),
  sites: items
};

fs.writeFileSync(outPath, JSON.stringify(inv, null, 2), 'utf8');
console.log('SAVED=' + outPath);
console.log('TOTAL=' + inv.totalHistoricalDirs + ' DIST_OK=' + inv.distAvailableCount);
console.log('NO_DIST=' + JSON.stringify(inv.missingDistDirs));
console.log('LAYOUT_SIGNALS=' + JSON.stringify(inv.layoutSignalCounts));
console.log('CANDIDATE_NAV_COLLISIONS=' + JSON.stringify(inv.candidateNavCollisions));
console.log('TOP_ACCENTS=' + JSON.stringify(inv.commonAccentColors.slice(0, 15)));
console.log('TOP_BGS=' + JSON.stringify(inv.commonBgColors.slice(0, 12)));
console.log('PALETTE_CHECK_PLUM=' + JSON.stringify(Object.keys(accFreq).filter((c) => /^#(3[0-9A-F]|4[0-9A-F]|5[0-9A-F]|6[0-9A-F])(1|2|3|4)/i.test(c)).slice(0, 15)));
console.log('PALETTE_CHECK_SLATE_TEAL=' + JSON.stringify(Object.keys(accFreq).filter((c) => /0F766E|0B3D26|2B4C59|24495C|1E4053|6B3E5E|7A344E|592E42/i.test(c))));
