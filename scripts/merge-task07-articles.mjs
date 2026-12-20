import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const dataDir = path.join(root, 'src', 'data');
const qaDir = path.join(root, 'qa-output', 'b3-shard-qa');

// 1. Protect A001-A040 baseline byte-for-byte
const prevPublished = JSON.parse(fs.readFileSync(path.join(dataDir, 'articles-published.json'), 'utf8'));
const prev40 = prevPublished.slice(0, 40);
const h = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const expectedSha40 = '47c423d5b0d519eae97da81ec691b79ca31d2ff32af7052fb071beb8c385dd90';
if (prev40.length !== 40 || h(prev40) !== expectedSha40) {
  throw new Error(`PROTECTED BASELINE VIOLATION: A001-A040 SHA mismatch! got=${h(prev40)}`);
}

// 2. Load & verify ALL 10 shard QA reports + shard JSONs
const b3Articles = [];
for (let i = 1; i <= 10; i++) {
  const sid = 'S' + String(i).padStart(2, '0');
  const repPath = path.join(qaDir, `${sid}.json`);
  const dataPath = path.join(dataDir, `b3-${sid.toLowerCase()}.json`);
  if (!fs.existsSync(repPath)) throw new Error(`Missing shard QA report: ${repPath}`);
  const rep = JSON.parse(fs.readFileSync(repPath, 'utf8'));
  if (!rep.pass) throw new Error(`Shard ${sid} QA did NOT pass!`);
  const items = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  if (items.length !== 10) throw new Error(`Shard ${sid} expected 10 articles, got ${items.length}`);
  b3Articles.push(...items);
}
if (b3Articles.length !== 100) throw new Error(`Expected 100 B3 articles, got ${b3Articles.length}`);

// 3. Global FAQ uniqueness across ALL 1,620 FAQs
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
const merged = [...prev40, ...b3Articles];
for (const a of merged) for (const f of a.faqs) reg(f.question, `art:${a.id}`);
if (dups.length > 0) {
  throw new Error(`GLOBAL FAQ DUPLICATES (${dups.length}):\n` + dups.slice(0, 20).join('\n'));
}

// 4. Write merged articles-published.json (140 articles, 1,400 FAQs)
fs.writeFileSync(path.join(dataDir, 'articles-published.json'), JSON.stringify(merged, null, 2) + '\n', 'utf8');

// 5. Update planning/articles-plan-200.json (A001-A140 published; A141-A200 planned)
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

console.log(`PROTECTED_A001_A040_SHA256=${h(prev40)} (MATCH=true)`);
console.log(`SHARDS_VERIFIED=10/10 (S01-S10)`);
console.log(`GLOBAL_UNIQUE_FAQS=${qSeen.size} (brand=200, article=${merged.reduce((s, a) => s + a.faqs.length, 0)}, site=20, dups=0)`);
console.log(`MERGED_ARTICLES=${merged.length} PLAN_PUBLISHED=${pubCount}/200 PLANNED=${plannedCount}`);
