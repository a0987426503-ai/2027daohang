import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const p1 = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-part1.json'), 'utf8'));
const p2 = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'articles-part2.json'), 'utf8'));
const merged = [...p1, ...p2];

if (merged.length !== 10) throw new Error(`Expected 10 articles, got ${merged.length}`);

// Merge into single SSOT file
fs.writeFileSync(path.join(root, 'src', 'data', 'articles-published.json'), JSON.stringify(merged, null, 2) + '\n', 'utf8');

// Update internal plan status (A001-A010 -> published; A011-A200 stay planned)
const planPath = path.join(root, 'planning', 'articles-plan-200.json');
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const pubIds = new Set(merged.map((a) => a.id));
let pubCount = 0;
for (const a of plan.articles) {
  if (pubIds.has(a.id)) {
    a.status = 'published';
    pubCount++;
  }
}
plan.publishedCount = pubCount;
plan.updatedAt = new Date().toISOString();
fs.writeFileSync(planPath, JSON.stringify(plan, null, 2) + '\n', 'utf8');

console.log(`MERGED_ARTICLES=${merged.length} ARTICLE_FAQS=${merged.reduce((s, a) => s + a.faqs.length, 0)} PLAN_PUBLISHED=${pubCount}/200`);
