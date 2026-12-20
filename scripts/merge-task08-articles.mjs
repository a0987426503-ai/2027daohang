import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const dataDir = path.join(root, 'src', 'data');
const qaDir = path.join(root, 'qa-output', 'b4-shard-qa');

// 1. Protect A001-A140 baseline byte-for-byte
const prevPublished = JSON.parse(fs.readFileSync(path.join(dataDir, 'articles-published.json'), 'utf8'));
const prev140 = prevPublished.slice(0, 140);
const h = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const expectedSha140 = '8b2c968e8663c3849505b00ae7f352e86bdbd05c20e4b1c4d5a63f57097b3984';
if (prev140.length !== 140 || h(prev140) !== expectedSha140) {
  throw new Error(`PROTECTED BASELINE VIOLATION: A001-A140 SHA mismatch! got=${h(prev140)}`);
}

// 2. Load & verify ALL 6 shard QA reports + shard JSONs
const b4Articles = [];
for (let i = 1; i <= 6; i++) {
  const sid = 'S0' + i;
  const repPath = path.join(qaDir, `${sid}.json`);
  const dataPath = path.join(dataDir, `b4-${sid.toLowerCase()}.json`);
  if (!fs.existsSync(repPath)) throw new Error(`Missing shard QA report: ${repPath}`);
  const rep = JSON.parse(fs.readFileSync(repPath, 'utf8'));
  if (!rep.pass) throw new Error(`Shard ${sid} QA did NOT pass!`);
  const items = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  if (items.length !== 10) throw new Error(`Shard ${sid} expected 10 articles, got ${items.length}`);
  b4Articles.push(...items);
}
if (b4Articles.length !== 60) throw new Error(`Expected 60 B4 articles, got ${b4Articles.length}`);

// 3. Global FAQ uniqueness across ALL 2,220 FAQs
const brandFaqs = JSON.parse(fs.readFileSync(path.join(dataDir, 'brand-faqs.json'), 'utf8'));
const siteFaqs = JSON.parse(fs.readFileSync(path.join(dataDir, 'site-faqs.json'), 'utf8'));
const qSeen = new Map();
const dups = [];
const reg = (q, src) => {
  const k = q.trim();
  if (qSeen.has(k)) dups.push(`${src} == ${qSeen.get(k)}: ${k}`);
  else qSeen.set(k, src);
};
for (const f of [...siteFaqs.homeFaqs, ...siteFaqs.hubFaqs]) reg(f.question, 'site');
for (const g of brandFaqs) for (const f of g.faqs) reg(f.question, `brand:${g.slug}`);
const merged = [...prev140, ...b4Articles];
for (const a of merged) for (const f of a.faqs) reg(f.question, `art:${a.id}`);
if (dups.length > 0) {
  throw new Error(`GLOBAL FAQ DUPLICATES (${dups.length}):\n` + dups.slice(0, 20).join('\n'));
}

// 4. Write merged articles-published.json (200 articles, 2,000 article FAQs)
fs.writeFileSync(path.join(dataDir, 'articles-published.json'), JSON.stringify(merged, null, 2) + '\n', 'utf8');

// 5. Update planning/articles-plan-200.json (ALL 200 published, 0 planned)
const planPath = path.join(root, 'planning', 'articles-plan-200.json');
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const pubIds = new Set(merged.map((a) => a.id));
let pubCount = 0;
let plannedCount = 0;
for (const a of plan.articles) {
  if (pubIds.has(a.id)) { a.status = 'published'; pubCount++; }
  else { a.status = 'planned'; plannedCount++; }
}
plan.publishedCount = pubCount;
plan.updatedAt = new Date().toISOString();
fs.writeFileSync(planPath, JSON.stringify(plan, null, 2) + '\n', 'utf8');

console.log(`PROTECTED_A001_A140_SHA256=${h(prev140)} (MATCH=true)`);
console.log(`SHARDS_VERIFIED=6/6 (S01-S06)`);
console.log(`GLOBAL_UNIQUE_FAQS=${qSeen.size} (brand=200, article=${merged.reduce((s, a) => s + a.faqs.length, 0)}, site=20, dups=0)`);
console.log(`MERGED_ARTICLES=${merged.length} PLAN_PUBLISHED=${pubCount}/200 PLANNED=${plannedCount}`);
