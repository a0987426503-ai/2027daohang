import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const parts = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
  JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', `articles-part${n}.json`), 'utf8'))
);

// Integrity guard: verify A001-A020 match previous accepted TASK 05 snapshot byte-for-byte
const prevPublished = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-published.json'), 'utf8'));
const prev20 = prevPublished.slice(0, 20);
const cur20 = [...parts[0], ...parts[1], ...parts[2], ...parts[3]];
const h = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
if (h(prev20) !== h(cur20)) {
  throw new Error('PROTECTED BASELINE VIOLATION: A001-A020 differed from previously accepted TASK 05 snapshot!');
}

// Per-shard independent QA (S03: A021-A030, S04: A031-A040)
const brandFaqs = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'brand-faqs.json'), 'utf8'));
const siteFaqs = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'site-faqs.json'), 'utf8'));
const existingQs = new Set([
  ...siteFaqs.homeFaqs.map((f) => f.question),
  ...siteFaqs.hubFaqs.map((f) => f.question),
  ...brandFaqs.flatMap((g) => g.faqs.map((f) => f.question)),
  ...cur20.flatMap((a) => a.faqs.map((f) => f.question))
]);
const bannedTerms = [
  '试生产', '首轮10篇', '首轮 10 篇', '批次编号', '技术分片', '分片编号',
  '内部QA', '内部 QA', 'QA状态', '待生产', '待验收', '未生产', '待发布',
  'TASK 01', 'TASK 02', 'TASK 03', 'TASK 04', 'TASK 05', 'TASK 06', 'SSOT',
  'haozevpn.jlyvipaff.com', 'PQhPFDhO', '/go/', '@ace668811'
];

const s03 = [...parts[4], ...parts[5]];
const s04 = [...parts[6], ...parts[7]];
const b2All = [...s03, ...s04];

function validateShard(name, list, expectedIds) {
  if (list.length !== expectedIds.length) throw new Error(`${name}: expected ${expectedIds.length}, got ${list.length}`);
  const gotIds = list.map((a) => a.id).join(',');
  if (gotIds !== expectedIds.join(',')) throw new Error(`${name}: id mismatch ${gotIds}`);
  const seenLocalQ = new Set();
  const issues = [];
  for (const a of list) {
    if (!Array.isArray(a.faqs) || a.faqs.length !== 10) issues.push(`${a.id}: faqCount=${a.faqs?.length}`);
    const blob = JSON.stringify(a);
    for (const t of bannedTerms) {
      if (blob.includes(t)) issues.push(`${a.id}: banned=${t}`);
    }
    if (/A0(?:[0-3]\d|40)/.test(a.title + ' ' + a.summary + ' ' + a.directAnswer + ' ' + JSON.stringify(a.sections) + ' ' + JSON.stringify(a.faqs))) {
      issues.push(`${a.id}: visible ID leak`);
    }
    if (/15\s*元(?:套餐|档|入门)|¥15\b/.test(blob)) issues.push(`${a.id}: 15元 cancelled plan leak`);
    for (const f of a.faqs) {
      const cn = (f.answer.match(/[\u4e00-\u9fff]/g) || []).length;
      if (cn < 50) issues.push(`${f.id}: cn=${cn}<50`);
      if (existingQs.has(f.question)) issues.push(`${f.id}: dup-vs-existing: ${f.question}`);
      if (seenLocalQ.has(f.question)) issues.push(`${f.id}: dup-local: ${f.question}`);
      seenLocalQ.add(f.question);
    }
  }
  if (issues.length > 0) {
    throw new Error(`${name} QA FAILED:\n` + issues.join('\n'));
  }
  return seenLocalQ;
}

const qS03 = validateShard('S03', s03, ['A021','A022','A023','A024','A025','A026','A027','A028','A029','A030']);
const qS04 = validateShard('S04', s04, ['A031','A032','A033','A034','A035','A036','A037','A038','A039','A040']);
const crossDup = [...qS03].filter((q) => qS04.has(q));
if (crossDup.length > 0) throw new Error(`S03 vs S04 cross-shard duplicate FAQs:\n` + crossDup.join('\n'));

// Merge all 40 articles
const merged = [...cur20, ...b2All];
if (merged.length !== 40) throw new Error(`Expected 40 articles, got ${merged.length}`);
fs.writeFileSync(path.join(root, 'src', 'data', 'articles-published.json'), JSON.stringify(merged, null, 2) + '\n', 'utf8');

// Update internal plan status (A001-A040 -> published; A041-A200 stay planned)
const planPath = path.join(root, 'planning', 'articles-plan-200.json');
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const pubIds = new Set(merged.map((a) => a.id));
let pubCount = 0;
let plannedCount = 0;
for (const a of plan.articles) {
  if (pubIds.has(a.id)) {
    a.status = 'published';
    pubCount++;
  } else {
    a.status = 'planned';
    plannedCount++;
  }
}
plan.publishedCount = pubCount;
plan.updatedAt = new Date().toISOString();
fs.writeFileSync(planPath, JSON.stringify(plan, null, 2) + '\n', 'utf8');

console.log(`PROTECTED_A001_A020_SHA256=${h(cur20)} (MATCH=true)`);
console.log(`SHARD_S03_QA=PASS (10 articles, 100 FAQs)`);
console.log(`SHARD_S04_QA=PASS (10 articles, 100 FAQs)`);
console.log(`CROSS_SHARD_FAQ_DUPS=0`);
console.log(`MERGED_ARTICLES=${merged.length} ARTICLE_FAQS=${merged.reduce((s, a) => s + a.faqs.length, 0)} PLAN_PUBLISHED=${pubCount}/200 PLANNED=${plannedCount}`);
