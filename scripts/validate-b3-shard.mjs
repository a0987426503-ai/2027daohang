import fs from 'node:fs';
import path from 'node:path';

const sid = process.argv[2];
if (!sid || !/^S(0[1-9]|10)$/.test(sid)) {
  throw new Error('Usage: node scripts/validate-b3-shard.mjs S01..S10');
}

const root = process.cwd();
const lower = sid.toLowerCase();
const dataDir = path.join(root, 'src', 'data');
const outDir = path.join(root, 'qa-output', 'b3-shard-qa');
fs.mkdirSync(outDir, { recursive: true });

const shardsPlan = JSON.parse(fs.readFileSync(path.join(root, 'qa-output', 'b3-shards-plan.json'), 'utf8'));
const expected = shardsPlan[sid];
const validRoutes = new Set(JSON.parse(fs.readFileSync(path.join(root, 'qa-output', 'b3-valid-routes.json'), 'utf8')));

// Load either a+b or single shard file
const partA = path.join(dataDir, `b3-${lower}a.json`);
const partB = path.join(dataDir, `b3-${lower}b.json`);
const mergedPath = path.join(dataDir, `b3-${lower}.json`);
let list;
if (fs.existsSync(partA) && fs.existsSync(partB)) {
  const a = JSON.parse(fs.readFileSync(partA, 'utf8'));
  const b = JSON.parse(fs.readFileSync(partB, 'utf8'));
  list = [...a, ...b];
  fs.writeFileSync(mergedPath, JSON.stringify(list, null, 2) + '\n', 'utf8');
} else if (fs.existsSync(mergedPath)) {
  list = JSON.parse(fs.readFileSync(mergedPath, 'utf8'));
} else {
  throw new Error(`Missing shard files for ${sid} (${partA}+${partB} or ${mergedPath})`);
}

const brandFaqs = JSON.parse(fs.readFileSync(path.join(dataDir, 'brand-faqs.json'), 'utf8'));
const siteFaqs = JSON.parse(fs.readFileSync(path.join(dataDir, 'site-faqs.json'), 'utf8'));
const pub40 = JSON.parse(fs.readFileSync(path.join(dataDir, 'articles-published.json'), 'utf8')).slice(0, 40);

const existingQs = new Map();
for (const f of [...siteFaqs.homeFaqs, ...siteFaqs.hubFaqs]) existingQs.set(f.question.trim(), 'site');
for (const g of brandFaqs) for (const f of g.faqs) existingQs.set(f.question.trim(), `brand:${g.slug}`);
for (const a of pub40) for (const f of a.faqs) existingQs.set(f.question.trim(), `pub:${a.id}`);

// Check any other already-merged b3 shards
for (let i = 1; i <= 10; i++) {
  const otherSid = 'S' + String(i).padStart(2, '0');
  if (otherSid === sid) continue;
  const op = path.join(dataDir, `b3-${otherSid.toLowerCase()}.json`);
  if (fs.existsSync(op)) {
    try {
      for (const a of JSON.parse(fs.readFileSync(op, 'utf8'))) {
        for (const f of a.faqs || []) existingQs.set(f.question.trim(), `${otherSid}:${a.id}`);
      }
    } catch { /* ignore in-flight */ }
  }
}

const cnCount = (s) => (String(s || '').match(/[\u4e00-\u9fff]/g) || []).length;
const norm = (t) => String(t || '').replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, '').toLowerCase();
const ngrams = (s, n = 8) => {
  const set = new Set();
  for (let i = 0; i <= s.length - n; i++) set.add(s.slice(i, i + n));
  return set;
};

const BANNED = [
  '试生产', '首轮10篇', '首轮 10 篇', '批次编号', '技术分片', '分片编号',
  '内部QA', '内部 QA', 'QA状态', 'QA 状态', '待生产', '待验收', '未生产', '待发布',
  'TASK 01', 'TASK 02', 'TASK 03', 'TASK 04', 'TASK 05', 'TASK 06', 'TASK 07', 'SSOT',
  'haozevpn.jlyvipaff.com', 'PQhPFDhO', '/go/', '@ace668811', 'sitemap', 'rss.xml', '网站地图', '站点地图'
];

const errors = [];
const localQs = new Set();
const articleStats = [];
const artGrams = [];

if (list.length !== 10) errors.push(`Expected 10 articles, got ${list.length}`);

// Check pub40 grams for lightweight self-overlap check
const pubGrams = new Set();
for (const a of pub40) {
  const s = norm([a.directAnswer, ...(a.sections || []).flatMap((sec) => [...(sec.paragraphs || []), ...(sec.bullets || [])])].join(' '));
  for (const g of ngrams(s, 8)) pubGrams.add(g);
}

for (let i = 0; i < Math.min(list.length, expected.length); i++) {
  const a = list[i];
  const exp = expected[i];
  if (a.id !== exp.id) errors.push(`idx ${i}: id=${a.id} != ${exp.id}`);
  if (a.slug !== exp.slug) errors.push(`${a.id}: slug=${a.slug} != ${exp.slug}`);
  if (a.title !== exp.title) errors.push(`${a.id}: title mismatch`);
  if (a.category !== exp.pillar) errors.push(`${a.id}: category=${a.category} != ${exp.pillar}`);
  if (a.articleType !== exp.type) errors.push(`${a.id}: articleType=${a.articleType} != ${exp.type}`);
  if (a.searchIntent !== exp.intent) errors.push(`${a.id}: searchIntent=${a.searchIntent} != ${exp.intent}`);
  if (a.primaryKeyword !== exp.kw) errors.push(`${a.id}: primaryKeyword=${a.primaryKeyword} != ${exp.kw}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.datePublished || '')) errors.push(`${a.id}: bad datePublished`);
  if (!Array.isArray(a.sections) || a.sections.length < 3) errors.push(`${a.id}: sections < 3`);
  if (!Array.isArray(a.references) || a.references.length < 1) errors.push(`${a.id}: references < 1`);
  if (!Array.isArray(a.relatedLinks) || a.relatedLinks.length < 2) errors.push(`${a.id}: relatedLinks < 2`);
  for (const rl of a.relatedLinks || []) {
    const clean = (rl.href || '').split('#')[0].split('?')[0];
    if (!validRoutes.has(clean)) errors.push(`${a.id}: invalid relatedLink ${rl.href}`);
  }

  const visibleBlob = [
    a.title, a.seoTitle, a.description, a.summary, a.directAnswer,
    JSON.stringify(a.sections), JSON.stringify(a.references), JSON.stringify(a.faqs)
  ].join(' ');
  for (const b of BANNED) {
    if (visibleBlob.includes(b)) errors.push(`${a.id}: banned term "${b}"`);
  }
  if (/\bA(0\d{2}|1\d{2}|200)\b/.test(visibleBlob)) {
    const m = visibleBlob.match(/\bA(0\d{2}|1\d{2}|200)\b/);
    errors.push(`${a.id}: leaked internal ID "${m[0]}"`);
  }
  if (/15\s*元(?:套餐|档|入门)|¥15\b/.test(visibleBlob)) errors.push(`${a.id}: cancelled 15元 leak`);

  if (!Array.isArray(a.faqs) || a.faqs.length !== 10) {
    errors.push(`${a.id}: faqs=${a.faqs?.length} != 10`);
  }
  let minFaq = Infinity;
  let maxFaq = 0;
  for (const f of a.faqs || []) {
    const fc = cnCount(f.answer);
    if (fc < minFaq) minFaq = fc;
    if (fc > maxFaq) maxFaq = fc;
    if (fc < 50) errors.push(`${f.id}: answer cn=${fc} < 50`);
    const qt = (f.question || '').trim();
    if (existingQs.has(qt)) errors.push(`${f.id}: dup vs ${existingQs.get(qt)}: ${qt}`);
    if (localQs.has(qt)) errors.push(`${f.id}: dup internal: ${qt}`);
    localQs.add(qt);
  }

  const proseTxt = [
    a.directAnswer,
    ...(a.sections || []).flatMap((sec) => [sec.heading, ...(sec.paragraphs || []), ...(sec.bullets || [])]),
    ...(a.sections || []).flatMap((sec) => (sec.table?.rows || []).flat())
  ].join(' ');
  const bodyCn = cnCount(proseTxt);
  const gSet = ngrams(norm(proseTxt), 8);
  let pubHit = 0;
  for (const g of gSet) if (pubGrams.has(g)) pubHit++;
  const vsPubPct = Number(((pubHit / Math.max(1, gSet.size)) * 100).toFixed(2));
  artGrams.push({ id: a.id, set: gSet });

  articleStats.push({
    id: a.id,
    slug: a.slug,
    bodyCn,
    faqCount: (a.faqs || []).length,
    faqMinCn: minFaq,
    faqMaxCn: maxFaq,
    vsPub40Pct: vsPubPct
  });
}

// Intra-shard max pairwise overlap
let maxPair = { pair: '', pct: 0 };
for (let i = 0; i < artGrams.length; i++) {
  for (let j = i + 1; j < artGrams.length; j++) {
    let hit = 0;
    for (const g of artGrams[i].set) if (artGrams[j].set.has(g)) hit++;
    const pct = Number(((hit / Math.max(1, Math.min(artGrams[i].set.size, artGrams[j].set.size))) * 100).toFixed(2));
    if (pct > maxPair.pct) maxPair = { pair: `${artGrams[i].id}-${artGrams[j].id}`, pct };
  }
}

const report = {
  shard: sid,
  generatedAt: new Date().toISOString(),
  articleCount: list.length,
  faqCount: localQs.size,
  maxPairwiseOverlap: maxPair,
  errorCount: errors.length,
  errors,
  articles: articleStats,
  pass: errors.length === 0
};
fs.writeFileSync(path.join(outDir, `${sid}.json`), JSON.stringify(report, null, 2), 'utf8');
console.log(`${sid}_QA=${report.pass ? 'PASS' : 'FAIL'} ARTICLES=${list.length} FAQS=${localQs.size} MAX_PAIR=${maxPair.pct}%(${maxPair.pair}) ERRORS=${errors.length}`);
if (!report.pass) {
  console.log(errors.slice(0, 20).join('\n'));
  process.exit(1);
}
