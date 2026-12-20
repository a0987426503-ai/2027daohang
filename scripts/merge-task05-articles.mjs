import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const p1 = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-part1.json'), 'utf8'));
const p2 = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-part2.json'), 'utf8'));
const p3 = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-part3.json'), 'utf8'));
const p4 = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-part4.json'), 'utf8'));

// Integrity guard: verify A001-A010 match previous published snapshot byte-for-byte
const prevPublished = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-published.json'), 'utf8'));
const prev10 = prevPublished.slice(0, 10);
const cur10 = [...p1, ...p2];
const h = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
if (h(prev10) !== h(cur10)) {
  throw new Error('PROTECTED BASELINE VIOLATION: A001-A010 differed from previously accepted TASK 04 snapshot!');
}

const merged = [...p1, ...p2, ...p3, ...p4];
if (merged.length !== 20) throw new Error(`Expected 20 articles, got ${merged.length}`);

// Merge into single SSOT file
fs.writeFileSync(path.join(root, 'src', 'data', 'articles-published.json'), JSON.stringify(merged, null, 2) + '\n', 'utf8');

// Update internal plan status (A001-A020 -> published; A021-A200 stay planned)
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

const totalFaqs = merged.reduce((s, a) => s + a.faqs.length, 0);
console.log(`PROTECTED_A001_A010_SHA256=${h(cur10)} (MATCH=true)`);
console.log(`MERGED_ARTICLES=${merged.length} ARTICLE_FAQS=${totalFaqs} PLAN_PUBLISHED=${pubCount}/200 PLANNED=${plannedCount}`);
